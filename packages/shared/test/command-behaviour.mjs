import assert from 'node:assert/strict';
import { classesOnPage } from './classes.mjs';
import { COMMAND_BACKDROP, COMMAND_FIELD, COMMAND_LIST, COMMAND_ROOT, commandFocus, commandRow } from './commands.mjs';

/**
 * What the command palette does in a page, the same in React and Vue: what its app hears, the
 * items it takes as they come, and the faults of the Blade palette it does not have (each pinned
 * in tests/js/parity/command-states.test.ts or tests/Feature/CommandViewTest.php). `drive` mounts
 * an element built with drive.make; `drive.command(props, slots)` takes `open`, `onOpenChange`
 * and `onSelect` as each package names them.
 */

const SETTLED = { wait: 250 };
const page = (name, more = {}) => ({ key: name, on: COMMAND_ROOT, ctrl: true, ...more });
const key = (name, more = {}) => ({ key: name, on: COMMAND_FIELD, ...more });
const type = (text) => ({ type: text, on: COMMAND_FIELD });
const OPEN = [page('k'), SETTLED];
const FOUR = ['One', 'Two', 'Three', 'Four'].map((name) => ({ id: name, name }));

const one = (root, selector) => root.querySelector(selector);
const isShown = (root) => root.style.display !== 'none';
const names = (root) => [...root.querySelectorAll(`${COMMAND_LIST} > button [data-slot=text]`)].map((el) => el.textContent.trim());
const active = (root) => [...root.querySelectorAll(`${COMMAND_LIST} > button`)].filter((el) => el.classList.contains('bg-active')).map((el) => one(el, '[data-slot=text]').textContent.trim());

async function runs(drive) {
    const heard = [];
    const { root } = await drive.mount(() =>
        drive.command({
            commands: FOUR.map((command) => ({ ...command, onSelect: () => heard.push([command.name, isShown(one(document, COMMAND_ROOT)) && one(document, COMMAND_ROOT).querySelector('.nk-menu-out, .nk-menu-leaving') === null]) })),
            onSelect: (command) => heard.push(command.id),
            onOpenChange: (open) => heard.push(open),
        }),
    );
    await drive.play(root(), [...OPEN, key('ArrowDown'), key('Enter'), SETTLED]);
    assert.deepEqual(heard, [true, false, ['Two', false], 'Two'], 'shut first, then run: its own, then the palette’s');
    heard.length = 0;
    await drive.play(root(), [...OPEN, { click: commandRow(4) }, SETTLED]);
    assert.deepEqual(heard, [true, false, ['Four', false], 'Four']);
    heard.length = 0;
    await drive.play(root(), [...OPEN, type('zz'), key('Enter'), SETTLED]);
    assert.deepEqual(heard, [true], 'nothing found: nothing run');
}

async function held(drive) {
    const asked = [];
    const palette = await drive.mount((open) => drive.command({ open, commands: FOUR, onOpenChange: (next) => asked.push(next) }), false);
    await drive.play(palette.root(), OPEN);
    assert.deepEqual([asked, isShown(palette.root())], [[true], false], 'asked: the app opens it');
    await palette.update(true);
    await drive.play(palette.root(), [SETTLED]);
    assert.equal(isShown(palette.root()), true);
    assert.equal(commandFocus(palette.root()), 'field');
    await drive.play(palette.root(), [key('Escape'), SETTLED]);
    assert.deepEqual([asked, isShown(palette.root())], [[true, false], true]);
    await palette.update(false);
    await drive.play(palette.root(), [SETTLED]);
    assert.equal(isShown(palette.root()), false);
    assert.deepEqual(asked, [true, false], 'what the app does is not told back');
}

