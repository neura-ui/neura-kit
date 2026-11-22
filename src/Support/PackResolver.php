<?php

namespace Neura\Kit\Support;

use Illuminate\Support\Facades\Config;
use Neura\Kit\Packs\Alert;
use Neura\Kit\Packs\Avatar;
use Neura\Kit\Packs\Badge;
use Neura\Kit\Packs\Breadcrumbs;
use Neura\Kit\Packs\Button;
use Neura\Kit\Packs\Dropzone;
use Neura\Kit\Packs\EventCalendar;
use Neura\Kit\Packs\FileManager;
use Neura\Kit\Packs\Filters;
use Neura\Kit\Packs\Flow;
use Neura\Kit\Packs\HoverCard;
use Neura\Kit\Packs\RuleBuilder;
use Neura\Kit\Packs\Icon;
use Neura\Kit\Packs\IconStack;
use Neura\Kit\Packs\Input;
use Neura\Kit\Packs\Callout;
use Neura\Kit\Packs\Link;
use Neura\Kit\Packs\Map;
use Neura\Kit\Packs\Navlist;
use Neura\Kit\Packs\Orb;
use Neura\Kit\Packs\Rating;
use Neura\Kit\Packs\Recurrence;
use Neura\Kit\Packs\Navbar;
use Neura\Kit\Packs\Rounded;
use Neura\Kit\Packs\Shadow;
use Neura\Kit\Packs\Slider;
use Neura\Kit\Packs\Tabs;
use Neura\Kit\Packs\TimeGrid;
use Neura\Kit\Packs\TimePicker;
use Neura\Kit\Packs\Wizard;

class PackResolver
{
    public static function globalStyle(string $property): string
    {
        $style = Config::get("neura-kit.style.{$property}");

        if ($style instanceof \BackedEnum) {
            return $style->value;
        }

        return $style ?? self::defaultGlobalStyle($property);
    }

    protected static function defaultGlobalStyle(string $property): string
    {
        return match ($property) {
            'color' => 'primary',
            'rounded' => 'lg',
            'shadow' => 'sm',
            default => '',
        };
    }

    public static function packClass(string $component, string $pack): ?string
    {
        return Config::get("neura-kit.{$component}.packs.{$pack}");
    }

    public static function componentDefault(string $component, string $property): mixed
    {
        $value = Config::get("neura-kit.{$component}.default.{$property}");

        if ($value === 'global' || $value === null) {
            return self::globalStyle($property);
        }

        if ($value instanceof \BackedEnum) {
            return $value->value;
        }

        return $value;
    }

    public static function pack(string $component, string $pack, string $key): ?string
    {
        $packClass = self::packClass($component, $pack);

        if (! $packClass || ! class_exists($packClass)) {
            return null;
        }

        return $packClass::get($key);
    }

    public static function packAll(string $component, string $pack): array
    {
        $packClass = self::packClass($component, $pack);

        if (! $packClass || ! class_exists($packClass)) {
            return [];
        }

        return method_exists($packClass, 'all') ? $packClass::all() : $packClass::default();
    }

    public static function packWithVariant(string $component, string $pack, string $key, string $variant): ?array
    {
        $colors = self::packAll($component, $pack);

        return $colors[$key][$variant] ?? null;
    }

    public static function rounded(?string $value): string
    {
        $value = $value ?: self::globalStyle('rounded');

        return Rounded::get($value) ?? 'rounded-lg';
    }

    /**
     * Resolve a rounded token (e.g. "lg") from a config value or class name.
     */
    public static function roundedToken(?string $value): string
    {
        $value = $value ?: self::globalStyle('rounded');

        if ($value === 'global') {
            $value = self::globalStyle('rounded');
        }

        if (str_starts_with($value, 'rounded-')) {
            return substr($value, strlen('rounded-')) ?: 'lg';
        }

        return Rounded::get($value) ? $value : 'lg';
    }

    /**
     * Background and text classes for a selected cell (a calendar day, a time
     * option), taken from the primary dark button so a selection reads like one.
     *
     * @return array{0: string, 1: string}
     */
    public static function selectionClasses(): array
    {
        $color = self::buttonColor('primary', 'dark');
        $base = trim(str_replace(
            ' shadow-sm',
            '',
            $color['base'] ?? 'bg-primary-900 text-white dark:bg-primary-100 dark:text-primary-900',
        ));

        $background = [];
        $text = [];

        foreach (preg_split('/\s+/', $base) as $part) {
            if (str_contains($part, 'bg-')) {
                $background[] = $part;
            } elseif (str_contains($part, 'text-')) {
                $text[] = $part;
            }
        }

        return [
            implode(' ', $background) ?: 'bg-primary-900 dark:bg-primary-100',
            implode(' ', $text) ?: 'text-white dark:text-primary-900',
        ];
    }

