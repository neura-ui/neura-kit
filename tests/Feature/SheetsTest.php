<?php

declare(strict_types=1);

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Neura\Kit\Support\Words;
use Neura\Kit\Tests\TestCase;

final class SheetsTest extends TestCase
{
    public function test_it_hands_its_value_its_words_and_its_settings_to_the_script(): void
    {
        $html = Blade::render('<x-neura::sheets :value="$book" title="Budget" :toolbar="false" readonly class="mt-2" />', ['book' => ['data' => [['</script>"x', 1]]]]);

        $this->assertStringContainsString('neuraSheets(', $html);
        $this->assertStringContainsString('mt-2', $html);
        $this->assertStringContainsString('height: 36rem', $html);
        $this->assertStringNotContainsString('</script>', $html);
        $this->assertStringContainsString('Budget', $html);
        $this->assertStringNotContainsString('<input', $html);
    }

    public function test_a_name_adds_the_field_a_form_sends_and_a_height_may_fill(): void
    {
        $html = Blade::render('<x-neura::sheets name="quote" height="fill" /><x-neura::sheets :height="300" />');

        $this->assertStringContainsString('<input type="hidden" name="quote" data-value />', $html);
        $this->assertStringContainsString('h-full', $html);
        $this->assertStringContainsString('height: 300px', $html);
    }

    public function test_the_templates_offered_are_the_apps_choice(): void
    {
        $this->assertStringContainsString('\u0022templates\u0022:true', Blade::render('<x-neura::sheets />'));
        $this->assertStringContainsString('\u0022templates\u0022:false', Blade::render('<x-neura::sheets :templates="false" />'));
        $this->assertStringContainsString('Our own', Blade::render('<x-neura::sheets :templates="$list" />', ['list' => ['report', ['name' => 'Our own', 'value' => []]]]));
    }

    public function test_the_config_sets_the_defaults(): void
    {
        config()->set('neura-kit.sheets.default.height', '20rem');
        config()->set('neura-kit.sheets.default.currency', '€');

        $html = Blade::render('<x-neura::sheets />');

        $this->assertStringContainsString('height: 20rem', $html);
        // Laravel 13 writes it as it is, 12 by its number.
        $this->assertStringContainsString('€', str_replace('\u20ac', '€', $html));
    }

    public function test_words_come_from_the_language_files(): void
    {
        $this->assertSame('Add a sheet', Words::of('office', 'sheets')['addSheet']);
        $this->assertSame('Bold', Words::of('office', 'sheets')['bold']);
        $this->assertArrayNotHasKey('addSheet', Words::of('office'));

        app()->setLocale('fr');

        $this->assertSame('Ajouter une feuille', Words::of('office', 'sheets')['addSheet']);
    }
}
