<?php

namespace Neura\Kit\Tests\Support;

use Neura\Kit\Support\FloatingWindow\FloatingWindowComponent;

/** What the floating window manager opens in FloatingWindowManagerTest. */
class ManagedWindow extends FloatingWindowComponent
{
    public string $title = '';

    public ?WindowTone $tone = null;

    public static function floatingWindowAttributes(): array
    {
        return ['width' => 420, 'placement' => 'bottom-left'];
    }

    public function save(): void
    {
        $this->closeFloatingWindowWithEvents(['saved', 'notes.index' => ['refresh', ['id' => 4]]]);
    }

    public function render(): string
    {
        return <<<'BLADE'
        <div>
            <x-neura::floating-window.header>{{ $title }} {{ $tone?->name }}</x-neura::floating-window.header>
            <x-neura::floating-window.body>Lines</x-neura::floating-window.body>
        </div>
        BLADE;
    }
}
