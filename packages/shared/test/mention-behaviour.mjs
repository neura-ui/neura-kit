import assert from 'node:assert/strict';

/**
 * What the mention input's states (mention-states.json) cannot show, checked the same way in
 * React and Vue: the app's text and mentions, new lists, two people with one id, the panel as it
 * leaves and as it first shows (tests/js/mention-input/view.test.ts holds the view to the same),
 * and where the components part from the view on purpose (shared/src/mention-input.ts says
 * where). `drive` is each package's: mount(name,
 * props), play(el, steps), key(el, key) (drawn, no frame let by), pause(ms), editing,
 * model(value, heard), mentions(list), hooks(added, sent, changes).
 */

const T = '.nk-mention-input';
const PEOPLE = [
    { id: 'u1', name: 'Alice Martin', role: 'Design' },
    { id: 'u2', name: 'Bob Stone', role: 'Engineering' },
    { id: 'u4', name: 'Dan Alvarez' },
];
const CHANNELS = [
    { id: 'c1', name: 'general', description: 'Company news', members: 42 },
    { id: 'c2', name: 'design', description: 'Crits and reviews' },
];
const TEXT = 'Hi @Alice Martin, see #design';
const MENTIONS = [
    { kind: 'person', id: 'u1', label: 'Alice Martin', start: 3, end: 16 },
    { kind: 'channel', id: 'c2', label: 'design', start: 22, end: 29 },
];

const field = (root) => root.querySelector(T);
const hidden = (root) => root.querySelector('input[type="hidden"]').value;
const tokens = (root) => [...root.querySelectorAll('.nk-mention-mirror .nk-mention-token')].map((token) => `${token.dataset.kind}:${token.textContent}`);
const open = (root) => field(root).getAttribute('aria-expanded') === 'true';
const options = (root) => [...root.querySelectorAll('.nk-mention-option')].map((option) => option.querySelector('.nk-mention-name').textContent);
const active = (root) => root.querySelector('.nk-mention-option[aria-selected="true"]')?.querySelector('.nk-mention-name').textContent ?? null;
const type = (text) => [{ focus: T }, { insert: text, on: T }];

export async function checkMentionFromApp(drive) {
    const heard = [];
    const base = { people: PEOPLE, channels: CHANNELS, mentions: MENTIONS, name: 'reply' };
    const input = await drive.mount('MentionInput', { ...base, ...drive.model(TEXT, heard) });
    assert.deepEqual(tokens(input.current()), ['person:@Alice Martin', 'channel:#design'], 'the tokens, drawn');
    assert.equal(hidden(input.current()), 'Hi <@u1>, see <#c2>');

    await input.update({ ...base, ...drive.model(`${TEXT}!`, heard) });
    assert.equal(field(input.current()).value, `${TEXT}!`, "the app's text, in the field");
    assert.deepEqual(tokens(input.current()), ['person:@Alice Martin', 'channel:#design'], 'the mentions it still reads, kept');
    assert.equal(hidden(input.current()), 'Hi <@u1>, see <#c2>!');

    await input.update({ ...base, ...drive.model(`Oh, ${TEXT}!`, heard) });
    assert.deepEqual(tokens(input.current()), ['person:@Alice Martin', 'channel:#design'], 'at their new places');
    assert.equal(hidden(input.current()), 'Oh, Hi <@u1>, see <#c2>!');

    // Not "Goo<@u1>ryone<#c2>", the mentions kept at their old places.
    await input.update({ ...base, ...drive.model('Good morning everyone', heard) });
    assert.deepEqual(tokens(input.current()), [], 'none read in a new text');
    assert.equal(hidden(input.current()), 'Good morning everyone');
    assert.equal(input.current().querySelector('.nk-mention-mirror').innerHTML, 'Good morning everyone');

    await input.update({ ...base, ...drive.model('', heard) });
    assert.equal(field(input.current()).value, '');
    assert.equal(hidden(input.current()), '', 'not "<#c<@u1>"');
    assert.deepEqual(heard, [], 'the app does not hear its own text back');

    await drive.play(input.current(), type('@b'));
    assert.equal(heard.at(-1), '@b', 'what the user types is heard');
    await input.unmount();
}

