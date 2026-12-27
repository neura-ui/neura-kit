<?php

declare(strict_types=1);

namespace Neura\Kit\Support\Table;

use BackedEnum;
use Carbon\Carbon;
use Closure;
use DateTimeInterface;
use Illuminate\Contracts\Support\Arrayable;
use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Contracts\Support\Jsonable;
use JsonSerializable;
use Illuminate\Support\Str;
use InvalidArgumentException;
use Stringable;
use UnitEnum;

/**
 * One cell of a table as data, for TableData: what the column's Blade view would print
 * (`text`) and the value it starts from, plus what a client needs to draw that type (a
 * badge colour, a link URL). Each type follows its view in resources/views/neura/table/columns.
 *
 * Types whose view renders HTML, a Blade or Livewire component, or runs queries are refused:
 * JSON cannot carry them.
 */
final class TableCell
{
    /** The column views a JSON table takes, by the type name it gets. */
    public const TYPES = [
        'column' => 'text',
        'date' => 'date',
        'human-diff' => 'human-diff',
        'boolean' => 'boolean',
        'badge' => 'badge',
        'status' => 'status',
        'relation' => 'relation',
        'link' => 'link',
        'image' => 'image',
        'color' => 'color',
        'array' => 'array',
    ];

    /** The type a column gets in JSON; throws for one JSON cannot carry. */
    public static function type(object $column): string
    {
        $view = Str::afterLast((string) ($column->component ?? 'neura::table.columns.column'), '.');

        if (! isset(self::TYPES[$view])) {
            throw new InvalidArgumentException(sprintf(
                'Column [%s] renders through %s, which JSON cannot carry. A JSON table takes %s columns; '
                .'for anything else, compute the text with format() on a text column.',
                $column->key ?? '?',
                $column->component ?? '?',
                implode(', ', array_unique(self::TYPES))
            ));
        }

        return self::TYPES[$view];
    }

    /** The row's value for a column, read as the row view reads it. */
    public static function valueOf(mixed $row, string $key): mixed
    {
        return (is_object($row) ? ($row->{$key} ?? null) : null) ?? data_get($row, $key);
    }

    /** @return array<string, mixed> */
    public static function make(object $column, mixed $row): array
    {
        $value = self::valueOf($row, $column->key);
        $extra = $column->extraAttributes ?? [];

        return match (self::type($column)) {
            'text' => self::text($column, $value, $row),
            'date' => ['value' => self::json($value), 'text' => self::date($value, $column->formatUsing ?? null)],
            'human-diff' => ['value' => self::json($value), 'text' => $value ? Carbon::make($value)?->diffForHumans() : null],
            'boolean' => ['value' => filter_var($value, FILTER_VALIDATE_BOOLEAN), 'text' => null],
            'badge' => self::badge($column, $value, $row),
            'status' => self::status($column, $value, $row),
            'relation' => self::relation($extra, $value, $row),
            'link' => self::link($extra, $value, $row),
            'image' => self::image($extra, $value, $row),
            'color' => ['value' => self::color($value), 'text' => null],
            'array' => ['value' => self::json(is_array($value) ? $value : (is_iterable($value) ? iterator_to_array($value) : [])), 'text' => null],
        };
    }

    /** neura::table.columns.column: format($value, $row), else formatUsing, else the value. */
    private static function text(object $column, mixed $value, mixed $row): array
    {
        $display = $value;

        if (($column->format ?? null) instanceof Closure) {
            $display = ($column->format)($value, $row);
        } elseif ($column->formatUsing ?? null) {
            $display = match ($column->formatUsing) {
                'currency' => '$'.number_format((float) $value, 2),
                'number' => number_format((float) $value),
                'percentage' => number_format((float) $value, 2).'%',
                default => $value,
            };
        }

        return ['value' => self::json($value), 'text' => self::string($display, $column->key)];
    }

    /** neura::table.columns.date. */
    private static function date(mixed $value, ?string $format): ?string
    {
        $date = $value ? Carbon::parse($value) : null;

        return match ($format ?? 'Y-m-d H:i:s') {
            'human' => $date?->diffForHumans(),
            'date' => $date?->format('Y-m-d'),
            'time' => $date?->format('H:i:s'),
            'datetime' => $date?->format('Y-m-d H:i:s'),
            default => $date?->format($format ?? 'Y-m-d H:i:s'),
        };
    }

    /**
     * neura::table.columns.badge. Its view is handed no record (the cell passes `row`), so
     * there format() and the colour and icon closures get null; here they get the row.
     */
    private static function badge(object $column, mixed $value, mixed $row): array
    {
        $extra = $column->extraAttributes ?? [];
        $raw = $value ?? data_get($row, $column->key);
        $formatted = ($column->format ?? null) instanceof Closure ? ($column->format)($row) : $raw;
        $key = is_int($raw) || is_string($raw) ? $raw : null;

        if (is_array($formatted)) {
            $label = $formatted['label'] ?? 'N/A';
            $color = $formatted['color'] ?? 'neutral';
            $icon = $formatted['icon'] ?? null;
        } else {
            $label = is_string($formatted) ? $formatted : (string) self::string($formatted ?? 'N/A', $column->key);
            $color = $key !== null ? ($extra['colors'][$key] ?? 'neutral') : 'neutral';
            $icon = $key !== null ? ($extra['icons'][$key] ?? null) : null;
        }

        if (isset($extra['badgeColor'])) {
            $color = $extra['badgeColor'] instanceof Closure ? ($extra['badgeColor'])($row) : $extra['badgeColor'];
        }
        if (isset($extra['badgeIcon'])) {
            $icon = $extra['badgeIcon'] instanceof Closure ? ($extra['badgeIcon'])($row) : $extra['badgeIcon'];
        }

        return [
            'value' => self::json($raw),
            'text' => ($extra['uppercase'] ?? true) ? ucfirst((string) $label) : (string) $label,
            'color' => (string) $color,
            'icon' => $icon === null ? null : (string) $icon,
        ];
    }

