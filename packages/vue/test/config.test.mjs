import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, errors, h, kit, render, teardown } from './support/dom.mjs';
import { bladeRoot, compare, portals } from '../../shared/test/markup.mjs';
import { configCases } from '../../shared/test/config-cases.mjs';

/** Under a NeuraKitProvider config, the components render what Blade renders under the same config. */

/** A child [component, props, text], whose text may be children in turn. */
const build = ([component, props, text]) => h(kit[component], props, () => (Array.isArray(text) ? text.map(build) : text));

for (const entry of configCases) {
    test(`config: ${entry.name}`, async () => {
        const inside = () => [entry.text, ...entry.children.map(build)];
        const { host } = await render(() => h(kit.NeuraKitProvider, { config: entry.config }, () => h(kit[entry.component], entry.props, inside)));
        assert.ok(host.firstElementChild, 'Vue rendered nothing');
        compare(bladeRoot(entry.html), host.firstElementChild, { ...entry.options, teleported: portals(host) });
        await cleanup();
    });
}

test('no errors or Vue warnings', () => {
    assert.deepEqual(errors, []);
});

// A failing case still unmounts: what it left in the body would fail every case after it.
afterEach(cleanup);
after(teardown);
