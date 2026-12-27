<?php

namespace Neura\Kit\Tests\Feature;

use Carbon\Carbon;
use Illuminate\Support\Str;
use Neura\Kit\Tests\TestCase;

/**
 * How PHP writes numbers and dates in the views (sprintf('%.2f'), number_format(), a float in
 * {{ }}, the (int) and (float) casts, is_numeric(), Carbon's short months), frozen into
 * tests/fixtures/php-formats.json for the TypeScript twins in packages/shared/src/utils.ts
 * and contribution-graph.ts (tests/js/parity/php-formats.test.ts).
 */
class PhpFormatsParityTest extends TestCase
{
    private const FIXTURE = __DIR__.'/../fixtures/php-formats.json';

    private const FLOATS = [
        0.125, 0.375, 0.625, 2.675, 1.005, 2.5, -0.125, -2.5, 0.0, -0.0, 1.0, 0.1 + 0.2, 1 / 3, 2 / 3, 1e14, 1e15, 123456789012345.0,
        1234.56, 0.05, 0.15, 0.25, 0.35, 0.45, -0.05, 1.45, 5.055, 0.0001, 0.00001, 1e-7, 99.995, 999999.95, 1e20, 12.5, 7.0, 33.333333333333336,
        2.8333333333333335, 4.166666666666667, 22.000000000000004, 0.24300155520995, 1000000.0, 0.5, 1.5, 3.5, -1.5, 1e21,
    ];

    private const CASTS = ['3', '3.7', ' 12 ', '12abc', 'abc', '', '1e3', '.5', '-2', '+4', '0x1A', '1,5', '  ', '5 ', ' -0.5e1'];

    /** Keys a view titles for a label it was not given (Str::title, the rule builder's fields and actions). */
    private const TITLES = ['first_name', 'due-date', 'order.total', "don't stop", 'x1y', '1abc', 'fooBAR', 'USER id', 'éclair été', 'straße', 'a:b', 'a^b', 'ǆemal', 'ﬁle', 'ΣΙΣΥΦΟΣ', 'a·b', 'créé_le', 'ID', 'snake_Case_KEY', 'a2b_c3', "l'été", 'ŉ', ''];

    public static function answers(): array
    {
        $floats = array_map(fn (float $value) => [
            'input' => var_export($value, true),
            'fixed' => sprintf('%.2f', $value),
            'text' => (string) $value,
            'format0' => number_format($value),
            'format1' => number_format($value, 1),
        ], self::FLOATS);
        $casts = array_map(fn (string $text) => ['text' => $text, 'int' => (int) $text, 'float' => (float) $text, 'numeric' => is_numeric($text)], self::CASTS);
        $months = [];
        foreach (['en', 'fr'] as $locale) {
            foreach (range(1, 12) as $month) {
                $date = Carbon::create(2024, $month, 5);
                $months[$locale][] = ['M' => $date->copy()->locale($locale)->translatedFormat('M'), 'day' => $date->copy()->locale($locale)->translatedFormat('j M Y')];
            }
        }

        $titles = array_map(fn (string $text) => ['text' => $text, 'title' => Str::title($text)], self::TITLES);

        return ['floats' => $floats, 'casts' => $casts, 'months' => $months, 'titles' => $titles];
    }

    public function test_php_writes_numbers_and_dates_as_frozen(): void
    {
        // Each input is kept as PHP types it (var_export): JSON numbers lose -0.0.
        $answers = self::answers();

        if (getenv('NEURA_KIT_UPDATE_FIXTURES')) {
            file_put_contents(self::FIXTURE, json_encode($answers, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION | JSON_THROW_ON_ERROR)."\n");
            $this->markTestSkipped('Fixture rewritten: '.self::FIXTURE);
        }

        $frozen = json_decode((string) file_get_contents(self::FIXTURE), true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame($frozen['floats'], $answers['floats']);
        $this->assertSame($frozen['casts'], $answers['casts']);
        $this->assertSame($frozen['months'], $answers['months']);
        $this->assertSame($frozen['titles'], $answers['titles']);
    }
}