    /**
     * The CSS length behind a rounded token, for a component that derives
     * inner radii from its own (a menu item inset by the menu's padding).
     */
    public static function radiusValue(?string $value): string
    {
        return match ($token = self::roundedToken($value)) {
            'none' => '0px',
            'full' => 'calc(infinity * 1px)',
            default => "var(--radius-{$token})",
        };
    }

    /**
     * Leading / trailing rounded utilities.
     * All branches return complete class literals so Tailwind can scan them.
     *
     * @return array{0: string, 1: string}
     */
    public static function roundedSides(?string $value): array
    {
        return match (self::roundedToken($value)) {
            'none' => ['rounded-l-none', 'rounded-r-none'],
            'sm' => ['rounded-l-sm', 'rounded-r-sm'],
            'md' => ['rounded-l-md', 'rounded-r-md'],
            'lg' => ['rounded-l-lg', 'rounded-r-lg'],
            'xl' => ['rounded-l-xl', 'rounded-r-xl'],
            '2xl' => ['rounded-l-2xl', 'rounded-r-2xl'],
            '3xl' => ['rounded-l-3xl', 'rounded-r-3xl'],
            'full' => ['rounded-l-full', 'rounded-r-full'],
            default => ['rounded-l-lg', 'rounded-r-lg'],
        };
    }

    /**
     * Logical (start / end) rounded utilities, RTL-aware.
     * All branches return complete class literals so Tailwind can scan them.
     *
     * @return array{0: string, 1: string}
     */
    public static function roundedSidesLogical(?string $value): array
    {
        return match (self::roundedToken($value)) {
            'none' => ['rounded-s-none', 'rounded-e-none'],
            'sm' => ['rounded-s-sm', 'rounded-e-sm'],
            'md' => ['rounded-s-md', 'rounded-e-md'],
            'lg' => ['rounded-s-lg', 'rounded-e-lg'],
            'xl' => ['rounded-s-xl', 'rounded-e-xl'],
            '2xl' => ['rounded-s-2xl', 'rounded-e-2xl'],
            '3xl' => ['rounded-s-3xl', 'rounded-e-3xl'],
            'full' => ['rounded-s-full', 'rounded-e-full'],
            default => ['rounded-s-lg', 'rounded-e-lg'],
        };
    }

    /**
     * OTP cell first/last rounded variant classes (complete literals for Tailwind).
     *
     * @return array{0: string, 1: string}
     */
    public static function otpInputRounded(?string $value): array
    {
        return match (self::roundedToken($value)) {
            'none' => ['[&:where(&:first-child)]:rounded-l-none', '[&:where(&:last-child)]:rounded-r-none'],
            'sm' => ['[&:where(&:first-child)]:rounded-l-sm', '[&:where(&:last-child)]:rounded-r-sm'],
            'md' => ['[&:where(&:first-child)]:rounded-l-md', '[&:where(&:last-child)]:rounded-r-md'],
            'lg' => ['[&:where(&:first-child)]:rounded-l-lg', '[&:where(&:last-child)]:rounded-r-lg'],
            'xl' => ['[&:where(&:first-child)]:rounded-l-xl', '[&:where(&:last-child)]:rounded-r-xl'],
            '2xl' => ['[&:where(&:first-child)]:rounded-l-2xl', '[&:where(&:last-child)]:rounded-r-2xl'],
            '3xl' => ['[&:where(&:first-child)]:rounded-l-3xl', '[&:where(&:last-child)]:rounded-r-3xl'],
            'full' => ['[&:where(&:first-child)]:rounded-l-full', '[&:where(&:last-child)]:rounded-r-full'],
            default => ['[&:where(&:first-child)]:rounded-l-lg', '[&:where(&:last-child)]:rounded-r-lg'],
        };
    }

