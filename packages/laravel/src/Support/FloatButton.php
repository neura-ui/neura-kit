<?php

declare(strict_types=1);

namespace Neura\Kit\Support;

use Neura\Kit\Support\Styles\ButtonStyles;

/**
 * Where a `<neura::float-button>` sits and how it looks. Shared by the button, its menu and its group.
 */
final class FloatButton
{
    public const POSITIONS = ['bottom-right', 'bottom-left', 'top-right', 'top-left'];

    public const DIRECTIONS = ['up', 'down', 'left', 'right'];

    /** From how many a count is written "99+". */
    private const MANY = 99;

    /** What goes on the element in the corner; the rest is for the button in it. */
    private const OUTER = '/^(class|style|(x-bind)?:(class|style)|x-(data|init|show|cloak|if|transition)\b.*|wire:(key|ignore|show|cloak|transition)\b.*)$/';

    public static function isOuter(string $attribute): bool
    {
        return preg_match(self::OUTER, $attribute) === 1;
    }

    /**
     * The corner, the distances to its edges, and the side its hints open on: the one with room.
     *
     * @return array{position: string, side: string, style: string}
     */
    public static function place(mixed $position, mixed $offset = null, mixed $offsetX = null, mixed $offsetY = null): array
    {
        $position = self::position($position);
        $offset ??= neura_config('float-button', 'offset') ?? 24;

        return [
            'position' => $position,
            'side' => str_ends_with($position, 'right') ? 'left' : 'right',
            'style' => '--nk-fab-x: '.self::length($offsetX ?? $offset).'; --nk-fab-y: '.self::length($offsetY ?? $offset).';',
        ];
    }

    public static function position(mixed $position): string
    {
        foreach ([$position, neura_config('float-button', 'position')] as $corner) {
            if (in_array($corner, self::POSITIONS, true)) {
                return $corner;
            }
        }

        return self::POSITIONS[0];
    }

    /** Where a menu opens: away from the edge its corner is on, unless told. */
    public static function direction(mixed $direction, string $position): string
    {
        return in_array($direction, self::DIRECTIONS, true)
            ? $direction
            : (str_starts_with($position, 'top') ? 'down' : 'up');
    }

    /**
     * What `<neura::button>` is given, and what is drawn under it: a float button is over the page,
     * so its shadow does not depend on its variant and nothing shows through it.
     *
     * @param  array{variant?: mixed, color?: mixed, size?: mixed, rounded?: mixed, shadow?: mixed}  $props
     * @return array{variant: mixed, color: mixed, size: string, rounded: string, shadow: string, look: string, radius: string}
     */
    public static function look(array $props): array
    {
        $default = fn (string $key): mixed => neura_config('float-button', $key);
        $variant = $props['variant'] ?? $default('variant') ?? 'dark';
        $rounded = $props['rounded'] ?? $default('rounded') ?? 'full';

        // A variant that names its color keeps it: `danger`, `danger-soft`.
        $color = $props['color'] ?? (in_array($variant, ButtonStyles::STYLES, true) ? $default('color') : null);

        return [
            'variant' => $variant,
            'color' => $color,
            'size' => $props['size'] ?? $default('size') ?? 'lg',
            'rounded' => $rounded,
            'shadow' => PackResolver::shadow($props['shadow'] ?? $default('shadow') ?? 'lg'),
            'look' => ButtonStyles::colorAndStyle($variant, $color, null)[1],
            'radius' => PackResolver::radiusValue($rounded),
        ];
    }

    /** A count as it is written; '' for a dot; null for none. */
    public static function count(mixed $badge): ?string
    {
        return match (true) {
            $badge === true, $badge === 'dot' => '',
            $badge === null, $badge === false, $badge === '' => null,
            is_numeric($badge) => $badge <= 0 ? null : ($badge > self::MANY ? self::MANY.'+' : (string) $badge),
            default => (string) $badge,
        };
    }

    /** A number is in pixels; a CSS length stays as it is. */
    private static function length(mixed $value): string
    {
        $value = trim((string) $value);

        return match (true) {
            is_numeric($value) => $value.'px',
            preg_match('/^[\w.%+\-*\/ ()]+$/', $value) === 1 => $value,
            default => '24px',
        };
    }
}
