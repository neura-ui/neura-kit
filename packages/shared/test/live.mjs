/**
 * The page as tests/fixtures/live-markup.json was drawn, for the test that writes it
 * (tests/js/parity/live-markup.test.ts, under Alpine) and the package tests that hold React
 * and Vue to it. No imports: the root tests run before the packages are built.
 */

/** Toast cards are 56px tall; layout reads it to stack them. happy-dom lays nothing out. */
export function stubLayout(window) {
    const descriptor = Object.getOwnPropertyDescriptor(window.HTMLElement.prototype, 'offsetHeight');
    Object.defineProperty(window.HTMLElement.prototype, 'offsetHeight', {
        configurable: true,
        get() {
            return this.hasAttribute('data-toast') ? 56 : (descriptor?.get?.call(this) ?? 0);
        },
    });
}

/**
 * Two things happy-dom 21 does unlike a browser, which the accordion and the tabs run into:
 * - once an element holds `name` and then `x:name` (`data-state` and `:data-state`),
 *   getAttribute('name') and hasAttribute('name') keep answering the first value, while the
 *   attribute itself changes. Alpine reads before it writes, so it skips updates;
 * - `el.style.display = null` keeps the value (overflow becomes "null"), where a browser
 *   takes null as "" and drops it. Alpine's x-collapse writes null.
 * Both read and write here as a browser does. Applied wherever a page is drawn: under Alpine
 * and under React and Vue.
 */
/**
 * The page a component is drawn on: 1024px wide. The layout model (stubMotion) makes a page as
 * wide as its text, and x-anchor's shift keeps 5px inside it: on a page that narrow a panel's
 * place would hang on what was drawn when it was placed, which in Blade is a race.
 */
export const widePage = (window) => window.document.documentElement.style.setProperty('width', '1024px');

/**
 * getComputedStyle as a browser computes it where nothing is set: `none` for transform and
 * perspective (happy-dom gives ''). The Floating UI that @alpinejs/anchor bundles takes any
 * value but `none` for a containing block, so x-anchor would place a panel from its parent
 * (a row below another, 48px off) where the packages' Floating UI, and a browser, do not.
 */
export function noTransforms(window) {
    const computed = window.getComputedStyle;
    if (computed.likeABrowser) return;
    const wrapped = function (el, pseudo) {
        const style = computed.call(window, el, pseudo);
        return new Proxy(style, {
            get(target, name) {
                const value = Reflect.get(target, name, target);
                if ((name === 'transform' || name === 'perspective') && value === '') return 'none';
                return typeof value === 'function' ? value.bind(target) : value;
            },
        });
    };
    wrapped.likeABrowser = true;
    window.getComputedStyle = wrapped;
    if (globalThis.getComputedStyle === computed) globalThis.getComputedStyle = wrapped;
}

export function likeABrowser(window) {
    const element = window.Element.prototype;
    const html = 'http://www.w3.org/1999/xhtml';
    const named = (el, name) => {
        const wanted = el.namespaceURI === html ? String(name).toLowerCase() : String(name);
        for (const attribute of el.attributes) if (attribute.name === wanted) return attribute;
        return null;
    };
    element.getAttribute = function getAttribute(name) {
        return named(this, name)?.value ?? null;
    };
    element.hasAttribute = function hasAttribute(name) {
        return named(this, name) !== null;
    };
    const style = window.CSSStyleDeclaration.prototype;
    const setProperty = style.setProperty;
    style.setProperty = function (name, value, priority) {
        return setProperty.call(this, name, value === null ? '' : value, priority);
    };
}

/**
 * document.execCommand as a browser runs it on a focused field (happy-dom has none):
 * 'insertText' puts its text in place of the selection and 'delete' takes the selection out,
 * the caret after the change, and an `input` event goes out. `handled: false`: the command is
 * refused (returns false), as where a browser cannot, for a script's own way round.
 */
export function stubEditing(window) {
    const controls = { handled: true, commands: [] };
    window.document.execCommand = function execCommand(command, _ui, text = '') {
        controls.commands.push(command);
        const field = window.document.activeElement;
        if (!controls.handled || !field || (field.tagName !== 'TEXTAREA' && field.tagName !== 'INPUT')) return false;
        if (command !== 'insertText' && command !== 'delete') return false;
        const start = field.selectionStart ?? field.value.length;
        const end = field.selectionEnd ?? start;
        // A delete with nothing selected takes the character before the caret.
        const from = command === 'delete' && start === end ? Math.max(0, start - 1) : start;
        const inserted = command === 'insertText' ? String(text) : '';
        const kind = field.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement : window.HTMLInputElement;
        Object.getOwnPropertyDescriptor(kind.prototype, 'value').set.call(field, field.value.slice(0, from) + inserted + field.value.slice(end));
        field.setSelectionRange(from + inserted.length, from + inserted.length);
        field.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: command === 'insertText' ? 'insertText' : 'deleteContentBackward', data: inserted || null }));
        return true;
    };
    window.NEURA_KIT_EDITING = controls;

    return controls;
}

/**
 * A clipboard that takes what it is given: happy-dom's asks for a permission. Returns what was
 * copied, last last.
 */
export function stubClipboard(window) {
    const copied = [];
    Object.defineProperty(window.navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async (text) => void copied.push(text), readText: async () => copied.at(-1) ?? '' },
    });

    return copied;
}

/**
 * A copy of `el` with what changes from run to run set down the same way on every side: a
 * toast's id, how far its countdown has run, the generated ids, and an input's or a
 * textarea's value and a checkbox's or a radio's ticked state (properties the copy's HTML
 * would lose).
 */
export function freeze(el) {
    const copy = el.cloneNode(true);
    const from = [el, ...el.querySelectorAll('*')];
    const to = [copy, ...copy.querySelectorAll('*')];
    // A tooltip's and a dropdown's ids: Alpine's $id() counts (nk-tooltip-1), the components take useId().
    // The radio group's, the switch's and a checkbox's label and description: random in Blade, useId() here.
    // A radio of a group with no name ends with that id; with nothing in Blade ("b-").
    const generated = (text) =>
        text
            .replace(/\bnk-tooltip-[\w-]+/g, 'nk-tooltip-ID')
            .replace(/\bdropdown-panel-[\w-]+/g, 'dropdown-panel-ID')
            .replace(/\bradio-group-[a-zA-Z0-9_]+/g, 'radio-group-ID')
            .replace(/(?<=^\w+-)(?=$|-desc$)/, 'radio-group-ID')
            .replace(/\bnk-switch-[a-zA-Z0-9_]+/g, 'nk-switch-ID')
            .replace(/\bnk-checkbox-[a-zA-Z0-9_]+/g, 'nk-checkbox-ID')
            .replace(/\bdesc-[a-zA-Z0-9_]+/g, 'desc-ID');
    to.forEach((node, index) => {
        if (node.hasAttribute('data-id')) node.setAttribute('data-id', 'ID');
        for (const name of ['id', 'aria-describedby', 'aria-labelledby', 'aria-controls', 'for']) if (node.hasAttribute(name)) node.setAttribute(name, generated(node.getAttribute(name)));
        if (node.tagName === 'INPUT' || node.tagName === 'TEXTAREA') node.setAttribute('value', from[index].value);
        // A checkbox's or a radio's ticked state is a property: written out.
        if (node.tagName === 'INPUT' && (node.type === 'checkbox' || node.type === 'radio')) node.toggleAttribute('checked', from[index].checked);
        if (node.tagName === 'SPAN' && node.parentElement?.classList.contains('nk-toast-timer')) {
            node.setAttribute('style', 'transform: scaleX(TIME);');
        }
    });

    return copy;
}

/** Every card drawn and placed: in the stack at its depth, its enter animation done. */
export function toastsAtRest(pile, count) {
    const cards = [...(pile?.querySelectorAll('[data-toast]') ?? [])].filter((card) => card.isConnected && !card.closest('template'));

    return cards.length === count && cards.every((card) => card.dataset.y !== undefined && card.style.opacity === '1' && card.style.transform.startsWith('translate3d(var(--tx'));
}

/** The frozen states: each with the input it was drawn from (`toasts`, or `options` and `loading`). */
export async function liveStates() {
    const { readFileSync } = await import('node:fs');

    return JSON.parse(readFileSync(new URL('../../../tests/fixtures/live-markup.json', import.meta.url), 'utf8'));
}

/** What the dialog manager's components add on purpose: a slot name on the root. */
const dialog = 'root > div.fixed[0]';
export const MANAGED = {
    ownAt: {
        [dialog]: ['data-slot'],
    },
};

/**
 * While a confirm runs, the Blade manager disables its buttons with x-bind:disabled, which
 * the Blade button never sees: it keeps the aria-disabled="false" it derived from having no
 * `disabled` attribute. The components follow the button's own rule and say true. A Blade bug.
 */
const actions = `${dialog} > div.flex[1] > div.relative[0] > div.p-6[0] > div.flex[1]`;
export const BUSY = {
    expect: {
        [`${actions} > button.relative[0]`]: { 'aria-disabled': 'true' },
        [`${actions} > button.relative[1]`]: { 'aria-disabled': 'true' },
    },
};

/**
 * The tooltips and trails as Alpine leaves them after a few gestures: each state names a case
 * of tests/fixtures/markup.json, the room its trail has (`room`, in px) and the gestures,
 * replayed the same way on the Blade view under Alpine and on the components.
 */
export const OVERLAYS = [
    { name: 'tooltip: default, hovered', case: 'tooltip: default', steps: [{ hover: '[data-slot=tooltip]' }, { wait: 300 }] },
    { name: 'tooltip: hovered, before its delay', case: 'tooltip: long delay', steps: [{ hover: '[data-slot=tooltip]' }, { wait: 300 }] },
    { name: 'tooltip: touched', case: 'tooltip: default', steps: [{ hover: '[data-slot=tooltip]', pointer: 'touch' }, { wait: 300 }] },
    { name: 'tooltip: default, hovered then left', case: 'tooltip: default', steps: [{ hover: '[data-slot=tooltip]' }, { wait: 300 }, { leave: '[data-slot=tooltip]' }] },
    { name: 'tooltip: default, left and hovered again', case: 'tooltip: default', steps: [{ hover: '[data-slot=tooltip]' }, { wait: 300 }, { leave: '[data-slot=tooltip]' }, { hover: '[data-slot=tooltip]' }] },
    { name: 'tooltip: keys, hovered', case: 'tooltip: keys', steps: [{ hover: '[data-slot=tooltip]' }, { wait: 300 }] },
    { name: 'tooltip: light, bottom-end, hovered', case: 'tooltip: bottom-end', steps: [{ hover: '[data-slot=tooltip]' }, { wait: 300 }] },
    { name: 'tooltip: no delay, hovered', case: 'tooltip: offset and delay', steps: [{ hover: '[data-slot=tooltip]' }] },
    { name: 'tooltip: disabled, hovered', case: 'tooltip: disabled', steps: [{ hover: '[data-slot=tooltip]' }, { wait: 300 }] },
    { name: 'tooltip: pressed', case: 'tooltip: default', steps: [{ hover: '[data-slot=tooltip]' }, { wait: 300 }, { press: '[data-slot=tooltip]' }] },
    { name: 'tooltip: Escape', case: 'tooltip: default', steps: [{ hover: '[data-slot=tooltip]' }, { wait: 300 }, { key: 'Escape', on: '[data-slot=tooltip]' }] },
    { name: 'breadcrumbs: folded, at rest', case: 'breadcrumbs: max items folds the middle', steps: [] },
    { name: 'breadcrumbs: folded, menu open', case: 'breadcrumbs: max items folds the middle', steps: [{ click: '.nk-bc-ellipsis' }] },
    { name: 'breadcrumbs: folded, menu closed with Escape', case: 'breadcrumbs: max items folds the middle', steps: [{ click: '.nk-bc-ellipsis' }, { key: 'Escape', on: '.nk-bc-more .nk-bc-menu' }] },
    { name: 'breadcrumbs: folded, menu closed from outside', case: 'breadcrumbs: max items folds the middle', steps: [{ click: '.nk-bc-ellipsis' }, { outside: true }] },
    { name: 'breadcrumbs: folded, menu toggled twice', case: 'breadcrumbs: max items folds the middle', steps: [{ click: '.nk-bc-ellipsis' }, { click: '.nk-bc-ellipsis' }] },
    { name: 'breadcrumbs: switch menu open', case: 'breadcrumbs: options in full', steps: [{ click: '.nk-bc-switch' }] },
    { name: 'breadcrumbs: switch menu, searched', case: 'breadcrumbs: many options search', steps: [{ click: '.nk-bc-switch' }, { type: 'TA', on: '.nk-bc-search input' }] },
    { name: 'breadcrumbs: switch menu closed from outside', case: 'breadcrumbs: options in full', steps: [{ click: '.nk-bc-switch' }, { outside: true }] },
    { name: 'breadcrumbs: switch menu closed with Escape', case: 'breadcrumbs: many options search', steps: [{ click: '.nk-bc-switch' }, { key: 'Escape', on: '.nk-bc-search input' }] },
    { name: 'breadcrumbs: seven levels, wide', case: 'breadcrumbs: seven levels', room: 2000, steps: [] },
    { name: 'breadcrumbs: seven levels, folded to fit', case: 'breadcrumbs: seven levels', room: 450, steps: [] },
    { name: 'breadcrumbs: seven levels, folded menu open', case: 'breadcrumbs: seven levels', room: 450, steps: [{ click: '.nk-bc-ellipsis' }] },
    { name: 'breadcrumbs: seven levels, only the link back', case: 'breadcrumbs: seven levels', room: 200, steps: [] },
    { name: 'breadcrumbs: max items, then folded to fit', case: 'breadcrumbs: max items four', room: 250, steps: [] },
    { name: 'breadcrumbs: not responsive, narrow', case: 'breadcrumbs: not responsive, folded', room: 100, steps: [] },
    { name: 'hover card: at rest', case: 'hover card: text trigger', steps: [] },
    { name: 'hover card: hovered', case: 'hover card: text trigger', steps: [{ hover: '[data-slot=hover-card]' }, { wait: 400 }] },
    { name: 'hover card: hovered, before its delay', case: 'hover card: text trigger', steps: [{ hover: '[data-slot=hover-card]' }, { wait: 100 }] },
    { name: 'hover card: touched', case: 'hover card: text trigger', steps: [{ hover: '[data-slot=hover-card]', pointer: 'touch' }, { wait: 400 }] },
    { name: 'hover card: hovered then left', case: 'hover card: text trigger', steps: [{ hover: '[data-slot=hover-card]' }, { wait: 400 }, { leave: '[data-slot=hover-card]' }, { wait: 300 }] },
    { name: 'hover card: just left', case: 'hover card: text trigger', steps: [{ hover: '[data-slot=hover-card]' }, { wait: 400 }, { leave: '[data-slot=hover-card]' }] },
    { name: 'hover card: left for the card', case: 'hover card: text trigger', steps: [{ hover: '[data-slot=hover-card]' }, { wait: 400 }, { leave: '[data-slot=hover-card]' }, { hover: '[data-slot=hover-card-content]' }, { wait: 300 }] },
    { name: 'hover card: left the card', case: 'hover card: text trigger', steps: [{ hover: '[data-slot=hover-card]' }, { wait: 400 }, { leave: '[data-slot=hover-card]' }, { hover: '[data-slot=hover-card-content]' }, { leave: '[data-slot=hover-card-content]' }, { wait: 300 }] },
    { name: 'hover card: Escape on the card', case: 'hover card: text trigger', steps: [{ hover: '[data-slot=hover-card]' }, { wait: 400 }, { key: 'Escape', on: '[data-slot=hover-card-content]' }] },
    { name: 'hover card: Escape on the trigger', case: 'hover card: text trigger', steps: [{ hover: '[data-slot=hover-card]' }, { wait: 400 }, { key: 'Escape', on: '[data-slot=hover-card]' }] },
    { name: 'hover card: on the left, hovered', case: 'hover card: on the left, no delay', steps: [{ hover: '[data-slot=hover-card]' }, { wait: 50 }] },
    { name: 'hover card: disabled, hovered', case: 'hover card: disabled, no delay', steps: [{ hover: '[data-slot=hover-card]' }, { wait: 100 }] },
    { name: 'popover: opened', case: 'popover: default', steps: [{ click: '.cursor-pointer' }] },
    { name: 'popover: clicked twice', case: 'popover: default', steps: [{ click: '.cursor-pointer' }, { click: '.cursor-pointer' }] },
    { name: 'popover: closed from outside', case: 'popover: default', steps: [{ click: '.cursor-pointer' }, { outside: true }] },
    { name: 'popover: clicked inside', case: 'popover: default', steps: [{ click: '.cursor-pointer' }, { click: '.nk-menu-motion' }] },
    { name: 'popover: closed with Escape', case: 'popover: default', steps: [{ click: '.cursor-pointer' }, { key: 'Escape', on: '.nk-menu-motion' }] },
    { name: 'popover: placed and sized, opened', case: 'popover: position, offset, size', steps: [{ click: '.cursor-pointer' }] },
    { name: 'popover: as wide as its trigger, opened', case: 'popover: as wide as its trigger', steps: [{ click: '.cursor-pointer' }] },
    { name: "popover: the overlay's own, opened", case: "popover: the overlay's own", steps: [{ click: '.cursor-pointer' }] },
    { name: 'popover: on hover, hovered', case: 'popover: on hover', steps: [{ mouseenter: '.cursor-pointer' }, { wait: 150 }] },
    { name: 'popover: on hover, left', case: 'popover: on hover', steps: [{ mouseenter: '.cursor-pointer' }, { wait: 150 }, { mouseleave: '.cursor-pointer' }, { wait: 250 }] },
    { name: 'popover: on hover, onto the panel', case: 'popover: on hover', steps: [{ mouseenter: '.cursor-pointer' }, { wait: 150 }, { mouseleave: '.cursor-pointer' }, { mouseenter: '.nk-menu-motion' }, { wait: 250 }] },
    { name: 'popover: tooltip, clicked', case: 'popover: tooltip', steps: [{ click: '.cursor-pointer' }] },
    { name: 'popover: tooltip on hover, hovered', case: 'popover: tooltip on hover', steps: [{ mouseenter: '.cursor-pointer' }, { wait: 300 }] },
    { name: 'popover: tooltip on hover, before its delay', case: 'popover: tooltip on hover', steps: [{ mouseenter: '.cursor-pointer' }, { wait: 100 }] },
    { name: 'popover: tooltip on hover, left', case: 'popover: tooltip on hover', steps: [{ mouseenter: '.cursor-pointer' }, { wait: 300 }, { mouseleave: '.cursor-pointer' }] },
    { name: 'dropdown: opened', case: 'dropdown: default', steps: [{ click: '.rounded-field' }] },
    { name: 'dropdown: clicked twice', case: 'dropdown: default', steps: [{ click: '.rounded-field' }, { click: '.rounded-field' }] },
    { name: 'dropdown: closed from outside', case: 'dropdown: default', steps: [{ click: '.rounded-field' }, { outside: true }] },
    { name: 'dropdown: clicked inside', case: 'dropdown: default', steps: [{ click: '.rounded-field' }, { click: '[data-slot=dropdown-item]' }] },
    { name: 'dropdown: closed with Escape', case: 'dropdown: default', steps: [{ click: '.rounded-field' }, { key: 'Escape', on: '[data-slot=dropdown-item]' }] },
    { name: 'dropdown: opened with Enter', case: 'dropdown: default', steps: [{ key: 'Enter', on: '.rounded-field' }] },
    { name: 'dropdown: opened with Space', case: 'dropdown: default', steps: [{ key: ' ', on: '.rounded-field' }] },
    { name: 'dropdown: disabled, clicked', case: 'dropdown: disabled', steps: [{ click: '.rounded-field' }] },
    { name: 'dropdown: in a portal, opened', case: 'dropdown: in a portal', steps: [{ click: '.rounded-field' }] },
    { name: 'dropdown: in a portal, closed from outside', case: 'dropdown: in a portal', steps: [{ click: '.rounded-field' }, { outside: true }] },
    { name: 'dropdown: placed above, opened', case: 'dropdown: position, slot attributes, wrapper class', steps: [{ click: '.rounded-field' }] },
    { name: 'dropdown: arrows down to the submenu', case: 'dropdown: everything in the menu', steps: [{ click: '.rounded-field' }, { focus: '[data-slot=dropdown-item]' }, { key: 'ArrowDown', on: 'focused' }, { key: 'ArrowDown', on: 'focused' }, { key: 'ArrowDown', on: 'focused' }] },
    { name: 'dropdown: arrow up from the top', case: 'dropdown: everything in the menu', steps: [{ click: '.rounded-field' }, { focus: '[data-slot=dropdown-item]' }, { key: 'ArrowUp', on: 'focused' }] },
    { name: 'dropdown: submenu hovered', case: 'dropdown: everything in the menu', steps: [{ click: '.rounded-field' }, { mouseenter: '[role=menu] > .relative' }, { wait: 100 }] },
    { name: 'dropdown: submenu hovered then left', case: 'dropdown: everything in the menu', steps: [{ click: '.rounded-field' }, { mouseenter: '[role=menu] > .relative' }, { wait: 100 }, { mouseleave: '[role=menu] > .relative' }, { wait: 200 }] },
    { name: 'dropdown: submenu, right arrow', case: 'dropdown: everything in the menu', steps: [{ click: '.rounded-field' }, { focus: '[role=menuitem][aria-haspopup]' }, { key: 'ArrowRight', on: '[role=menuitem][aria-haspopup]' }] },
    { name: 'dropdown: submenu, left arrow: back on its row, shut', case: 'dropdown: everything in the menu', steps: [{ click: '.rounded-field' }, { focus: '[role=menuitem][aria-haspopup]' }, { key: 'ArrowRight', on: '[role=menuitem][aria-haspopup]' }, { wait: 50 }, { key: 'ArrowLeft', on: 'focused' }, { wait: 200 }] },
    { name: 'dropdown: submenu, Escape: back on its row, shut', case: 'dropdown: everything in the menu', steps: [{ click: '.rounded-field' }, { focus: '[role=menuitem][aria-haspopup]' }, { key: 'ArrowRight', on: '[role=menuitem][aria-haspopup]' }, { wait: 50 }, { key: 'Escape', on: 'focused' }, { wait: 200 }] },
    { name: 'dropdown: in a portal, Escape', case: 'dropdown: in a portal', steps: [{ click: '.rounded-field' }, { key: 'Escape', on: '[data-slot=dropdown-item]' }] },
    { name: 'context menu: opened', case: 'context menu: everything', steps: [{ contextmenu: '.inline-block', x: 40, y: 30 }] },
    { name: 'context menu: item clicked', case: 'context menu: everything', steps: [{ contextmenu: '.inline-block', x: 40, y: 30 }, { click: '[role=menuitem]' }] },
    { name: 'context menu: Escape', case: 'context menu: everything', steps: [{ contextmenu: '.inline-block', x: 40, y: 30 }, { key: 'Escape', on: '[role=menuitem]' }] },
    { name: 'context menu: pressed outside', case: 'context menu: everything', steps: [{ contextmenu: '.inline-block', x: 40, y: 30 }, { mousedown: 'body' }] },
    { name: 'context menu: pressed inside', case: 'context menu: everything', steps: [{ contextmenu: '.inline-block', x: 40, y: 30 }, { mousedown: '[role=menuitem]' }] },
    { name: 'context menu: opened twice', case: 'context menu: everything', steps: [{ contextmenu: '.inline-block', x: 40, y: 30 }, { contextmenu: '.inline-block', x: 120, y: 80 }] },
    { name: 'context menu: past the edge', case: 'context menu: default', steps: [{ size: '.nk-menu-motion.fixed', width: 200, height: 100 }, { contextmenu: '.inline-block', x: 5000, y: 4000 }] },
    { name: 'context menu: scrolled', case: 'context menu: default', steps: [{ contextmenu: '.inline-block', x: 40, y: 30 }, { scroll: true }] },
    { name: 'context menu: disabled, right-clicked', case: 'context menu: disabled, no content', steps: [{ contextmenu: '.inline-block', x: 40, y: 30 }] },
    // The input's buttons (copy, clear, reveal, in that order) and the textarea's height.
    { name: 'input: buttons at rest', case: 'input: every button', steps: [] },
    { name: 'input: typed in', case: 'input: every button', steps: [{ type: 'hunter2', on: 'input' }] },
    { name: 'input: cleared', case: 'input: every button', steps: [{ type: 'hunter2', on: 'input' }, { click: '[data-slot=input-actions] > :nth-child(2)' }] },
    { name: 'input: revealed', case: 'input: every button', steps: [{ type: 'hunter2', on: 'input' }, { click: '[data-slot=input-actions] > :nth-child(3)' }] },
    { name: 'input: revealed, then hidden', case: 'input: every button', steps: [{ type: 'hunter2', on: 'input' }, { click: '[data-slot=input-actions] > :nth-child(3)' }, { click: '[data-slot=input-actions] > :nth-child(3)' }] },
    { name: 'input: copied', case: 'input: every button', steps: [{ type: 'hunter2', on: 'input' }, { click: '[data-slot=input-actions] > :nth-child(1)' }, { wait: 50 }] },
    { name: 'input: copied, two seconds on', case: 'input: every button', steps: [{ type: 'hunter2', on: 'input' }, { click: '[data-slot=input-actions] > :nth-child(1)' }, { wait: 2100 }] },
    { name: 'input: nothing to copy', case: 'input: every button', steps: [{ click: '[data-slot=input-actions] > :nth-child(1)' }, { wait: 50 }] },
    { name: 'input: disabled, its clear button pressed', case: 'input: disabled, a clear button', steps: [{ click: '[data-slot=input-option]' }] },
    { name: 'input: read-only, its clear button pressed', case: 'input: read-only, a clear button', steps: [{ click: '[data-slot=input-option]' }] },
    { name: 'input: four on the right, at rest', case: 'input: four on the right', steps: [] },
    { name: 'textarea: shown', case: 'textarea: default', steps: [] },
    { name: 'textarea: five rows, shown', case: 'textarea: everything', steps: [] },
    { name: 'textarea: typed past its rows', case: 'textarea: default', steps: [{ scrollHeight: 'textarea', height: 120 }, { type: 'Hello', on: 'textarea' }] },
    { name: 'textarea: a key pressed', case: 'textarea: default', steps: [{ scrollHeight: 'textarea', height: 90 }, { key: 'a', on: 'textarea' }] },
    { name: 'textarea: window resized', case: 'textarea: one row', steps: [{ scrollHeight: 'textarea', height: 200 }, { resizeWindow: true }] },
    { name: 'textarea: text shorter than its rows', case: 'textarea: default', steps: [{ scrollHeight: 'textarea', height: 60 }, { type: 'Hi', on: 'textarea' }] },
    // The checkbox, its group, the radio group and the switch: clicked, keyed, at rest.
    { name: 'checkbox: at rest', case: 'checkbox: label, name, value, attributes', steps: [] },
    { name: 'checkbox: clicked', case: 'checkbox: label, name, value, attributes', steps: [{ click: '[data-slot=checkbox-indicator]' }, { wait: 50 }] },
    { name: 'checkbox: its label clicked', case: 'checkbox: label, name, value, attributes', steps: [{ click: '[data-slot=checkbox-label]' }, { wait: 50 }] },
    { name: 'checkbox: clicked twice', case: 'checkbox: label, name, value, attributes', steps: [{ click: '[data-slot=checkbox-indicator]' }, { wait: 50 }, { click: '[data-slot=checkbox-indicator]' }, { wait: 50 }] },
    { name: 'checkbox: Space', case: 'checkbox: label, name, value, attributes', steps: [{ key: ' ', on: '[data-slot=checkbox-indicator]' }, { wait: 50 }] },
    { name: 'checkbox: Enter', case: 'checkbox: label, name, value, attributes', steps: [{ key: 'Enter', on: '[data-slot=checkbox-indicator]' }, { wait: 50 }] },
    { name: 'checkbox: its description clicked', case: 'checkbox: description', steps: [{ click: '[data-slot=checkbox-description]' }, { wait: 50 }] },
    { name: 'checkbox: checked, at rest', case: 'checkbox: checked', steps: [] },
    { name: 'checkbox: checked, clicked', case: 'checkbox: checked', steps: [{ click: '[data-slot=checkbox-indicator]' }, { wait: 50 }] },
    { name: 'checkbox: checked and disabled, at rest', case: 'checkbox: checked, disabled', steps: [] },
    { name: 'checkbox card: checked, at rest', case: 'checkbox: card, checked', steps: [] },
    { name: 'checkbox: indeterminate, at rest', case: 'checkbox: indeterminate', steps: [] },
    { name: 'checkbox: indeterminate, clicked', case: 'checkbox: indeterminate', steps: [{ click: '[data-slot=checkbox-indicator]' }, { wait: 50 }] },
    { name: 'checkbox: indeterminate, clicked twice', case: 'checkbox: indeterminate', steps: [{ click: '[data-slot=checkbox-indicator]' }, { wait: 50 }, { click: '[data-slot=checkbox-indicator]' }, { wait: 50 }] },
    { name: 'checkbox: invalid, clicked', case: 'checkbox: invalid', steps: [{ click: '[data-slot=checkbox-indicator]' }, { wait: 50 }] },
    { name: 'checkbox: size xl, clicked', case: 'checkbox: size xl', steps: [{ click: '[data-slot=checkbox-indicator]' }, { wait: 50 }] },
    { name: 'checkbox: checked and disabled, its box clicked', case: 'checkbox: checked, disabled', steps: [{ click: '[data-slot=checkbox-indicator]' }, { wait: 50 }] },
    { name: 'checkbox: checked and disabled, its label clicked', case: 'checkbox: checked, disabled', steps: [{ click: '[data-slot=checkbox-label]' }, { wait: 50 }] },
    { name: 'checkbox pill: disabled, clicked', case: 'checkbox: pill, disabled and invalid', steps: [{ click: '[role=checkbox]' }, { wait: 50 }] },
    { name: 'checkbox card: disabled, clicked', case: 'checkbox: card, disabled', steps: [{ click: '[role=checkbox]' }, { wait: 50 }] },
    { name: 'checkbox group: disabled, its first box and the one it leaves on clicked', case: 'checkbox group: size, disabled, invalid for its boxes', steps: [{ click: '[data-slot=checkbox-wrapper]:nth-child(1) [data-slot=checkbox-label]' }, { wait: 50 }, { click: '[data-slot=checkbox-wrapper]:nth-child(2) [data-slot=checkbox-label]' }, { wait: 50 }] },
    { name: 'checkbox: disabled, Space', case: 'checkbox: disabled, indeterminate, invalid', steps: [{ key: ' ', on: '[data-slot=checkbox-indicator]' }, { wait: 50 }] },
    { name: 'checkbox pill: clicked', case: 'checkbox: pill', steps: [{ click: '[role=checkbox]' }, { wait: 50 }] },
    { name: 'checkbox pill: Enter', case: 'checkbox: pill', steps: [{ key: 'Enter', on: '[role=checkbox]' }, { wait: 50 }] },
    { name: 'checkbox pill: clicked twice', case: 'checkbox: pill', steps: [{ click: '[role=checkbox]' }, { wait: 50 }, { click: '[role=checkbox]' }, { wait: 50 }] },
    { name: 'checkbox card: at rest', case: 'checkbox: card', steps: [] },
    { name: 'checkbox card: clicked', case: 'checkbox: card', steps: [{ click: '[role=checkbox]' }, { wait: 50 }] },
    { name: 'checkbox card: its box clicked', case: 'checkbox: card', steps: [{ click: '[data-slot=checkbox-indicator]' }, { wait: 50 }] },
    { name: 'checkbox card: Space', case: 'checkbox: card', steps: [{ key: ' ', on: '[role=checkbox]' }, { wait: 50 }] },
    { name: 'checkbox group: two ticked', case: 'checkbox group: default', steps: [{ click: '[data-slot=checkbox-wrapper]:nth-child(1) [role=checkbox]' }, { wait: 50 }, { click: '[data-slot=checkbox-wrapper]:nth-child(3) [role=checkbox]' }, { wait: 50 }] },
    { name: 'checkbox group: ticked, then unticked', case: 'checkbox group: default', steps: [{ click: '[data-slot=checkbox-wrapper]:nth-child(1) [role=checkbox]' }, { wait: 50 }, { click: '[data-slot=checkbox-wrapper]:nth-child(2) [role=checkbox]' }, { wait: 50 }, { click: '[data-slot=checkbox-wrapper]:nth-child(1) [role=checkbox]' }, { wait: 50 }] },
    { name: 'checkbox group: pills, ticked', case: 'checkbox group: pills', steps: [{ click: '[data-slot=checkbox-wrapper]:nth-child(2) [role=checkbox]' }, { wait: 50 }] },
    { name: 'checkbox group: cards, ticked', case: 'checkbox group: cards', steps: [{ click: '[data-slot=checkbox-wrapper]:nth-child(1) [role=checkbox]' }, { wait: 50 }] },
    { name: 'radio: at rest', case: 'radio: default', steps: [] },
    { name: 'radio: chosen', case: 'radio: default', steps: [{ click: 'label[for="pro-plan"]' }, { wait: 50 }] },
    { name: 'radio: a disabled item clicked', case: 'radio: default', steps: [{ click: 'label[for="team-plan"]' }, { wait: 50 }] },
    { name: 'radio: two checked, the first wins', case: 'radio: two checked', steps: [] },
    { name: 'radio: no name, chosen', case: 'radio: no name', steps: [{ click: '[role=radiogroup] > div:nth-of-type(2) label' }, { wait: 50 }] },
    { name: 'radio: segmented, chosen', case: 'radio: segmented', steps: [{ click: 'label[for="grid-view"]' }, { wait: 50 }] },
    { name: 'radio: cards, chosen', case: 'radio: cards', steps: [{ click: 'label[for="pro-plan"]' }, { wait: 50 }] },
    { name: 'radio: pills, chosen', case: 'radio: pills', steps: [{ click: 'label[for="cool-tone"]' }, { wait: 50 }] },
    { name: 'radio: pills, chosen twice', case: 'radio: pills', steps: [{ click: 'label[for="warm-tone"]' }, { wait: 50 }, { click: 'label[for="cool-tone"]' }, { wait: 50 }] },
    { name: 'radio: disabled group, both clicked', case: 'radio: disabled group', steps: [{ click: 'label[for="a-off"]' }, { wait: 50 }, { click: 'label[for="b-off"]' }, { wait: 50 }] },
    { name: 'switch: at rest, on', case: 'switch: everything', steps: [] },
    { name: 'switch: clicked', case: 'switch: left, small, narrow', steps: [{ click: 'button' }, { wait: 50 }] },
    { name: 'switch: its label clicked', case: 'switch: left, small, narrow', steps: [{ click: 'label' }, { wait: 50 }] },
    { name: 'switch: clicked twice', case: 'switch: left, small, narrow', steps: [{ click: 'button' }, { wait: 50 }, { click: 'button' }, { wait: 50 }] },
    { name: 'switch: its description clicked', case: 'switch: everything', steps: [{ click: 'p' }, { wait: 50 }] },
    { name: 'switch: icons, on', case: 'switch: large, icons and classes', steps: [{ click: 'button' }, { wait: 50 }] },
    { name: 'switch: disabled, its label clicked', case: 'switch: disabled', steps: [{ click: 'label' }, { wait: 50 }] },
    // x-collapse moves for 250ms.
    { name: 'accordion: at rest', case: 'accordion: items with a trigger', steps: [{ wait: 50 }] },
    { name: 'accordion: one opened', case: 'accordion: items with a trigger', steps: [{ click: 'div[role=region]:nth-child(1) > button' }, { wait: 350 }] },
    { name: 'accordion: one opened, then the other', case: 'accordion: items with a trigger', steps: [{ click: 'div[role=region]:nth-child(1) > button' }, { wait: 350 }, { click: 'div[role=region]:nth-child(2) > button' }, { wait: 350 }] },
    { name: 'accordion: opened and shut', case: 'accordion: items with a trigger', steps: [{ click: 'div[role=region]:nth-child(1) > button' }, { wait: 350 }, { click: 'div[role=region]:nth-child(1) > button' }, { wait: 350 }] },
    { name: 'accordion: expanded, at rest', case: 'accordion: reversed, expanded, disabled', steps: [{ wait: 350 }] },
    { name: 'accordion: expanded, shut', case: 'accordion: reversed, expanded, disabled', steps: [{ click: 'div[role=region]:nth-child(1) > button' }, { wait: 350 }] },
    { name: 'accordion: a disabled item clicked, the open one stays', case: 'accordion: reversed, expanded, disabled', steps: [{ wait: 350 }, { click: 'div[role=region]:nth-child(2) > button' }, { wait: 350 }] },
    { name: 'accordion: two expanded, the last wins', case: 'accordion: two expanded', steps: [{ wait: 350 }] },
    { name: 'accordion: expanded and disabled, at rest', case: 'accordion: expanded and disabled', steps: [{ wait: 350 }] },
    { name: 'accordion: its own trigger, opened', case: 'accordion: own trigger and content', steps: [{ click: 'button' }, { wait: 350 }] },
    { name: 'accordion: an item alone, opened', case: 'accordion item: alone', steps: [{ click: 'button' }, { wait: 350 }] },
    { name: 'accordion: an item alone, opened and shut', case: 'accordion item: alone', steps: [{ click: 'button' }, { wait: 350 }, { click: 'button' }, { wait: 350 }] },
    { name: 'tabs: at rest', case: 'tabs: default tab', steps: [{ wait: 50 }] },
    { name: 'tabs: no default tab, the first', case: 'tabs: no default tab', steps: [{ wait: 50 }] },
    { name: 'tabs: panels only, once mounted', case: 'tabs: panels only', steps: [{ wait: 50 }] },
    { name: 'tabs: the second chosen', case: 'tabs: default tab', steps: [{ click: '[data-tab-trigger="two"]' }, { wait: 100 }] },
    { name: 'tabs: the second, then the first', case: 'tabs: default tab', steps: [{ click: '[data-tab-trigger="two"]' }, { wait: 100 }, { click: '[data-tab-trigger="one"]' }, { wait: 100 }] },
    { name: 'tabs: the active one chosen again', case: 'tabs: default tab', steps: [{ click: '[data-tab-trigger="one"]' }, { wait: 100 }] },
    { name: 'tabs: pills, the first chosen', case: 'tabs: pills', steps: [{ click: '[data-tab-trigger="one"]' }, { wait: 100 }] },
    { name: 'tabs: no default tab, the second chosen', case: 'tabs: no default tab', steps: [{ wait: 50 }, { click: '[data-tab-trigger="two"]' }, { wait: 100 }] },
    { name: 'tabs: numbers, the first chosen', case: 'tabs: numbers', steps: [{ click: '[data-tab-trigger="1"]' }, { wait: 100 }] },
    { name: 'tabs: numbers, no default tab, the first', case: 'tabs: numbers, no default tab', steps: [{ wait: 50 }] },
    { name: 'tabs: numbers, no default tab, the second chosen', case: 'tabs: numbers, no default tab', steps: [{ wait: 50 }, { click: '[data-tab-trigger="2"]' }, { wait: 100 }] },
    { name: 'tabs: without an indicator, the second chosen', case: 'tabs: unknown variant', steps: [{ click: '[data-tab-trigger="two"]' }, { wait: 100 }] },
    { name: 'rating: at rest', case: 'rating: value and name', steps: [] },
    { name: 'rating: between notes, rounded once running', case: 'rating: a value between notes', steps: [] },
    { name: 'rating: built-in labels, at rest', case: 'rating: built-in labels', steps: [] },
    { name: 'rating: own labels, at rest', case: 'rating: own labels', steps: [] },
    { name: 'rating: value and count, at rest', case: 'rating: show value, count', steps: [] },
    { name: 'rating: half, at rest', case: 'rating: half', steps: [] },
    { name: 'rating: French, at rest', case: 'rating: locale', steps: [] },
    { name: 'rating: over ten, at rest', case: 'rating: max over ten', steps: [] },
    { name: 'rating: the third star clicked', case: 'rating: default', steps: [{ click: '.nk-rating-star:nth-child(3)' }] },
    { name: 'rating: the note clicked again, cleared', case: 'rating: value and name', steps: [{ click: '.nk-rating-star:nth-child(3)' }] },
    { name: 'rating: not clearable, clicked again', case: 'rating: not clearable', steps: [{ click: '.nk-rating-star:nth-child(3)' }] },
    { name: 'rating: disabled, clicked and keyed', case: 'rating: disabled', steps: [{ click: '.nk-rating-star:nth-child(4)' }, { key: 'ArrowRight', on: '[role=slider]' }, { move: '.nk-rating-star:nth-child(5)' }] },
    { name: 'rating: hovered', case: 'rating: built-in labels', steps: [{ move: '.nk-rating-star:nth-child(2)' }] },
    { name: 'rating: hovered then left', case: 'rating: built-in labels', steps: [{ move: '.nk-rating-star:nth-child(2)' }, { leave: '.nk-rating-stars' }] },
    { name: 'rating: touched, no preview', case: 'rating: built-in labels', steps: [{ move: '.nk-rating-star:nth-child(2)', pointer: 'touch' }] },
    { name: 'rating: hovered, then clicked', case: 'rating: show value, count', steps: [{ move: '.nk-rating-star:nth-child(4)' }, { click: '.nk-rating-star:nth-child(4)' }] },
    { name: 'rating: the note hovered and clicked again, cleared', case: 'rating: value and name', steps: [{ move: '.nk-rating-star:nth-child(3)' }, { click: '.nk-rating-star:nth-child(3)' }] },
    { name: 'rating: half, left half clicked', case: 'rating: half', steps: [{ size: '.nk-rating-star:nth-child(5)', width: 24, height: 24 }, { click: '.nk-rating-star:nth-child(5)', x: 5 }] },
    { name: 'rating: half, right half clicked', case: 'rating: half', steps: [{ size: '.nk-rating-star:nth-child(5)', width: 24, height: 24 }, { click: '.nk-rating-star:nth-child(5)', x: 20 }] },
    { name: 'rating: half, left half hovered', case: 'rating: half', steps: [{ size: '.nk-rating-star:nth-child(2)', width: 24, height: 24 }, { move: '.nk-rating-star:nth-child(2)', x: 5 }] },
    { name: 'rating: ArrowRight', case: 'rating: value and name', steps: [{ key: 'ArrowRight', on: '[role=slider]' }] },
    { name: 'rating: ArrowLeft', case: 'rating: value and name', steps: [{ key: 'ArrowLeft', on: '[role=slider]' }] },
    { name: 'rating: End', case: 'rating: value and name', steps: [{ key: 'End', on: '[role=slider]' }] },
    { name: 'rating: Home', case: 'rating: value and name', steps: [{ key: 'Home', on: '[role=slider]' }] },
    { name: 'rating: a digit', case: 'rating: value and name', steps: [{ key: '1', on: '[role=slider]' }] },
    { name: 'rating: value shown, Home: no number', case: 'rating: show value, count', steps: [{ key: 'Home', on: '[role=slider]' }] },
    { name: 'rating: a digit over the max', case: 'rating: own labels', steps: [{ key: '5', on: '[role=slider]' }] },
    { name: 'rating: half, ArrowDown', case: 'rating: half', steps: [{ key: 'ArrowDown', on: '[role=slider]' }] },
    { name: 'rating: hovered, then a key', case: 'rating: built-in labels', steps: [{ move: '.nk-rating-star:nth-child(1)' }, { key: 'ArrowUp', on: '[role=slider]' }] },
    { name: 'otp: at rest', case: 'otp: default', steps: [{ wait: 20 }] },
    { name: 'otp: six, named, at rest', case: 'otp: six, named, password', steps: [{ wait: 20 }] },
    { name: 'otp: a separator, at rest', case: 'otp: with a separator', steps: [{ wait: 20 }] },
    { name: 'otp: invalid, at rest', case: 'otp: invalid, error', steps: [{ wait: 20 }] },
    { name: 'otp: attributes, at rest', case: 'otp: attributes', steps: [{ wait: 20 }] },
    { name: 'otp: a digit typed', case: 'otp: default', steps: [{ wait: 20 }, { type: '7', on: 'input:nth-of-type(1)' }] },
    { name: 'otp: a letter typed', case: 'otp: default', steps: [{ wait: 20 }, { type: 'a', on: 'input:nth-of-type(1)' }] },
    { name: 'otp: a letter over a digit', case: 'otp: default', steps: [{ wait: 20 }, { type: '1', on: 'input:nth-of-type(1)' }, { type: 'a', on: 'input:nth-of-type(1)' }] },
    { name: 'otp: a letter where letters go', case: 'otp: letters, autofocus', steps: [{ wait: 20 }, { type: 'b', on: 'input:nth-of-type(1)' }] },
    { name: 'otp: two digits typed', case: 'otp: default', steps: [{ wait: 20 }, { type: '1', on: 'input:nth-of-type(1)' }, { type: '2', on: 'input:nth-of-type(2)' }] },
    { name: 'otp: two typed, Backspace', case: 'otp: default', steps: [{ wait: 20 }, { type: '1', on: 'input:nth-of-type(1)' }, { type: '2', on: 'input:nth-of-type(2)' }, { key: 'Backspace', on: 'input:nth-of-type(3)' }] },
    { name: 'otp: two typed, Backspace on the second', case: 'otp: default', steps: [{ wait: 20 }, { type: '1', on: 'input:nth-of-type(1)' }, { type: '2', on: 'input:nth-of-type(2)' }, { key: 'Backspace', on: 'input:nth-of-type(2)' }] },
    { name: 'otp: Backspace on the first', case: 'otp: default', steps: [{ wait: 20 }, { type: '1', on: 'input:nth-of-type(1)' }, { key: 'Backspace', on: 'input:nth-of-type(1)' }] },
    { name: 'otp: pasted', case: 'otp: default', steps: [{ wait: 20 }, { paste: '1a2 3', on: 'input:nth-of-type(1)' }] },
    { name: 'otp: pasted from the second', case: 'otp: default', steps: [{ wait: 20 }, { type: '1', on: 'input:nth-of-type(1)' }, { paste: '98', on: 'input:nth-of-type(2)' }] },
    { name: 'otp: pasted, longer than the row', case: 'otp: with a separator', steps: [{ wait: 20 }, { paste: '12345678', on: 'input:nth-of-type(1)' }] },
    { name: 'otp: six, named, the code its form sends', case: 'otp: six, named, password', steps: [{ wait: 20 }, { paste: '123456', on: 'input:nth-of-type(1)' }, { wait: 50 }] },
    { name: 'otp: Enter on an empty box', case: 'otp: default', steps: [{ wait: 20 }, { key: 'Enter', on: 'input:nth-of-type(1)' }] },
    { name: 'otp: a digit typed, then ArrowLeft', case: 'otp: default', steps: [{ wait: 20 }, { type: '1', on: 'input:nth-of-type(1)' }, { focus: 'input:nth-of-type(2)' }, { key: 'ArrowLeft', on: 'focused' }, { wait: 20 }] },
    { name: 'navlist group: at rest', case: 'navlist group: default, collapsable', steps: [{ wait: 50 }] },
    { name: 'navlist group: folded', case: 'navlist group: default, collapsable', steps: [{ click: 'button' }, { wait: 350 }] },
    { name: 'navlist group: folded and opened', case: 'navlist group: default, collapsable', steps: [{ click: 'button' }, { wait: 350 }, { click: 'button' }, { wait: 350 }] },
    { name: 'navlist group: compact, folded', case: 'navlist group: compact, collapsable', steps: [{ click: 'button' }, { wait: 350 }] },
    { name: 'navlist group: separated, folded', case: 'navlist group: separated, collapsable', steps: [{ click: 'button' }, { wait: 350 }] },
    { name: 'navlist group: card, folded', case: 'navlist group: card, collapsable', steps: [{ click: 'button' }, { wait: 350 }] },
    { name: 'navlist group: large, folded twice quickly', case: 'navlist group: size lg', steps: [{ click: 'button' }, { wait: 30 }, { click: 'button' }, { wait: 350 }] },
    { name: 'navlist: an item hovered, the sidebar open', case: 'navlist: in an open sidebar', steps: [{ mouseenter: 'div.inline-flex' }, { wait: 300 }] },
    { name: 'navlist: collapsed, an icon hovered', case: 'navlist: in a collapsed sidebar', steps: [{ mouseenter: 'div.inline-flex' }, { wait: 300 }] },
    { name: 'navlist: collapsed, before the delay', case: 'navlist: in a collapsed sidebar', steps: [{ mouseenter: 'div.inline-flex' }, { wait: 100 }] },
    { name: 'navlist: collapsed, hovered and left', case: 'navlist: in a collapsed sidebar', steps: [{ mouseenter: 'div.inline-flex' }, { wait: 300 }, { mouseleave: 'div.inline-flex' }, { wait: 40 }] },
    { name: 'navlist: collapsed, the next icon at once', case: 'navlist: in a collapsed sidebar', steps: [{ mouseenter: 'div.inline-flex' }, { wait: 300 }, { mouseleave: 'div.inline-flex' }, { mouseenter: 'li:nth-child(2) div.inline-flex' }, { wait: 40 }] },
    { name: 'navlist: collapsed, left before the delay', case: 'navlist: in a collapsed sidebar', steps: [{ mouseenter: 'div.inline-flex' }, { wait: 100 }, { mouseleave: 'div.inline-flex' }, { wait: 300 }] },
];

