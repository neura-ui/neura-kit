import assert from 'node:assert/strict';
import { COLOR_FIELD, COLOR_TOGGLE, swatch } from './colors.mjs';

/**
 * The color picker where the components leave Blade on purpose (each a fault of the view or
 * its script, which tests/js/parity/color-states.test.ts shows in Blade), and what the app
 * does to it. `drive` is the package's: mount(props) gives the picker (an app holding its
 * props: `update` gives new ones), play(el, steps), pause(ms).
 */

const field = (root) => root.querySelector(COLOR_FIELD);
const hidden = (root) => root.querySelector('input[type=hidden]');
const swatchOf = (root) => root.querySelector('[data-slot=input-actions] > div');

/** A short hex typed stays short (#EF4), so a long one can be typed digit by digit. */
export async function checkColorShortHex(drive) {
    const changes = [];
    const picker = await drive.mount({ name: 'tint', onChange: (hex) => changes.push(hex) });
    const root = picker.current();
    const steps = ['#', '#e', '#ef', '#ef4', '#EF44', '#EF444', '#EF4444'].map((text) => ({ type: text, on: COLOR_FIELD }));
    await drive.play(root, steps.slice(0, 4));
    assert.equal(field(root).value, '#EF4', 'kept short');
    assert.equal(hidden(root).value, '#eeff44', 'yet read whole');
    assert.equal(swatchOf(root).getAttribute('title'), '#eeff44');
    await drive.play(root, steps.slice(4));
    assert.equal(field(root).value, '#EF4444');
    assert.equal(hidden(root).value, '#ef4444');
    assert.deepEqual(changes, ['', '', '', '#eeff44', '', '', '#ef4444']);
    // Picked, given or not typed: written out, as Blade does.
    await picker.update({ name: 'tint', value: '#abc', onChange: () => {} });
    assert.equal(field(root).value, '#AABBCC');
    await picker.unmount();
}

/** A disabled picker shows its value, and takes the app's. */
export async function checkColorDisabledValue(drive) {
    const picker = await drive.mount({ value: 'red-500', disabled: true, name: 'tint' });
    const root = picker.current();
    assert.equal(field(root).value, 'red-500');
    assert.equal(hidden(root).value, '#ef4444');
    assert.equal(swatchOf(root).getAttribute('title'), '#ef4444');
    assert.equal(field(root).disabled, true);
    await picker.update({ value: 'rgb(0, 0, 255)', disabled: true, name: 'tint' });
    assert.equal(field(root).value, 'rgb(0, 0, 255)');
    // Its button and its field open nothing.
    await drive.play(root, [{ click: COLOR_TOGGLE }, { focus: COLOR_FIELD }, { wait: 300 }]);
    assert.equal(root.querySelector('.nk-menu-motion').style.display, 'none');
    await picker.unmount();
}

/** The hidden input holds the value from the start, for a form sent untouched. */
export async function checkColorHiddenFromStart(drive) {
    const picker = await drive.mount({ defaultValue: 'red-500', name: 'tint' });
    const root = picker.current();
    assert.equal(hidden(root).value, '#ef4444');
    assert.equal(hidden(root).getAttribute('name'), 'tint');
    await picker.unmount();
}

/** A color of the palette with no token is picked by its hex. */
export async function checkColorNoToken(drive) {
    const changes = [];
    const colors = [{ token: 'brand-500', hex: '#ff6600' }, { hex: '#00ff88' }];
    const picker = await drive.mount({ colors, defaultValue: 'brand-500', name: 'tint', onChange: (hex) => changes.push(hex) });
    const root = picker.current();
    await drive.play(root, [{ click: COLOR_TOGGLE }, { wait: 300 }, { click: swatch('undefined #00ff88') }, { wait: 300 }]);
    assert.equal(field(root).value, '#00FF88');
    assert.equal(hidden(root).value, '#00ff88');
    assert.deepEqual(changes, ['#00ff88']);
    assert.equal(root.querySelector('.nk-menu-motion').style.display, 'none', 'shut');
    await picker.unmount();
}

/** The app's value is read, and its changes; its own hex coming back changes nothing. */
export async function checkColorAppValue(drive) {
    const picker = await drive.mount({ value: 'red-500' });
    const root = picker.current();
    assert.equal(field(root).value, 'red-500');
    assert.equal(hidden(root).value, '#ef4444', 'a hidden input for the value, as for x-model');
    await picker.update({ value: '#ef4444' });
    assert.equal(field(root).value, 'red-500', 'its own hex: the token stays');
    await picker.update({ value: 'blue-500' });
    assert.equal(field(root).value, 'blue-500');
    await picker.update({ value: null });
    assert.equal(field(root).value, '');
    assert.equal(hidden(root).value, '');
    await picker.unmount();
}

/** Its listener on the page goes with it, and a click on the page after it does nothing. */
export async function checkColorUnmount(drive) {
    const added = [];
    const removed = [];
    const add = document.addEventListener;
    const remove = document.removeEventListener;
    document.addEventListener = function (type, fn, options) {
        if (type === 'click' && options === true) added.push(fn);
        return add.call(this, type, fn, options);
    };
    document.removeEventListener = function (type, fn, options) {
        if (type === 'click' && options === true) removed.push(fn);
        return remove.call(this, type, fn, options);
    };
    try {
        const picker = await drive.mount({});
        await drive.play(picker.current(), [{ click: COLOR_TOGGLE }, { wait: 300 }]);
        await picker.unmount();
        document.body.click();
    } finally {
        document.addEventListener = add;
        document.removeEventListener = remove;
    }
    assert.ok(added.length >= 1, 'a capture listener on the page');
    assert.ok(added.every((fn) => removed.includes(fn)), 'each one taken off');
}
