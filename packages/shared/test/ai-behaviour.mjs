import assert from 'node:assert/strict';

/**
 * What the AI widgets do that the Blade states cannot show, the same for React and Vue:
 * new props after the first drawing (only those that changed reach the script's sync()),
 * the done callbacks, and a widget taken away while it plays. Each check takes a `drive`:
 * mount(name, props) → { root, update(props), unmount() }, pause(ms), and the page's events.
 */

const STEPS = ['Reading the question', 'Looking at the views', 'Writing the answer'];
const PENDING = [{ title: 'One', url: 'one.dev', state: 'pending' }, { title: 'Two', url: 'two.dev', state: 'loading' }];

/** A reasoning opened by the user stays open as the app draws it again with the same data. */
export async function checkToggleKept(drive) {
    const widget = await drive.mount('ThinkingState', { reasoning: STEPS, done: true });
    const header = () => widget.root.querySelector('.nk-tr-header');
    await drive.click(header());
    assert.equal(header().getAttribute('aria-expanded'), 'true');
    await widget.update({ reasoning: [...STEPS], done: true, className: 'mt-2' });
    assert.equal(header().getAttribute('aria-expanded'), 'true', 'the same steps, drawn again: still open');
    assert.ok(widget.root.classList.contains('mt-2'));
    await widget.update({ reasoning: [...STEPS], done: true, open: false, className: 'mt-2' });
    assert.equal(header().getAttribute('aria-expanded'), 'true', 'open given as it was: nothing changed');
    await widget.update({ reasoning: [...STEPS], done: true, open: true, className: 'mt-2' });
    assert.equal(header().getAttribute('aria-expanded'), 'true');
    await widget.update({ reasoning: [...STEPS], done: true, open: false, className: 'mt-2' });
    assert.equal(header().getAttribute('aria-expanded'), 'false', 'open changed: the app shuts it');
}

/** New sources reach the list, and a list the user shut stays shut. */
export async function checkOnlyWhatChanged(drive) {
    const widget = await drive.mount('WebSearch', { query: 'neura', sources: PENDING });
    await drive.click(widget.root.querySelector('.nk-ws-chevron'));
    assert.equal(widget.root.querySelector('.nk-ws-chevron').getAttribute('aria-expanded'), 'false');
    await widget.update({ query: 'neura', sources: [{ ...PENDING[0], state: 'done' }, PENDING[1]] });
    assert.deepEqual([...widget.root.querySelectorAll('.nk-ws-site')].map((li) => li.getAttribute('data-state')), ['done', 'loading']);
    assert.equal(widget.root.querySelector('.nk-ws-chevron').getAttribute('aria-expanded'), 'false', 'still shut');
}

/** Done once: the event and the callback, the callback the latest given; the query the one shown. */
export async function checkDoneOnce(drive) {
    const heard = [];
    const first = [];
    const widget = await drive.mount('WebSearch', { query: 'neura', sources: PENDING, onDone: (detail) => first.push(detail) });
    await widget.update({ query: 'kit', sources: PENDING, onDone: (detail) => heard.push(detail) });
    await widget.update({ query: 'kit', sources: PENDING.map((site) => ({ ...site, state: 'done' })), onDone: (detail) => heard.push(detail) });
    await widget.update({ query: 'kit', sources: PENDING.map((site) => ({ ...site, state: 'done' })), done: true, onDone: (detail) => heard.push(detail) });
    assert.deepEqual(first, []);
    assert.equal(heard.length, 1, 'one callback');
    assert.equal(heard[0].query, 'kit', 'the query shown');
    assert.deepEqual(drive.events().filter((event) => event.startsWith('web-search-done')).length, 1, 'one event');

    const todo = [];
    const list = await drive.mount('TodoList', { items: ['Parse', 'Draft'], done: true, onDone: (detail) => todo.push(detail) });
    await list.update({ items: ['Parse', 'Draft'], done: true, onDone: (detail) => todo.push(detail) });
    // New data that leaves it done reaches the script's sync(), which tells no one again.
    await list.update({ items: ['Parse', 'Draft'], done: true, collapsed: true, onDone: (detail) => todo.push(detail) });
    await list.update({ items: ['Parse', 'Draft', 'Wire'], done: true, collapsed: true, onDone: (detail) => todo.push(detail) });
    assert.deepEqual(todo, [{ items: ['Parse', 'Draft'], current: 2 }]);
    assert.equal(drive.events().filter((event) => event.startsWith('todo-list-done')).length, 1, 'one event');
    assert.equal(list.current().querySelector('.nk-roll-count').textContent.trim(), '3/3', 'the new items drawn, done');
}

/**
 * A done source with an address is a link to its page, a tab stop: https:// before an address
 * without a scheme, so an address like `javascript:…` stays a harmless one. A source not done, or
 * with no address, has no href, so no tab stop. The link gains its href when its source is done.
 */
