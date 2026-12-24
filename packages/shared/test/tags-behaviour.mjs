import assert from 'node:assert/strict';
import { TAGS_FIELD, tagsSuggestion, tagsTag } from './tags.mjs';

/**
 * The tags input where the components leave Blade on purpose (each a fault of its script,
 * which tests/js/parity/tags-states.test.ts shows in Blade), and what the app does to it.
 * `drive` is the package's: mount(props) gives the tags input (an app holding its props:
 * `update` gives new ones), play(el, steps), pause(ms).
 */

const field = (root) => root.querySelector(TAGS_FIELD);
const tags = (root) => [...root.querySelectorAll('.flex-wrap > div > span')].map((span) => span.textContent);
const suggestions = (root) => root.querySelector('.max-w-40');
const shown = (el) => el.style.display !== 'none';
const message = (root) => root.querySelector('[id$="-error"]');
const type = (text) => ({ type: text, on: TAGS_FIELD });
const key = (name) => ({ key: name, on: TAGS_FIELD });
const FOCUS = { focus: TAGS_FIELD };
const add = (...names) => names.flatMap((name) => [type(name), key('Enter')]);
const paste = (text) => ({ together: [{ paste: text, on: TAGS_FIELD }, type(text)] });
const SUGGESTIONS = ['vue', 'react', 'svelte', 'solid', 'angular', 'astro', 'alpine'];

/** The app's tags are read and followed, each change made in the field sent; nothing at load. */
export async function checkTagsAppValue(drive) {
    const changes = [];
    const onChange = (next) => changes.push(next);
    const input = await drive.mount({ value: ['vue'], onChange });
    const root = input.current();
    assert.deepEqual(tags(root), ['vue']);
    await drive.play(root, [FOCUS, ...add('react')]);
    assert.deepEqual(changes, [['vue', 'react']], 'the tag added, nothing at load');
    await input.update({ value: ['a', 'b'], onChange });
    assert.deepEqual(tags(root), ['a', 'b'], "the app's tags drawn");
    await input.update({ value: 'one', onChange });
    assert.deepEqual(tags(root), ['one'], 'one value, one tag');
    await input.update({ value: null, onChange });
    assert.deepEqual(tags(root), []);
    assert.deepEqual(changes, [['vue', 'react']], "the app's own changes not sent back");
    await input.unmount();
}

/** Sorted tags reach the app as drawn; the app's are drawn sorted, not sent back. */
export async function checkTagsSorted(drive) {
    const changes = [];
    const onChange = (next) => changes.push(next);
    const input = await drive.mount({ value: ['c', 'a'], sortTags: true, onChange });
    const root = input.current();
    assert.deepEqual(tags(root), ['a', 'c']);
    await drive.play(root, [FOCUS, ...add('b')]);
    assert.deepEqual(tags(root), ['a', 'b', 'c']);
    assert.deepEqual(changes, [['a', 'b', 'c']]);
    const down = await drive.mount({ sortTags: true, sortDirection: 'desc', onChange });
    await drive.play(down.current(), [FOCUS, ...add('b', 'c', 'a')]);
    assert.deepEqual(tags(down.current()), ['c', 'b', 'a']);
    await down.unmount();
    await input.unmount();
}

/** A suggestion taken with the mouse adds itself alone, however long it is held; the field keeps the focus. */
export async function checkTagsSuggestionClick(drive) {
    const quick = await drive.mount({ suggestions: SUGGESTIONS });
    await drive.play(quick.current(), [FOCUS, type('re'), { wait: 200 }, { down: tagsSuggestion(1) }, { up: tagsSuggestion(1) }, { wait: 200 }]);
    assert.deepEqual(tags(quick.current()), ['react']);
    assert.equal(field(quick.current()).value, '');
    assert.equal(quick.current().ownerDocument.activeElement, field(quick.current()), 'the field keeps the focus');
    await quick.unmount();
    const held = await drive.mount({ suggestions: SUGGESTIONS });
    await drive.play(held.current(), [FOCUS, type('re'), { wait: 200 }, { down: tagsSuggestion(1) }, { wait: 200 }, { up: tagsSuggestion(1) }, { wait: 200 }]);
    assert.deepEqual(tags(held.current()), ['react'], 'held past the leave');
    await held.unmount();
}

/** Once a tag is sent with Enter or a split key the suggestions are looked up again; the keys walk only a list shown. */
export async function checkTagsSuggestionsAfterAdd(drive) {
    const input = await drive.mount({ suggestions: SUGGESTIONS });
    const root = input.current();
    await drive.play(root, [FOCUS, type('r'), { wait: 200 }]);
    assert.ok(shown(suggestions(root)), 'suggested');
    await drive.play(root, [key('Enter'), { wait: 200 }]);
    assert.deepEqual(tags(root), ['r']);
    assert.ok(!shown(suggestions(root)), 'nothing typed, nothing suggested');
    await drive.play(root, [key('ArrowDown'), key('Enter'), { wait: 50 }]);
    assert.deepEqual(tags(root), ['r'], 'a hidden list is not walked');
    await drive.play(root, [type('so,'), { wait: 200 }]);
    assert.deepEqual(tags(root), ['r', 'so']);
    assert.ok(!shown(suggestions(root)), 'after a split key, nothing suggested');
    await input.unmount();
}

