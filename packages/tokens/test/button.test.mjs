import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Runs against the built package, the way an npm consumer would import it.
import { buttonClasses, buttonDefaults } from '../dist/index.js';

/**
 * tests/fixtures/button-styles.json was captured from the Blade view: `class` and
 * `iconClass` as rendered, `resolved` from ButtonStyles. The TypeScript resolver must
 * give the same answer for every case.
 */
const fixture = JSON.parse(readFileSync(new URL('../../../tests/fixtures/button-styles.json', import.meta.url), 'utf8'));

const camel = (name) => name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());

for (const entry of fixture) {
    test(`button: ${entry.name}`, () => {
        const props = { squared: (entry.slot ?? 'Save') === '' };
        let userClass = null;

        for (const [key, value] of Object.entries(entry.props ?? {})) {
            if (key === 'class') userClass = value;
            else props[camel(key)] = value;
        }

        const defaults = buttonDefaults({ style: entry.style, components: { button: entry.config ?? {} } });
        const result = buttonClasses(props, defaults);

        // Blade appends the caller's class after the component's own.
        assert.equal(userClass ? `${result.class} ${userClass}` : result.class, entry.class);

        if (entry.iconClass !== null) {
            assert.equal(result.iconClass, entry.iconClass);
        }

        assert.deepEqual(
            { iconVariant: result.iconVariant, orbSize: result.orbSize, color: result.color, style: result.style },
            entry.resolved,
        );
    });
}

test('the fixture covers the cases the resolver branches on', () => {
    const names = fixture.map((entry) => entry.name);

    for (const name of ['danger-outline', 'outline style', 'tailwind colour', 'unknown variant', 'explicit colour', 'empty slot', 'config defaults', 'global style']) {
        assert.ok(names.includes(name), name);
    }
});