/** `open` held by the app, which takes what it is asked: the same order as without. */
async function follows(drive) {
    const heard = [];
    const leaving = () => one(document, COMMAND_ROOT).querySelector('.nk-menu-out, .nk-menu-leaving') !== null;
    const palette = await drive.mount(
        (open) =>
            drive.command({
                open,
                commands: FOUR.map((command) => ({ ...command, onSelect: () => heard.push([command.name, leaving()]) })),
                onOpenChange: (next) => {
                    heard.push(next);
                    palette.set(next);
                },
            }),
        false,
    );
    await drive.play(palette.root(), [...OPEN, key('ArrowDown'), key('Enter'), SETTLED]);
    assert.deepEqual(heard, [true, false, ['Two', true]], 'run as it shuts');
    assert.equal(isShown(palette.root()), false);
}

async function startsOpen(drive) {
    const { root } = await drive.mount(() => drive.command({ defaultOpen: true, commands: FOUR }));
    await drive.play(root(), [SETTLED]);
    assert.deepEqual([isShown(root()), names(root()), active(root()), commandFocus(root())], [true, ['One', 'Two', 'Three', 'Four'], ['One'], 'field']);
}

async function items(drive) {
    const { make, kit, h } = drive;
    const heard = [];
    const item = (name, props = {}) => make(kit.CommandItem, { key: name, name, onSelect: () => heard.push(name), ...props });
    const palette = await drive.mount(
        (list) =>
            drive.command({}, {
                default: [
                    make(kit.CommandInput, { placeholder: 'Find', 'data-test': 'field' }),
                    make(kit.CommandItems, { empty: 'Nothing here', class: 'pb-4', 'data-test': 'list' }, { default: list.map(([name, props]) => item(name, props)) }),
                    h('p', { key: 'foot' }, 'Foot'),
                ],
            }),
        [['One', { synonyms: ['first', 'uno'] }], ['Two', { description: 'After one' }], ['Three', { class: 'font-bold', 'data-test': 'three' }]],
    );
    const root = palette.root();
    await drive.play(root, OPEN);
    assert.deepEqual(names(root), ['One', 'Two', 'Three']);
    assert.equal(one(root, COMMAND_FIELD).placeholder, 'Find');
    assert.deepEqual([one(root, COMMAND_FIELD).dataset.test, one(root, COMMAND_LIST).dataset.test, one(root, COMMAND_LIST).classList.contains('pb-4')], ['field', 'list', true]);
    assert.deepEqual([one(root, commandRow(3)).dataset.test, one(root, commandRow(3)).classList.contains('font-bold')], ['three', true]);
    assert.equal(one(root, 'p').textContent, 'Foot');

    await drive.play(root, [type('uno'), SETTLED]);
    assert.deepEqual(names(root), ['One'], 'found by a synonym (Blade drops them)');
    await drive.play(root, [type('one'), SETTLED]);
    assert.deepEqual(names(root), ['One', 'Two'], 'the order given kept');
    await palette.update([['Zero', { description: 'Before one' }], ['One'], ['Three'], ['Two', { description: 'Second' }]]);
    assert.deepEqual(names(root), ['Zero', 'One'], 'one comes first, one says something else');
    await drive.play(root, [type(''), SETTLED]);
    assert.deepEqual(names(root), ['Zero', 'One', 'Three', 'Two'], 'in their new order');
    await drive.play(root, [key('ArrowDown'), key('ArrowDown'), key('ArrowDown')]);
    assert.deepEqual(active(root), ['Two']);
    await palette.update([['One'], ['Two']]);
    assert.deepEqual([names(root), active(root)], [['One', 'Two'], ['Two']], 'fewer: the highlight stays in the list');
    await drive.play(root, [key('Enter'), SETTLED]);
    assert.deepEqual(heard, ['Two']);
    await drive.play(root, [...OPEN, type('zz'), SETTLED]);
    assert.equal(one(root, '.py-12').textContent.trim(), 'Nothing here');
}

async function named(drive) {
    const { make, kit, h } = drive;
    const { root } = await drive.mount(() => drive.command({}, { default: [make(kit.CommandInput), make(kit.CommandItems, {}, { default: [make(kit.CommandItem, {}, { default: ['Go ', h('b', { key: 'b' }, 'Home')] })] })] }));
    await drive.play(root(), [...OPEN, type('go home'), SETTLED]);
    assert.deepEqual(names(root()), ['Go Home'], 'named and found by what is written in it');
    assert.equal(one(root(), 'b').textContent, 'Home');
}

