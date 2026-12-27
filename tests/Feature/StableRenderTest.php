<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\View;
use Livewire\Component;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\DataProvider;

/**
 * A component drawn twice in a Livewire component is drawn the same twice. Livewire compares the page
 * with its new render: an id made at random makes a new element of each, and the one there is replaced,
 * with the focus and what was being typed in it.
 */
class StableRenderTest extends TestCase
{
    public function test_each_component_is_drawn_the_same_at_each_render()
    {
        $changed = [];

        foreach ($this->examples() as ['name' => $name, 'blade' => $blade]) {
            [$first, $second] = [$this->draw($blade), $this->draw($blade)];

            if ($first !== $second) {
                $changed[] = $name.': '.$this->difference($first, $second);
            }
        }

        $this->assertSame([], $changed);
    }

    public function test_two_of_a_kind_have_an_id_each()
    {
        preg_match_all('/id="(nk-num-[^"]+)-hint"/', $this->draw('<x-neura::number-field label="Seats" /><x-neura::number-field label="Seats" />'), $ids);

        $this->assertCount(2, array_unique($ids[1]));
    }

    public function test_a_box_keeps_the_id_of_its_label()
    {
        $box = '<x-neura::checkbox wire:model="terms" label="I accept" />';

        $this->assertMatchesRegularExpression('/ id="nk-checkbox-[0-9a-f]{8}"/', $this->draw($box));
        $this->assertSame($this->draw($box), $this->draw($box));
    }

    public function test_boxes_with_the_same_words_are_told_apart()
    {
        $box = '<x-neura::checkbox label="Accept" /><x-neura::checkbox variant="cards" label="Pro" description="Five seats" />';
        preg_match_all('/\sid="((?:nk-checkbox|desc)-[^"]+)"/', $this->draw($box.$box), $ids);

        $this->assertGreaterThanOrEqual(4, count($ids[1]));
        $this->assertSame($ids[1], array_unique($ids[1]));
    }

    public function test_a_field_drawn_before_it_leaves_its_id_alone()
    {
        $field = '<x-neura::number-field label="Seats" wire:model="seats" />';
        preg_match('/id="(nk-num-[^"]+)-hint"/', $this->draw($field), $id);

        $this->assertStringContainsString("id=\"{$id[1]}\"", $this->draw('<x-neura::number-field label="Rows" wire:model="rows" />'.$field));
    }

    public function test_a_label_given_as_a_slot_counts_by_its_text()
    {
        $group = fn (string $label): string => "<x-neura::navlist.group><x-slot:label>{$label}</x-slot:label></x-neura::navlist.group>";
        preg_match('/id="(navlist-group-[^"]+)"/', $this->draw($group('Work')), $id);

        $this->assertStringContainsString("id=\"{$id[1]}\"", $this->draw($group('Home').$group('Work')));
    }

    public function test_elsewhere_two_pages_never_share_one()
    {
        $this->assertNotSame(neura_id('nk-num', 'seats'), neura_id('nk-num', 'seats'));
    }

    /**
     * What a script puts in an element is not in Livewire's answer, which would take it away: the
     * wheels of a date reel, the arrows of a diagram, the fill of the days chosen.
     */
    #[DataProvider('drawnByAScript')]
    public function test_what_a_script_draws_is_left_alone(string $blade, string $element)
    {
        $this->assertMatchesRegularExpression('/<\w+[^>]*'.$element.'[^>]*\swire:ignore/', $this->draw($blade));
    }

    /** @return array<string, array{string, string}> */
    public static function drawnByAScript(): array
    {
        return [
            'activity rings' => ['<x-neura::activity-rings :metrics="[]" />', 'data-rings'],
            'calendar' => ['<x-neura::calendar />', 'class="nk-cal-days"'],
            'date reel' => ['<x-neura::date-reel />', 'class="nk-reel-stage"'],
            'flow' => ['<x-neura::flow />', 'x-ref="edgeLayer"'],
            'map' => ['<x-neura::map />', 'x-ref="viewport"'],
            'mention input' => ['<x-neura::mention-input />', 'class="nk-mention-mirror"'],
            'number field' => ['<x-neura::number-field />', 'class="nk-num-reels"'],
        ];
    }

    /** @return list<array{name: string, blade: string, html: string}> */
    private function examples(): array
    {
        return json_decode(file_get_contents(__DIR__.'/../fixtures/markup.json'), true, flags: JSON_THROW_ON_ERROR);
    }

    /** Each request makes the Livewire component anew, under the id it had. */
    private function draw(string $blade): string
    {
        if (! class_exists(Component::class)) {
            $this->markTestSkipped('Only a Livewire page is drawn again.');
        }

        $component = new class extends Component {};
        $component->setId('page');

        View::share('__livewire', $component);

        try {
            return Blade::render($blade);
        } finally {
            View::share('__livewire', null);
        }
    }

    private function difference(string $first, string $second): string
    {
        $at = strspn($first ^ $second, "\0");

        return substr($first, max(0, $at - 60), 90);
    }
}
