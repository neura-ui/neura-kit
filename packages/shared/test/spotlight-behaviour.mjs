import assert from 'node:assert/strict';
import { stubClipboard } from './live.mjs';
import { pageUnder, spotlightPage } from './spotlight.mjs';

/**
 * What the spotlight does beyond the states frozen from Blade (shared/test/spotlight.mjs): Blade's
 * faults it does not have (pinned in tests/js/parity/spotlight-states.test.ts), what the app
 * answers with, the hook, the options, the words, and what it leaves. `drive` (the packages' test
 * file) mounts a provider with its hook and plays the page.
 */

const input = (m) => m.root().querySelector('input');
const visible = (el) => {
    for (let node = el; node; node = node.parentElement) if (node.style?.display === 'none') return false;
    return Boolean(el);
};
const options = (m) => [...m.root().querySelectorAll('[role="option"]')];
const titles = (m) => options(m).map((el) => el.querySelector('.truncate').textContent);
const chosen = (m) => options(m).findIndex((el) => el.getAttribute('aria-selected') === 'true');
const none = (m) => visible(m.root().querySelector('.py-12'));
const spins = (m) => visible(m.root().querySelector('input + div'));
const answer = (m) => [...m.root().querySelectorAll('.prose')].find(visible);
const open = (m) => m.root().children[1].style.display !== 'none';
const field = (m, text) => m.play({ type: text, on: 'input' });
const press = (m, key) => m.play({ key, on: 'input' });
const shortcut = (m, key) => m.play({ key, ctrl: true, on: 'focused' });
const DONE = 260;

/** What waits for `give()` before it answers, and what it was asked. */
function waiting() {
    const asked = [];
    const find = (query, context) => new Promise((resolve, reject) => asked.push({ query, ...context, give: resolve, fail: reject }));

    return { asked, find };
}

/** A silent console.error for the errors a check causes; what was written in it. */
async function quiet(check) {
    const { error } = console;
    const said = [];
    // React's own remarks (act) are not what the kit says.
    console.error = (first) => void (first instanceof Error && said.push(first));
    try {
        await check();
    } finally {
        console.error = error;
    }

    return said;
}

async function over(drive, props, check, more) {
    const main = spotlightPage(document);
    const { open: openWindow } = window;
    const seen = { actions: [], opens: [], followed: [], windows: [], copied: stubClipboard(window) };
    window.open = (...args) => void seen.windows.push(args);
    try {
        const m = await drive.mount({ onAction: (event) => seen.actions.push(event), onOpenChange: (now) => seen.opens.push(now), navigate: (url) => seen.followed.push(url), debounceMs: 0, ...props }, more);
        await check(m, seen, main);
    } finally {
        window.open = openWindow;
        main.remove();
    }
}

const COMMANDS = [
    { id: 'low', name: 'Low', priority: 1, run: () => {} },
    { id: 'high', name: 'High', description: 'Up there', keywords: ['summit'], priority: 9, run: () => {} },
    { id: 'plain', name: 'Plain' },
];
const page = (url, more = {}) => ({ id: url, title: url, url, ...more });

/** Blade: a search in command mode finds nothing. Here the name, the description and the keywords do, the highest priority first. */
const checkCommandSearch = (drive) =>
    over(drive, { commands: COMMANDS }, async (m) => {
        await shortcut(m, 'p');
        assert.deepEqual(titles(m), ['High', 'Low', 'Plain']);
        for (const [text, found] of [['lo', ['Low']], ['THERE', ['High']], ['summit', ['High']], ['l', ['Low', 'Plain']], ['nowhere', []], ['', ['High', 'Low', 'Plain']]]) {
            await field(m, text);
            assert.deepEqual(titles(m), found, text);
        }
    });

/** Blade: a disabled result runs when pressed. */
const checkDisabled = (drive) =>
    over(drive, { search: () => [page('/archive', { disabled: true })] }, async (m, seen) => {
        await shortcut(m, 'k');
        await field(m, 'a');
        await m.play({ click: '[role="option"]' });
        await press(m, 'Enter');
        await drive.pause(DONE);
        assert.deepEqual([open(m), seen.followed], [true, []]);
    });