/** A paste makes a tag of each part, a split key at its end too; with createOnPaste off it stays text. */
export async function checkTagsPaste(drive) {
    const input = await drive.mount({});
    await drive.play(input.current(), [FOCUS, paste('vue,react,'), { wait: 50 }]);
    assert.deepEqual(tags(input.current()), ['vue', 'react']);
    assert.equal(field(input.current()).value, '');
    await input.unmount();
    const kept = await drive.mount({ createOnPaste: false });
    await drive.play(kept.current(), [FOCUS, paste('vue,react,'), { wait: 50 }]);
    assert.deepEqual(tags(kept.current()), [], 'no tags');
    assert.equal(field(kept.current()).value, 'vue,react,', 'the text kept');
    await kept.unmount();
}

/** A tag dropped on itself, or whose drag ends elsewhere, is let go. */
export async function checkTagsDragLetGo(drive) {
    const input = await drive.mount({ defaultValue: ['a', 'b', 'c'] });
    const root = input.current();
    await drive.play(root, [{ drag: 'dragstart', on: tagsTag(1) }, { drag: 'drop', on: tagsTag(1) }, { wait: 20 }]);
    assert.ok(!root.querySelector(tagsTag(1)).classList.contains('opacity-50'), 'dropped on itself');
    await drive.play(root, [{ drag: 'dragstart', on: tagsTag(2) }, { drag: 'dragend', on: tagsTag(2) }, { wait: 20 }]);
    assert.ok(!root.querySelector(tagsTag(2)).classList.contains('opacity-50'), 'dropped outside');
    await drive.play(root, [{ drag: 'dragstart', on: tagsTag(1) }, { drag: 'drop', on: tagsTag(3) }, { drag: 'dragend', on: tagsTag(3) }, { wait: 20 }]);
    assert.deepEqual(tags(root), ['b', 'c', 'a'], 'moved');
    assert.equal(root.querySelectorAll('.opacity-50').length, 0);
    await input.unmount();
}

/** Each message is shown its 3 s, a second one too. */
export async function checkTagsMessageTime(drive) {
    const input = await drive.mount({ defaultValue: ['vue'], maxTagLength: 3 });
    const root = input.current();
    await drive.play(root, [FOCUS, ...add('vue'), { wait: 2000 }, ...add('toolong'), { wait: 1200 }]);
    assert.ok(shown(message(root)), 'the second message, 1.2 s in');
    assert.equal(message(root).textContent, 'Invalid tag format');
    await drive.play(root, [{ wait: 2100 }]);
    assert.ok(!shown(message(root)), 'gone after its 3 s');
    await input.unmount();
}

/** A form gets `name[]` for each tag, in their order; nothing while disabled, nor without a name. */
export async function checkTagsForm(drive) {
    const sent = (root) => [...root.querySelectorAll('input[type=hidden]')].filter((el) => !el.disabled).map((el) => [el.name, el.value]);
    const input = await drive.mount({ name: 'labels', defaultValue: ['vue', 'react'] });
    assert.deepEqual(sent(input.current()), [['labels[]', 'vue'], ['labels[]', 'react']]);
    await drive.play(input.current(), [FOCUS, ...add('svelte'), { click: `${tagsTag(1)} > button` }]);
    assert.deepEqual(sent(input.current()), [['labels[]', 'react'], ['labels[]', 'svelte']]);
    await input.update({ name: 'labels[]', defaultValue: [] });
    assert.deepEqual(sent(input.current()), [['labels[]', 'react'], ['labels[]', 'svelte']], 'the brackets once');
    await input.update({ name: 'labels', disabled: true });
    assert.deepEqual(sent(input.current()), []);
    await input.update({});
    assert.equal(input.current().querySelectorAll('input[type=hidden]').length, 0);
    await input.unmount();
}

/** Two in one app, in `host`, starting with "vue": each field names its own message. */
export async function checkTagsTwo(drive, host) {
    const [first, second] = host.children[0].children;
    assert.notEqual(message(first).id, message(second).id);
    await drive.play(second, [FOCUS, ...add('vue')]);
    assert.equal(field(second).getAttribute('aria-describedby'), message(second).id);
    assert.ok(shown(message(second)) && !shown(message(first)));
}

/** Taken away with its message's timer running: nothing runs after. */
export async function checkTagsUnmount(drive) {
    const input = await drive.mount({ defaultValue: ['vue'] });
    await drive.play(input.current(), [FOCUS, ...add('vue')]);
    await input.unmount();
    await drive.pause(3100);
}
