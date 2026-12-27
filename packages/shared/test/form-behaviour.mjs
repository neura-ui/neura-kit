import assert from 'node:assert/strict';

/**
 * What the form widgets do where they part from the Blade views on purpose, or where the
 * views have no state to compare: run by React and Vue with their own `drive` (mount, update,
 * key, type, press, hold, pause, reduced, model).
 */

const GUESTS = { label: 'Guests', min: 1, max: 5, suffixOne: ' guest', suffixMany: ' guests' };
const input = (root) => root.querySelector('.nk-num-input');
const now = (root) => input(root).getAttribute('aria-valuenow');

/** The app's value reaches the field (x-model), kept to min, max and the decimals, as the view's Livewire path keeps it. */
export async function checkNumberFromApp(drive) {
    const heard = [];
    const field = await drive.mount('NumberField', { ...GUESTS, ...drive.model(2, (value) => heard.push(value)) });
    assert.equal(now(field.current()), '2');
    await field.update({ ...GUESTS, ...drive.model(4, (value) => heard.push(value)) });
    assert.equal(now(field.current()), '4', 'the new value');
    assert.equal(input(field.current()).value, '4', 'in the input');
    assert.equal(field.current().querySelector('.nk-num-affix').textContent, ' guests');
    await field.update({ ...GUESTS, ...drive.model(9, (value) => heard.push(value)) });
    assert.equal(now(field.current()), '5', 'kept to its max');
    await field.update({ ...GUESTS, ...drive.model(1, (value) => heard.push(value)) });
    assert.equal(field.current().querySelector('.nk-num-affix').textContent, ' guest', 'the suffix for one');
    assert.deepEqual(heard, [], "the app's own value is not sent back");
    await field.update({ ...GUESTS, step: 0.5, ...drive.model(2.345, (value) => heard.push(value)) });
    assert.equal(now(field.current()), '2.3', "kept to the step's decimals");
}

/** The user's changes reach the app (onChange, v-model), each once. */
export async function checkNumberOnChange(drive) {
    const heard = [];
    const field = await drive.mount('NumberField', { ...GUESTS, ...drive.model(2, (value) => heard.push(value)) });
    await drive.key(input(field.current()), 'ArrowUp');
    assert.deepEqual(heard, [3]);
    await drive.type(input(field.current()), '19');
    assert.deepEqual(heard, [3], 'nothing while typing');
    await drive.key(input(field.current()), 'Enter');
    assert.deepEqual(heard, [3, 5], 'the typed value, kept to its max');
    await drive.key(input(field.current()), 'ArrowUp');
    assert.deepEqual(heard, [3, 5], 'a refusal changes nothing');
    await field.update({ ...GUESTS, ...drive.model(5, (value) => heard.push(value)) });
    assert.deepEqual(heard, [3, 5], 'the app given back its own value: nothing heard');
    await drive.press(field.current().querySelector('.nk-num-step'));
    assert.deepEqual(heard, [3, 5, 4], 'the minus pressed');
}

/** New limits, steps and words reach the field (the view reads them once). */
export async function checkNumberNewProps(drive) {
    const field = await drive.mount('NumberField', { ...GUESTS, defaultValue: 2 });
    await field.update({ ...GUESTS, label: 'Seats', max: 3, step: 2, defaultValue: 2 });
    await drive.key(input(field.current()), 'End');
    assert.equal(now(field.current()), '3', 'the new max');
    await drive.key(input(field.current()), 'ArrowDown');
    assert.equal(now(field.current()), '1', 'the new step');
    assert.equal(field.current().querySelector('.nk-num-step').getAttribute('aria-label'), 'Decrease Seats', 'the new label');
    assert.equal(field.current().querySelector('.nk-num-label').textContent, 'Seats');
    await field.update({ ...GUESTS, label: 'Seats', max: 3, step: 2, disabled: true, defaultValue: 2 });
    await drive.key(input(field.current()), 'ArrowUp');
    assert.equal(now(field.current()), '1', 'disabled: nothing');
}