/** Blade: "No results" while the search runs. Here the spinner, from the first letter to the answer; an older answer is dropped. */
const checkSearching = async (drive) => {
    const { asked, find } = waiting();
    await over(drive, { search: find }, async (m) => {
        await shortcut(m, 'k');
        await field(m, 'a');
        assert.deepEqual([spins(m), none(m)], [true, false]);
        await field(m, 'ab');
        assert.deepEqual(asked.map(({ query, mode, signal }) => [query, mode, signal.aborted]), [['a', 'search', true], ['ab', 'search', false]]);
        await drive.act(() => asked[1].give([page('/new'), page('/two', { priority: 3 }), page('/two')]));
        await drive.act(() => asked[0].give([page('/old')]));
        await drive.pause(DONE);
        assert.deepEqual([titles(m), chosen(m), spins(m)], [['/two', '/new'], 0, false], 'one of each id, by priority');
        await press(m, 'ArrowDown');
        assert.equal(chosen(m), 1);
        await field(m, 'abc');
        assert.deepEqual(titles(m), ['/two', '/new'], 'the last results stay while the next come');
        await drive.act(() => asked[2].give([]));
        await drive.pause(DONE);
        assert.deepEqual([titles(m), none(m)], [[], true]);
        await field(m, 'abcd');
        await shortcut(m, 'k');
        assert.equal(asked[3].signal.aborted, true, 'closed: the search is called off');
        await drive.act(() => asked[3].give([page('/late')]));
        await shortcut(m, 'k');
        await drive.pause(DONE);
        assert.deepEqual([titles(m), input(m).value, spins(m)], [[], '', false]);
    });
    let calls = 0;
    await over(drive, { search: () => (calls++, []), debounceMs: 250 }, async (m) => {
        await shortcut(m, 'k');
        for (const text of ['a', 'ab', 'abc']) await field(m, text);
        assert.deepEqual([calls, spins(m), none(m)], [0, true, false]);
        await drive.pause(320);
        assert.deepEqual([calls, none(m)], [1, true], 'asked once, after the last key');
    });
};

/** One that fails leaves the others' results; a command's own come with the app's. */
const checkFailing = (drive) =>
    over(
        drive,
        {
            search: async () => {
                throw new Error('down');
            },
            commands: [{ id: 'links', name: 'Links', search: (query) => [page(`/links/${query}`)] }, ...COMMANDS],
            maxResults: 1,
        },
        async (m) => {
            const said = await quiet(async () => {
                await shortcut(m, 'k');
                await field(m, 'a');
                await drive.pause(DONE);
            });
            assert.deepEqual([titles(m), said.length, said[0].message], [['/links/a'], 1, 'down']);
        },
    );

