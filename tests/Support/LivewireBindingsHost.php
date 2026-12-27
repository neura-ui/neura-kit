<?php

namespace Neura\Kit\Tests\Support;

use Livewire\Component;

/** A Livewire page with the components that bind to it: WithoutLivewireTest's other half. */
class LivewireBindingsHost extends Component
{
    public string $activeTab = 'b';

    public array $picked = [];

    public string $body = '';

    public function render(): string
    {
        return <<<'BLADE'
            <div>
                <x-neura::tabs><x-neura::tabs.trigger value="a">A</x-neura::tabs.trigger></x-neura::tabs>
                <x-neura::checkbox.group wire:model.live="picked" />
                <x-neura::editor wire:model="body" />
            </div>
            BLADE;
    }
}
