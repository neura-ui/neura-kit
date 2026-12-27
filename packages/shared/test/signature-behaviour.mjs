import assert from 'node:assert/strict';
import { signatureStroke } from './live.mjs';

/**
 * What the signature pad's states (signature-states.json) cannot show, checked the same way in
 * React and Vue: new props (the strokes and the history kept), a new ink or nib, `disabled` turned
 * on and off, what the app hears, and the pad taken away mid-stroke, mid-wipe, mid-replay and while
 * its PNG is made. `drive` is each package's: mount(name, props), play(el, steps), pause(ms),
 * model(value, heard) and hooks(changes).
 */

const PAD = '.nk-sign-pad';
const BOX = { rect: PAD, width: 600, height: 260 };
const LINE = [[60, 150], [120, 120], [180, 110], [240, 130], [300, 150]];
const ARC = [[320, 200], [360, 170], [400, 160], [440, 180]];
const motion = () => globalThis.window.NEURA_KIT_MOTION;
const paths = (root) => [...root.querySelectorAll('.nk-sign-svg g path')];
const label = (root) => root.querySelector(PAD).getAttribute('aria-label');
const tool = (root, name) => root.querySelector(`.nk-sign-tool[aria-label="${name}"]`);
const checked = (root, group) => root.querySelector(`[role="radiogroup"][aria-label="${group}"] [aria-checked="true"]`).getAttribute('aria-label');
const field = (root) => root.querySelector('input[type="hidden"]')?.value;
const said = (root) => root.querySelector('.nk-sign > [aria-live]').textContent;

export async function checkSignatureKeepsStrokes(drive) {
    const pad = await drive.mount('SignaturePad', { name: 'sig', label: 'Contract' });
    await drive.play(pad.current(), [BOX, ...signatureStroke(LINE), ...signatureStroke(ARC, { t: 400 }), { click: '.nk-sign-tool[aria-label="Undo"]' }]);
    const svg = field(pad.current());
    assert.equal(paths(pad.current()).length, 1);
    assert.equal(label(pad.current()), 'Contract, 1 stroke');

    await pad.update({ name: 'sig', label: 'Signed', size: 'lg', variant: 'soft', color: 'danger', rounded: 'none', shadow: 'lg', hint: 'Here', signer: 'Ada', fileName: 'deal' });
    const root = pad.current();
    assert.equal(paths(root).length, 1, 'the strokes kept');
    assert.equal(label(root), 'Signed, 1 stroke', 'the new label, the count kept');
    assert.equal(field(root), svg, 'the field kept');
    assert.equal(root.getAttribute('data-size'), 'lg');
    assert.equal(root.querySelector('.nk-sign-signer').textContent, 'Ada');
    assert.equal(tool(root, 'Undo').disabled, false, 'the history kept: one step back');
    assert.equal(tool(root, 'Redo').disabled, false, 'and one forward');
    await drive.play(root, [{ click: '.nk-sign-tool[aria-label="Redo"]' }]);
    assert.equal(paths(root).length, 2, 'redone after the new props');
    await pad.unmount();
}

export async function checkSignatureNewInk(drive) {
    const pad = await drive.mount('SignaturePad', { ink: 'black', nib: 'medium' });
    const root = pad.current();
    const from = motion().calls.length;
    await pad.update({ ink: 'violet', nib: 'fine' });
    await drive.pause(30);
    assert.equal(checked(root, 'Ink color'), 'Violet', 'the new ink, picked');
    assert.equal(checked(root, 'Nib width'), 'Fine', 'the new nib, picked');
    assert.equal(said(root), '', 'unannounced');
    assert.deepEqual(motion().record(from).map((call) => call.on), ['span.nk-sign-glide', 'span.nk-sign-glide'], 'both glides move');
    await drive.play(root, [BOX, ...signatureStroke(LINE)]);
    assert.equal(paths(root)[0].getAttribute('data-ink'), 'violet', 'drawn in it');

    // A click picks another; the same props again change nothing.
    await drive.play(root, [{ click: '.nk-sign-swatch[aria-label="Blue"]' }]);
    await pad.update({ ink: 'violet', nib: 'fine' });
    assert.equal(checked(root, 'Ink color'), 'Blue', "the user's pick kept while the prop stays");
    await pad.update({ ink: 'black', nib: 'fine' });
    assert.equal(checked(root, 'Ink color'), 'Black', 'a new prop picks again');
    await pad.update({ ink: 'red', nib: 'fine' });
    assert.equal(checked(root, 'Ink color'), 'Black', 'an unknown ink is black: nothing new');
    await pad.unmount();
}

