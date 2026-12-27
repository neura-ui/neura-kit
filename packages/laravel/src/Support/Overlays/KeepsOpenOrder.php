<?php

declare(strict_types=1);

namespace Neura\Kit\Support\Overlays;

/**
 * Which of its components a manager has open, and in which order. `components` cannot say: it also
 * holds those closed with `destroyOnClose: false`, kept until the last one closes, and one opened
 * again keeps its place in it.
 */
trait KeepsOpenOrder
{
    /** @var array<int, string> Their ids, the one in front last. */
    public array $opened = [];

    /** On a page drawn before the kit kept this order, all it holds is open. */
    public function hydrateKeepsOpenOrder(): void
    {
        if ($this->opened === [] && $this->activeComponent !== null) {
            $this->opened = array_keys($this->components);
        }
    }

    protected function bringToFront(string $id): void
    {
        $this->opened = [...array_diff($this->opened, [$id]), $id];
        $this->activeComponent = $id;
    }

    /**
     * Takes off the one in front, and as many of those under it.
     *
     * @return array<int, string> What has closed.
     */
    protected function takeFromFront(int $skipped = 0): array
    {
        $under = array_values(array_diff($this->opened, [$this->activeComponent]));
        $closed = [...($skipped > 0 ? array_splice($under, -$skipped) : []), $this->activeComponent];

        $this->opened = $under;
        $this->activeComponent = $under === [] ? null : end($under);

        return $closed;
    }
}
