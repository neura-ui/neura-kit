<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Neura\Kit\Tests\TestCase;

/**
 * What the command palette's Blade views do in PHP: what a command hands its script, and what they
 * still get wrong, pinned (the React and Vue ports do otherwise, packages/shared/test/command-behaviour.mjs).
 * What its script does is in tests/js/parity/command-states.test.ts.
 */
class CommandViewTest extends TestCase
{
    /** All of a command reaches the script: where it goes, what it calls, the words that find it. */
    public function test_a_commands_href_synonyms_and_livewire_method_reach_the_script(): void
    {
        $commands = self::commands([
            ['id' => 'a', 'name' => 'A', 'href' => '/somewhere', 'navigate' => true, 'synonyms' => ['another'], 'action' => 'go()'],
            ['id' => 'b', 'name' => 'B', 'wireClick' => 'remove(3)'],
        ]);

        $this->assertSame(['go()', '/somewhere', true, ['another'], null], [$commands[0]['action'], $commands[0]['href'], $commands[0]['navigate'], $commands[0]['synonyms'], $commands[0]['wireClick']]);
        $this->assertSame([null, null, false, [], 'remove(3)'], [$commands[1]['action'], $commands[1]['href'], $commands[1]['navigate'], $commands[1]['synonyms'], $commands[1]['wireClick']]);
    }

    /** The commands the view hands its script. */
    private static function commands(array $commands): array
    {
        $html = Blade::render('<x-neura::command :commands="$commands" />', ['commands' => $commands]);
        preg_match("/commands: JSON\\.parse\\('(.*?)'\\)/s", $html, $found);

        return json_decode(json_decode('"'.$found[1].'"'), true);
    }

    /** What is written in <x-neura::command> is not printed: command.items and command.item have no palette. */
    public function test_the_palette_prints_no_slot(): void
    {
        $html = Blade::render('<x-neura::command><x-neura::command.items><x-neura::command.item>Mine</x-neura::command.item></x-neura::command.items></x-neura::command>');

        $this->assertStringNotContainsString('Mine', $html);
        $this->assertStringNotContainsString('data-command-item', $html);
    }

    /** They read what no script of the kit gives: Alpine stops on them ("showItems is not defined"). */
    public function test_the_items_read_what_no_script_gives(): void
    {
        $html = Blade::render('<x-neura::command.items><x-neura::command.item>Mine</x-neura::command.item></x-neura::command.items>');
        $script = (string) file_get_contents(__DIR__.'/../../packages/laravel/resources/js/features/overlays/command.ts');

        foreach (['showItems', 'visibleCount'] as $name) {
            $this->assertStringContainsString($name, $html);
            $this->assertStringNotContainsString($name, $script);
        }
    }

    /** "No results found", in the language of the app. */
    public function test_its_empty_words_are_the_apps_language(): void
    {
        app()->setLocale('fr');

        $this->assertStringContainsString('Aucun résultat trouvé', Blade::render('<x-neura::command />'));
    }

    /** Its attributes are its root's, a class beside the view's. */
    public function test_its_attributes_are_its_roots(): void
    {
        $this->assertMatchesRegularExpression('/<div x-data="CommandSpotlight[^>]* class="fixed inset-0 [^"]* mine" id="palette">/s', Blade::render('<x-neura::command id="palette" class="mine" />'));
    }
}
