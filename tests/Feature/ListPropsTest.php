<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\View;
use Illuminate\Support\Fluent;
use Illuminate\Support\LazyCollection;
use Illuminate\View\ComponentAttributeBag;
use Livewire\Component;
use Neura\Kit\Tests\TestCase;

/**
 * unset($items[0]) and collect($items)->filter() leave a gap in a list's keys, which JSON then writes
 * as an object: a component draws such a list as any other. What Livewire sends back later is held to
 * the same in tests/js/fields/fields.test.ts.
 */
class ListPropsTest extends TestCase
{
    public function test_a_list_with_a_gap_in_its_keys_is_drawn_as_any_list()
    {
        $changed = [];

        foreach ($this->lists() as $name => [$blade, $list]) {
            $whole = $this->draw($blade, $list);
            $gapped = $this->draw($blade, $this->withGaps($list));

            if ($whole !== $gapped) {
                $at = strspn($whole ^ $gapped, "\0");
                $changed[$name] = html_entity_decode(substr($gapped, max(0, $at - 40), 120));
            }
        }

        $this->assertSame([], $changed);
    }

    /** `:value="$event->starts_at"`, `:min="now()"`: a day, or an hour, as the app's clock has it, not UTC's. */
    public function test_a_date_object_is_the_day_and_the_hour_it_says()
    {
        foreach (['Pacific/Auckland', 'America/Los_Angeles'] as $zone) {
            $late = Carbon::parse('2026-05-13 23:30', $zone);
            $early = Carbon::parse('2026-05-13 00:30', $zone);

            foreach ([
                '<neura::calendar name="d" :value="$list" :min-date="$list" />' => '2026-05-13',
                '<neura::calendar name="d" multiple :value="[$list]" :disabled-dates="[$list]" />' => '2026-05-13',
                '<neura::date-picker name="d" :value="$list" :max-date="$list" />' => '2026-05-13',
            ] as $blade => $written) {
                foreach ([$late, $early] as $date) {
                    $this->assertSame($this->draw($blade, $written), $this->draw($blade, $date), "{$blade} {$date}");
                }
            }

            $this->assertSame($this->draw('<neura::time-picker name="t" :value="$list" :min="$list" />', '23:30'), $this->draw('<neura::time-picker name="t" :value="$list" :min="$list" />', $late));
            $this->assertSame($this->draw('<neura::time-grid name="g" :start="$list" />', '00:30'), $this->draw('<neura::time-grid name="g" :start="$list" />', $early));
        }
    }

    /** As a query gives them, one in the other: `Team::with('people')->get()`. */
    public function test_a_collection_is_drawn_as_the_array_it_holds()
    {
        $changed = [];
        $lists = [...$this->lists(), ...$this->maps()];

        foreach ($lists as $name => [$blade, $list]) {
            $array = $this->draw($blade, $list);
            $this->assertNotSame($this->draw($blade, []), $array, "{$name}: the list is not drawn, so nothing is checked");

            $kinds = ['collection' => $this->collected(...), 'lazy collection' => fn (array $list) => new LazyCollection($list)];
            // DB::table(…)->get()
            if (array_is_list($list) && is_array($list[0])) {
                $kinds['rows of a query without a model'] = fn (array $list) => collect($list)->map(fn (array $row) => (object) $row);
            }

            foreach ($kinds as $kind => $as) {
                try {
                    $drawn = $this->draw($blade, $as($list));
                } catch (\Throwable $e) {
                    $drawn = $e->getMessage();
                }

                if ($drawn !== $array) {
                    $at = strspn($drawn ^ $array, "\0");
                    $changed["{$name}, {$kind}"] = html_entity_decode(substr($drawn, max(0, $at - 40), 120));
                }
            }
        }

        $this->assertSame([], $changed);
    }

