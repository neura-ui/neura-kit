<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Neura\Kit\Tests\TestCase;

/** How <neura::time-picker> and its columns write the app's x-model (tests/js/parity/time-picker-states.test.ts runs it). */
class TimePickerComponentTest extends TestCase
{
    public function test_an_x_model_named_like_one_of_their_own_names_is_read_around_them(): void
    {
        $this->assertStringContainsString('x-model.parent="time"', Blade::render('<x-neura::time-picker.columns x-model="time" />'));
        $this->assertStringContainsString('x-model.parent="value.start"', Blade::render('<x-neura::time-picker x-model="value.start" />'));
        $this->assertStringContainsString('x-model.parent.debounce.300ms="rows[0]"', Blade::render('<x-neura::time-picker x-model.debounce.300ms="rows[0]" />'));
    }

    /** Around them, the variable of an x-for they are the only element of is out of reach. */
    public function test_any_other_x_model_stays_as_the_app_writes_it(): void
    {
        $this->assertStringContainsString('x-model="slot.time"', Blade::render('<x-neura::time-picker.columns x-model="slot.time" />'));
        $this->assertStringContainsString('x-model="values"', Blade::render('<x-neura::time-picker x-model="values" />'));
        $this->assertStringContainsString('x-model="value$"', Blade::render('<x-neura::time-picker x-model="value$" />'));
        $this->assertStringContainsString('wire:model="value"', Blade::render('<x-neura::time-picker wire:model="value" />'));
    }
}