/** Blade: nothing shows until the whole answer is there, and what streams is put in as HTML. */
const checkAnswering = async (drive) => {
    const asked = [];
    const ask = (query, { context, signal }) => {
        const parts = [];
        let wake = () => {};
        asked.push({ query, context, signal, say: (part) => (parts.push(part), wake()) });
        return (async function* () {
            for (;;) {
                while (!parts.length) await new Promise((resolve) => (wake = resolve));
                const part = parts.shift();
                if (part === null) return;
                if (part instanceof Error) throw part;
                yield part;
            }
        })();
    };
    await over(drive, { ask }, async (m) => {
        await shortcut(m, 'i');
        await press(m, 'Enter');
        assert.equal(asked.length, 0, 'nothing to ask');
        await field(m, 'why?');
        await press(m, 'Enter');
        assert.deepEqual([asked[0].query, asked[0].context, spins(m), answer(m)], ['why?', { query: 'why?', history: [] }, true, undefined]);
        await drive.act(() => asked[0].say('**Because** <img src=x onerror=alert(1)>'));
        await drive.pause(30);
        assert.deepEqual([answer(m).textContent, answer(m).children.length], ['**Because** <img src=x onerror=alert(1)>', 0], 'as it comes: text');
        await drive.act(() => asked[0].say(null));
        await drive.pause(DONE);
        assert.deepEqual([answer(m).querySelector('strong').textContent, answer(m).querySelector('img'), spins(m)], ['Because', null, false], 'whole: formatted, its HTML escaped');

        await field(m, 'and then?');
        assert.ok(answer(m).querySelector('strong'), 'the last answer stays while the next question is typed');
        await press(m, 'Enter');
        assert.deepEqual(asked[1].context.history, [
            { role: 'user', content: 'why?' },
            { role: 'assistant', content: '**Because** <img src=x onerror=alert(1)>' },
        ]);
        await press(m, 'Enter');
        assert.equal(asked[1].signal.aborted, true, 'asked again: the first is called off');
        const said = await quiet(async () => {
            await drive.act(() => asked[2].say(new Error('no credit <b>left</b>')));
            await drive.pause(DONE);
        });
        assert.deepEqual([answer(m).textContent, answer(m).querySelector('b'), said.length], ['Error: no credit <b>left</b>', null, 1]);

        await press(m, 'Enter');
        await shortcut(m, 'i');
        assert.equal(asked[3].signal.aborted, true, 'closed: called off');
        await drive.act(() => asked[3].say('late'));
        await shortcut(m, 'i');
        await drive.pause(DONE);
        assert.deepEqual([answer(m), input(m).value], [undefined, '']);
        await field(m, 'again');
        await press(m, 'Enter');
        assert.deepEqual(asked[4].context.history, [], 'opened again: a new conversation');
    });
    await over(drive, { ask: async (query) => `Whole: ${query}` }, async (m) => {
        await shortcut(m, 'i');
        await field(m, 'x');
        await press(m, 'Enter');
        await drive.pause(DONE);
        assert.equal(answer(m).textContent, 'Whole: x');
    });
};

/** A url is followed when it is the site's own, opened in a window when it is another's, refused otherwise. */
const checkUrls = async (drive) => {
    const cases = [
        ['/reports?a=1#b', ['/reports?a=1#b'], []],
        ['reports', ['reports'], []],
        [' https://example.com/x ', [], [['https://example.com/x', '_blank', 'noopener']]],
        ['javascript:alert(1)', [], []],
        [' JavaScript:alert(1)', [], []],
        ['java\nscript:alert(1)', [], []],
        ['data:text/html,x', [], []],
        ['//elsewhere.example', [], []],
        ['\\\\elsewhere.example', [], []],
        ['mailto:a@example.com', [], []],
    ];
    for (const [url, followed, windows] of cases) {
        for (const result of [{ url }, { action: url }, { actionType: 'url', actionValue: url }]) {
            // `action` reads a prefix before a url: js: is one.
            await over(drive, { search: () => [{ id: 'one', title: 'One', ...result }] }, async (m, seen) => {
                await shortcut(m, 'k');
                await field(m, 'a');
                await press(m, 'Enter');
                await drive.pause(30);
                assert.deepEqual([seen.followed, seen.windows, seen.opens], [followed, windows, [true, false]], JSON.stringify(result));
            });
            await drive.cleanup();
        }
    }
};

/** What Blade evaluates (`js`) takes a function; text is never run, and nothing is done for it. */
const checkFunctions = async (drive) => {
    let ran = 0;
    const cases = [
        [{ actionType: 'js', actionValue: () => ran++ }, 1],
        [{ actionType: 'js', actionValue: 'window.NEURA_KIT_RAN = true' }, 0],
        [{ action: 'js:window.NEURA_KIT_RAN = true' }, 0],
    ];
    for (const [result, times] of cases) {
        ran = 0;
        await over(drive, { search: () => [{ id: 'one', title: 'One', ...result }] }, async (m, seen) => {
            await shortcut(m, 'k');
            await field(m, 'a');
            await press(m, 'Enter');
            await drive.pause(30);
            assert.deepEqual([ran, window.NEURA_KIT_RAN, open(m), seen.actions], [times, undefined, true, []]);
        });
        await drive.cleanup();
    }
};