/** What a state's component put in the body (Blade's x-teleport): its panels, frozen as `freeze` does. */
export function teleported(document, host) {
    return [...document.body.children].filter((el) => el !== host && !el.contains(host) && el.tagName !== 'SCRIPT' && !el.closest('template'));
}

/**
 * The room a trail has: happy-dom lays nothing out, so a trail's list is `room` px wide and
 * holds 100px per item it shows and 40px for "…". The trail's script measures that.
 */
export function stubRoom(window) {
    const proto = window.HTMLElement.prototype;
    // A trail's menu takes room once shown (160 by 120), so a click outside it closes it:
    // x-on:click.outside, and the components, skip a menu with no size.
    for (const [name, size] of [['offsetWidth', 160], ['offsetHeight', 120]]) {
        const own = Object.getOwnPropertyDescriptor(proto, name);
        Object.defineProperty(proto, name, {
            configurable: true,
            get() {
                if (this.classList?.contains('nk-bc-menu') && this.style.display !== 'none') return size;
                // A popup or a hover card shown (a div; a tooltip's tip is a span, and keeps no size).
                if (this.tagName === 'DIV' && this.classList?.contains('nk-menu-motion') && this.style.display !== 'none') return size;
                // A popover, and its trigger: on a page they take room, so a click outside counts.
                if (this.classList?.contains('cursor-pointer') && this.parentElement?.classList.contains('inline-flex')) return name === 'offsetWidth' ? 64 : 32;
                if (this.classList?.contains('inline-flex') && this.querySelector?.(':scope > .cursor-pointer')) return name === 'offsetWidth' ? 64 : 32;
                return own?.get?.call(this) ?? 0;
            },
        });
    }
    const width = (name) => Object.getOwnPropertyDescriptor(proto, name) ?? Object.getOwnPropertyDescriptor(window.Element.prototype, name);
    const own = { clientWidth: width('clientWidth'), scrollWidth: width('scrollWidth') };
    const list = (el) => el.hasAttribute('data-bc-list') && window.NEURA_KIT_ROOM !== undefined;
    Object.defineProperty(proto, 'clientWidth', {
        configurable: true,
        get() {
            return list(this) ? window.NEURA_KIT_ROOM : (own.clientWidth?.get?.call(this) ?? 0);
        },
    });
    Object.defineProperty(proto, 'scrollWidth', {
        configurable: true,
        get() {
            if (!list(this)) return own.scrollWidth?.get?.call(this) ?? 0;
            return [...this.children].filter((li) => !li.hidden).reduce((sum, li) => sum + (li.hasAttribute('data-bc-more') ? 40 : 100), 0);
        },
    });
}

/**
 * Replays an overlay state's gestures on `root`. `wrap` runs each gesture (React's act()),
 * `wait(ms)` lets the page run. Hover and leave send both pointerover/out (what React reads)
 * and pointerenter/leave (what Alpine and Vue read).
 */
/**
 * A screen of a set width, for the app shell: window.matchMedia answers the width and
 * min-/max-width queries (joined by `and`) and `(pointer: coarse)`, and its lists fire
 * `change` when `resize()` crosses them, as a browser's do (happy-dom's never fire).
 * Returns the controls; window.NEURA_KIT_MEDIA holds them too, for play()'s `resize` step.
 */
export function stubMedia(window, { width = 1280, coarse = false } = {}) {
    const screen = { width, coarse };
    const lists = new Set();
    const test = (query) =>
        query
            .split(/\s+and\s+/)
            .map((part) => part.trim())
            .every((part) => {
                const size = part.match(/^\((min|max)-width:\s*(\d+)px\)$/);
                if (size) return size[1] === 'min' ? screen.width >= Number(size[2]) : screen.width <= Number(size[2]);
                if (part === '(pointer: coarse)') return screen.coarse;
                if (part === '(pointer: fine)') return !screen.coarse;
                if (part === '(prefers-reduced-motion: reduce)') return !!screen.reduced;
                if (part === '(prefers-color-scheme: dark)') return !!screen.dark;
                return false;
            });
    window.matchMedia = (query) => {
        const listeners = new Set();
        const list = {
            media: query,
            get matches() {
                return test(query);
            },
            onchange: null,
            addEventListener: (type, listener) => type === 'change' && listeners.add(listener),
            removeEventListener: (type, listener) => type === 'change' && listeners.delete(listener),
            addListener: (listener) => listeners.add(listener),
            removeListener: (listener) => listeners.delete(listener),
            dispatchEvent: () => true,
            listeners,
        };
        lists.add(list);

        return list;
    };
    const controls = {
        get width() {
            return screen.width;
        },
        /** The new width; the lists it crosses fire `change`. */
        resize(next) {
            const before = new Map([...lists].map((list) => [list, list.matches]));
            screen.width = next;
            for (const list of lists) {
                if (before.get(list) === list.matches) continue;
                const event = { type: 'change', matches: list.matches, media: list.media };
                list.onchange?.(event);
                for (const listener of [...list.listeners]) listener(event);
            }
        },
        /** A touch screen or not, for the next page: the shell asks once. */
        set coarse(value) {
            screen.coarse = value;
        },
        /** Motion reduced or not, for what asks next. */
        set reduced(value) {
            screen.reduced = value;
        },
        /** The system's dark mode on or off; the lists it flips fire `change`. */
        scheme(dark) {
            const before = new Map([...lists].map((list) => [list, list.matches]));
            screen.dark = dark;
            for (const list of lists) {
                if (before.get(list) === list.matches) continue;
                const event = { type: 'change', matches: list.matches, media: list.media };
                list.onchange?.(event);
                for (const listener of [...list.listeners]) listener(event);
            }
        },
        /** Forget the lists of the pages taken away. */
        reset({ width: next = 1280, coarse: touch = false, reduced = false, dark = false } = {}) {
            lists.clear();
            screen.width = next;
            screen.coarse = touch;
            screen.reduced = reduced;
            screen.dark = dark;
        },
    };
    window.NEURA_KIT_MEDIA = controls;

    return controls;
}

/**
 * The app shell's states (tests/fixtures/layout-states.json, from
 * tests/js/parity/layout-states.test.ts): a page of a given width, touch or not, with or
 * without a sidebar folded in storage, and the gestures played on it.
 */
const BRAND_TOGGLE = '[data-slot=sidebar-header] [data-slot=sidebar-toggle]';
const HEADER_TOGGLE = '[data-slot=header] [data-slot=sidebar-toggle]';
const OVERLAY = '.bg-surface-overlay';
const BAR_TOGGLE = '[data-slot=layout-bar] [data-slot=sidebar-toggle]';
export const LAYOUTS = [
    { name: 'shell: desktop, at rest', case: 'layout: an app', width: 1280, steps: [] },
    { name: 'shell: desktop, folded in storage', case: 'layout: an app', width: 1280, storage: 'true', steps: [] },
    { name: 'shell: desktop, unfolded in storage', case: 'layout: an app', width: 1280, storage: 'false', steps: [] },
    { name: 'shell: desktop, folded by its toggle', case: 'layout: an app', width: 1280, steps: [{ click: BRAND_TOGGLE }] },
    { name: 'shell: desktop, folded and unfolded', case: 'layout: an app', width: 1280, steps: [{ click: BRAND_TOGGLE }, { click: BRAND_TOGGLE }] },
    { name: 'shell: desktop, folded, an icon hovered', case: 'layout: an app', width: 1280, storage: 'true', steps: [{ mouseenter: '[data-slot=navlist-item] > div.inline-flex' }, { wait: 300 }] },
    { name: 'shell: desktop, made a tablet', case: 'layout: an app', width: 1280, steps: [{ resize: 900 }] },
    { name: 'shell: desktop, folded, made a phone', case: 'layout: an app', width: 1280, storage: 'true', steps: [{ resize: 500 }] },
    { name: 'shell: desktop, folded, made a phone and back', case: 'layout: an app', width: 1280, storage: 'true', steps: [{ resize: 500 }, { resize: 1280 }] },
    { name: 'shell: tablet, at rest', case: 'layout: an app', width: 900, steps: [] },
    { name: 'shell: tablet, unfolded by its toggle', case: 'layout: an app', width: 900, steps: [{ click: BRAND_TOGGLE }] },
    { name: 'shell: tablet, touched in the sidebar', case: 'layout: an app', width: 900, coarse: true, steps: [{ click: '[data-slot=sidebar-content]' }] },
    { name: 'shell: tablet, made a desktop', case: 'layout: an app', width: 900, steps: [{ resize: 1280 }] },
    { name: 'shell: tablet, unfolded, made a desktop left folded', case: 'layout: an app', width: 900, storage: 'true', steps: [{ click: BRAND_TOGGLE }, { resize: 1280 }] },
    { name: 'shell: tablet, touched on a link', case: 'layout: an app', width: 900, coarse: true, steps: [{ click: '[data-slot=navlist-item]', prevent: true }] },
    { name: 'shell: tablet, touched on the brand', case: 'layout: an app', width: 900, coarse: true, steps: [{ click: '[data-slot=sidebar-brand] span' }] },
    { name: 'shell: desktop, touched on a link', case: 'layout: an app', width: 1280, coarse: true, steps: [{ click: '[data-slot=navlist-item]', prevent: true }] },
    { name: 'shell: phone, at rest', case: 'layout: an app', width: 500, storage: 'true', steps: [] },
    { name: 'shell: phone, drawer opened', case: 'layout: an app', width: 500, steps: [{ click: HEADER_TOGGLE }, { wait: 50 }] },
    { name: 'shell: phone, drawer shut by the overlay', case: 'layout: an app', width: 500, steps: [{ click: HEADER_TOGGLE }, { wait: 50 }, { click: OVERLAY }, { wait: 50 }] },
    { name: 'shell: phone, drawer shut by a link', case: 'layout: an app', width: 500, steps: [{ click: HEADER_TOGGLE }, { wait: 50 }, { click: '[data-slot=navlist-item]', prevent: true }, { wait: 50 }] },
    { name: 'shell: phone, drawer shut by its toggle', case: 'layout: an app', width: 500, steps: [{ click: HEADER_TOGGLE }, { wait: 50 }, { click: HEADER_TOGGLE }, { wait: 50 }] },
    { name: 'shell: phone, drawer open, made a desktop', case: 'layout: an app', width: 500, steps: [{ click: HEADER_TOGGLE }, { wait: 50 }, { resize: 1280 }, { wait: 50 }] },
    { name: 'shell: phone, touched in the sidebar', case: 'layout: an app', width: 500, coarse: true, steps: [{ click: HEADER_TOGGLE }, { wait: 50 }, { click: '[data-slot=sidebar-content]' }, { wait: 50 }] },
    { name: 'shell, sidebar only: desktop, folded by its toggle', case: 'layout: an app, sidebar only', width: 1280, steps: [{ click: BRAND_TOGGLE }] },
    { name: 'shell, sidebar only: tablet, at rest', case: 'layout: an app, sidebar only', width: 900, steps: [] },
    { name: 'shell, sidebar only: phone, drawer opened', case: 'layout: an app, sidebar only', width: 500, steps: [{ click: HEADER_TOGGLE }, { wait: 50 }] },
    { name: 'shell, sidebar only: phone, drawer shut by the overlay', case: 'layout: an app, sidebar only', width: 500, steps: [{ click: HEADER_TOGGLE }, { wait: 50 }, { click: OVERLAY }, { wait: 50 }] },
    { name: 'shell, not collapsable: desktop, its toggle pressed', case: 'sidebar: in a layout', width: 1280, steps: [{ click: BRAND_TOGGLE }] },
    { name: 'shell, not collapsable: toggle pressed, an icon hovered', case: 'layout: an app, not collapsable', width: 1280, steps: [{ click: BRAND_TOGGLE }, { mouseenter: '[data-slot=navlist-item] > div.inline-flex' }, { wait: 300 }] },
    { name: 'shell, not collapsable: phone, drawer opened', case: 'layout: an app, not collapsable', width: 500, steps: [{ click: BAR_TOGGLE }, { wait: 50 }] },
    { name: 'shell, not collapsable: tablet, at rest', case: 'sidebar: in a layout', width: 900, steps: [] },
    { name: 'shell, not collapsable: phone, at rest', case: 'sidebar: in a layout not collapsable', width: 500, steps: [] },
];