export async function checkMentionAppMentions(drive) {
    const base = { people: PEOPLE, name: 'note', defaultValue: 'Ping @Bob Stone' };
    const input = await drive.mount('MentionInput', base);
    assert.equal(hidden(input.current()), 'Ping @Bob Stone');

    await input.update({ ...base, ...drive.mentions([{ kind: 'person', id: 'u2', label: 'Bob Stone', start: 5, end: 15 }]) });
    assert.equal(hidden(input.current()), 'Ping <@u2>', "the app's mentions");
    assert.deepEqual(tokens(input.current()), ['person:@Bob Stone']);

    await input.update({ ...base, ...drive.mentions([{ kind: 'person', id: 'u2', label: 'Bob Stone', start: 0, end: 10 }]) });
    assert.equal(hidden(input.current()), 'Ping @Bob Stone', 'a place that does not read as its token, left out');

    // Read against the text as the user left it, not the one the field started with.
    await drive.play(input.current(), [{ caret: T, at: 0 }, { insert: 'Hey ', on: T }]);
    await input.update({ ...base, ...drive.mentions(JSON.stringify([{ kind: 'person', id: 'u2', label: 'Bob Stone', start: 9, end: 19 }])) });
    assert.equal(hidden(input.current()), 'Hey Ping <@u2>', 'as JSON too');
    await input.unmount();
}

export async function checkMentionMismatched(drive) {
    // Not "Hel<@u1> are y<#c2>g", what falls there tinted and sent.
    const input = await drive.mount('MentionInput', { people: PEOPLE, channels: CHANNELS, name: 'reply', defaultValue: 'Hello there, how are you doing', mentions: MENTIONS });
    assert.deepEqual(tokens(input.current()), []);
    assert.equal(hidden(input.current()), 'Hello there, how are you doing');
    await input.unmount();

    // As a JSON string, as Blade takes them, and overlapping: the first kept.
    const overlapping = [MENTIONS[0], { kind: 'person', id: 'u9', label: 'Alice', start: 3, end: 9 }, MENTIONS[1]];
    const again = await drive.mount('MentionInput', { people: JSON.stringify(PEOPLE), name: 'reply', defaultValue: TEXT, mentions: JSON.stringify(overlapping) });
    assert.equal(hidden(again.current()), 'Hi <@u1>, see <#c2>');
    await again.unmount();
}

export async function checkMentionNewLists(drive) {
    const two = PEOPLE.slice(0, 2);
    const input = await drive.mount('MentionInput', { people: two, channels: CHANNELS });
    await drive.play(input.current(), [...type('Hey @'), { key: 'ArrowDown', on: T }]);
    assert.deepEqual(options(input.current()), ['Alice Martin', 'Bob Stone']);
    assert.equal(active(input.current()), 'Bob Stone');

    // The same lists, new arrays (an app that writes them in its render): nothing moves.
    await input.update({ people: two.map((person) => ({ ...person })), channels: CHANNELS.map((channel) => ({ ...channel })) });
    assert.ok(open(input.current()), 'still open');
    assert.equal(active(input.current()), 'Bob Stone', 'the active one kept');

    await input.update({ people: PEOPLE, channels: CHANNELS });
    assert.ok(open(input.current()), 'still open, with the new list');
    assert.deepEqual(options(input.current()), ['Alice Martin', 'Bob Stone', 'Dan Alvarez']);
    assert.equal(active(input.current()), 'Bob Stone', 'the active one kept');
    assert.equal(field(input.current()).value, 'Hey @', 'the text kept');
    assert.deepEqual([field(input.current()).selectionStart, field(input.current()).selectionEnd], [5, 5], 'the caret kept');
    assert.equal(input.current().ownerDocument.activeElement, field(input.current()), 'the focus kept');

    await input.update({ people: [], channels: CHANNELS });
    assert.ok(!open(input.current()), 'no one left to list: shut');

    // New rows: the field takes its new height at once.
    const before = field(input.current()).style.height;
    await input.update({ people: [], channels: CHANNELS, minRows: 4 });
    assert.notEqual(field(input.current()).style.height, before, 'grown to four rows');

    await input.update({ people: PEOPLE, channels: CHANNELS, maxSuggestions: 1 });
    await drive.play(input.current(), [{ insert: 'a', on: T }]);
    assert.deepEqual(options(input.current()), ['Alice Martin'], 'a new limit');
    await input.unmount();
}

