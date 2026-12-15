<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Neura\Kit\Tests\TestCase;

/**
 * The markup some Blade views render, frozen in tests/fixtures/markup.json, so the React
 * components can be held to it (packages/react/test/markup.test.mjs compares them element
 * by element: tags, classes and every attribute that is not an Alpine binding).
 *
 * The x-data attribute is left out of the comparison here: Laravel 12 and 13 encode it
 * differently, and the React test only reads the config out of it.
 *
 * Changing one of these views on purpose: run with NEURA_KIT_UPDATE_FIXTURES=1 to rewrite
 * the fixture, then bring the React and Vue components in line.
 */
class MarkupFixturesTest extends TestCase
{
    private const FIXTURE = __DIR__.'/../fixtures/markup.json';

    /** @return array<string, string> */
    public static function cases(): array
    {
        return [
            'slider: default' => '<x-neura::slider :value="40" />',
            'slider: range, label, description' => '<x-neura::slider range label="Age" description="Pick a span" :min="18" :max="65" :value="[25, 44]" />',
            'slider: steps and marks' => '<x-neura::slider :steps="[0.1, 0.25, 0.5, 1, 2, 5]" :marks="true" suffix=" €" :value="1" />',
            'slider: named marks and histogram' => '<x-neura::slider :marks="[0 => \'Off\', 50 => \'Half\', 100 => \'Full\']" :histogram="[1, 4, 2, 0]" />',
            'slider: listed marks' => '<x-neura::slider :step="5" :marks="[0, 25, 100]" :value="25" />',
            'slider: linear marks' => '<x-neura::slider :min="0" :max="10" :marks="true" :value="3" />',
            'slider: fields' => '<x-neura::slider input range label="Budget" prefix="$" suffix=" €" name="budget" :value="[20, 60]" />',
            'slider: size, radius, colour' => '<x-neura::slider size="lg" rounded="none" color="warning-600" bubble="always" disabled :value="10" />',
            'slider: no value shown' => '<x-neura::slider label="Volume" :show-value="false" bubble="none" name="volume" />',
            'slider: decimals' => '<x-neura::slider label="Rate" :decimals="2" :step="0.5" :value="2.5" :min="0" :max="5" />',
            'modal' => '<x-neura::modal open size="lg"><x-neura::modal.header>Title</x-neura::modal.header><x-neura::modal.body>Body</x-neura::modal.body><x-neura::modal.footer align="between">Footer</x-neura::modal.footer></x-neura::modal>',
            'modal: custom width' => '<x-neura::modal open max-width="42rem"><x-neura::modal.body :padding="false">Body</x-neura::modal.body></x-neura::modal>',
            'dialog' => '<x-neura::dialog open title="Delete?" description="It cannot be undone.">Body</x-neura::dialog>',
            'toast region' => '<x-neura::toast position="top-left" />',
            'spinner: default' => '<x-neura::spinner />',
            'spinner: svg, large, success' => '<x-neura::spinner variant="default" size="lg" color="success" />',
            'spinner: dual ring, slow' => '<x-neura::spinner variant="dual-ring" speed="slow" color="black" />',
            'spinner: dots' => '<x-neura::spinner variant="dots" size="sm" color="danger" />',
            'spinner: pulse' => '<x-neura::spinner variant="pulse" size="2xl" />',
            'spinner: bars' => '<x-neura::spinner variant="bars" size="xs" color="white" />',
            'spinner: square, fast' => '<x-neura::spinner variant="square" speed="fast" />',
            'spinner: label on top' => '<x-neura::spinner label="Loading" label-position="top" size="xl" color="info" />',
            'spinner: label on the left' => '<x-neura::spinner variant="dots" label="Wait" label-position="left" />',
        ];
    }

    public function test_the_views_render_the_frozen_markup(): void
    {
        $results = [];

        foreach (self::cases() as $name => $blade) {
            $results[] = ['name' => $name, 'blade' => $blade, 'html' => trim(Blade::render($blade))];
        }

        if (getenv('NEURA_KIT_UPDATE_FIXTURES')) {
            file_put_contents(
                self::FIXTURE,
                json_encode($results, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)."\n"
            );
            $this->markTestSkipped('Fixture rewritten: '.self::FIXTURE);
        }

        $frozen = json_decode((string) file_get_contents(self::FIXTURE), true, 512, JSON_THROW_ON_ERROR);
        $strip = fn (string $html) => preg_replace('/\sx-data="[^"]*"/', ' x-data=""', $html);

        $this->assertSame(array_column($frozen, 'name'), array_column($results, 'name'), 'The fixture lists other cases: rewrite it.');

        foreach ($frozen as $i => $expected) {
            $this->assertSame($strip($expected['html']), $strip($results[$i]['html']), $expected['name']);
        }
    }
}
