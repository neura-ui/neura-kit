import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { Alpine, cleanup, errors, mount, settle, start, teardown } from '../support/alpine-dom.ts';
import { createTranslator } from '../../../packages/laravel/resources/js/features/system/translator.ts';
import { OVERLAYS, freeze, likeABrowser, play, stubClipboard, stubLayout, stubRoom, teleported, toastsAtRest } from '../../../packages/shared/test/live.mjs';

/**
 * What the Blade views look like once Alpine has drawn them: the toast cards and the
 * dialog manager's dialogs live in <template>s, which tests/fixtures/markup.json holds as
 * Blade wrote them and the static walker skips. Here the Blade HTML from that fixture runs
 * under a real Alpine with the kit's own factory, and each scripted state is frozen into
 * tests/fixtures/live-markup.json, re-derived and checked on every run (rewritten with
 * NEURA_KIT_UPDATE_FIXTURES=1). packages/{react,vue}/test/live.test.mjs compare the
 * components to it with the shared walker.
 */

const FIXTURE = new URL('../../fixtures/live-markup.json', import.meta.url);
const markup = JSON.parse(readFileSync(new URL('../../fixtures/markup.json', import.meta.url), 'utf8'));
const blade = (name: string) => markup.find((entry: any) => entry.name === name).html as string;

// The page as the layout makes it: strings in English, cards of a set height, Web Animations
// that finish at once (they only move pixels).
const en = JSON.parse(readFileSync(new URL('../../../packages/laravel/resources/lang/en.json', import.meta.url), 'utf8'));
const strings = createTranslator({ locale: 'en', messages: en });
(window as any).t = (key: string, params?: Record<string, string>) => strings.t(key, params);
stubLayout(window);
(Element.prototype as any).animate = function () {
    return { cancel() {}, finished: Promise.resolve() };
};
(Element.prototype as any).getAnimations = () => [];

await import('../../../packages/laravel/resources/js/features/overlays/dropdown.ts');
await import('../../../packages/laravel/resources/js/features/system/toast.ts');
// The tooltip and the trail, placed by Alpine's own anchor plugin, as on a page.
await import('../../../packages/laravel/resources/js/features/system/tooltip.ts');
await import('../../../packages/laravel/resources/js/features/overlays/hover.ts');
await import('../../../packages/laravel/resources/js/features/overlays/breadcrumbs/index.ts');
await import('../../../packages/laravel/resources/js/features/overlays/context-menu.ts');
// The input's copy button calls window.Clipboard.copy.
await import('../../../packages/laravel/resources/js/features/system/clipboard.ts');
await import('../../../packages/laravel/resources/js/features/forms/rating/index.ts');
stubClipboard(window);
const anchorModule: any = await import('@alpinejs/anchor');
Alpine.plugin(typeof anchorModule.default === 'function' ? anchorModule.default : anchorModule.default.default);
// The menus walk their items with $focus.
const focusModule: any = await import('@alpinejs/focus');
Alpine.plugin(typeof focusModule.default === 'function' ? focusModule.default : focusModule.default.default);
// The textarea fits itself once it shows, with x-intersect.
const intersectModule: any = await import('@alpinejs/intersect');
Alpine.plugin(typeof intersectModule.default === 'function' ? intersectModule.default : intersectModule.default.default);
// The accordion's panels slide open and shut with x-collapse.
const collapseModule: any = await import('@alpinejs/collapse');
Alpine.plugin(typeof collapseModule.default === 'function' ? collapseModule.default : collapseModule.default.default);
stubRoom(window);
likeABrowser(window);
start();
after(teardown);

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Lets the page run until `check()` holds, then lets Alpine settle; fails after 2s. */
async function until(check: () => unknown, message: string) {
    const end = Date.now() + 2000;
    while (!check()) {
        assert.ok(Date.now() < end, message);
        await wait(10);
    }
    await settle();
}

/** The states, in the order the package tests replay them. */
const TOASTS: Array<{ name: string; toasts: Array<Record<string, unknown>> }> = [
    { name: 'toast: success', toasts: [{ content: 'Saved', type: 'success', duration: 0 }] },
    { name: 'toast: error', toasts: [{ content: 'Payment failed', type: 'error', duration: 0 }] },
    { name: 'toast: warning', toasts: [{ content: 'Low disk', type: 'warning', duration: 0 }] },
    { name: 'toast: info', toasts: [{ content: 'Mail sent', type: 'info', duration: 0 }] },
    { name: 'toast: timed', toasts: [{ content: 'Counting down', type: 'success', duration: 60000 }] },
    { name: 'toast: no timer bar', toasts: [{ content: 'Quiet', type: 'info', duration: 60000, showProgress: false }] },
    { name: 'toast: three stacked', toasts: [{ content: 'First', type: 'info', duration: 0 }, { content: 'Second', type: 'success', duration: 0 }, { content: 'Third', type: 'error', duration: 0 }] },
];