export async function checkMentionOutside(drive) {
    const input = await drive.mount('MentionInput', { people: PEOPLE });
    await drive.play(input.current(), type('@'));
    assert.ok(open(input.current()));
    await drive.play(input.current(), [{ press: '.nk-mention-panel-label' }]);
    assert.ok(open(input.current()), 'a press on the panel keeps it');
    // A press on an option keeps the focus in the field (its default prevented), and chooses it.
    const { PointerEvent } = input.current().ownerDocument.defaultView;
    const press = new PointerEvent('pointerdown', { bubbles: true, cancelable: true });
    input.current().querySelector('.nk-mention-option').dispatchEvent(press);
    assert.ok(press.defaultPrevented, 'the press does not take the focus');
    await drive.pause(30);
    assert.equal(field(input.current()).value, '@Alice Martin ', 'chosen');
    await drive.play(input.current(), [{ insert: '@', on: T }]);
    assert.ok(open(input.current()), 'a new @ opens it');

    const outside = input.current().ownerDocument.createElement('button');
    input.current().ownerDocument.body.append(outside);
    await drive.play(input.current(), [{ press: 'body > button:last-child' }]);
    assert.ok(!open(input.current()), 'a press outside shuts it');

    await drive.play(input.current(), [{ insert: 'b', on: T }]);
    assert.ok(open(input.current()), 'typing opens it again');
    await drive.play(input.current(), [{ blurTo: 'body > button:last-child', from: T }]);
    assert.ok(!open(input.current()), 'the focus gone elsewhere shuts it');
    outside.remove();
    await input.unmount();
}

export async function checkMentionSameId(drive) {
    // Keyed by position: keyed by id, one would be dropped.
    const twins = [PEOPLE[0], { ...PEOPLE[1], id: 'u1' }, PEOPLE[2]];
    const input = await drive.mount('MentionInput', { people: twins });
    await drive.play(input.current(), type('@'));
    assert.deepEqual(options(input.current()), ['Alice Martin', 'Bob Stone', 'Dan Alvarez']);
    // Listed again in another order, then back: each twin drawn (no key drawn twice).
    await drive.play(input.current(), [{ insert: 'd', on: T }]);
    assert.deepEqual(options(input.current()), ['Dan Alvarez', 'Alice Martin']);
    await drive.play(input.current(), [{ caret: T, at: 1, to: 2 }, { insert: '', on: T }]);
    assert.deepEqual(options(input.current()), ['Alice Martin', 'Bob Stone', 'Dan Alvarez']);
    await input.unmount();
}

export async function checkMentionFadeKind(drive) {
    // Not "People" and initials as it leaves: the channels it listed.
    const input = await drive.mount('MentionInput', { people: PEOPLE, channels: CHANNELS });
    await drive.play(input.current(), type('See #de'));
    // Looked at before the next frame, while it leaves.
    await drive.key(field(input.current()), 'Tab');
    const panel = input.current().querySelector('.nk-mention-panel');
    assert.ok(panel.classList.contains('nk-menu-leaving'), 'leaving');
    assert.notEqual(panel.style.display, 'none', 'still drawn while it leaves');
    assert.equal(panel.querySelector('.nk-mention-panel-label').textContent, 'Channels');
    assert.deepEqual([...panel.querySelectorAll('.nk-mention-option')].map((option) => `${option.dataset.kind}:${option.querySelector('.nk-mention-avatar').textContent}`), ['channel:#']);
    await drive.pause(80);
    assert.equal(panel.style.display, 'none', 'gone');
    await input.unmount();
}

export async function checkMentionShownInMotion(drive) {
    // As x-show with x-transition draws it: the panel first shows in its "from" classes, a frame
    // is drawn so, and its "to" classes go on the next frame, where its $nextTick (the engine's
    // place) runs: the page is measured then, as the view's script does (view.test.ts). A panel
    // shown without them shows at once instead of fading in; one placed before it shows is
    // measured where it is not.
    const input = await drive.mount('MentionInput', { people: PEOPLE, channels: CHANNELS });
    const shell = input.current().querySelector('.nk-mention-shell');
    const panel = () => input.current().querySelector('.nk-mention-panel');
    const stageOf = () => panel().className.match(/nk-menu-(from|to|leaving)/)?.[0] ?? 'none';
    const measure = shell.getBoundingClientRect.bind(shell);
    const shown = [];
    const measured = [];
    let fresh = true;
    let hidden = true;
    const watch = new (shell.ownerDocument.defaultView.MutationObserver)(() => {
        const now = panel().style.display === 'none';
        if (hidden && !now) shown.push(stageOf());
        hidden = now;
    });
    watch.observe(panel(), { attributes: true, attributeFilter: ['style'] });
    shell.getBoundingClientRect = () => {
        if (fresh && panel().style.display !== 'none') {
            measured.push(stageOf());
            fresh = false;
        }
        return measure();
    };
    await drive.play(input.current(), type('@'));
    await drive.play(input.current(), [{ key: 'Escape', on: T }]);
    await drive.pause(300);
    assert.equal(panel().style.display, 'none', 'gone');
    fresh = true;
    await drive.play(input.current(), [{ insert: ' #', on: T }]);
    watch.disconnect();
    assert.deepEqual(shown, ['nk-menu-from', 'nk-menu-from'], 'each opening shows in its "from" classes');
    assert.deepEqual(measured, ['nk-menu-to', 'nk-menu-to'], 'and is placed once its "to" classes are on');
    await input.unmount();
}

