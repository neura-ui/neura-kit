import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bladeRoot, compare } from './markup.mjs';
import { freeze } from './live.mjs';

/**
 * The tags input's states: tests/fixtures/tags-states.json, from
 * tests/js/parity/tags-states.test.ts (its cases in tests/fixtures/markup.json, run by Alpine),
 * played and checked here by packages/{react,vue}/test/tags-input.test.mjs.
 */

/** The page a tags input is drawn on (live.mjs): its suggestions' place is no race. */
export { widePage } from './live.mjs';

export const tagsStates = () => JSON.parse(readFileSync(new URL('../../../tests/fixtures/tags-states.json', import.meta.url), 'utf8'));

export const TAGS_FIELD = 'input[role=textbox]';
export const TAGS_CLEAR = '.justify-between > button';
export const tagsSuggestion = (n) => `.max-w-40 > div:nth-of-type(${n})`;
export const tagsTag = (n) => `.flex-wrap > div:nth-of-type(${n})`;
export const tagsRemove = (n) => `${tagsTag(n)} > button`;

const type = (text) => ({ type: text, on: TAGS_FIELD });
const key = (name) => ({ key: name, on: TAGS_FIELD });
const FOCUS = { focus: TAGS_FIELD };
const BLUR = { blur: TAGS_FIELD };
const ENTER = key('Enter');
/** Tags typed one by one, each sent with Enter. */
const add = (...tags) => tags.flatMap((tag) => [type(tag), ENTER]);
/** Text pasted in the field: the paste, then the text the browser puts in, in one task. */
const paste = (text) => ({ together: [{ paste: text, on: TAGS_FIELD }, type(text)] });
const SETTLED = { wait: 200 };
const drag = (name, n) => ({ drag: name, on: tagsTag(n) });
const SUGGESTIONS = 'tags input: a name, suggestions, three at most';