/** What is sent to the app: with the result, its parameters, once the spotlight has closed. */
const checkActions = async (drive) => {
    const ran = [];
    const cases = [
        [{ action: 'dispatch:saved', params: { id: 3 } }, { type: 'dispatch', value: 'saved', params: { id: 3 } }],
        [{ actionType: 'wire', actionValue: 'save', params: [1] }, { type: 'wire', value: 'save', params: [1] }],
        [{ action: 'modal:invite' }, { type: 'modal', value: 'invite', params: [] }],
        [{ action: 'copy:a:b' }, { type: 'copy', value: 'a:b', params: [] }],
        [{ actionType: 'dispatch' }, { type: 'dispatch', value: 'one', params: [] }],
        [{ action: 'command:go', params: { to: 'x' } }, null],
        [{ actionType: 'command', actionValue: 'unknown' }, null],
    ];
    for (const [result, sent] of cases) {
        const one = { id: 'one', title: 'One', ...result };
        await over(drive, { search: () => [one], commands: [{ id: 'go', name: 'Go', run: (params) => void ran.push(params) }] }, async (m, seen, main) => {
            await shortcut(m, 'k');
            await field(m, 'a');
            await press(m, 'Enter');
            await drive.pause(DONE);
            assert.deepEqual([seen.actions, open(m), document.activeElement], [sent ? [{ ...sent, result: one }] : [], false, main.firstElementChild]);
            assert.deepEqual(seen.copied, sent?.type === 'copy' ? ['a:b'] : []);
        });
        await drive.cleanup();
    }
    assert.deepEqual(ran, [{ to: 'x' }]);
    await over(drive, { commands: [{ id: 'theme', name: 'Theme', run: async () => ({ action: 'dispatch:theme:toggle' }) }] }, async (m, seen) => {
        const was = window.localStorage.getItem('theme') ?? 'light';
        await shortcut(m, 'p');
        await press(m, 'Enter');
        await drive.pause(DONE);
        assert.deepEqual([window.localStorage.getItem('theme'), seen.actions.map(({ value }) => value)], [was === 'dark' ? 'light' : 'dark', ['theme:toggle']], "the page's own theme");
    });
};

/** A clipboard that refuses, or none (a page without https), and a command that fails: said, nothing thrown. */
const checkRefused = async (drive) => {
    const copy = { id: 'copy', name: 'Copy', run: () => ({ actionType: 'copy', actionValue: 'text' }) };
    for (const clipboard of [undefined, { writeText: async () => Promise.reject(new Error('refused')) }]) {
        await over(drive, { commands: [copy] }, async (m, seen) => {
            Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: clipboard });
            const said = await quiet(async () => {
                await shortcut(m, 'p');
                await press(m, 'Enter');
                await drive.pause(DONE);
            });
            assert.deepEqual([open(m), said.length, seen.actions.map(({ type, value }) => [type, value])], [false, 1, [['copy', 'text']]]);
        });
        await drive.cleanup();
    }
    const fails = { id: 'fails', name: 'Fails', run: async () => Promise.reject(new Error('down')) };
    await over(drive, { commands: [fails] }, async (m, seen) => {
        const said = await quiet(async () => {
            await shortcut(m, 'p');
            await press(m, 'Enter');
            await drive.pause(DONE);
        });
        assert.deepEqual([open(m), said.map(({ message }) => message), seen.actions], [true, ['down'], []]);
    });
};

/** The hook: what it opens, closes and tells. */
const checkHook = (drive) =>
    over(drive, { commands: COMMANDS, search: (query) => [page(`/${query}`)], ask: async () => '', defaultMode: 'command' }, async (m, seen) => {
        const told = () => [m.handle().isOpen, m.handle().mode];
        assert.deepEqual(told(), [false, 'search']);
        await m.api('open');
        assert.deepEqual([told(), titles(m).length], [[true, 'command'], 3], 'the default mode');
        await m.api('open', { mode: 'command', query: 'x' });
        assert.equal(input(m).value, '', 'already open in it');
        await m.api('setMode', 'ai');
        await m.api('toggle', { mode: 'search' });
        assert.deepEqual(told(), [true, 'search'], 'to another mode');
        await m.api('setMode', 'nowhere');
        assert.deepEqual(told(), [true, 'search']);
        await m.api('toggle');
        assert.deepEqual(told(), [false, 'search']);
        await m.api('close');
        await m.api('open', { mode: 'search', query: 'arch', placeholder: 'Find it' });
        await drive.pause(DONE);
        assert.deepEqual([titles(m), input(m).placeholder], [['/arch'], 'Find it'], 'Blade never shows this placeholder');
        await m.api('close');
        await m.api('open', { mode: 'search' });
        assert.equal(input(m).placeholder, 'Search anything...');
        assert.deepEqual(seen.opens, [true, false, true, false, true]);
        await assert.rejects(async () => drive.bare(), /useSpotlight\(\) needs a <SpotlightProvider> above it\./);
    });

