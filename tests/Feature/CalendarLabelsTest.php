<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Neura\Kit\Tests\TestCase;

/** The calendar's arrows and menus are read in the app's language. */
class CalendarLabelsTest extends TestCase
{
    public function test_the_arrows_and_the_menus_are_named_in_the_apps_language()
    {
        $this->assertNamed(['Previous month', 'Next month', 'Month', 'Year']);

        app()->setLocale('fr');
        $this->assertNamed(['Mois précédent', 'Mois suivant', 'Mois', 'Année']);
    }

    private function assertNamed(array $names): void
    {
        $html = html_entity_decode(Blade::render('<x-neura::calendar caption-layout="dropdown" />'));

        foreach ($names as $name) {
            $this->assertStringContainsString('aria-label="'.$name.'"', $html);
        }
    }
}
