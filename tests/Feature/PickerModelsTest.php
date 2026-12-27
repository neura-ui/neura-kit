<?php

declare(strict_types=1);

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\DataProvider;

/**
 * Where the color picker, the emoji picker and the phone input write the app's binding, with
 * its modifiers: on the hidden input, which holds the value, never on what a person types in.
 */
class PickerModelsTest extends TestCase
{
    /** @return array<string, array{string}> */
    public static function modifiers(): array
    {
        $all = ['', '.live', '.live.debounce.300ms', '.blur', '.change', '.lazy', '.defer'];

        return array_combine(array_map(fn ($modifier) => "wire:model{$modifier}", $all), array_map(fn ($modifier) => [$modifier], $all));
    }

    #[DataProvider('modifiers')]
    public function test_wire_model_is_on_the_hidden_input_only(string $modifier): void
    {
        foreach (['color-picker', 'emoji-picker'] as $component) {
            $html = Blade::render("<x-neura::{$component} wire:model{$modifier}=\"value\" />");

            $this->assertSame(1, substr_count($html, 'wire:model'), $component);
            $this->assertMatchesRegularExpression('/<input\s+type="hidden"\s+wire:model'.preg_quote($modifier, '/').'="value"/', $html, $component);
        }
    }

    #[DataProvider('modifiers')]
    public function test_the_phone_script_knows_when_wire_model_sends(string $modifier): void
    {
        $html = Blade::render("<x-neura::phone-input wire:model{$modifier}=\"phone\" />");
        $live = str_starts_with($modifier, '.live');
        $lazy = in_array($modifier, ['.blur', '.change', '.lazy'], true);

        $this->assertStringNotContainsString('wire:model', $html);
        $this->assertStringContainsString("wireProperty: 'phone'", $html);
        $this->assertStringContainsString('wireModelLive: '.($live ? 'true' : 'false'), $html);
        $this->assertStringContainsString('wireModelLazy: '.($lazy ? 'true' : 'false'), $html);
    }

    public function test_x_model_is_on_the_hidden_input_only(): void
    {
        foreach (['x-model', 'x-model.debounce.300ms'] as $name) {
            foreach (['color-picker', 'emoji-picker', 'phone-input'] as $component) {
                $html = Blade::render("<x-neura::{$component} {$name}=\"mine\" />");

                $this->assertSame(1, substr_count($html, '="mine"') - substr_count($html, 'name="mine"'), $component);
                $this->assertMatchesRegularExpression('/<input\s+type="hidden"[^>]*'.preg_quote($name, '/').'="mine"/', $html, $component);
            }
        }
    }

    public function test_the_phone_placeholder_given_is_not_replaced_by_the_example(): void
    {
        $given = Blade::render('<x-neura::phone-input placeholder="Your number" />');
        $none = Blade::render('<x-neura::phone-input />');

        $this->assertStringContainsString('placeholder="Your number"', $given);
        $this->assertStringNotContainsString(':placeholder=', $given);
        $this->assertStringContainsString(':placeholder="placeholder"', $none);
    }
}