    public function test_a_paginator_is_its_page_and_a_record_its_values()
    {
        $people = [['id' => 1, 'name' => 'Ada'], ['id' => 2, 'name' => 'Grace']];
        $records = array_map(fn (array $person) => new Fluent($person), $people);

        $this->assertSame($people, neura_plain(new LengthAwarePaginator($records, 9, 2)));
        $this->assertSame(['people' => $people], neura_plain(['people' => collect($records)]));
        $this->assertSame([[1, 2], [3]], neura_list([5 => [1, 2], 7 => collect([3])]));

        // A generator gives a key again at each `yield from`, and an enum is written by its value.
        $this->assertSame([1, 2, 3], neura_list((function () {
            yield from [1, 2];
            yield from [3];
        })()));
        $this->assertSame(['a' => 1, 'b' => ['c' => 'cards']], neura_plain((object) ['a' => 1, 'b' => (object) ['c' => VariantForTest::Cards]]));

        // What is no list stays what it is.
        $attributes = new ComponentAttributeBag(['class' => 'a']);
        $day = Carbon::parse('2026-01-02');
        $this->assertSame(['text', 3, null, $attributes, $day], neura_plain(['text', 3, null, $attributes, $day]));
    }

    /** What is given by key, or beside the list a component is about. */
    private function maps(): array
    {
        $days = ['2026-01-05' => 3, '2026-01-06' => 9];

        return [
            'breadcrumbs, options' => ['<x-neura::breadcrumbs><x-neura::breadcrumbs.item label="Here" :options="$list" /></x-neura::breadcrumbs>', ['/a' => 'A', '/b' => 'B']],
            'button group, dropdown' => ['<x-neura::button-group :items="[[\'id\' => \'a\', \'label\' => \'A\']]" :dropdown="$list" />', ['label' => 'More', 'items' => [['id' => 'b', 'label' => 'B']]]],
            'chart' => ['<x-neura::chart type="bar" :data="$list" />', ['labels' => ['A', 'B'], 'datasets' => [['label' => 'One', 'data' => [1, 2]]]]],
            'chart, options' => ['<x-neura::chart type="bar" :data="[]" :options="$list" />', ['showGrid' => false, 'scales' => ['y' => ['min' => 1]]]],
            'command list' => ['<x-neura::command.list :commands="$list" />', [['label' => 'Home', 'href' => '/'], ['label' => 'Save', 'wire:click' => 'save']]],
            'contribution graph' => ['<x-neura::contribution-graph :data="$list" from="2026-01-01" to="2026-02-01" />', $days],
            'contribution graph, thresholds' => ['<x-neura::contribution-graph :data="[\'2026-01-05\' => 3]" from="2026-01-01" to="2026-02-01" :thresholds="$list" />', [1, 2, 3, 4]],
            'date reel, presets' => ['<x-neura::date-reel value="2026-01-05" :presets="$list" />', [['label' => 'New year', 'value' => '2026-01-01']]],
            'float button menu' => ['<x-neura::float-button.menu label="Create" :items="$list" />', [['label' => 'Page', 'method' => 'page'], ['label' => 'Folder', 'href' => '/folders/new']]],
            'flow, icons' => ['<x-neura::flow :nodes="[]" :icons="$list" />', ['check', 'plus']],
            'map, values' => ['<x-neura::map :values="$list" :colors="$list" :details="$list" />', ['FR' => 3, 'ES' => 4]],
            'map, territories' => ['<x-neura::map country="FR" :territories="$list" />', [['name' => 'Réunion', 'box' => [55.2, -21.4, 55.9, -20.8]]]],
            'network map, groups' => ['<x-neura::network-map :team="[[\'id\' => \'ada\']]" :groups="$list" />', [['id' => 'acme', 'people' => [['id' => 'bob', 'links' => ['ada']]]]]],
            'network map, strengths' => ['<x-neura::network-map :strengths="$list" />', [['id' => 'close', 'label' => 'Close', 'color' => 'success']]],
            'rating, labels' => ['<x-neura::rating :labels="$list" />', ['Bad', 'Poor', 'Fair', 'Good', 'Great']],
            'recurrence, frequencies' => ['<x-neura::recurrence start="2026-01-05" :frequencies="$list" />', ['daily', 'weekly']],
            'recurrence, suggestions' => ['<x-neura::recurrence start="2026-01-05" natural :suggestions="$list" />', ['every day', 'every friday']],
            'slider, histogram' => ['<x-neura::slider :histogram="$list" />', [1, 5, 2]],
            'slider, marks' => ['<x-neura::slider :marks="$list" />', [0 => 'Low', 100 => 'High']],
            'slider, steps' => ['<x-neura::slider :steps="$list" />', [1, 5, 20]],
            'tooltip, keys' => ['<x-neura::tooltip content="Run" :kbd="$list"><button>Run</button></x-neura::tooltip>', ['Ctrl', 'K']],
            'wizard, navigation' => ['<x-neura::wizard :step-property="false" :steps="$list"><x-neura::wizard.navigation /></x-neura::wizard>', ['Account', 'Plan', 'Done']],
        ];
    }

