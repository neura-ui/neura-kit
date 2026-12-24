<?php

declare(strict_types=1);

namespace Neura\Kit\Support\Table;

use Illuminate\Contracts\Support\Arrayable;
use Illuminate\Contracts\Support\Responsable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use JsonSerializable;

/**
 * A table as JSON, for React, Vue or any client, from the columns a Livewire Table takes:
 *
 *     return TableData::make(User::query(), [
 *         Column::text('name', 'Name')->sortable()->searchable(),
 *         Column::status('status', 'Status', colors: ['active' => 'success']),
 *     ])->fromRequest($request);
 *
 * Return it from a route (a JSON response) or pass it as an Inertia prop. It runs the same
 * search, filters and sorting as the Livewire Table (TableQuery), then gives each column's
 * settings, each row's cells (TableCell: value and the text Blade would print) and the page.
 *
 * The request is read with care: only sortable keys sort, only filterable columns filter,
 * a select filter alone takes a list, and perPage is held under its cap. Rows carry the row
 * key and the declared columns, nothing else of the model. Editing cells, row actions and
 * bulk actions stay with the Livewire Table.
 */
final class TableData implements Arrayable, JsonSerializable, Responsable
{
    private string $rowKey = 'id';

    private int $perPage = 10;

    private int $maxPerPage = 100;

    /** @var array{search: string, filters: array<string, mixed>, sort: string, direction: string, page: int, perPage: int} */
    private array $state;

    private ?LengthAwarePaginator $page = null;

    /** @param  array<int, Column|object>  $columns */
    private function __construct(
        private readonly Builder|QueryBuilder $query,
        private readonly array $columns,
    ) {
        foreach ($columns as $column) {
            TableCell::type($column);
        }
        $this->state = $this->read([]);
    }

    /** @param  array<int, Column|object>  $columns */
    public static function make(Builder|QueryBuilder $query, array $columns): self
    {
        return new self($query, array_values($columns));
    }

    /** The column holding each row's id (default `id`). */
    public function rowKey(string $key): self
    {
        $this->rowKey = $key;

        return $this;
    }

    /** Rows per page when the request names none, and the most it may ask for. */
    public function perPage(int $perPage, ?int $max = null): self
    {
        $this->maxPerPage = max(1, $max ?? max($perPage, $this->maxPerPage));
        $this->perPage = min(max(1, $perPage), $this->maxPerPage);
        $this->state = $this->read($this->state);

        return $this;
    }

    /**
     * The state the client asks for, from the query string or the body:
     * `search`, `filters[key]`, `sort`, `direction`, `page`, `perPage`.
     */
    public function fromRequest(Request $request): self
    {
        return $this->state($request->only(['search', 'filters', 'sort', 'direction', 'page', 'perPage']));
    }

    /** @param  array<string, mixed>  $state  as fromRequest() reads it */
    public function state(array $state): self
    {
        $this->state = $this->read($state);
        $this->page = null;

        return $this;
    }

    public function paginator(): LengthAwarePaginator
    {
        $query = clone $this->query;
        $query = TableQuery::search($query, TableQuery::searchableKeys($this->columns), $this->state['search']);
        $query = TableQuery::filter($query, $this->columns, $this->state['filters']);
        $query = TableQuery::sort($query, TableQuery::sortableKeys($this->columns), $this->state['sort'], $this->state['direction']);

        return $this->page ??= $query->paginate($this->state['perPage'], ['*'], 'page', $this->state['page']);
    }

    /** @return array{columns: list<array<string, mixed>>, rows: list<array{key: string, cells: array<string, array<string, mixed>>}>, state: array<string, mixed>, pagination: array<string, int|null>} */
    public function toArray(): array
    {
        $page = $this->paginator();

        return [
            'columns' => array_map(fn ($column) => $this->column($column), $this->columns),
            'rows' => $page->getCollection()->map(fn ($row) => [
                'key' => (string) TableCell::valueOf($row, $this->rowKey),
                'cells' => collect($this->columns)->mapWithKeys(fn ($column) => [$column->key => TableCell::make($column, $row)])->all(),
            ])->values()->all(),
            'state' => [
                'search' => $this->state['search'],
                'filters' => (object) $this->state['filters'],
                'sort' => $this->state['sort'] === '' ? null : $this->state['sort'],
                'direction' => $this->state['direction'],
            ],
            'pagination' => [
                'page' => $page->currentPage(),
                'perPage' => $page->perPage(),
                'total' => $page->total(),
                'lastPage' => $page->lastPage(),
                'from' => $page->firstItem(),
                'to' => $page->lastItem(),
            ],
        ];
    }

