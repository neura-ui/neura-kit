import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, mount, settle } from '../support/alpine-dom.ts';
import { blade, wait } from '../support/calendar-states.ts';
import { CALENDAR_NEXT, CALENDAR_PREVIOUS } from '../../../packages/shared/test/calendars.mjs';

/**
 * What the Blade calendar's states (calendar-states.ts) don't hold: what it leaves behind once
 * gone, and what its arrows say of themselves.
 */

async function draw(html: string) {
    const root = await mount(html);
    await wait(40);
    await settle();
    return root;
}

test('its ResizeObserver and what it listens to on the window go with the calendar', async () => {
    const live = new Set();
    const listening: string[] = [];
    const { addEventListener: add, removeEventListener: remove } = window;
    window.addEventListener = function (this: Window, type: string, ...rest: any[]) {
        if (type.startsWith('pointer')) listening.push(type);
        return (add as any).call(this, type, ...rest);
    } as any;
    window.removeEventListener = function (this: Window, type: string, ...rest: any[]) {
        if (listening.includes(type)) listening.splice(listening.indexOf(type), 1);
        return (remove as any).call(this, type, ...rest);
    } as any;
    const Observer = globalThis.ResizeObserver;
    (globalThis as any).ResizeObserver = class extends Observer {
        constructor(callback: ResizeObserverCallback) {
            super(callback);
            live.add(this);
        }
        disconnect() {
            live.delete(this);
            super.disconnect();
        }
    };
    try {
        await draw(blade('calendar: default'));
        assert.equal(live.size, 1);
        assert.deepEqual(listening, ['pointerup', 'pointercancel']);
        await cleanup();
        await wait(20);
        assert.equal(live.size, 0, 'nothing observed');
        assert.deepEqual(listening, [], 'nothing heard');
    } finally {
        Object.assign(window, { addEventListener: add, removeEventListener: remove });
        globalThis.ResizeObserver = Observer;
    }
});

test('an arrow says when it is disabled, and when it is not', async () => {
    const calendar = await draw(blade('calendar: bounds'));
    const previous = calendar.querySelector(CALENDAR_PREVIOUS) as HTMLButtonElement;
    const next = calendar.querySelector(CALENDAR_NEXT) as HTMLButtonElement;
    assert.deepEqual([previous, next].map((arrow) => [arrow.disabled, arrow.getAttribute('aria-disabled')]), [[true, 'true'], [false, 'false']]);
    await cleanup();
});
