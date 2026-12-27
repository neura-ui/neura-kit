<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\View;
use Livewire\Component;
use Livewire\LivewireManager;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\RequiresMethod;

/**
 * The fields that write their wire:model themselves: the view takes the attribute off the root and
 * tells the script what its modifier asks for. The scripts: tests/js/parity and tests/js/mention-input.
 */
class WireModelLiveTest extends TestCase
{
    private const FIELDS = [
        'signature-pad' => '<x-neura::signature-pad %s />',
        'mention-input' => '<x-neura::mention-input label="Reply" %s />',
        'number-field' => '<x-neura::number-field label="Seats" %s />',
    ];

    public function test_only_live_asks_for_a_request_at_each_change()
    {
        foreach (self::FIELDS as $name => $field) {
            $this->assertStringNotContainsString('wireLive', $this->render($field, ''), $name);

            foreach (['wire:model' => 'false', 'wire:model.live' => 'true', 'wire:model.live.debounce.300ms' => 'true', 'wire:model.blur' => 'false'] as $attribute => $live) {
                $html = $this->render($field, $attribute.'="held"');

                $this->assertStringContainsString('"wireProperty":"held","wireLive":'.$live, $html, "{$name}, {$attribute}");
                $this->assertStringNotContainsString('wire:model', $html, "{$name}, {$attribute}");
            }
        }
    }

    public function test_blur_change_and_lazy_send_once_the_field_is_left()
    {
        foreach (self::FIELDS as $name => $field) {
            foreach (['wire:model' => 0, 'wire:model.live' => 0, 'wire:model.blur' => 1, 'wire:model.change' => 1, 'wire:model.lazy' => 1] as $attribute => $times) {
                $this->assertSame($times, substr_count($this->render($field, $attribute.'="held"'), 'x-on:focusout="$root.contains($event.relatedTarget) || $nextTick(() => pushWire(true))"'), "{$name}, {$attribute}");
            }
        }
    }

    public function test_the_tree_takes_its_property_as_a_prop_or_as_wire_model()
    {
        $tree = '<x-neura::tree %s />';

        $this->assertStringContainsString("wireModel: null,\n", $this->render($tree, ''));
        $this->assertStringContainsString("wireModel: 'files', wireLive: false,", $this->render($tree, 'wire-model="files"'));
        $this->assertStringContainsString("wireModel: 'files', wireLive: false,", $this->render($tree, 'wire:model="files"'));

        $html = $this->render($tree, 'wire:model.live="files"');
        $this->assertStringContainsString("wireModel: 'files', wireLive: true,", $html);
        $this->assertStringNotContainsString('wire:model', $html);
    }

    #[RequiresMethod(LivewireManager::class, 'component')]
    public function test_a_checkbox_group_sends_at_once_with_live_only()
    {
        $component = new class extends Component {};
        $component->setId('page');
        View::share('__livewire', $component);

        try {
            $group = '<x-neura::checkbox.group %s />';

            $this->assertStringContainsString("entangle('held') ", $this->render($group, 'wire:model="held"'));
            $this->assertStringContainsString("entangle('held').live ", $this->render($group, 'wire:model.live="held"'));
        } finally {
            View::share('__livewire', null);
        }
    }

    private function render(string $view, string $attributes): string
    {
        return html_entity_decode(Blade::render(sprintf($view, $attributes)), ENT_QUOTES);
    }
}
