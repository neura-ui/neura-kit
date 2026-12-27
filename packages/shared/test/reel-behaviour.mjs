import assert from 'node:assert/strict';

/**
 * The date reel's behaviour that the Blade states cannot show (a value from the app, today,
 * new props) or where the components part from the view on purpose (shared/src/date-reel.ts),
 * for React and Vue alike: `drive` mounts a component, presses its keys and updates it.
 */

const TODAY = '2026-12-20';
const BASE = { today: TODAY, paused: true };

const summary = (root) => root.querySelector('.nk-reel-summary').textContent;
const hidden = (root) => root.querySelector('input[type=hidden]').value;
const reels = (root) => [...root.querySelectorAll('.nk-reel-stage > .nk-reel')].map((reel) => reel.getAttribute('data-reel'));
const reel = (root, id) => root.querySelector(`[data-reel=${id}]`);
const chips = (root) => [...root.querySelectorAll('.nk-reel-chip')].map((chip) => chip.textContent);
/** The entries one sees on a reel: drawn, and not faded out. */
const seen = (root, id) => [...reel(root, id).querySelectorAll('.nk-reel-item')].filter((node) => parseFloat(node.style.opacity) > 0).map((node) => node.textContent);
const pad = (n) => String(n).padStart(2, '0');
const localDay = (days) => {
    const now = new Date();
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
    return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
};

/** The page's ears, for one test. */
function listen(document) {
    const events = [];
    const hear = (event) => events.push(`${event.type}: ${event.detail.value}`);
    for (const name of ['date-reel-change', 'date-reel-confirm']) document.addEventListener(name, hear);
    return { events, stop: () => ['date-reel-change', 'date-reel-confirm'].forEach((name) => document.removeEventListener(name, hear)) };
}

/** The app's value turns the reels at mount and each time it changes; the app does not hear it back. */
export async function checkReelFromApp(drive) {
    const heard = [];
    const hear = (next) => heard.push(next);
    const page = listen(globalThis.document);
    try {
        const box = await drive.mount('DateReel', { ...BASE, ...drive.model('2026-12-24T18:30', hear) });
        const root = box.current();
        assert.equal(summary(root), 'In 4 days at 6:30 PM');
        assert.equal(hidden(root), '2026-12-24T18:30');
        await box.update({ ...BASE, ...drive.model('2026-12-25T09:15', hear) });
        assert.equal(summary(box.current()), 'In 5 days at 9:15 AM', 'the new value on the reels');
        assert.equal(hidden(box.current()), '2026-12-25T09:15', 'and in the hidden input');
        assert.equal(reel(box.current(), 'hour').getAttribute('aria-valuetext'), '9');
        assert.equal(reel(box.current(), 'period').getAttribute('aria-valuetext'), 'AM');
        assert.deepEqual(heard, [], 'not heard back');
        assert.deepEqual(page.events, [], 'no event for it');

        await drive.key(reel(box.current(), 'hour'), 'ArrowDown');
        assert.deepEqual(heard, ['2026-12-25T10:15'], 'a gesture after it, from the new value');
        await box.update({ ...BASE, ...drive.model(heard[0], hear) });
        assert.equal(heard.length, 1, 'its own value handed back is not heard again');

        await box.update({ ...BASE, ...drive.model('2026-12-26', hear) });
        assert.equal(hidden(box.current()), '2026-12-26T00:00', 'a day alone: its midnight');
        await box.update({ ...BASE, ...drive.model('2026-12-26T09:17', hear) });
        assert.equal(summary(box.current()), 'In 6 days at 9:15 AM', 'a minute off the step: the nearest the reel holds');
        assert.equal(hidden(box.current()), '2026-12-26T09:15');
        await box.update({ ...BASE, ...drive.model('soon', hear) });
        assert.equal(hidden(box.current()), '2026-12-26T09:15', 'what is not a date leaves it as it is');
        await box.update({ ...BASE, ...drive.model(null, hear) });
        assert.equal(hidden(box.current()), '2026-12-26T09:15', 'and so does none');
        assert.equal(heard.length, 1, 'none of them heard back');
        assert.deepEqual(page.events, ['date-reel-change: 2026-12-25T10:15'], 'the one gesture sent');

        // A value from the app while a reel is held: the release is the user's, and heard.
        const hour = reel(box.current(), 'hour');
        hour.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, width: 60, height: 180, right: 60, bottom: 180, toJSON() {} });
        await drive.pointer(hour, 'pointerdown', 100);
        await drive.pointer(hour, 'pointermove', 64);
        await box.update({ ...BASE, ...drive.model('2026-12-27T09:15', hear) });
        assert.equal(summary(box.current()), 'In 7 days at 9:15 AM', 'the held reel taken to it too');
        await drive.pointer(reel(box.current(), 'hour'), 'pointermove', 28);
        await drive.pointer(reel(box.current(), 'hour'), 'pointerup', 28);
        await drive.pause(50);
        assert.deepEqual(heard.slice(1), ['2026-12-27T10:15'], 'the hour the user let go of, on the new day');
    } finally {
        page.stop();
    }
}

