import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { act, cleanup, errors, h, kit, render, teardown } from './support/dom.mjs';
import { likeABrowser, play, stubMedia } from '../../shared/test/live.mjs';
import { checkFormState, formCase, formStates, listen } from '../../shared/test/forms.mjs';
import * as behaviour from '../../shared/test/form-behaviour.mjs';

/**
 * The form widgets against the Blade views as Alpine runs them (tests/fixtures/form-states.json,
 * from tests/js/parity/form-states.test.ts): each state drawn from its described case, played,
 * then checked (shared/test/forms.mjs).
 */

const media = stubMedia(window);
likeABrowser(window);
const COMPONENTS = { 'number-field': kit.NumberField, 'time-dial': kit.TimeDial };
const heard = listen(window);
const react = ({ class: className, ...props }) => (className === undefined ? props : { ...props, className });
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(async () => {
    document.activeElement?.blur?.();
    await cleanup();
    media.reset();
});
after(teardown);

for (const state of formStates()) {
    test(`form: ${state.name}`, async () => {
        media.reset({ reduced: !!state.reduced });
        heard.length = 0;
        const { entry, props } = formCase(state.case);
        const { host } = await render(h(COMPONENTS[entry.component], react(props)));
        await pause(20);
        await play(host.firstElementChild, state.steps, { wrap: (fn) => act(fn), wait: (ms) => act(() => pause(ms)) });
        await act(() => pause(10));
        checkFormState(state, host.firstElementChild, [...heard]);
    });
}

const drive = {
    async mount(name, props) {
        const draw = (given) => h(kit[name], given);
        const { host, root, rerender } = await render(draw(props));
        await pause(20);
        return {
            current: () => host.firstElementChild,
            update: async (next) => {
                await rerender(draw(next));
                await act(() => pause(10));
            },
            unmount: () => act(async () => root.unmount()),
        };
    },
    key: async (el, name, more = {}) => {
        let event;
        await act(async () => {
            event = new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more });
            el.dispatchEvent(event);
        });
        return event;
    },
    type: (el, text) =>
        act(async () => {
            Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, text);
            el.dispatchEvent(new window.Event('input', { bubbles: true }));
        }),
    /** Typed in an input or a textarea. */
    write: (el, text) =>
        act(async () => {
            Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value').set.call(el, text);
            el.dispatchEvent(new window.Event('input', { bubbles: true }));
        }),
    pause: (ms) => act(() => pause(ms)),
    reduced: (on) => media.reset({ reduced: on }),
    press: (el) =>
        act(async () => {
            el.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerId: 1 }));
            el.dispatchEvent(new window.PointerEvent('pointerup', { bubbles: true, cancelable: true, button: 0, pointerId: 1 }));
        }),
    hold: (el) => act(async () => el.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, pointerId: 1 }))),
    click: (el) => act(async () => el.click()),
    /** A pointer event at a place and a time (the time dial's coast reads both). */
    pointer: (el, type, { x = 0, y = 0, timeStamp = 0 } = {}) =>
        act(async () => {
            const event = new window.PointerEvent(type, { bubbles: true, cancelable: true, button: 0, pointerId: 1, pointerType: 'mouse', clientX: x, clientY: y });
            Object.defineProperty(event, 'timeStamp', { value: timeStamp });
            el.dispatchEvent(event);
        }),
    /** The value as the app gives it. */
    model: (value, heard) => ({ value, onChange: heard }),
};
const behave = (name, check) => test(name, () => check(drive));

behave("number: the app's value reaches the field, kept to its limits", behaviour.checkNumberFromApp);
behave('number: the user\'s changes reach onChange, never the app\'s own', behaviour.checkNumberOnChange);
behave('number: new limits and words reach the field', behaviour.checkNumberNewProps);
behave('number: the timers and frames stop with it', behaviour.checkNumberUnmount);
behave('fields: their form set back', behaviour.checkFormBack);
behave("number: the app's value while typing leaves the draft", behaviour.checkNumberAppWhileTyping);
behave('number: the digits roll, blurred and faded by their distance', behaviour.checkNumberRolls);
behave("time: the app's value reaches the dial and its hidden input", behaviour.checkTimeDialFromApp);
behave('time: the value reaches the app when it changes, the events each time', behaviour.checkTimeDialOnChange);
behave('time: new cities, limits and hours reach the dial', behaviour.checkTimeDialNewProps);
behave('time: a quick drag coasts on', behaviour.checkTimeDialCoast);
behave("time: the home city's pin stays hidden", behaviour.checkTimeDialHomePin);

test('no errors or React warnings', () => {
    assert.deepEqual(errors, []);
});