/** Taken away while a stepper is held, the field steps no more. */
export async function checkNumberUnmount(drive) {
    drive.reduced(false);
    const heard = [];
    const field = await drive.mount('NumberField', { label: 'Price', step: 0.25, ...drive.model(1, (value) => heard.push(value)) });
    await drive.hold(field.current().querySelectorAll('.nk-num-step')[1]);
    assert.deepEqual(heard, [1.25]);
    await field.unmount();
    await drive.pause(900);
    assert.deepEqual(heard, [1.25], 'no step after it is gone');
}

/** The app's value while the user types: the draft stays in the input (the view's paint() leaves it). */
export async function checkNumberAppWhileTyping(drive) {
    const field = await drive.mount('NumberField', { ...GUESTS, ...drive.model(2, () => {}) });
    await drive.type(input(field.current()), '4');
    await field.update({ ...GUESTS, ...drive.model(3, () => {}) });
    assert.equal(now(field.current()), '3', 'the value the app gave');
    assert.equal(input(field.current()).value, '4', 'the draft kept');
}

/** The digits roll: between two values only those two show, each blurred and faded by its distance, as the script draws them. */
export async function checkNumberRolls(drive) {
    drive.reduced(false);
    const field = await drive.mount('NumberField', { label: 'Count', defaultValue: 5 });
    const glyphs = () => [...field.current().querySelectorAll('.nk-num-glyph')];
    await drive.key(input(field.current()), 'ArrowDown');
    await drive.pause(90);
    const moving = glyphs().filter((glyph) => glyph.style.visibility === 'visible');
    assert.deepEqual(moving.map((glyph) => glyph.textContent).sort(), ['4', '5'], 'only 4 and 5 show, rolling down');
    for (const glyph of moving) {
        const offset = Math.abs(parseFloat(/translateY\((-?[\d.e-]+)em\)/.exec(glyph.style.transform)[1]));
        assert.equal(glyph.style.opacity, String(Math.max(0, 1 - offset)), 'faded by its distance');
        assert.equal(glyph.style.filter, offset < 0.02 ? 'none' : `blur(${(offset * 4).toFixed(2)}px)`, 'blurred by its distance');
    }
    await drive.pause(500);
    assert.deepEqual(glyphs().filter((glyph) => glyph.style.visibility === 'visible').map((glyph) => glyph.textContent), ['4'], 'at rest on 4');
    assert.equal(field.current().querySelector('.nk-num-column').dataset.digit, '4');
}

const CITIES = [
    { id: 'par', name: 'Paris', code: 'PAR', offset: 60 },
    { id: 'nyc', name: 'New York', code: 'NYC', offset: -300 },
    { id: 'tyo', name: 'Tokyo', code: 'TYO', offset: 540 },
];
const stage = (root) => root.querySelector('.nk-dial-stage');
const minutes = (root) => root.querySelector('input[type=hidden]').value;

/** The app's value reaches the dial (x-model), and its hidden input too; the app does not hear it back. */
export async function checkTimeDialFromApp(drive) {
    const heard = [];
    const dial = await drive.mount('TimeDial', { cities: CITIES, name: 'at', ...drive.model(720, (value) => heard.push(value)) });
    assert.equal(stage(dial.current()).getAttribute('aria-valuetext'), 'Paris 1:00 PM');
    await dial.update({ cities: CITIES, name: 'at', ...drive.model(90, (value) => heard.push(value)) });
    assert.equal(stage(dial.current()).getAttribute('aria-valuetext'), 'Paris 2:30 AM', 'the new value');
    assert.equal(minutes(dial.current()), '90', 'in the hidden input');
    assert.deepEqual(heard, []);
    await drive.key(stage(dial.current()), 'ArrowRight');
    assert.deepEqual(heard, [105], 'the next step from it');
}