/** With no today, today is the browser's: the view's script takes a day of its own. */
export async function checkReelToday(drive) {
    const box = await drive.mount('DateReel', { paused: true });
    assert.equal(hidden(box.current()), `${localDay(1)}T09:00`, "tomorrow at nine, the browser's tomorrow");
    assert.equal(summary(box.current()), 'Tomorrow at 9:00 AM');
    assert.equal(reel(box.current(), 'day').getAttribute('aria-valuetext'), 'Tomorrow');
    await drive.key(reel(box.current(), 'day'), 'ArrowUp');
    assert.equal(hidden(box.current()), `${localDay(0)}T09:00`);
    assert.equal(summary(box.current()), 'Today at 9:00 AM');
}

/** New settings build the reels again, keeping their value; once, however the framework mounts. */
export async function checkReelNewProps(drive) {
    const props = { ...BASE, defaultValue: '2026-12-24T18:30' };
    const box = await drive.mount('DateReel', props);
    const once = (root) => {
        assert.equal(root.querySelectorAll('.nk-reel-lens').length, 1, 'one lens');
        assert.equal(root.querySelectorAll('.nk-reel-stage > .nk-reel').length, reels(root).length);
    };
    assert.deepEqual(reels(box.current()), ['day', 'hour', 'minute', 'period']);
    once(box.current());
    await drive.key(reel(box.current(), 'minute'), 'ArrowDown');
    assert.equal(hidden(box.current()), '2026-12-24T18:35', 'its own value, before new settings');

    await box.update({ ...props, hourCycle: 24 });
    assert.deepEqual(reels(box.current()), ['day', 'hour', 'minute'], '24 hours: no AM or PM');
    assert.equal(summary(box.current()), 'In 4 days at 18:35', 'the value kept');
    once(box.current());

    await box.update({ ...props, hourCycle: 24, mode: 'time' });
    assert.deepEqual(reels(box.current()), ['hour', 'minute']);
    assert.equal(summary(box.current()), '18:35');

    // The time alone is on the reels, on today's day, as the view's script reads it.
    assert.equal(hidden(box.current()), '2026-12-20T18:35', "today's, at its time");
    await box.update({ ...props, mode: 'date' });
    assert.deepEqual(reels(box.current()), ['month', 'date', 'year']);
    assert.equal(summary(box.current()), 'December 20, 2026', 'that day kept');

    await box.update({ ...props, minuteStep: 15, title: 'Ship it', confirm: true, presets: [{ label: 'Soon', value: '2026-12-21 08:00' }] });
    assert.deepEqual(reels(box.current()), ['day', 'hour', 'minute', 'period']);
    assert.equal(reel(box.current(), 'minute').getAttribute('aria-valuemax'), '3', 'quarter hours');
    assert.equal(box.current().querySelector('.nk-reel-title').textContent, 'Ship it');
    assert.notEqual(box.current().querySelector('.nk-reel-confirm').style.display, 'none', 'the confirm button shown');
    assert.deepEqual(chips(box.current()), ['Soon'], 'the new quick picks');
    once(box.current());

    await box.update({ ...props, label: 'When', min: '2026-12-22', max: '2026-12-23' });
    assert.equal(box.current().querySelector('.nk-reel-stage').getAttribute('aria-label'), 'When');
    assert.equal(reel(box.current(), 'day').getAttribute('aria-valuemax'), '1', 'two days to pick from');
}

/** The entrance plays once: new settings build the reels again without it. */
export async function checkReelIntroOnce(drive) {
    const box = await drive.mount('DateReel', { today: TODAY, defaultValue: '2026-12-24T18:30' });
    const met = new Set();
    for (let i = 0; i < 15; i++) {
        await drive.pause(10);
        met.add(reel(box.current(), 'day').getAttribute('aria-valuenow'));
    }
    assert.ok([...met].some((now) => now !== '34'), 'in view, the reels play their entrance');
    await drive.still();
    assert.equal(summary(box.current()), 'In 4 days at 6:30 PM', 'at rest after its entrance');
    const still = async (why) => {
        for (let i = 0; i < 8; i++) {
            await drive.pause(20);
            assert.equal(reel(box.current(), 'day').getAttribute('aria-valuenow'), '34', why);
            assert.equal(reel(box.current(), 'hour').getAttribute('aria-valuenow'), '6', why);
            assert.equal(summary(box.current()), 'In 4 days at 6:30 PM', why);
        }
    };
    await drive.view(false);
    await drive.view(true);
    await still('back in view: the reels still');
    await box.update({ today: TODAY, defaultValue: '2026-12-24T18:30', title: 'Ship it' });
    await still('new settings: the reels still');
}

