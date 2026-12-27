<?php

namespace Neura\Kit\Components\Atoms;

use Illuminate\View\View;
use Livewire\Attributes\Locked;
use Livewire\Component;
use Neura\Kit\Support\FloatingWindow\Concerns\ResolvesWindows;
use Neura\Kit\Support\FloatingWindow\WindowSettings;
use Neura\Kit\Support\Overlays\KeepsKeysOnly;

/**
 * The windows opened from code (`$this->floatingWindow(…)`, `NeuraKitFloatingWindow.open(…)`):
 * which components are open, and how. Where each one stands, which is in front and its motion
 * are the page's (resources/js/features/overlays/floating-window).
 */
class FloatingWindowManager extends Component
{
    use KeepsKeysOnly;
    use ResolvesWindows;

    /** @var array<string, array{name: string, arguments: array, attributes: array}> */
    #[Locked]
    public array $components = [];

    /** One component with the same arguments is one window. */
    public static function idFor(string $component, array $arguments): string
    {
        return md5($component.json_encode($arguments, JSON_UNESCAPED_SLASHES));
    }

    public function openFloatingWindow(string $component, array $arguments = [], array $attributes = []): void
    {
        $class = $this->windowClass($component);
        $id = static::idFor($component, $arguments);

        $given = array_filter($attributes, fn ($value) => $value !== null);

        // Open already, it comes to the front as it is; kept when it was closed, it takes what this opening gives.
        if (isset($this->components[$id])) {
            $this->components[$id]['attributes'] = $given + $this->components[$id]['attributes'];
            $this->dispatch('floating-window-front', id: $id, settings: $given === [] ? null : WindowSettings::managed($id, $this->components[$id]['attributes']));

            return;
        }

        $this->components[$id] = [
            'name' => $component,
            'arguments' => $this->windowArguments($class, $arguments),
            'attributes' => $given + $class::floatingWindowAttributes(),
        ];
    }

    public function closeFloatingWindow(string $id): void
    {
        unset($this->components[$id]);
    }

    public function render(): View
    {
        return view('neura::floating-window-manager.index');
    }
}
