<?php

namespace Neura\Kit\Tests\Feature;

use DOMDocument;
use DOMElement;
use DOMXPath;
use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\View;
use Livewire\Component;
use Neura\Kit\Tests\TestCase;

/**
 * What an app gives a view may be anybody's words: they stay the value of their attribute, and an
 * address that would run a script leads nowhere.
 */
class AppValuesInAttributesTest extends TestCase
{
    /** Leaves its attribute, then its tag, if printed as it is. */
    private const WORDS = 'Say "hi" & \'bye\' "><img src=x onerror=alert(1)>';

    public function test_a_command_with_an_address_is_a_link(): void
    {
        [$link, $button, $script] = $this->elements('//*[@data-command-item]', '<x-neura::command.list :commands="$commands" />', ['commands' => [
            ['label' => 'Report', 'href' => "/r?a=1&b='); alert(1); ('", 'icon' => 'home', 'kbd' => 'R'],
            ['label' => 'Save', 'wire:click' => 'save', 'href' => '/save'],
            ['label' => 'Nowhere', 'href' => "java\nscript:alert(1)"],
        ]]);

        $this->assertSame(['a', "/r?a=1&b='); alert(1); ('", '', ''], [$link->tagName, $link->getAttribute('href'), $link->getAttribute('onclick'), $link->getAttribute('type')]);
        $this->assertSame(['button', 'save', ''], [$button->tagName, $button->getAttribute('wire:click'), $button->getAttribute('href')]);
        $this->assertSame(['button', '', ''], [$script->tagName, $script->getAttribute('href'), $script->getAttribute('onclick')]);
        // The link looks like the button, and is found by the same words.
        $this->assertSame([$button->getAttribute('class'), 'report'], [$link->getAttribute('class'), $link->getAttribute('data-item-text')]);
    }

    public function test_a_float_menu_and_its_actions(): void
    {
        $blade = '<x-neura::float-button.menu :label="$words" :items="$items" :direction="$direction" />';

        foreach (['up', 'left'] as $direction) {
            $given = ['words' => self::WORDS, 'direction' => $direction, 'items' => [
                ['label' => self::WORDS, 'method' => "remove('a \"b\"')", 'icon' => 'trash'],
                ['label' => 'Folder', 'href' => '/f?a=1&b="2"', 'target' => self::WORDS],
            ]];

            $this->assertSame(self::WORDS, $this->elements('//button[@x-ref="trigger"]', $blade, $given)[0]->getAttribute('aria-label'), $direction);
            [$call, $link] = $this->elements('//*[contains(@class, "nk-fab-action")]', $blade, $given);
            $this->assertSame("remove('a \"b\"')", $call->getAttribute('wire:click'));
            $this->assertSame(['/f?a=1&b="2"', self::WORDS], [$link->getAttribute('href'), $link->getAttribute('target')]);
            $this->assertSame([], $this->elements('//img', $blade, $given));
        }
    }

    public function test_the_actions_of_a_wizard(): void
    {
        $blade = '<x-neura::wizard step-property="step" :steps="[\'A\', \'B\']"><x-neura::wizard.navigation :next-action="$action" /></x-neura::wizard>';

        $calls = array_map(fn (DOMElement $button) => $button->getAttribute('wire:click'), $this->elements('//button', $blade, ['action' => 'next(\'"a" & b\')']));

        $this->assertContains('next(\'"a" & b\')', $calls);
    }

    public function test_the_buttons_of_a_table_cell(): void
    {
        $blade = '<x-neura::table.columns.button-group value="" :row="[]" :extra-attributes="[\'buttons\' => $buttons]" />';
        $buttons = [['label' => 'Open', 'url' => '/o?a=1'], ['label' => 'Script', 'url' => ' javascript:alert(1)'], 'Plain'];

        foreach ([$buttons, collect($buttons)->map(fn ($button) => is_array($button) ? collect($button) : $button), fn ($row) => $buttons] as $given) {
            $drawn = $this->elements('//*[@data-slot="button"]', $blade, ['buttons' => $given]);

            $this->assertSame([['a', '/o?a=1'], ['button', ''], ['a', '#']], array_map(fn (DOMElement $button) => [$button->tagName, $button->getAttribute('href')], $drawn));
        }
    }

    /** @return list<DOMElement> */
    private function elements(string $path, string $blade, array $given): array
    {
        // In a Livewire page where Livewire is installed, in a Blade one otherwise.
        if (class_exists(Component::class)) {
            $component = new class extends Component {};
            $component->setId('page');
            View::share('__livewire', $component);
        }

        $page = new DOMDocument;
        @$page->loadHTML('<?xml encoding="utf-8"?>'.Blade::render($blade, $given));
        View::share('__livewire', null);

        return iterator_to_array((new DOMXPath($page))->query($path), false);
    }
}