export async function checkMentionHoverMoves(drive) {
    // An option turns active under a moving pointer; one the list brings under a still pointer
    // (as the view's popup motion grows it out of the field) is left as it is. The glide sets
    // off once for each option the pointer moves to, not again at each move over it.
    const input = await drive.mount('MentionInput', { people: PEOPLE });
    await drive.play(input.current(), [...type('@'), { key: 'ArrowDown', on: T }]);
    const glide = input.current().querySelector('.nk-mention-glide');
    const animate = glide.animate.bind(glide);
    let glides = 0;
    glide.animate = (...args) => {
        glides += 1;
        return animate(...args);
    };
    const option = (index) => `.nk-mention-option[data-index="${index}"]`;
    await drive.play(input.current(), [{ hover: option(0) }]);
    assert.equal(active(input.current()), 'Bob Stone', 'a pointer that did not move leaves the choice');
    assert.equal(glides, 0);
    await drive.play(input.current(), [{ move: option(0) }, { move: option(0) }, { move: option(0) }]);
    assert.equal(active(input.current()), 'Alice Martin', 'a pointer moved over it');
    assert.equal(glides, 1, 'the glide set off once');
    await input.unmount();
}

export async function checkMentionHeard(drive) {
    const added = [];
    const sent = [];
    const changes = [];
    const input = await drive.mount('MentionInput', { people: PEOPLE, submitOnEnter: true, ...drive.hooks(added, sent, changes) });
    await drive.play(input.current(), [...type('@b'), { key: 'Enter', on: T }]);
    const bob = { kind: 'person', id: 'u2', label: 'Bob Stone', start: 0, end: 10 };
    assert.deepEqual(added, [bob], 'onMentionAdd');
    assert.deepEqual(changes.at(-1), ['@Bob Stone ', [bob]], 'the text and its mentions');

    await drive.play(input.current(), [{ insert: 'hi', on: T }, { key: 'Enter', on: T }]);
    assert.deepEqual(sent, [{ text: '@Bob Stone hi', serialized: '<@u2> hi', mentions: [bob] }], 'onSubmit');
    assert.deepEqual(changes.at(-1), ['', []], 'then empty');
    assert.equal(field(input.current()).value, '');
    await input.unmount();
}

export async function checkMentionDisabled(drive) {
    // An aria-label given as an attribute names the field, as the prop does.
    const named = await drive.mount('MentionInput', { people: PEOPLE, 'aria-label': 'Reply' });
    assert.equal(field(named.current()).getAttribute('aria-label'), 'Reply');
    assert.equal(named.current().getAttribute('aria-label'), null, 'on the field, not the root');
    await named.unmount();

    const input = await drive.mount('MentionInput', { people: PEOPLE, disabled: true });
    assert.equal(input.current().getAttribute('data-disabled'), '');
    assert.ok(field(input.current()).disabled);
    await drive.play(input.current(), [{ insert: '@', on: T }]);
    assert.ok(!open(input.current()), 'no suggestions');

    await input.update({ people: PEOPLE, disabled: false });
    assert.equal(input.current().getAttribute('data-disabled'), null);
    assert.ok(!field(input.current()).disabled);
    await drive.play(input.current(), [{ caret: T, at: 1 }]);
    assert.ok(open(input.current()), 'enabled: the @ lists them');
    await input.unmount();
}

export async function checkMentionUnmount(drive) {
    const input = await drive.mount('MentionInput', { people: PEOPLE });
    const doc = input.current().ownerDocument;
    await drive.play(input.current(), type('@'));
    await input.unmount();
    doc.dispatchEvent(new doc.defaultView.Event('selectionchange'));
    doc.body.dispatchEvent(new doc.defaultView.PointerEvent('pointerdown', { bubbles: true }));
    await drive.pause(30);
}