export async function play(root, steps, { wrap = async (fn) => fn(), wait, sync, moving = '.nk-menu-from, .nk-menu-to, .nk-menu-leaving, .nk-menu-out' }) {
    const window = root.ownerDocument.defaultView;
    // Each state starts with the tooltips' skip window shut.
    if (window.NeuraKitTooltipWarm) Object.assign(window.NeuraKitTooltipWarm, { warm: false, count: 0 });
    const Pointer = window.PointerEvent ?? window.MouseEvent;
    // `y`: where on the page, down from its top (the time dial reads both).
    // `t`: when the gesture happened (its timeStamp), for what measures a flick's speed.
    // `pressure`: a pen's (the signature pad reads it).
    const pointer = (type, el, bubbles, kind = 'mouse', x = 0, button = 0, y = 0, t = undefined, pressure = undefined) => {
        const event = new Pointer(type, { bubbles, cancelable: true, relatedTarget: null, pointerType: kind, clientX: x, clientY: y, button, ...(pressure === undefined ? {} : { pressure }) });
        if (event.pointerType !== kind) Object.defineProperty(event, 'pointerType', { value: kind });
        if (event.clientX !== x) Object.defineProperty(event, 'clientX', { value: x });
        if (event.clientY !== y) Object.defineProperty(event, 'clientY', { value: y });
        if (t !== undefined) Object.defineProperty(event, 'timeStamp', { value: t });
        el.dispatchEvent(event);
    };
    // What is not in the root is in the body, where a hover card puts its card.
    const find = (selector) => {
        const el = root.matches(selector) ? root : (root.querySelector(selector) ?? root.ownerDocument.querySelector(selector));
        if (!el) throw new Error(`no ${selector}`);
        return el;
    };
    const mouse = (type, el, bubbles) => el.dispatchEvent(new window.MouseEvent(type, { bubbles, cancelable: true, relatedTarget: null }));
    for (const step of steps) {
        if (step.wait) {
            await wait(step.wait);
            continue;
        }
        // New data from the app: Blade's script takes it in sync(next), the components as
        // their props change (`sync` draws the case again with them).
        if (step.sync) {
            await wrap(() => sync(step.sync));
            await wait(20);
            continue;
        }
        // Until no frame is asked for: springs at rest, however slowly the frames come.
        if (step.still) {
            for (let i = 0; i < 400 && window.NEURA_KIT_MOTION.moving(); i++) await wait(25);
            await wait(50);
            continue;
        }
        // Frames by hand (stubMotion's manual): `tick` of them, or until none is asked for (true).
        if (step.tick) {
            if (step.tick === true) {
                for (let i = 0; i < 2000 && (await window.NEURA_KIT_MOTION.tick(1)); i++);
            } else await window.NEURA_KIT_MOTION.tick(step.tick);
            await wait(0);
            continue;
        }
        // Frames, not time: what an answer of $wire sets off is drawn and measured.
        if (step.frames) {
            await window.NEURA_KIT_MOTION.frames(step.frames);
            await wait(0);
            continue;
        }
        await wrap(async () => {
            // `together`: gestures of one task (a press and a move), the page's microtasks after all of them.
            for (const one of step.together ?? [step]) gesture(one);
        });
        await wait(20);
    }
    // Every menu, card and tooltip at rest: no transition classes left (`moving`), in the root or the body.
    for (let i = 0; i < 100 && (root.querySelector(moving) || root.ownerDocument.body.querySelector(moving)); i++) await wait(10);
    await wait(30);

    function gesture(step) {
            if (step.hover) {
                const el = find(step.hover);
                pointer('pointerover', el, true, step.pointer);
                pointer('pointerenter', el, false, step.pointer);
            } else if (step.leave) {
                const el = find(step.leave);
                pointer('pointerout', el, true);
                pointer('pointerleave', el, false);
            } else if (step.mouseenter) {
                // React reads mouseover, Alpine and Vue mouseenter.
                const el = find(step.mouseenter);
                mouse('mouseover', el, true);
                mouse('mouseenter', el, false);
            } else if (step.mouseleave) {
                const el = find(step.mouseleave);
                mouse('mouseout', el, true);
                mouse('mouseleave', el, false);
            } else if (step.move) {
                // `x`: where on the element, from its left edge (a box `size` gave it).
                const el = find(step.move);
                const event = new Pointer('pointermove', { bubbles: true, cancelable: true, clientX: step.x ?? 0, clientY: step.y ?? 0, pointerType: step.pointer ?? 'mouse', altKey: !!step.alt, ...(step.pressure === undefined ? {} : { pressure: step.pressure }) });
                if (event.pointerType !== (step.pointer ?? 'mouse')) Object.defineProperty(event, 'pointerType', { value: step.pointer ?? 'mouse' });
                if (event.clientX !== (step.x ?? 0)) Object.defineProperty(event, 'clientX', { value: step.x ?? 0 });
                if (event.clientY !== (step.y ?? 0)) Object.defineProperty(event, 'clientY', { value: step.y ?? 0 });
                if (step.t !== undefined) Object.defineProperty(event, 'timeStamp', { value: step.t });
                el.dispatchEvent(event);
            } else if (step.rect) {
                // A box for an element nothing lays out (the time dial's stage, for its dead centre).
                const el = find(step.rect);
                const { width = 0, height = 0 } = step;
                el.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, width, height, right: width, bottom: height, toJSON() {} });
            } else if (step.paste !== undefined) {
                const event = new window.Event('paste', { bubbles: true, cancelable: true });
                Object.defineProperty(event, 'clipboardData', { value: { getData: () => step.paste } });
                find(step.on).dispatchEvent(event);
            } else if (step.down) {
                // A mouse button pressed on an element, as a browser presses it: pointerdown and
                // mousedown, then (unless that was prevented) the focus moved there, to what
                // takes it under the pointer, or out of the field that had it.
                const el = find(step.down);
                pointer('pointerdown', el, true);
                const pressed = new window.MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: 1 });
                el.dispatchEvent(pressed);
                if (!pressed.defaultPrevented) {
                    const target = el.closest('[tabindex], button, input, textarea, select, a[href]');
                    const active = root.ownerDocument.activeElement;
                    if (target) target.focus();
                    else if (active && active !== root.ownerDocument.body) active.blur();
                }
            } else if (step.up) {
                // The button let go (after `down`): pointerup, mouseup and the click, on the
                // element if it is still drawn, on the page's body if it went meanwhile.
                const el = find(step.up);
                const gone = el.closest('[style*="display: none"]') !== null || !el.isConnected;
                const target = gone ? root.ownerDocument.body : el;
                pointer('pointerup', target, true);
                mouse('mouseup', target, true);
                target.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
            } else if (step.press) {
                // `pointer`: 'touch' for a tap; `x`: where, for what hit-tests by coordinates.
                pointer('pointerdown', find(step.press), true, step.pointer ?? 'mouse', step.x ?? 0, step.button ?? 0, step.y ?? 0, step.t, step.pressure);
            } else if (step.blur) {
                find(step.blur).blur();
            } else if (step.pointerup) {
                pointer('pointerup', find(step.pointerup), true, step.pointer ?? 'mouse', step.x ?? 0, 0, step.y ?? 0, step.t);
            } else if (step.pointercancel) {
                pointer('pointercancel', find(step.pointercancel), true, step.pointer ?? 'mouse', step.x ?? 0, 0, step.y ?? 0, step.t);
            } else if (step.define) {
                // What happy-dom does not lay out, on one element: `props` (clientWidth: 60).
                const el = find(step.define);
                for (const [name, value] of Object.entries(step.props)) Object.defineProperty(el, name, { value, configurable: true });
            } else if (step.parentStyle !== undefined) {
                // The room the root's parent gives it: its style.
                root.parentElement.style.cssText = step.parentStyle;
            } else if (step.resize) {
                window.NEURA_KIT_MEDIA.resize(step.resize);
            } else if (step.scheme !== undefined) {
                // The system turned dark (true) or light (false).
                window.NEURA_KIT_MEDIA.scheme(step.scheme);
            } else if (step.animationend) {
                // A CSS animation ended on an element, by its name (happy-dom runs none).
                find(step.animationend).dispatchEvent(new window.AnimationEvent('animationend', { animationName: step.name, bubbles: true }));
            } else if (step.click && step.ctrl) {
                // A click with Control held.
                find(step.click).dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ctrlKey: true }));
            } else if (step.drag) {
                // A drag event ('dragstart', 'dragover', 'drop'...) on a row 32px high, `y` down from its top.
                const el = find(step.on);
                el.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: 200, bottom: 32, width: 200, height: 32, toJSON() {} });
                el.dispatchEvent(new window.MouseEvent(step.drag, { bubbles: true, cancelable: true, clientY: step.y ?? 0, relatedTarget: null }));
            } else if (step.click && step.prevent) {
                // A link followed nowhere: what its click runs, without leaving the page.
                const stay = (event) => event.preventDefault();
                window.addEventListener('click', stay, { capture: true, once: true });
                find(step.click).click();
            } else if (step.click && step.detail !== undefined) {
                // A click by a pointer (detail 1); .click() is the keyboard's (detail 0).
                find(step.click).dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: step.detail }));
            } else if (step.click && step.x !== undefined) {
                find(step.click).dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true, clientX: step.x }));
            } else if (step.click) {
                find(step.click).click();
            } else if (step.outside) {
                root.ownerDocument.body.click();
            } else if (step.key) {
                // `focused`: wherever the focus is now. `composing`: a key of an input method's
                // composition (isComposing), which happy-dom's KeyboardEvent does not take.
                const el = step.on === 'focused' ? root.ownerDocument.activeElement : find(step.on);
                const event = new window.KeyboardEvent('keydown', { key: step.key, bubbles: true, cancelable: true, shiftKey: !!step.shift, ctrlKey: !!step.ctrl, altKey: !!step.alt });
                if (step.composing) Object.defineProperty(event, 'isComposing', { value: true });
                el.dispatchEvent(event);
            } else if (step.keyup) {
                // A key let go where the focus is (the body when nothing has it): what a window's keyup hears.
                const el = step.on ? find(step.on) : (root.ownerDocument.activeElement ?? root.ownerDocument.body);
                el.dispatchEvent(new window.KeyboardEvent('keyup', { key: step.keyup, bubbles: true, cancelable: true }));
            } else if (step.emit) {
                // An event the page sends to the window (a gallery's image-gallery-next).
                window.dispatchEvent(new window.CustomEvent(step.emit, { bubbles: true, composed: true, cancelable: true }));
            } else if (step.focus) {
                find(step.focus).focus();
            } else if (step.contextmenu) {
                find(step.contextmenu).dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: step.x ?? 0, clientY: step.y ?? 0 }));
            } else if (step.size) {
                // A drawn size where nothing is laid out: the box Blade reads and the layout size the components read.
                const el = find(step.size);
                const { width, height } = step;
                el.getBoundingClientRect = () => ({ x: 0, y: 0, top: 0, left: 0, right: width, bottom: height, width, height, toJSON() {} });
                Object.defineProperties(el, { offsetWidth: { value: width, configurable: true }, offsetHeight: { value: height, configurable: true } });
            } else if (step.mousedown) {
                find(step.mousedown).dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true, cancelable: true }));
            } else if (step.scroll) {
                window.dispatchEvent(new window.Event('scroll'));
            } else if (step.scrollTo) {
                // An element scrolled to `top`, its scroll event sent.
                const el = find(step.scrollTo);
                el.scrollTop = step.top;
                el.dispatchEvent(new window.Event('scroll'));
            } else if (step.scrollHeight) {
                // The height of a textarea's text, which happy-dom does not lay out.
                Object.defineProperty(find(step.scrollHeight), 'scrollHeight', { value: step.height, configurable: true });
            } else if (step.resizeWindow) {
                window.dispatchEvent(new window.Event('resize'));
            } else if (step.finish) {
                // The animations run to their end (stubMotion): 'motion', 'clock' or 'all'.
                window.NEURA_KIT_MOTION.finish(step.finish);
            } else if (step.release) {
                // What $wire held answers (stubWire): true resolves, 'fail' rejects.
                window.NEURA_KIT_WIRE.release(step.release === 'fail');
            } else if (step.plan) {
                // What $wire answers from now on (stubWire).
                Object.assign(window.NEURA_KIT_WIRE.plan, step.plan);
            } else if (step.hidden !== undefined) {
                window.NEURA_KIT_MOTION.hide(step.hidden);
            } else if (step.view !== undefined) {
                // The page scrolled so that what is watched is in view, or out of it (stubIntersection).
                window.NEURA_KIT_VIEW.set(step.view);
            } else if (step.wheel) {
                // A turn of the wheel: `deltaY` down, `deltaX` sideways, in pixels.
                find(step.wheel).dispatchEvent(new window.WheelEvent('wheel', { bubbles: true, cancelable: true, deltaX: step.deltaX ?? 0, deltaY: step.deltaY ?? 0 }));
            } else if (step.blurTo) {
                // The focus taken from `from` to another element: blur names where it went (relatedTarget).
                const from = find(step.from);
                const to = find(step.blurTo);
                from.dispatchEvent(new window.FocusEvent('blur', { relatedTarget: to }));
                from.dispatchEvent(new window.FocusEvent('focusout', { relatedTarget: to, bubbles: true }));
                to.focus();
            } else if (step.caret) {
                // The caret (or a selection, to `to`) put in a field, as a click or an arrow does:
                // the document says so with selectionchange, which happy-dom never sends.
                const field = find(step.caret);
                field.focus();
                field.setSelectionRange(step.at, step.to ?? step.at);
                // `silent`: the document not told, so that only what follows (a click) can see it.
                if (!step.silent) root.ownerDocument.dispatchEvent(new window.Event('selectionchange'));
            } else if (step.insert !== undefined) {
                // Text typed at the caret, in place of the selection: one input event, as a keystroke's.
                const field = find(step.on);
                field.focus();
                const start = field.selectionStart ?? field.value.length;
                const end = field.selectionEnd ?? start;
                const kind = field.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement : window.HTMLInputElement;
                Object.getOwnPropertyDescriptor(kind.prototype, 'value').set.call(field, field.value.slice(0, start) + step.insert + field.value.slice(end));
                field.setSelectionRange(start + step.insert.length, start + step.insert.length);
                field.dispatchEvent(new window.InputEvent('input', { bubbles: true, inputType: 'insertText', data: step.insert }));
            } else if (step.choose !== undefined) {
                // A menu's option chosen, by its value.
                const menu = find(step.on);
                Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, 'value').set.call(menu, String(step.choose));
                menu.dispatchEvent(new window.Event('input', { bubbles: true }));
                menu.dispatchEvent(new window.Event('change', { bubbles: true }));
            } else if (step.type !== undefined) {
                const input = find(step.on);
                const kind = input.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement : window.HTMLInputElement;
                Object.getOwnPropertyDescriptor(kind.prototype, 'value').set.call(input, step.type);
                input.dispatchEvent(new window.Event('input', { bubbles: true }));
            }
    }
}

/**
 * An IntersectionObserver that answers, as a browser's does (happy-dom's never calls back): a
 * first report a task after observe(), then one each time the page brings what it watches in
 * view or out of it (`NEURA_KIT_VIEW.set(inView)`, the `view` step of play()).
 */
export function stubIntersection(window) {
    const observers = new Set();
    let inView = true;
    const report = (observer, targets) => {
        if (!observers.has(observer) || !targets.length) return;
        observer.callback(targets.map((target) => ({ target, isIntersecting: inView, intersectionRatio: inView ? 1 : 0 })), observer);
    };
    globalThis.IntersectionObserver = window.IntersectionObserver = class {
        constructor(callback) {
            this.callback = callback;
            this.targets = new Set();
            observers.add(this);
        }
        observe(el) {
            this.targets.add(el);
            setTimeout(() => this.targets.has(el) && report(this, [el]), 0);
        }
        unobserve(el) {
            this.targets.delete(el);
        }
        disconnect() {
            this.targets.clear();
            observers.delete(this);
        }
        takeRecords() {
            return [];
        }
    };
    const controls = {
        set(next) {
            inView = next;
            for (const observer of [...observers]) report(observer, [...observer.targets]);
        },
        reset() {
            inView = true;
        },
    };
    window.NEURA_KIT_VIEW = controls;

    return controls;
}

/**
 * Motion where nothing is laid out or animated, the same for Alpine and the components.
 * Widths come from a model: 8px a character of text drawn, 16px more for a button, 16px for
 * an svg or a spinner, a px width set inline as set; nothing hidden (Tailwind's `hidden`
 * too) is drawn. An element's left is the sum
 * of the widths drawn before it among its siblings. A ResizeObserver reports a box whose width
 * the model changes at the next rendering step, as a browser does after layout, and frames
 * run every callback asked for before them together. `animate()` records each call (`calls`)
 * and plays nothing: `finish(which)` ends the running ones, 'motion' all but a drain's clock
 * (scaleX), 'clock' only that.
 */
export function stubMotion(window) {
    const { HTMLElement, Element } = window;
    const calls = [];
    const shown = (el) => {
        for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
            if (e.hidden || e.tagName === 'TEMPLATE' || e.style?.display === 'none') return false;
        }
        return true;
    };
    const drawn = (el) => !(el.hidden || el.tagName === 'TEMPLATE' || el.tagName === 'SCRIPT' || el.style?.display === 'none' || el.classList?.contains('sr-only') || el.classList?.contains('hidden'));
    const intrinsic = (el) => {
        if (el.tagName.toLowerCase() === 'svg' || el.classList?.contains('animate-spin')) return 16;
        let width = el.tagName === 'BUTTON' ? 16 : 0;
        for (const node of el.childNodes) {
            if (node.nodeType === 3) width += 8 * node.textContent.replace(/\s+/g, '').length;
            else if (node.nodeType === 1 && drawn(node)) width += box(node);
        }
        return width;
    };
    const set = (el) => {
        const value = el.style?.width ?? '';
        return /^-?\d+(\.\d+)?px$/.test(value) ? parseFloat(value) : null;
    };
    const box = (el) => set(el) ?? intrinsic(el);
    const width = (el) => (el.isConnected && shown(el) ? box(el) : 0);
    const left = (el) => {
        let sum = 0;
        for (let sibling = el.previousElementSibling; sibling; sibling = sibling.previousElementSibling) if (drawn(sibling)) sum += box(sibling);
        return sum;
    };
    const rect = (el) => {
        const w = width(el);
        const x = el.isConnected ? left(el) : 0;
        return { x, y: 0, left: x, top: 0, width: w, height: w ? 20 : 0, right: x + w, bottom: w ? 20 : 0, toJSON() {} };
    };
    for (const name of ['offsetWidth', 'scrollWidth', 'clientWidth']) Object.defineProperty(HTMLElement.prototype, name, { configurable: true, get() { return width(this); } });
    Element.prototype.getBoundingClientRect = function () {
        return rect(this);
    };

    class Animation {
        constructor(target, keyframes, options) {
            Object.assign(this, { target, keyframes, options, playState: 'running', onfinish: null });
            this.finished = new Promise((resolve) => (this.done = resolve));
            calls.push(this);
        }
        finish() {
            if (this.playState === 'idle' || this.playState === 'finished') return;
            this.playState = 'finished';
            this.onfinish?.({ target: this });
            this.done(this);
        }
        cancel() {
            this.playState = 'idle';
        }
        pause() {
            if (this.playState === 'running') this.playState = 'paused';
        }
        play() {
            if (this.playState === 'paused') this.playState = 'running';
        }
    }
    Element.prototype.animate = function (keyframes, options) {
        return new Animation(this, keyframes, options);
    };
    Element.prototype.getAnimations = function () {
        return calls.filter((a) => a.target === this && (a.playState === 'running' || a.playState === 'paused'));
    };

    // One watch on the whole page, never let go (happy-dom's MutationObserver fails to
    // disconnect as a component is taken away): any change re-measures every box observed.
    const observers = new Set();
    // Frames as a browser runs them: every callback asked for before a frame runs in it, in
    // order, at a 16ms cadence, the microtasks it queues run before the next one; one asked for
    // during a frame waits for the next. Then the frame's ResizeObserver reports, before any
    // other task. The pages' own frames were a timer each: a callback asked for before a click
    // ran a frame ahead of the click's, a report came a task after its frame, and what a box
    // measured changed from run to run.
    const frameQueue = new Map();
    const reports = new Map();
    let frameId = 0;
    let frameTimer = null;
    // Lets the microtasks queued so far run, and those they queue (Alpine hides through a
    // promise or two, Vue patches on one).
    const checkpoint = async () => {
        for (let i = 0; i < 20; i++) await null;
    };
    const runFrame = async () => {
        const now = [...frameQueue.values()];
        frameQueue.clear();
        for (const fn of now) {
            fn(performance.now());
            await checkpoint();
        }
        const due = [...reports.values()];
        reports.clear();
        for (const report of due) {
            report();
            await checkpoint();
        }
        frameTimer = null;
        if (frameQueue.size || reports.size) frameTimer = setTimeout(runFrame, 16);
    };
    const nextFrame = () => {
        frameTimer ??= setTimeout(runFrame, 16);
    };
    // Frames by hand (`manual`): none runs until tick(n) runs n, 16ms apart on a clock of their
    // own, for what reads the frames' time (the pull-cord's rope): its motion the same on every run.
    const manual = { on: false, queue: new Map(), clock: 0, after: null };
    const realNow = window.performance.now;
    globalThis.requestAnimationFrame = window.requestAnimationFrame = (fn) => {
        const id = ++frameId;
        if (manual.on) {
            manual.queue.set(id, fn);
            return id;
        }
        frameQueue.set(id, fn);
        nextFrame();
        return id;
    };
    globalThis.cancelAnimationFrame = window.cancelAnimationFrame = (id) => {
        frameQueue.delete(id);
        manual.queue.delete(id);
    };
    new window.MutationObserver(() => {
        for (const observer of observers) for (const el of observer.boxes.keys()) observer.check(el);
    }).observe(window.document, { subtree: true, childList: true, characterData: true, attributes: true });
    window.ResizeObserver = class {
        constructor(callback) {
            this.callback = callback;
            this.boxes = new Map();
            this.ids = new Map();
            this.id = ++frameId;
            observers.add(this);
        }
        observe(el) {
            this.boxes.set(el, { last: null });
            this.ids.set(el, this.ids.size);
            this.check(el);
        }
        check(el) {
            // At the next rendering step, as a browser reports it: in the next frame, after its
            // animation frame callbacks (where Alpine shows an x-show with no transition, and
            // lets its $nextTick go while an x-transition starts). One report a box a frame.
            reports.set(`${this.id}:${this.ids.get(el)}`, () => {
                const entry = this.boxes.get(el);
                if (!entry) return;
                const next = width(el);
                if (next === entry.last) return;
                entry.last = next;
                this.callback([{ target: el, contentRect: { width: next, height: next ? 20 : 0 } }], this);
            });
            nextFrame();
        }
        unobserve(el) {
            this.boxes.delete(el);
        }
        disconnect() {
            this.boxes.clear();
            observers.delete(this);
        }
    };

    const clock = (a) => JSON.stringify(a.keyframes).includes('scaleX');
    const controls = {
        calls,
        width,
        /** Resolves in a task right after the `n`th frame from now. */
        frames(n) {
            return new Promise((resolve) => afterFrames(window, n, resolve));
        },
        /** Whether a frame is asked for. */
        moving: () => frameQueue.size > 0 || frameTimer !== null,
        /**
         * Frames by hand from now on (true), or by the clock again (false): `after` is called
         * after each frame tick() runs.
         */
        manual(on, after = null, { now = false } = {}) {
            manual.on = on;
            manual.after = after;
            manual.queue.clear();
            manual.clock = 1000;
            // `now`: performance.now() reads the frames' clock too, for what times itself from
            // it (the orb's start): the same frames on every run.
            if (on && now) Object.defineProperty(window.performance, 'now', { configurable: true, writable: true, value: () => manual.clock });
            else if (window.performance.now !== realNow) Object.defineProperty(window.performance, 'now', { configurable: true, writable: true, value: realNow });
        },
        /** `n` frames by hand, each with the microtasks it queues; whether one is still asked for. */
        async tick(n) {
            for (let i = 0; i < n; i++) {
                manual.clock += 16;
                const now = [...manual.queue.values()];
                manual.queue.clear();
                for (const fn of now) {
                    fn(manual.clock);
                    await checkpoint();
                }
                manual.after?.();
            }
            return manual.queue.size > 0;
        },
        /** End the running animations: 'motion' (all but a clock), 'clock' or 'all'. */
        finish(which = 'motion') {
            for (const a of [...calls]) if (a.playState === 'running' && (which === 'all' || (which === 'clock') === clock(a))) a.finish();
        },
        /** What was animated since `from`, where, how, and how it stands. */
        record(from = 0) {
            return calls.slice(from).map((a) => ({ on: describeMotion(a.target), keyframes: a.keyframes, options: a.options, state: a.playState }));
        },
        /** The tab hidden or shown. */
        hide(hidden) {
            Object.defineProperty(window.document, 'hidden', { configurable: true, get: () => hidden });
            window.document.dispatchEvent(new window.Event('visibilitychange'));
        },
        reset() {
            calls.length = 0;
            controls.hide(false);
        },
    };
    window.NEURA_KIT_MOTION = controls;

    return controls;
}

/** An element named by what the views give it: its first class, its face or glyph. */
export function describeMotion(el) {
    const name = `${el.tagName.toLowerCase()}.${(el.getAttribute('class') ?? '').trim().split(/\s+/)[0]}`;
    const face = el.getAttribute('data-face');
    const glyph = el.getAttribute('data-glyph');
    // A button group's segment, an expanding group's button: which one.
    const key = el.getAttribute('data-key') ?? (el.hasAttribute('data-ebg-item') ? el.getAttribute('data-id') : null);
    return `${name}${face ? `[face=${face}]` : ''}${glyph ? `[glyph=${glyph}]` : ''}${key ? `[key=${key}]` : ''}`;
}

const isMorph = (entry) => (entry.keyframes ?? []).some((frame) => 'transformOrigin' in frame && 'borderRadius' in frame && 'scale' in frame);

/**
 * What was animated, less the kit's popup motion (menu-morph) once cancelled or done: it leaves
 * nothing on the panel then, and whether a menu shut right after it opened had its growth
 * started at all is a matter of which side of a frame of this page's clock the second press
 * fell on (Blade's recordings differed there, run to run). The motion that still holds a panel
 * is kept; its frames are checked in a browser.
 */
export function lastingMotion(motion) {
    return motion.filter((entry) => !(isMorph(entry) && entry.state === 'idle'));
}

/**
 * What was animated (lastingMotion), the popup motion apart from the component's own, each in
 * its order: the motion is told of a panel's classes by a MutationObserver of its own, so where
 * its animations fall among the component's, within one task, is when the observer hears, not
 * the design.
 */
export function motionParts(motion) {
    const kept = lastingMotion(motion);
    return { own: kept.filter((entry) => !isMorph(entry)), morph: kept.filter(isMorph) };
}

/** How long $wire takes to answer: two frames, then a task (a request takes longer than a frame). */
export const WIRE_ANSWER_FRAMES = 2;

/** `fn` in a task of its own right after the `n`th frame from now: before the next frame, after this one's reports. */
export function afterFrames(window, n, fn) {
    window.requestAnimationFrame(() => (n > 1 ? afterFrames(window, n - 1, fn) : setTimeout(fn, 0)));
}

/**
 * Livewire's $wire, for the action buttons: each method named in `plan` answers 'ok' (resolves),
 * 'fail' (rejects with Error('Nope')) or 'hold' (waits for release()). An answer comes
 * WIRE_ANSWER_FRAMES frames later, in a task of its own: answered at once, or after a time,
 * it raced the frames, and the widths measured changed from run to run. `calls` lists what was
 * called. The components get the same calls through their callbacks.
 */
export function stubWire(window) {
    const wire = {
        plan: {},
        calls: [],
        held: [],
        call(name, ...args) {
            // A method called with a value (a counter's) is written with it: setQty(4).
            wire.calls.push(args.length ? `${name}(${args.map((arg) => JSON.stringify(arg)).join(', ')})` : name);
            const answer = wire.plan[name] ?? 'ok';
            return new Promise((resolve, reject) => {
                if (answer === 'hold') wire.held.push({ resolve, reject });
                else afterFrames(window, WIRE_ANSWER_FRAMES, () => (answer === 'fail' ? reject(new Error('Nope')) : resolve(undefined)));
            });
        },
        /** End what is held: resolved, or rejected with `fail`. */
        release(fail = false) {
            for (const { resolve, reject } of wire.held.splice(0)) fail ? reject(new Error('Nope')) : resolve(undefined);
        },
        reset(plan = {}) {
            wire.plan = { ...plan };
            wire.calls = [];
            wire.held = [];
        },
        /** What Alpine's $wire gives: a function for each method of the plan. */
        get magic() {
            return new Proxy({}, { get: (_, name) => (typeof name === 'string' && name in wire.plan ? (...args) => wire.call(name, ...args) : undefined) });
        },
    };
    window.NEURA_KIT_WIRE = wire;

    return wire;
}

/**
 * The action buttons' states (tests/fixtures/action-states.json, from
 * tests/js/parity/action-states.test.ts): a case of tests/fixtures/markup.json, what $wire
 * answers (`wire`: method → 'ok', 'fail' or 'hold'; none: no $wire on the page), motion
 * reduced or not, and the gestures played on it.
 */
const ACTION = '.nk-action';
const SPLIT_MAIN = '.nk-split-main';
const SPLIT_TRIGGER = '.nk-split-trigger';
const SPLIT_ITEM = (n) => `.nk-split-menu [role=menuitem]:nth-of-type(${n})`;
const CONFIRM = '.nk-confirm';
const ASK = '.nk-confirm-trigger';
const CONFIRM_CANCEL = '[data-face=confirming] .nk-confirm-secondary';
const CONFIRM_GO = '[data-face=confirming] .nk-confirm-primary';
const UNDO = '[data-face=done] .nk-confirm-secondary';
const RETRY = '[data-face=error] .nk-confirm-secondary';
export const ACTIONS = [
    { name: 'action: at rest', case: 'action button: default', steps: [] },
    { name: 'action: a long label is wide', case: 'action button: a long label', steps: [] },
    { name: 'action: pressed, no $wire: it waits its delay', case: 'action button: default', steps: [{ click: ACTION }] },
    { name: 'action: pressed, no $wire, done', case: 'action button: labels and timings', steps: [{ click: ACTION }, { frames: 3 }] },
    { name: 'action: a quick round, back at rest', case: 'action button: a quick round', steps: [{ click: ACTION }, { wait: 30 }, { finish: 'motion' }, { wait: 200 }, { finish: 'motion' }] },
    { name: 'action: no $wire, still waiting before its delay', case: 'action button: default', steps: [{ click: ACTION }, { wait: 400 }] },
    { name: 'action: no $wire, done, not yet back', case: 'action button: default', steps: [{ click: ACTION }, { wait: 2000 }] },
    { name: 'action: a quick round, its spring left running', case: 'action button: a quick round', steps: [{ click: ACTION }, { wait: 250 }] },
    { name: 'action: $wire holds', case: 'action button: wire:click names the method', wire: { save: 'hold' }, steps: [{ click: ACTION }] },
    { name: 'action: $wire holds, the motion done', case: 'action button: wire:click names the method', wire: { save: 'hold' }, steps: [{ click: ACTION }, { finish: 'motion' }] },
    { name: 'action: $wire answers', case: 'action button: wire:click names the method', wire: { save: 'ok' }, steps: [{ click: ACTION }, { frames: 6 }] },
    { name: 'action: a kept end slides along', case: 'action button: a kept suffix', wire: { mark: 'hold' }, steps: [{ click: ACTION }] },
    { name: 'action: no end kept of one letter', case: 'action button: a kept suffix', wire: { mark: 'ok' }, steps: [{ click: ACTION }, { frames: 6 }] },
    { name: 'action: $wire fails', case: 'action button: wire:click names the method', wire: { save: 'fail' }, steps: [{ click: ACTION }, { frames: 6 }] },
    { name: 'action: pressed twice while it waits', case: 'action button: wire:click names the method', wire: { save: 'hold' }, steps: [{ click: ACTION }, { click: ACTION }] },
    { name: 'action: the method prop', case: 'action button: method', wire: { publish: 'hold' }, steps: [{ click: ACTION }] },
    { name: 'action: a method but no $wire on the page', case: 'action button: method', steps: [{ click: ACTION }] },
    { name: 'action: a kept end, motion reduced', case: 'action button: a kept suffix', reduced: true, wire: { mark: 'hold' }, steps: [{ click: ACTION }] },
    { name: 'action: reduced motion', case: 'action button: wire:click names the method', reduced: true, wire: { save: 'hold' }, steps: [{ click: ACTION }] },
    { name: 'action: disabled', case: 'action button: disabled', steps: [{ click: ACTION }] },

    { name: 'split: at rest', case: 'split button: actions', steps: [] },
    { name: 'split: menu opened', case: 'split button: actions', steps: [{ click: SPLIT_TRIGGER }] },
    { name: 'split: menu by ArrowDown, the first item focused', case: 'split button: actions', steps: [{ key: 'ArrowDown', on: SPLIT_TRIGGER }, { wait: 60 }] },
    { name: 'split: menu by ArrowUp, the last enabled item focused', case: 'split button: actions', steps: [{ key: 'ArrowUp', on: SPLIT_TRIGGER }, { wait: 60 }] },
    { name: 'split: arrows, Home and End in the menu', case: 'split button: actions', steps: [{ key: 'ArrowDown', on: SPLIT_TRIGGER }, { wait: 60 }, { key: 'ArrowDown', on: 'focused' }, { key: 'End', on: 'focused' }, { key: 'Home', on: 'focused' }, { key: 'ArrowUp', on: 'focused' }] },
    { name: 'split: Enter opens the menu, the first item focused', case: 'split button: actions', steps: [{ focus: SPLIT_TRIGGER }, { key: 'Enter', on: SPLIT_TRIGGER }, { wait: 60 }] },
    { name: 'split: Enter on the trigger shuts the open menu', case: 'split button: actions', steps: [{ click: SPLIT_TRIGGER }, { focus: SPLIT_TRIGGER }, { key: 'Enter', on: SPLIT_TRIGGER }] },
    { name: 'split: Escape in the menu shuts it, the trigger focused', case: 'split button: actions', steps: [{ key: 'ArrowDown', on: SPLIT_TRIGGER }, { wait: 60 }, { key: 'Escape', on: 'focused' }] },
    { name: 'split: a click outside shuts the menu', case: 'split button: actions', steps: [{ click: SPLIT_TRIGGER }, { outside: true }] },
    { name: 'split: a label chosen swaps in', case: 'split button: actions', steps: [{ click: SPLIT_TRIGGER }, { click: SPLIT_ITEM(3) }, { wait: 30 }] },
    { name: 'split: an action with an icon chosen', case: 'split button: actions', steps: [{ click: SPLIT_TRIGGER }, { click: SPLIT_ITEM(1) }, { wait: 30 }] },
    { name: 'split: an action with a method chosen, held', case: 'split button: actions', wire: { rebase: 'hold' }, steps: [{ click: SPLIT_TRIGGER }, { click: SPLIT_ITEM(2) }] },
    { name: 'split: an action with a method chosen, done', case: 'split button: actions', wire: { rebase: 'ok' }, steps: [{ click: SPLIT_TRIGGER }, { click: SPLIT_ITEM(2) }, { frames: 6 }] },
    { name: 'split: a disabled item does nothing', case: 'split button: actions', steps: [{ click: SPLIT_TRIGGER }, { click: SPLIT_ITEM(4) }] },
    { name: 'split: main pressed, no $wire: it waits its delay', case: 'split button: actions', steps: [{ click: SPLIT_MAIN }] },
    { name: 'split: main pressed, $wire holds', case: 'split button: wire:click and labels', wire: { merge: 'hold' }, steps: [{ click: SPLIT_MAIN }] },
    { name: 'split: main pressed, $wire answers', case: 'split button: wire:click and labels', wire: { merge: 'ok' }, steps: [{ click: SPLIT_MAIN }, { frames: 6 }] },
    { name: 'split: main pressed, $wire fails', case: 'split button: wire:click and labels', wire: { merge: 'fail' }, steps: [{ click: SPLIT_MAIN }, { frames: 6 }] },
    { name: 'split: the menu stays shut while it waits', case: 'split button: wire:click and labels', wire: { merge: 'hold' }, steps: [{ click: SPLIT_MAIN }, { click: SPLIT_TRIGGER }] },
    { name: 'split: disabled', case: 'split button: disabled, class and attributes', steps: [{ click: SPLIT_TRIGGER }, { click: SPLIT_MAIN }] },
    { name: 'split: an item of the slot chosen', case: 'split button: items in the slot', steps: [{ click: SPLIT_TRIGGER }, { click: SPLIT_ITEM(1) }, { wait: 30 }] },
    { name: 'split: an action with its own labels chosen, held', case: 'split button: an action with a method and its labels', wire: { squash: 'hold' }, steps: [{ click: SPLIT_TRIGGER }, { click: SPLIT_ITEM(1) }] },
    { name: 'split: an action with its own labels chosen, done', case: 'split button: an action with a method and its labels', wire: { squash: 'ok' }, steps: [{ click: SPLIT_TRIGGER }, { click: SPLIT_ITEM(1) }, { frames: 6 }] },
    { name: 'split: an action with its own labels chosen, back after its own time', case: 'split button: an action with a method and its labels', wire: { squash: 'ok' }, steps: [{ click: SPLIT_TRIGGER }, { click: SPLIT_ITEM(1) }, { frames: 6 }, { wait: 500 }] },
    { name: 'split: main pressed, no $wire, still waiting before its delay', case: 'split button: actions', steps: [{ click: SPLIT_MAIN }, { wait: 400 }] },
    { name: 'split: a click in the menu, not on an item, keeps it open', case: 'split button: actions', steps: [{ click: SPLIT_TRIGGER }, { click: '.nk-split-menu' }] },
    { name: 'split: swapped, then main pressed', case: 'split button: swap with methods', wire: { squash: 'ok', merge: 'ok' }, steps: [{ click: SPLIT_TRIGGER }, { click: SPLIT_ITEM(1) }, { frames: 6 }, { click: SPLIT_MAIN }, { frames: 6 }] },

    { name: 'confirm: at rest', case: 'confirm morph: default', steps: [] },
    { name: 'confirm: asked', case: 'confirm morph: default', steps: [{ click: ASK }] },
    { name: 'confirm: asked, the motion done', case: 'confirm morph: default', steps: [{ click: ASK }, { finish: 'motion' }] },
    { name: 'confirm: asked, then cancelled', case: 'confirm morph: default', steps: [{ click: ASK }, { click: CONFIRM_CANCEL }] },
    { name: 'confirm: confirmed with no method: done at once', case: 'confirm morph: default', steps: [{ click: ASK }, { click: CONFIRM_GO }] },
    { name: 'confirm: its clock runs out while it asks', case: 'confirm morph: default', steps: [{ click: ASK }, { finish: 'clock' }] },
    { name: 'confirm: hovered, the clock held', case: 'confirm morph: default', steps: [{ click: ASK }, { hover: CONFIRM }] },
    { name: 'confirm: hovered and left, the clock runs', case: 'confirm morph: default', steps: [{ click: ASK }, { hover: CONFIRM }, { leave: CONFIRM }] },
    { name: 'confirm: the tab hidden, the clock held', case: 'confirm morph: default', steps: [{ click: ASK }, { hidden: true }] },
    { name: 'confirm: Escape while it asks', case: 'confirm morph: default', steps: [{ click: ASK }, { key: 'Escape', on: CONFIRM }] },
    { name: 'confirm: a press outside cancels', case: 'confirm morph: default', steps: [{ click: ASK }, { press: 'body' }] },
    { name: 'confirm: its method holds', case: 'confirm morph: method with clocks', wire: { destroy: 'hold' }, steps: [{ click: ASK }, { click: CONFIRM_GO }] },
    { name: 'confirm: its method answers, undo offered', case: 'confirm morph: method with clocks', wire: { destroy: 'ok' }, steps: [{ click: ASK }, { click: CONFIRM_GO }, { frames: 6 }] },
    { name: 'confirm: its result clock runs out', case: 'confirm morph: method with clocks', wire: { destroy: 'ok' }, steps: [{ click: ASK }, { click: CONFIRM_GO }, { frames: 6 }, { finish: 'clock' }] },
    { name: 'confirm: Escape on the result', case: 'confirm morph: method with clocks', wire: { destroy: 'ok' }, steps: [{ click: ASK }, { click: CONFIRM_GO }, { frames: 6 }, { key: 'Escape', on: CONFIRM }] },
    { name: 'confirm: undo holds', case: 'confirm morph: method with clocks', wire: { destroy: 'ok', restore: 'hold' }, steps: [{ click: ASK }, { click: CONFIRM_GO }, { frames: 6 }, { click: UNDO }] },
    { name: 'confirm: undone', case: 'confirm morph: method with clocks', wire: { destroy: 'ok', restore: 'ok' }, steps: [{ click: ASK }, { click: CONFIRM_GO }, { frames: 6 }, { click: UNDO }, { frames: 6 }] },
    { name: 'confirm: its method fails', case: 'confirm morph: method with clocks', wire: { destroy: 'fail' }, steps: [{ click: ASK }, { click: CONFIRM_GO }, { frames: 6 }] },
    { name: 'confirm: retried, and it answers', case: 'confirm morph: method with clocks', wire: { destroy: 'fail' }, steps: [{ click: ASK }, { click: CONFIRM_GO }, { frames: 6 }, { plan: { destroy: 'ok' } }, { click: RETRY }, { frames: 6 }] },
    { name: 'confirm: undo fails, then retried', case: 'confirm morph: method with clocks', wire: { destroy: 'ok', restore: 'fail' }, steps: [{ click: ASK }, { click: CONFIRM_GO }, { frames: 6 }, { click: UNDO }, { frames: 6 }, { plan: { restore: 'ok' } }, { click: RETRY }, { frames: 6 }] },
    { name: 'confirm: a press inside keeps the question', case: 'confirm morph: default', steps: [{ click: ASK }, { press: '.nk-confirm-prompt' }] },
    { name: "confirm: empty labels, the script's own announced while it waits", case: 'confirm morph: empty labels', wire: { destroy: 'hold' }, steps: [{ click: ASK }, { click: CONFIRM_GO }] },
    { name: "confirm: empty labels, the script's own announced once done", case: 'confirm morph: empty labels', wire: { destroy: 'ok' }, steps: [{ click: ASK }, { click: CONFIRM_GO }, { frames: 6 }] },
    { name: 'confirm: a method but no $wire on the page', case: 'confirm morph: method with clocks', steps: [{ click: ASK }, { click: CONFIRM_GO }] },
    { name: 'confirm: no clocks', case: 'confirm morph: undo', wire: { destroy: 'ok' }, steps: [{ click: ASK }, { click: CONFIRM_GO }, { frames: 6 }] },
    { name: 'confirm: reduced motion', case: 'confirm morph: default', reduced: true, steps: [{ click: ASK }] },
    { name: 'confirm: disabled', case: 'confirm morph: rounded, shadow, disabled', steps: [{ click: ASK }] },
];

