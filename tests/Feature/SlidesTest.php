<?php

declare(strict_types=1);

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Neura\Kit\Support\Words;
use Neura\Kit\Tests\TestCase;

final class SlidesTest extends TestCase
{
    public function test_it_hands_its_value_its_words_and_its_settings_to_the_script(): void
    {
        $html = Blade::render('<x-neura::slides :value="$deck" title="Launch" :toolbar="false" readonly class="mt-2" />', ['deck' => [['title' => '</script>"x']]]);

        $this->assertStringContainsString('neuraSlides(', $html);
        $this->assertStringContainsString('mt-2', $html);
        $this->assertStringContainsString('height: 42rem', $html);
        $this->assertStringNotContainsString('</script>', $html);
        $this->assertStringContainsString('aria-label="Launch"', $html);
        $this->assertStringNotContainsString('<input', $html);
    }

    public function test_a_name_adds_the_field_a_form_sends_and_a_height_may_fill(): void
    {
        $html = Blade::render('<x-neura::slides name="deck" height="fill" /><x-neura::slides :height="500" />');

        $this->assertStringContainsString('<input type="hidden" name="deck" data-value />', $html);
        $this->assertStringContainsString('h-full', $html);
        $this->assertStringContainsString('height: 500px', $html);
        $this->assertStringContainsString('aria-label="Presentation"', $html);
    }

    public function test_the_templates_offered_are_the_apps_choice(): void
    {
        $this->assertStringContainsString('\u0022templates\u0022:true', Blade::render('<x-neura::slides />'));
        $this->assertStringContainsString('\u0022templates\u0022:false', Blade::render('<x-neura::slides :templates="false" />'));
        $this->assertStringContainsString('Our own', Blade::render('<x-neura::slides :templates="$list" />', ['list' => ['report', ['name' => 'Our own', 'value' => []]]]));
        $this->assertStringContainsString('\u0022locale\u0022:\u0022pt\u0022', Blade::render('<x-neura::slides locale="pt" />'));
    }

    public function test_the_config_sets_the_defaults(): void
    {
        config()->set('neura-kit.slides.default.height', '30rem');

        $this->assertStringContainsString('height: 30rem', Blade::render('<x-neura::slides />'));
    }

    public function test_words_come_from_the_language_files(): void
    {
        $this->assertSame('New slide', Words::of('office', 'slides')['newSlide']);
        $this->assertSame('Bold', Words::of('office', 'slides')['bold']);

        app()->setLocale('fr');

        $this->assertSame('Nouvelle diapositive', Words::of('office', 'slides')['newSlide']);
    }
}
