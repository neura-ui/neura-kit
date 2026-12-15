import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { componentDefault, cssColor, radiusValue, roundedClass, roundedToken, shadowClass, sliderSize } from '../dist/index.js';

/**
 * tests/fixtures/shared-styles.json holds what PackResolver and CssColor answer
 * (tests/Feature/SharedStylesParityTest.php). The TypeScript twins must agree on every case.
 */
const fixture = JSON.parse(readFileSync(new URL('../../../tests/fixtures/shared-styles.json', import.meta.url), 'utf8'));

const helpers = { rounded: roundedClass, roundedToken, radiusValue, shadow: shadowClass, sliderSize };

test('cssColor', () => {
    for (const { input, output } of fixture.colors) {
        assert.equal(cssColor(input), output, JSON.stringify(input));
    }
});

for (const entry of fixture.configs) {
    test(`shared helpers: ${entry.name}`, () => {
        const config = { style: entry.style, components: entry.components };

        for (const [name, cases] of Object.entries(entry.answers)) {
            for (const { input, output } of cases) {
                const actual = name === 'componentDefault'
                    ? componentDefault(input[0], input[1], config)
                    : helpers[name](input, config);
                assert.deepEqual(actual, output, `${name}(${JSON.stringify(input)})`);
            }
        }
    });
}