/**
 * Frames held: requestAnimationFrame queues its callbacks until `run()` plays them (the ones
 * queued then, not those they queue), so a test sees each frame of a transition.
 */
export function holdFrames(window) {
    const own = { window: window.requestAnimationFrame, global: globalThis.requestAnimationFrame };
    let queue = [];
    let id = 0;
    const hold = (fn) => {
        queue.push({ id: ++id, fn });
        return id;
    };
    window.requestAnimationFrame = hold;
    globalThis.requestAnimationFrame = hold;

    return {
        run() {
            const now = queue;
            queue = [];
            for (const { fn } of now) fn(performance.now());
        },
        restore() {
            window.requestAnimationFrame = own.window;
            globalThis.requestAnimationFrame = own.global;
            for (const { fn } of queue.splice(0)) own.window.call(window, fn);
        },
    };
}

/**
 * The button groups' states (tests/fixtures/group-states.json, from
 * tests/js/parity/group-states.test.ts), as ACTIONS are: <neura::expanding-button-group>
 * ('ebg') and <neura::button-group> ('group').
 */
const EBG = '.nk-ebg';
const GROUP = '.nk-group';
const GROUP_TRIGGER = '.nk-group-trigger';
const GROUP_MENU = '.nk-group-menu';
const EBG_ITEM = (n) => `.nk-ebg-item:nth-of-type(${n})`;
export const GROUPS = [
    { name: 'ebg: at rest', case: 'expanding group: default', steps: [] },
    { name: 'ebg: at rest, the item chosen to start', case: 'expanding group: chosen to start, a disabled item', steps: [] },
    { name: 'ebg: at rest, the first enabled item', case: 'expanding group: the first enabled item at rest', steps: [] },
    { name: 'ebg: at rest, items without ids', case: 'expanding group: items without ids', steps: [] },
    { name: 'ebg: at rest, items in the slot', case: 'expanding group: items in the slot', steps: [] },
    { name: 'ebg: at rest, empty', case: 'expanding group: empty', steps: [] },
    { name: 'ebg: hovered, the label moves', case: 'expanding group: default', steps: [{ move: EBG_ITEM(2), x: 90 }] },
    { name: 'ebg: hovered, the motion done', case: 'expanding group: default', steps: [{ move: EBG_ITEM(2), x: 90 }, { finish: 'motion' }] },
    { name: 'ebg: hovered, then left', case: 'expanding group: default', steps: [{ move: EBG_ITEM(2), x: 90 }, { leave: EBG }] },
    { name: 'ebg: a move near the edge keeps the label', case: 'expanding group: default', steps: [{ move: EBG_ITEM(2), x: 90 }, { move: EBG_ITEM(3), x: 124 }] },
    { name: 'ebg: a move well inside takes the label', case: 'expanding group: default', steps: [{ move: EBG_ITEM(2), x: 90 }, { move: EBG_ITEM(3), x: 140 }] },
    { name: 'ebg: a move where the pointer was is no move', case: 'expanding group: default', steps: [{ move: EBG_ITEM(2), x: 90 }, { leave: EBG }, { move: EBG_ITEM(3), x: 90 }] },
    { name: 'ebg: a touch pointer is not a hover', case: 'expanding group: default', steps: [{ move: EBG_ITEM(2), x: 90, pointer: 'touch' }] },
    { name: 'ebg: arrows move the focus and the label', case: 'expanding group: default', steps: [{ focus: EBG_ITEM(1) }, { key: 'ArrowRight', on: 'focused' }] },
    { name: 'ebg: arrows wrap, End and Home', case: 'expanding group: default', steps: [{ focus: EBG_ITEM(1) }, { key: 'ArrowLeft', on: 'focused' }, { key: 'Home', on: 'focused' }, { key: 'End', on: 'focused' }, { key: 'ArrowRight', on: 'focused' }] },
    { name: 'ebg: a key it does not use', case: 'expanding group: default', steps: [{ focus: EBG_ITEM(2) }, { key: 'a', on: 'focused' }] },
    { name: 'ebg: the focus leaves the group', case: 'expanding group: default', steps: [{ focus: EBG_ITEM(2) }, { blur: EBG_ITEM(2) }] },
    { name: 'ebg: focused, then hovered elsewhere and left', case: 'expanding group: default', steps: [{ focus: EBG_ITEM(3) }, { move: EBG_ITEM(2), x: 90 }, { leave: EBG }] },
    { name: 'ebg: a done label', case: 'expanding group: done labels and methods', steps: [{ click: EBG_ITEM(2) }] },
    { name: 'ebg: a done label, the motion done', case: 'expanding group: done labels and methods', steps: [{ click: EBG_ITEM(2) }, { finish: 'motion' }] },
    { name: 'ebg: done, back after its time', case: 'expanding group: a short confirmation', steps: [{ click: EBG_ITEM(2) }, { wait: 700 }] },
    { name: 'ebg: done, another done before it is back', case: 'expanding group: a short confirmation', steps: [{ click: EBG_ITEM(2) }, { click: EBG_ITEM(1) }, { wait: 100 }] },
    { name: 'ebg: done while hovered, back after its time', case: 'expanding group: a short confirmation', steps: [{ move: EBG_ITEM(2), x: 90 }, { click: EBG_ITEM(2) }, { wait: 700 }] },
    { name: 'ebg: a method, $wire holds', case: 'expanding group: done labels and methods', wire: { markRead: 'hold' }, steps: [{ click: EBG_ITEM(1) }] },
    { name: 'ebg: a method, $wire answers', case: 'expanding group: done labels and methods', wire: { markRead: 'ok' }, steps: [{ click: EBG_ITEM(1) }, { frames: 6 }] },
    { name: 'ebg: a method, $wire fails', case: 'expanding group: done labels and methods', wire: { markRead: 'fail' }, steps: [{ click: EBG_ITEM(1) }, { frames: 6 }] },
    { name: 'ebg: a method and no done label, answered', case: 'expanding group: done labels and methods', wire: { drop: 'ok' }, steps: [{ click: EBG_ITEM(3) }, { frames: 6 }] },
    { name: 'ebg: a method, no $wire, still waiting', case: 'expanding group: done labels and methods', steps: [{ click: EBG_ITEM(1) }, { wait: 150 }] },
    { name: 'ebg: a method, no $wire, done', case: 'expanding group: done labels and methods', steps: [{ click: EBG_ITEM(1) }, { wait: 900 }] },
    { name: 'ebg: pressed twice while its method runs', case: 'expanding group: done labels and methods', wire: { markRead: 'hold' }, steps: [{ click: EBG_ITEM(1) }, { click: EBG_ITEM(1) }] },
    { name: 'ebg: pressed again while done', case: 'expanding group: done labels and methods', steps: [{ click: EBG_ITEM(2) }, { click: EBG_ITEM(2) }] },
    { name: 'ebg: a disabled item does nothing', case: 'expanding group: chosen to start, a disabled item', steps: [{ click: EBG_ITEM(1) }] },
    { name: 'ebg: a tap opens the label first', case: 'expanding group: done labels and methods', steps: [{ press: EBG_ITEM(2), pointer: 'touch' }, { click: EBG_ITEM(2) }] },
    { name: 'ebg: a second tap runs it', case: 'expanding group: done labels and methods', steps: [{ press: EBG_ITEM(2), pointer: 'touch' }, { click: EBG_ITEM(2) }, { press: EBG_ITEM(2), pointer: 'touch' }, { click: EBG_ITEM(2) }] },
    { name: 'ebg: a tap on the open one runs it', case: 'expanding group: done labels and methods', steps: [{ press: EBG_ITEM(1), pointer: 'touch' }, { click: EBG_ITEM(1) }, { wait: 150 }] },
    { name: 'ebg: a tap outside shuts what a tap opened', case: 'expanding group: done labels and methods', steps: [{ press: EBG_ITEM(2), pointer: 'touch' }, { click: EBG_ITEM(2) }, { press: 'body', pointer: 'touch' }] },
    { name: 'ebg: a press outside with nothing tapped', case: 'expanding group: done labels and methods', steps: [{ move: EBG_ITEM(2), x: 90 }, { press: 'body' }] },
    { name: 'ebg: a slot item with a method', case: 'expanding group: items in the slot', wire: { drop: 'ok' }, steps: [{ click: EBG_ITEM(3) }, { frames: 6 }] },
    { name: 'ebg: reduced motion, hovered', case: 'expanding group: default', reduced: true, steps: [{ move: EBG_ITEM(2), x: 90 }] },
    // <neura::button-group>. Where the pointer is: the model's widths, from the group's left
    // edge; the highlight (the first child) is drawn as wide as its style says, before the
    // segments. Default case: bold [0, 96), italic [96, 224), link [224, 304); once the
    // highlight is on bold (96 wide), bold [96, 192), italic [192, 320).
    { name: 'group: at rest', case: 'button group: default', steps: [] },
    { name: 'group: at rest, a menu', case: 'button group: a menu', steps: [] },
    { name: 'group: at rest, a counter', case: 'button group: a counter', steps: [] },
    { name: 'group: at rest, a counter with a suffix', case: 'button group: a counter with a suffix', steps: [] },
    { name: 'group: at rest, values that morph', case: 'button group: values that morph', steps: [] },
    { name: 'group: at rest, text that is not a number', case: 'button group: text that is not a number', steps: [] },
    { name: 'group: hovered', case: 'button group: default', steps: [{ move: GROUP, x: 10 }] },
    { name: 'group: hovered, the motion done', case: 'button group: default', steps: [{ move: GROUP, x: 10 }, { finish: 'motion' }] },
    { name: 'group: hovered, then the next', case: 'button group: default', steps: [{ move: GROUP, x: 10 }, { finish: 'motion' }, { move: GROUP, x: 200 }] },
    { name: 'group: hovered, the same one again', case: 'button group: default', steps: [{ move: GROUP, x: 10 }, { move: GROUP, x: 100 }] },
    { name: 'group: hovered then left', case: 'button group: default', steps: [{ move: GROUP, x: 10 }, { finish: 'motion' }, { leave: GROUP }] },
    { name: 'group: hovered off every segment', case: 'button group: default', steps: [{ move: GROUP, x: 10 }, { finish: 'motion' }, { move: GROUP, x: 900 }] },
    { name: 'group: a touch moves nothing', case: 'button group: default', steps: [{ move: GROUP, x: 10, pointer: 'touch' }] },
    { name: 'group: pressed', case: 'button group: default', steps: [{ press: GROUP, x: 10 }] },
    { name: 'group: pressed and let go', case: 'button group: default', steps: [{ press: GROUP, x: 10 }, { pointerup: GROUP }] },
    { name: 'group: hovered and pressed in one go', case: 'button group: default', steps: [{ together: [{ move: GROUP, x: 10 }, { press: GROUP, x: 10 }] }] },
    { name: 'group: pressed, moved off and let go in one go', case: 'button group: default', steps: [{ move: GROUP, x: 10 }, { finish: 'motion' }, { together: [{ press: GROUP, x: 100 }, { move: GROUP, x: 900 }, { pointerup: GROUP }] }] },
    // pressed goes from null and back to null in one task: $watch still calls back (null is an
    // object to it), and the highlight glides where it is.
    { name: 'group: pressed with another button', case: 'button group: default', steps: [{ move: GROUP, x: 10 }, { finish: 'motion' }, { press: GROUP, x: 100, button: 2 }] },
    { name: 'group: hovered, then pressed and let go in one go', case: 'button group: default', steps: [{ move: GROUP, x: 10 }, { finish: 'motion' }, { together: [{ press: GROUP, x: 100 }, { pointerup: GROUP }] }] },
    { name: 'group: hovered on an item disabled by aria', case: 'button group: icon only, links and disabled items', steps: [{ move: GROUP, x: 40 }] },
    { name: 'group: pressed on an item disabled by aria', case: 'button group: icon only, links and disabled items', steps: [{ press: GROUP, x: 40 }] },
    { name: 'group: focused', case: 'button group: default', steps: [{ focus: '[data-key=bold]' }] },
    { name: 'group: arrows move the focus', case: 'button group: default', steps: [{ focus: '[data-key=bold]' }, { key: 'ArrowRight', on: 'focused' }] },
    { name: 'group: arrows wrap, End and Home', case: 'button group: default', steps: [{ focus: '[data-key=bold]' }, { key: 'ArrowLeft', on: 'focused' }, { key: 'Home', on: 'focused' }, { key: 'End', on: 'focused' }, { key: 'ArrowRight', on: 'focused' }] },
    { name: 'group: arrows land on an item disabled by aria', case: 'button group: icon only, links and disabled items', steps: [{ focus: '[data-key=archive]' }, { key: 'ArrowRight', on: 'focused' }] },
    { name: 'group: vertical, arrows up and down', case: 'button group: vertical, a menu with its default label', steps: [{ focus: '[data-key=edit]' }, { key: 'ArrowDown', on: 'focused' }, { key: 'ArrowRight', on: 'focused' }, { key: 'ArrowUp', on: 'focused' }] },
    { name: 'group: a key it does not use', case: 'button group: default', steps: [{ focus: '[data-key=bold]' }, { key: 'a', on: 'focused' }] },
    { name: 'group: the focus leaves', case: 'button group: default', steps: [{ focus: '[data-key=bold]' }, { finish: 'motion' }, { blur: '[data-key=bold]' }] },
    { name: 'group: focused, then hovered and left', case: 'button group: default', steps: [{ focus: '[data-key=bold]' }, { finish: 'motion' }, { move: GROUP, x: 200 }, { leave: GROUP }] },
    { name: 'group: a disabled group', case: 'button group: disabled, class and attributes', steps: [{ move: GROUP, x: 10 }, { click: '[data-key=bold]' }, { click: GROUP_TRIGGER }] },
    // Its link is marked disabled and still followed (an <a> has no disabled), not confirmed: kept.
    { name: 'group: a disabled group, its link', case: 'button group: a disabled group with a link', steps: [{ move: GROUP, x: 10 }, { click: '[data-key=docs]', prevent: true }] },
    { name: 'group: the menu opened by a click', case: 'button group: a menu', steps: [{ click: GROUP_TRIGGER, detail: 1 }, { wait: 50 }] },
    { name: 'group: the menu opened by the keyboard', case: 'button group: a menu', steps: [{ focus: GROUP_TRIGGER }, { click: GROUP_TRIGGER }, { wait: 50 }] },
    { name: 'group: the menu opened by ArrowDown', case: 'button group: a menu', steps: [{ focus: GROUP_TRIGGER }, { key: 'ArrowDown', on: 'focused' }, { wait: 50 }] },
    { name: 'group: ArrowDown on the trigger with the menu open', case: 'button group: a menu', steps: [{ focus: GROUP_TRIGGER }, { click: GROUP_TRIGGER, detail: 1 }, { wait: 50 }, { key: 'ArrowDown', on: 'focused' }, { wait: 50 }] },
    { name: 'group: the menu, its keys', case: 'button group: a menu', steps: [{ focus: GROUP_TRIGGER }, { click: GROUP_TRIGGER }, { wait: 50 }, { key: 'ArrowDown', on: 'focused' }, { key: 'ArrowDown', on: 'focused' }, { key: 'End', on: 'focused' }, { key: 'ArrowDown', on: 'focused' }, { key: 'ArrowUp', on: 'focused' }] },
    { name: 'group: Escape in the menu', case: 'button group: a menu', steps: [{ focus: GROUP_TRIGGER }, { click: GROUP_TRIGGER }, { wait: 50 }, { key: 'Escape', on: 'focused' }, { wait: 50 }] },
    { name: 'group: Escape on the group', case: 'button group: a menu', steps: [{ focus: GROUP_TRIGGER }, { click: GROUP_TRIGGER, detail: 1 }, { wait: 50 }, { key: 'Escape', on: 'focused' }, { wait: 50 }] },
    { name: 'group: the trigger pressed again', case: 'button group: a menu', steps: [{ click: GROUP_TRIGGER, detail: 1 }, { wait: 50 }, { click: GROUP_TRIGGER, detail: 1 }, { wait: 50 }] },
    { name: 'group: a click outside shuts the menu', case: 'button group: a menu', steps: [{ click: GROUP_TRIGGER, detail: 1 }, { wait: 50 }, { outside: true }, { wait: 50 }] },
    { name: 'group: a segment pressed with the menu open', case: 'button group: a menu', steps: [{ click: GROUP_TRIGGER, detail: 1 }, { wait: 50 }, { click: '[data-key=edit]' }, { wait: 50 }] },
    { name: 'group: a menu item chosen', case: 'button group: a menu', wire: { rename: 'ok' }, steps: [{ click: GROUP_TRIGGER, detail: 1 }, { wait: 50 }, { click: `${GROUP_MENU} > :nth-child(1)` }, { wait: 50 }] },
    { name: 'group: a menu item chosen, no $wire', case: 'button group: a menu', steps: [{ click: GROUP_TRIGGER, detail: 1 }, { wait: 50 }, { click: `${GROUP_MENU} > :nth-child(2)` }, { wait: 50 }] },
    { name: 'group: a disabled menu item', case: 'button group: a menu', steps: [{ click: GROUP_TRIGGER, detail: 1 }, { wait: 50 }, { click: `${GROUP_MENU} > :nth-child(3)` }, { wait: 50 }] },
    { name: 'group: a vertical group opens its menu', case: 'button group: vertical, a menu with its default label', steps: [{ click: GROUP_TRIGGER, detail: 1 }, { wait: 50 }] },
    { name: 'group: an action of the menu slot chosen', case: 'button group: a menu slot', wire: { ping: 'ok' }, steps: [{ click: GROUP_TRIGGER, detail: 1 }, { wait: 50 }, { click: `${GROUP_MENU} > :nth-child(3)` }, { wait: 50 }] },
    { name: 'group: a link of the menu slot followed', case: 'button group: a menu slot', steps: [{ click: GROUP_TRIGGER, detail: 1 }, { wait: 50 }, { click: `${GROUP_MENU} > :nth-child(1)`, prevent: true }, { wait: 50 }] },
    { name: 'group: the dropdown item and the slot action', case: 'button group: a menu with items and a slot', wire: { rename: 'ok' }, steps: [{ focus: GROUP_TRIGGER }, { click: GROUP_TRIGGER }, { wait: 50 }, { key: 'End', on: 'focused' }, { key: 'ArrowDown', on: 'focused' }, { click: `${GROUP_MENU} > :nth-child(1)` }, { wait: 50 }] },
    { name: 'group: a segment with a method', case: 'button group: segments in the slot', wire: { bold: 'ok' }, steps: [{ click: '[data-key=bold]' }, { frames: 4 }] },
    { name: 'group: an item disabled by aria pressed', case: 'button group: segments in the slot', wire: { bold: 'ok' }, steps: [{ click: '[data-key=off]' }] },
    { name: 'group: a link segment confirmed', case: 'button group: segments in the slot', steps: [{ click: '[data-key=docs]', prevent: true }] },
    { name: 'group: a confirmation', case: 'button group: confirm and reserve', wire: { save: 'ok' }, steps: [{ click: '[data-key=save]' }, { frames: 4 }] },
    { name: 'group: a confirmation, no $wire', case: 'button group: confirm and reserve', steps: [{ click: '[data-key=save]' }] },
    { name: 'group: a confirmation, back after its time', case: 'button group: confirm and reserve', steps: [{ click: '[data-key=save]' }, { wait: 600 }] },
    { name: 'group: a confirmation of 0, the default time', case: 'button group: confirm and reserve', steps: [{ click: '[data-key=send]' }, { wait: 600 }] },
    { name: 'group: another confirmed before the first is back', case: 'button group: confirm and reserve', steps: [{ click: '[data-key=save]' }, { click: '[data-key=send]' }, { wait: 600 }] },
    { name: 'group: the same confirmed again, its time anew', case: 'button group: confirm and reserve', steps: [{ click: '[data-key=send]' }, { wait: 1000 }, { click: '[data-key=send]' }, { wait: 1000 }] },
    { name: 'group: an icon alone confirmed', case: 'button group: confirm and reserve', steps: [{ click: '[data-key=plain]' }] },
    { name: 'group: a counter stepped up', case: 'button group: a counter', wire: { setQty: 'ok' }, steps: [{ click: '[data-key=more]' }, { wait: 700 }] },
    { name: 'group: a counter stepped down, reduced motion', case: 'button group: a counter', reduced: true, wire: { setQty: 'ok' }, steps: [{ click: '[data-key=less]' }] },
    { name: 'group: a counter at its bound', case: 'button group: a counter', reduced: true, wire: { setQty: 'ok' }, steps: [{ click: '[data-key=less]' }, { click: '[data-key=less]' }, { click: '[data-key=less]' }, { click: '[data-key=less]' }] },
    { name: 'group: a counter past nine, reduced motion', case: 'button group: a counter', reduced: true, steps: [...Array(7)].map(() => ({ click: '[data-key=more]' })) },
    { name: 'group: a counter grows a digit', case: 'button group: a counter with a suffix', steps: [{ click: '[data-key=wide]' }, { wait: 700 }] },
    { name: 'group: a counter grows a digit, the motion done', case: 'button group: a counter with a suffix', steps: [{ click: '[data-key=wide]' }, { wait: 700 }, { finish: 'motion' }] },
    { name: 'group: a counter at its top', case: 'button group: a counter with a suffix', reduced: true, steps: [{ click: '[data-key=wide]' }, { click: '[data-key=wide]' }, { click: '[data-key=wide]' }] },
    { name: 'group: a counter loses a digit', case: 'button group: a counter with a suffix', steps: [{ click: '[data-key=wide]' }, { wait: 700 }, { finish: 'motion' }, { click: '[data-key=narrow]' }, { wait: 700 }] },
    { name: 'group: a counter loses a digit, the motion done', case: 'button group: a counter with a suffix', steps: [{ click: '[data-key=wide]' }, { wait: 700 }, { finish: 'motion' }, { click: '[data-key=narrow]' }, { wait: 700 }, { finish: 'motion' }] },
    { name: 'group: a counter of zeros, its first counter', case: 'button group: a counter of zeros', reduced: true, steps: [{ click: '[data-key=up]' }] },
    { name: 'group: values that morph, stepped', case: 'button group: values that morph', wire: { setLevel: 'ok' }, steps: [{ click: '[data-key=down]' }] },
    { name: 'group: values that morph, the motion done', case: 'button group: values that morph', steps: [{ click: '[data-key=down]' }, { finish: 'motion' }] },
    { name: 'group: values that morph, reduced motion', case: 'button group: values that morph', reduced: true, steps: [{ click: '[data-key=up]' }] },
    { name: 'group: values that morph, all the way round', case: 'button group: values that morph', reduced: true, steps: [...Array(5)].map(() => ({ click: '[data-key=up]' })) },
    { name: 'group: values that morph, twice before the end', case: 'button group: values that morph', steps: [{ click: '[data-key=up]' }, { click: '[data-key=up]' }] },
    { name: 'group: an item of `items` does not step', case: 'button group: items with what only the slot takes', steps: [{ click: '[data-key=less]' }] },
    { name: 'group: compact once the room runs out', case: 'button group: default', steps: [{ define: GROUP, props: { clientWidth: 60 } }, { parentStyle: 'width: 100px; padding-left: 0px; padding-right: 0px' }, { frames: 3 }] },
    { name: 'group: compact, then room again', case: 'button group: default', steps: [{ define: GROUP, props: { clientWidth: 60 } }, { parentStyle: 'width: 100px; padding-left: 0px; padding-right: 0px' }, { frames: 3 }, { parentStyle: 'width: 1000px; padding-left: 0px; padding-right: 0px' }, { frames: 3 }] },
    { name: 'group: compact, a little more room', case: 'button group: default', steps: [{ define: GROUP, props: { clientWidth: 60 } }, { parentStyle: 'width: 100px; padding-left: 0px; padding-right: 0px' }, { frames: 3 }, { parentStyle: 'width: 200px; padding-left: 0px; padding-right: 0px' }, { frames: 3 }] },
    // The group's content is 304 wide in the stub's model: compact past one pixel over its box.
    { name: 'group: compact, two pixels short', case: 'button group: default', steps: [{ define: GROUP, props: { clientWidth: 302 } }, { parentStyle: 'width: 1000px; padding-left: 0px; padding-right: 0px' }, { frames: 3 }] },
    { name: 'group: not compact, one pixel short', case: 'button group: default', steps: [{ define: GROUP, props: { clientWidth: 303 } }, { parentStyle: 'width: 1000px; padding-left: 0px; padding-right: 0px' }, { frames: 3 }] },
    // Blocked with 1000 of room: 900 is less than it had, though more than the group needs.
    { name: 'group: compact, less room than it was blocked at', case: 'button group: default', steps: [{ define: GROUP, props: { clientWidth: 60 } }, { parentStyle: 'width: 1000px; padding-left: 0px; padding-right: 0px' }, { frames: 3 }, { parentStyle: 'width: 900px; padding-left: 0px; padding-right: 0px' }, { frames: 3 }] },
    { name: 'group: labels kept, never compact', case: 'button group: labels kept', steps: [{ define: GROUP, props: { clientWidth: 20 } }, { parentStyle: 'width: 50px; padding-left: 0px; padding-right: 0px' }, { frames: 3 }] },
    { name: 'group: vertical, never compact', case: 'button group: vertical, a menu with its default label', steps: [{ define: GROUP, props: { clientWidth: 20 } }, { parentStyle: 'width: 50px; padding-left: 0px; padding-right: 0px' }, { frames: 3 }] },
    { name: 'group: reduced motion, hovered and moved', case: 'button group: default', reduced: true, steps: [{ move: GROUP, x: 10 }, { move: GROUP, x: 200 }, { leave: GROUP }] },
];

/**
 * Heights where nothing is laid out, for the thinking state's reasoning: a line is 20px, the
 * stream's lines apart by its style's gap; the viewport scrolls the stream and is as tall as
 * its style says. Anything else as happy-dom has it.
 */
export function stubLines(window) {
    const proto = window.HTMLElement.prototype;
    const inherited = (name) => {
        for (let p = proto; p; p = Object.getPrototypeOf(p)) {
            const descriptor = Object.getOwnPropertyDescriptor(p, name);
            if (descriptor) return descriptor;
        }
        return null;
    };
    const scroll = inherited('scrollHeight');
    const client = inherited('clientHeight');
    const lines = (stream) => {
        const n = [...stream.children].filter((child) => child.tagName === 'P').length;
        return n ? n * 20 + (parseFloat(stream.style.gap) || 0) * (n - 1) : 0;
    };
    Object.defineProperty(proto, 'scrollHeight', {
        configurable: true,
        get() {
            if (this.classList.contains('nk-tr-stream')) return lines(this);
            if (this.classList.contains('nk-tr-viewport')) {
                const stream = this.querySelector('.nk-tr-stream');
                return stream ? lines(stream) : 0;
            }
            return scroll?.get?.call(this) ?? 0;
        },
    });
    Object.defineProperty(proto, 'clientHeight', {
        configurable: true,
        get() {
            if (this.classList.contains('nk-tr-viewport')) return parseFloat(this.style.height) || 0;
            return client?.get?.call(this) ?? 0;
        },
    });
}

const TR_HEAD = '.nk-tr-header';
const TR_VIEW = '.nk-tr-viewport';
const WS_CHEVRON = '.nk-ws-chevron';
const WS_SITE = (n) => `.nk-ws-site:nth-of-type(${n})`;
const TODO_HEAD = '.nk-todo-head';
const STEPS = ['Reading the question', 'Looking at the views', 'Writing the answer'];
/**
 * The AI widgets' states (<neura::thinking-state>, <neura::web-search>, <neura::todo-list>):
 * each case at rest, pressed, scrolled, played over time (the waits fall half way between
 * two of a case's timers) and given new data (`sync`: what the app passes the script's
 * sync(next), as the components' changed props).
 */