/** [name, case, steps, extra]: `manual` frames by hand; `model`, the app's tags (wire:model). */
export const TAGS = [
    ['at rest', 'tags input: default', []],
    ['suggestions, three at most: at rest', SUGGESTIONS, []],
    ['no counter, no clear, red pills: at rest', 'tags input: no counter, no clear, red pills', []],
    ['counter only, a suffix: at rest', 'tags input: counter only, a suffix', []],
    ['clear only: at rest', 'tags input: clear only', []],
    ['disabled, sizes: at rest', 'tags input: disabled, sizes', []],
    ['words, placeholder, its attributes: at rest', 'tags input: words, placeholder, its attributes', []],
    ['a size it does not know: at rest', 'tags input: a size it does not know', []],
    ['focused', 'tags input: default', [FOCUS]],
    ['typed', 'tags input: default', [FOCUS, type('vue')]],
    ['one added with Enter', 'tags input: default', [FOCUS, ...add('vue')]],
    ['three added', 'tags input: default', [FOCUS, ...add('vue', 'react', 'svelte')]],
    ['added with spaces around', 'tags input: default', [FOCUS, ...add('  vue  ')]],
    ['Enter with nothing typed', 'tags input: default', [FOCUS, type('  '), ENTER]],
    ['split by a space', 'tags input: default', [FOCUS, type('vue ')]],
    ['split by a comma', 'tags input: default', [FOCUS, type('vue'), type('vue,')]],
    ['split by a semicolon', 'tags input: default', [FOCUS, type('vue;')]],
    ['a split key alone', 'tags input: default', [FOCUS, type(',')]],
    ['a split key inside', 'tags input: default', [FOCUS, type('a,b'), ENTER]],
    ['its own split key', 'tags input: duplicates, a key of its own, no blur, no paste, no trim', [FOCUS, type('vue|'), type('a b,c|')]],
    ['added on blur', 'tags input: default', [FOCUS, type('vue'), BLUR]],
    ['not added on blur', 'tags input: duplicates, a key of its own, no blur, no paste, no trim', [FOCUS, type('vue'), BLUR]],
    ['Backspace with nothing typed', 'tags input: default', [FOCUS, ...add('vue', 'react'), key('Backspace')]],
    ['Backspace with text', 'tags input: default', [FOCUS, ...add('vue'), type('re'), key('Backspace')]],
    ['Backspace with no tags', 'tags input: default', [FOCUS, key('Backspace')]],
    ['a twin', 'tags input: default', [FOCUS, ...add('vue', 'Vue')]],
    ['a twin, its message gone', 'tags input: default', [FOCUS, ...add('vue', 'Vue'), { wait: 3100 }]],
    ['a twin, then a tag', 'tags input: default', [FOCUS, ...add('vue', 'vue', 'react')]],
    ['a twin, a frame in', 'tags input: default', [FOCUS, ...add('vue', 'vue'), { tick: 1 }], { manual: true }],
    ['a twin, two frames in', 'tags input: default', [FOCUS, ...add('vue', 'vue'), { tick: 2 }], { manual: true }],
    ['twins allowed', 'tags input: duplicates, a key of its own, no blur, no paste, no trim', [FOCUS, ...add('vue', 'vue', ' x ')]],
    ['rules: too short', 'tags input: rules', [FOCUS, ...add('a')]],
    ['rules: too long', 'tags input: rules', [FOCUS, ...add('abcdef')]],
    ['rules: a character it does not allow', 'tags input: rules', [FOCUS, ...add('ab1')]],
    ['rules: a word it blocks', 'tags input: rules', [FOCUS, ...add('BAD'), ...add('worse')]],
    ['rules: kept', 'tags input: rules', [FOCUS, ...add('ok', 'abcde')]],
    ['three at most: reached', SUGGESTIONS, [FOCUS, ...add('x', 'y', 'z')]],
    ['three at most: a fourth pasted', SUGGESTIONS, [FOCUS, ...add('a', 'b'), paste('c,d'), SETTLED]],
    ['three at most: one removed', SUGGESTIONS, [FOCUS, ...add('x', 'y', 'z'), { click: tagsRemove(2) }]],
    ['suggested', SUGGESTIONS, [FOCUS, type('r')]],
    ['suggested, five at most', SUGGESTIONS, [FOCUS, type('e')]],
    ['suggested, none', SUGGESTIONS, [FOCUS, type('zz')]],
    ['suggested, then emptied', SUGGESTIONS, [FOCUS, type('r'), SETTLED, type(''), SETTLED]],
    ['suggested, a frame in', SUGGESTIONS, [FOCUS, type('r'), { tick: 1 }], { manual: true }],
    ['suggested, two frames in', SUGGESTIONS, [FOCUS, type('r'), { tick: 2 }], { manual: true }],
    ['suggested, then emptied, a frame in', SUGGESTIONS, [FOCUS, type('r'), { tick: 2 }, { wait: 250 }, type(''), { tick: 1 }], { manual: true }],
    ['suggested, then emptied, two frames in', SUGGESTIONS, [FOCUS, type('r'), { tick: 2 }, { wait: 250 }, type(''), { tick: 2 }], { manual: true }],
    ['suggested, the arrows down', SUGGESTIONS, [FOCUS, type('r'), key('ArrowDown'), key('ArrowDown')]],
    ['suggested, the arrow up', SUGGESTIONS, [FOCUS, type('r'), key('ArrowUp')]],
    ['suggested, round the end', SUGGESTIONS, [FOCUS, type('r'), key('ArrowDown'), key('ArrowDown'), key('ArrowDown'), key('ArrowDown')]],
    ['suggested, the arrows and Enter', SUGGESTIONS, [FOCUS, type('r'), key('ArrowDown'), key('ArrowDown'), ENTER, SETTLED]],
    ['suggested, one taken already', SUGGESTIONS, [FOCUS, ...add('react'), type('r')]],
    ['suggested, Enter on a suggestion', SUGGESTIONS, [FOCUS, type('r'), { key: 'Enter', on: tagsSuggestion(2) }, SETTLED]],
    ['suggested, the arrows with none', 'tags input: default', [FOCUS, type('x'), key('ArrowDown'), key('ArrowUp')]],
    ['removed', 'tags input: default', [FOCUS, ...add('vue', 'react', 'svelte'), { click: tagsRemove(2) }]],
    ['all cleared', 'tags input: default', [FOCUS, ...add('vue', 'react'), { click: TAGS_CLEAR }]],
    ['all cleared after a twin', 'tags input: default', [FOCUS, ...add('vue', 'vue'), { click: TAGS_CLEAR }]],
    ['pasted', 'tags input: default', [FOCUS, paste('vue,react;svelte'), SETTLED]],
    ['pasted, one word', 'tags input: default', [FOCUS, paste('vue'), SETTLED]],
    ['pasted, twins', 'tags input: default', [FOCUS, paste('vue,vue,react'), SETTLED]],
    ['pasted, not split', 'tags input: duplicates, a key of its own, no blur, no paste, no trim', [FOCUS, paste('vue,react'), SETTLED]],
    ['dragged', 'tags input: default', [FOCUS, ...add('a', 'b', 'c'), drag('dragstart', 1)]],
    ['dragged and dropped', 'tags input: default', [FOCUS, ...add('a', 'b', 'c'), drag('dragstart', 1), drag('dragover', 3), drag('drop', 3)]],
    ['dragged back', 'tags input: default', [FOCUS, ...add('a', 'b', 'c'), drag('dragstart', 3), drag('dragover', 1), drag('drop', 1)]],
    ['only suggestions: two of them', 'tags input: only suggestions, sorted', [FOCUS, type('gam'), key('ArrowDown'), ENTER, type('alp'), key('ArrowDown'), ENTER]],
    ['only suggestions: another word', 'tags input: only suggestions, sorted', [FOCUS, ...add('zeta')]],
    ['only suggestions: its case', 'tags input: only suggestions, sorted', [FOCUS, ...add('delta')]],
    ['sorted down', 'tags input: sorted down', [FOCUS, ...add('b', 'c', 'a')]],
    ['a twin, its words', 'tags input: words, placeholder, its attributes', [FOCUS, ...add('a', 'a')]],
    ['two at most, its words', 'tags input: words, placeholder, its attributes', [FOCUS, ...add('a'), paste('b,c'), SETTLED]],
    ['too long, its words', 'tags input: words, placeholder, its attributes', [FOCUS, ...add('x'.repeat(51))]],
    ['starting tags: at rest', 'tags input: starting tags', []],
    ['starting tags: one removed, one added', 'tags input: starting tags', [{ click: tagsRemove(1) }, FOCUS, ...add('svelte')]],
    ['one starting tag', 'tags input: one starting tag', []],
    ['a name: a field for each tag', 'tags input: starting tags, a name', []],
    ['a name: one removed, one added', 'tags input: starting tags, a name', [{ click: tagsRemove(1) }, FOCUS, ...add('svelte')]],
    ['a name, disabled: nothing sent', 'tags input: starting tags, a name, disabled', []],
    ['wire: at rest', 'tags input: wire:model', [], { model: ['vue', 'react'] }],
    ['wire: one value', 'tags input: wire:model', [], { model: 'vue' }],
    ['wire: added', 'tags input: wire:model', [FOCUS, ...add('svelte')], { model: ['vue'] }],
    ['wire: removed', 'tags input: wire:model', [{ click: tagsRemove(1) }], { model: ['vue', 'react'] }],
    ['wire: the app sets tags', 'tags input: wire:model', [{ sync: { value: ['a', 'b', 'c'] } }], { model: ['vue'] }],
    ['wire: the app empties them', 'tags input: wire:model', [{ sync: { value: null } }], { model: ['vue'] }],
    ['wire, live: added', 'tags input: wire:model.live, suggestions', [FOCUS, ...add('solid')], { model: [] }],
].map(([name, kase, steps, extra = {}]) => ({ name: `tags: ${name}`, case: kase, steps, ...extra }));

