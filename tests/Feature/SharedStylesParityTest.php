<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Config;
use Neura\Kit\Support\CssColor;
use Neura\Kit\Support\PackResolver;
use Neura\Kit\Tests\TestCase;

/**
 * What PackResolver and CssColor answer for corners, shadows, colours and slider sizes,
 * frozen in tests/fixtures/shared-styles.json. The TypeScript twins in
 * packages/tokens/src/resolvers/shared.ts are tested against the same file
 * (packages/tokens/test/shared.test.mjs), so the React and Vue components read the
 * config the way the Blade views do.
 *
 * Changing one of these helpers on purpose: run with NEURA_KIT_UPDATE_FIXTURES=1 to
 * rewrite the fixture, then update the TypeScript twin.
 */
class SharedStylesParityTest extends TestCase
{
    private const FIXTURE = __DIR__.'/../fixtures/shared-styles.json';

    private const RADII = [null, '', '0', 'none', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', 'full', 'global', 'rounded-xl', 'rounded-', 'blobby', 'constructor'];

    private const SHADOWS = [null, '', 'none', 'sm', 'base', 'md', 'lg', 'xl', '2xl', 'global', 'inner', 'constructor'];

    private const COLORS = ['primary', 'warning-600', 'red', 'red-5', 'red-1000', ' blue-50 ', 'Primary', '#ff0000', 'transparent', 'currentcolor', 'inherit', 'none', 'var(--x)', 'oklch(0.5 0.1 200)', ''];

    private const SLIDER_SIZES = [null, '', 'sm', 'md', 'lg', 'huge', 'constructor'];

    /** @return list<array{name: string, style?: array<string, string>, components?: array<string, array<string, string>>}> */
    private static function configs(): array
    {
        return [
            ['name' => 'kit defaults'],
            ['name' => 'global style', 'style' => ['rounded' => 'xl', 'shadow' => 'md']],
            ['name' => 'global style unknown', 'style' => ['rounded' => 'blobby', 'shadow' => 'huge']],
            ['name' => 'global style as a class', 'style' => ['rounded' => 'rounded-2xl']],
            ['name' => 'slider size in config', 'components' => ['slider' => ['size' => 'lg']]],
            ['name' => 'slider size global', 'components' => ['slider' => ['size' => 'global']]],
        ];
    }

    public function test_the_helpers_give_the_frozen_answers(): void
    {
        $results = [];

        foreach (self::configs() as $config) {
            $results[] = $config + ['answers' => $this->answers($config)];
        }

        if (getenv('NEURA_KIT_UPDATE_FIXTURES')) {
            file_put_contents(
                self::FIXTURE,
                json_encode(['colors' => $this->colors(), 'configs' => $results], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)."\n"
            );
            $this->markTestSkipped('Fixture rewritten: '.self::FIXTURE);
        }

        $frozen = json_decode((string) file_get_contents(self::FIXTURE), true, 512, JSON_THROW_ON_ERROR);

        $this->assertSame($frozen['colors'], $this->colors(), 'cssColor');
        $this->assertSame($frozen['configs'], $results);
    }

    /** @return list<array{input: string, output: string}> */
    private function colors(): array
    {
        return array_map(fn (string $color) => ['input' => $color, 'output' => CssColor::resolve($color)], self::COLORS);
    }

    /** @param array{style?: array<string, string>, components?: array<string, array<string, string>>} $config */
    private function answers(array $config): array
    {
        $original = Config::get('neura-kit');

        foreach ($config['style'] ?? [] as $key => $value) {
            Config::set("neura-kit.style.{$key}", $value);
        }

        foreach ($config['components'] ?? [] as $component => $values) {
            foreach ($values as $key => $value) {
                Config::set("neura-kit.{$component}.default.{$key}", $value);
            }
        }

        $answers = [
            'rounded' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::rounded($v)], self::RADII),
            'roundedToken' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::roundedToken($v)], self::RADII),
            'radiusValue' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::radiusValue($v)], self::RADII),
            'shadow' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::shadow($v)], self::SHADOWS),
            'sliderSize' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::sliderSize($v)], self::SLIDER_SIZES),
            // What the toast, dialog and modal views read through neura_config().
            'componentDefault' => array_map(
                fn (array $pair) => ['input' => $pair, 'output' => neura_config(...$pair)],
                [['toast', 'rounded'], ['toast', 'shadow'], ['dialog', 'rounded'], ['dialog', 'shadow'], ['modal', 'rounded'], ['modal', 'shadow'], ['input', 'rounded'], ['slider', 'size'], ['slider', 'rounded'], ['slider', 'color']],
            ),
        ];

        Config::set('neura-kit', $original);

        return $answers;
    }
}