export const AI = [
    { name: 'thinking: plain, at rest', case: 'thinking state: default', steps: [] },
    { name: 'thinking: given whole, at rest', case: 'thinking state: reasoning, given whole', steps: [] },
    { name: 'thinking: given whole, opened', case: 'thinking state: reasoning, given whole', steps: [{ click: TR_HEAD }] },
    { name: 'thinking: done, opened', case: 'thinking state: reasoning, done', steps: [{ click: TR_HEAD }] },
    { name: 'thinking: done, opened and shut', case: 'thinking state: reasoning, done', steps: [{ click: TR_HEAD }, { click: TR_HEAD }] },
    { name: 'thinking: done and open, capped, at rest', case: 'thinking state: reasoning, done and open', steps: [] },
    { name: 'thinking: capped, scrolled a little', case: 'thinking state: reasoning, done and open', steps: [{ scrollTo: TR_VIEW, top: 10 }] },
    { name: 'thinking: capped, scrolled to the end', case: 'thinking state: reasoning, done and open', steps: [{ scrollTo: TR_VIEW, top: 28 }] },
    { name: 'thinking: capped, scrolled, shut and opened', case: 'thinking state: reasoning, done and open', steps: [{ scrollTo: TR_VIEW, top: 28 }, { click: TR_HEAD }, { click: TR_HEAD }] },
    { name: 'thinking: two shown, at rest', case: 'thinking state: reasoning, two shown', steps: [] },
    { name: 'thinking: two shown, its header pressed', case: 'thinking state: reasoning, two shown', steps: [{ click: TR_HEAD }] },
    { name: 'thinking: none shown yet', case: 'thinking state: reasoning, none shown yet', steps: [] },
    { name: 'thinking: its labels, opened', case: 'thinking state: reasoning, its labels', steps: [{ click: TR_HEAD }] },
    { name: 'thinking: the label while thinking', case: 'thinking state: reasoning, the label while thinking', steps: [] },
    { name: 'thinking: gaps, more shown than there are', case: 'thinking state: reasoning with gaps, more shown than there are', steps: [] },
    { name: 'thinking: a zero for a step', case: 'thinking state: a zero for a step', steps: [] },
    { name: 'thinking: playing, at rest', case: 'thinking state: reasoning, playing', steps: [] },
    { name: 'thinking: playing, one shown', case: 'thinking state: reasoning, playing', steps: [{ wait: 250 }] },
    { name: 'thinking: playing, two shown', case: 'thinking state: reasoning, playing', steps: [{ wait: 450 }] },
    { name: 'thinking: playing, three shown and capped', case: 'thinking state: reasoning, playing', steps: [{ wait: 650 }] },
    { name: 'thinking: playing, capped, scrolled: the fade stays', case: 'thinking state: reasoning, playing', steps: [{ wait: 650 }, { scrollTo: TR_VIEW, top: 10 }] },
    { name: 'thinking: scrolled while playing, then synced done and open', case: 'thinking state: reasoning, playing', steps: [{ wait: 650 }, { scrollTo: TR_VIEW, top: 10 }, { sync: { done: true, open: true } }] },
    { name: 'thinking: played', case: 'thinking state: reasoning, playing', steps: [{ wait: 1050 }] },
    { name: 'thinking: played, opened', case: 'thinking state: reasoning, playing', steps: [{ wait: 1050 }, { click: TR_HEAD }] },
    { name: 'thinking: fewer delays, one shown', case: 'thinking state: reasoning, playing with fewer delays', steps: [{ wait: 250 }] },
    { name: 'thinking: fewer delays, played', case: 'thinking state: reasoning, playing with fewer delays', steps: [{ wait: 650 }] },
    { name: 'thinking: playing, motion reduced', case: 'thinking state: reasoning, playing', reduced: true, steps: [] },
    { name: 'thinking: synced, one more shown', case: 'thinking state: reasoning, two shown', steps: [{ sync: { revealed: 3 } }] },
    { name: 'thinking: synced done, its time', case: 'thinking state: reasoning, two shown', steps: [{ sync: { done: true, duration: 7 } }] },
    { name: 'thinking: synced open while thinking, then done', case: 'thinking state: reasoning, two shown', steps: [{ sync: { open: true } }, { sync: { done: true } }] },
    { name: 'thinking: synced back to thinking', case: 'thinking state: reasoning, done', steps: [{ sync: { revealed: 1 } }] },
    { name: 'thinking: synced, new steps', case: 'thinking state: reasoning, two shown', steps: [{ sync: { steps: [...STEPS, 'Checking it twice'], revealed: 4 } }] },
    { name: 'thinking: synced, open and shut', case: 'thinking state: reasoning, done', steps: [{ sync: { open: true } }, { sync: { open: false } }] },
    { name: 'thinking: synced while playing, the timers go on', case: 'thinking state: reasoning, playing', steps: [{ wait: 250 }, { sync: { revealed: 0 } }, { wait: 150 }] },
    // A re-render's payload: a new list with the props that place it.
    { name: 'thinking: synced, new steps, still done', case: 'thinking state: reasoning, done and open', steps: [{ sync: { steps: [...STEPS, 'Checking it twice'], done: true } }] },
    { name: 'thinking: synced, new steps, as many shown as asked', case: 'thinking state: reasoning with gaps, more shown than there are', steps: [{ sync: { steps: ['One', 'Two', 'Three'], revealed: 5 } }] },
    { name: 'thinking: given whole, synced new steps', case: 'thinking state: reasoning, given whole', steps: [{ sync: { steps: [...STEPS, 'Checking it twice'] } }] },
    { name: 'search: each state, at rest', case: 'web search: a query, sources in each state', steps: [] },
    { name: 'search: shut', case: 'web search: a query, sources in each state', steps: [{ click: WS_CHEVRON }] },
    { name: 'search: shut and opened', case: 'web search: a query, sources in each state', steps: [{ click: WS_CHEVRON }, { click: WS_CHEVRON }] },
    { name: 'search: a done source pressed', case: 'web search: a query, sources in each state', steps: [{ click: WS_SITE(1) }] },
    { name: 'search: a loading source pressed', case: 'web search: a query, sources in each state', steps: [{ click: WS_SITE(2) }] },
    { name: 'search: a pending source pressed', case: 'web search: a query, sources in each state', steps: [{ click: WS_SITE(3) }] },
    // The link in the row: pressed (as Enter presses it), the page opened once; a loading source has none to press.
    { name: 'search: a done source, its link pressed', case: 'web search: a query, sources in each state', steps: [{ click: `${WS_SITE(1)} .nk-ws-link` }] },
    { name: 'search: a loading source, its link pressed', case: 'web search: a query, sources in each state', steps: [{ click: `${WS_SITE(2)} .nk-ws-link` }] },
    { name: 'search: odd sources, a link pressed', case: 'web search: labels, odd sources, class', steps: [{ click: `${WS_SITE(2)} .nk-ws-link` }] },
    { name: 'search: every source done', case: 'web search: every source done', steps: [] },
    { name: 'search: done, closed', case: 'web search: done, closed', steps: [] },
    { name: 'search: done, closed, opened', case: 'web search: done, closed', steps: [{ click: WS_CHEVRON }] },
    { name: 'search: nothing', case: 'web search: default', steps: [] },
    { name: 'search: nothing, its text', case: 'web search: nothing found, its text', steps: [{ click: WS_CHEVRON }] },
    { name: 'search: odd sources, a full address pressed', case: 'web search: labels, odd sources, class', steps: [{ click: WS_SITE(2) }] },
    { name: 'search: sources at one address', case: 'web search: two sources at one address', steps: [] },
    { name: 'search: playing, at rest', case: 'web search: playing', steps: [] },
    { name: 'search: playing, one loading', case: 'web search: playing', steps: [{ wait: 200 }] },
    { name: 'search: playing, both loading', case: 'web search: playing', steps: [{ wait: 450 }] },
    { name: 'search: playing, one done', case: 'web search: playing', steps: [{ wait: 700 }] },
    { name: 'search: played', case: 'web search: playing', steps: [{ wait: 950 }] },
    { name: 'search: played, a source pressed', case: 'web search: playing', steps: [{ wait: 950 }, { click: WS_SITE(2) }] },
    { name: 'search: playing, motion reduced', case: 'web search: playing', reduced: true, steps: [] },
    { name: 'search: in a loop, played twice', case: 'web search: playing in a loop', steps: [{ wait: 4300 }] },
    { name: 'search: its own pace, one loading', case: 'web search: playing, its own pace', steps: [{ wait: 660 }] },
    { name: 'search: its own pace, played', case: 'web search: playing, its own pace', steps: [{ wait: 3500 }] },
    { name: 'search: synced, a source done', case: 'web search: a query, sources in each state', steps: [{ sync: { sources: [{ title: 'Neura', url: 'neura.dev', state: 'done' }, { title: 'Docs', url: 'https://docs.neura.dev', state: 'done' }, { title: 'Blog', state: 'loading' }] } }] },
    { name: 'search: synced, every source done', case: 'web search: a query, sources in each state', steps: [{ sync: { sources: [{ title: 'Neura', url: 'neura.dev', state: 'done' }, { title: 'Blog', state: 'done' }, { url: 'untitled.dev', state: 'done' }] } }] },
    { name: 'search: synced done', case: 'web search: a query, sources in each state', steps: [{ sync: { done: true } }] },
    { name: 'search: synced shut', case: 'web search: a query, sources in each state', steps: [{ sync: { open: false } }] },
    { name: 'search: synced, not done, every source done', case: 'web search: every source done', steps: [{ sync: { done: false } }] },
    { name: 'search: synced while playing', case: 'web search: playing', steps: [{ wait: 200 }, { sync: { sources: [{ title: 'New', url: 'new.dev', state: 'loading' }] } }, { wait: 650 }] },
    { name: 'search: synced, a new source, still done', case: 'web search: done, closed', steps: [{ sync: { sources: [{ title: 'One', url: 'one.dev' }, { title: 'Two', url: 'two.dev' }, { title: 'Three', url: 'three.dev' }], done: true } }] },
    { name: 'search: synced, a late source, not done', case: 'web search: every source done', steps: [{ sync: { sources: [{ title: 'Alpine', url: 'alpinejs.dev', state: 'done' }, { title: 'Docs', url: 'alpinejs.dev/start', state: 'done' }, { title: 'Late', url: 'late.dev', state: 'pending' }], done: false } }] },
    { name: 'todo: labels only, at rest', case: 'todo list: labels only', steps: [] },
    { name: 'todo: labels only, shut', case: 'todo list: labels only', steps: [{ click: TODO_HEAD }] },
    { name: 'todo: labels only, shut and opened', case: 'todo list: labels only', steps: [{ click: TODO_HEAD }, { click: TODO_HEAD }] },
    { name: 'todo: one current', case: 'todo list: labels, one current', steps: [] },
    { name: 'todo: statuses', case: 'todo list: statuses', steps: [] },
    { name: 'todo: every status done', case: 'todo list: every status done', steps: [] },
    { name: 'todo: labels, done', case: 'todo list: labels, done', steps: [] },
    { name: 'todo: title, collapsed, odd items, opened', case: 'todo list: title, collapsed, odd items, class', steps: [{ click: TODO_HEAD }] },
    { name: 'todo: current past the end', case: 'todo list: current past the end', steps: [] },
    { name: 'todo: current at the start', case: 'todo list: current at the start', steps: [] },
    { name: 'todo: statuses and a current', case: 'todo list: statuses and a current', steps: [] },
    { name: 'todo: nothing', case: 'todo list: default', steps: [] },
    { name: 'todo: labels, the first current', case: 'todo list: labels, the first current', steps: [] },
    { name: 'todo: labels, every one past', case: 'todo list: labels, every one past', steps: [] },
    { name: 'todo: playing, a while on', case: 'todo list: labels, playing', steps: [{ wait: 150 }] },
    { name: 'todo: playing, long after', case: 'todo list: labels, playing', steps: [{ wait: 1050 }] },
    { name: 'todo: playing, motion reduced', case: 'todo list: labels, playing', reduced: true, steps: [] },
    { name: 'todo: synced current', case: 'todo list: labels only', steps: [{ sync: { current: 2 } }] },
    { name: 'todo: synced current past the end', case: 'todo list: labels only', steps: [{ sync: { current: 3 } }] },
    { name: 'todo: synced items', case: 'todo list: labels only', steps: [{ sync: { items: [{ label: 'Parse', status: 'done' }, { label: 'Draft', status: 'active' }, 'Ship'] } }] },
    { name: 'todo: synced items, all done', case: 'todo list: labels only', steps: [{ sync: { items: [{ label: 'Parse', status: 'done' }, { label: 'Draft', status: 'done' }] } }] },
    { name: 'todo: synced done', case: 'todo list: labels only', steps: [{ sync: { done: true } }] },
    { name: 'todo: synced collapsed', case: 'todo list: labels only', steps: [{ sync: { collapsed: true } }] },
    { name: 'todo: synced back from done', case: 'todo list: labels, done', steps: [{ sync: { current: 1 } }] },
    { name: 'todo: synced items, still done', case: 'todo list: labels, done', steps: [{ sync: { items: ['Parse', 'Draft', 'Wire'], done: true } }] },
    { name: 'todo: synced items, the same current', case: 'todo list: labels, one current', steps: [{ sync: { items: ['Parse the request', 'Draft the view', 'Wire it up', 'Ship it'], current: 1 } }] },
    { name: 'todo: synced items, then the current', case: 'todo list: labels, one current', steps: [{ sync: { items: ['Parse the request', 'Draft the view', 'Wire it up', 'Ship it'] } }, { sync: { current: 1 } }] },
];

/**
 * The JSON viewer's rows where nothing is laid out, the same for Alpine and the components:
 * 28px a row (`.nk-json-row`), the first 6px down the tree (its padding), each the next, and
 * the tree as tall as its max-height (`clientHeight`), as Chromium lays them out.
 */
export function stubRows(window) {
    const proto = window.HTMLElement.prototype;
    const inherited = (name) => {
        for (let p = proto; p; p = Object.getPrototypeOf(p)) {
            const descriptor = Object.getOwnPropertyDescriptor(p, name);
            if (descriptor) return descriptor;
        }
        return null;
    };
    const own = Object.fromEntries(['offsetTop', 'offsetHeight', 'clientHeight'].map((name) => [name, inherited(name)]));
    const row = (el) => el.classList?.contains('nk-json-row');
    const index = (el) => [...el.parentElement.children].filter(row).indexOf(el);
    Object.defineProperty(proto, 'offsetTop', { configurable: true, get() { return row(this) ? 6 + index(this) * 28 : (own.offsetTop?.get?.call(this) ?? 0); } });
    Object.defineProperty(proto, 'offsetHeight', { configurable: true, get() { return row(this) ? 28 : (own.offsetHeight?.get?.call(this) ?? 0); } });
    Object.defineProperty(proto, 'clientHeight', {
        configurable: true,
        get() {
            if (this.classList?.contains('nk-json-tree')) return parseFloat(this.style.maxHeight) || 0;
            return own.clientHeight?.get?.call(this) ?? 0;
        },
    });
}

/** Row `n` of a JSON viewer, from 1: the highlight is the tree's first div. */
const JSON_ROW = (n) => `.nk-json-tree > div:nth-of-type(${n + 1})`;
const JSON_TREE = '.nk-json-tree';
const JSON_SEARCH = '.nk-json-search';
const JSON_MORE = '.nk-json-more';
const JSON_PATH_COPY = '.nk-json-path button';
const USER = 'json viewer: an object';
const LIST = 'json viewer: a list in pages of three';
const TWO = 'json viewer: two levels open';

export const DATA = [
    ...[
        'json viewer: default',
        USER,
        TWO,
        'json viewer: all shut',
        'json viewer: every level open',
        LIST,
        'json viewer: text that is not JSON',
        'json viewer: JSON text',
        'json viewer: a number',
        'json viewer: a list at the top',
        'json viewer: a long string',
        'json viewer: no search, no copy, no path',
        'json viewer: its label, height, root name, class',
        'json viewer: odd settings',
        'json viewer: text settings',
    ].map((name) => ({ name: `json: ${name.replace('json viewer: ', '')}, at rest`, case: name, steps: [] })),
    // Rows and chevrons pressed.
    { name: 'json: a row pressed', case: USER, steps: [{ click: JSON_ROW(3) }] },
    { name: 'json: a branch shut by its chevron', case: USER, steps: [{ click: `${JSON_ROW(1)} .nk-json-chevron` }] },
    { name: 'json: a branch opened by its chevron', case: USER, steps: [{ click: `${JSON_ROW(6)} .nk-json-chevron` }] },
    { name: 'json: a branch opened and shut', case: USER, steps: [{ click: `${JSON_ROW(6)} .nk-json-chevron` }, { click: `${JSON_ROW(6)} .nk-json-chevron` }] },
    { name: 'json: a shut tree opened', case: 'json viewer: all shut', steps: [{ click: `${JSON_ROW(1)} .nk-json-chevron` }] },
    { name: 'json: more shown', case: LIST, steps: [{ click: `${JSON_ROW(6)} ${JSON_MORE}` }] },
    { name: 'json: more shown twice', case: LIST, steps: [{ click: `${JSON_ROW(6)} ${JSON_MORE}` }, { click: `${JSON_ROW(9)} ${JSON_MORE}` }] },
    { name: 'json: the more row pressed', case: LIST, steps: [{ click: JSON_ROW(6) }] },
    { name: 'json: the more row of a second list', case: LIST, steps: [{ click: `${JSON_ROW(6)} ${JSON_MORE}` }, { click: `${JSON_ROW(9)} ${JSON_MORE}` }, { click: `${JSON_ROW(12)} .nk-json-chevron` }] },
    // The keys, in the tree.
    { name: 'json: down', case: USER, steps: [{ key: 'ArrowDown', on: JSON_TREE }] },
    { name: 'json: down three, up one', case: USER, steps: [{ key: 'ArrowDown', on: JSON_TREE }, { key: 'ArrowDown', on: JSON_TREE }, { key: 'ArrowDown', on: JSON_TREE }, { key: 'ArrowUp', on: JSON_TREE }] },
    { name: 'json: up at the top', case: USER, steps: [{ key: 'ArrowUp', on: JSON_TREE }] },
    { name: 'json: end, home', case: USER, steps: [{ key: 'End', on: JSON_TREE }, { key: 'Home', on: JSON_TREE }] },
    { name: 'json: end, in a short tree', case: 'json viewer: its label, height, root name, class', steps: [{ key: 'ArrowRight', on: JSON_TREE }, { key: 'ArrowDown', on: JSON_TREE }, { key: 'ArrowDown', on: JSON_TREE }, { key: 'ArrowDown', on: JSON_TREE }, { key: 'ArrowDown', on: JSON_TREE }, { key: 'ArrowRight', on: JSON_TREE }, { key: 'End', on: JSON_TREE }] },
    { name: 'json: right on a shut branch opens it', case: USER, steps: [{ click: JSON_ROW(6) }, { key: 'ArrowRight', on: JSON_TREE }] },
    { name: 'json: right on an open branch goes in', case: USER, steps: [{ key: 'ArrowRight', on: JSON_TREE }] },
    { name: 'json: left on an open branch shuts it', case: USER, steps: [{ key: 'ArrowLeft', on: JSON_TREE }] },
    { name: 'json: left on a leaf goes to its parent', case: TWO, steps: [{ click: JSON_ROW(4) }, { key: 'ArrowLeft', on: JSON_TREE }] },
    { name: 'json: left on an item goes to its list', case: LIST, steps: [{ click: JSON_ROW(3) }, { key: 'ArrowLeft', on: JSON_TREE }] },
    { name: 'json: enter toggles, space toggles back', case: USER, steps: [{ key: 'Enter', on: JSON_TREE }, { key: ' ', on: JSON_TREE }] },
    { name: 'json: enter on the more row', case: LIST, steps: [{ key: 'End', on: JSON_TREE }, { click: JSON_ROW(5) }, { key: 'ArrowDown', on: JSON_TREE }, { key: 'Enter', on: JSON_TREE }] },
    { name: 'json: left and right on the more row', case: LIST, steps: [{ click: JSON_ROW(5) }, { key: 'ArrowDown', on: JSON_TREE }, { key: 'ArrowRight', on: JSON_TREE }, { key: 'ArrowLeft', on: JSON_TREE }] },
    { name: 'json: an other key', case: USER, steps: [{ key: 'x', on: JSON_TREE }] },
    { name: 'json: slash goes to the search', case: USER, steps: [{ key: '/', on: JSON_TREE }] },
    // The search.
    { name: 'json: a search', case: USER, steps: [{ type: 'lon', on: JSON_SEARCH }] },
    { name: 'json: a search on a key', case: USER, steps: [{ type: 'address', on: JSON_SEARCH }] },
    { name: 'json: a search with no match', case: USER, steps: [{ type: 'zzz', on: JSON_SEARCH }] },
    { name: 'json: a search in a shut tree', case: 'json viewer: all shut', steps: [{ type: 'engines', on: JSON_SEARCH }] },
    { name: 'json: a search, enter for the next', case: TWO, steps: [{ type: 'a', on: JSON_SEARCH }, { key: 'Enter', on: JSON_SEARCH }, { key: 'Enter', on: JSON_SEARCH }] },
    { name: 'json: a search, shift enter wraps back', case: TWO, steps: [{ type: 'a', on: JSON_SEARCH }, { key: 'Enter', on: JSON_SEARCH, shift: true }] },
    { name: 'json: a search, escape clears it', case: USER, steps: [{ type: 'lon', on: JSON_SEARCH }, { key: 'Escape', on: JSON_SEARCH }] },
    { name: 'json: a search, down to the tree', case: USER, steps: [{ type: 'lon', on: JSON_SEARCH }, { key: 'ArrowDown', on: JSON_SEARCH }] },
    { name: 'json: a search, left on a forced branch', case: USER, steps: [{ type: 'lon', on: JSON_SEARCH }, { click: JSON_ROW(2) }, { key: 'ArrowLeft', on: JSON_TREE }] },
    { name: 'json: a search, a hit pressed', case: TWO, steps: [{ type: 'a', on: JSON_SEARCH }, { click: JSON_ROW(4) }] },
    { name: 'json: a search in pages', case: LIST, steps: [{ type: '1', on: JSON_SEARCH }] },
    { name: 'json: a search, then cleared by hand', case: USER, steps: [{ type: 'lon', on: JSON_SEARCH }, { type: '', on: JSON_SEARCH }] },
    { name: 'json: a search past what a long string shows', case: 'json viewer: a long string', steps: [{ type: 'needle', on: JSON_SEARCH }] },
    // Rows: root, empty, a.b, a, b.
    { name: 'json: a key with a dot, pressed', case: 'json viewer: a key with a dot', steps: [{ click: JSON_ROW(3) }] },
    { name: 'json: a key with a dot, then left to the root', case: 'json viewer: a key with a dot', steps: [{ click: JSON_ROW(3) }, { key: 'ArrowLeft', on: JSON_TREE }] },
    { name: 'json: the row whose path it repeats, then left to its parent', case: 'json viewer: a key with a dot', steps: [{ click: JSON_ROW(5) }, { key: 'ArrowLeft', on: JSON_TREE }] },
    { name: 'json: a search for the key with a dot', case: 'json viewer: a key with a dot', steps: [{ type: 'a.b', on: JSON_SEARCH }] },
    { name: 'json: Enter on "Show more" is the button\'s', case: LIST, steps: [{ key: 'Enter', on: '.nk-json-more' }] },
    { name: 'json: a search for a brace', case: USER, steps: [{ type: '{', on: JSON_SEARCH }] },
    // Copying.
    { name: 'json: a value copied', case: USER, steps: [{ click: `${JSON_ROW(2)} .nk-json-actions button:nth-of-type(1)` }] },
    { name: 'json: a path copied', case: USER, steps: [{ click: `${JSON_ROW(2)} .nk-json-actions button:nth-of-type(2)` }] },
    { name: 'json: a branch copied', case: USER, steps: [{ click: `${JSON_ROW(6)} .nk-json-actions button:nth-of-type(1)` }] },
    { name: 'json: the selected path copied from the bar', case: USER, steps: [{ click: JSON_ROW(3) }, { click: JSON_PATH_COPY }] },
    { name: 'json: a copy that fails', case: USER, clipboard: 'fail', steps: [{ click: `${JSON_ROW(2)} .nk-json-actions button:nth-of-type(1)` }] },
    { name: 'json: a value copied, then its time out', case: USER, steps: [{ click: `${JSON_ROW(2)} .nk-json-actions button:nth-of-type(1)` }, { wait: 1300 }] },
    { name: 'json: control c copies the value', case: USER, steps: [{ click: JSON_ROW(2) }, { key: 'c', ctrl: true, on: JSON_TREE }] },
    { name: 'json: control shift c copies the path', case: USER, steps: [{ click: JSON_ROW(2) }, { key: 'C', ctrl: true, shift: true, on: JSON_TREE }] },
    ...RINGS_STATES(),
    ...TREE_STATES(),
];

/** The tree: rows opened, selected, dragged and dropped. */
function TREE_STATES() {
    const ROW = (n) => `div[role=treeitem]:nth-of-type(${n})`;
    const CHEVRON = (n) => `${ROW(n)} > button`;
    const FILES = 'tree: files and folders';
    const OPEN = 'tree: all open';
    const PICK = 'tree: selectable';
    const MANY = 'tree: many selected';
    const rest = ['files and folders', 'all open', 'selectable', 'many selected', 'small, ghost', 'large, bordered', 'odd size and variant', 'no icons', 'folders only', 'empty', 'its class', 'its id'];
    // All open, the rows are: src, app.ts, logo.png, lib, util.ts, Documents, guide.md, shot.png, empty, Read me.
    const over = (from, to, y) => [{ drag: 'dragstart', on: ROW(from) }, { drag: 'dragover', on: ROW(to), y }, { wait: 300 }];
    return [
        ...rest.map((name) => ({ name: `tree: ${name}, at rest`, case: `tree: ${name}`, steps: [] })),
        { name: 'tree: a folder opened', case: FILES, steps: [{ click: CHEVRON(1) }] },
        { name: 'tree: a folder opened, then the one in it', case: FILES, steps: [{ click: CHEVRON(1) }, { click: CHEVRON(4) }] },
        { name: 'tree: a folder shut', case: OPEN, steps: [{ click: CHEVRON(1) }] },
        { name: 'tree: a folder shut and opened again', case: OPEN, steps: [{ click: CHEVRON(1) }, { click: CHEVRON(1) }] },
        { name: 'tree: a row clicked, not selectable', case: OPEN, steps: [{ click: ROW(2), detail: 1 }] },
        { name: 'tree: a row selected', case: PICK, steps: [{ click: ROW(3), detail: 1 }] },
        { name: 'tree: another row selected', case: PICK, steps: [{ click: ROW(3), detail: 1 }, { click: ROW(6), detail: 1 }] },
        { name: 'tree: the selected row clicked again', case: PICK, steps: [{ click: ROW(3), detail: 1 }, { click: ROW(3), detail: 1 }] },
        { name: 'tree: a chevron does not select', case: PICK, steps: [{ click: CHEVRON(1) }] },
        { name: 'tree: control without many', case: PICK, steps: [{ click: ROW(2), detail: 1 }, { click: ROW(5), ctrl: true }] },
        { name: 'tree: control adds rows', case: MANY, steps: [{ click: ROW(2), detail: 1 }, { click: ROW(5), ctrl: true }, { click: ROW(7), ctrl: true }] },
        { name: 'tree: control takes a row out', case: MANY, steps: [{ click: ROW(2), detail: 1 }, { click: ROW(5), ctrl: true }, { click: ROW(2), ctrl: true }] },
        { name: 'tree: a plain click selects one', case: MANY, steps: [{ click: ROW(2), detail: 1 }, { click: ROW(5), ctrl: true }, { click: ROW(7), detail: 1 }] },
        { name: 'tree: small, ghost, a row selected', case: 'tree: small, ghost', steps: [{ click: ROW(6), detail: 1 }] },
        { name: 'tree: large, bordered, a row selected', case: 'tree: large, bordered', steps: [{ click: ROW(6), detail: 1 }] },
        { name: 'tree: odd size and variant, a row selected', case: 'tree: odd size and variant', steps: [{ click: ROW(6), detail: 1 }] },
        { name: 'tree: no icons, a folder shut', case: 'tree: no icons', steps: [{ click: CHEVRON(6) }] },
        { name: 'tree: folders only, a folder shut', case: 'tree: folders only', steps: [{ click: CHEVRON(1) }] },
        { name: 'tree: a row dragged', case: OPEN, steps: [{ drag: 'dragstart', on: ROW(2) }] },
        { name: 'tree: over a file, its top half', case: OPEN, steps: over(2, 3, 8) },
        { name: 'tree: over a file, its bottom half', case: OPEN, steps: over(2, 3, 24) },
        { name: 'tree: over a folder, its top quarter', case: OPEN, steps: over(10, 6, 4) },
        { name: 'tree: over a folder, its middle', case: OPEN, steps: over(10, 6, 16) },
        { name: 'tree: over a folder, its bottom quarter', case: OPEN, steps: over(10, 6, 30) },
        { name: 'tree: over itself', case: OPEN, steps: over(2, 2, 8) },
        { name: 'tree: over a row, then off it', case: OPEN, steps: [...over(2, 3, 8), { drag: 'dragleave', on: ROW(3) }, { wait: 300 }] },
        { name: 'tree: over a row, then let go', case: OPEN, steps: [...over(2, 3, 8), { drag: 'dragend', on: ROW(2) }, { wait: 300 }] },
        { name: 'tree: a file dropped after a file', case: OPEN, steps: [...over(2, 3, 24), { drag: 'drop', on: ROW(3) }, { wait: 300 }] },
        { name: 'tree: a file dropped before a file', case: OPEN, steps: [...over(3, 2, 8), { drag: 'drop', on: ROW(2) }, { wait: 300 }] },
        { name: 'tree: a file dropped into a folder', case: OPEN, steps: [...over(10, 6, 16), { drag: 'drop', on: ROW(6) }, { wait: 300 }] },
        { name: 'tree: a file dropped into an empty folder', case: FILES, steps: [...over(4, 3, 16), { drag: 'drop', on: ROW(3) }, { wait: 300 }] },
        { name: 'tree: a folder dropped after a file', case: OPEN, steps: [...over(4, 8, 24), { drag: 'drop', on: ROW(8) }, { wait: 300 }] },
        { name: 'tree: a folder dropped before a folder', case: OPEN, steps: [...over(6, 1, 4), { drag: 'drop', on: ROW(1) }, { wait: 300 }] },
        { name: 'tree: a folder over its own branch', case: OPEN, steps: over(1, 4, 16) },
        { name: 'tree: a folder dropped into its own branch', case: OPEN, steps: [...over(1, 4, 16), { drag: 'drop', on: ROW(4) }, { wait: 300 }] },
        { name: 'tree: a folder dropped after a file of its own', case: OPEN, steps: [...over(1, 5, 24), { drag: 'drop', on: ROW(5) }, { wait: 300 }] },
        { name: 'tree: folders only, a folder dropped into another', case: 'tree: folders only', steps: [...over(2, 3, 16), { drag: 'drop', on: ROW(3) }, { wait: 300 }] },
        { name: 'tree: dropped on itself', case: OPEN, steps: [...over(2, 3, 8), { drag: 'drop', on: ROW(2) }, { wait: 300 }] },
        { name: 'tree: dropped with nothing dragged', case: OPEN, steps: [{ drag: 'drop', on: ROW(3) }, { wait: 300 }] },
        { name: 'tree: a selected row moved', case: PICK, steps: [{ click: ROW(2), detail: 1 }, ...over(2, 7, 8), { drag: 'drop', on: ROW(7) }, { wait: 300 }] },
        { name: 'tree: moved twice', case: OPEN, steps: [...over(2, 3, 24), { drag: 'drop', on: ROW(3) }, ...over(3, 10, 24), { drag: 'drop', on: ROW(10) }, { wait: 300 }] },
    ];
}

/**
 * The form widgets (tests/js/parity/form-states.test.ts). The number field with motion reduced
 * (its digits at once, a refusal shown by is-warning), but where a held stepper repeats.
 */
export const FORMS = [...NUMBER_STATES(), ...TIME_STATES()];

