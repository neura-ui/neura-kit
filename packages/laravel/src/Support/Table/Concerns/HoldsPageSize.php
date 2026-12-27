<?php

declare(strict_types=1);

namespace Neura\Kit\Support\Table\Concerns;

/**
 * The page may ask for more rows or fewer, within a limit: `perPage` is public for that, and the
 * browser can write anything in it. A trait's hook, so that a table with an updatedPerPage() of its
 * own is held to it too. What the table itself sets is left as it is.
 */
trait HoldsPageSize
{
    /** The most rows a page may ask for at once. */
    protected function maxPerPage(): int
    {
        return 500;
    }

    public function updatedHoldsPageSize(string $property): void
    {
        if ($property === 'perPage') {
            $this->perPage = max(1, min($this->perPage, $this->maxPerPage()));
        }
    }
}
