<?php

declare(strict_types=1);

namespace Neura\Kit\Support\FloatingWindow;

use Neura\Kit\Support\PackResolver;

/** What a window is given to work with: what the call or the tag says, else the kit's config. */
final class WindowSettings
{
    public const EDGES = ['n', 'e', 's', 'w', 'ne', 'se', 'sw', 'nw'];

    /**
     * @param  array<string, mixed>  $given
     * @return array<string, mixed>
     */
    public static function make(array $given): array
    {
        $or = fn (string $name, string $config): mixed => $given[$name] ?? neura_config('floating-window', $config);

        return [
            'width' => $or('width', 'width'),
            'height' => $or('height', 'height'),
            'minWidth' => $or('minWidth', 'min-width'),
            'minHeight' => $or('minHeight', 'min-height'),
            'placement' => $or('placement', 'placement'),
            'draggable' => (bool) ($given['draggable'] ?? true),
            'resizable' => (bool) ($given['resizable'] ?? true),
            'expandable' => (bool) ($given['expandable'] ?? true),
            'closeOnEscape' => (bool) $or('closeOnEscape', 'close-on-escape'),
        ];
    }

    /**
     * Those of a window the manager opened. Kept, its component stays once it is closed.
     *
     * @param  array<string, mixed>  $given
     * @return array<string, mixed>
     */
    public static function managed(string $id, array $given): array
    {
        return self::make($given) + ['id' => $id, 'managed' => true, 'kept' => ($given['destroyOnClose'] ?? true) === false];
    }

    public static function look(): string
    {
        return implode(' ', array_filter([
            'nk-window',
            PackResolver::rounded(neura_config('floating-window', 'rounded')),
            PackResolver::shadow(neura_config('floating-window', 'shadow')),
        ]));
    }
}