function NUMBER_STATES() {
    const GUESTS = 'number field: guests';
    const PRICE = 'number field: a price';
    const INPUT = '.nk-num-input';
    const DEC = '.nk-num-step:first-of-type';
    const INC = '.nk-num-step:last-of-type';
    const LABEL = '.nk-num-label';
    const key = (name, more = {}) => ({ key: name, on: INPUT, ...more });
    const rest = ['default', 'guests', 'a price', 'a step written 1.50', 'two decimals', 'below zero', 'one below', 'above its max', 'disabled', 'no hint', 'danger solid, large, full', 'danger solid, no colour', 'soft, neutral', 'odd look', 'its id and class'];
    return [
        ...rest.map((name) => ({ name: `number: ${name}, at rest`, case: `number field: ${name}`, reduced: true, steps: [] })),
        { name: 'number: up', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, key('ArrowUp')] },
        { name: 'number: up to the max', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, key('ArrowUp'), key('ArrowUp'), key('ArrowUp')] },
        { name: 'number: up past the max', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, key('End'), key('ArrowUp')] },
        { name: 'number: past the max, the warning gone', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, key('End'), key('ArrowUp'), { wait: 250 }] },
        { name: 'number: past the max, the hint gone', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, key('End'), key('ArrowUp'), { wait: 1600 }] },
        { name: 'number: down to the min, and past it', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, key('ArrowDown'), key('ArrowDown')] },
        { name: 'number: shift up', case: 'number field: below zero', reduced: true, steps: [{ focus: INPUT }, key('ArrowUp', { shift: true })] },
        { name: 'number: page up, then down', case: 'number field: below zero', reduced: true, steps: [{ focus: INPUT }, key('PageUp'), key('PageUp'), key('PageDown')] },
        { name: 'number: page up to the max', case: 'number field: below zero', reduced: true, steps: [{ focus: INPUT }, key('PageUp'), key('PageUp'), key('PageUp'), key('PageUp')] },
        { name: 'number: home', case: 'number field: below zero', reduced: true, steps: [{ focus: INPUT }, key('Home')] },
        { name: 'number: end with no max', case: 'number field: a step written 1.50', reduced: true, steps: [{ focus: INPUT }, key('End')] },
        { name: 'number: end at the max', case: 'number field: below zero', reduced: true, steps: [{ focus: INPUT }, key('End'), key('End')] },
        { name: 'number: control up does nothing', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, key('ArrowUp', { ctrl: true })] },
        { name: 'number: up a quarter', case: PRICE, reduced: true, steps: [{ focus: INPUT }, key('ArrowUp')] },
        { name: 'number: up to ten', case: PRICE, reduced: true, steps: [{ focus: INPUT }, key('ArrowUp', { shift: true })] },
        { name: 'number: a step written 1.50, up', case: 'number field: a step written 1.50', reduced: true, steps: [{ focus: INPUT }, key('ArrowUp')] },
        { name: 'number: two decimals, up past the max', case: 'number field: two decimals', reduced: true, steps: [{ focus: INPUT }, key('PageUp')] },
        { name: 'number: above its max, down', case: 'number field: above its max', reduced: true, steps: [{ focus: INPUT }, key('ArrowDown')] },
        { name: 'number: no hint past the max', case: 'number field: no hint', reduced: true, steps: [{ focus: INPUT }, key('ArrowUp')] },
        { name: 'number: disabled, keys', case: 'number field: disabled', reduced: true, steps: [key('ArrowUp'), key('Home')] },
        { name: 'number: typed within', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, { type: '4', on: INPUT }] },
        { name: 'number: typed past the max', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, { type: '19', on: INPUT }] },
        { name: 'number: typed past the max, then back within', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, { type: '19', on: INPUT }, { type: '3', on: INPUT }] },
        { name: 'number: typed past the max, enter', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, { type: '19', on: INPUT }, key('Enter')] },
        { name: 'number: typed below the min, enter', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, { type: '0', on: INPUT }, key('Enter')] },
        { name: 'number: typed within, enter', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, { type: '4', on: INPUT }, key('Enter')] },
        { name: 'number: typed the same, enter', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, { type: '2', on: INPUT }, key('Enter')] },
        { name: 'number: typed a minus', case: 'number field: below zero', reduced: true, steps: [{ focus: INPUT }, { type: '-', on: INPUT }] },
        { name: 'number: typed a point at the end', case: PRICE, reduced: true, steps: [{ focus: INPUT }, { type: '12.', on: INPUT }] },
        { name: 'number: typed past the max, a point at the end', case: PRICE, reduced: true, steps: [{ focus: INPUT }, { type: '25.', on: INPUT }] },
        { name: 'number: typed spaces, enter', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, { type: '  ', on: INPUT }, key('Enter')] },
        { name: 'number: typed a word, enter', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, { type: 'abc', on: INPUT }, key('Enter')] },
        { name: 'number: typed nothing, enter', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, { type: '', on: INPUT }, key('Enter')] },
        { name: 'number: typed, escape', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, { type: '4', on: INPUT }, key('Escape')] },
        { name: 'number: typed, then blurred', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, { type: '4', on: INPUT }, { blur: INPUT }] },
        { name: 'number: typed, then up', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, { type: '4', on: INPUT }, key('ArrowUp')] },
        { name: 'number: typed with spaces, enter', case: PRICE, reduced: true, steps: [{ focus: INPUT }, { type: ' 3.333 ', on: INPUT }, key('Enter')] },
        { name: 'number: enter selects', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, key('Enter')] },
        { name: 'number: plus pressed', case: GUESTS, reduced: true, steps: [{ press: INC }, { pointerup: INC }] },
        { name: 'number: minus pressed', case: GUESTS, reduced: true, steps: [{ press: DEC }, { pointerup: DEC }] },
        { name: 'number: minus pressed at the min', case: GUESTS, reduced: true, steps: [{ press: DEC }, { pointerup: DEC }, { press: DEC }, { pointerup: DEC }] },
        { name: 'number: plus pressed with the right button', case: GUESTS, reduced: true, steps: [{ press: INC, button: 2 }, { pointerup: INC }] },
        { name: 'number: plus pressed while typing', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, { type: '4', on: INPUT }, { press: INC }, { pointerup: INC }] },
        { name: 'number: enter on plus', case: GUESTS, reduced: true, steps: [{ focus: INC }, { key: 'Enter', on: INC }] },
        { name: 'number: space on minus', case: GUESTS, reduced: true, steps: [{ focus: DEC }, { key: ' ', on: DEC }] },
        { name: 'number: up on plus', case: GUESTS, reduced: true, steps: [{ focus: INC }, { key: 'ArrowUp', on: INC }] },
        { name: 'number: disabled, plus pressed', case: 'number field: disabled', reduced: true, steps: [{ press: INC }, { pointerup: INC }] },
        { name: 'number: plus held', case: PRICE, steps: [{ press: INC }, { wait: 440 }, { pointerup: INC }, { wait: 600 }] },
        { name: 'number: plus held, motion reduced', case: PRICE, reduced: true, steps: [{ press: INC }, { wait: 700 }, { pointerup: INC }] },
        { name: 'number: plus held to the max', case: 'number field: no hint', steps: [{ press: INC }, { wait: 300 }, { pointerup: INC }, { wait: 600 }] },
        { name: 'number: up, the digits rolled', case: PRICE, steps: [{ focus: INPUT }, key('ArrowUp'), { wait: 600 }] },
        { name: 'number: scrubbed left', case: PRICE, reduced: true, steps: [{ press: LABEL, x: 100 }, { move: LABEL, x: 30 }, { pointerup: LABEL, x: 30 }] },
        { name: 'number: scrubbed right, a little', case: PRICE, reduced: true, steps: [{ press: LABEL, x: 100 }, { move: LABEL, x: 106 }, { move: LABEL, x: 129 }, { pointerup: LABEL, x: 129 }] },
        { name: 'number: scrubbed past the max', case: PRICE, reduced: true, steps: [{ press: LABEL, x: 0 }, { move: LABEL, x: 1000 }, { pointerup: LABEL, x: 1000 }] },
        { name: 'number: the label pressed, not moved', case: PRICE, reduced: true, steps: [{ press: LABEL, x: 50 }, { pointerup: LABEL, x: 50 }] },
        { name: 'number: scrubbed while typing', case: PRICE, reduced: true, steps: [{ focus: INPUT }, { type: '15', on: INPUT }, { press: LABEL, x: 100 }, { move: LABEL, x: 128 }, { pointerup: LABEL, x: 128 }] },
        { name: 'number: no scrub', case: GUESTS, reduced: true, steps: [{ press: LABEL, x: 100 }, { move: LABEL, x: 30 }, { pointerup: LABEL, x: 30 }] },
        { name: 'number: typed a third, enter', case: PRICE, reduced: true, steps: [{ focus: INPUT }, { type: '3.337', on: INPUT }, key('Enter')] },
        { name: 'number: typed nothing', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, { type: '', on: INPUT }] },
        { name: 'number: one below, down and up', case: 'number field: one below', reduced: true, steps: [{ focus: INPUT }, key('ArrowDown'), key('ArrowUp'), key('ArrowUp')] },
        { name: 'number: one below, home', case: 'number field: one below', reduced: true, steps: [{ focus: INPUT }, key('Home'), key('ArrowDown')] },
        { name: 'number: above its max, up', case: 'number field: above its max', reduced: true, steps: [{ focus: INPUT }, key('ArrowUp')] },
        { name: 'number: disabled, enter sent to plus', case: 'number field: disabled', reduced: true, steps: [{ key: 'Enter', on: INC }] },
        { name: 'number: past the max, the hint still there', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, key('End'), key('ArrowUp'), { wait: 1200 }] },
        { name: 'number: typed past the max, a while later', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, { type: '19', on: INPUT }, { wait: 1700 }] },
        { name: 'number: at the max, typed past it, enter', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, key('End'), { type: '19', on: INPUT }, key('Enter')] },
        { name: 'number: at the min, typed below it, enter', case: GUESTS, reduced: true, steps: [{ focus: INPUT }, key('Home'), { type: '-3', on: INPUT }, key('Enter')] },
    ];
}

/** The time dial: keys, rows, the two buttons, and drags (motion reduced: no coast, which reads the events' timestamps). */
function TIME_STATES() {
    const THREE = 'time dial: three cities';
    const STAGE = '.nk-dial-stage';
    const ROW = (n) => `.nk-dial-list li:nth-of-type(${n}) .nk-dial-row`;
    const OVERLAP = '.nk-dial-action.is-primary';
    const RESET = '.nk-dial-action:not(.is-primary)';
    const key = (name) => ({ key: name, on: STAGE });
    const rest = ['default', 'three cities', '24 hours, a home', 'limits', 'night hours', 'long days', 'all day', 'half hours', 'six cities, odd ones', 'a home not listed', 'its class'];
    return [
        ...rest.map((name) => ({ name: `time: ${name}, at rest`, case: `time dial: ${name}`, steps: [] })),
        { name: 'time: right', case: THREE, steps: [{ focus: STAGE }, key('ArrowRight')] },
        { name: 'time: up, up', case: THREE, steps: [{ focus: STAGE }, key('ArrowUp'), key('ArrowUp')] },
        { name: 'time: left', case: THREE, steps: [{ focus: STAGE }, key('ArrowLeft')] },
        { name: 'time: down past midnight', case: 'time dial: half hours', steps: [{ focus: STAGE }, key('ArrowDown')] },
        { name: 'time: page up, page down, page down', case: THREE, steps: [{ focus: STAGE }, key('PageUp'), key('PageDown'), key('PageDown')] },
        { name: 'time: home', case: THREE, steps: [{ focus: STAGE }, key('Home')] },
        { name: 'time: end', case: THREE, steps: [{ focus: STAGE }, key('End')] },
        { name: 'time: home, a home behind UTC', case: 'time dial: 24 hours, a home', steps: [{ focus: STAGE }, key('Home')] },
        { name: 'time: end, half hours', case: 'time dial: half hours', steps: [{ focus: STAGE }, key('End')] },
        { name: 'time: a key it ignores', case: THREE, steps: [{ focus: STAGE }, key('a')] },
        { name: 'time: up to the max', case: 'time dial: limits', steps: [{ focus: STAGE }, key('End')] },
        { name: 'time: down to the min', case: 'time dial: limits', steps: [{ focus: STAGE }, key('Home'), key('ArrowDown')] },
        { name: 'time: up at the max', case: 'time dial: limits', steps: [{ focus: STAGE }, key('PageUp'), key('PageUp'), key('PageUp'), key('PageUp'), key('PageUp')] },
        { name: 'time: a row chosen', case: THREE, steps: [{ click: ROW(3) }] },
        { name: 'time: a row chosen, then right', case: THREE, steps: [{ click: ROW(2) }, { focus: STAGE }, key('ArrowRight')] },
        { name: 'time: the home row chosen again', case: THREE, steps: [{ click: ROW(1) }] },
        { name: 'time: find overlap', case: THREE, steps: [{ click: OVERLAP }] },
        { name: 'time: find overlap within limits', case: 'time dial: limits', steps: [{ click: OVERLAP }] },
        { name: 'time: find overlap, night hours', case: 'time dial: night hours', steps: [{ click: OVERLAP }] },
        { name: 'time: find overlap, no cities', case: 'time dial: default', steps: [{ click: OVERLAP }] },
        { name: 'time: reset', case: THREE, steps: [{ click: ROW(2) }, { focus: STAGE }, key('PageUp'), { click: RESET }] },
        { name: 'time: reset at rest', case: 'time dial: half hours', steps: [{ click: RESET }] },
        { name: 'time: reset, a home not listed', case: 'time dial: a home not listed', steps: [{ click: ROW(2) }, { click: RESET }] },
        { name: 'time: odd cities, right', case: 'time dial: six cities, odd ones', steps: [{ focus: STAGE }, key('ArrowRight')] },
        { name: 'time: pressed at the top', case: THREE, reduced: true, steps: [{ press: STAGE, x: 0, y: -100 }] },
        { name: 'time: pressed at the top, let go', case: THREE, reduced: true, steps: [{ press: STAGE, x: 0, y: -100 }, { pointerup: STAGE, x: 0, y: -100 }] },
        { name: 'time: dragged to the right', case: THREE, reduced: true, steps: [{ press: STAGE, x: 0, y: -100 }, { move: STAGE, x: 100, y: -3 }] },
        { name: 'time: dragged to the right, let go', case: THREE, reduced: true, steps: [{ press: STAGE, x: 0, y: -100 }, { move: STAGE, x: 100, y: -3 }, { pointerup: STAGE, x: 100, y: -3 }] },
        { name: 'time: dragged round past midnight', case: THREE, reduced: true, steps: [{ press: STAGE, x: 0, y: -100 }, { move: STAGE, x: 100, y: 0 }, { move: STAGE, x: 0, y: 100 }, { move: STAGE, x: -100, y: 1 }, { pointerup: STAGE, x: -100, y: 1 }] },
        { name: 'time: dragged past the max', case: 'time dial: limits', reduced: true, steps: [{ press: STAGE, x: 0, y: -100 }, { move: STAGE, x: 100, y: 10 }] },
        { name: 'time: dragged past the max, let go', case: 'time dial: limits', reduced: true, steps: [{ press: STAGE, x: 0, y: -100 }, { move: STAGE, x: 100, y: 10 }, { pointerup: STAGE, x: 100, y: 10 }] },
        { name: 'time: dragged below the min, held', case: 'time dial: limits', reduced: true, steps: [{ press: STAGE, x: 0, y: -100 }, { move: STAGE, x: -100, y: 30 }] },
        { name: 'time: pressed on the right, before midnight', case: 'time dial: its class', reduced: true, steps: [{ press: STAGE, x: 100, y: 0 }, { pointerup: STAGE, x: 100, y: 0 }] },
        { name: 'time: dragged below the min', case: 'time dial: limits', reduced: true, steps: [{ press: STAGE, x: 0, y: -100 }, { move: STAGE, x: -100, y: 30 }, { pointerup: STAGE, x: -100, y: 30 }] },
        { name: 'time: dragged, a home with an offset', case: 'time dial: 24 hours, a home', reduced: true, steps: [{ press: STAGE, x: 50, y: 50 }, { move: STAGE, x: 60, y: 40 }] },
        { name: 'time: pressed at the centre', case: THREE, reduced: true, steps: [{ rect: STAGE, width: 200, height: 200 }, { press: STAGE, x: 100, y: 100 }, { move: STAGE, x: 190, y: 100 }] },
        { name: 'time: pressed by the ring', case: THREE, reduced: true, steps: [{ rect: STAGE, width: 200, height: 200 }, { press: STAGE, x: 100, y: 30 }, { move: STAGE, x: 170, y: 100 }] },
        { name: 'time: pressed with the right button', case: THREE, reduced: true, steps: [{ press: STAGE, x: 0, y: -100, button: 2 }] },
        { name: 'time: touched', case: THREE, reduced: true, steps: [{ press: STAGE, x: 100, y: 0, pointer: 'touch', button: 2 }] },
        { name: 'time: moved, not pressed', case: THREE, reduced: true, steps: [{ move: STAGE, x: 100, y: 0 }, { pointerup: STAGE, x: 100, y: 0 }] },
        { name: 'time: pressed, then blurred', case: THREE, reduced: true, steps: [{ press: STAGE, x: 0, y: -100 }, { pointerup: STAGE, x: 0, y: -100 }, { blur: STAGE }] },
    ];
}

/** The activity rings: drawn with motion reduced (the values at once), or played to their end. */
function RINGS_STATES() {
    const THREE = 'activity rings: three goals, three days';
    const LEGEND = (n) => `.nk-rings-row:nth-of-type(${n})`;
    const DAY = (n) => `.nk-rings-day:nth-of-type(${n})`;
    const WEEK = '.nk-rings-week';
    const rest = ['default', 'three goals, three days', 'a day given', 'a day not there', 'one focused', 'its label, class', 'odd metrics', 'no days'];
    return [
        ...rest.map((name) => ({ name: `rings: ${name}, at rest`, case: `activity rings: ${name}`, reduced: true, steps: [] })),
        { name: 'rings: played to the end', case: THREE, steps: [{ wait: 900 }] },
        { name: 'rings: another day, played to the end', case: THREE, steps: [{ wait: 900 }, { click: DAY(1) }, { wait: 900 }] },
        { name: 'rings: a goal pressed', case: THREE, reduced: true, steps: [{ click: LEGEND(2) }] },
        { name: 'rings: a goal pointed at', case: THREE, reduced: true, steps: [{ mouseenter: LEGEND(2) }] },
        { name: 'rings: a goal pointed at, then left', case: THREE, reduced: true, steps: [{ mouseenter: LEGEND(2) }, { mouseleave: LEGEND(2) }] },
        { name: 'rings: a goal pressed twice', case: THREE, reduced: true, steps: [{ click: LEGEND(2) }, { click: LEGEND(2) }] },
        { name: 'rings: one goal, then another', case: THREE, reduced: true, steps: [{ click: LEGEND(1) }, { click: LEGEND(3) }] },
        { name: 'rings: the focused one pressed', case: 'activity rings: one focused', reduced: true, steps: [{ click: LEGEND(2) }] },
        { name: 'rings: a ring pressed', case: THREE, reduced: true, steps: [{ click: 'g[data-ring="stand"] > circle', detail: 1 }] },
        { name: 'rings: a day pressed', case: THREE, reduced: true, steps: [{ click: DAY(1) }] },
        { name: 'rings: the day shown pressed', case: THREE, reduced: true, steps: [{ click: DAY(3) }] },
        { name: 'rings: a day with no values', case: 'activity rings: odd metrics', reduced: true, steps: [{ click: DAY(2) }] },
        { name: 'rings: right', case: 'activity rings: a day given', reduced: true, steps: [{ key: 'ArrowRight', on: WEEK }] },
        { name: 'rings: right at the end wraps', case: THREE, reduced: true, steps: [{ key: 'ArrowRight', on: WEEK }] },
        { name: 'rings: left at the start wraps', case: 'activity rings: a day given', reduced: true, steps: [{ key: 'ArrowLeft', on: WEEK }] },
        { name: 'rings: down, up', case: 'activity rings: a day given', reduced: true, steps: [{ key: 'ArrowDown', on: WEEK }, { key: 'ArrowDown', on: WEEK }, { key: 'ArrowUp', on: WEEK }] },
        { name: 'rings: home', case: THREE, reduced: true, steps: [{ key: 'Home', on: WEEK }] },
        { name: 'rings: end', case: 'activity rings: a day given', reduced: true, steps: [{ key: 'End', on: WEEK }] },
        { name: 'rings: an other key', case: THREE, reduced: true, steps: [{ key: 'a', on: WEEK }] },
        { name: 'rings: keys with no days', case: 'activity rings: no days', reduced: true, steps: [{ key: 'ArrowRight', on: WEEK }] },
    ];
}

/**
 * The rule builder's states (tests/js/parity/rule-states.test.ts). `RB_ROW(3)` is the third row
 * of WHEN, `RB_ROW(3, 1)` the first row of the group in it; `RB_EDIT` its rule's fields, `RB_ACT`
 * a row of THEN's branch 1 (if true) or 2 (if false).
 */
const RB_ROW = (...at) => at.reduce((path, n, i) => `${path}${i ? ' > .flex-1 > .rounded-2xl > .flex-col' : '.nk-rule-builder-when > .flex-col'} > div.relative:nth-of-type(${n})`, '');
const RB_EDIT = (...at) => `${RB_ROW(...at)} > .flex-1 > div > div:nth-of-type(2)`;
const RB_MENU = (n, ...at) => `${RB_EDIT(...at)} > div.relative:nth-of-type(${n})`;
const RB_GROUP = (...at) => `${RB_ROW(...at)} > .flex-1 > .rounded-2xl`;
const RB_RAIL = (...at) => `${RB_ROW(...at)} > div:first-child`;
const RB_ADD = (n) => `.nk-rule-builder-when > .flex-col > .flex-wrap > button:nth-of-type(${n})`;
const RB_THEN = (branch) => `.nk-rule-builder-then > .flex-col > div:nth-of-type(${branch}) > .flex-col`;
const RB_ACT = (branch, n) => `${RB_THEN(branch)} > div.relative:nth-of-type(${n})`;
/** The action's menu (`at` 1), or the menu of the param in the action row's div `at`. */
const RB_ACT_MENU = (branch, n, at) => `${RB_ACT(branch, n)} > .mb-5 > div:nth-of-type(${at})${at > 1 ? ' > div.relative' : ''}`;

function RULE_STATES() {
    const V = 'rule builder: rules, a group, actions';
    const D = 'rule builder: default';
    const L = 'rule builder: locked';
    const F = 'rule builder: free lists';
    const N = 'rule builder: its name and class';
    const O = 'rule builder: one choice';
    const K = 'rule builder: keys for labels';
    const A = 'rule builder: values alike';
    const opt = (menu, n) => `${menu} > div > button:nth-of-type(${n})`;
    const LIST = (...at) => `${RB_EDIT(...at)} > div.flex-wrap > input`;
    const rest = [
        D,
        V,
        L,
        'rule builder: disabled',
        'rule builder: or only',
        'rule builder: no then',
        'rule builder: one level',
        'rule builder: two levels',
        'rule builder: no depth',
        'rule builder: extra small',
        'rule builder: extra large',
        'rule builder: odd size',
        F,
        A,
        O,
        K,
        'rule builder: no fields, no actions',
        'rule builder: odd combinators',
        'rule builder: unknown combinators',
        N,
    ].map((name) => ({ name: `rules: ${name.replace('rule builder: ', '')}, at rest`, case: name, steps: [] }));

    return [
        ...rest,
        // The menus: a field's, an operator's, a value's.
        { name: 'rules: the field menu opened', case: V, steps: [{ click: `${RB_MENU(1, 1)} > button` }] },
        { name: 'rules: the field menu opened and shut', case: V, steps: [{ click: `${RB_MENU(1, 1)} > button` }, { click: `${RB_MENU(1, 1)} > button` }] },
        { name: 'rules: a field picked', case: V, steps: [{ click: `${RB_MENU(1, 1)} > button` }, { click: opt(RB_MENU(1, 1), 3) }] },
        { name: 'rules: the same field picked', case: V, steps: [{ click: `${RB_MENU(1, 1)} > button` }, { click: opt(RB_MENU(1, 1), 1) }] },
        { name: 'rules: a date field picked', case: V, steps: [{ click: `${RB_MENU(1, 2)} > button` }, { click: opt(RB_MENU(1, 2), 5) }] },
        { name: 'rules: a number field picked in the group', case: V, steps: [{ click: `${RB_MENU(1, 3, 1)} > button` }, { click: opt(RB_MENU(1, 3, 1), 4) }] },
        { name: 'rules: one menu, then another', case: V, steps: [{ click: `${RB_MENU(1, 1)} > button` }, { click: `${RB_MENU(2, 1)} > button` }] },
        // Laid out, the open menu hears the press on the second's button as outside it.
        { name: 'rules: one menu, then another, laid out', case: V, steps: [{ click: `${RB_MENU(1, 1)} > button` }, { size: `${RB_MENU(1, 1)} > div`, width: 176, height: 160 }, { click: `${RB_MENU(2, 1)} > button` }] },
        { name: 'rules: one menu, then the next row\'s, laid out', case: V, steps: [{ click: `${RB_MENU(3, 1)} > button` }, { size: `${RB_MENU(3, 1)} > div`, width: 176, height: 160 }, { click: `${RB_EDIT(2)} > div.flex-wrap > div.relative > button` }] },
        { name: 'rules: a menu, then its own button, laid out', case: V, steps: [{ click: `${RB_MENU(1, 1)} > button` }, { size: `${RB_MENU(1, 1)} > div`, width: 176, height: 160 }, { click: `${RB_MENU(1, 1)} > button` }] },
        { name: 'then: one menu, then another, laid out', case: V, steps: [{ click: `${RB_ACT_MENU(1, 1, 1)} > button` }, { size: `${RB_ACT_MENU(1, 1, 1)} > div`, width: 176, height: 120 }, { click: `${RB_ACT_MENU(1, 1, 2)} > button` }] },
        { name: 'rules: a menu, then outside', case: V, steps: [{ click: `${RB_MENU(1, 1)} > button` }, { size: `${RB_MENU(1, 1)} > div`, width: 176, height: 160 }, { outside: true }] },
        { name: 'rules: a menu, then outside, not laid out', case: V, steps: [{ click: `${RB_MENU(1, 1)} > button` }, { outside: true }] },
        { name: 'rules: a menu, then inside it', case: V, steps: [{ click: `${RB_MENU(1, 1)} > button` }, { size: `${RB_MENU(1, 1)} > div`, width: 176, height: 160 }, { click: `${RB_MENU(1, 1)} > div` }] },
        { name: 'rules: the same operator picked', case: V, steps: [{ click: `${RB_MENU(2, 1)} > button` }, { click: opt(RB_MENU(2, 1), 1) }] },
        { name: 'rules: an operator picked', case: V, steps: [{ click: `${RB_MENU(2, 1)} > button` }, { click: opt(RB_MENU(2, 1), 2) }] },
        { name: 'rules: is empty picked', case: V, steps: [{ click: `${RB_MENU(2, 1)} > button` }, { click: opt(RB_MENU(2, 1), 3) }] },
        { name: 'rules: a value picked', case: V, steps: [{ click: `${RB_MENU(3, 1)} > button` }, { click: opt(RB_MENU(3, 1), 2) }] },
        { name: 'rules: a list operator on a choice', case: V, steps: [{ click: `${RB_MENU(2, 2)} > button` }, { click: opt(RB_MENU(2, 2), 3) }] },
        { name: 'rules: a list operator on text', case: V, steps: [{ click: `${RB_MENU(2, 3, 1)} > button` }, { click: opt(RB_MENU(2, 3, 1), 1) }] },
        { name: 'rules: an operator for the empty date', case: V, steps: [{ click: `${RB_MENU(2, 4)} > button` }, { click: opt(RB_MENU(2, 4), 1) }] },
        // Several values.
        { name: 'rules: the choices opened', case: V, steps: [{ click: `${RB_EDIT(2)} > div.flex-wrap > div.relative > button` }] },
        { name: 'rules: a choice ticked', case: V, steps: [{ click: `${RB_EDIT(2)} > div.flex-wrap > div.relative > button` }, { click: `${RB_EDIT(2)} > div.flex-wrap > div.relative > div > button:nth-of-type(2)` }] },
        { name: 'rules: a choice unticked', case: V, steps: [{ click: `${RB_EDIT(2)} > div.flex-wrap > div.relative > button` }, { click: `${RB_EDIT(2)} > div.flex-wrap > div.relative > div > button:nth-of-type(1)` }] },
        { name: 'rules: a chip taken away', case: V, steps: [{ click: `${RB_EDIT(2)} > div.flex-wrap > span:nth-of-type(1) > button` }] },
        // Typed values.
        { name: 'rules: text typed', case: V, steps: [{ type: 'boom', on: `${RB_EDIT(3, 1)} > input` }] },
        { name: 'rules: a number typed', case: V, steps: [{ type: '12.5', on: `${RB_EDIT(3, 2)} > input` }] },
        { name: 'rules: text typed away', case: V, steps: [{ type: '', on: `${RB_EDIT(3, 1)} > input` }] },
        { name: 'rules: a date typed', case: V, steps: [{ click: `${RB_MENU(2, 4)} > button` }, { click: opt(RB_MENU(2, 4), 1) }, { type: '2026-01-02', on: `${RB_EDIT(4)} > input` }] },
        // Free lists.
        { name: 'rules: a free value typed', case: F, steps: [{ type: 'cid', on: LIST(1) }] },
        { name: 'rules: a free value added by Enter', case: F, steps: [{ type: 'cid', on: LIST(1) }, { key: 'Enter', on: LIST(1) }] },
        { name: 'rules: free values added by a comma', case: F, steps: [{ type: 'cid, dan,ann', on: LIST(1) }, { key: ',', on: LIST(1) }] },
        { name: 'rules: free values added by a semicolon', case: F, steps: [{ type: '3;4', on: LIST(2) }, { key: ';', on: LIST(2) }] },
        { name: 'rules: a free value added on blur', case: F, steps: [{ focus: LIST(1) }, { type: 'eve', on: LIST(1) }, { blur: LIST(1) }] },
        { name: 'rules: free values pasted', case: F, steps: [{ type: 'zz', on: LIST(1) }, { paste: 'x; y\nann, ,x', on: LIST(1) }] },
        { name: 'rules: the last chip taken by Backspace', case: F, steps: [{ key: 'Backspace', on: LIST(1) }] },
        { name: 'rules: Backspace with text', case: F, steps: [{ type: 'q', on: LIST(1) }, { key: 'Backspace', on: LIST(1) }] },
        { name: 'rules: another key', case: F, steps: [{ type: 'q', on: LIST(1) }, { key: 'a', on: LIST(1) }] },
        { name: 'rules: every chip taken by Backspace', case: F, steps: [{ key: 'Backspace', on: LIST(1) }, { key: 'Backspace', on: LIST(1) }, { key: 'Backspace', on: LIST(1) }] },
        { name: 'rules: a free list chip taken away', case: F, steps: [{ click: `${RB_EDIT(2)} > div.flex-wrap > span:nth-of-type(2) > button` }] },
        // Values alike, 1 and '1': each its chip, each its option.
        { name: 'rules: values alike, a chip taken away', case: A, steps: [{ click: `${RB_EDIT(1)} > div.flex-wrap > span:nth-of-type(2) > button` }] },
        { name: 'rules: values alike, a choice taken away', case: A, steps: [{ click: `${RB_EDIT(2)} > div.flex-wrap > span:nth-of-type(1) > button` }] },
        { name: 'rules: values alike, the choices opened', case: A, steps: [{ click: `${RB_EDIT(2)} > div.flex-wrap > div.relative > button` }] },
        { name: 'rules: values alike, a choice ticked', case: A, steps: [{ click: `${RB_EDIT(2)} > div.flex-wrap > div.relative > button` }, { click: `${RB_EDIT(2)} > div.flex-wrap > div.relative > div > button:nth-of-type(3)` }] },
        { name: 'rules: values alike, the value menu', case: A, steps: [{ click: `${RB_MENU(3, 3)} > button` }] },
        { name: 'rules: values alike, the other picked', case: A, steps: [{ click: `${RB_MENU(3, 3)} > button` }, { click: opt(RB_MENU(3, 3), 1) }] },
        { name: 'rules: values alike, a free value added', case: A, steps: [{ type: '3', on: LIST(1) }, { key: 'Enter', on: LIST(1) }] },
        { name: 'rules: a free list left for one value', case: F, steps: [{ click: `${RB_MENU(2, 1)} > button` }, { click: opt(RB_MENU(2, 1), 3) }] },
        // And, or.
        { name: 'rules: and turned to or', case: V, steps: [{ click: `${RB_RAIL(1)} > button` }] },
        { name: 'rules: and turned to or and back', case: V, steps: [{ click: `${RB_RAIL(1)} > button` }, { click: `${RB_RAIL(2)} > button` }] },
        { name: "rules: the group's or turned to and", case: V, steps: [{ click: `${RB_GROUP(3)} > .mb-3 > button:first-child` }] },
        { name: 'rules: or only, pressed', case: 'rule builder: or only', steps: [{ click: `${RB_RAIL(1)} > button` }] },
        // Rows added and taken away.
        { name: 'rules: a rule added', case: V, steps: [{ click: RB_ADD(1) }] },
        { name: 'rules: a group added', case: V, steps: [{ click: RB_ADD(2) }] },
        { name: 'rules: a condition added to the group', case: V, steps: [{ click: `${RB_GROUP(3)} > .flex-col > .ps-7 > button` }] },
        { name: 'rules: a rule taken away', case: V, steps: [{ click: `${RB_EDIT(1)} > button.ms-auto` }] },
        { name: 'rules: the group taken away', case: V, steps: [{ click: `${RB_GROUP(3)} > .mb-3 > button.ms-auto` }] },
        { name: 'rules: a rule of the group taken away', case: V, steps: [{ click: `${RB_EDIT(3, 2)} > button.ms-auto` }] },
        { name: 'rules: every rule of the group taken away', case: V, steps: [{ click: `${RB_EDIT(3, 2)} > button.ms-auto` }, { click: `${RB_EDIT(3, 1)} > button.ms-auto` }] },
        // An empty builder: Add rule is disabled in Blade (Alpine's quirk, rule-states.test.ts); Add group is not.
        { name: 'rules: a first group, a field picked', case: D, steps: [{ click: RB_ADD(2) }, { click: `${RB_MENU(1, 1, 1)} > button` }, { click: opt(RB_MENU(1, 1, 1), 2) }] },
        { name: 'rules: a first group', case: D, steps: [{ click: RB_ADD(2) }] },
        // The nodes the script makes have no `locked`: an empty builder's WHEN, a group Add group makes.
        { name: 'rules: a first rule, its field picked', case: D, steps: [{ click: RB_ADD(1) }, { click: `${RB_MENU(1, 1)} > button` }, { click: opt(RB_MENU(1, 1), 2) }] },
        { name: 'rules: a first group, a condition added', case: D, steps: [{ click: RB_ADD(2) }, { click: `${RB_GROUP(1)} > .flex-col > .ps-7 > button` }] },
        { name: 'rules: a first group, and turned to or', case: D, steps: [{ click: RB_ADD(2) }, { click: `${RB_GROUP(1)} > .flex-col > .ps-7 > button` }, { click: `${RB_RAIL(1, 1)} > button` }] },
        { name: 'rules: a first group, its combinator pressed', case: D, steps: [{ click: RB_ADD(2) }, { click: `${RB_GROUP(1)} > .mb-3 > button:first-child` }] },
        { name: 'rules: a first group taken away', case: D, steps: [{ click: RB_ADD(2) }, { click: `${RB_GROUP(1)} > .mb-3 > button.ms-auto` }] },
        { name: 'rules: a group in a group', case: 'rule builder: two levels', steps: [{ click: RB_ADD(2) }] },
        { name: 'rules: one level, a rule added', case: 'rule builder: one level', steps: [{ click: RB_ADD(1) }] },
        { name: 'rules: its name, a rule added', case: N, steps: [{ click: RB_ADD(1) }] },
        { name: 'rules: its name, a group added', case: N, steps: [{ click: RB_ADD(2) }] },
        { name: 'rules: its name, a group added and taken away', case: N, steps: [{ click: RB_ADD(2) }, { click: `${RB_GROUP(3)} > .mb-3 > button.ms-auto` }] },
        { name: 'rules: locked, an open rule changed', case: L, steps: [{ click: `${RB_MENU(1, 4)} > button` }, { click: opt(RB_MENU(1, 4), 4) }] },
        { name: 'rules: one choice, an operator that needs its one value', case: O, steps: [{ click: `${RB_MENU(2, 7)} > button` }, { click: opt(RB_MENU(2, 7), 1) }] },
        { name: 'rules: one choice, the empty option picked', case: O, steps: [{ click: `${RB_MENU(2, 3)} > button` }, { click: opt(RB_MENU(2, 3), 3) }] },
        { name: 'rules: one choice, a field picked', case: O, steps: [{ click: `${RB_MENU(1, 3)} > button` }, { click: opt(RB_MENU(1, 3), 4) }] },
        { name: 'rules: keys for labels, a field picked', case: K, steps: [{ click: `${RB_MENU(1, 3)} > button` }, { click: opt(RB_MENU(1, 3), 2) }] },
        // Dragged.
        { name: 'rules: a row picked up', case: V, steps: [{ drag: 'dragstart', on: `${RB_RAIL(1)} .cursor-grab` }] },
        { name: 'rules: a row dragged over another', case: V, steps: [{ drag: 'dragstart', on: `${RB_RAIL(1)} .cursor-grab` }, { drag: 'dragover', on: RB_ROW(3) }] },
        { name: 'rules: a row dragged over itself', case: V, steps: [{ drag: 'dragstart', on: `${RB_RAIL(2)} .cursor-grab` }, { drag: 'dragover', on: RB_ROW(2) }] },
        { name: 'rules: a row dropped', case: V, steps: [{ drag: 'dragstart', on: `${RB_RAIL(1)} .cursor-grab` }, { drag: 'dragover', on: RB_ROW(3) }, { drag: 'drop', on: RB_ROW(3) }] },
        { name: 'rules: a row dropped back on itself', case: V, steps: [{ drag: 'dragstart', on: `${RB_RAIL(2)} .cursor-grab` }, { drag: 'drop', on: RB_ROW(2) }] },
        { name: 'rules: a row dropped up', case: V, steps: [{ drag: 'dragstart', on: `${RB_RAIL(4)} .cursor-grab` }, { drag: 'dragenter', on: RB_ROW(1) }, { drag: 'drop', on: RB_ROW(1) }] },
        { name: 'rules: a row dropped into the group', case: V, steps: [{ drag: 'dragstart', on: `${RB_RAIL(1)} .cursor-grab` }, { drag: 'dragover', on: RB_ROW(3, 2) }, { drag: 'drop', on: RB_ROW(3, 2) }] },
        { name: 'rules: a row of the group dropped', case: V, steps: [{ drag: 'dragstart', on: `${RB_RAIL(3, 2)} .cursor-grab` }, { drag: 'dragover', on: RB_ROW(3, 1) }, { drag: 'drop', on: RB_ROW(3, 1) }] },
        { name: 'rules: a drag let go', case: V, steps: [{ drag: 'dragstart', on: `${RB_RAIL(1)} .cursor-grab` }, { drag: 'dragover', on: RB_ROW(2) }, { drag: 'dragend', on: `${RB_RAIL(1)} .cursor-grab` }] },
        { name: 'rules: a locked row dragged over', case: L, steps: [{ drag: 'dragstart', on: `${RB_RAIL(4)} .cursor-grab` }, { drag: 'dragover', on: RB_ROW(1) }, { drag: 'drop', on: RB_ROW(1) }] },
        { name: 'rules: a rule dropped on THEN', case: V, steps: [{ drag: 'dragstart', on: `${RB_RAIL(1)} .cursor-grab` }, { drag: 'dragover', on: RB_ACT(1, 1) }, { drag: 'drop', on: RB_ACT(1, 1) }] },
        // THEN.
        { name: 'then: an action added', case: V, steps: [{ click: `${RB_THEN(1)} > .ps-7 > button` }] },
        { name: 'then: a first action', case: D, steps: [{ click: `${RB_THEN(2)} > .ps-7 > button` }] },
        { name: 'then: the action menu opened', case: V, steps: [{ click: `${RB_ACT_MENU(1, 1, 1)} > button` }] },
        { name: 'then: an action picked', case: V, steps: [{ click: `${RB_ACT_MENU(1, 1, 1)} > button` }, { click: opt(RB_ACT_MENU(1, 1, 1), 2) }] },
        { name: 'then: the same action picked', case: V, steps: [{ click: `${RB_ACT_MENU(1, 1, 1)} > button` }, { click: opt(RB_ACT_MENU(1, 1, 1), 1) }] },
        { name: 'then: a choice opened', case: V, steps: [{ click: `${RB_ACT_MENU(1, 1, 2)} > button` }] },
        { name: 'then: a choice picked', case: V, steps: [{ click: `${RB_ACT_MENU(1, 1, 2)} > button` }, { click: opt(RB_ACT_MENU(1, 1, 2), 1) }] },
        { name: 'then: text typed', case: V, steps: [{ type: 'Hi there', on: `${RB_ACT(1, 1)} > .mb-5 input` }] },
        { name: 'then: an action taken away', case: V, steps: [{ click: `${RB_ACT(1, 1)} > .mb-5 > button.ms-auto` }] },
        { name: 'then: the last action of a branch taken away', case: V, steps: [{ click: `${RB_ACT(2, 1)} > .mb-5 > button.ms-auto` }] },
        { name: 'then: an action given a choice', case: V, steps: [{ click: `${RB_ACT_MENU(2, 1, 1)} > button` }, { click: opt(RB_ACT_MENU(2, 1, 1), 1) }] },
        { name: 'then: an action dropped', case: V, steps: [{ drag: 'dragstart', on: `${RB_ACT(1, 2)} .cursor-grab` }, { drag: 'dragover', on: RB_ACT(1, 1) }, { drag: 'drop', on: RB_ACT(1, 1) }] },
        { name: 'then: an action dropped on the other branch', case: V, steps: [{ drag: 'dragstart', on: `${RB_ACT(1, 2)} .cursor-grab` }, { drag: 'dragover', on: RB_ACT(2, 1) }, { drag: 'drop', on: RB_ACT(2, 1) }] },
        { name: 'then: an action dropped on WHEN', case: V, steps: [{ drag: 'dragstart', on: `${RB_ACT(1, 1)} .cursor-grab` }, { drag: 'dragover', on: RB_ROW(1) }, { drag: 'drop', on: RB_ROW(1) }] },
        { name: 'then: keys for labels, its menus', case: K, steps: [{ click: `${RB_ACT_MENU(1, 2, 1)} > button` }, { click: opt(RB_ACT_MENU(1, 2, 1), 1) }] },
        { name: 'then: its name, an action added', case: N, steps: [{ click: `${RB_THEN(1)} > .ps-7 > button` }] },
    ];
}

