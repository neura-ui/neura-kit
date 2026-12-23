import assert from 'node:assert/strict';
import { documentListeners } from './actions.mjs';

/**
 * What the button groups do past the Blade states, where a component differs from a view:
 * drawn anew with new props, taken away, given the app's own handlers, its menu in a portal.
 * The same on both sides, through `drive`:
 * - mount(props, items) draws a ButtonGroup with `items` as ButtonGroupItem props in its slot
 *   (`icon: true` for an icon), and gives { host, root, update(props, items) };
 * - ebg(props) draws an ExpandingButtonGroup;
 * - play(root, steps) and pause(ms) let it run; cleanup() takes everything away;
 * - on: the names of the app's handlers (keydown: onKeyDown or onKeydown).
 */

const motion = () => globalThis.window.NEURA_KIT_MOTION;
const digits = (root) => [...root.querySelectorAll('[data-reel] .nk-group-reel-column')].map((column) => column.dataset.digit).join('');
const glyphs = (root) => [...root.querySelectorAll('[data-morph] .nk-group-morph-glyph')].map((glyph) => glyph.textContent).join('');

/** The data-digit writes under `node`, as they come. */
function digitWrites(node) {
    const seen = [];
    const observer = new globalThis.window.MutationObserver((list) => {
        for (const record of list) seen.push(record.target.dataset.digit);
    });
    observer.observe(node, { subtree: true, attributes: true, attributeFilter: ['data-digit'] });
    return { seen, stop: () => observer.disconnect() };
}

/**
 * A counter's content is its value when drawn and whenever the prop changes: a step moves the
 * page's number, a redraw with the same content leaves it, a new content rolls from where it is.
 */
export async function checkCounterRedraws({ mount, play, pause }) {
    const rolled = [];
    const counter = (content) => [
        { id: 'less', label: 'Less', step: -1, reel: 'qty', onSelect: (value) => rolled.push(value) },
        { id: 'qty', label: 'Quantity', content, min: 0 },
        { id: 'more', label: 'More', step: 1, reel: 'qty', onSelect: (value) => rolled.push(value) },
    ];
    const { root, update } = await mount({ label: 'Quantity' }, counter('3'));
    const reel = root.querySelector('[data-reel]');
    await play(root, [{ click: '[data-key=more]' }]);
    assert.equal(reel.dataset.reel, '4', 'a step moves the number');
    assert.equal(digits(root), '4');
    assert.deepEqual(rolled, [4], 'and hands it on');

    const writes = digitWrites(reel);
    await update({ label: 'Quantity, again' }, counter('3'));
    await pause(20);
    assert.equal(root.querySelector('[data-reel]'), reel, 'the same counter');
    assert.equal(reel.dataset.reel, '4', 'drawn anew with the same content: the number stays');
    assert.equal(digits(root), '4');
    await update({ label: 'Quantity' }, counter('4'));
    await pause(20);
    assert.deepEqual(writes.seen, [], 'given what it shows: nothing rolls');
    await update({ label: 'Quantity' }, counter('7'));
    await pause(20);
    assert.equal(reel.dataset.reel, '7', 'a new content rolls');
    assert.deepEqual(writes.seen, ['7'], 'once, from where it was');
    await update({ label: 'Quantity' }, counter('12'));
    await pause(20);
    assert.equal(digits(root), '12', 'a digit more');
    writes.stop();
    assert.deepEqual(rolled, [4], 'a new content is not a step');
}

/** A text's morph, the same: and a new text while its width still moves is lost, as in the view. */
export async function checkMorphRedraws({ mount, play, pause }) {
    const level = (content) => [
        { id: 'level', label: 'Level', content, values: ['Low', 'Medium', 'High'] },
        { id: 'up', label: 'Up', step: 1, reel: 'level' },
    ];
    const { root, update } = await mount({ label: 'Level' }, level('Low'));
    const morph = root.querySelector('[data-morph]');
    await play(root, [{ click: '[data-key=up]' }, { finish: 'motion' }]);
    await pause(20);
    assert.equal(morph.dataset.morph, 'Medium', 'a step moves the text');
    assert.equal(glyphs(root), 'Medium');
    await update({ label: 'Level, again' }, level('Low'));
    await pause(20);
    assert.equal(morph.dataset.morph, 'Medium', 'drawn anew with the same content: the text stays');
    assert.equal(glyphs(root), 'Medium');
    await update({ label: 'Level' }, level('High'));
    await pause(20);
    motion().finish('motion');
    await pause(20);
    assert.equal(morph.dataset.morph, 'High', 'a new content morphs');
    assert.equal(glyphs(root), 'High');
    // The view's script drops a change while it settles (its `settling`): kept.
    await play(root, [{ click: '[data-key=up]' }]);
    await update({ label: 'Level' }, level('Medium'));
    await pause(20);
    motion().finish('motion');
    await pause(20);
    assert.equal(glyphs(root), 'Low', 'a new text while the width moves is lost, as in the view');
}

