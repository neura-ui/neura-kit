<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Str;
use Neura\Kit\Support\Styles\ButtonStyles;
use Neura\Kit\Tests\TestCase;

/**
 * The classes a button renders, frozen in tests/fixtures/button-styles.json.
 *
 * The fixture was captured from the view before its class logic moved to ButtonStyles,
 * and the TypeScript resolver in @neura-kit/tokens is tested against the same file
 * (packages/tokens/test/button.test.mjs), so Blade, React and Vue agree on every case.
 *
 * Changing a button class on purpose: run with NEURA_KIT_UPDATE_FIXTURES=1 to rewrite it.
 */
class ButtonStylesParityTest extends TestCase
{
    private const FIXTURE = __DIR__.'/../fixtures/button-styles.json';

    /** @return list<array{name: string, props?: array<string, string>, slot?: string, config?: array<string, string>, style?: array<string, string>}> */
    public static function cases(): array
    {
        return [
            ['name' => 'default'],
            ['name' => 'primary', 'props' => ['variant' => 'primary']],
            ['name' => 'secondary', 'props' => ['variant' => 'secondary']],
            ['name' => 'danger-outline', 'props' => ['variant' => 'danger-outline']],
            ['name' => 'success-soft', 'props' => ['variant' => 'success-soft']],
            ['name' => 'outline style', 'props' => ['variant' => 'outline']],
            ['name' => 'ghost style', 'props' => ['variant' => 'ghost']],
            ['name' => 'soft style', 'props' => ['variant' => 'soft']],
            ['name' => 'solid style', 'props' => ['variant' => 'solid']],
            ['name' => 'tailwind colour', 'props' => ['variant' => 'red']],
            ['name' => 'tailwind colour with style', 'props' => ['variant' => 'indigo-ghost']],
            ['name' => 'unknown variant', 'props' => ['variant' => 'sparkly']],
            ['name' => 'unknown colour in variant', 'props' => ['variant' => 'sparkly-outline']],
            ['name' => 'explicit colour', 'props' => ['variant' => 'outline', 'color' => 'danger']],
            ['name' => 'explicit colour over variant colour', 'props' => ['variant' => 'success-soft', 'color' => 'warning']],
            ['name' => 'size xs', 'props' => ['size' => 'xs']],
            ['name' => 'size xl', 'props' => ['size' => 'xl']],
            ['name' => 'unknown size', 'props' => ['size' => 'huge']],
            ['name' => 'rounded full', 'props' => ['rounded' => 'full']],
            ['name' => 'unknown rounded', 'props' => ['rounded' => 'blobby']],
            ['name' => 'shadow lg', 'props' => ['shadow' => 'lg']],
            ['name' => 'shadow on ghost', 'props' => ['variant' => 'ghost', 'shadow' => 'lg']],
            ['name' => 'icon', 'props' => ['icon' => 'check']],
            ['name' => 'icon after', 'props' => ['icon-after' => 'arrow-right']],
            ['name' => 'icon and icon after', 'props' => ['icon' => 'check', 'icon-after' => 'arrow-right']],
            ['name' => 'icon only', 'props' => ['icon' => 'check'], 'slot' => ''],
            ['name' => 'icon classes', 'props' => ['icon' => 'check', 'icon-classes' => 'text-amber-500']],
            ['name' => 'icon size xl', 'props' => ['icon' => 'check', 'size' => 'xl']],
            ['name' => 'empty variant', 'props' => ['variant' => '']],
            ['name' => 'empty slot', 'slot' => ''],
            ['name' => 'user class', 'props' => ['class' => 'w-full']],
            ['name' => 'config defaults', 'config' => ['variant' => 'soft', 'size' => 'md', 'rounded' => 'full', 'shadow' => 'none']],
            ['name' => 'config colour with style variant', 'config' => ['color' => 'danger'], 'props' => ['variant' => 'outline']],
            ['name' => 'global style', 'style' => ['rounded' => 'xl', 'shadow' => 'md', 'color' => 'success'], 'props' => ['variant' => 'solid']],
        ];
    }

    public function test_buttons_render_the_frozen_classes(): void
    {
        $results = [];

        foreach (self::cases() as $case) {
            $results[] = $case + $this->render($case);
        }

        if (getenv('NEURA_KIT_UPDATE_FIXTURES')) {
            file_put_contents(
                self::FIXTURE,
                json_encode($results, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)."\n"
            );
            $this->markTestSkipped('Fixture rewritten: '.self::FIXTURE);
        }

        $frozen = json_decode((string) file_get_contents(self::FIXTURE), true, 512, JSON_THROW_ON_ERROR);

        $this->assertSame(array_column($frozen, 'name'), array_column($results, 'name'), 'The fixture lists other cases: rewrite it.');

        foreach ($frozen as $i => $expected) {
            $this->assertSame($expected['class'], $results[$i]['class'], $expected['name']);
            $this->assertSame($expected['iconClass'], $results[$i]['iconClass'], $expected['name'].' (icon)');
            $this->assertSame($expected['resolved'], $results[$i]['resolved'], $expected['name'].' (resolved)');
        }
    }

    /**
     * `class` and `iconClass` come from the rendered HTML; `resolved` holds what the
     * markup does not show (icon variant, orb size), straight from ButtonStyles.
     *
     * @return array{class: string, iconClass: ?string, resolved: array}
     */
    private function render(array $case): array
    {
        $original = Config::get('neura-kit');

        foreach ($case['config'] ?? [] as $key => $value) {
            Config::set("neura-kit.button.default.{$key}", $value);
        }

        foreach ($case['style'] ?? [] as $key => $value) {
            Config::set("neura-kit.style.{$key}", $value);
        }

        $attributes = '';
        foreach ($case['props'] ?? [] as $key => $value) {
            $attributes .= ' '.$key.'="'.e($value).'"';
        }

        $html = Blade::render('<x-neura::button'.$attributes.'>'.e($case['slot'] ?? 'Save').'</x-neura::button>');

        $props = ['squared' => ($case['slot'] ?? 'Save') === ''];
        foreach ($case['props'] ?? [] as $key => $value) {
            $props[Str::camel($key)] = $value;
        }
        $styles = ButtonStyles::resolve($props, ButtonStyles::defaults());
        $resolved = [
            'iconVariant' => $styles['iconVariant'],
            'orbSize' => $styles['orbSize'],
            'color' => $styles['color'],
            'style' => $styles['style'],
        ];

        Config::set('neura-kit', $original);

        $root = preg_match('/^\s*<\w+\b[^>]*?\sclass="([^"]*)"/', $html, $m) ? html_entity_decode($m[1]) : null;
        $icon = preg_match('/<[^>]*data-slot="left-icon"[^>]*>/', $html, $tag)
            && preg_match('/\sclass="([^"]*)"/', $tag[0], $c) ? html_entity_decode($c[1]) : null;

        $this->assertNotNull($root, $case['name'].': no class on the root element');

        return ['class' => $root, 'iconClass' => $icon, 'resolved' => $resolved];
    }
}