    /**
     * OTP group rounded classes around separators (complete literals for Tailwind).
     *
     * @return array{0: string, 1: string}
     */
    public static function otpGroupRounded(?string $value): array
    {
        return match (self::roundedToken($value)) {
            'none' => [
                '[&:where(&>[data-slot=otp-input]:has(+[data-slot=separator]))]:rounded-r-none',
                '[&:where(&>[data-slot=separator]+[data-slot=otp-input])]:rounded-l-none',
            ],
            'sm' => [
                '[&:where(&>[data-slot=otp-input]:has(+[data-slot=separator]))]:rounded-r-sm',
                '[&:where(&>[data-slot=separator]+[data-slot=otp-input])]:rounded-l-sm',
            ],
            'md' => [
                '[&:where(&>[data-slot=otp-input]:has(+[data-slot=separator]))]:rounded-r-md',
                '[&:where(&>[data-slot=separator]+[data-slot=otp-input])]:rounded-l-md',
            ],
            'lg' => [
                '[&:where(&>[data-slot=otp-input]:has(+[data-slot=separator]))]:rounded-r-lg',
                '[&:where(&>[data-slot=separator]+[data-slot=otp-input])]:rounded-l-lg',
            ],
            'xl' => [
                '[&:where(&>[data-slot=otp-input]:has(+[data-slot=separator]))]:rounded-r-xl',
                '[&:where(&>[data-slot=separator]+[data-slot=otp-input])]:rounded-l-xl',
            ],
            '2xl' => [
                '[&:where(&>[data-slot=otp-input]:has(+[data-slot=separator]))]:rounded-r-2xl',
                '[&:where(&>[data-slot=separator]+[data-slot=otp-input])]:rounded-l-2xl',
            ],
            '3xl' => [
                '[&:where(&>[data-slot=otp-input]:has(+[data-slot=separator]))]:rounded-r-3xl',
                '[&:where(&>[data-slot=separator]+[data-slot=otp-input])]:rounded-l-3xl',
            ],
            'full' => [
                '[&:where(&>[data-slot=otp-input]:has(+[data-slot=separator]))]:rounded-r-full',
                '[&:where(&>[data-slot=separator]+[data-slot=otp-input])]:rounded-l-full',
            ],
            default => [
                '[&:where(&>[data-slot=otp-input]:has(+[data-slot=separator]))]:rounded-r-lg',
                '[&:where(&>[data-slot=separator]+[data-slot=otp-input])]:rounded-l-lg',
            ],
        };
    }

    public static function shadow(?string $value): string
    {
        $value = $value ?: self::globalStyle('shadow');

        return Shadow::get($value) ?? 'shadow-sm';
    }

    public static function dropShadow(?string $value): string
    {
        $value = $value ?: self::globalStyle('shadow');

        return match ($value) {
            'none' => 'drop-shadow-none',
            'sm' => 'drop-shadow-sm',
            'base' => 'drop-shadow',
            'md' => 'drop-shadow-md',
            'lg' => 'drop-shadow-lg',
            'xl' => 'drop-shadow-xl',
            '2xl' => 'drop-shadow-2xl',
            default => 'drop-shadow-lg',
        };
    }

    public static function buttonSize(?string $size): array
    {
        $size = $size ?: 'sm';
        $sizes = Button\Size::default();

        return $sizes[$size] ?? $sizes['sm'];
    }

    public static function buttonColor(?string $color, string $variant = 'solid'): array
    {
        $color = $color ?: self::globalStyle('color');
        $colors = Button\Color::all();

        return $colors[$color][$variant] ?? $colors['primary'][$variant] ?? [
            'base' => 'bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 shadow-sm',
            'hover' => 'hover:bg-neutral-800 dark:hover:bg-neutral-200',
        ];
    }

    public static function badgeSize(?string $size, bool $pill = false): string
    {
        $size = $size ?: 'sm';
        if ($pill) {
            $sizes = Badge\Size::pill();
        } else {
            $sizes = Badge\Size::default();
        }

        return $sizes[$size] ?? $sizes['sm'];
    }

    public static function badgeColor(?string $color, string $variant = 'solid'): string
    {
        $color = $color ?: self::globalStyle('color');
        $colors = Badge\Color::all();

        return $colors[$color][$variant] ?? $colors['secondary'][$variant] ?? 'bg-neutral-200 text-neutral-800';
    }

    public static function avatarSize(?string $size): array
    {
        $size = $size ?: 'md';
        $sizes = Avatar\Size::default();

        return $sizes[$size] ?? $sizes['md'];
    }

