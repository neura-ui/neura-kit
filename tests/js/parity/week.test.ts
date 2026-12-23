import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localeFirstDay } from '../../../packages/shared/src/week.ts';

/**
 * The first day of a locale's week (packages/shared/src/week.ts), which Blade reads from PHP's
 * IntlCalendar: the packages' table is CLDR's, held here against the one Node carries.
 */
test("the week's first day is CLDR's for every region", () => {
    const names = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });
    const letters = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
    const wrong: string[] = [];
    let seen = 0;
    for (const region of letters.flatMap((a) => letters.map((b) => a + b))) {
        // ZZ is CLDR's "Unknown Region": no locale of an app carries it.
        if (!names.of(region) || region === 'ZZ') continue;
        const locale: any = new Intl.Locale(`en-${region}`);
        // A region's old code is written as the new one (BU, MM).
        if (locale.region !== region) continue;
        seen++;
        const info = locale.getWeekInfo?.() ?? locale.weekInfo;
        if (localeFirstDay(`en-${region}`) !== info.firstDay % 7) wrong.push(region);
    }
    assert.ok(seen > 240, `${seen} regions`);
    assert.deepEqual(wrong, []);
});

test('a language alone takes the region it is most spoken in; a locale unknown starts on Monday', () => {
    assert.deepEqual(['en', 'en_GB', 'fr', 'pt-BR', 'ar', 'fa', 'ja'].map(localeFirstDay), [0, 1, 1, 0, 6, 6, 0]);
    assert.equal(localeFirstDay('not a locale'), 1);
});