export const RULES = RULE_STATES();

/**
 * The date reel's states (tests/fixtures/reel-states.json): each drawn from a Blade case of
 * MarkupFixturesTest::dateReels(), played, frozen at rest. Most run `paused`, where a step lands
 * at once; the sprung ones wait for the spring to come to rest, which it does on its target
 * however the frames fall. A drag holds the reel where the pointer is, a rubber band past its
 * ends; a flick at an end lands on it, however fast. `reduced`: prefers-reduced-motion.
 */
function REEL_STATES() {
    const P = 'date reel: paused';
    const H = 'date reel: paused, 24 hours';
    const D = 'date reel: date, paused';
    const T = 'date reel: time, paused';
    const E = 'date reel: near the ends';
    const S = 'date reel: sprung';
    const I = 'date reel: entrance';
    const M = 'date reel: a Monday';
    const reel = (id) => `[data-reel=${id}]`;
    const key = (k, id) => ({ key: k, on: reel(id) });
    // The reel 180px high, its middle at 90: a press at `y`, moves to each of `ys`, and a release at the last.
    const drag = (id, y, ys, release = true) => [{ rect: reel(id), width: 60, height: 180 }, { press: reel(id), y }, ...ys.map((to) => ({ move: reel(id), y: to })), ...(release ? [{ pointerup: reel(id), y: ys.at(-1) ?? y }] : [])];
    // A first wait for the quick picks' staggered reels, then until the springs rest.
    const rest = [{ wait: 200 }, { still: true }];
    const states = [
        ['paused: at rest', P, []],
        ['24 hours: at rest', H, []],
        ['date: at rest', D, []],
        ['time: at rest', T, []],
        ['near the ends: at rest', E, []],
        ['sprung: at rest', S, []],
        ['entrance: at rest after it', I, [...rest]],
        ['entrance: under reduced motion', I, [{ wait: 100 }], { reduced: true }],
        ['entrance: out of view as it plays', I, [{ view: false }, { wait: 100 }]],
        ['entrance: out of view, then back', I, [{ view: false }, { wait: 50 }, { view: true }, ...rest]],

        ['paused: hour down', P, [key('ArrowDown', 'hour')]],
        ['paused: minute up', P, [key('ArrowUp', 'minute')]],
        ['paused: to the morning', P, [key('ArrowUp', 'period')]],
        ['paused: a week on', P, [key('PageDown', 'day')]],
        ['paused: a week back', P, [key('PageUp', 'day')]],
        ['paused: the first day', P, [key('Home', 'day')]],
        ['paused: the last day', P, [key('End', 'day')]],
        ['paused: hours page down', P, [key('PageDown', 'hour')]],
        ['paused: minutes page down', P, [key('PageDown', 'minute')]],
        ['paused: focus to the right', P, [{ focus: reel('day') }, { key: 'ArrowRight', on: 'focused' }, { key: 'ArrowRight', on: 'focused' }]],
        ['paused: focus at the left end', P, [{ focus: reel('day') }, { key: 'ArrowLeft', on: 'focused' }]],
        ['paused: focus at the right end', P, [{ focus: reel('period') }, { key: 'ArrowRight', on: 'focused' }]],
        ['paused: a key it does not know', P, [key('x', 'hour'), key('Enter', 'hour')]],
        ['paused: 1 then 1 typed', P, [key('1', 'hour'), key('1', 'hour')]],
        ['paused: 1, a pause, then 2', P, [key('1', 'hour'), { wait: 800 }, key('2', 'hour')]],
        ['paused: a letter on the day', P, [key('m', 'day')]],
        ['paused: 2 on the day', P, [key('2', 'day')]],
        ['paused: 4 on the minute', P, [key('4', 'minute')]],
        ['paused: the wheel down', P, [{ wheel: reel('minute'), deltaY: 100 }]],
        ['paused: the wheel sideways', P, [{ wheel: reel('minute'), deltaX: -100 }]],
        ['paused: the wheel still', P, [{ wheel: reel('minute') }]],
        ['paused: a tap below the middle', P, [...drag('hour', 126, []), ...rest]],
        ['paused: a tap above the middle', P, [...drag('hour', 18, []), ...rest]],
        ['paused: dragged a row up', P, [...drag('hour', 100, [82, 64]), { wait: 100 }]],
        ['paused: dragged half a row', P, [...drag('hour', 100, [80]), { wait: 100 }]],
        ['paused: held half a row on', P, drag('hour', 100, [80], false)],
        ['paused: held past the first', P, drag('hour', 100, [460], false)],
        ['paused: let go past the first', P, [...drag('hour', 100, [460]), { wait: 100 }]],
        ['paused: held past the first, then back', P, drag('hour', 100, [460, 420], false)],
        ['paused: a right button', P, [{ press: reel('hour'), button: 2, y: 100 }, { move: reel('hour'), y: 30 }]],
        ['paused: a quick pick', P, [{ click: '.nk-reel-chip:nth-of-type(2)' }, { wait: 50 }]],
        ['paused: the first quick pick', P, [{ click: '.nk-reel-chip:nth-of-type(1)' }, { wait: 50 }]],
        ['paused: confirm pressed', P, [{ click: '.nk-reel-confirm' }]],
        ['paused: confirm pressed twice', P, [{ click: '.nk-reel-confirm' }, { click: '.nk-reel-confirm' }]],
        ['paused: confirm done', P, [{ click: '.nk-reel-confirm' }, { wait: 800 }]],
        ['paused: confirm back', P, [{ click: '.nk-reel-confirm' }, { wait: 1800 }]],
        ['paused: changed, then confirm', P, [key('ArrowDown', 'minute'), { click: '.nk-reel-confirm' }]],

        ['24 hours: the first hour', H, [key('Home', 'hour')]],
        ['24 hours: the last minute', H, [key('End', 'minute')]],
        ['24 hours: hours page up', H, [key('PageUp', 'hour')]],
        ['24 hours: 2 then 3 typed', H, [key('2', 'hour'), key('3', 'hour')]],
        ['24 hours: the second quick pick', H, [{ click: '.nk-reel-chip:nth-of-type(2)' }, { wait: 50 }]],

        ['date: a year on', D, [key('ArrowDown', 'year'), ...rest]],
        ['date: a month back', D, [key('ArrowUp', 'month'), { wait: 100 }]],
        ['date: 31 typed in February', D, [key('3', 'date'), key('1', 'date'), ...rest]],
        ['date: before the first day', D, [key('Home', 'year'), key('Home', 'month'), key('Home', 'date'), ...rest]],
        ['date: after the last day', D, [key('End', 'year'), key('End', 'month'), ...rest]],
        ['date: years page down', D, [key('PageDown', 'year'), ...rest]],
        ['date: months page down', D, [key('PageDown', 'month'), { wait: 100 }]],

        ['a Monday: at rest', M, []],
        ['a Monday: its Monday quick pick', M, [{ click: '.nk-reel-chip:nth-of-type(3)' }, { wait: 50 }]],

        ['time: a minute past the last', T, [key('ArrowDown', 'minute')]],
        ['time: to the morning', T, [key('ArrowUp', 'period')]],
        ['time: the first hour', T, [key('Home', 'hour')]],

        ['near the ends: the first day', E, [key('Home', 'day')]],
        ['near the ends: a day past the last', E, [key('ArrowDown', 'day'), key('ArrowDown', 'day')]],
        ['near the ends: held past the last', E, drag('day', 100, [-80], false)],
        ['near the ends: let go past the last', E, [...drag('day', 100, [-80]), { wait: 100 }]],

        ['sprung: hour down', S, [key('ArrowDown', 'hour'), ...rest]],
        ['sprung: flicked to the last hour', S, [...drag('hour', 100, [64, 28]), ...rest]],
        // A flick timed: two rows in 32ms, thrown 10 rows on; the same two rows over 400ms, let go where it is.
        ['sprung: flicked down the days', S, [{ rect: reel('day'), width: 60, height: 180 }, { press: reel('day'), y: 100, t: 1000 }, { move: reel('day'), y: 64, t: 1016 }, { move: reel('day'), y: 28, t: 1032 }, { pointerup: reel('day'), y: 28, t: 1040 }, ...rest]],
        ['sprung: flicked faster than a frame', S, [{ rect: reel('day'), width: 60, height: 180 }, { press: reel('day'), y: 100, t: 1000 }, { move: reel('day'), y: 64, t: 1008 }, { move: reel('day'), y: 28, t: 1016 }, { pointerup: reel('day'), y: 28, t: 1020 }, ...rest]],
        ['sprung: dragged slowly, let go', S, [{ rect: reel('day'), width: 60, height: 180 }, { press: reel('day'), y: 100, t: 1000 }, { move: reel('day'), y: 64, t: 1200 }, { move: reel('day'), y: 28, t: 1400 }, { pointerup: reel('day'), y: 28, t: 1410 }, ...rest]],
        ['sprung: the wheel twice', S, [{ wheel: reel('minute'), deltaY: 100 }, { wheel: reel('minute'), deltaY: 100 }, ...rest]],
        ['sprung: a quick pick', S, [{ click: '.nk-reel-chip:nth-of-type(2)' }, ...rest]],
        ['sprung: a tap below the middle', S, [...drag('hour', 126, []), ...rest]],
        ['sprung: typed 1 then 0', S, [key('1', 'hour'), key('0', 'hour'), ...rest]],
        ['reduced: hour down', S, [key('ArrowDown', 'hour'), { wait: 100 }], { reduced: true }],
        ['reduced: dragged and let go', S, [...drag('hour', 100, [64, 28]), { wait: 100 }], { reduced: true }],
        ['reduced: a quick pick', S, [{ click: '.nk-reel-chip:nth-of-type(1)' }, { wait: 50 }], { reduced: true }],
    ];

    return states.map(([name, kase, steps, extra = {}]) => ({ name, case: kase, steps, ...extra }));
}

export const REELS = REEL_STATES();

/**
 * A page laid out for the mention input, where happy-dom lays out nothing: the field's lines
 * 21px high with 8px above and below, a line per row of its text, 300px wide; the shell at
 * (20, 100), 320px wide; a letter 7px wide in the probe, which finds the caret; each suggestion
 * 36px high, 4px down the list. The view's script and the components size the field, place
 * the panel and slide the glide from these, so the states hold real numbers.
 */
export function stubMentionLayout(window) {
    const LINE = 21;
    const PAD = 8;
    const LETTER = 7;
    const SHELL = { left: 20, top: 100, width: 320 };
    const computed = window.getComputedStyle.bind(window);
    const laidOut = function getComputedStyle(el, pseudo) {
        const style = computed(el, pseudo);
        if (!el?.classList?.contains('nk-mention-input')) return style;
        const own = { lineHeight: `${LINE}px`, paddingTop: `${PAD}px`, paddingBottom: `${PAD}px`, padding: `${PAD}px 12px` };
        return new Proxy(style, {
            get(target, key) {
                if (key in own) return own[key];
                const value = Reflect.get(target, key);
                return typeof value === 'function' ? value.bind(target) : value;
            },
        });
    };
    // The page's and the global's (a registered happy-dom copies the window's globals).
    window.getComputedStyle = laidOut;
    globalThis.getComputedStyle = laidOut;
    const proto = window.HTMLElement.prototype;
    const inherited = (name) => {
        for (let p = proto; p; p = Object.getPrototypeOf(p)) {
            const descriptor = Object.getOwnPropertyDescriptor(p, name);
            if (descriptor) return descriptor;
        }
        return null;
    };
    const own = (name, read) => {
        const before = inherited(name);
        Object.defineProperty(proto, name, {
            configurable: true,
            get() {
                const value = read(this);
                return value === undefined ? (before?.get?.call(this) ?? 0) : value;
            },
        });
    };
    const field = (el) => el.classList.contains('nk-mention-input');
    const option = (el) => el.classList.contains('nk-mention-option');
    own('scrollHeight', (el) => (field(el) ? el.value.split('\n').length * LINE + 2 * PAD : undefined));
    own('offsetHeight', (el) => (field(el) ? parseFloat(el.style.height) || 0 : option(el) ? 36 : undefined));
    own('offsetTop', (el) => (option(el) ? Number(el.dataset.index) * 36 + 4 : undefined));
    own('clientWidth', (el) => (field(el) ? 300 : undefined));
    const rect = proto.getBoundingClientRect;
    proto.getBoundingClientRect = function getBoundingClientRect() {
        const box = (left, top, width, height) => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON() {} });
        if (this.classList.contains('nk-mention-shell')) {
            const input = this.querySelector('.nk-mention-input');
            return box(SHELL.left, SHELL.top, SHELL.width, parseFloat(input?.style.height) || LINE + 2 * PAD);
        }
        const probe = this.parentElement;
        if (this.tagName === 'SPAN' && probe?.classList.contains('nk-mention-probe')) {
            const lines = (probe.textContent ?? '').replace(/\u200b/g, '').split('\n');
            const row = lines.length - 1;
            return box(SHELL.left + 12 + lines[row].length * LETTER, SHELL.top + PAD + row * LINE, 1, LINE);
        }
        return rect.call(this);
    };
}

/**
 * The mention input's states, drawn from its Blade cases (MarkupFixturesTest::mentionInputs())
 * and played on a page laid out by stubMentionLayout(), with document.execCommand as a browser
 * runs it (stubEditing; `refused`: refused, for the script's own way round). `caret` puts the
 * caret (and `to`, a selection) in the field; `insert` types at it.
 */
function MENTION_STATES() {
    const T = '.nk-mention-input';
    const PEOPLE = 'mention input: people and channels';
    const VALUE = 'mention input: a value with mentions';
    const QUICK = 'mention input: submit on enter';
    const ABOVE = 'mention input: placed above';
    const type = (text) => [{ focus: T }, { insert: text, on: T }];
    const key = (name, extra = {}) => ({ key: name, on: T, ...extra });
    const at = (from, to) => ({ caret: T, at: from, ...(to === undefined ? {} : { to }) });
    const option = (index) => `.nk-mention-option[data-index="${index}"]`;
    const rest = { wait: 120 };
    const states = [
        ['at rest', PEOPLE, []],
        ['a value with mentions, at rest', VALUE, []],
        ['an @ lists the people', PEOPLE, [...type('@'), rest]],
        ['a query narrows them', PEOPLE, [...type('Hey @b'), rest]],
        ['a query by role', PEOPLE, [...type('@design'), rest]],
        ['a query with no match', PEOPLE, [...type('@zz'), rest]],
        ['a query with a space', PEOPLE, [...type('@bo x'), rest]],
        ['an @ in a word is no trigger', PEOPLE, [...type('mail@b'), rest]],
        ['a # lists the channels', PEOPLE, [...type('See #'), rest]],
        ['a person with a picture', PEOPLE, [...type('@ch'), rest]],
        ['the arrows move the active one', PEOPLE, [...type('@'), key('ArrowDown'), key('ArrowDown'), key('ArrowUp'), rest]],
        ['ArrowUp from the first goes round', PEOPLE, [...type('@'), key('ArrowUp'), rest]],
        ['ArrowDown from the last goes round', QUICK, [...type('@'), key('ArrowDown'), key('ArrowDown'), rest]],
        ['a new query starts at the first, a later word next', PEOPLE, [...type('@'), key('ArrowDown'), key('ArrowDown'), { insert: 'a', on: T }, rest]],
        ['the pointer moves the active one', PEOPLE, [...type('@'), { hover: option(2) }, { move: option(2) }, rest]],
        ['an option that comes under a still pointer is left as it is', PEOPLE, [...type('@'), key('ArrowDown'), { hover: option(2) }, rest]],
        ['Enter chooses', PEOPLE, [...type('Hi @al'), key('Enter'), rest]],
        ['Tab chooses a channel', PEOPLE, [...type('See #de'), key('Tab'), rest]],
        ['a press chooses', PEOPLE, [...type('@'), { hover: option(1) }, { move: option(1) }, { press: option(1) }, rest]],
        ['two chosen', PEOPLE, [...type('@b'), key('Enter'), { insert: 'and #g', on: T }, key('Enter'), rest]],
        ['Escape, then the caret back to the same query', PEOPLE, [...type('@b'), key('Escape'), at(1), at(2), rest]],
        ['Escape, then typing opens it again', PEOPLE, [...type('@b'), key('Escape'), { insert: 'o', on: T }, rest]],
        ['the caret out of the query shuts it', PEOPLE, [...type('Hey @b'), at(1), rest]],
        ['the caret back in a query', PEOPLE, [...type('Hey @b'), at(1), at(6), rest]],
        ['a click with the caret out of the query shuts it', PEOPLE, [...type('Hey @b'), { caret: T, at: 1, silent: true }, { click: T }, rest]],
        ['Escape, the caret out and back opens it again', PEOPLE, [...type('Hey @b'), key('Escape'), at(1), at(6), rest]],
        ['a press on the panel keeps it', PEOPLE, [...type('@'), { press: '.nk-mention-panel-label' }, rest]],
        ['a press outside shuts it', PEOPLE, [...type('@b'), { press: 'body' }, rest]],
        ['the focus gone elsewhere shuts it', PEOPLE, [...type('See #'), { blurTo: 'body', from: T }, rest]],
        ['the focus gone nowhere keeps it', PEOPLE, [...type('@'), { blur: T }, rest]],
        ['Backspace takes a whole token', VALUE, [{ focus: T }, at(16), key('Backspace'), rest]],
        ['Delete takes a whole token', VALUE, [{ focus: T }, at(22), key('Delete'), rest]],
        ['a selection over a token takes all of it', VALUE, [{ focus: T }, at(1, 6), key('Backspace'), rest]],
        ['a selection from inside a token takes all of it', VALUE, [{ focus: T }, at(8, 18), key('Backspace'), rest]],
        ['Backspace after a token is a letter', VALUE, [{ focus: T }, at(17), key('Backspace'), rest]],
        ['ArrowLeft steps over a token', VALUE, [{ focus: T }, at(16), key('ArrowLeft'), rest]],
        ['ArrowRight steps over a token', VALUE, [{ focus: T }, at(3), key('ArrowRight'), rest]],
        ['typing in a token drops it', VALUE, [{ focus: T }, at(8), { insert: 'x', on: T }, rest]],
        ['typing before a token moves it', VALUE, [{ focus: T }, at(0), { insert: 'Oh ', on: T }, rest]],
        ['a new line', VALUE, [{ focus: T }, at(29), { insert: '\nThanks\n', on: T }, rest]],
        ['two suggestions at most', QUICK, [...type('@'), rest]],
        ['Enter sends', QUICK, [...type('@b'), key('Enter'), { insert: 'thanks', on: T }, key('Enter'), rest]],
        ['Shift and Enter does not send', QUICK, [...type('ok'), key('Enter', { shift: true }), rest]],
        ['only spaces are not sent', QUICK, [...type('   '), key('Enter'), rest]],
        ['grown to its rows', QUICK, [...type('a\nb\nc\nd'), rest]],
        ['placed above', ABOVE, [...type('@'), rest]],
        ['far along the line', ABOVE, [...type('A long enough line of text to push it right #'), rest]],
        ['the browser refuses the edit', PEOPLE, [...type('Hey @al'), key('Enter'), rest], { refused: true }],
        ['the browser refuses the delete', VALUE, [{ focus: T }, at(16), key('Backspace'), rest], { refused: true }],
        ['reduced motion', QUICK, [...type('@'), key('ArrowDown'), { insert: '\n\n', on: T }, rest], { reduced: true }],
    ];
    // A person's keys and presses come one at a time: what the view's script leaves for its
    // $nextTick (placing the panel) runs between them, as it does in a browser.
    const paced = (steps) => steps.flatMap((step) => (step.insert !== undefined || step.key || step.caret || step.hover || step.move || step.press ? [step, { wait: 20 }] : [step]));

    return states.map(([name, kase, steps, extra = {}]) => ({ name, case: kase, steps: paced(steps), ...extra }));
}

export const MENTIONS = MENTION_STATES();

/**
 * View transitions as a browser runs them (happy-dom has none): startViewTransition() runs its
 * update in the next frame, then `ready` resolves, when the theme's script animates the page.
 * `log` holds, for each, the style the page had for it as it started (#nk-theme-switch-style).
 * enable(false) takes it away: the page changes at once, as in a browser without it.
 */
export function stubViewTransition(window) {
    const log = [];
    const start = (update) => {
        log.push({ style: window.document.getElementById('nk-theme-switch-style')?.textContent.replace(/\s+/g, ' ').trim() ?? null });
        let ready;
        const readyPromise = new Promise((resolve) => (ready = resolve));
        const done = new Promise((resolve) => {
            window.requestAnimationFrame(() => {
                update();
                resolve();
                ready();
            });
        });
        return { ready: readyPromise, updateCallbackDone: done, finished: done, skipTransition() {} };
    };
    const controls = {
        log,
        enable(on) {
            log.length = 0;
            if (on) window.document.startViewTransition = start;
            else delete window.document.startViewTransition;
        },
    };
    window.NEURA_KIT_VT = controls;

    return controls;
}

/** The page's theme as a state records it: <html>'s class and scheme, and what storage holds. */
export function themePage(window) {
    const html = window.document.documentElement;
    return { dark: html.classList.contains('dark'), scheme: html.style.colorScheme, stored: window.localStorage.getItem('theme') };
}

/** The page as it starts a state: storage holding `stored`, <html> blank. */
export function themeReset(window, stored) {
    window.localStorage.clear();
    if (stored) window.localStorage.setItem('theme', stored);
    const html = window.document.documentElement;
    html.classList.remove('dark');
    html.style.colorScheme = '';
}

/** The rope and knob as the cord draws them in a frame: its film. */
export function cordFrame(root) {
    const path = root.querySelector('.nk-pullcord-svg > path');
    const knob = root.querySelector('.nk-pullcord-svg > g');
    return `${path?.getAttribute('d')} | ${knob?.getAttribute('transform')}`;
}

/**
 * The theme switcher's states (tests/fixtures/theme-states.json, from
 * tests/js/parity/theme-states.test.ts): a page with a theme stored (`stored`), the system
 * dark or light (`system`), motion reduced or not, view transitions or none (`vt`), the cord's
 * frames by hand (`manual`, each recorded); then the gestures played on it.
 */