/** The shortcuts: one a <Command> on the page took is left to it; the browser never gets them. */
const checkShortcuts = (drive) =>
    over(drive, { commands: COMMANDS }, async (m) => {
        let shut = 0;
        const heard = () => shut++;
        window.addEventListener('command-close-all', heard);
        const strike = async (key, how = {}) => {
            const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...how });
            await drive.act(() => void document.activeElement.dispatchEvent(event));
            return event.defaultPrevented;
        };
        try {
            assert.deepEqual([await strike('k'), m.handle().isOpen], [false, false]);
            window.__nkCmdHandled = true;
            assert.deepEqual([await strike('k', { ctrlKey: true }), m.handle().isOpen, window.__nkCmdHandled, shut], [true, false, false, 0]);
            assert.deepEqual([await strike('i', { metaKey: true }), m.handle().isOpen, shut], [true, false, 0], 'no AI here');
            assert.deepEqual([await strike('P', { metaKey: true }), m.handle().isOpen, shut], [true, true, 1]);
            await drive.pause(DONE);
            const enter = new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, isComposing: true });
            await drive.act(() => void input(m).dispatchEvent(enter));
            assert.deepEqual([enter.defaultPrevented, open(m)], [false, true], 'an Enter that ends a composition chooses nothing');
        } finally {
            window.removeEventListener('command-close-all', heard);
        }
    });

/** SpotlightConfig's options, which Blade takes and does not use. */
const checkOptions = async (drive) => {
    await over(drive, { commands: COMMANDS, showModes: false, showFooter: false, panelSize: 'sm', closeOnEscape: false, closeOnClickOutside: false, placeholders: { command: 'Do what?' } }, async (m) => {
        await shortcut(m, 'p');
        await drive.pause(DONE);
        const box = m.root().children[1].firstElementChild;
        assert.deepEqual([box.children.length, box.classList.contains('max-w-md'), visible(m.root().querySelector('[role="tablist"]')), input(m).placeholder], [2, true, false, 'Do what?']);
        await press(m, 'Escape');
        await m.play({ click: '.fixed[aria-hidden="true"]' });
        assert.equal(open(m), true);
        await press(m, 'Tab');
        assert.equal(m.handle().mode, 'search', 'Tab still goes round the modes');
    });
    await drive.cleanup();
    await over(drive, { search: () => [], panelSize: 'full' }, async (m) => {
        await shortcut(m, 'k');
        const box = m.root().children[1].firstElementChild;
        assert.deepEqual([box.classList.contains('max-w-full'), visible(m.root().querySelector('[role="tablist"]')), box.lastElementChild.children.length], [true, false, 2], 'one mode: no tabs');
    });
};

/** Your own icon and AI mode; what is given as text is text. */
const checkOwnParts = (drive) =>
    over(
        drive,
        {
            search: () => [
                { id: 'a', title: '<b>A</b>', description: '<i>a</i>', badge: '<u>1</u>', icon: drive.icon() },
                { id: 'b', title: 'B', icon: 'constructor' },
                { id: 'c', title: 'C', icon: 'star' },
            ],
            ask: async () => 'hi',
        },
        async (m) => {
            await shortcut(m, 'k');
            await field(m, 'a');
            await drive.pause(30);
            const [a, b, c] = options(m);
            assert.deepEqual([a.querySelectorAll('b, i, u').length, a.querySelector('svg').getAttribute('data-mine')], [0, 'yes']);
            assert.deepEqual([b.querySelectorAll('svg').length, c.querySelectorAll('svg').length], [1, 1]);
            assert.notEqual(b.querySelector('svg').innerHTML, c.querySelector('svg').innerHTML);
            await shortcut(m, 'i');
            await field(m, 'x');
            await press(m, 'Enter');
            await drive.pause(DONE);
            assert.equal(m.root().querySelector('[data-ai]').textContent, 'x: hi (done)');
        },
        { ai: true },
    );