/** The value reaches the app when it changes; the view's events go out each time, as it sends them. */
export async function checkTimeDialOnChange(drive) {
    const heard = [];
    const homes = [];
    const events = [];
    const dial = await drive.mount('TimeDial', { cities: CITIES, max: 735, onHomeChange: (detail) => homes.push(detail), ...drive.model(720, (value) => heard.push(value)) });
    const root = dial.current();
    root.addEventListener('time-dial-change', (event) => events.push(event.detail.value));
    await drive.key(stage(root), 'ArrowUp');
    await drive.key(stage(root), 'ArrowUp');
    assert.deepEqual(heard, [735], 'once: at its max the value stays');
    assert.deepEqual(events, [735, 735], 'the event each time');
    await drive.click(root.querySelectorAll('.nk-dial-row')[2]);
    assert.deepEqual(homes, [{ value: 735, homeId: 'tyo' }]);
    assert.equal(stage(root).getAttribute('aria-valuetext'), 'Tokyo 9:15 PM');
}

/** New cities, limits and hours reach the dial (the view reads them once); the home stays while it is listed. */
export async function checkTimeDialNewProps(drive) {
    const dial = await drive.mount('TimeDial', { cities: CITIES, defaultValue: 720 });
    await drive.click(dial.current().querySelectorAll('.nk-dial-row')[1]);
    await dial.update({ cities: [...CITIES, { id: 'syd', name: 'Sydney', code: 'syd', offset: 600 }], defaultValue: 720, max: 750, hourCycle: 24 });
    const root = dial.current();
    assert.deepEqual([...root.querySelectorAll('.nk-dial-name')].map((name) => name.textContent), ['Paris', 'New York', 'Tokyo', 'Sydney']);
    assert.equal(root.querySelectorAll('.nk-dial-pin')[3].textContent, 'SYD', 'its code in capitals');
    assert.equal(stage(root).getAttribute('aria-valuetext'), 'New York 07:00', 'New York still home, on 24 hours');
    await drive.key(stage(root), 'PageUp');
    assert.equal(stage(root).getAttribute('aria-valuetext'), 'New York 07:30', 'the new max');
    await dial.update({ cities: CITIES.slice(0, 1), defaultValue: 720 });
    assert.equal(stage(dial.current()).getAttribute('aria-valuetext'), 'Paris 1:30 PM', 'New York gone: the first city');
    assert.equal(dial.current().querySelector('.nk-dial-row').getAttribute('aria-pressed'), 'true', 'Paris pressed, home now');
}

/** A quick drag coasts on when let go, up to three hours (the script reads the events' timestamps). */
export async function checkTimeDialCoast(drive) {
    drive.reduced(false);
    const heard = [];
    const dial = await drive.mount('TimeDial', { cities: CITIES, ...drive.model(0, (value) => heard.push(value)) });
    const root = dial.current();
    await drive.pointer(stage(root), 'pointerdown', { x: 0, y: -100, timeStamp: 1000 });
    assert.equal(minutes(root), '660', 'noon in Paris');
    await drive.pointer(stage(root), 'pointermove', { x: 100, y: -3, timeStamp: 1016 });
    assert.ok(root.classList.contains('is-dragging'));
    assert.equal(minutes(root), '1020');
    await drive.pointer(stage(root), 'pointerup', { x: 100, y: -3, timeStamp: 1020 });
    assert.equal(minutes(root), '1200', 'three hours on');
    assert.ok(!root.classList.contains('is-dragging'));
    assert.deepEqual(heard, [660, 1020, 1200]);
    assert.match(root.querySelector('.nk-time-dial-status').textContent, /^Paris 9:00 PM\. New York 3:00 PM\. Tokyo 5:00 AM, next day\. 1 of 3 offices at work$/);
    // A slow one: ten minutes in 10 ms (counted as 16) coasts on 137.5 minutes.
    await drive.pointer(stage(root), 'pointerdown', { x: 0, y: -100, timeStamp: 2000 });
    const rad = ((10 / 1440) * 360 - 90) * (Math.PI / 180);
    await drive.pointer(stage(root), 'pointermove', { x: 100 * Math.cos(rad), y: 100 * Math.sin(rad), timeStamp: 2010 });
    assert.equal(minutes(root), '675');
    await drive.pointer(stage(root), 'pointerup', { x: 100 * Math.cos(rad), y: 100 * Math.sin(rad), timeStamp: 2012 });
    assert.equal(minutes(root), '810', 'about two hours and a quarter on');
}

