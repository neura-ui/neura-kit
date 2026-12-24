<?php

declare(strict_types=1);

namespace Neura\Kit\Support\Table;

use Closure;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Support\Str;

/**
 * The table's query pipeline without Livewire: search, filters and sorting on an Eloquent or
 * query builder, from the columns. The Livewire Table and TableData (JSON for React and Vue)
 * both run it, so the same columns and state give the same rows.
 */
final class TableQuery
{
    /**
     * @param  array<int, Column|object>  $columns
     * @return list<string>
     */
    public static function sortableKeys(array $columns): array
    {
        return self::keys($columns, 'sortable');
    }

    /**
     * @param  array<int, Column|object>  $columns
     * @return list<string>
     */
    public static function searchableKeys(array $columns): array
    {
        return self::keys($columns, 'searchable');
    }

    /**
     * Rows where any of the columns holds the term, whatever its case.
     *
     * @param  list<string>  $keys
     */
    public static function search(Builder|QueryBuilder $query, array $keys, string $term): Builder|QueryBuilder
    {
        if (! filled($term) || $keys === []) {
            return $query;
        }

        $term = Str::lower($term);

        return $query->where(function ($q) use ($keys, $term) {
            foreach ($keys as $key) {
                $wrapped = $q->getGrammar()->wrap($key);
                $q->orWhereRaw("LOWER($wrapped) LIKE ?", ["%{$term}%"]);
            }
        });
    }

    /**
     * Each filter holding a value, on a filterable column: the column's own query when it has
     * one, else $apply (TableQuery::filterBy unless given).
     *
     * @param  array<int, Column|object>  $columns
     * @param  array<string, mixed>  $filters
     * @param  (Closure(Builder|QueryBuilder, string, string, mixed): void)|null  $apply
     */
    public static function filter(Builder|QueryBuilder $query, array $columns, array $filters, ?Closure $apply = null): Builder|QueryBuilder
    {
        if ($filters === []) {
            return $query;
        }

        $apply ??= static fn ($q, string $type, string $key, mixed $value) => self::filterBy($q, $type, $key, $value);
        $columns = collect($columns)->keyBy('key');

        foreach ($filters as $key => $value) {
            if (blank($value)) {
                continue;
            }

            $column = $columns->get($key);
            if (! $column || ! ($column->filterable ?? false)) {
                continue;
            }

            if (! empty($column->filterQuery) && is_callable($column->filterQuery)) {
                ($column->filterQuery)($query, $value, $key);

                continue;
            }

            $apply($query, $column->filterType ?? 'text', (string) $key, $value);
        }

        return $query;
    }

    /**
     * A select keeps the rows holding exactly the chosen option, a boolean the rows matching
     * "1" or "0", a date the rows of that day. Only a text filter matches part of the value,
     * whatever its case.
     */
    public static function filterBy(Builder|QueryBuilder $query, string $type, string $key, mixed $value): void
    {
        match ($type) {
            'select' => is_array($value) ? $query->whereIn($key, $value) : $query->where($key, $value),
            'boolean' => $query->where($key, filter_var($value, FILTER_VALIDATE_BOOLEAN)),
            'date' => $query->whereDate($key, $value),
            default => is_string($value)
                ? $query->whereRaw('LOWER('.$query->getGrammar()->wrap($key).') LIKE ?', ['%'.Str::lower($value).'%'])
                : $query->where($key, $value),
        };
    }

    /**
     * Ordered by a sortable column; any other key leaves the order alone.
     *
     * @param  list<string>  $sortableKeys
     */
    public static function sort(Builder|QueryBuilder $query, array $sortableKeys, string $by, string $direction): Builder|QueryBuilder
    {
        if (! in_array($by, $sortableKeys, true)) {
            return $query;
        }

        return $query->orderBy($by, $direction === 'desc' ? 'desc' : 'asc');
    }

    /** @return list<string> */
    private static function keys(array $columns, string $flag): array
    {
        return array_values(array_map(
            fn ($c) => $c->key,
            array_filter($columns, fn ($c) => $c->{$flag} ?? false)
        ));
    }
}
