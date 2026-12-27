<?php

declare(strict_types=1);

namespace Neura\Kit\Support\FloatingWindow;

use Livewire\Component;
use Neura\Kit\Support\FloatingWindow\Contracts\FloatingWindowComponent as FloatingWindowComponentContract;

/**
 * A Livewire component shown in a window over the page: `$this->floatingWindow(NoteWindow::class)->open()`.
 */
abstract class FloatingWindowComponent extends Component implements FloatingWindowComponentContract
{
    /**
     * Closes the window this component is in, and no other: the event starts from the component
     * and stops at its window.
     */
    public function closeFloatingWindow(): void
    {
        $this->dispatch('floating-window-close');
    }

    /**
     * @param  array<int|string, string|array{0: string, 1?: array}>  $events  an event, or
     *                                                                         [event, parameters], by the component it goes to (none: every one)
     */
    public function closeFloatingWindowWithEvents(array $events): void
    {
        foreach ($events as $component => $event) {
            [$name, $params] = is_array($event) ? [$event[0] ?? null, $event[1] ?? []] : [$event, []];

            if (! is_string($name)) {
                continue;
            }

            $dispatch = $this->dispatch($name, ...$params);

            if (! is_numeric($component)) {
                $dispatch->to($component);
            }
        }

        $this->closeFloatingWindow();
    }

    public static function floatingWindowAttributes(): array
    {
        return [];
    }
}