/** The home city's pin stays hidden under the cursor once the value moves, as in Blade. */
export async function checkTimeDialHomePin(drive) {
    const dial = await drive.mount('TimeDial', { cities: CITIES, defaultValue: 720 });
    const shown = () => [...dial.current().querySelectorAll('.nk-dial-pin')].filter((pin) => pin.style.display !== 'none').map((pin) => pin.textContent);
    assert.deepEqual(shown(), ['NYC', 'TYO']);
    await drive.key(stage(dial.current()), 'ArrowRight');
    assert.deepEqual(shown(), ['NYC', 'TYO'], 'Paris, home, still hidden');
    await drive.click(dial.current().querySelectorAll('.nk-dial-row')[2]);
    await drive.key(stage(dial.current()), 'ArrowRight');
    assert.deepEqual(shown(), ['PAR', 'NYC'], 'Tokyo, home now, hidden');
}

const PEOPLE = [{ id: 'u1', name: 'Ada' }];
/** [the component, its props, the value it begins with, what is typed in it, what it posts then, at first] */
const FIELDS = [
    ['NumberField', { label: 'Guests', name: 'f', max: 20 }, 2, '9', 'f=9', 'f=2', '2'],
    ['ColorPicker', { name: 'f' }, '#ff0000', '#00ff00', 'f=#00ff00', 'f=#ff0000', '#FF0000'],
    ['PhoneInput', { name: 'f', defaultCountry: 'FR' }, '+33612345678', '799887766', 'f=+33799887766', 'f=+33612345678', '6 12 34 56 78'],
    ['MentionInput', { name: 'f', people: PEOPLE, mentions: [{ id: 'u1', kind: 'person', label: 'Ada', start: 3, end: 7 }] }, 'Hi @Ada', 'Bye', 'f=Bye&f_mentions=Bye', 'f=Hi @Ada&f_mentions=Hi <@u1>', 'Hi @Ada'],
];
const posted = (form) => [...form.querySelectorAll('[name]')].map((field) => `${field.name}=${field.value}`).sort().join('&');

/** A form set back: each field shows again what it posts, the value it began with, or the app's. */
export async function checkFormBack(drive) {
    for (const [name, props, first, typed, sent, back, shown] of FIELDS) {
        for (const held of [false, true]) {
            const heard = [];
            const box = await drive.mount(name, { ...props, ...(held ? drive.model(first, (value) => heard.push(value)) : { defaultValue: first }) });
            const host = box.current().parentElement;
            const form = document.createElement('form');
            host.before(form);
            form.append(host);
            const field = form.querySelector('.nk-num-input, textarea, input[data-slot=control], input[type=tel]');
            await drive.write(field, typed);
            if (name === 'NumberField') await drive.key(field, 'Enter');
            assert.equal(posted(form), sent, `${name}: typed`);
            const told = heard.length;
            // The app takes what is typed: it is its value that comes back.
            if (held) await box.update({ ...props, ...drive.model(heard.at(-1), (value) => heard.push(value)) });
            const kept = held ? [posted(form), field.value] : [back, shown];
            form.reset();
            await drive.pause(30);
            assert.deepEqual([posted(form), field.value], kept, `${name}, ${held ? "the app's" : 'its own'}: set back`);
            assert.equal(heard.length, told, `${name}: the app hears nothing of it`);
            await box.unmount();
            form.remove();
        }
    }
}
