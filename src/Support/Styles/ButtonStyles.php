<?php

namespace Neura\Kit\Support\Styles;

use Neura\Kit\Packs\Button\Color;
use Neura\Kit\Packs\Button\IconSize;
use Neura\Kit\Packs\Button\Size;
use Neura\Kit\Packs\Rounded;
use Neura\Kit\Packs\Shadow;
use Neura\Kit\Support\PackResolver;

/**
 * The classes of `<neura::button>`, resolved from its props.
 *
 * The Blade view calls this. @neura-kit/tokens runs the same steps in TypeScript
 * (packages/tokens/src/resolvers/button.ts), and tests/fixtures/button-styles.json holds
 * both to one output. Class literals stay in PHP: the app's Tailwind build scans src/,
 * so a class that only existed in the npm package would drop out of its CSS.
 *
 * This mirrors the view as it was, fallbacks included: an unknown variant, colour, size,
 * radius or shadow quietly falls back to the defaults below.
 */
final class ButtonStyles
{
    public const SEMANTIC_COLORS = ['primary', 'secondary', 'danger', 'success', 'warning', 'info'];

    public const TAILWIND_COLORS = [
        'slate', 'gray', 'zinc', 'neutral', 'stone',
        'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald',
        'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple',
        'fuchsia', 'pink', 'rose',
    ];

    public const STYLES = ['solid', 'dark', 'outline', 'soft', 'ghost'];

    /** The style a bare colour gets: `variant="primary"` renders dark, `variant="red"` solid. */
    public const DEFAULT_STYLE = ['primary' => 'dark', 'secondary' => 'dark'];

    /** Styles drawn without a shadow, whatever the `shadow` prop says. */
    public const FLAT_STYLES = ['ghost', 'soft'];

    public const BASE = [
        'relative inline-flex items-center font-medium justify-center gap-x-2 whitespace-nowrap transition-all duration-fast ease-standard',
        'disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none cursor-pointer',
    ];

    public const SLOTS = [
        '[&>[data-loading=true]:first-child]:flex',
        '[&>[data-loading=true]:first-child~*]:opacity-0',
        '[&_[data-slot=left-icon]]:shrink-0',
        '[&_[data-slot=right-icon]]:shrink-0',
    ];

    public const FALLBACK_COLOR = [
        'base' => 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 shadow-sm',
        'hover' => 'hover:bg-neutral-800 dark:hover:bg-neutral-200',
    ];

    /**
     * What the props fall back to, from config/neura-kit.php (`button.default` and `style`).
     *
     * @return array{size: mixed, rounded: mixed, shadow: mixed, variant: mixed, color: mixed, global: array{rounded: string, shadow: string, color: string}}
     */
    public static function defaults(): array
    {
        return [
            'size' => neura_config('button', 'size') ?? 'sm',
            'rounded' => neura_config('button', 'rounded'),
            'shadow' => neura_config('button', 'shadow'),
            'variant' => neura_config('button', 'variant') ?? 'primary',
            'color' => neura_config('button', 'color') ?? 'primary',
            'global' => [
                'rounded' => PackResolver::globalStyle('rounded'),
                'shadow' => PackResolver::globalStyle('shadow'),
                'color' => PackResolver::globalStyle('color'),
            ],
        ];
    }

