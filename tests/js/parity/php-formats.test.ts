import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { phpFixed, phpFloat, phpFloatText, phpInt, phpIsNumeric, phpNumberFormat, phpTitle } from '../../../packages/shared/src/utils';
import { CARBON_MONTHS, dayLabel } from '../../../packages/shared/src/contribution-graph';

/**
 * The TypeScript twins of how PHP writes numbers and dates in the views, against PHP's own
 * answers (tests/fixtures/php-formats.json, from tests/Feature/PhpFormatsParityTest.php).
 */
const fixture = JSON.parse(readFileSync(new URL('../../fixtures/php-formats.json', import.meta.url), 'utf8'));

/** The input as PHP typed it (var_export): -0.0 and 1.0E+21 do not survive JSON numbers. */
const input = (text: string) => Number(text.replace('E+', 'e+').replace('E-', 'e-'));

for (const row of fixture.floats) {
    test(`float ${row.input}`, () => {
        const value = input(row.input);
        assert.equal(phpFixed(value, 2), row.fixed, "sprintf('%.2f')");
        assert.equal(phpFloatText(value), row.text, '(string)');
        assert.equal(phpNumberFormat(value), row.format0, 'number_format()');
        assert.equal(phpNumberFormat(value, 1), row.format1, 'number_format(, 1)');
    });
}

test('Str::title()', () => {
    for (const row of fixture.titles) assert.equal(phpTitle(row.text), row.title, `Str::title(${JSON.stringify(row.text)})`);
});

test('casts and is_numeric()', () => {
    for (const row of fixture.casts) {
        assert.equal(phpInt(row.text), row.int, `(int) ${JSON.stringify(row.text)}`);
        assert.equal(phpFloat(row.text), row.float, `(float) ${JSON.stringify(row.text)}`);
        assert.equal(phpIsNumeric(row.text), row.numeric, `is_numeric(${JSON.stringify(row.text)})`);
    }
});

test("Carbon's short months and days, in the kit's locales", () => {
    for (const [locale, months] of Object.entries(fixture.months) as Array<[string, Array<{ M: string; day: string }>]>) {
        months.forEach((month, index) => {
            assert.equal(CARBON_MONTHS[locale][index], month.M, `${locale} ${index + 1}`);
            assert.equal(dayLabel(`2024-${String(index + 1).padStart(2, '0')}-05`, locale), month.day);
        });
    }
});
