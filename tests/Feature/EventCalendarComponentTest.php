<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Livewire\Component;
use Livewire\Livewire;
use Neura\Kit\Packs\EventCalendar\Size;
use Neura\Kit\Tests\TestCase;

/** What <neura::event-calendar> draws before any script runs. */
class EventCalendarComponentTest extends TestCase
{
    public function test_a_style_of_the_app_s_own_adds_to_the_height(): void
    {
        $html = Blade::render('<x-neura::event-calendar date="2026-05-13" height="80vh" style="color: red" />');

        $this->assertSame(1, preg_match('/ style="(?<style>[^"]*)" class="nk-event-calendar /', $html, $root));
        $this->assertStringStartsWith('height: 80vh; ', $root['style']);
        $this->assertStringEndsWith('color: red;', $root['style']);
    }

    /** A prop without an effect: the month always shows the days around it, as the packages do, which have no such prop. */
    public function test_show_outside_days_changes_nothing(): void
    {
        $draw = fn (string $shown) => Blade::render('<x-neura::event-calendar date="2026-05-13" :show-outside-days="'.$shown.'" />');

        $this->assertSame($draw('true'), $draw('false'));
    }

    public function test_the_events_of_a_later_livewire_render_reach_the_script(): void
    {
        $this->assertStringNotContainsString('data-events=', Blade::render('<x-neura::event-calendar date="2026-05-13" />'));

        // The root keeps its attributes (wire:ignore.self): the script reads the events from a child.
        Livewire::test(Schedule::class)
            ->assertSeeHtml('<template x-ref="events" data-events="[]">')
            ->call('loadRange')
            ->assertSeeHtml('data-events="[{&quot;id&quot;:1,&quot;title&quot;:&quot;Stand-up&quot;');
    }

    /** Without `editable` nothing is to be taken; without `details` a click opens no card. */
    public function test_events_are_worked_with_only_when_asked(): void
    {
        $still = Blade::render('<x-neura::event-calendar date="2026-05-13" view="week" />');
        $worked = Blade::render('<x-neura::event-calendar date="2026-05-13" view="week" editable details :snap="30" />');

        foreach (['takeEvent(', 'takeEmpty(', 'nk-ec-grip', 'onEventKey(', "ask('event-delete'"] as $gesture) {
            $this->assertStringNotContainsString($gesture, $still);
            $this->assertStringContainsString($gesture, $worked);
        }
        $this->assertStringContainsString('\u0022snap\u0022:30', $worked);
    }

    /** A size of the app's own, written before the lines of the month had a height. */
    public function test_a_size_without_the_new_heights_still_draws(): void
    {
        config(['neura-kit.event-calendar.packs.sizes' => SizesOfBefore::class]);

        $this->assertStringContainsString('--nk-ec-bar: 24px; --nk-ec-head: 32px;', Blade::render('<x-neura::event-calendar date="2026-05-13" />'));
    }
}

class SizesOfBefore extends Size
{
    public static function default(): array
    {
        return array_map(fn (array $size) => array_diff_key($size, ['barHeight' => 1, 'dayHead' => 1]), parent::default());
    }
}

class Schedule extends Component
{
    public array $events = [];

    public function loadRange(): void
    {
        $this->events = [['id' => 1, 'title' => 'Stand-up', 'start' => '2026-05-13 09:00']];
    }

    public function render(): string
    {
        return '<div><x-neura::event-calendar date="2026-05-13" :events="$events" /></div>';
    }
}
