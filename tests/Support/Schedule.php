<?php

namespace Neura\Kit\Tests\Support;

use Livewire\Component;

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
