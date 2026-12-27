<?php

use Illuminate\Contracts\Support\Arrayable;
use Illuminate\View\ComponentAttributeBag;
use Neura\Kit\Support\ElementId;
use Neura\Kit\Support\PackResolver;

if (! function_exists('neura_trans')) {
    function neura_trans($key, $replace = null, $default = null)
    {
        static $translationsCache = [];

        $locale = app()->getLocale();

        if (! isset($translationsCache[$locale])) {
            $translationsCache[$locale] = neura_load_translations($locale);
        }

        $translation = $translationsCache[$locale][$key] ?? $default ?? $key;

        if (is_array($replace)) {
            foreach ($replace as $search => $value) {
                $translation = str_replace('{'.$search.'}', $value, $translation);
            }
        } elseif (is_string($replace) && $default === null) {
            return $translationsCache[$locale][$key] ?? $replace ?? $key;
        }

        return $translation;
    }
}

if (! function_exists('neura_load_translations')) {
    /**
     * The kit's strings in a locale: English under it, for what has no translation, and over each
     * language what the app says of its own in it, one string or all of them.
     *
     * @return array<string, string>
     */
    function neura_load_translations(string $locale): array
    {
        $merged = [];

        foreach (array_unique(['en', $locale]) as $language) {
            foreach (array_unique([__DIR__.'/../resources/lang', resource_path('lang'), lang_path()]) as $folder) {
                $file = "{$folder}/{$language}.json";
                $translations = is_file($file) ? json_decode((string) file_get_contents($file), true) : null;

                $merged = array_merge($merged, is_array($translations) ? $translations : []);
            }
        }

        return $merged;
    }
}

if (! function_exists('neura_tag')) {
    /** The element a component draws itself with, from its `as`: a tag name, or the one it has by default. */
    function neura_tag(mixed $as, string $default = 'div'): string
    {
        return is_string($as) && preg_match('/^[a-z][a-z0-9-]*$/', $as) ? $as : $default;
    }
}

if (! function_exists('neura_pack')) {
    function neura_pack(string $component, string $pack, string $key): ?string
    {
        return PackResolver::pack($component, $pack, $key);
    }
}

if (! function_exists('neura_rounded')) {
    function neura_rounded(?string $value = null): string
    {
        return PackResolver::rounded($value);
    }
}

if (! function_exists('neura_shadow')) {
    function neura_shadow(?string $value = null): string
    {
        return PackResolver::shadow($value);
    }
}

if (! function_exists('neura_button_size')) {
    function neura_button_size(?string $size = null): array
    {
        return PackResolver::buttonSize($size);
    }
}

if (! function_exists('neura_button_color')) {
    function neura_button_color(?string $color = null, string $variant = 'solid'): array
    {
        return PackResolver::buttonColor($color, $variant);
    }
}

if (! function_exists('neura_badge_size')) {
    function neura_badge_size(?string $size = null, bool $pill = false): string
    {
        return PackResolver::badgeSize($size, $pill);
    }
}

if (! function_exists('neura_badge_color')) {
    function neura_badge_color(?string $color = null, string $variant = 'solid'): string
    {
        return PackResolver::badgeColor($color, $variant);
    }
}

if (! function_exists('neura_avatar_size')) {
    function neura_avatar_size(?string $size = null): array
    {
        return PackResolver::avatarSize($size);
    }
}

if (! function_exists('neura_avatar_color')) {
    function neura_avatar_color(?string $color = null): string
    {
        return PackResolver::avatarColor($color);
    }
}

if (! function_exists('neura_icon_stack_size')) {
    function neura_icon_stack_size(?string $size = null): array
    {
        return PackResolver::iconStackSize($size);
    }
}

if (! function_exists('neura_icon_stack_color')) {
    function neura_icon_stack_color(?string $color = null): array
    {
        return PackResolver::iconStackColor($color);
    }
}

if (! function_exists('neura_input_size')) {
    function neura_input_size(?string $size = null): string
    {
        return PackResolver::inputSize($size);
    }
}

if (! function_exists('neura_alert_color')) {
    function neura_alert_color(?string $type = null): array
    {
        return PackResolver::alertColor($type);
    }
}

if (! function_exists('neura_config')) {
    function neura_config(string $component, string $property): mixed
    {
        return PackResolver::componentDefault($component, $property);
    }
}

if (! function_exists('neura_navlist_size')) {
    function neura_navlist_size(?string $size = null): array
    {
        return PackResolver::navlistSize($size);
    }
}

if (! function_exists('neura_navlist_color')) {
    function neura_navlist_color(?string $color = null): array
    {
        return PackResolver::navlistColor($color);
    }
}

if (! function_exists('neura_tabs_variant')) {
    function neura_tabs_variant(?string $variant = null): string
    {
        return PackResolver::tabsVariant($variant);
    }
}

if (! function_exists('neura_callout_color')) {
    function neura_callout_color(?string $variant = null): array
    {
        return PackResolver::calloutColor($variant);
    }
}

if (! function_exists('neura_id')) {
    /** An id for an element the app gave none: the same at each render of a Livewire component. */
    function neura_id(string $prefix, mixed ...$seed): string
    {
        return ElementId::for($prefix, ...$seed);
    }
}

if (! function_exists('neura_plain')) {
    /**
     * What an app gives as a list or a map, in arrays all the way down: a collection, a paginator, a
     * query's models and what they hold are drawn as the arrays they stand for. Anything else as it is.
     */
    function neura_plain(mixed $value): mixed
    {
        $value = match (true) {
            // A slot's or a tag's attributes stay what they are.
            $value instanceof ComponentAttributeBag => $value,
            $value instanceof Traversable => neura_items($value),
            $value instanceof Arrayable => $value->toArray(),
            // A row of a query that has no model.
            $value instanceof stdClass => (array) $value,
            $value instanceof BackedEnum => $value->value,
            default => $value,
        };

        return is_array($value) ? array_map(neura_plain(...), $value) : $value;
    }
}

if (! function_exists('neura_items')) {
    /** All that one gives, by key: a generator that gives a key twice, as `yield from` does, is a list. */
    function neura_items(Traversable $items): array
    {
        $list = $byKey = [];

        foreach ($items as $key => $item) {
            $list[] = $item;
            $byKey[is_scalar($key) ? $key : count($byKey)] = $item;
        }

        return count($byKey) === count($list) ? $byKey : $list;
    }
}

if (! function_exists('neura_date')) {
    /**
     * A date as the fields read it, by its day here and not by its instant: `now()`, or a model's date,
     * is written in UTC otherwise, the day before for half the world. Also in a list, or a range.
     */
    function neura_date(mixed $value, string $format = 'Y-m-d'): mixed
    {
        $value = neura_plain($value);

        return match (true) {
            $value instanceof DateTimeInterface => $value->format($format),
            is_array($value) => array_map(fn (mixed $one): mixed => neura_date($one, $format), $value),
            default => $value,
        };
    }
}

if (! function_exists('neura_list')) {
    /**
     * A list as JSON writes one, from an array or a collection: unset() and filter() leave a gap in the
     * keys, which would make an object of it.
     */
    function neura_list(mixed $items): array
    {
        return collect(neura_plain($items))->values()->all();
    }
}