export async function checkSourceLinks(drive) {
    const sources = [
        { title: 'Neura', url: 'neura.dev', state: 'done' },
        { title: 'Docs', url: 'https://docs.neura.dev', state: 'loading' },
        { title: 'Odd', url: 'javascript:alert(1)', state: 'done' },
        { title: 'Bare', state: 'done' },
        { title: 'Number', url: 42, state: 'done' },
    ];
    const widget = await drive.mount('WebSearch', { sources });
    const hrefs = () => [...widget.current().querySelectorAll('.nk-ws-site > a.nk-ws-link')].map((a) => a.getAttribute('href'));
    assert.deepEqual(hrefs(), ['https://neura.dev', null, 'https://javascript:alert(1)', null, 'https://42']);
    for (const a of widget.current().querySelectorAll('.nk-ws-link')) {
        assert.equal(a.getAttribute('target'), '_blank');
        assert.equal(a.getAttribute('rel'), 'noopener noreferrer');
    }
    // The link holds its own click back: the row's click opens the page, once.
    const link = widget.current().querySelectorAll('.nk-ws-link')[1];
    const click = new link.ownerDocument.defaultView.MouseEvent('click', { bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    assert.equal(click.defaultPrevented, true, 'the link holds its own back');
    await widget.update({ sources: sources.map((site) => ({ ...site, state: 'done' })) });
    assert.deepEqual(hrefs(), ['https://neura.dev', 'https://docs.neura.dev', 'https://javascript:alert(1)', null, 'https://42']);
}

/** A new list with props that stay the same: drawn as a fresh widget given them would be. */
export async function checkNewListPlaced(drive) {
    const done = [{ title: 'One', url: 'one.dev', state: 'done' }, { title: 'Two', url: 'two.dev', state: 'done' }];
    const search = await drive.mount('WebSearch', { sources: done, done: false });
    await search.update({ sources: [...done, { title: 'Late', url: 'late.dev', state: 'pending' }], done: false });
    assert.deepEqual([...search.current().querySelectorAll('.nk-ws-site')].map((li) => li.dataset.state), ['done', 'done', 'pending']);

    const thinking = await drive.mount('ThinkingState', { reasoning: ['One'], revealed: 5 });
    await thinking.update({ reasoning: ['One', 'Two'], revealed: 5 });
    assert.equal(thinking.current().querySelectorAll('.nk-tr-sentence').length, 2, 'every step, as five are asked for');

    const todo = await drive.mount('TodoList', { items: ['Parse', 'Draft', 'Wire'], current: 1 });
    await todo.update({ items: ['Parse', 'Draft', 'Wire', 'Ship'], current: 1 });
    assert.equal(todo.current().querySelector('.nk-roll-count').textContent.trim(), '1/4');
}

/** The timers set from now on that have neither run nor been cleared. */
function trackTimers() {
    const set = globalThis.setTimeout;
    const clear = globalThis.clearTimeout;
    const pending = new Set();
    globalThis.setTimeout = (fn, ms, ...args) => {
        const id = set((...given) => {
            pending.delete(id);
            if (typeof fn === 'function') fn(...given);
        }, ms, ...args);
        pending.add(id);
        return id;
    };
    globalThis.clearTimeout = (id) => {
        pending.delete(id);
        clear(id);
    };
    return {
        get count() {
            return pending.size;
        },
        stop() {
            globalThis.setTimeout = set;
            globalThis.clearTimeout = clear;
        },
    };
}

/** Taken away while it plays: no timer left, no event, no callback. */
export async function checkTeardown(drive) {
    const timers = trackTimers();
    const heard = [];
    // Each would be done in 300 to 400ms, the search played again 3.6s on.
    const search = await drive.mount('WebSearch', { autoPlay: true, loop: true, sources: [{ title: 'One', url: 'one.dev', discover: 300, finish: 400 }], onDone: (detail) => heard.push(detail) });
    const list = await drive.mount('TodoList', { autoPlay: true, startDelay: 300, stepMs: 50, items: ['A', 'B'], onDone: (detail) => heard.push(detail) });
    const thinking = await drive.mount('ThinkingState', { reasoning: STEPS, autoPlay: true, delays: [300, 10, 10] });
    const before = drive.events().length;
    await search.unmount();
    await list.unmount();
    await thinking.unmount();
    await drive.pause(500);
    timers.stop();
    assert.deepEqual(heard, []);
    assert.equal(drive.events().length, before);
    assert.equal(timers.count, 0, 'no timer left: the loop and the done ones cleared');
}

/** Items that come with a status are the app's: the list does not play them. */
export async function checkStatusesDoNotPlay(drive) {
    const widget = await drive.mount('TodoList', { autoPlay: true, startDelay: 10, stepMs: 20, items: [{ label: 'A', status: 'pending' }, 'B'] });
    await drive.pause(120);
    assert.equal(widget.root.querySelector('.nk-roll-count').textContent, '0/2');
    assert.ok(widget.root.querySelector('.nk-todo-list-icon'));
}

/** Reasoning that arrives after the first drawing: the widget becomes the reasoning, measured. */
export async function checkReasoningArrives(drive) {
    const widget = await drive.mount('ThinkingState', { label: 'Working' });
    assert.equal(widget.root.tagName, 'SPAN');
    await widget.update({ label: 'Working', reasoning: STEPS, revealed: 1 });
    const root = widget.current();
    assert.equal(root.getAttribute('data-variant'), 'reasoning');
    assert.equal(root.querySelector('.nk-tr-label').textContent, 'Working');
    assert.equal(root.querySelector('.nk-tr-viewport').style.height, '20px');
}

/** A capped reasoning scrolled, shut and opened again: it opens at its top. */
export async function checkOpensAtTop(drive) {
    const widget = await drive.mount('ThinkingState', { reasoning: STEPS, done: true, open: true, maxHeight: 40 });
    const viewport = widget.root.querySelector('.nk-tr-viewport');
    await drive.scroll(viewport, 28);
    assert.equal(viewport.scrollTop, 28);
    const header = widget.root.querySelector('.nk-tr-header');
    await drive.click(header);
    await drive.click(header);
    assert.equal(viewport.scrollTop, 0, 'back at the top');
    assert.match(viewport.style.maskImage, /#000 0px/, 'no fade at the top');
}