const DIALOGS: Array<{ name: string; options: Record<string, unknown>; loading?: boolean }> = [
    { name: 'dialog: info', options: { title: 'Heads up', message: 'Something changed.' } },
    { name: 'dialog: success, xs', options: { type: 'success', title: 'Done', message: 'All saved.', size: 'xs' } },
    { name: 'dialog: warning, sm, no cancel', options: { type: 'warning', title: 'Careful', message: 'Read this.', size: 'sm', showCancel: false } },
    { name: 'dialog: danger, lg, input', options: { type: 'danger', title: 'Delete project?', message: 'Type its name.', size: 'lg', showInput: true, inputPlaceholder: 'Project name', inputValue: 'abc' } },
    { name: 'dialog: xl, success button, own texts', options: { title: 'Publish?', size: 'xl', confirmVariant: 'success', confirmText: 'Publish', cancelText: 'Not yet' } },
    { name: 'dialog: no message', options: { type: 'warning', title: 'Only a title' } },
    { name: 'dialog: busy', options: { type: 'danger', title: 'Deleting', message: 'Please wait.' }, loading: true },
];

const frozen = (el: Element) => freeze(el).outerHTML;

async function liveStates() {
    const states: Array<Record<string, unknown>> = [];

    for (const { name, toasts } of TOASTS) {
        const root = await mount(blade('toast region'));
        for (const toast of toasts) {
            window.dispatchEvent(new CustomEvent('notify', { detail: toast }));
            await settle();
        }
        await until(() => toastsAtRest(root.querySelector('.nk-toast-pile'), toasts.length), `${name}: the cards came to rest`);
        states.push({ name, toasts, html: frozen(root.querySelector('.nk-toast-pile')!) });
        await cleanup();
    }

    for (const { name, options, loading } of DIALOGS) {
        const root = await mount(blade('dialog manager'));
        window.dispatchEvent(new CustomEvent('dialog', { detail: options }));
        await settle();
        if (loading) {
            const data = Alpine.$data(root) as any;
            data.loading[data.dialogs[0].id] = true;
            // x-show shows on the next frame: wait for the spinner.
            await until(() => {
                const shown = [...root.querySelectorAll<HTMLElement>(':scope > .fixed.inset-0 [x-show="loading[dialog.id]"]')];
                return shown.length > 0 && shown.every((el) => el.style.display !== 'none');
            }, `${name}: the dialog is busy`);
        }
        await until(() => root.querySelectorAll(':scope > .fixed.inset-0').length === 1, `${name}: the dialog drawn`);
        const dialogs = root.querySelectorAll(':scope > .fixed.inset-0');
        assert.equal(dialogs.length, 1, `${name}: one dialog drawn`);
        states.push({ name, options, loading: !!loading, html: frozen(root) });
        await cleanup();
        document.body.style.overflow = '';
    }

    for (const { name, case: from, room, steps } of OVERLAYS) {
        (window as any).NEURA_KIT_ROOM = room;
        const root = await mount(blade(from));
        await play(root, steps, { wait: async (ms) => {
            await wait(ms);
            await settle();
        } });
        // What x-teleport put in the body, without the mark Alpine leaves on it.
        const body = teleported(document, root.parentElement).map((el) => {
            const copy = freeze(el);
            copy.removeAttribute('data-teleport-target');
            return copy.outerHTML;
        });
        states.push({ name, case: from, room, steps, html: frozen(root), ...(body.length ? { body } : {}) });
        await cleanup();
        (window as any).NEURA_KIT_ROOM = undefined;
        // Let the tooltips' skip window run out before the next state.
        await wait(350);
        // The navigation list's tooltips outlive their item (the view's x-on:destroy is no
        // event): one shown stays in the body, one on its delay is shown after. Taken away, so
        // no state sees another's.
        for (const tip of document.body.querySelectorAll(':scope > .nk-tooltip[role=tooltip]')) tip.remove();
    }

    return states;
}

test('the Blade toasts, dialogs, tooltips, trails, hover cards, popovers, menus, fields, choices, accordions, tabs, ratings, codes and navigation lists, as Alpine draws them, are frozen in live-markup.json', async () => {
    const states = await liveStates();
    assert.deepEqual(errors, []);

    const json = `${JSON.stringify(states, null, 4)}\n`;
    if (process.env.NEURA_KIT_UPDATE_FIXTURES) {
        writeFileSync(FIXTURE, json);
        return;
    }

    const known = JSON.parse(readFileSync(FIXTURE, 'utf8'));
    assert.deepEqual(states.map((s) => s.name), known.map((s: any) => s.name), 'The states changed: rewrite the fixture.');
    states.forEach((state, i) => assert.deepEqual(state.body ?? [], known[i].body ?? [], `${state.name}: what Blade teleports changed; rewrite the fixture.`));
    states.forEach((state, i) => assert.equal(state.html, known[i].html, `${state.name}: the Blade view or its Alpine code changed; rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.`));
});