/** The labels fold when the room runs out: asked again when the items or the props change. */
export async function checkFoldingRedraws({ mount, play }) {
    const plain = [{ id: 'bold', label: 'Bold' }, { id: 'italic', label: 'Italic' }];
    const icons = [{ id: 'bold', label: 'Bold', icon: true }, { id: 'italic', label: 'Italic', icon: true }];
    const squeeze = (width) => [{ define: '.nk-group', props: { clientWidth: 60 } }, { parentStyle: `width: ${width}px; padding-left: 0px; padding-right: 0px` }, { frames: 3 }];
    const { root, update } = await mount({}, plain);
    await play(root, squeeze(100));
    assert.equal(root.hasAttribute('data-compact'), false, 'nothing to fold');
    await update({}, icons);
    await play(root, squeeze(90));
    assert.equal(root.hasAttribute('data-compact'), true, 'icons came: the labels fold');
    await update({ collapseLabels: false }, icons);
    await play(root, squeeze(80));
    assert.equal(root.hasAttribute('data-compact'), false, 'labels kept: back, and no longer watched');
    await update({}, icons);
    await play(root, squeeze(70));
    assert.equal(root.hasAttribute('data-compact'), true, 'watched again');
    await update({ orientation: 'vertical' }, icons);
    await play(root, squeeze(60));
    assert.equal(root.hasAttribute('data-compact'), false, 'vertical: never folded');
}

/** The highlight's radius, read from the root's look: again for a new look, not on every redraw. */
export async function checkRadiusRedraws({ mount, play }) {
    const { window } = globalThis;
    const real = window.getComputedStyle;
    let reads = 0;
    window.getComputedStyle = function (el, ...rest) {
        const style = real.call(this, el, ...rest);
        if (!el?.classList?.contains('nk-group')) return style;
        reads += 1;
        const radius = el.classList.contains('rounded-full') ? '9999px' : el.classList.contains('rounded-lg') ? '8px' : '0px';
        const border = el.getAttribute('data-size') === 'lg' ? '2px' : '1px';
        return new Proxy(style, {
            get: (target, name) => (name === 'borderTopLeftRadius' ? radius : name === 'borderTopWidth' ? border : typeof target[name] === 'function' ? target[name].bind(target) : target[name]),
        });
    };
    try {
        const items = [{ id: 'bold', label: 'Bold' }];
        const { root, update } = await mount({}, items);
        const own = () => [root.style.getPropertyValue('--nk-group-radius'), root.style.getPropertyValue('--nk-group-inset')];
        assert.deepEqual(own(), ['8px', '4px'], 'read when drawn');
        const before = reads;
        // (A resize reads it again, as the view's ResizeObserver does: none here.)
        await update({ label: 'Text' }, items);
        await update({ label: 'Text again', disabled: true }, items);
        await update({ label: 'Text again' }, items);
        assert.equal(reads, before, 'the same look: not read again');
        await update({ rounded: 'full' }, items);
        assert.deepEqual(own(), ['9999px', '4px'], 'a new rounding: read again');
        await update({ rounded: 'full', size: 'lg' }, items);
        assert.deepEqual(own(), ['9999px', '5px'], 'a new size: read again');
    } finally {
        window.getComputedStyle = real;
    }
}

/** The app's keys come first: one it prevents is left to it. */
export async function checkAppHandlersFirst({ mount, play, on }) {
    const seen = [];
    const items = [{ id: 'bold', label: 'Bold' }, { id: 'italic', label: 'Italic' }];
    const { root } = await mount(
        {
            [on.keydown]: (event) => {
                seen.push(event.key);
                if (event.key === 'ArrowRight') event.preventDefault();
            },
        },
        items,
    );
    const document = root.ownerDocument;
    await play(root, [{ focus: '[data-key=bold]' }, { key: 'ArrowRight', on: 'focused' }]);
    assert.equal(document.activeElement?.dataset.key, 'bold', 'prevented: the focus stays');
    await play(root, [{ key: 'End', on: 'focused' }]);
    assert.equal(document.activeElement?.dataset.key, 'italic', 'not prevented: the group moves it');
    assert.deepEqual(seen, ['ArrowRight', 'End'], 'the app saw both, first');
}

/** Escape is the group's only while its menu is open (the view's keydown.escape asks `open`). */
export async function checkEscapeOnlyWhenOpen({ mount, play, pause }) {
    const { root } = await mount({ dropdown: { items: [{ label: 'Rename' }] } }, [{ id: 'bold', label: 'Bold' }]);
    const document = root.ownerDocument;
    // What the page hears once the event is through the group.
    let prevented = null;
    const heard = (event) => event.key === 'Escape' && (prevented = event.defaultPrevented);
    document.addEventListener('keydown', heard);
    const escape = async () => {
        prevented = null;
        await play(root, [{ key: 'Escape', on: 'focused' }]);
        await pause(20);
        return prevented;
    };
    await play(root, [{ focus: '[data-key=bold]' }]);
    assert.equal(await escape(), false, 'shut: Escape goes on to the page');
    await play(root, [{ focus: '.nk-group-trigger' }, { key: 'ArrowDown', on: 'focused' }]);
    await pause(20);
    assert.equal(root.querySelector('.nk-group-trigger').getAttribute('aria-expanded'), 'true');
    await play(root, [{ focus: '[data-key=bold]' }]);
    assert.equal(await escape(), true, 'open: the group takes it');
    assert.equal(root.querySelector('.nk-group-trigger').getAttribute('aria-expanded'), 'false', 'and shuts its menu');
    document.removeEventListener('keydown', heard);
}