    public static function avatarColor(?string $color): string
    {
        $color = $color ?: 'neutral';
        $colors = Avatar\Color::default();

        return $colors[$color] ?? $colors['neutral'];
    }

    public static function orbMode(?string $state): string
    {
        $state = $state ?: (self::componentDefault('orb', 'state') ?: 'searching');
        $map = self::packAll('orb', 'states') ?: Orb\State::all();

        return $map[$state] ?? 'globe';
    }

    public static function orbColor(?string $color): string
    {
        $color = $color ?: (self::componentDefault('orb', 'color') ?: 'foreground');
        $colors = self::packAll('orb', 'colors') ?: Orb\Color::all();

        return $colors[$color] ?? $colors['foreground'] ?? 'text-fg';
    }

    public static function iconAnimationTrigger(?string $animate): string
    {
        if (! $animate) {
            return 'loop';
        }

        $map = self::packAll('icon', 'animations') ?: Icon\Animation::all();

        return $map[$animate] ?? 'loop';
    }

    public static function iconStackSize(?string $size): array
    {
        $size = $size ?: self::componentDefault('icon-stack', 'size') ?: 'md';
        $sizes = self::packAll('icon-stack', 'sizes') ?: IconStack\Size::all();

        return $sizes[$size] ?? $sizes['md'];
    }

    public static function iconStackColor(?string $color): array
    {
        $color = $color ?: self::componentDefault('icon-stack', 'color') ?: 'foreground';
        $colors = self::packAll('icon-stack', 'colors') ?: IconStack\Color::all();

        return $colors[$color] ?? $colors['foreground'];
    }

    public static function inputSize(?string $size): string
    {
        $size = $size ?: 'md';
        $sizes = Input\Size::default();

        return $sizes[$size] ?? $sizes['md'];
    }

    public static function inputColor(string $element = 'base'): array
    {
        $colors = Input\Color::default();

        return $colors[$element] ?? $colors['base'];
    }

    public static function dropzoneSize(?string $size): array
    {
        $size = $size ?: self::componentDefault('dropzone', 'size') ?: 'md';
        $sizes = self::packAll('dropzone', 'sizes') ?: Dropzone\Size::all();

        return $sizes[$size] ?? $sizes['md'];
    }

    public static function dropzoneColor(?string $element = null): array
    {
        $colors = self::packAll('dropzone', 'colors') ?: Dropzone\Color::all();

        if ($element === null) {
            return $colors;
        }

        return (array) ($colors[$element] ?? []);
    }

    public static function dropzoneVariant(?string $variant): array
    {
        $variant = $variant ?: self::componentDefault('dropzone', 'variant') ?: 'default';
        $variants = self::packAll('dropzone', 'variants') ?: Dropzone\Variant::all();

        return $variants[$variant] ?? $variants['default'];
    }

    public static function fileManagerSize(?string $size): array
    {
        $size = $size ?: self::componentDefault('file-manager', 'size') ?: 'md';
        $sizes = self::packAll('file-manager', 'sizes') ?: FileManager\Size::all();

        return $sizes[$size] ?? $sizes['md'];
    }

    public static function fileManagerColor(?string $element = null): array
    {
        $colors = self::packAll('file-manager', 'colors') ?: FileManager\Color::all();

        if ($element === null) {
            return $colors;
        }

        return (array) ($colors[$element] ?? []);
    }

    public static function filtersSize(?string $size): array
    {
        $size = $size ?: 'sm';
        $sizes = Filters\Size::default();

        return $sizes[$size] ?? $sizes['sm'];
    }

    /**
     * Every look of the native map, by name.
     *
     * @return array<string, array<string, string|null>>
     */
    public static function mapStyles(): array
    {
        return self::packAll('map', 'styles') ?: Map\Style::all();
    }

    /**
     * The name of a map look, an unknown one falling back to the configured default.
     */
    public static function mapStyleName(?string $style): string
    {
        $styles = self::mapStyles();
        $default = Config::get('neura-kit.map.default.style') ?: 'standard';

        if ($style !== null && isset($styles[$style])) {
            return $style;
        }

        return isset($styles[$default]) ? $default : array_key_first($styles);
    }

