<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Neura\Kit\Tests\TestCase;

/**
 * Three faults of <neura::event-calendar> that show before any script runs, and that the React and
 * Vue packages do not copy. Held as the view has them: a view put right says so here.
 */
class EventCalendarComponentTest extends TestCase
{
    public function test_a_style_of_the_app_s_own_takes_the_height_away(): void
    {
        $html = Blade::render('<x-neura::event-calendar date="2026-05-13" style="color: red" />');

        // A page keeps the first of two style attributes: the calendar has no height.
        $this->assertSame(1, preg_match('/style="color: red;?"\s+style="height: 40rem;"/', $html));
    }

    public function test_show_outside_days_changes_nothing_but_its_own_line_in_the_script(): void
    {
        $draw = fn (string $shown) => Blade::render('<x-neura::event-calendar date="2026-05-13" :show-outside-days="'.$shown.'" />');

        $this->assertSame($draw('true'), str_replace('showOutsideDays: false', 'showOutsideDays: true', $draw('false')));
    }

    public function test_a_long_title_widens_its_day_in_the_all_day_row(): void
    {
        $html = Blade::render('<x-neura::event-calendar date="2026-05-13" view="week" />');

        // Without min-w-0 a day of the row is as wide as its longest title, and the next days slide.
        $this->assertSame(1, substr_count($html, '<div class="flex flex-1 flex-col gap-1 p-1">'));
    }
}
