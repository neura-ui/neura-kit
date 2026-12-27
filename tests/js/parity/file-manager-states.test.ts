import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import '../support/transform-ts.mjs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { likeABrowser, stubMotion, widePage } from '../../../packages/shared/test/live.mjs';
import { namedObjects, numbersAsText } from '../../../packages/shared/test/file-gestures.mjs';
import { BAR, FAB, FIELD, FILE_MANAGERS, FILE_MANAGER_EVENTS, LIST, LOOK, MENU, NOW, PICKER, TEXTS, TOUCH, branch, freezeManager, heard, hold, idNames, managerFocus, pack, playManager, row, tellWindow } from '../../../packages/shared/test/file-managers.mjs';

/**
 * The file manager (<neura::file-manager>, packages/laravel/resources/js/features/forms/file-manager.ts) as
 * Alpine runs it: each state of FILE_MANAGERS drawn from its case in tests/fixtures/markup.json,
 * then played. Recorded with the markup, the events, the drags and the focus, the clock held on
 * 13 May 2026. Frozen in tests/fixtures/file-manager-states.json (rewritten with
 * NEURA_KIT_UPDATE_FIXTURES=1); packages/{react,vue}/test/file-manager.test.mjs replay each state.
 */

const FIXTURE = new URL('../../fixtures/file-manager-states.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const en = JSON.parse(readFileSync(new URL('../../../packages/laravel/resources/lang/en.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

likeABrowser(window);
stubMotion(window);
widePage(window);
namedObjects(window);
numbersAsText(window);
(globalThis as any).fetch = (window as any).fetch = async (url: string) => (url in TEXTS ? new Response((TEXTS as any)[url]) : new Response('', { status: 404 }));
(window as any).NeuraKitPreloadedTranslations = { messages: en, locale: 'en' };
await import('../../../packages/laravel/resources/js/features/system/translations.ts');
await import('../../../packages/laravel/resources/js/features/forms/file-manager.ts');

let names = idNames();
const events: Array<[string, unknown]> = [];
for (const [name, mine] of Object.entries(FILE_MANAGER_EVENTS)) document.addEventListener(`file-manager:${name}`, (event: any) => events.push([mine, heard(event.detail, names.told)]));
start();
after(teardown);

const wait = async (ms: number) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await settle();
};

/** A page with the clock held, played, then read by `read`. */
async function played<T>(name: string, steps: unknown[], read: (root: HTMLElement, drags: string[]) => T | Promise<T>): Promise<T> {
    const real = Date.now;
    Date.now = () => NOW;
    names = idNames();
    events.length = 0;
    try {
        const root = await mount(blade(name));
        // Nothing but Alpine changes this page: its observer, taken off and put back around each
        // change over some 2500 nodes, is left off (a state takes a third of the time).
        (Alpine as any).stopObservingMutations();
        await wait(20);
        const drags = await playManager(root, steps, { wait, tell: tellWindow(window, names.ids) });
        return await read(root, drags);
    } finally {
        (document.activeElement as HTMLElement | null)?.blur?.();
        (Alpine as any).startObservingMutations();
        await cleanup();
        await wait(20);
        Date.now = real;
    }
}

test('the Blade file manager, as Alpine runs it, is frozen in file-manager-states.json', async () => {
    const states = [];
    for (const state of FILE_MANAGERS as any[]) {
        states.push(
            await played(state.case, state.steps, (root, drags) => ({
                ...state,
                html: names.told(freezeManager(root).outerHTML),
                events: JSON.parse(JSON.stringify(events)),
                drags,
                focus: managerFocus(root),
            })).catch((error: Error) => {
                throw new Error(`${state.name}: ${error.message}`);
            }),
        );
        assert.deepEqual(errors, [], state.name);
    }

    const json = pack(states);
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }
    assert.equal(json, readFileSync(FIXTURE, 'utf8'), 'file-manager-states.json is not what Blade draws: NEURA_KIT_UPDATE_FIXTURES=1 rewrites it');
});

// What the states do not say, the packages' own checks (packages/shared/test/file-manager-behaviour.mjs) on the view.

const LISTED = 'file manager: default';
const at = (root: HTMLElement, selector: string) => root.querySelector(selector) as HTMLElement;
const shut = (el: HTMLElement) => Boolean(el.closest('[style*="display: none"]'));

test('the viewer shut with its button gives the focus back to the list', async () => {
    await played(LISTED, [{ dblclick: row('sunset') }], async (root) => {
        at(root, `${LOOK} [aria-label="Close preview"]`).click();
        await wait(20);
        assert.ok(shut(at(root, LOOK)));
        assert.equal(document.activeElement, at(root, LIST));
        assert.deepEqual(errors, []);
    });
});