async function goes(drive, window) {
    const { root } = await drive.mount(() => drive.command({ commands: [{ name: 'Docs', href: '#docs' }] }));
    await drive.play(root(), [...OPEN, key('Enter'), SETTLED]);
    assert.equal(window.location.hash, '#docs', 'its page (Blade drops the href)');
    window.location.hash = '';
}

async function shortcuts(drive) {
    const heard = [];
    const { root } = await drive.mount(() =>
        drive.command({
            shortcuts: ['s', 'slash'],
            onOpenChange: (open) => heard.push(open),
            commands: [
                { name: 'All', shortcut: 'Ctrl+Shift+S', onSelect: () => heard.push('all') },
                { name: 'Home', shortcut: 'Ctrl+H', onSelect: () => heard.push('home') },
                { name: 'Go', shortcut: 'Alt+Space', onSelect: () => heard.push('go') },
            ],
        }),
    );
    await drive.play(root(), [page('/'), SETTLED, page('/'), SETTLED]);
    assert.deepEqual(heard, [true, false], 'a key by its name');
    await drive.play(root(), [page('s'), SETTLED, page('S', { shift: true, on: COMMAND_FIELD }), SETTLED]);
    assert.deepEqual(heard, [true, false, true, false, 'all'], 'run once, the palette left shut (Blade opens it again)');
    heard.length = 0;
    await drive.play(root(), [page('s'), SETTLED, type('zz'), SETTLED, key('h', { ctrl: true }), SETTLED]);
    assert.deepEqual(heard, [true, false, 'home'], 'the search finds nothing: run all the same (Blade does not)');
}

async function scrolls(drive, window) {
    const proto = window.Element.prototype;
    const was = proto.scrollIntoView;
    const seen = [];
    proto.scrollIntoView = function (how) {
        seen.push([this.querySelector('[data-slot=text]')?.textContent.trim(), how?.behavior]);
    };
    const { root } = await drive.mount(() => drive.command({ commands: FOUR }));
    await drive.play(root(), [...OPEN, key('ArrowDown'), key('ArrowUp'), key('ArrowUp')]);
    assert.deepEqual(seen, [['One', undefined], ['Two', 'smooth'], ['One', 'smooth'], ['Four', 'smooth']], 'the highlight in view (Blade scrolls nothing)');
    proto.scrollIntoView = was;
}

async function focuses(drive, window) {
    const { h } = drive;
    const heard = [];
    const palette = await drive.mount(() => h('div', null, h('button', { type: 'button', id: 'from' }, 'From'), drive.command({ commands: FOUR })));
    const [from, root] = palette.root().children;
    from.focus();
    const listen = (event) => heard.push(event.key);
    window.addEventListener('keydown', listen);
    await drive.play(root, OPEN);
    assert.equal(commandFocus(root), 'field', 'the field, as it opens (Blade’s never)');
    await drive.play(root, [key('Escape'), SETTLED]);
    window.removeEventListener('keydown', listen);
    assert.deepEqual(heard, ['k'], 'Escape is the palette’s: a modal under it stays (Blade’s shuts too)');
    assert.ok(document.activeElement === from, 'back where it was');
    await drive.play(root, [...OPEN, { down: COMMAND_BACKDROP }, { up: COMMAND_BACKDROP }, SETTLED]);
    assert.equal(isShown(root), false);
    assert.ok(document.activeElement === from, 'from a click outside too');
}

async function together(drive) {
    const { h } = drive;
    const heard = [];
    const palette = await drive.mount(() =>
        h('div', null, h('button', { type: 'button' }, 'From'), drive.command({ commands: FOUR, shortcuts: ['j'], onOpenChange: (open) => heard.push(['first', open]) }), drive.command({ commands: FOUR, shortcuts: ['p'], onOpenChange: (open) => heard.push(['second', open]) })),
    );
    const [from, first, second] = palette.root().children;
    from.focus();
    await drive.play(first, [page('j'), SETTLED]);
    await drive.play(second, [page('p'), SETTLED]);
    assert.deepEqual([isShown(first), isShown(second)], [false, true], 'one at a time');
    assert.deepEqual(heard, [['first', true], ['first', false], ['second', true]]);
    assert.equal(commandFocus(second), 'field');
    await drive.play(second, [{ emit: 'command-close-all' }, SETTLED]);
    assert.equal(isShown(second), false);
    assert.ok(document.activeElement === from, 'the focus back to where the first took it');
}