/** Where the focus is: the field, a suggestion, a button, or nothing. */
export function tagsFocus(root) {
    const active = root.ownerDocument.activeElement;
    if (!active || active === root.ownerDocument.body || !root.contains(active)) return null;
    return active.matches(TAGS_FIELD) ? 'field' : active.tagName.toLowerCase();
}

/**
 * One state of a component, against Blade's: the markup in live mode, the text drawn (the
 * spaces the walker leaves out: between a tag and its button, in the counter), the focus and
 * what the app was told.
 */
export function checkTagsState(state, mine, caught) {
    const blade = bladeRoot(state.html);
    // The field's id: Alpine's $id in Blade, React's or Vue's useId here.
    compare(blade, freeze(mine), { live: true, ids: /tags-input-[\w-]+/g });
    assert.equal(drawnText(mine), drawnText(blade), 'the text drawn');
    assert.equal(caught.focus, state.focus, 'the focus');
    // Blade's first set is the tags it read at load, sent back to $wire: the packages send nothing then.
    if (state.sets) assert.deepEqual(caught.sets, state.sets.slice(1), 'what the app was told');
    // The app's tags as a list (Blade's echo makes a list of one value).
    if ('value' in state) assert.deepEqual(asList(caught.value), asList(state.value), "the app's tags");
}

const asList = (value) => (Array.isArray(value) ? value : value ? [value] : []);

/**
 * The text a reader sees, line by line: each run of spaces as one, the hidden and templates
 * left out. A block (a div, a field) or a flex item stands on a line of its own, as a browser
 * lays them out: the spaces around it draw nothing; inside a line they do (a tag's text and
 * its button, the counter's number and its words).
 */
export function drawnText(root) {
    let text = '';
    const BREAK = '\u0000';
    const BLOCKS = new Set(['DIV', 'P', 'UL', 'OL', 'LI', 'INPUT', 'TEXTAREA']);
    const apart = (el) => BLOCKS.has(el.tagName) || /(^|\s)(inline-)?(flex|grid)(\s|$)/.test(el.parentElement?.className ?? '');
    const walk = (node) => {
        if (node.nodeType === 3) text += node.textContent.replace(/\s+/g, ' ');
        if (node.nodeType !== 1) return;
        if (node.tagName === 'TEMPLATE' || node.style?.display === 'none') return;
        const line = apart(node);
        if (line) text += BREAK;
        node.childNodes.forEach(walk);
        if (line) text += BREAK;
    };
    walk(root);
    return text
        .split(BREAK)
        .map((part) => part.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .join(' | ');
}

/** The tag's looks (the "tags input tag:" cases, its partial alone in Blade): the props each takes. */
export const TAG_CASES = Object.fromEntries(
    ['default', 'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose', 'odd'].flatMap((tagColor) =>
        ['rounded', 'pill'].map((tagVariant) => [`tags input tag: ${tagColor}, ${tagVariant}`, { tagColor, tagVariant }]),
    ),
);