/** Quick picks with the same label are each drawn; the view keys them by label, and draws one. */
export async function checkReelLikePresets(drive) {
    const presets = [
        { label: 'Soon', value: '2026-12-21 08:00' },
        { label: 'Soon', value: '2026-12-22 08:15' },
    ];
    const heard = [];
    const box = await drive.mount('DateReel', { ...BASE, presets, ...drive.model('2026-12-24T18:30', (next) => heard.push(next)) });
    assert.deepEqual(chips(box.current()), ['Soon', 'Soon']);
    await drive.click(box.current().querySelectorAll('.nk-reel-chip')[1]);
    // Each reel on a timer, as the view's script spins them.
    await drive.pause(50);
    assert.equal(hidden(box.current()), '2026-12-22T08:15', 'the second one, picked');
    assert.deepEqual(heard, ['2026-12-22T08:15'], 'heard once, not reel by reel');
    assert.deepEqual(
        [...box.current().querySelectorAll('.nk-reel-chip')].map((chip) => chip.getAttribute('aria-pressed')),
        ['false', 'true'],
    );
}

/** An entry that went past a reel's end and comes back is drawn again: the view's script draws it empty. */
export async function checkReelEntriesBack(drive) {
    const box = await drive.mount('DateReel', { ...BASE, defaultValue: '2026-12-24T18:30' });
    const period = reel(box.current(), 'period');
    assert.deepEqual(seen(box.current(), 'period'), ['AM'], 'at PM, AM above it');
    await drive.key(period, 'ArrowUp');
    assert.deepEqual(seen(box.current(), 'period'), ['PM'], 'at AM, PM below it');
    await drive.key(period, 'ArrowDown');
    await drive.key(period, 'ArrowUp');
    assert.deepEqual(seen(box.current(), 'period'), ['PM'], 'and again, after two turns');
    const hour = reel(box.current(), 'hour');
    await drive.key(hour, 'End');
    await drive.key(hour, 'ArrowUp');
    await drive.key(hour, 'ArrowUp');
    await drive.key(hour, 'ArrowDown');
    await drive.key(hour, 'ArrowUp');
    assert.deepEqual(seen(box.current(), 'hour'), ['6', '7', '8', '10', '11'], 'the last hours, there each time');
}

/** A spin the tab hides is stopped where it was going, and that value is the reel's. */
export async function checkReelHiddenSpin(drive) {
    const heard = [];
    const page = listen(globalThis.document);
    try {
        const box = await drive.mount('DateReel', { today: TODAY, intro: false, ...drive.model('2026-12-24T21:30', (next) => heard.push(next)) });
        await drive.key(reel(box.current(), 'hour'), 'ArrowDown');
        await drive.hide(true);
        assert.equal(summary(box.current()), 'In 4 days at 10:30 PM');
        assert.equal(hidden(box.current()), '2026-12-24T22:30', 'the form holds what the reels show');
        assert.deepEqual(heard, ['2026-12-24T22:30'], 'and the app hears it');
        assert.deepEqual(page.events, ['date-reel-change: 2026-12-24T22:30']);
        await drive.hide(false);
        await drive.pause(300);
        assert.deepEqual(heard, ['2026-12-24T22:30'], 'once');
    } finally {
        page.stop();
        await drive.hide(false);
    }
}

/** A date from long ago, or far ahead, is kept where the app sets no limit: at mount, and given later. */
export async function checkReelFarValues(drive) {
    const heard = [];
    const box = await drive.mount('DateReel', { today: TODAY, ...drive.model('2026-09-03T10:00', (next) => heard.push(next)) });
    const held = () => box.current().querySelector('input[type=hidden]').value;
    await drive.still();
    assert.equal(held(), '2026-09-03T10:00');
    for (const far of ['2025-02-28T08:15', '2028-02-29T08:15']) {
        await box.update({ today: TODAY, ...drive.model(far, (next) => heard.push(next)) });
        await drive.still();
        assert.equal(held(), far);
    }
    assert.deepEqual(heard, []);
    await box.unmount();
}

/**
 * A value the reels cannot hold (off the step, past an end), at mount: drawn as near as they hold
 * it and not sent back, after the entrance or with the tab hidden; the user's first gesture is.
 */
