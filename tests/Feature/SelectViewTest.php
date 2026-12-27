<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Neura\Kit\Tests\TestCase;

/**
 * What the select's Blade views work out in PHP. What they do once Alpine runs is in
 * tests/js/parity/select-states.test.ts.
 */
class SelectViewTest extends TestCase
{
    private const OPTION = '<x-neura::select.option value="a" label="A" />';

    private function control(string $blade): string
    {
        $this->assertSame(1, preg_match('/<button[^>]*?data-slot="select-control"[^>]*?class="([^"]*)"/s', Blade::render($blade), $found));

        return $found[1];
    }

    /** The first option's opening tag. */
    private function option(string $blade): string
    {
        $this->assertSame(1, preg_match('/<li\b.*?role="option"[^>]*>/s', Blade::render($blade), $found));

        return $found[0];
    }

    public function test_a_modals_size_is_not_the_selects_in_it(): void
    {
        $alone = '<x-neura::select>'.self::OPTION.'</x-neura::select>';
        $inModal = '<x-neura::modal size="xl">'.$alone.'</x-neura::modal>';

        $this->assertSame($this->control($alone), $this->control($inModal));
        $this->assertSame($this->option($alone), $this->option($inModal));
        $this->assertNotSame($this->option($alone), $this->option('<x-neura::select size="xl">'.self::OPTION.'</x-neura::select>'));
    }

    public function test_no_icon_after_is_no_icon(): void
    {
        $icons = fn (string $attributes): int => substr_count(Blade::render('<x-neura::select '.$attributes.'>'.self::OPTION.'</x-neura::select>'), 'data-slot="icon"');

        $this->assertSame($icons('') - 1, $icons(':icon-after="null"'));
        $this->assertSame($icons('') - 1, $icons('icon-after=""'));
    }

    public function test_the_configs_size_is_the_default_of_the_button_and_of_the_options(): void
    {
        $select = '<x-neura::select>'.self::OPTION.'</x-neura::select>';
        $large = '<x-neura::select size="xl">'.self::OPTION.'</x-neura::select>';
        $before = $this->control($select);
        config(['neura-kit.select.default.size' => 'xl']);

        $this->assertNotSame($before, $this->control($select));
        $this->assertSame($this->control($large), $this->control($select));
        $this->assertSame($this->option($large), $this->option($select));

        config(['neura-kit.select.default.size' => 'md']);
        $this->assertSame($before, $this->control($select));
    }

    public function test_the_button_has_the_id_and_the_name_and_the_root_the_model(): void
    {
        $select = fn (string $attributes): string => Blade::render('<x-neura::select '.$attributes.'>'.self::OPTION.'</x-neura::select>');
        $button = fn (string $attributes): string => preg_match('/type="button"\s+aria-haspopup.*?class="/s', $select($attributes), $m) ? $m[0] : '';

        $named = 'id="country" aria-label="Country" wire:model.live="country" class="mt-2"';
        $this->assertStringContainsString('id="country"', $button($named));
        $this->assertStringContainsString('aria-label="Country"', $button($named));
        $this->assertStringNotContainsString('wire:model', $button($named));
        foreach (['id="country"', 'aria-label="Country"', 'wire:model.live="country"'] as $once) {
            $this->assertSame(1, substr_count($select($named), ' '.$once), $once);
        }

        $this->assertStringContainsString('aria-labelledby="heading"', $button('aria-labelledby="heading" label="Country"'));
        $this->assertStringNotContainsString('aria-label=', $button('aria-labelledby="heading" label="Country"'));
        $this->assertStringContainsString('aria-label="Country"', $button('label="Country" :aria-label="null"'));
        $this->assertStringContainsString('aria-label="Country"', $button('trigger-label="Country"'));

        // Its value describes it once a name hides it, and is its name otherwise.
        $this->assertStringContainsString('aria-describedby', $button('label="Country"'));
        $this->assertStringNotContainsString('aria-', preg_replace('/aria-haspopup/', '', $button('')));
    }

    public function test_an_options_attributes_reach_it(): void
    {
        $option = $this->option('<x-neura::select><x-neura::select.option value="a" label="A" class="font-bold" data-test="a" x-on:click="other()" /></x-neura::select>');

        $this->assertStringContainsString('data-test="a"', $option);
        $this->assertMatchesRegularExpression('/\sclass="[^"]*cursor-pointer[^"]* font-bold"/', $option);
        // The first of two of a name is the one a browser keeps.
        $this->assertLessThan(strpos($option, 'other()'), strpos($option, 'x-on:click="select('));
    }

    public function test_an_option_named_by_its_slot_shows_its_text(): void
    {
        $label = function (string $slot, array $data = []): string {
            $html = Blade::render('<x-neura::select><x-neura::select.option value="a">'.$slot.'</x-neura::select.option></x-neura::select>', $data);
            $this->assertSame(1, preg_match('/<span class="text-start[^"]*">(.*?)<\/span>/s', $html, $found));

            return $found[1];
        };

        $this->assertSame('L&#039;été &amp; co', $label('{{ $name }}', ['name' => "L'été & co"]));
        $this->assertSame('&lt;b&gt;', $label('{{ $name }}', ['name' => '<b>']), 'escaped once, never let through');
        $this->assertSame('Fish and chips', $label('<strong>Fish</strong> and chips'), 'the text of its markup');
        $this->assertSame('a', $label('<i></i>'), 'no text: its value');
    }

    public function test_an_action_keeps_its_own_disabled(): void
    {
        $action = fn (string $attributes): string => Blade::render('<x-neura::select>'.self::OPTION.'<x-slot:action><x-neura::select.action label="Add" '.$attributes.' /></x-slot:action></x-neura::select>');

        $this->assertStringContainsString('x-bind:disabled="isDisabled || true"', $action('disabled'));
        $this->assertStringContainsString('x-bind:disabled="isDisabled || true"', $action('disabled=""'));
        $this->assertStringContainsString('x-bind:disabled="isDisabled || false"', $action(':disabled="false"'));
        $this->assertStringContainsString('x-bind:disabled="isDisabled || false"', $action(''));
    }
}
