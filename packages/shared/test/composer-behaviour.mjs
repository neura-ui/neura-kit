import assert from 'node:assert/strict';
import { COMPOSER_LINE } from './composers.mjs';

/**
 * What the composer's states (composer-states.json) cannot show, checked the same way in React
 * and Vue: the text set by the app (fitted, its hint and Enter in step: Blade's x-model leaves
 * them as they were), new props, what the app hears (onComposerSubmit), the focus asked for, and
 * the composer taken away, its `defaultValue`, and a key the app refuses (its text kept).
 * `drive` is each package's: mount(props), play(el, steps), pause(ms), model(value, heard),
 * fixed(value) (the app's text, which it keeps whatever is typed) and hooks(sent); `send: true` in the props gives it a Send button (its
 * submit slot), `autofocus` is the view's (React's autoFocus).
 */

const area = (root) => root.querySelector('textarea');
const hint = (root) => root.querySelector('[data-slot="composer-footer"] p') ?? root.querySelector('p');
const tall = (lines) => `${lines * COMPOSER_LINE + 22}px`;
const typed = (text) => ({ type: text, on: 'textarea' });
const enter = { key: 'Enter', on: 'textarea' };

export async function checkComposerAppText(drive) {
    const heard = [];
    const sent = [];
    const composer = await drive.mount({ submitOnEnter: true, ...drive.model('', heard), ...drive.hooks(sent), send: true });
    let root = composer.current();
    await drive.play(root, [typed('a\nb\nc')]);
    assert.equal(area(root).style.height, tall(3));
    assert.deepEqual(heard, ['a\nb\nc'], 'the app hears what is typed');

    // The app empties it, as after sending.
    await composer.update({ submitOnEnter: true, ...drive.model('', heard), ...drive.hooks(sent), send: true });
    await drive.pause(200);
    root = composer.current();
    assert.equal(area(root).value, '');
    assert.equal(area(root).style.height, tall(1), 'fitted to the text the app set');
    assert.equal(hint(root).style.display, 'none', 'its hint gone with it');
    await drive.play(root, [enter]);
    assert.deepEqual(sent, [], 'Enter sends nothing');

    // The app fills it.
    await composer.update({ submitOnEnter: true, ...drive.model('x\ny', heard), ...drive.hooks(sent), send: true });
    await drive.pause(200);
    root = composer.current();
    assert.equal(area(root).style.height, tall(2));
    assert.notEqual(hint(root).style.display, 'none', 'the hint shows');
    await drive.play(root, [enter]);
    assert.deepEqual(sent, ['x\ny'], 'Enter sends its text');
    await composer.unmount();
}

export async function checkComposerNewProps(drive) {
    const sent = [];
    const composer = await drive.mount({ maxRows: 2, ...drive.hooks(sent) });
    let root = composer.current();
    await drive.play(root, [typed('a\nb\nc\nd')]);
    assert.equal(area(root).style.height, `${2 * COMPOSER_LINE}px`, 'two rows at most');

    // Enter turned off, more rows: kept text, the new rules from the next key.
    await composer.update({ maxRows: 5, submitOnEnter: false, ...drive.hooks(sent) });
    root = composer.current();
    assert.equal(area(root).value, 'a\nb\nc\nd', 'the text kept');
    await drive.play(root, [enter]);
    assert.deepEqual(sent, [], 'Enter no longer sends');
    await drive.play(root, [typed('a\nb\nc\nd\ne')]);
    assert.equal(area(root).style.height, `${5 * COMPOSER_LINE}px`, 'five rows at most');

    await composer.update({ maxRows: 5, submitOnEnter: true, disabled: true, ...drive.hooks(sent) });
    root = composer.current();
    assert.equal(area(root).disabled, true);
    assert.match(root.className, /opacity-60/, 'its disabled look');
    await composer.update({ maxRows: 5, submitOnEnter: true, ...drive.hooks(sent) });
    root = composer.current();
    await drive.play(root, [enter]);
    assert.deepEqual(sent, ['a\nb\nc\nd\ne'], 'Enter sends again');
    await composer.unmount();
}

export async function checkComposerFocus(drive) {
    const composer = await drive.mount({ autofocus: true });
    await drive.pause(30);
    const root = composer.current();
    assert.equal(root.ownerDocument.activeElement, area(root), 'the textarea has the focus');
    assert.equal(area(root).hasAttribute('autofocus'), true);
    await composer.unmount();
}

export async function checkComposerUnmount(drive) {
    const sent = [];
    const composer = await drive.mount({ ...drive.hooks(sent) });
    const root = composer.current();
    const field = area(root);
    await drive.play(root, [typed('Hi')]);
    await composer.unmount();
    // A key on the textarea it left (still held by the page): nothing runs.
    field.dispatchEvent(new field.ownerDocument.defaultView.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await drive.pause(30);
    assert.deepEqual(sent, [], 'nothing sent once taken away');
}

export async function checkComposerDefaultValue(drive) {
    const sent = [];
    const composer = await drive.mount({ defaultValue: 'Hello\nthere', send: true, ...drive.hooks(sent) });
    await drive.pause(30);
    let root = composer.current();
    assert.equal(area(root).value, 'Hello\nthere', 'its text');
    assert.equal(area(root).style.height, tall(2), 'fitted');
    assert.notEqual(hint(root).style.display, 'none', 'its hint shown');
    await drive.play(root, [typed('Hello there, Ada')]);
    await composer.update({ defaultValue: 'Hello\nthere', send: true, placeholder: 'Other', ...drive.hooks(sent) });
    root = composer.current();
    assert.equal(area(root).value, 'Hello there, Ada', 'what was typed stays through a new render');
    await drive.play(root, [enter]);
    assert.deepEqual(sent, ['Hello there, Ada']);
    await composer.unmount();
}

export async function checkComposerRefusedKey(drive) {
    const sent = [];
    const composer = await drive.mount({ send: true, ...drive.fixed(''), ...drive.hooks(sent) });
    const root = composer.current();
    await drive.play(root, [typed('a'), { wait: 200 }]);
    const text = area(root).value;
    // React puts the app's value back; Vue leaves what was typed until it draws again: either
    // way the hint and Enter go by what the textarea holds.
    assert.equal(hint(root).style.display === 'none', text.trim() === '', 'the hint as the text');
    await drive.play(root, [enter]);
    assert.deepEqual(sent, text.trim() ? [text] : [], 'Enter sends what shows');
    await composer.unmount();
}
