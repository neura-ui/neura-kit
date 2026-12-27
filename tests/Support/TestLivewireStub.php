<?php

namespace Neura\Kit\Tests\Support;

use Livewire\Component;

/**
 * A Livewire component for tests that render one. In a file of its own, loaded only when
 * Livewire is installed: the suite also runs without it (the CI leg without Livewire).
 */
class TestLivewireStub extends Component
{
    public function render(): string
    {
        return '<div>stub</div>';
    }
}