/** Opened and shut faster than it moves, any number of times: the page is as it was, or held once. */
const checkQuick = (drive) =>
    over(drive, { commands: COMMANDS }, async (m) => {
        for (const gap of [0, 5, 20, 40]) {
            for (const times of [2, 3, 4, 5]) {
                document.querySelector('#opener').focus();
                for (let n = 0; n < times; n++) {
                    await drive.act(() => void m.handle()[n % 2 ? 'close' : 'open']());
                    if (gap) await drive.wait(gap);
                }
                await drive.pause(DONE);
                const still = times % 2 === 1;
                assert.deepEqual([open(m), pageUnder(m.root())], [still, still ? { scroll: 'hidden', hidden: true, focus: 'the field' } : { scroll: '', hidden: false, focus: 'Open' }], `${times} times, ${gap} ms apart`);
                if (still) await m.api('close');
                await drive.pause(DONE);
                assert.deepEqual(pageUnder(m.root()), { scroll: '', hidden: false, focus: 'Open' }, `then shut (${times} times, ${gap} ms apart)`);
            }
        }
    });

/** Taken away open, in the middle of a search: nothing is left of it. */
const checkUnmount = async (drive) => {
    const count = {};
    const { addEventListener: add, removeEventListener: remove } = window;
    window.addEventListener = function (type, ...rest) {
        count[type] = (count[type] ?? 0) + 1;
        return add.call(this, type, ...rest);
    };
    window.removeEventListener = function (type, ...rest) {
        count[type] = (count[type] ?? 0) - 1;
        return remove.call(this, type, ...rest);
    };
    const { asked, find } = waiting();
    try {
        await over(drive, { search: find, commands: COMMANDS }, async (m, _, main) => {
            assert.equal(count.keydown, 1, 'listening once');
            await shortcut(m, 'k');
            await field(m, 'a');
            await drive.pause(60);
            assert.deepEqual(pageUnder(m.root()), { scroll: 'hidden', hidden: true, focus: 'the field' });
            await m.unmount();
            await drive.pause(60);
            assert.deepEqual([count.keydown, asked[0].signal.aborted, document.documentElement.style.overflow, main.getAttribute('aria-hidden'), document.activeElement], [0, true, '', null, main.firstElementChild]);
            asked[0].give([page('/late')]);
            await drive.pause(30);
        });
    } finally {
        window.addEventListener = add;
        window.removeEventListener = remove;
    }
};

const checkWords = (drive) =>
    over(
        drive,
        { commands: COMMANDS, search: () => [], ask: async () => '' },
        async (m) => {
            await shortcut(m, 'k');
            await field(m, 'zz');
            await drive.pause(DONE);
            const text = m.root().textContent.replace(/\s+/g, ' ');
            for (const word of ['Aucun résultat pour "zz"', 'Essayez un autre terme de recherche', 'Commandes', 'IA', 'Naviguer', 'Sélectionner', 'Changer de mode', "Posez n'importe quelle question à l'IA"]) assert.ok(text.includes(word), word);
            assert.deepEqual([input(m).placeholder, m.root().children[1].getAttribute('aria-label'), m.root().querySelector('button[title="Fermer"]')?.textContent], ['Rechercher...', 'Rechercher', 'ESC']);
        },
        { french: true },
    );

export const SPOTLIGHT_CHECKS = {
    'the commands searched': checkCommandSearch,
    'a disabled result': checkDisabled,
    'while it searches': checkSearching,
    'a search that fails': checkFailing,
    'the answer as it comes': checkAnswering,
    'the urls': checkUrls,
    'what Blade evaluates': checkFunctions,
    'what it asks of the app': checkActions,
    'a clipboard or a command that fails': checkRefused,
    'the hook': checkHook,
    'the shortcuts': checkShortcuts,
    'the options': checkOptions,
    'your own icon and AI': checkOwnParts,
    'opened and shut at once': checkQuick,
    'taken away while open': checkUnmount,
    words: checkWords,
};
