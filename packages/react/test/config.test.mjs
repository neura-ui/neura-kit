import { after, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanup, errors, h, kit, render, teardown } from './support/dom.mjs';
import { bladeRoot, compare, portals } from '../../shared/test/markup.mjs';
import { configCases } from '../../shared/test/config-cases.mjs';

/** Under a NeuraKitProvider config, the components render what Blade renders under the same config. */

/** A child [component, props, text], whose text may be children in turn. */
const build = ([component, props, text], key) => h(kit[component], { ...props, key }, Array.isArray(text) ? text.map(build) : text);

for (const entry of configCases) {
    test(`config: ${entry.name}`, async () => {
        const inside = entry.children.map(build);
        const element = h(kit[entry.component], entry.props, entry.text, ...inside);
        const { host } = await render(h(kit.NeuraKitProvider, { config: entry.config }, element));
        assert.ok(host.firstElementChild, 'React rendered nothing');
        compare(bladeRoot(entry.html), host.firstElementChild, { ...entry.options, teleported: portals(host) });
        await cleanup();
    });
}

test('no errors or React warnings', () => {
    assert.deepEqual(errors, []);
});

// A failing case still unmounts: what it left in the body would fail every case after it.
afterEach(cleanup);
after(teardown);