/**
 * The menu is in the body, as the view's x-teleport puts it: a pointer over it is not over the
 * group, though a portal hands its events up to the group (React).
 */
export async function checkMenuOutsideTheGroup({ mount, play, pause }) {
    const { root } = await mount({ dropdown: { items: [{ label: 'Rename' }] } }, [{ id: 'bold', label: 'Bold' }, { id: 'italic', label: 'Italic' }]);
    await play(root, [{ click: '.nk-group-trigger' }]);
    await pause(20);
    const highlight = root.querySelector('.nk-group-highlight');
    const style = highlight.getAttribute('style');
    const moves = motion().record().length;
    // x 60: inside "Bold" in the stub's model, the highlight's 32 px on the trigger before it.
    await play(root, [{ move: '.nk-group-menu [role=menuitem]', x: 60 }, { press: '.nk-group-menu [role=menuitem]', x: 60 }]);
    await pause(20);
    assert.equal(highlight.getAttribute('style'), style, 'the highlight stays on the trigger');
    assert.equal(highlight.hasAttribute('data-pressed'), false, 'nothing pressed');
    assert.equal(motion().record().length, moves, 'nothing moves');
    await play(root, [{ pointerup: '.nk-group-menu [role=menuitem]' }]);
}

/** Taken away: its window and document listeners, its timers, its menu, all gone with it. */
export async function checkGroupTeardown({ mount, play, pause, cleanup }) {
    const { window } = globalThis;
    const onWindow = documentListeners(window, ['pointerup', 'pointercancel']);
    const onDocument = documentListeners(window.document, ['click']);
    try {
        const { root } = await mount({ dropdown: { items: [{ label: 'Rename' }] } }, [{ id: 'save', label: 'Save', confirm: 'Saved', resetAfter: 40 }, { id: 'qty', label: 'Quantity', content: '3' }, { id: 'more', label: 'More', step: 1, reel: 'qty' }]);
        assert.deepEqual(onWindow.left(), { pointerup: 1, pointercancel: 1 }, 'a press let go anywhere');
        await play(root, [{ click: '[data-key=save]' }, { click: '[data-key=more]' }, { click: '.nk-group-trigger' }]);
        await pause(20);
        assert.ok(window.document.querySelector('.nk-group-menu'), 'its menu open in the body');
        await cleanup();
        assert.deepEqual(onWindow.left(), { pointerup: 0, pointercancel: 0 });
        assert.deepEqual(onDocument.left(), { click: 0 }, 'no click outside watched');
        assert.equal(window.document.querySelector('.nk-group-menu'), null, 'its menu gone');
        const before = motion().record().length;
        await pause(80);
        assert.equal(motion().record().length, before, 'its confirmation, once gone, moves nothing');
    } finally {
        onWindow.restore();
        onDocument.restore();
    }
}

/** What a focus the browser does not show (a click's) does: no highlight, no item opened. */
export async function checkFocusNotShown({ mount, ebg, play, pause, cleanup }) {
    const proto = globalThis.window.Element.prototype;
    const real = proto.matches;
    let shown = false;
    proto.matches = function (selector) {
        return selector === ':focus-visible' ? shown : real.call(this, selector);
    };
    try {
        const { root } = await mount({}, [{ id: 'bold', label: 'Bold' }, { id: 'italic', label: 'Italic' }]);
        const highlight = root.querySelector('.nk-group-highlight');
        await play(root, [{ focus: '[data-key=italic]' }]);
        await pause(20);
        assert.equal(motion().record().filter((m) => m.on === 'span.nk-group-highlight').length, 0, 'not shown: no highlight');
        await play(root, [{ blur: '[data-key=italic]' }]);
        shown = true;
        await play(root, [{ focus: '[data-key=italic]' }]);
        await pause(20);
        assert.equal(motion().record().some((m) => m.on === 'span.nk-group-highlight'), true, 'shown: the highlight comes');
        assert.ok(highlight.getAttribute('style'));
        await cleanup();

        shown = false;
        const group = await ebg({ items: [{ id: 'edit', label: 'Edit', icon: true }, { id: 'drop', label: 'Delete', icon: true }] });
        const drop = group.root.querySelector('[data-id=drop]');
        await play(group.root, [{ focus: '[data-id=drop]' }]);
        await pause(20);
        assert.equal(drop.hasAttribute('data-expanded'), false, 'not shown: the item stays shut');
        await play(group.root, [{ blur: '[data-id=drop]' }]);
        shown = true;
        await play(group.root, [{ focus: '[data-id=drop]' }]);
        await pause(20);
        assert.equal(drop.hasAttribute('data-expanded'), true, 'shown: it opens');
    } finally {
        proto.matches = real;
    }
}
