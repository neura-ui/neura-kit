<?php

declare(strict_types=1);

namespace Neura\Kit\Support\FloatingWindow\Contracts;

interface FloatingWindowComponent
{
    public function closeFloatingWindow(): void;

    public function closeFloatingWindowWithEvents(array $events): void;

    /**
     * What the window is opened with, unless the call says otherwise: width, height, minWidth,
     * minHeight, placement, draggable, resizable, expandable, closeOnEscape, destroyOnClose.
     *
     * @return array<string, mixed>
     */
    public static function floatingWindowAttributes(): array;
}
