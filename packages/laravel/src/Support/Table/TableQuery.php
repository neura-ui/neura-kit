<?php

declare(strict_types=1);

namespace Neura\Kit\Support\Table;

use Closure;
use Illuminate\Contracts\Database\Query\Expression;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Database\Query\Expression as RawSql;
use Illuminate\Support\Str;
use Stringable;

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

    /**
     * Which of these rows the query holds. The browser names them, and can name any: what is done to
     * a row is done to those this gives.
     *
     * @param  string  $key  The column the rows are named by.
     * @param  array<int, string|int>  $ids
     * @param  string|null  $column  What to give of each row, its $key unless given.
     * @return list<mixed>
     */
    public static function held(Builder|QueryBuilder $query, string $key, array $ids, ?string $column = null): array
    {
        if ($ids === []) {
            return [];
        }

        $base = (clone ($query instanceof Builder ? $query->toBase() : $query))->reorder();
        self::listAll($base);

        if ($base->unions) {
            // One more condition would narrow its first part alone.
            $base = $base->newQuery()->fromSub($base, 'nk_rows');
        }

        $named = self::isChanged($query, $key) ? null : self::namedColumn($base, $key);
        $given = $column === null || $column === $key && ! $named instanceof Expression ? $named : self::ownColumn($base, $column);

        // Asked of the rows themselves, before they are grouped: only what groups them can be.
        if ($named === null || $given === null || is_array($base->distinct)
            || $base->groups && ($given !== $named || ! in_array($named, $base->groups, true))) {
            return self::heldAsListed($query, $key, $ids, $column);
        }

        // The same of an `or`: all it asks goes in one condition.
        $asked = $base->forNestedWhere()->mergeWheres($base->wheres, $base->getRawBindings()['where']);
        $base->wheres = [];
        $base->bindings['where'] = [];
        $base->addNestedWhereQuery($asked);

        $given = new RawSql($base->getGrammar()->wrap($given).' as nk_row');
        // Beside what it selects, which may serve its `having`.
        $base->columns === null ? $base->select($given) : $base->addSelect($given);

        return collect($ids)
            ->chunk(500)
            ->flatMap(fn ($some) => (clone $base)->whereIn($named, $some->values()->all())->pluck('nk_row'))
            ->unique()
            ->values()
            ->all();
    }

    /**
     * The same, read from the rows as the table lists them: a key the query computes, or the model
     * gives another form, is no column a condition can name.
     *
     * @return list<mixed>
     */
    private static function heldAsListed(Builder|QueryBuilder $query, string $key, array $ids, ?string $column): array
    {
        $listed = clone $query;
        $base = $listed instanceof Builder ? $listed->setEagerLoads([])->getQuery() : $listed;
        self::listAll($base);

        $own = $column === null || $base->unions || $base->groups || $base->distinct ? null : self::ownColumn($base, $column);
        if ($own !== null) {
            $base->columns ??= ['*'];
            $base->addSelect(new RawSql($base->getGrammar()->wrap($own).' as nk_row'));
        }

        $asked = array_fill_keys(array_map(strval(...), $ids), true);
        $held = [];

        foreach ($listed->cursor() as $row) {
            $id = data_get($row, $key);
            $id = is_scalar($id) || $id instanceof Stringable ? (string) $id : null;

            if ($id === null || ! isset($asked[$id])) {
                continue;
            }

            $held[] = $column === null ? $id : self::raw($row, $own === null ? $column : 'nk_row');
            unset($asked[$id]);

            if ($asked === []) {
                break;
            }
        }

        return array_values(array_filter($held, fn ($value) => $value !== null));
    }

    /** Without the limits it has: the table pages through all of its rows. */
    private static function listAll(QueryBuilder $query): void
    {
        $query->limit = $query->offset = $query->unionLimit = $query->unionOffset = null;
    }

    /** What the database holds, whatever the model makes of it. */
    private static function raw(object $row, string $column): mixed
    {
        return $row instanceof Model ? $row->getRawOriginal($column) : ($row->{$column} ?? null);
    }

    /** Whether the model gives this column another form than the database: an accessor, a cast. */
    private static function isChanged(Builder|QueryBuilder $query, string $column): bool
    {
        if (! $query instanceof Builder) {
            return false;
        }

        $model = $query->getModel();

        return $model->hasAnyGetMutator($column)
            || in_array($column, $model->getDates(), true)
            || $model->hasCast($column) && ! $model->hasCast($column, ['int', 'integer', 'string']);
    }

    /**
     * The column behind a name the query gives one: `orders.id` for `select('orders.id as order_id')`.
     * Null when no column is behind it alone: a computed one, two tables that both have it.
     */
    private static function namedColumn(QueryBuilder $query, string $name): string|Expression|null
    {
        if ($query->columns === null || str_contains($name, '.')) {
            return self::ownColumn($query, $name);
        }

        $quote = '[`"\[\]]?';
        $named = $quote.preg_quote($name, '/').$quote;
        $found = [];

        foreach ($query->columns as $selected) {
            $raw = $selected instanceof Expression;

            foreach ($raw ? self::parts((string) $selected->getValue($query->grammar)) : [trim((string) $selected)] as $part) {
                $column = match (true) {
                    $part === '*' => self::ownColumn($query, $name),
                    preg_match('/^([\w.`"\[\]]+)\.\*$/', $part, $of) === 1 => $of[1].'.'.$name,
                    preg_match('/^([\w.`"\[\]]+)\s+as\s+'.$named.'$/i', $part, $of) === 1 => $of[1],
                    preg_match('/^([\w.`"\[\]]+\.)?'.$named.'$/i', $part) === 1 => $part,
                    // Something else goes by this name.
                    preg_match('/(^|[\s).])'.$named.'$/i', $part) === 1 => null,
                    default => false,
                };

                if ($column === null) {
                    return null;
                }

                if ($column !== false) {
                    $found[$raw && is_string($column) ? "raw {$column}" : (string) ($column instanceof Expression ? $column->getValue($query->grammar) : $column)]
                        = $raw && is_string($column) && $part !== '*' ? new RawSql($column) : $column;
                }
            }
        }

        return count($found) === 1 ? reset($found) : null;
    }

    /**
     * What a raw select lists, one by one, without what its parentheses hold.
     *
     * @return list<string>
     */
    private static function parts(string $select): array
    {
        $select = preg_replace("/'[^']*'/", "''", $select);

        do {
            $select = preg_replace('/\([^()]*\)/', ' ? ', $before = $select);
        } while ($select !== $before);

        return array_map(trim(...), explode(',', $select));
    }

    /** A column of the query's table, told from those of the tables it joins. Null when the table has no name. */
    private static function ownColumn(QueryBuilder $query, string $column): string|Expression|null
    {
        if (! $query->joins || str_contains($column, '.')) {
            return $column;
        }

        if (is_string($query->from)) {
            return last(preg_split('/\s+as\s+/i', $query->from)).'.'.$column;
        }

        return preg_match('/\s([\w`"\[\]]+)$/', trim((string) $query->from?->getValue($query->grammar)), $alias) === 1
            ? new RawSql($alias[1].'.'.$query->grammar->wrap($column))
            : null;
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