export async function checkSignatureDisabledLater(drive) {
    const pad = await drive.mount('SignaturePad', {});
    const root = pad.current();
    await drive.play(root, [BOX, ...signatureStroke(LINE)]);
    await pad.update({ disabled: true });
    assert.equal(root.getAttribute('data-disabled'), '');
    assert.equal(root.querySelector(PAD).getAttribute('tabindex'), '-1');
    await drive.play(root, [...signatureStroke(ARC, { t: 400 }), { key: 'Delete', on: PAD }, { click: '.nk-sign-tool[aria-label="Clear"]' }, { click: '.nk-sign-tool[aria-label="Replay"]' }]);
    assert.equal(paths(root).length, 1, 'nothing drawn, cleared or replayed');
    assert.equal(root.classList.contains('is-signed'), true);
    await pad.update({ disabled: false });
    assert.equal(root.hasAttribute('data-disabled'), false);
    assert.equal(root.querySelector(PAD).getAttribute('tabindex'), '0');
    await drive.play(root, signatureStroke(ARC, { t: 800 }));
    assert.equal(paths(root).length, 2, 'drawn again');
    await pad.unmount();
}

export async function checkSignatureHeard(drive) {
    const values = [];
    const changes = [];
    const pad = await drive.mount('SignaturePad', { ...drive.model('', values), ...drive.hooks(changes) });
    const root = pad.current();
    await drive.play(root, [BOX, ...signatureStroke(LINE), ...signatureStroke(ARC, { t: 400 }), { click: '.nk-sign-tool[aria-label="Undo"]' }, { click: '.nk-sign-tool[aria-label="Clear"]' }, { finish: 'motion' }]);
    assert.equal(values.length, 4, 'each change: two strokes, undo, clear');
    assert.ok(values[0].startsWith('<svg') && values[1].length > values[0].length);
    assert.equal(values[2], values[0], 'undone: the first again');
    assert.equal(values[3], '', 'cleared: nothing');
    assert.deepEqual(changes.map((detail) => [detail.svg === values[changes.indexOf(detail)], detail.strokes.length]), [[true, 1], [true, 2], [true, 1], [true, 0]]);
    assert.deepEqual(Object.keys(changes[0].strokes[0]), ['color', 'width', 'points']);
    await pad.unmount();
}

export async function checkSignatureUnmount(drive) {
    // Mid-stroke: the page's pointer no longer heard.
    let values = [];
    let pad = await drive.mount('SignaturePad', drive.model('', values));
    await drive.play(pad.current(), [BOX, ...signatureStroke(LINE).slice(0, 3)]);
    await pad.unmount();
    const window = globalThis.window;
    window.dispatchEvent(new window.PointerEvent('pointermove', { clientX: 400, clientY: 100 }));
    window.dispatchEvent(new window.PointerEvent('pointerup', { clientX: 400, clientY: 100 }));
    await drive.pause(30);
    assert.deepEqual(values, [], 'mid-stroke: nothing heard');

    // Mid-wipe: the wipe's end does nothing.
    values = [];
    pad = await drive.mount('SignaturePad', drive.model('', values));
    await drive.play(pad.current(), [BOX, ...signatureStroke(LINE), { click: '.nk-sign-tool[aria-label="Clear"]' }]);
    assert.equal(values.length, 1);
    await pad.unmount();
    motion().finish('motion');
    await drive.pause(30);
    assert.equal(values.length, 1, 'mid-wipe: not cleared once taken away');

    // Mid-replay: no frame asked for once taken away.
    motion().manual(true, null, { now: true });
    pad = await drive.mount('SignaturePad', {});
    await drive.play(pad.current(), [BOX, ...signatureStroke(LINE), { click: '.nk-sign-tool[aria-label="Replay"]' }, { tick: 3 }]);
    assert.equal(await motion().tick(1), true, 'replaying');
    await pad.unmount();
    assert.equal(await motion().tick(1), false, 'mid-replay: its frames stopped');
    motion().manual(false);
}