    /**
     * The resolutions of a dataset the map names (`countries`), coarsest first, each with the
     * zoom it is drawn from; a URL is one resolution of its own.
     *
     * @return list<array{url: string, from: float}>
     */
    public static function mapDataset(string $dataset): array
    {
        $datasets = Config::get('neura-kit.map.datasets') ?: \Neura\Kit\NeuraKitConfig::map()['datasets'];
        $detailZoom = (float) (self::mapSetting('detail_zoom') ?? 4);
        $levels = array_values((array) ($datasets[$dataset] ?? $dataset));

        return array_map(
            fn (string|array $level, int $index): array => [
                'url' => is_array($level) ? (string) $level['url'] : $level,
                'from' => (float) (is_array($level) && isset($level['from']) ? $level['from'] : ($index === 0 ? 0 : $detailZoom + ($index - 1) * 2)),
            ],
            $levels,
            array_keys($levels),
        );
    }

    /**
     * A map setting (`detail_zoom`, `credit`), falling back to the kit's defaults.
     */
    public static function mapSetting(string $key): mixed
    {
        return Config::get("neura-kit.map.{$key}") ?? \Neura\Kit\NeuraKitConfig::map()[$key] ?? null;
    }

    public static function filtersVariant(?string $variant): array
    {
        $variant = $variant ?: self::componentDefault('filters', 'variant') ?: 'default';
        $variants = self::packAll('filters', 'variants') ?: Filters\Variant::all();

        return $variants[$variant] ?? $variants['default'];
    }

    public static function ruleBuilderSize(?string $size): array
    {
        $size = $size ?: 'sm';
        $sizes = RuleBuilder\Size::default();

        return $sizes[$size] ?? $sizes['sm'];
    }

    public static function timePickerSize(?string $size): array
    {
        $size = $size ?: self::componentDefault('time-picker', 'size') ?: 'md';
        $sizes = self::packAll('time-picker', 'sizes') ?: TimePicker\Size::all();

        return $sizes[$size] ?? $sizes['md'];
    }

    /** Looks of the flow: name => class, connection drawing and shape sizes. */
    public static function flowThemes(): array
    {
        return self::packAll('flow', 'themes') ?: Flow\Theme::all();
    }

    /** A known theme, else the configured default, else `classic`. */
    public static function flowTheme(?string $theme): string
    {
        $themes = self::flowThemes();
        $default = self::componentDefault('flow', 'theme');
        $default = is_string($default) && isset($themes[$default]) ? $default : 'classic';

        return $theme !== null && isset($themes[$theme]) ? $theme : $default;
    }

    /** Node shapes of the flow and their default sizes. */
    public static function flowShapes(): array
    {
        return self::packAll('flow', 'shapes') ?: Flow\Shape::all();
    }

    /** Card styles of the flow: name => class on the node. */
    public static function flowVariants(): array
    {
        return self::packAll('flow', 'variants') ?: Flow\Variant::all();
    }

    /** A known shape, else the configured default, else `card`. */
    public static function flowShape(?string $shape): string
    {
        $shapes = self::flowShapes();
        $default = self::componentDefault('flow', 'shape');
        $default = is_string($default) && isset($shapes[$default]) ? $default : 'card';

        return $shape !== null && isset($shapes[$shape]) ? $shape : $default;
    }

    /** A known card style, else the configured default, else `elevated`. */
    public static function flowVariant(?string $variant): string
    {
        $variants = self::flowVariants();
        $default = self::componentDefault('flow', 'variant');
        $default = is_string($default) && isset($variants[$default]) ? $default : 'elevated';

        return $variant !== null && isset($variants[$variant]) ? $variant : $default;
    }

    public static function timeGridSize(?string $size): array
    {
        $size = $size ?: self::componentDefault('time-grid', 'size') ?: 'md';
        $sizes = self::packAll('time-grid', 'sizes') ?: TimeGrid\Size::all();

        return $sizes[$size] ?? $sizes['md'];
    }

    public static function breadcrumbsSize(?string $size): array
    {
        $size = $size ?: self::componentDefault('breadcrumbs', 'size') ?: 'md';
        $sizes = self::packAll('breadcrumbs', 'sizes') ?: Breadcrumbs\Size::all();

        return $sizes[$size] ?? $sizes['md'];
    }

    public static function sliderSize(?string $size): array
    {
        $size = $size ?: self::componentDefault('slider', 'size') ?: 'md';
        $sizes = self::packAll('slider', 'sizes') ?: Slider\Size::all();

        return $sizes[$size] ?? $sizes['md'];
    }