    private function collected(mixed $value): mixed
    {
        return is_array($value) ? collect($value)->map($this->collected(...)) : $value;
    }

    /** @return array<string, array{string, array<int, mixed>}> */
    private function lists(): array
    {
        $people = [['id' => 1, 'name' => 'Ada Lovelace'], ['id' => 2, 'name' => 'Grace Hopper']];

        return [
            'activity rings' => ['<x-neura::activity-rings :metrics="$list" />', [['id' => 'move', 'label' => 'Move', 'goal' => 100], ['id' => 'stand', 'label' => 'Stand', 'goal' => 12]]],
            'activity rings, days' => ['<x-neura::activity-rings :metrics="[[\'id\' => \'move\', \'label\' => \'Move\', \'goal\' => 100]]" :days="$list" />', [['id' => 'mon', 'label' => 'Mon', 'values' => ['move' => 10]], ['id' => 'tue', 'label' => 'Tue', 'values' => ['move' => 20]]]],
            'bars' => ['<x-neura::bars :data="$list" />', [['label' => 'A', 'value' => 1], ['label' => 'B', 'value' => 2]]],
            'button group' => ['<x-neura::button-group :items="$list" />', [['value' => 'a', 'label' => 'A'], ['value' => 'b', 'label' => 'B']]],
            'calendar, disabled dates' => ['<x-neura::calendar :disabled-dates="$list" />', ['2026-01-02', '2026-01-03']],
            'color picker' => ['<x-neura::color-picker :colors="$list" />', ['red', 'blue']],
            'command' => ['<x-neura::command :commands="$list" />', [['id' => 'a', 'name' => 'A'], ['id' => 'b', 'name' => 'B']]],
            'date picker, disabled dates' => ['<x-neura::date-picker :disabled-dates="$list" />', ['2026-01-02', '2026-01-03']],
            'event calendar' => ['<x-neura::event-calendar :events="$list" />', [['id' => 1, 'title' => 'A', 'start' => '2026-01-02 09:00'], ['id' => 2, 'title' => 'B', 'start' => '2026-01-03 09:00']]],
            'expanding button group' => ['<x-neura::expanding-button-group :items="$list" />', [['value' => 'a', 'label' => 'A', 'icon' => 'check'], ['value' => 'b', 'label' => 'B', 'icon' => 'plus']]],
            'file diff' => ['<x-neura::file-diff file="a.php" :rows="$list" />', [['type' => 'add', 'text' => 'one'], ['type' => 'del', 'text' => 'two']]],
            'file manager' => ['<x-neura::file-manager :items="$list" />', [['id' => 1, 'name' => 'a.txt'], ['id' => 2, 'name' => 'b.txt']]],
            'file manager, shortcuts' => ['<x-neura::file-manager :shortcuts="$list" />', [['id' => 'a', 'label' => 'A'], ['id' => 'b', 'label' => 'B']]],
            'filters' => ['<x-neura::filters :fields="$list" />', [['key' => 'plan', 'type' => 'select', 'options' => [['value' => 'a', 'label' => 'A'], ['value' => 'b', 'label' => 'B']]], ['key' => 'name', 'type' => 'text']]],
            'filters, value' => ['<x-neura::filters :fields="[[\'key\' => \'name\', \'type\' => \'text\']]" :value="$list" />', [['id' => 'f1', 'field' => 'name', 'operator' => 'contains', 'values' => ['a', 'b']]]],
            'flow' => ['<x-neura::flow :nodes="$list" />', [['id' => 'a', 'position' => ['x' => 0, 'y' => 0], 'data' => ['label' => 'A']], ['id' => 'b', 'position' => ['x' => 9, 'y' => 0], 'data' => ['label' => 'B']]]],
            'image gallery' => ['<x-neura::image-gallery :images="$list" />', [['src' => '/a.jpg', 'alt' => 'A'], ['src' => '/b.jpg', 'alt' => 'B']]],
            'kanban' => ['<x-neura::kanban :columns="$list" />', [['id' => 'a', 'title' => 'A', 'cards' => [['id' => 1, 'title' => 'One'], ['id' => 2, 'title' => 'Two']]], ['id' => 'b', 'title' => 'B', 'cards' => []]]],
            'map, markers' => ['<x-neura::map :markers="$list" />', [['lat' => 1, 'lng' => 2, 'label' => 'A'], ['lat' => 3, 'lng' => 4, 'label' => 'B']]],
            'mention input' => ['<x-neura::mention-input :people="$list" />', $people],
            'network map' => ['<x-neura::network-map :team="$list" />', [['id' => 'a', 'name' => 'Ada', 'role' => 'Dev'], ['id' => 'b', 'name' => 'Grace', 'role' => 'Ops']]],
            'phone input, countries' => ['<x-neura::phone-input :only-countries="$list" />', ['FR', 'US']],
            'rule builder' => ['<x-neura::rule-builder :fields="$list" />', [['key' => 'plan', 'label' => 'Plan', 'type' => 'select', 'options' => [['value' => 'a', 'label' => 'A'], ['value' => 'b', 'label' => 'B']]], ['key' => 'name', 'label' => 'Name', 'type' => 'text']]],
            'select, value' => ['<x-neura::select multiple name="kinds" :value="$list"><x-neura::select.option value="a" label="A" /><x-neura::select.option value="b" label="B" /></x-neura::select>', ['a', 'b']],
            'slider, range' => ['<x-neura::slider range :value="$list" />', [20, 60]],
            'sparkline' => ['<x-neura::sparkline :data="$list" />', [1, 4, 2]],
            'split button' => ['<x-neura::split-button :actions="$list" />', [['id' => 'a', 'label' => 'A'], ['id' => 'b', 'label' => 'B']]],
            'tags input' => ['<x-neura::tags-input :value="$list" />', ['a', 'b']],
            'tags input, suggestions' => ['<x-neura::tags-input :suggestions="$list" />', ['a', 'b']],
            'time dial' => ['<x-neura::time-dial :cities="$list" />', [['id' => 'par', 'name' => 'Paris', 'offset' => 60], ['id' => 'tyo', 'name' => 'Tokyo', 'offset' => 540]]],
            'todo list' => ['<x-neura::todo-list :items="$list" />', [['id' => 1, 'label' => 'One'], ['id' => 2, 'label' => 'Two']]],
            'tree' => ['<x-neura::tree :items="$list" />', [['id' => 'a', 'name' => 'a', 'type' => 'folder', 'children' => [['id' => 'b', 'name' => 'b', 'type' => 'file'], ['id' => 'c', 'name' => 'c', 'type' => 'file']]], ['id' => 'd', 'name' => 'd', 'type' => 'file']]],
            'web search' => ['<x-neura::web-search query="a" :sources="$list" />', [['title' => 'A', 'url' => 'https://a.test'], ['title' => 'B', 'url' => 'https://b.test']]],
            'wizard' => ['<x-neura::wizard :step-property="false" :steps="$list"><x-neura::wizard.steps /></x-neura::wizard>', ['Account', 'Done']],
        ];
    }

    private function withGaps(mixed $value): mixed
    {
        if (! is_array($value)) {
            return $value;
        }

        $gapped = [];

        foreach ($value as $key => $item) {
            $gapped[array_is_list($value) ? $key + 1 : $key] = $this->withGaps($item);
        }

        return $gapped;
    }

    private function draw(string $blade, mixed $list): string
    {
        // In a Livewire page where Livewire is installed, in a Blade one otherwise.
        if (class_exists(Component::class)) {
            $component = new class extends Component {};
            $component->setId('page');
            View::share('__livewire', $component);
        }

        try {
            $html = Blade::render($blade, ['list' => $list]);

            // Out of Livewire an id is drawn at random: two renders never share one.
            return class_exists(Component::class) ? $html : preg_replace('/(?<=-)[0-9a-f]{8}(?![0-9a-z])/', 'id', $html);
        } finally {
            View::share('__livewire', null);
        }
    }
}

enum VariantForTest: string
{
    case Cards = 'cards';
}
