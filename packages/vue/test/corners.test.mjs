import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Vue, cleanup, errors, h, kit, render, settle, teardown } from './support/dom.mjs';
import { renderToString } from 'vue/server-renderer';
import { cornerCases } from './support/float-buttons.mjs';
import { likeABrowser, stubMedia, stubMotion } from '../../shared/test/live.mjs';
import { CORNER_CHECKS } from '../../shared/test/corners-behaviour.mjs';

/** The float buttons and the sidebar's edge (shared/test/corners-behaviour.mjs). */
const media = stubMedia(window);
likeABrowser(window);
stubMotion(window);
afterEach(cleanup);
after(teardown);

const run = async (fn) => {
    const given = await fn();
    await settle();
    return given;
};
/** An app whose props change. */
async function app(draw, props) {
    const state = Vue.reactive({ props, there: true });
    const change = (more) => (state.props = { ...state.props, ...more });
    const { host } = await render(() => (state.there ? draw(state.props, change) : null));
    return { root: host.firstElementChild, set: (more) => run(() => change(more)), leave: () => run(() => (state.there = false)) };
}
const drive = {
    run,
    over: (el, type, pointerType) => el.dispatchEvent(new window.PointerEvent(type, { pointerType })),
    async menu(props, { controlled = false } = {}) {
        const told = [];
        const chosen = [];
        const one = await app(
            (now, change) =>
                h(kit.FloatButtonMenu, {
                    label: 'Create',
                    ...now,
                    'onUpdate:open': (open) => {
                        told.push(open);
                        if (controlled) change({ open });
                    },
                    items: [{ label: 'Document', onSelect: () => chosen.push('Document') }, { label: 'Folder', href: '#folder' }, { label: 'Bin', disabled: true }],
                }, () => h(kit.FloatButtonItem, { label: 'Import', onClick: () => chosen.push('Import') })),
            props,
        );
        return { ...one, told, chosen };
    },
    async top(props, box) {
        const { host } = await render(() => h(kit.FloatButtonBackToTop, props));
        box.append(host);
        return host.firstElementChild;
    },
    shell: ({ collapsable = true, ...props }, screen) => (media.reset({ width: 1280, ...screen }), app((now) => h(kit.Layout, { collapsable }, () => [h(kit.Sidebar, { resizable: true, ...now }, () => 'Menu'), h(kit.LayoutMain, null, () => 'Page')]), props)),
};

for (const [name, check] of Object.entries(CORNER_CHECKS)) test(`corners: ${name}`, () => check(drive));

test('a server draws the resizable sidebar with the script Blade writes, word for word', async () => {
    const fixture = JSON.parse(readFileSync(new URL('../../../tests/fixtures/markup.json', import.meta.url), 'utf8'));
    const scripts = (html) => [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
    const cases = cornerCases(kit, h, () => h('svg'));
    const served = (build) => renderToString(Vue.createSSRApp({ render: build }));
    assert.deepEqual(scripts(await served(cases['sidebar: resizable'])).sort(), scripts(fixture.find((entry) => entry.name === 'sidebar: resizable').html).sort());
    // And draws the rest of them, with nothing of the page.
    for (const build of Object.values(cases)) assert.ok(await served(build));
});

test('what a server drew is taken over as it is, without a mismatch', async () => {
    for (const [name, build] of Object.entries(cornerCases(kit, h, () => h('svg', null, h('path'))))) {
        const host = document.createElement('div');
        document.body.append(host);
        host.innerHTML = await renderToString(Vue.createSSRApp({ render: build }));
        const first = host.firstElementChild;
        const page = Vue.createSSRApp({ render: build });
        page.config.warnHandler = (message) => errors.push(`${name}: ${message}`);
        page.mount(host);
        await settle();
        assert.ok(host.firstElementChild === first, name);
        page.unmount();
        host.remove();
    }
});

test('no errors or Vue warnings', () => assert.deepEqual(errors.map(String), []));