    /**
     * `squared` is true when the slot is empty: the button is drawn square around its icon.
     *
     * @param  array{variant?: ?string, color?: ?string, size?: ?string, rounded?: ?string, shadow?: ?string, icon?: ?string, iconAfter?: ?string, iconVariant?: ?string, iconClasses?: mixed, orbSize?: mixed, squared?: bool}  $props
     * @param  array  $defaults  As returned by defaults().
     * @return array{class: array, iconClass: array, iconVariant: mixed, orbSize: mixed, color: mixed, style: string}
     */
    public static function resolve(array $props, array $defaults): array
    {
        $size = $props['size'] ?? $defaults['size'];
        $rounded = $props['rounded'] ?? $defaults['rounded'];
        $shadow = $props['shadow'] ?? $defaults['shadow'];
        $variant = $props['variant'] ?? $defaults['variant'];
        $icon = $props['icon'] ?? null;
        $iconAfter = $props['iconAfter'] ?? null;
        $squared = (bool) ($props['squared'] ?? false);

        [$color, $style] = self::colorAndStyle($variant, $props['color'] ?? null, $defaults['color']);

        $sizes = Size::default();
        $sizeConfig = $sizes[$size ?: 'sm'] ?? $sizes['sm'];
        $sizeClasses = $squared
            ? "{$sizeConfig['paddingSquared']} {$sizeConfig['base']}"
            : ($icon ? $sizeConfig['paddingWithIcon'] : ($iconAfter ? $sizeConfig['paddingWithIconAfter'] : $sizeConfig['padding'])).' '.$sizeConfig['base'];

        $colors = Color::all();
        $colorName = $color ?: $defaults['global']['color'];
        $colorConfig = $colors[$colorName][$style] ?? $colors['primary'][$style] ?? self::FALLBACK_COLOR;

        $shadowClass = in_array($style, self::FLAT_STYLES, true)
            ? 'shadow-none'
            : (Shadow::get($shadow ?: $defaults['global']['shadow']) ?? 'shadow-sm');

        $roundedClass = Rounded::get($rounded ?: $defaults['global']['rounded']) ?? 'rounded-lg';

        return [
            'class' => [
                ...self::BASE,
                $roundedClass,
                $shadowClass,
                ...self::SLOTS,
                $sizeClasses,
                self::stripShadow($colorConfig['base'] ?? ''),
                $colorConfig['hover'] ?? '',
            ],
            'iconClass' => [$props['iconClasses'] ?? null, $sizeConfig['icon'] ?? 'size-5'],
            'iconVariant' => $props['iconVariant'] ?? IconSize::variant()[$size] ?? 'mini',
            'orbSize' => $props['orbSize'] ?? IconSize::orb()[$size] ?? 16,
            'color' => $color,
            'style' => $style,
        ];
    }

    /**
     * Split a variant into colour and style: "danger-outline", a colour ("red"), a style
     * ("ghost", coloured from config) or anything else (primary).
     *
     * @return array{0: mixed, 1: string}
     */
    public static function colorAndStyle(mixed $variant, mixed $color, mixed $defaultColor): array
    {
        if (str_contains((string) $variant, '-')) {
            $parts = explode('-', (string) $variant, 2);

            return [$color ?? $parts[0], $parts[1]];
        }

        if (in_array($variant, [...self::SEMANTIC_COLORS, ...self::TAILWIND_COLORS])) {
            $color ??= $variant;

            return [$color, self::DEFAULT_STYLE[$color] ?? 'solid'];
        }

        if (in_array($variant, self::STYLES)) {
            return [$color ?? $defaultColor, $variant];
        }

        $color ??= 'primary';

        return [$color, self::DEFAULT_STYLE[$color] ?? 'solid'];
    }

    /** The colour pack carries a shadow; the `shadow` prop sets it instead. */
    public static function stripShadow(?string $classes): string
    {
        return trim((string) preg_replace('/\s*shadow-[^\s]+/', '', $classes ?? ''));
    }

    /**
     * Everything the TypeScript resolver needs besides the packs, exported to
     * @neura-kit/tokens by scripts/export-tokens.php.
     */
    public static function tokens(): array
    {
        return [
            'semanticColors' => self::SEMANTIC_COLORS,
            'tailwindColors' => self::TAILWIND_COLORS,
            'styles' => self::STYLES,
            'defaultStyle' => self::DEFAULT_STYLE,
            'flatStyles' => self::FLAT_STYLES,
            'base' => self::BASE,
            'slots' => self::SLOTS,
            'fallbackColor' => self::FALLBACK_COLOR,
        ];
    }
}