    /** neura::table.columns.status: an enum's label() and color(), or the colour map. */
    private static function status(object $column, mixed $value, mixed $row): array
    {
        $extra = $column->extraAttributes ?? [];
        $status = ($column->format ?? null) instanceof Closure ? ($column->format)($value, $row, $column) : $value;
        $enumClass = $extra['enum'] ?? null;

        if ($enumClass) {
            $enum = is_object($status) ? $status : $enumClass::tryFrom($status);
            $label = $enum?->label() ?? (string) self::string($status, $column->key);
            $color = $enum?->color() ?? 'neutral';
        } else {
            $label = (string) self::string($status, $column->key);
            // The colours go by the value; by what is written of it, too.
            $colors = $extra['colors'] ?? [];
            $color = (is_scalar($value) ? $colors[$value] ?? null : null) ?? $colors[$label] ?? 'neutral';
        }

        return ['value' => self::json($value), 'text' => $label, 'color' => (string) $color];
    }

    /** neura::table.columns.relation: an attribute of the related row. */
    private static function relation(array $extra, mixed $value, mixed $row): array
    {
        $relation = $extra['relation'] ?? null;
        $attribute = $extra['attribute'] ?? 'name';
        $display = $extra['fallback'] ?? null;

        if ($relation && $row) {
            $related = is_object($row) ? ($row->{$relation} ?? null) : data_get($row, $relation);
            if ($related) {
                if (is_object($related) && isset($related->{$attribute})) {
                    $display = $related->{$attribute};
                } elseif (is_array($related) && isset($related[$attribute])) {
                    $display = $related[$attribute];
                } elseif (is_string($related)) {
                    $display = $related;
                }
            }
        } elseif ($value) {
            $display = is_object($value) && isset($value->{$attribute})
                ? $value->{$attribute}
                : (is_array($value) && isset($value[$attribute]) ? $value[$attribute] : $value);
        }

        return ['value' => null, 'text' => self::string($display, $attribute)];
    }

    /** neura::table.columns.link (and email, phone). */
    private static function link(array $extra, mixed $value, mixed $row): array
    {
        $url = $extra['url'] ?? $value ?? '#';
        $label = $extra['label'] ?? $value ?? 'Link';
        $url = is_callable($url) && ! is_string($url) ? $url($row) : $url;
        $label = is_callable($label) && ! is_string($label) ? $label($row) : $label;

        return [
            'value' => self::json($value),
            'text' => self::string($label, 'label'),
            'url' => (string) self::string($url, 'url'),
            'target' => (string) ($extra['target'] ?? '_self'),
            'linkType' => $extra['linkType'] ?? null,
        ];
    }

    /** neura::table.columns.image (and avatar). */
    private static function image(array $extra, mixed $value, mixed $row): array
    {
        $name = ! empty($extra['nameKey']) && $row ? data_get($row, $extra['nameKey']) : ($extra['name'] ?? null);
        $alt = $extra['alt'] ?? '';

        return [
            'value' => (string) self::string($value ?? $extra['src'] ?? '', 'src'),
            'text' => null,
            'alt' => $alt === '' && is_string($name) ? $name : (string) $alt,
            'avatar' => ($extra['type'] ?? null) === 'avatar',
        ];
    }

    /** neura::table.columns.color: a #rgb or #rrggbb colour, black otherwise. */
    private static function color(mixed $value): string
    {
        $color = is_string($value) && $value !== '' ? trim($value) : '#000000';
        $color = str_starts_with($color, '#') ? $color : '#'.$color;

        return preg_match('/^#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{3})$/', $color) ? $color : '#000000';
    }

    /** What Blade would print for $display, or null when the view shows its dash. */
    private static function string(mixed $display, string $key): ?string
    {
        if ($display instanceof Htmlable) {
            throw new InvalidArgumentException("Column [{$key}] gives HTML, which a JSON table does not send: return text.");
        }
        if (is_array($display) || self::record($display) || (is_object($display) && ! $display instanceof Stringable && ! $display instanceof UnitEnum)) {
            throw new InvalidArgumentException("Column [{$key}] gives a ".get_debug_type($display).', where a JSON table needs text.');
        }

        $text = match (true) {
            $display instanceof BackedEnum => (string) $display->value,
            $display instanceof UnitEnum => $display->name,
            is_bool($display) => $display ? '1' : '',
            default => (string) $display,
        };

        return $text === '' ? null : $text;
    }

    /** A model, a collection or the like: it turns into JSON of all it holds when cast to a string. */
    private static function record(mixed $value): bool
    {
        return $value instanceof Arrayable || $value instanceof Jsonable || $value instanceof JsonSerializable;
    }

    /**
     * A value as JSON may carry it: scalars, dates as ISO 8601, enums by value, lists of
     * those. Any other object (a model, a relation) is left out, so a row sends only what
     * its columns show.
     */
    public static function json(mixed $value): mixed
    {
        return match (true) {
            $value === null, is_scalar($value) => $value,
            $value instanceof DateTimeInterface => Carbon::instance($value)->toIso8601String(),
            $value instanceof BackedEnum => $value->value,
            $value instanceof UnitEnum => $value->name,
            $value instanceof Htmlable, self::record($value) => null,
            $value instanceof Stringable => (string) $value,
            is_array($value) => array_map(self::json(...), $value),
            default => null,
        };
    }
}