test('the box that ticks everything is half ticked when some are', async () => {
    await played(LISTED, [], async (root) => {
        const box = at(root, '[aria-label="Select all"]') as HTMLInputElement;
        const half = () => [box.indeterminate, box.checked];
        assert.deepEqual(half(), [false, false]);
        at(root, row('sunset')).click();
        await wait(10);
        assert.deepEqual(half(), [true, false]);
        assert.equal(box.hasAttribute('indeterminate'), false);
        await playManager(root, [{ key: 'a', on: LIST, ctrl: true }], { wait, tell: () => {} });
        assert.deepEqual(half(), [false, true]);
    });
});

test('how many are chosen is said', async () => {
    await played(LISTED, [{ click: row('sunset') }, { click: row('report'), ctrl: true }], (root) => assert.equal(at(root, ':scope > [aria-live=polite].sr-only').textContent, '2 items selected'));
});

test('choosing by touch, Move shows its folders at the foot of the files', async () => {
    const pickers = (root: HTMLElement) => ([...root.querySelectorAll(PICKER)] as HTMLElement[]).filter((el) => !shut(el));
    await played(LISTED, [...hold(row('report')), { click: `${TOUCH} [aria-label="Move"]` }], async (root) => {
        const [picker, ...others] = pickers(root);
        assert.deepEqual([others, picker.closest(BAR), picker.style.bottom], [[], null, '0.875rem']);
        await playManager(root, [{ click: `${TOUCH} [aria-label="Clear selection"]` }], { wait, tell: () => {} });
        assert.deepEqual(pickers(root), [], 'a click elsewhere shuts them');
        at(root, row('sunset')).click();
        await wait(20);
        assert.deepEqual(pickers(root), [], 'and they do not come back with the next choice');
    });
    await played(LISTED, [...hold(row('report')), { click: `${TOUCH} [aria-label="Move"]` }], async (root) => {
        (pickers(root)[0].querySelector('li:nth-of-type(1) ~ li button') as HTMLElement).click();
        await wait(20);
        assert.deepEqual(events.at(-2)![0], 'move');
        assert.deepEqual([pickers(root), root.dataset.touchSelect], [[], undefined]);
    });
});

test('files are starred in the grid too', async () => {
    await played('file manager: every kind, in a grid, starred', [], (root) => {
        const cards = root.querySelectorAll('.nk-fm-cards > [data-entry]');
        assert.ok(cards.length > 0);
        assert.equal(root.querySelectorAll('.nk-fm-cards > [data-entry] [aria-pressed]').length, cards.length);
    });
});

test('files dropped on a row or on a folder of the panel are taken, and the overlay goes', async () => {
    for (const spot of [row('docs'), branch(1)]) {
        await played('file manager: a side panel', [{ dragenter: LIST }, { drop: ['photo.png'], on: spot }], (root) => {
            assert.deepEqual(events.map(([name]) => name), ['upload'], spot);
            assert.equal(root.dataset.dropping, undefined);
        });
    }
});

test('with nothing to upload, files dropped are not taken', async () => {
    await played('file manager: read only', [{ dragenter: LIST }], (root) => assert.equal(root.dataset.dropping, undefined));
    await played('file manager: read only', [{ drop: ['photo.png'], on: LIST }], (_, drags) => {
        assert.deepEqual(events, []);
        assert.notEqual(drags[0], 'drop left', 'the page does not leave for the file either');
    });
});

test('a new folder asked for with the + button has its name in focus', async () => {
    for (const steps of [[{ click: `${FAB} > button` }, { click: `${FAB} [role=menuitem]` }], [{ click: '[title="New folder"]' }]]) {
        await played(LISTED, steps, (root) => assert.equal(document.activeElement, at(root, FIELD('__new__'))));
    }
});

test('a menu opened on one that still folds is placed by its real size', async () => {
    await played(LISTED, [{ size: '[data-nk-file-manager]', width: 600, height: 400 }, { size: MENU, width: 200, height: 40 }], async (root) => {
        // 200px high at rest, drawn at a fifth of it (menu-morph.ts scales it).
        const sheet = document.head.appendChild(document.createElement('style'));
        sheet.textContent = '[data-slot=file-manager-menu] { scale: 1 0.2; }';
        await playManager(root, [{ contextmenu: row('report'), x: 100, y: 330 }], { wait, tell: () => {} });
        sheet.remove();
        assert.equal(at(root, MENU).style.top, '130px', 'over the pointer');
    });
});
