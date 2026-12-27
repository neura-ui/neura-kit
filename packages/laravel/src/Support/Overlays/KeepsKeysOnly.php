<?php

declare(strict_types=1);

namespace Neura\Kit\Support\Overlays;

use Illuminate\Contracts\Routing\UrlRoutable;

/**
 * A manager gives its component the model it is about once, when it draws it. From then on it holds
 * the model's key: were it to hold the model, Livewire would look for it on each request, and a
 * component that deletes what it shows would leave the manager unable to answer.
 */
trait KeepsKeysOnly
{
    public function dehydrateKeepsKeysOnly(): void
    {
        foreach ($this->components as $id => $component) {
            $this->components[$id]['arguments'] = array_map(
                fn (mixed $value): mixed => $value instanceof UrlRoutable ? $value->getRouteKey() : $value,
                $component['arguments'] ?? []
            );
        }
    }
}