async function flag(drive, window) {
    const { root } = await drive.mount(() => drive.command({ commands: FOUR }));
    const seen = [];
    const listen = () => seen.push(window.__nkCmdHandled);
    window.addEventListener('keydown', listen);
    await drive.play(root(), OPEN);
    window.removeEventListener('keydown', listen);
    assert.deepEqual([...seen, window.__nkCmdHandled], [true, false], 'the spotlight told for this press only');
}

async function classes(drive) {
    const { root } = await drive.mount(() => drive.command({ commands: [{ name: 'Home', description: 'Go', icon: drive.icon(), shortcut: 'Ctrl+H' }, { name: 'Other' }] }));
    await drive.play(root(), OPEN);
    assert.deepEqual(classesOnPage().missing, []);
}

async function config(drive) {
    const { root } = await drive.mount(() => drive.provide({ config: { components: { command: { rounded: 'none', shadow: 'lg' } } }, locale: 'fr', messages: { search: 'Rechercher' } }, drive.command({ commands: FOUR })));
    await drive.play(root(), [...OPEN, type('zz'), SETTLED]);
    const panel = one(root(), '.nk-menu-motion');
    assert.deepEqual([panel.classList.contains('rounded-none'), panel.classList.contains('shadow-lg')], [true, true]);
    assert.equal(one(root(), COMMAND_FIELD).placeholder, 'Rechercher');
    assert.equal(one(root(), '.py-12').textContent.trim(), 'No results found', 'English in every language, as the view');
    await drive.play(root(), [type('one'), SETTLED]);
    assert.ok(one(root(), commandRow(1)).classList.contains('rounded-none'));
}

async function unmounts(drive, window) {
    const count = new Map();
    const spied = [];
    for (const [name, by] of [['addEventListener', 1], ['removeEventListener', -1]]) {
        const was = window[name];
        spied.push([name, was]);
        window[name] = function (kind, ...rest) {
            if (['keydown', 'toggle-command', 'command-close-all'].includes(kind)) count.set(kind, (count.get(kind) ?? 0) + by);
            return was.call(this, kind, ...rest);
        };
    }
    const heard = [];
    const palette = await drive.mount(() => drive.command({ commands: [{ name: 'One', onSelect: () => heard.push('one') }], onOpenChange: (open) => heard.push(open) }));
    await drive.play(palette.root(), OPEN);
    await palette.unmount();
    await drive.pause(120);
    for (const [name, was] of spied) window[name] = was;
    assert.deepEqual([...count], [['keydown', 0], ['toggle-command', 0], ['command-close-all', 0]]);
    window.dispatchEvent(new window.CustomEvent('toggle-command'));
    assert.deepEqual(heard, [true]);
    // The next one opens: the page's one palette is not the one that went.
    const next = await drive.mount(() => drive.command({ commands: FOUR }));
    await drive.play(next.root(), OPEN);
    assert.equal(isShown(next.root()), true);
}

export const COMMAND_CHECKS = [
    ['a command run once it is shut', runs],
    ['open held by the app', held],
    ['open followed by the app', follows],
    ['open from the start', startsOpen],
    ['items that come, go and move', items],
    ['an item named by what is written in it', named],
    ['a command that goes to a page', goes],
    ['shortcuts', shortcuts],
    ['the highlight scrolled into view', scrolls],
    ['the focus, and Escape', focuses],
    ['one palette at a time', together],
    ['the spotlight told', flag],
    ['every class has a rule', classes],
    ['the config, French', config],
    ['taken away', unmounts],
];
