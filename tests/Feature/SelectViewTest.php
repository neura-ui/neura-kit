<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Neura\Kit\Tests\TestCase;

/**
 * What the select's Blade views get wrong in PHP, pinned: the React and Vue ports do otherwise
 * (packages/shared/test/select-behaviour.mjs). What they get wrong once Alpine runs is pinned
 * in tests/js/parity/select-states.test.ts.
 */
class SelectViewTest extends TestCase
{
    private const OPTION = '<x-neura::select.option value="a" label="A" />';

    private function control(string $blade): string
    {
        $this->assertSame(1, preg_match('/<button[^>]*?data-slot="select-control"[^>]*?class="([^"]*)"/s', Blade::render($blade), $found));

        return $found[1];
    }

    /** The trigger and the options read `size` with @aware, from anything around them that has one. */
    public function test_a_modals_size_reaches_the_select_in_it(): void
    {
        $alone = $this->control('<x-neura::select>'.self::OPTION.'</x-neura::select>');
        $inModal = $this->control('<x-neura::modal size="xl"><x-neura::select>'.self::OPTION.'</x-neura::select></x-neura::modal>');
        $large = $this->control('<x-neura::select size="xl">'.self::OPTION.'</x-neura::select>');

        $this->assertNotSame($alone, $inModal);
        $this->assertSame($large, $inModal);
    }

    /** The view's own default, `neura_config('select', 'size')`, never leaves index.blade.php. */
    public function test_the_configs_size_is_not_read(): void
    {
        $before = $this->control('<x-neura::select>'.self::OPTION.'</x-neura::select>');
        config(['neura-kit.select.default.size' => 'xl']);
        $this->assertSame('xl', neura_config('select', 'size'));

        $this->assertSame($before, $this->control('<x-neura::select>'.self::OPTION.'</x-neura::select>'));
    }

    /** option.blade.php prints no $attributes. */
    public function test_an_options_attributes_are_dropped(): void
    {
        $html = Blade::render('<x-neura::select><x-neura::select.option value="a" label="A" class="font-bold" data-test="a" /></x-neura::select>');

        $this->assertStringNotContainsString('font-bold', $html);
        $this->assertStringNotContainsString('data-test', $html);
    }

    /** The slot's HTML, already escaped, is escaped again: an apostrophe in a name shows as &#039;. */
    public function test_an_option_named_by_its_slot_is_escaped_twice(): void
    {
        $html = Blade::render('<x-neura::select><x-neura::select.option value="a">{{ $name }}</x-neura::select.option></x-neura::select>', ['name' => "L'été"]);

        $this->assertStringContainsString('L&amp;#039;été', $html);
    }
}
