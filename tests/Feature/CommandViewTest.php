<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Neura\Kit\Tests\TestCase;

/**
 * What the command palette's Blade views get wrong in PHP, pinned: the React and Vue ports do
 * otherwise (packages/shared/test/command-behaviour.mjs). What its script gets wrong is pinned in
 * tests/js/parity/command-states.test.ts.
 */
class CommandViewTest extends TestCase
{
    /** The view keeps a command's id, name, description, icon, shortcut and action: nothing else reaches the script. */
    public function test_a_commands_href_synonyms_and_livewire_method_are_dropped(): void
    {
        $html = Blade::render('<x-neura::command :commands="$commands" />', ['commands' => [
            ['id' => 'a', 'name' => 'A', 'href' => '/somewhere', 'navigate' => true, 'wireClick' => 'refresh', 'synonyms' => ['another'], 'action' => 'go()'],
        ]]);

        $this->assertStringContainsString('go()', $html);
        foreach (['somewhere', 'navigate', 'wireClick', 'refresh', 'another'] as $dropped) {
            $this->assertStringNotContainsString($dropped, $html);
        }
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

    /** "No results found" is in no language file of the kit: English in every language. */
    public function test_its_empty_words_are_english_in_every_language(): void
    {
        app()->setLocale('fr');

        $this->assertStringContainsString('No results found', Blade::render('<x-neura::command />'));
    }

    /** The palette has no attributes of its own: a class or an id is dropped. */
    public function test_its_attributes_are_dropped(): void
    {
        $this->assertStringNotContainsString('palette', Blade::render('<x-neura::command id="palette" class="palette" />'));
    }
}