    public static function ratingSize(?string $size): array
    {
        $size = $size ?: self::componentDefault('rating', 'size') ?: 'md';
        $sizes = self::packAll('rating', 'sizes') ?: Rating\Size::all();

        return $sizes[$size] ?? $sizes['md'];
    }

    public static function hoverCardSize(?string $size): array
    {
        $size = $size ?: self::componentDefault('hover-card', 'size') ?: 'md';
        $sizes = self::packAll('hover-card', 'sizes') ?: HoverCard\Size::all();

        return $sizes[$size] ?? $sizes['md'];
    }

    public static function recurrenceSize(?string $size): array
    {
        $size = $size ?: self::componentDefault('recurrence', 'size') ?: 'md';
        $sizes = self::packAll('recurrence', 'sizes') ?: Recurrence\Size::all();

        return $sizes[$size] ?? $sizes['md'];
    }

    public static function eventCalendarSize(?string $size): array
    {
        $size = $size ?: self::componentDefault('event-calendar', 'size') ?: 'md';
        $sizes = self::packAll('event-calendar', 'sizes') ?: EventCalendar\Size::all();

        return $sizes[$size] ?? $sizes['md'];
    }

    public static function alertColor(?string $type): array
    {
        $type = $type ?: 'info';
        $colors = Alert\Color::default();

        return $colors[$type] ?? $colors['info'];
    }

    public static function wizardColor(?string $color): array
    {
        $color = $color ?: self::componentDefault('wizard', 'color') ?: 'neutral';
        $colors = self::packAll('wizard', 'colors') ?: Wizard\Color::all();

        return $colors[$color] ?? $colors['neutral'];
    }

    public static function navlistSize(?string $size): array
    {
        $size = $size ?: self::componentDefault('navlist', 'size') ?: 'md';
        $sizes = self::packAll('navlist', 'sizes') ?: Navlist\Size::all();

        return $sizes[$size] ?? $sizes['md'];
    }

    public static function navlistColor(?string $color): array
    {
        $color = $color ?: self::componentDefault('navlist', 'color') ?: 'neutral';
        $colors = self::packAll('navlist', 'colors') ?: Navlist\Color::all();

        return $colors[$color] ?? $colors['neutral'] ?? [];
    }

    public static function navlistVariant(?string $variant): array
    {
        $variant = $variant ?: self::componentDefault('navlist', 'variant') ?: 'default';
        $variants = self::packAll('navlist', 'variants') ?: Navlist\Variant::all();

        return $variants[$variant] ?? $variants['default'];
    }

    public static function navbarItem(?string $variant = null): array
    {
        $variant = $variant ?: self::componentDefault('navbar', 'variant') ?: 'default';
        $items = self::packAll('navbar', 'items') ?: Navbar\Item::all();

        return $items[$variant] ?? $items['default'];
    }

    public static function tabsVariant(?string $variant): string
    {
        $variant = $variant ?: self::componentDefault('tabs', 'variant') ?: 'line';
        $variants = self::packAll('tabs', 'variants') ?: Tabs\Variant::all();

        return $variants[$variant] ?? $variants['line'];
    }

    /**
     * Null when the variant has no indicator, or when `packs.indicators` is
     * set to null so the triggers keep their own active look.
     */
    public static function tabsIndicator(?string $variant): ?string
    {
        $variant = $variant ?: self::componentDefault('tabs', 'variant') ?: 'line';
        $indicators = Config::has('neura-kit.tabs.packs.indicators')
            ? self::packAll('tabs', 'indicators')
            : Tabs\Indicator::all();

        return $indicators[$variant] ?? null;
    }

    public static function linkVariant(?string $variant, bool $primary = true): array
    {
        $variant = $variant ?: self::componentDefault('link', 'variant') ?: 'default';
        $variants = self::packAll('link', 'variants') ?: Link\Variant::all();
        $config = $variants[$variant] ?? $variants['default'];

        $tone = $primary ? 'primary' : 'secondary';

        return [
            'decoration' => $config['decoration'] ?? 'underline',
            'color' => $config[$tone] ?? $config['primary'] ?? '',
        ];
    }

    public static function calloutColor(?string $variant): array
    {
        $variant = $variant ?: self::componentDefault('callout', 'variant') ?: 'primary';
        $colors = self::packAll('callout', 'colors') ?: Callout\Color::all();

        return $colors[$variant] ?? $colors['primary'];
    }

    public static function tablePack(string $pack): array
    {
        return self::packAll('table', $pack);
    }
}