export async function checkReelQuietMount(drive) {
    const heard = [];
    const page = listen(globalThis.document);
    try {
        for (const [given, near] of [
            ['2026-12-24T18:32', '2026-12-24T18:30'],
            ['2026-12-01T10:00', '2026-12-18T10:00'],
        ]) {
            const box = await drive.mount('DateReel', { today: TODAY, min: '2026-12-18', ...drive.model(given, (next) => heard.push(next)) });
            await drive.still();
            assert.equal(hidden(box.current()), near, `${given}: the nearest the reels hold, in the form`);
            await drive.hide(true);
            await drive.hide(false);
            await drive.still();
            assert.deepEqual(heard, [], `${given}: not sent back`);
            assert.deepEqual(page.events, [], `${given}: no event`);
            await box.unmount();
        }
        const box = await drive.mount('DateReel', { ...BASE, min: '2026-12-18', ...drive.model('2026-12-24T18:32', (next) => heard.push(next)) });
        assert.equal(hidden(box.current()), '2026-12-24T18:30', 'paused: the nearest in the form at once');
        await drive.key(reel(box.current(), 'minute'), 'ArrowDown');
        assert.deepEqual(heard, ['2026-12-24T18:35'], 'the first gesture heard');
        await box.unmount();
    } finally {
        page.stop();
        await drive.hide(false);
    }
}

/**
 * New words around the reels (title, confirm button, quick picks, name) leave the reels as they
 * are: their focus, and a quick pick on its way. A setting that shapes them gives the focus back.
 */
export async function checkReelWords(drive) {
    const props = { ...BASE, defaultValue: '2026-12-24T18:30' };
    const box = await drive.mount('DateReel', props);
    const hour = reel(box.current(), 'hour');
    hour.focus();
    const soon = [{ label: 'Soon', value: '2026-12-21 08:00' }];
    await box.update({ ...props, title: 'Ship it', confirm: true, label: 'When', presets: soon });
    assert.equal(reel(box.current(), 'hour'), hour, 'the same reels');
    assert.equal(globalThis.document.activeElement, hour, 'the focus kept');
    assert.equal(box.current().querySelector('.nk-reel-title').textContent, 'Ship it');
    assert.notEqual(box.current().querySelector('.nk-reel-confirm').style.display, 'none');
    assert.equal(box.current().querySelector('.nk-reel-stage').getAttribute('aria-label'), 'When');
    assert.deepEqual(chips(box.current()), ['Soon']);

    // A quick pick turns each reel on a timer: a new title before they are done stops none.
    await drive.click(box.current().querySelector('.nk-reel-chip'));
    await box.update({ ...props, title: 'Soon it is', confirm: true, label: 'When', presets: soon });
    await drive.pause(50);
    assert.equal(hidden(box.current()), '2026-12-21T08:00', 'the quick pick, whole');
    assert.equal(box.current().querySelector('.nk-reel-chip').getAttribute('aria-pressed'), 'true');

    reel(box.current(), 'minute').focus();
    await box.update({ ...props, title: 'Soon it is', confirm: true, label: 'When', presets: soon, minuteStep: 15 });
    assert.notEqual(reel(box.current(), 'hour'), hour, 'built again for a new step');
    assert.equal(globalThis.document.activeElement, reel(box.current(), 'minute'), 'the focus given back');
}

/** Taken away mid-spin: no frame left asked for. */
export async function checkReelUnmount(drive) {
    const box = await drive.mount('DateReel', { today: TODAY, intro: false, defaultValue: '2026-12-24T21:30' });
    await drive.key(reel(box.current(), 'hour'), 'ArrowDown');
    assert.ok(drive.moving(), 'spinning');
    await box.unmount();
    await drive.pause(40);
    assert.equal(drive.moving(), false, 'stopped once taken away');
}

/** The confirm button: the callback with the value, and nothing left running once taken away. */
export async function checkReelConfirm(drive) {
    const confirmed = [];
    const page = listen(globalThis.document);
    try {
        const box = await drive.mount('DateReel', { ...BASE, defaultValue: '2026-12-24T18:30', confirm: true, onConfirm: (value) => confirmed.push(value) });
        await drive.click(box.current().querySelector('.nk-reel-confirm'));
        assert.deepEqual(confirmed, ['2026-12-24T18:30']);
        assert.deepEqual(page.events, ['date-reel-confirm: 2026-12-24T18:30']);
        assert.equal(box.current().querySelector('.nk-reel-confirm').disabled, true, 'pending');
        await box.unmount();
        await drive.pause(1800);
    } finally {
        page.stop();
    }
}
