<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Neura\Kit\Tests\TestCase;

/**
 * The wizard without a server (`:stepProperty="false"`), as its views draw it. Frozen in
 * tests/fixtures/wizard-client-only.json (rewritten with NEURA_KIT_UPDATE_FIXTURES=1), which
 * tests/js/parity/wizard-states.test.ts runs with Alpine.
 */
class WizardViewTest extends TestCase
{
    private const FIXTURE = __DIR__.'/../fixtures/wizard-client-only.json';

    public function test_a_wizard_without_a_server_is_frozen(): void
    {
        $steps = ':steps="[\'Account\', \'Team\', \'Review\']"';
        $wizard = fn (string $attributes, string $header = '') => "<x-neura::wizard {$steps} :stepProperty=\"false\" {$attributes}>"
            ."<x-neura::wizard.steps {$header} />"
            .implode('', array_map(fn (int $n) => "<x-neura::wizard.step :step=\"{$n}\">Panel {$n}</x-neura::wizard.step>", [1, 2, 3]))
            .'<x-neura::wizard.navigation /></x-neura::wizard>';

        $drawn = array_map(fn (string $blade) => trim(Blade::render($blade)), [
            'wizard' => $wizard('id="alone"'),
            'on the second, markers' => $wizard('id="second" :currentStep="2"', 'variant="default"'),
            'navigation on its own' => "<x-neura::wizard.navigation {$steps} :stepProperty=\"false\" />",
        ]);

        foreach ($drawn as $name => $html) {
            $this->assertStringNotContainsString('wire:click=', $html, $name);
            $this->assertStringNotContainsString('Livewire', $html, $name);
        }

        if (getenv('NEURA_KIT_UPDATE_FIXTURES')) {
            file_put_contents(self::FIXTURE, json_encode($drawn, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE)."\n");
        }

        $this->assertSame(json_decode(file_get_contents(self::FIXTURE), true), $drawn, 'The views changed: rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1).');
    }

    /** A wizard bound to the server holds nothing of its own. */
    public function test_an_apps_x_data_is_kept_and_a_bound_wizard_adds_none(): void
    {
        $this->assertStringNotContainsString('x-data', Blade::render('<x-neura::wizard />'));
        $this->assertStringContainsString('x-data="{ mine: 1 }"', Blade::render('<x-neura::wizard :stepProperty="false" x-data="{ mine: 1 }" />'));
    }
}