    public function jsonSerialize(): array
    {
        return $this->toArray();
    }

    public function toResponse($request): JsonResponse
    {
        return new JsonResponse($this->toArray());
    }

    /** @return array<string, mixed> */
    private function column(object $column): array
    {
        $visible = ($column->visibleCallback ?? null) instanceof \Closure ? (bool) ($column->visibleCallback)() : (bool) ($column->visible ?? true);
        $filter = null;

        if ($column->filterable ?? false) {
            $type = $column->filterType ?? 'text';
            $options = $column->filterOptions ?: ($type === 'boolean' ? ['1' => neura_trans('yes'), '0' => neura_trans('no')] : null);
            $filter = [
                'type' => $type,
                'options' => $options === null ? null : array_map(
                    fn ($value, $label) => ['value' => (string) $value, 'label' => (string) $label],
                    array_keys($options),
                    $options
                ),
            ];
        }

        return [
            'key' => $column->key,
            'label' => (string) $column->label,
            'type' => TableCell::type($column),
            'sortable' => (bool) ($column->sortable ?? false),
            'searchable' => (bool) ($column->searchable ?? false),
            'filter' => $filter,
            'align' => $column->align ?? 'start',
            'width' => $column->width ?? null,
            'minWidth' => $column->minWidth ?? null,
            'maxWidth' => $column->maxWidth ?? null,
            'placeholder' => $column->placeholder ?? null,
            'helpText' => $column->helpText ?? null,
            'copyable' => (bool) ($column->copyable ?? false),
            'truncate' => ($column->truncate ?? false) ? (int) ($column->truncateLength ?? 50) : null,
            'visible' => $visible,
        ];
    }

    /**
     * The state, read with care from what a client sent.
     *
     * @param  array<string, mixed>  $input
     * @return array{search: string, filters: array<string, mixed>, sort: string, direction: string, page: int, perPage: int}
     */
    private function read(array $input): array
    {
        $search = is_string($input['search'] ?? null) ? mb_substr(trim($input['search']), 0, 200) : '';
        $sort = is_string($input['sort'] ?? null) && in_array($input['sort'], TableQuery::sortableKeys($this->columns), true) ? $input['sort'] : '';
        $perPage = filter_var($input['perPage'] ?? null, FILTER_VALIDATE_INT);
        $page = filter_var($input['page'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);

        return [
            'search' => $search,
            'filters' => $this->filters($input['filters'] ?? []),
            'sort' => $sort,
            'direction' => ($input['direction'] ?? null) === 'desc' ? 'desc' : 'asc',
            'page' => $page === false ? 1 : $page,
            'perPage' => $perPage === false ? $this->perPage : min(max(1, $perPage), $this->maxPerPage),
        ];
    }

    /** Filters on filterable columns only: a scalar each, or a list of scalars for a select. */
    private function filters(mixed $filters): array
    {
        if (! is_array($filters)) {
            return [];
        }

        $kept = [];
        foreach ($this->columns as $column) {
            if (! ($column->filterable ?? false) || ! array_key_exists($column->key, $filters)) {
                continue;
            }

            $value = $filters[$column->key];
            $list = is_array($value) && array_is_list($value) && array_filter($value, fn ($item) => ! is_scalar($item)) === [];

            if (is_scalar($value) && ! blank($value)) {
                $kept[$column->key] = $value;
            } elseif ($list && $value !== [] && ($column->filterType ?? 'text') === 'select') {
                $kept[$column->key] = array_values($value);
            }
        }

        return $kept;
    }
}
