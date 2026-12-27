<?php

declare(strict_types=1);

namespace Neura\Kit\Support;

use Illuminate\Support\Facades\View;
use Stringable;
use WeakMap;

/**
 * An id for an element the app gave none.
 *
 * Livewire knows an element by its id from one render to the next: with a new one each time it takes
 * the element for another and replaces it, with the focus and what is being typed in it. In a Livewire
 * component the id is therefore the same at each render; elsewhere nothing is rendered twice and it is random.
 */
final class ElementId
{
    /** How many times each id was given while a component renders: WeakMap<component, array<string, int>> */
    private static ?WeakMap $given = null;

    /** The seed tells it from the others of its kind: the model or the name of a field, its label without one. */
    public static function for(string $prefix, mixed ...$seed): string
    {
        $component = View::shared('__livewire');

        if (! is_object($component)) {
            return $prefix.'-'.substr(md5(uniqid('', true)), 0, 8);
        }

        // A label may be a slot, which json_encode() gives without its text
        $seed = array_map(fn (mixed $part): mixed => $part instanceof Stringable ? (string) $part : $part, $seed);
        $id = $prefix.'-'.substr(md5($component->getId().json_encode($seed)), 0, 8);

        self::$given ??= new WeakMap;
        $given = self::$given[$component] ?? [];
        $given[$id] = ($given[$id] ?? 0) + 1;
        self::$given[$component] = $given;

        return $given[$id] === 1 ? $id : $id.'-'.$given[$id];
    }
}
