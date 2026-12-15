import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fixture } from './markup.mjs';

/**
 * When the parity cases are enough: every component a package exports is held to a Blade
 * view by some case, and every key of the class tables the components share is reached by a
 * case PHP describes (MarkupFixturesTest::described()) or a live state
 * (tests/fixtures/live-markup.json). A new component or a new key fails here until it has one.
 */

// The tables, from the source the packages bundle: TypeScript run as it is, its
// extensionless imports resolved as Vite does.
await import('../../../tests/js/support/resolve-ts.mjs');
const classes = await import('../src/classes.ts');
const { POSITIONS } = await import('../src/toast-view.ts');

const live = JSON.parse(readFileSync(new URL('../../../tests/fixtures/live-markup.json', import.meta.url), 'utf8'));

/** Each exported component and the Blade view its markup is held to. */
const VIEWS = {
    Button: 'button',
    Spinner: 'spinner',
    Slider: 'slider',
    Modal: 'modal',
    ModalHeader: 'modal.header',
    ModalBody: 'modal.body',
    ModalFooter: 'modal.footer',
    Dialog: 'dialog',
    ToastProvider: 'toast',
    DialogProvider: 'dialog-manager',
    // Vue only, the icons the components draw: the dialog manager's, and the modal
    // header's close button. Compared there, on their class.
    OutlineIcon: 'dialog-manager',
    XMarkIcon: 'modal.header',
};

/** Exported components with no markup of their own. */
const NO_MARKUP = {
    NeuraKitProvider: 'provides the config and the strings',
    ServerToasts: 'hands the server toasts to the ToastProvider',
};

/** The Blade views the fixture cases render, tags inside a case included. */
const rendered = new Set(fixture.flatMap((entry) => [...entry.blade.matchAll(/<x-neura::([\w.-]+)/g)].map((match) => match[1])));

/** The values a described case gives `prop` on `component`, or `fallback` where it gives none. */
const given = (component, prop, fallback) =>
    new Set(fixture.filter((entry) => entry.component === component).map((entry) => entry.props[prop] ?? fallback));

const dialogs = live.filter((state) => state.options);
const reached = {
    SPINNER_SIZES: given('spinner', 'size', 'md'),
    SPINNER_LABEL_SIZES: new Set(fixture.filter((entry) => entry.component === 'spinner' && entry.props.label).map((entry) => entry.props.size ?? 'md')),
    SPINNER_DOT_SIZES: new Set(fixture.filter((entry) => entry.component === 'spinner' && entry.props.variant === 'dots').map((entry) => entry.props.size ?? 'md')),
    SPINNER_BAR_WIDTHS: new Set(fixture.filter((entry) => entry.component === 'spinner' && entry.props.variant === 'bars').map((entry) => entry.props.size ?? 'md')),
    SPINNER_COLORS: given('spinner', 'color', 'primary'),
    SPINNER_SPEEDS: given('spinner', 'speed', 'normal'),
    SPINNER_CONTAINERS: new Set(fixture.filter((entry) => entry.component === 'spinner' && entry.props.label).map((entry) => entry.props.labelPosition ?? 'right')),
    MODAL_WIDTHS: given('modal', 'size', 'md'),
    MODAL_ALIGN: given('modal.footer', 'align', 'right'),
    DIALOG_SIZES: new Set(dialogs.map((state) => state.options.size ?? 'md')),
    DIALOG_TYPES: new Set(dialogs.map((state) => state.options.type ?? 'info')),
};
// Bar heights take the same sizes as bar widths.
reached.SPINNER_BAR_HEIGHTS = reached.SPINNER_BAR_WIDTHS;

export function coverage(test, kit, framework) {
    test(`every ${framework} component is held to a Blade view`, () => {
        const components = Object.keys(kit).filter((name) => /^[A-Z]/.test(name));
        for (const name of components) {
            assert.ok(VIEWS[name] || NO_MARKUP[name], `${name}: say which Blade view it renders (VIEWS), or that it renders none (NO_MARKUP)`);
        }
        for (const [name, view] of Object.entries(VIEWS)) {
            if (!components.includes(name)) continue;
            assert.ok(rendered.has(view), `${name}: no fixture case renders <x-neura::${view}>`);
        }
        assert.ok(live.some((state) => state.toasts), 'no live toast card');
        assert.ok(dialogs.length, 'no live dialog');
    });

    test('every key of the shared class tables has a case', () => {
        const tables = Object.entries(classes).filter(([, value]) => value && typeof value === 'object' && !Array.isArray(value));
        const missing = {};
        for (const [name, table] of tables) {
            const keys = reached[name] ? Object.keys(table).filter((key) => !reached[name].has(key)) : ['(say which cases reach its keys, in coverage.mjs)'];
            if (keys.length) missing[name] = keys;
        }
        assert.deepEqual(missing, {}, 'class table keys without a case');
        const positions = given('toast', 'position', 'bottom-right');
        assert.deepEqual(POSITIONS.filter((position) => !positions.has(position)), [], 'toast positions without a case');
    });
}