const TRIGGER = '[aria-haspopup]';
const ITEM = (n) => `[role=menu] > [data-slot=dropdown-item]:nth-child(${n})`;
const STACKED = (n) => `.nk-btn-group > button:nth-child(${n})`;
const INLINE = (n) => `.size-10 > button:nth-child(${n})`;
const KNOB = '.nk-pullcord-knob';
const DROPPED = { animationend: '.nk-pullcord-inner', name: 'nk-pullcord-drop' };
const DEFAULT = 'theme switcher: default';
const CORD = 'theme switcher: pullcord';
const SET = 'theme switcher: pullcord, settings';
export const THEMES = [
    { name: 'dropdown: at rest, nothing stored', case: DEFAULT, steps: [] },
    { name: 'dropdown: at rest, dark stored', case: DEFAULT, stored: 'dark', steps: [] },
    { name: 'dropdown: at rest, system stored, the system dark', case: DEFAULT, stored: 'system', system: 'dark', steps: [] },
    { name: 'dropdown: at rest, something else stored', case: DEFAULT, stored: 'sepia', steps: [] },
    { name: 'dropdown: opened', case: DEFAULT, steps: [{ click: TRIGGER }] },
    { name: 'dropdown: dark chosen', case: DEFAULT, steps: [{ click: TRIGGER }, { click: ITEM(2) }] },
    // Opened again once shut: a press while it fades out is outside it, and shuts it again (click.away).
    { name: 'dropdown: dark chosen, opened again', case: DEFAULT, steps: [{ click: TRIGGER }, { click: ITEM(2) }, { wait: 100 }, { click: TRIGGER }] },
    { name: 'dropdown: system chosen, the system dark', case: DEFAULT, system: 'dark', steps: [{ click: TRIGGER }, { click: ITEM(3) }] },
    { name: 'dropdown: light chosen again', case: DEFAULT, steps: [{ click: TRIGGER }, { click: ITEM(1) }] },
    { name: 'dropdown: light chosen, dark stored', case: DEFAULT, stored: 'dark', steps: [{ click: TRIGGER }, { click: ITEM(1) }] },
    { name: 'dropdown: dark chosen, with the transition', case: DEFAULT, vt: true, steps: [{ click: TRIGGER }, { click: ITEM(2) }] },
    { name: 'dropdown: dark chosen, motion reduced', case: DEFAULT, vt: true, reduced: true, steps: [{ click: TRIGGER }, { click: ITEM(2) }] },
    { name: 'dropdown, polygon: dark chosen, with the transition', case: 'theme switcher: icons, micro, polygon', vt: true, steps: [{ click: TRIGGER }, { click: ITEM(2) }] },
    { name: 'dropdown, polygon: light chosen, dark stored, with the transition', case: 'theme switcher: icons, micro, polygon', vt: true, stored: 'dark', steps: [{ click: TRIGGER }, { click: ITEM(1) }] },
    { name: 'dropdown, blur circle: dark chosen, with the transition', case: 'theme switcher: blur circle', vt: true, steps: [{ click: TRIGGER }, { click: ITEM(2) }] },
    { name: 'dropdown, an unknown icon variant: opened', case: 'theme switcher: an unknown icon variant', steps: [{ click: TRIGGER }] },
    { name: 'an unknown variant: at rest', case: 'theme switcher: an unknown variant', steps: [] },
    { name: 'stacked: at rest', case: 'theme switcher: stacked', steps: [] },
    { name: 'stacked: dark chosen', case: 'theme switcher: stacked', steps: [{ click: STACKED(2) }] },
    { name: 'stacked: system chosen, the system light', case: 'theme switcher: stacked', steps: [{ click: STACKED(3) }] },
    { name: 'stacked: system stored, the system turns dark', case: 'theme switcher: stacked', stored: 'system', steps: [{ scheme: true }] },
    { name: 'stacked: system stored, the system turns dark, with the transition', case: 'theme switcher: stacked', stored: 'system', vt: true, steps: [{ scheme: true }] },
    { name: 'stacked: dark stored, the system turns dark', case: 'theme switcher: stacked', stored: 'dark', steps: [{ scheme: true }] },
    { name: 'stacked: system chosen, then the system turns dark and light', case: 'theme switcher: stacked', steps: [{ click: STACKED(3) }, { scheme: true }, { scheme: false }] },
    { name: 'stacked, qr scan: dark chosen, with the transition', case: 'theme switcher: stacked, outline, qr scan', vt: true, steps: [{ click: STACKED(2) }] },
    { name: 'stacked, polygon gradient: dark chosen, with the transition', case: 'theme switcher: stacked, solid, own light icon, polygon gradient', vt: true, steps: [{ click: STACKED(2) }] },
    { name: 'inline: at rest', case: 'theme switcher: inline', steps: [] },
    { name: 'inline: turned dark', case: 'theme switcher: inline', steps: [{ click: INLINE(1) }] },
    { name: 'inline: turned dark, then light', case: 'theme switcher: inline', steps: [{ click: INLINE(1) }, { click: INLINE(2) }] },
    { name: 'inline: dark stored, turned light', case: 'theme switcher: inline', stored: 'dark', steps: [{ click: INLINE(2) }] },
    { name: 'inline: system stored, the system dark, turned light', case: 'theme switcher: inline', stored: 'system', system: 'dark', steps: [{ click: INLINE(2) }] },
    { name: 'inline: system stored, the system turns dark', case: 'theme switcher: inline', stored: 'system', steps: [{ scheme: true }] },
    { name: 'inline, no animation: turned dark, with view transitions', case: 'theme switcher: inline, micro, no animation', vt: true, steps: [{ click: INLINE(1) }] },
    { name: 'inline, own icons: turned dark, with the transition', case: 'theme switcher: inline, own icons', vt: true, steps: [{ click: INLINE(1) }] },
    { name: 'pullcord: as it drops in', case: CORD, manual: true, steps: [{ tick: 3 }] },
    { name: 'pullcord: dropped in, it sways to rest', case: CORD, manual: true, steps: [DROPPED, { tick: true }] },
    { name: 'pullcord: another animation ends', case: CORD, manual: true, steps: [{ animationend: '.nk-pullcord-inner', name: 'nk-other' }, { tick: 3 }] },
    { name: 'pullcord: dropped in by its timer', case: CORD, manual: true, steps: [{ wait: 1800 }, { tick: true }] },
    { name: 'pullcord: clicked as it drops in', case: CORD, manual: true, steps: [{ click: KNOB, detail: 1 }, { tick: 4 }, DROPPED, { tick: true }] },
    { name: 'pullcord, settings: at rest', case: SET, manual: true, steps: [{ tick: 2 }] },
    { name: 'pullcord, settings: clicked', case: SET, manual: true, steps: [{ click: KNOB, detail: 1 }, { tick: true }] },
    { name: 'pullcord, settings: clicked twice', case: SET, manual: true, steps: [{ click: KNOB, detail: 1 }, { tick: 10 }, { click: KNOB, detail: 1 }, { tick: true }] },
    { name: 'pullcord, settings: Enter', case: SET, manual: true, steps: [{ key: 'Enter', on: KNOB }, { tick: true }] },
    { name: 'pullcord, settings: Space', case: SET, manual: true, steps: [{ key: ' ', on: KNOB }, { tick: true }] },
    { name: 'pullcord, settings: a key that does nothing', case: SET, manual: true, steps: [{ key: 'a', on: KNOB }, { tick: 2 }] },
    { name: "pullcord, settings: the keyboard's click", case: SET, manual: true, steps: [{ click: KNOB, detail: 0 }, { tick: 2 }] },
    {
        name: 'pullcord, settings: pulled past the detent',
        case: SET,
        manual: true,
        steps: [{ press: KNOB, x: 100, y: 100 }, { tick: 2 }, { move: KNOB, x: 100, y: 112 }, { tick: 2 }, { move: KNOB, x: 100, y: 120 }, { tick: 3 }, { move: KNOB, x: 103, y: 145 }, { tick: 3 }, { pointerup: KNOB, x: 103, y: 145 }, { click: KNOB, detail: 1 }, { tick: true }],
    },
    {
        name: 'pullcord, settings: pulled short of the detent, then clicked a frame later',
        case: SET,
        manual: true,
        steps: [{ press: KNOB, x: 100, y: 100 }, { tick: 2 }, { move: KNOB, x: 100, y: 110 }, { tick: 4 }, { pointerup: KNOB, x: 100, y: 110 }, { tick: 1 }, { click: KNOB, detail: 1 }, { tick: true }],
    },
    {
        name: 'pullcord, settings: pulled sideways and flung',
        case: SET,
        manual: true,
        steps: [{ press: KNOB, x: 100, y: 100 }, { tick: 1 }, { move: KNOB, x: 160, y: 130 }, { tick: 1 }, { move: KNOB, x: 40, y: 150 }, { tick: 1 }, { pointerup: KNOB, x: 40, y: 150 }, { tick: true }],
    },
    { name: 'pullcord, settings: pressed with the other button', case: SET, manual: true, steps: [{ press: KNOB, x: 100, y: 100, button: 2 }, { move: KNOB, x: 100, y: 140 }, { tick: 3 }] },
    { name: 'pullcord, settings: the theme changed elsewhere', case: SET, manual: true, stored: 'system', steps: [{ scheme: true }, { tick: 2 }] },
    { name: 'pullcord, settings: dark stored, clicked', case: SET, manual: true, stored: 'dark', steps: [{ click: KNOB, detail: 1 }, { tick: true }] },
    { name: 'pullcord: motion reduced, at rest', case: CORD, manual: true, reduced: true, steps: [{ tick: 2 }] },
    { name: 'pullcord: motion reduced, clicked', case: CORD, manual: true, reduced: true, steps: [{ click: KNOB, detail: 1 }, { tick: 2 }] },
    { name: 'pullcord: motion reduced, pulled', case: CORD, manual: true, reduced: true, steps: [{ press: KNOB, x: 100, y: 100 }, { move: KNOB, x: 100, y: 150 }, { pointerup: KNOB, x: 100, y: 150 }, { tick: 2 }] },
    { name: 'pullcord, odd settings: clicked', case: 'theme switcher: pullcord, odd settings', manual: true, steps: [{ click: KNOB, detail: 1 }, { tick: 30 }] },
];

/**
 * A 2D context that records what is drawn (happy-dom has none): each paint starts at its
 * clearRect, then every dot (arc then fill) with its place, radius, alpha and colour. A
 * canvas's frames are in `canvas.__nkPaints`, each `count ink sha1` (every number at full
 * precision in the digest) and its first dot; `scale` and the canvas's size alongside.
 */
export function stubCanvas(window) {
    const { createHash } = globalThis.process ? require_('node:crypto') : {};
    window.HTMLCanvasElement.prototype.getContext = function (kind) {
        if (kind !== '2d') return null;
        if (this.__nkContext) return this.__nkContext;
        const canvas = this;
        canvas.__nkPaints = [];
        canvas.__nkScale = [];
        let dots = null;
        let pending = null;
        const close = () => {
            if (!dots) return;
            const text = dots.map((d) => d.join(',')).join(';');
            const ink = dots[0]?.[4] ?? '';
            canvas.__nkPaints.push(`${dots.length} ${ink} ${createHash('sha1').update(text).digest('hex').slice(0, 16)} ${dots[0] ? dots[0].slice(0, 4).map((n) => (typeof n === 'number' ? n.toFixed(4) : n)).join(',') : ''}`);
        };
        canvas.__nkFlush = () => {
            close();
            dots = null;
        };
        const context = {
            globalAlpha: 1,
            fillStyle: '#000',
            scale: (x, y) => canvas.__nkScale.push(`${x},${y}`),
            clearRect: () => {
                close();
                dots = [];
            },
            beginPath: () => (pending = null),
            arc: (x, y, r) => (pending = [x, y, r]),
            fill: () => {
                if (pending && dots) dots.push([...pending, context.globalAlpha, context.fillStyle]);
                pending = null;
            },
        };
        this.__nkContext = context;
        return context;
    };
}

// node:crypto from an ES module without top-level await in the browser bundles that never run this.
import { createRequire } from 'node:module';
const require_ = createRequire(import.meta.url);

/** What each canvas of `root` painted, and how it was sized. */
export function orbFilm(root) {
    return [...root.querySelectorAll('canvas')].map((canvas) => {
        canvas.__nkFlush?.();
        return { size: `${canvas.width}x${canvas.height}`, scale: [...(canvas.__nkScale ?? [])], paints: [...(canvas.__nkPaints ?? [])] };
    });
}

/**
 * The canvas orb's states: drawn from its Blade case inside a box whose colour it takes, on a
 * screen of `dpr` pixels to the point, frames by hand on a clock performance.now() reads too
 * (so its start is the same in every run): `{ tick }` runs frames, `{ ink }` changes the box's
 * colour (the theme), `{ remove }` takes the orb off the page.
 */
const ORB_WRAP = (html) => `<div style="color: rgb(10, 20, 30)">${html}</div>`;
export { ORB_WRAP };
export const ORBS = [
    { name: 'orb: searching, its first frames', case: 'orb: default', steps: [{ tick: 3 }] },
    { name: 'orb: working', case: 'orb: working', steps: [{ tick: 3 }] },
    { name: 'orb: solving', case: 'orb: solving', steps: [{ tick: 3 }] },
    { name: 'orb: listening', case: 'orb: listening', steps: [{ tick: 3 }] },
    { name: 'orb: composing', case: 'orb: composing', steps: [{ tick: 3 }] },
    { name: 'orb: shaping', case: 'orb: shaping', steps: [{ tick: 3 }] },
    { name: 'orb: shaping, far on', case: 'orb: shaping', steps: [{ tick: 200 }] },
    { name: 'orb: an unknown state draws the globe', case: 'orb: an unknown state', steps: [{ tick: 2 }] },
    { name: 'orb: a word for a speed is 1', case: 'orb: a float size, a word for a speed, a colour', steps: [{ tick: 2 }] },
    { name: 'orb: half speed', case: 'orb: a slow speed, an unknown colour', steps: [{ tick: 3 }] },
    { name: 'orb: a sharper screen', case: 'orb: default', dpr: 2, steps: [{ tick: 1 }] },
    { name: 'orb: a screen past 2', case: 'orb: default', dpr: 3, steps: [{ tick: 1 }] },
    { name: 'orb: its colour changes between frames', case: 'orb: working', steps: [{ tick: 1 }, { ink: 'rgb(200, 100, 50)' }, { tick: 2 }] },
    { name: 'orb: motion reduced, one still frame', case: 'orb: default', reduced: true, steps: [{ tick: 3 }] },
    { name: 'orb: taken off the page, its frames stop', case: 'orb: default', steps: [{ tick: 1 }, { remove: true }, { tick: 2 }] },
    { name: 'orb: in a preloader', case: 'preloader: orb, brand', steps: [{ tick: 2 }] },
    { name: 'orb: a button with an unknown orb draws the canvas', case: 'button: an unknown orb', steps: [{ tick: 1 }] },
];

/** The CSS orb draws nothing in a frame: its nodes are the markup's, compared in markup.json. */

/**
 * The preloader's states: drawn from its Blade case (with its own `minDuration`, so the tests
 * are short), then `{ wait }`, `{ call: 'hide' | 'show' }` (window.NeuraKitPreloader),
 * `{ ready }` (DOMContentLoaded, on a page still `loading`), `{ snap }` (what it is now). The
 * film is each change of its transition classes and display, in order.
 */
const QUICK = (props = {}) => ({ minDuration: 150, ...props });
export const PRELOADERS = [
    { name: 'preloader: shown, then hidden once its time is up, then off the page', case: 'preloader: default', props: QUICK(), steps: [{ wait: 40 }, { snap: 'shown' }, { wait: 360 }, { snap: 'hidden' }, { wait: 500 }, { snap: 'gone' }] },
    { name: 'preloader: in place, hidden but kept', case: 'preloader: spinner, in place, label, logo', props: QUICK(), steps: [{ wait: 400 }, { snap: 'hidden' }, { wait: 500 }, { snap: 'kept' }] },
    { name: 'preloader: no auto hide, hidden by the page', case: 'preloader: logos, brand, z-index, no auto hide', steps: [{ wait: 150 }, { snap: 'still shown' }, { call: 'hide' }, { wait: 200 }, { snap: 'hidden' }, { wait: 500 }, { snap: 'gone' }] },
    { name: 'preloader: hidden then shown again by the page, in place', case: 'preloader: orb, no brand', props: QUICK({ autoHide: true }), steps: [{ wait: 400 }, { snap: 'hidden' }, { call: 'show' }, { wait: 150 }, { snap: 'shown again' }] },
    { name: 'preloader: shown before its time is up, then hidden by the page', case: 'preloader: spinner, in place, label, logo', props: QUICK({ autoHide: false }), steps: [{ call: 'show' }, { wait: 50 }, { call: 'hide' }, { wait: 200 }, { snap: 'hidden' }] },
    { name: 'preloader: on a page still loading, hidden once it is read', case: 'preloader: default', props: QUICK(), loading: true, steps: [{ wait: 300 }, { snap: 'still shown' }, { ready: true }, { wait: 250 }, { snap: 'hidden' }] },
    { name: 'preloader: no wait at all', case: 'preloader: default', props: { minDuration: 0 }, steps: [{ wait: 200 }, { snap: 'hidden' }] },
];

/** What a preloader is now: on the page or not, its display and transition classes, the page's handle. */
export function preloaderSnap(root, label) {
    const el = root.querySelector('[data-slot=preloader]');
    return {
        label,
        on: !!el,
        // The script takes it away, not the stylesheet's own time limit.
        scripted: el ? el.hasAttribute('data-scripted') : null,
        display: el ? (el.style.display || '') : null,
        transition: el ? [...el.classList].filter((name) => /^(transition|ease-standard|duration-standard|opacity-0|opacity-100|motion-reduce:transition-none)$/.test(name) && !SHELL_HAS.has(name)).sort().join(' ') : null,
        handle: typeof window.NeuraKitPreloader === 'object' && window.NeuraKitPreloader !== null,
    };
}
// The shell's own classes that look like the leave's: `transition-opacity duration-standard` are always there.
const SHELL_HAS = new Set(['duration-standard', 'motion-reduce:transition-none']);

/** Each change of a preloader's transition classes and display, as it happens. */
export function preloaderFilm(root) {
    const film = [];
    const take = () => {
        const el = root.querySelector('[data-slot=preloader]');
        const now = el ? `${el.style.display === 'none' ? 'none' : 'shown'} [${[...el.classList].filter((name) => /^(transition|ease-standard|opacity-0|opacity-100)$/.test(name)).sort().join(' ')}]` : 'gone';
        if (film[film.length - 1] !== now) film.push(now);
    };
    take();
    const observer = new window.MutationObserver(take);
    observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'style'] });
    return { film, stop: () => observer.disconnect(), take };
}

/**
 * What a browser can paint of a preloader's film: Alpine takes the leave's classes off, then
 * sets `display: none` two microtasks on, in the same task (never painted apart); React and
 * Vue do both in one render.
 */
export function paintedFilm(film) {
    return film.filter((frame, i) => !(frame === 'shown []' && film[i - 1]?.includes('opacity-0') && film[i + 1] === 'none []'));
}

/** A preloader case's x-data with the state's own timing: the view writes both with @js(). */
export function preloaderTiming(html, props = {}) {
    let out = html;
    if (props.minDuration !== undefined) out = out.replace(/minDuration: \d+/, `minDuration: ${props.minDuration}`);
    if (props.autoHide !== undefined) out = out.replace(/autoHide: (true|false)/, `autoHide: ${props.autoHide}`);
    return out;
}

/** A page that has not been read yet (document.readyState 'loading'), then read. */
export function stubReadyState(window) {
    const doc = window.document;
    let loading = false;
    Object.defineProperty(doc, 'readyState', { configurable: true, get: () => (loading ? 'loading' : 'complete') });
    return {
        loading(on) {
            loading = on;
        },
        ready() {
            loading = false;
            doc.dispatchEvent(new window.Event('DOMContentLoaded'));
        },
    };
}

/**
 * The signature pad's page. A pointermove's coalesced samples are itself, as a browser gives a
 * trusted one (happy-dom gives none, and every stroke would be a dot). A file saved is caught
 * where its link is clicked, its blob kept (`saved`, `read()`). The PNG is drawn through an image
 * that loads a task later, on a canvas that records what is drawn on it, made a blob a task later.
 */
export function stubSignaturePage(window) {
    // happy-dom's getCoalescedEvents is a field of each event: set on the moves as they are made.
    const Base = window.PointerEvent;
    class PointerEvent extends Base {
        constructor(type, init) {
            super(type, init);
            if (type === 'pointermove') this.getCoalescedEvents = () => [this];
        }
    }
    globalThis.PointerEvent = window.PointerEvent = PointerEvent;
    // Where a swatch sits, for its glide: its box as stubMotion lays it out (left of it, what is drawn before it).
    for (const [name, read] of [['offsetLeft', (box) => box.left], ['offsetTop', (box) => box.top], ['offsetHeight', (box) => box.height]]) {
        Object.defineProperty(window.HTMLElement.prototype, name, { configurable: true, get() { return read(this.getBoundingClientRect()); } });
    }
    const saved = [];
    const blobs = new Map();
    let made = 0;
    const create = (blob) => {
        const url = `blob:nk/${++made}`;
        blobs.set(url, blob);
        return url;
    };
    for (const URL_ of new Set([window.URL, globalThis.URL])) Object.assign(URL_, { createObjectURL: create, revokeObjectURL: () => {} });
    window.HTMLAnchorElement.prototype.click = function () {
        saved.push({ name: this.download, blob: blobs.get(this.href) ?? null });
    };
    class Image {
        set src(url) {
            this.url = url;
            setTimeout(() => (blobs.has(url) ? this.onload?.() : this.onerror?.()));
        }
        get src() {
            return this.url;
        }
    }
    globalThis.Image = window.Image = Image;
    window.HTMLCanvasElement.prototype.getContext = function () {
        const canvas = this;
        canvas.drawn = [];
        return {
            scale: (x, y) => canvas.drawn.push(`scale ${x} ${y}`),
            drawImage: (image, x, y, w, h) => canvas.drawn.push(`image ${blobs.get(image.src)?.type} ${blobs.get(image.src)?.size} at ${x} ${y} ${w} ${h}`),
        };
    };
    window.HTMLCanvasElement.prototype.toBlob = function (done, type) {
        const text = `${this.width}x${this.height}: ${(this.drawn ?? []).join(', ')}`;
        setTimeout(() => done(new window.Blob([text], { type })));
    };

    return {
        saved,
        /** The files saved: name, type and text. */
        read: () => Promise.all(saved.map(async ({ name, blob }) => ({ name, type: blob?.type ?? null, text: blob ? await blob.text() : null }))),
        reset() {
            saved.length = 0;
        },
    };
}

/** What the pad's live region said, each change of its text in order. */
export function signatureFilm(root) {
    const region = root.querySelector('.nk-sign > [aria-live]');
    const film = [];
    let last = region.textContent;
    const watch = new root.ownerDocument.defaultView.MutationObserver(() => {
        if (region.textContent === last) return;
        last = region.textContent;
        film.push(last);
    });
    watch.observe(region, { childList: true, characterData: true, subtree: true });

    return { film, stop: () => watch.disconnect() };
}

/** The page's ears: each `signature-change`, its SVG and strokes hashed, their shape written out. */
export function listenSignatures(window) {
    const { createHash } = require_('node:crypto');
    const heard = [];
    window.document.addEventListener('signature-change', (event) => {
        const { svg, strokes } = event.detail;
        heard.push({ svg: createHash('sha1').update(svg).digest('hex').slice(0, 16), strokes: strokes.map((one) => `${one.color} ${one.width} ${one.points.length}`), all: createHash('sha1').update(JSON.stringify(strokes)).digest('hex').slice(0, 16) });
    });
    return heard;
}

/** Where the focus is, as the pad's states write it. */
export function signatureFocus(root) {
    const el = root.ownerDocument.activeElement;
    if (!el || el === root.ownerDocument.body) return 'body';
    if (!root.contains(el)) return 'elsewhere';
    return `${el.className} ${el.getAttribute('aria-label') ?? ''}`.trim();
}

const SIGN_PAD = '.nk-sign-pad';
const SIGN_BOX = { rect: SIGN_PAD, width: 600, height: 260 };
const SIGN_CURVE = [[60, 150], [90, 120], [130, 100], [170, 110], [210, 140], [250, 160], [290, 150], [330, 120], [370, 100]];
const SIGN_LOOP = [[400, 180], [430, 150], [470, 140], [500, 160], [480, 190], [440, 200]];
const SIGN_DASH = [[120, 210], [160, 212], [200, 214], [240, 213], [280, 211], [320, 210], [360, 212], [400, 214], [440, 213]];
/** A stroke: pressed at its first point, moved through the others, let go at the last, `dt` ms apart from `t`. */
export function signatureStroke(points, { t = 100, dt = 16, pointer, pressure, end = 'pointerup' } = {}) {
    const at = (i) => ({ x: points[i][0], y: points[i][1], t: t + i * dt, ...(pointer ? { pointer } : {}), ...(pressure === undefined ? {} : { pressure: pressure(i) }) });
    return [{ press: SIGN_PAD, ...at(0) }, ...points.slice(1).map((_, i) => ({ move: SIGN_PAD, ...at(i + 1) })), { [end]: SIGN_PAD, ...at(points.length - 1) }];
}
const SIGN_SWATCH = (label) => `.nk-sign-swatch[aria-label="${label}"]`;
const SIGN_NIB = (label) => `.nk-sign-width[aria-label="${label}"]`;
const SIGN_TOOL = (label) => `.nk-sign-tool[aria-label="${label}"]`;
const SIGN_PNG = '.nk-sign-save > button:nth-of-type(1)';
const SIGN_SVG = '.nk-sign-save > button:nth-of-type(2)';
const SIGN_PLAIN = 'signature pad: default';
const SIGN_TWO = [SIGN_BOX, ...signatureStroke(SIGN_CURVE), ...signatureStroke(SIGN_LOOP, { t: 400 })];
const signDots = (n) => Array.from({ length: n }, (_, i) => ({ together: [{ press: SIGN_PAD, x: 20 + i * 9, y: 60 + (i % 5) * 30, t: 100 + i * 50 }, { pointerup: SIGN_PAD, x: 20 + i * 9, y: 60 + (i % 5) * 30, t: 120 + i * 50 }] }));

/**
 * The signature pad's states: drawn from its Blade case, then its gestures on a pad 600 by 260
 * at the page's corner (its points the pad's own). `manual`: frames by hand on their own clock
 * (the replay times itself from it). `model`: the case under an x-model holding this; `{ sync }`
 * is the app's new value then.
 */
export const SIGNATURES = [
    { name: 'signature: at rest, its glides placed', case: SIGN_PLAIN, steps: [] },
    { name: 'signature: one stroke', case: SIGN_PLAIN, steps: [SIGN_BOX, ...signatureStroke(SIGN_CURVE)] },
    { name: 'signature: a dot', case: SIGN_PLAIN, steps: [SIGN_BOX, { press: SIGN_PAD, x: 300, y: 130, t: 100 }, { pointerup: SIGN_PAD, x: 300, y: 130, t: 180 }] },
    { name: 'signature: a slow stroke presses harder', case: SIGN_PLAIN, steps: [SIGN_BOX, ...signatureStroke(SIGN_CURVE, { dt: 140 })] },
    { name: 'signature: a fast stroke, its points close together', case: SIGN_PLAIN, steps: [SIGN_BOX, ...signatureStroke([[100, 100], [100.2, 100.1], [100.3, 100.2], [140, 120], [180, 130]], { dt: 4 })] },
    { name: "signature: a pen's pressure", case: SIGN_PLAIN, steps: [SIGN_BOX, ...signatureStroke(SIGN_CURVE, { pointer: 'pen', pressure: (i) => 0.2 + i * 0.08 })] },
    { name: 'signature: blue and bold, then a stroke', case: SIGN_PLAIN, steps: [SIGN_BOX, { click: SIGN_SWATCH('Blue') }, { click: SIGN_NIB('Bold') }, ...signatureStroke(SIGN_CURVE)] },
    // Alpine lets its $nextTick callbacks go together: two picks in one task say the last only.
    { name: 'signature: two picks at once say the last', case: SIGN_PLAIN, steps: [{ together: [{ click: SIGN_SWATCH('Violet') }, { click: SIGN_NIB('Fine') }] }, { click: SIGN_SWATCH('Blue') }] },
    { name: 'signature: the same ink picked again says nothing', case: SIGN_PLAIN, steps: [{ click: SIGN_SWATCH('Violet') }, { wait: 30 }, { click: SIGN_SWATCH('Violet') }, { click: SIGN_NIB('Medium') }] },
    { name: 'signature: two strokes, the same words twice', case: SIGN_PLAIN, steps: SIGN_TWO },
    { name: 'signature: undone and redone by the buttons', case: SIGN_PLAIN, steps: [...SIGN_TWO, { click: SIGN_TOOL('Undo') }, { click: SIGN_TOOL('Undo') }, { click: SIGN_TOOL('Redo') }] },
    { name: 'signature: a stroke after an undo drops the redo', case: SIGN_PLAIN, steps: [...SIGN_TWO, { click: SIGN_TOOL('Undo') }, ...signatureStroke(SIGN_DASH, { t: 700 })] },
    { name: 'signature: undo, redo and clear by keys', case: SIGN_PLAIN, steps: [...SIGN_TWO, { key: 'z', ctrl: true, on: SIGN_PAD }, { key: 'Z', ctrl: true, shift: true, on: SIGN_PAD }, { key: 'z', ctrl: true, on: SIGN_PAD }, { key: 'y', ctrl: true, on: SIGN_PAD }, { key: 'Delete', on: SIGN_PAD }] },
    { name: 'signature: cleared, the wipe done', case: SIGN_PLAIN, steps: [...SIGN_TWO, { click: SIGN_TOOL('Clear') }, { finish: 'motion' }] },
    { name: 'signature: cleared, motion reduced', case: SIGN_PLAIN, reduced: true, steps: [...SIGN_TWO, { click: SIGN_TOOL('Clear') }, { finish: 'motion' }] },
    { name: 'signature: mid-wipe, nothing else runs', case: SIGN_PLAIN, steps: [...SIGN_TWO, { click: SIGN_TOOL('Clear') }, ...signatureStroke(SIGN_DASH, { t: 700 }), { click: SIGN_TOOL('Replay') }, { click: SIGN_TOOL('Undo') }, { key: 'Backspace', on: SIGN_PAD }] },
    { name: 'signature: replaying, midway', case: SIGN_PLAIN, manual: true, steps: [...SIGN_TWO, { click: SIGN_TOOL('Replay') }, { tick: 14 }] },
    { name: 'signature: replayed to its end', case: SIGN_PLAIN, manual: true, steps: [...SIGN_TWO, { click: SIGN_TOOL('Replay') }, { tick: true }] },
    { name: 'signature: a long signature replays within its budget', case: SIGN_PLAIN, manual: true, steps: [SIGN_BOX, ...signatureStroke(SIGN_CURVE, { dt: 125 }), ...signatureStroke(SIGN_LOOP, { t: 2000, dt: 200 }), ...signatureStroke(SIGN_DASH, { t: 4000, dt: 125 }), ...signatureStroke(SIGN_CURVE.map(([x, y]) => [x + 150, y + 60]), { t: 6000, dt: 125 }), { click: SIGN_TOOL('Replay') }, { tick: 120 }] },
    { name: 'signature: Escape stops a replay', case: SIGN_PLAIN, manual: true, steps: [...SIGN_TWO, { click: SIGN_TOOL('Replay') }, { tick: 6 }, { key: 'Escape', on: SIGN_PAD }] },
    { name: 'signature: a stroke stops a replay', case: SIGN_PLAIN, manual: true, steps: [...SIGN_TWO, { click: SIGN_TOOL('Replay') }, { tick: 6 }, ...signatureStroke(SIGN_DASH, { t: 700 }), { tick: 3 }] },
    { name: 'signature: undo during a replay', case: SIGN_PLAIN, manual: true, steps: [...SIGN_TWO, { click: SIGN_TOOL('Replay') }, { tick: 6 }, { click: SIGN_TOOL('Undo') }, { tick: 3 }] },
    { name: 'signature: replayed, motion reduced', case: SIGN_PLAIN, reduced: true, steps: [...SIGN_TWO, { click: SIGN_TOOL('Replay') }, { finish: 'motion' }] },
    { name: 'signature: saved as SVG', case: SIGN_PLAIN, steps: [...SIGN_TWO, { click: SIGN_SVG }] },
    { name: 'signature: saved as PNG', case: SIGN_PLAIN, steps: [...SIGN_TWO, { click: SIGN_PNG }, { wait: 60 }] },
    { name: 'signature: a file name made safe', case: 'signature pad: a file name to clean', steps: [SIGN_BOX, ...signatureStroke(SIGN_DASH), { click: SIGN_SVG }, { click: SIGN_PNG }, { wait: 60 }] },
    { name: 'signature: saved as a named SVG during a replay', case: 'signature pad: signer, hint, ink, nib, field', manual: true, steps: [...SIGN_TWO, { click: SIGN_TOOL('Replay') }, { tick: 4 }, { click: SIGN_SVG }] },
    { name: 'signature: the arrows walk the swatches and nibs', case: SIGN_PLAIN, steps: [{ key: 'ArrowRight', on: SIGN_SWATCH('Black') }, { key: 'ArrowLeft', on: 'focused' }, { key: 'ArrowLeft', on: 'focused' }, { key: 'ArrowDown', on: SIGN_NIB('Medium') }, { key: 'ArrowUp', on: 'focused' }, { key: 'Enter', on: 'focused' }] },
    { name: 'signature: a right press draws nothing', case: SIGN_PLAIN, steps: [SIGN_BOX, { press: SIGN_PAD, x: 100, y: 100, t: 100, button: 2 }, { move: SIGN_PAD, x: 200, y: 120, t: 116 }, { pointerup: SIGN_PAD, x: 200, y: 120, t: 132 }] },
    { name: 'signature: Backspace on a swatch clears nothing', case: SIGN_PLAIN, steps: [...SIGN_TWO, { key: 'Backspace', on: SIGN_SWATCH('Black') }, { key: 'Delete', on: SIGN_TOOL('Undo') }] },
    { name: 'signature: a cancelled pointer keeps its stroke', case: SIGN_PLAIN, steps: [SIGN_BOX, ...signatureStroke(SIGN_CURVE, { end: 'pointercancel' })] },
    { name: 'signature: midway through a stroke', case: SIGN_PLAIN, steps: [SIGN_BOX, ...signatureStroke(SIGN_CURVE).slice(0, 5)] },
    { name: 'signature: undo midway through a stroke drops it', case: SIGN_PLAIN, steps: [...SIGN_TWO, ...signatureStroke(SIGN_DASH, { t: 700 }).slice(0, 4), { key: 'z', ctrl: true, on: SIGN_PAD }, { move: SIGN_PAD, x: 500, y: 100, t: 900 }, { pointerup: SIGN_PAD, x: 500, y: 100, t: 916 }] },
    { name: 'signature: disabled, nothing draws or clears', case: 'signature pad: disabled, label', steps: [SIGN_BOX, ...signatureStroke(SIGN_CURVE), { key: 'Delete', on: SIGN_PAD }, { key: 'z', ctrl: true, on: SIGN_PAD }, { key: 'ArrowRight', on: SIGN_SWATCH('Black') }] },
    // Blade's swatches and nibs are not held by `disabled`: a click picks (the arrows do not).
    { name: 'signature: disabled, a click still picks an ink', case: 'signature pad: disabled, label', steps: [{ click: SIGN_SWATCH('Blue') }, { click: SIGN_NIB('Fine') }] },
    { name: 'signature: the history keeps the last 60', case: SIGN_PLAIN, steps: [SIGN_BOX, ...signDots(61), ...Array.from({ length: 59 }, () => ({ click: SIGN_TOOL('Undo') }))] },
    { name: 'signature: its field and its model', case: 'signature pad: signer, hint, ink, nib, field', model: 'from the app', steps: [SIGN_BOX, ...signatureStroke(SIGN_CURVE), { sync: 'the app again' }, { wait: 30 }] },
    { name: 'signature: a model value draws nothing', case: 'signature pad: signer, hint, ink, nib, field', model: '<svg xmlns="http://www.w3.org/2000/svg"/>', steps: [] },
];
