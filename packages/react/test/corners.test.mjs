import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { renderToString } from 'react-dom/server';
import { React, act, cleanup, errors, h, kit, render, teardown } from './support/dom.mjs';
import { ignore } from '../../shared/test/dom.mjs';
import { cornerCases } from './support/float-buttons.mjs';
import { likeABrowser, stubMedia, stubMotion } from '../../shared/test/live.mjs';
import { CORNER_CHECKS } from '../../shared/test/corners-behaviour.mjs';

/** The float buttons and the sidebar's edge, under <StrictMode> (shared/test/corners-behaviour.mjs). */
// React 18 says it of a page drawn as a server does while there is a window, as here. A server
// has none, and the components then take useEffect: ssr.test.mjs holds them to say nothing there.
ignore(/useLayoutEffect does nothing on the server/);

const media = stubMedia(window);
likeABrowser(window);
stubMotion(window);
afterEach(cleanup);
after(teardown);

const run = async (fn) => {
    let given;
    await act(async () => void (given = await fn()));
    await act(async () => {});
    return given;
};
/** An app whose props change. */
async function app(draw, props) {
    let change = null;
    function App() {
        const [state, set] = React.useState({ props, there: true });
        change = (next) => set((before) => ({ ...before, ...next, props: { ...before.props, ...next.props } }));
        return state.there ? draw(state.props, (more) => change({ props: more })) : null;
    }
    const { host } = await render(h(App));
    return { root: host.firstElementChild, set: (more) => run(() => change({ props: more })), leave: () => run(() => change({ there: false })) };
}
const drive = {
    run,
    // React makes the pointer's entering and leaving out of the moves over and out.
    over: (el, type, pointerType) => el.dispatchEvent(new window.PointerEvent(type === 'pointerenter' ? 'pointerover' : 'pointerout', { bubbles: true, pointerType, relatedTarget: document.body })),
    async menu(props, { controlled = false } = {}) {
        const told = [];
        const chosen = [];
        const one = await app(
            (now, change) =>
                h(kit.FloatButtonMenu, {
                    label: 'Create',
                    ...now,
                    onOpenChange: (open) => {
                        told.push(open);
                        if (controlled) change({ open });
                    },
                    items: [{ label: 'Document', onSelect: () => chosen.push('Document') }, { label: 'Folder', href: '#folder' }, { label: 'Bin', disabled: true }],
                }, h(kit.FloatButtonItem, { label: 'Import', onClick: () => chosen.push('Import') })),
            props,
        );
        return { ...one, told, chosen };
    },
    async top(props, box) {
        const { host } = await render(h(kit.FloatButtonBackToTop, props));
        box.append(host);
        return host.firstElementChild;
    },
    shell: ({ collapsable = true, ...props }, screen) => (media.reset({ width: 1280, ...screen }), app((now) => h(kit.Layout, { collapsable }, h(kit.Sidebar, { key: 's', resizable: true, ...now }, 'Menu'), h(kit.LayoutMain, { key: 'm' }, 'Page')), props)),
};

for (const [name, check] of Object.entries(CORNER_CHECKS)) test(`corners: ${name}`, () => check(drive));

test('a server draws the resizable sidebar with the script Blade writes, word for word', () => {
    const fixture = JSON.parse(readFileSync(new URL('../../../tests/fixtures/markup.json', import.meta.url), 'utf8'));
    const scripts = (html) => [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((match) => match[1]);
    const cases = cornerCases({ ...kit, Fragment: React.Fragment }, h, () => h('svg'));
    assert.deepEqual(scripts(renderToString(cases['sidebar: resizable']())).sort(), scripts(fixture.find((entry) => entry.name === 'sidebar: resizable').html).sort());
    // And draws the rest of them, with nothing of the page.
    for (const build of Object.values(cases)) assert.ok(renderToString(build()));
});

test('what a server drew is taken over as it is, without a mismatch', async () => {
    const { hydrateRoot } = await import('react-dom/client');
    for (const [name, build] of Object.entries(cornerCases({ ...kit, Fragment: React.Fragment }, h, () => h('svg', null, h('path'))))) {
        const host = document.createElement('div');
        document.body.append(host);
        host.innerHTML = renderToString(build());
        const first = host.firstElementChild;
        let root;
        await act(async () => (root = hydrateRoot(host, h(React.StrictMode, null, build()), { onRecoverableError: (error) => errors.push(`${name}: ${error.message}`) })));
        assert.ok(host.firstElementChild === first, name);
        await act(async () => root.unmount());
        host.remove();
    }
});

test('no errors or React warnings', () => assert.deepEqual(errors, []));
