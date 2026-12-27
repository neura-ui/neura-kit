<?php

namespace Neura\Kit\Components\Atoms;

use Illuminate\Contracts\Support\Htmlable;
use Illuminate\Contracts\View\View;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Pagination\LengthAwarePaginator;
use Livewire\Attributes\On;
use Livewire\Component;
use Livewire\WithPagination;
use Neura\Kit\Enum\Table\Density as DensityEnum;
use Neura\Kit\Enum\Table\Rounded as RoundedEnum;
use Neura\Kit\Enum\Table\Shadow as ShadowEnum;
use Neura\Kit\Enum\Table\Variant as VariantEnum;
use Neura\Kit\Packs\Table\Density;
use Neura\Kit\Packs\Table\Rounded;
use Neura\Kit\Packs\Table\Shadow;
use Neura\Kit\Packs\Table\Variant;
use Neura\Kit\Support\PackResolver;
use Neura\Kit\Support\Table\Action;
use Neura\Kit\Support\Table\Concerns\HoldsPageSize;
use Neura\Kit\Support\Table\EmptyState;
use Neura\Kit\Support\Table\TableQuery;

abstract class Table extends Component
{
    use HoldsPageSize;
    use WithPagination;

    public int $perPage = 10;

    public string $sortBy = '';

    /* -----------------------------------------------------------------
     | Table state
     |----------------------------------------------------------------- */
    public string $sortDirection = 'asc';

    public string $search = '';

    public array $filters = [];

    public array $visibleColumns = [];

    public array $columnWidths = [];

    /** @var array<int,string> */
    public array $selected = [];

    public bool $selectPage;

    /* -----------------------------------------------------------------
     | Bulk selection
     |----------------------------------------------------------------- */
    /** @var array<int,object> */
    protected array $cachedColumns = [];

    protected ?LengthAwarePaginator $cachedData = null;

    public bool $selectAll = false;

    public function selectAllRows(): void
    {
        $this->selectAll = true;
        $this->selectPage = true;

        // Get ALL row IDs (not just current page)
        $this->selected = $this->getAllRowIds();
    }

    public function deselectAllRows(): void
    {
        $this->selectAll = false;
        $this->selectPage = false;
        $this->selected = [];
    }

    protected function getAllRowIds(): array
    {
        return $this->applySorting(
            $this->applyFilters(
                $this->applySearch(
                    $this->query()
                )
            )
        )
            ->pluck($this->getRowKey())
            ->map(fn ($id) => (string) $id)
            ->values()
            ->all();
    }

    public function getSelectedCountProperty(): int
    {
        return count($this->selected);
    }

    public function getTotalRowsProperty(): int
    {
        $query = $this->applySorting($this->applyFilters($this->applySearch($this->query())));

        // As the pages are counted: count() on a grouped query gives the size of its first group.
        return ($query instanceof Builder ? $query->toBase() : $query)->getCountForPagination();
    }

    public function updatedSelectPage($value): void
    {
        if ($value) {
            $this->selected = $this->currentPageRowIds();
        } else {
            // Deselect all
            $this->selectAll = false;
            $pageIds = $this->currentPageRowIds();
            $this->selected = array_values(
                array_filter(
                    $this->selected,
                    fn ($id) => ! in_array($id, $pageIds, true)
                )
            );
        }

        $this->selected = array_values($this->selected);
    }

    public function updatedSelected($value): void
    {
        $this->selected = array_values(
            collect(is_array($value) ? $value : [])
                ->filter(fn ($v) => is_scalar($v) && $v !== '__rm__')
                ->map(fn ($id) => (string) $id)
                ->unique()
                ->all()
        );

        $this->selectPage = $this->pageIsSelected();

        if ($this->selectAll && count($this->selected) < $this->totalRows) {
            $this->selectAll = false;
        }
    }

    /** Whether every row of the page is ticked. */
    protected function pageIsSelected(): bool
    {
        if ($this->selected === []) {
            return false;
        }

        $pageIds = $this->currentPageRowIds();

        return $pageIds !== [] && array_diff($pageIds, $this->selected) === [];
    }

    /* -----------------------------------------------------------------
     | Required overrides
     |----------------------------------------------------------------- */

    public function actions(): array
    {
        return [];
    }

    public function hasBulkActions(): bool
    {
        return ! empty($this->bulkActions());
    }

    /* -----------------------------------------------------------------
     | Optional overrides
     |----------------------------------------------------------------- */

    public function bulkActions(): array
    {
        return [];
    }

    public function getNormalizedBulkActions(): array
    {
        return $this->normalizeActions($this->bulkActions());
    }

    public function getNormalizedActions(): array
    {
        return $this->normalizeActions($this->actions());
    }

    protected function normalizeActions(array $actions): array
    {
        return collect($actions)
            ->map(fn ($action) => $action instanceof Action ? $action->toArray() : $action)
            ->filter(function ($action) {
                $visible = $action['visible'] ?? true;

                if (is_callable($visible)) {
                    try {
                        return $visible();
                    } catch (\Exception $e) {
                        return true;
                    }
                }

                return (bool) $visible;
            })
            ->values()
            ->toArray();
    }

    public function mount(): void
    {
        $this->initializeColumns();
    }

    protected function initializeColumns(): void
    {
        foreach ($this->getColumns() as $column) {
            if (! isset($column->key)) {
                continue;
            }

            $visible = $column->visibleCallback ?? $column->visible ?? true;
            $this->visibleColumns[$column->key] ??= (bool) ($visible instanceof \Closure ? $visible() : $visible);

            if (! empty($column->width)) {
                $this->columnWidths[$column->key] ??= (int) $column->width;
            }
        }
    }

    protected function getColumns(): array
    {
        return $this->cachedColumns
            ?: $this->cachedColumns = $this->columns();
    }

    /**
     * Expected: key, label, sortable, searchable, filterable, width, etc.
     *
     * @return array<int,object>
     */
    abstract protected function columns(): array;

    /* -----------------------------------------------------------------
     | Lifecycle
     |----------------------------------------------------------------- */

    #[On('table-refresh')]
    public function handleRefresh(): void
    {
        $this->refreshTable();
    }

    public function refreshTable(bool $resetPage = true): void
    {
        if ($resetPage) {
            $this->resetPage();
        }

        $this->cachedData = null;
        $this->selected = [];
        $this->selectPage = false;
        $this->selectAll = false;
    }

    public function visibleColumns(): array
    {
        if ($this->hasActiveFilters() || filled($this->search)) {
            return $this->getColumns();
        }

        return array_values(array_filter(
            $this->getColumns(),
            fn ($col) => $this->visibleColumns[$col->key] ?? true
        ));
    }

    public function hasActiveFilters(): bool
    {
        return $this->activeFilterCount() > 0;
    }

    /**
     * Filters holding a value. A boolean filter set to "0" counts: it keeps the false rows.
     */
    public function activeFilterCount(): int
    {
        return count(array_filter($this->filters, fn ($value) => ! blank($value)));
    }

    /* -----------------------------------------------------------------
     | Column helpers
     |----------------------------------------------------------------- */

    public function sort(string $key): void
    {
        if (! in_array($key, $this->sortableKeys(), true)) {
            return;
        }

        $this->resetPage();
        $this->cachedData = null;

        $this->sortDirection = $this->sortBy === $key
            ? ($this->sortDirection === 'asc' ? 'desc' : 'asc')
            : 'asc';

        $this->sortBy = $key;
    }

    public function resizeColumn(string $key, int $width): void
    {
        $this->columnWidths[$key] = max(50, $width);
        $this->skipRender();
    }

    public function updateField(string|int $rowId, string $column, mixed $value): void
    {
        $col = collect($this->getColumns())->firstWhere('key', $column);

        // A cell holds one value.
        if (! $col || ! ($col->editable ?? false) || ! ($value === null || is_scalar($value))) {
            return;
        }

        // A day or a number taken away is none: a column that holds them refuses ''.
        if ($value === '' && in_array($col->editableType ?? null, ['date', 'datetime', 'datetime-local', 'time', 'month', 'week', 'number'], true)) {
            $value = null;
        }

        $query = $this->query();
        $model = $query instanceof Builder ? $query->getModel() : null;
        $key = $model?->getKeyName() ?? $this->getRowKey();

        // Found through query(), written by its key alone: MySQL refuses to update a table the condition reads.
        $rows = TableQuery::held($query, $this->getRowKey(), [$rowId], $key);

        if ($rows === []) {
            return;
        }

        ($model?->newQueryWithoutScopes() ?? $query->newQuery()->from($query->from))
            ->whereIn($key, $rows)
            ->update([$column => $value]);

        $this->cachedData = null;
    }

    protected function sortableKeys(): array
    {
        return TableQuery::sortableKeys($this->getColumns());
    }

    public function updatedSearch(): void
    {
        $this->resetPage();
        $this->cachedData = null;
        // "Every row" was said of the rows of before: they stay ticked, as those rows.
        $this->selectAll = false;
    }

    public function updatedFilters(): void
    {
        $this->resetPage();
        $this->cachedData = null;
        $this->selectAll = false;
    }

    public function clearFilters(): void
    {
        $this->filters = [];
        $this->search = '';
        $this->refreshTable();
    }

    /* -----------------------------------------------------------------
     | Query pipeline
     |----------------------------------------------------------------- */

    public function hasSearchableColumns(): bool
    {
        return ! empty($this->searchableKeys());
    }

    protected function searchableKeys(): array
    {
        return TableQuery::searchableKeys($this->getColumns());
    }

    public function hasFilterableColumns(): bool
    {
        return ! empty($this->getFilterableColumns());
    }

    /* -----------------------------------------------------------------
     | Data
     |----------------------------------------------------------------- */

    public function getFilterableColumns(): array
    {
        return array_values(array_filter(
            $this->getColumns(),
            fn ($col) => $col->filterable ?? false
        ));
    }

    /* -----------------------------------------------------------------
     | Sorting / filters
     |----------------------------------------------------------------- */

    /**
     * IDs on the current page (as strings).
     *
     * @return array<int,string>
     */
    protected function currentPageRowIds(): array
    {
        return $this->data()
            ->getCollection()
            ->pluck($this->getRowKey())
            ->map(fn ($id) => (string) $id)
            ->values()
            ->all();
    }

    public function data(): LengthAwarePaginator
    {
        return $this->cachedData ??= $this->applySorting(
            $this->applyFilters(
                $this->applySearch(
                    $this->query()
                )
            )
        )->paginate($this->perPage);
    }

    // The steps of data(), each overridable; TableQuery holds the queries (shared with TableData).

    protected function applySorting($query)
    {
        return TableQuery::sort($query, $this->sortableKeys(), $this->sortBy, $this->sortDirection);
    }

    protected function applyFilters($query)
    {
        return TableQuery::filter(
            $query,
            $this->getColumns(),
            $this->filters,
            fn ($q, string $type, string $key, mixed $value) => $this->applyFilter($q, $type, $key, $value)
        );
    }

    /**
     * A select keeps the rows holding exactly the chosen option, a boolean the rows matching
     * "1" or "0", a date the rows of that day. Only a text filter matches part of the value,
     * whatever its case.
     */
    protected function applyFilter($query, string $type, string $key, mixed $value): void
    {
        TableQuery::filterBy($query, $type, $key, $value);
    }

    protected function applySearch($query)
    {
        return TableQuery::search($query, $this->searchableKeys(), $this->search);
    }

    abstract protected function query(): Builder|QueryBuilder;

    protected function getRowKey(): string
    {
        return 'id';
    }

    public function runBulkAction(string $key): void
    {
        if (empty($this->selected)) {
            return;
        }

        $action = collect($this->getNormalizedBulkActions())
            ->firstWhere('key', $key);
        if (! $action || ! method_exists($this, $action['action'])) {
            return;
        }

        // Ticked by the browser, which can tick any: those of query() alone.
        $held = array_map(strval(...), TableQuery::held($this->query(), $this->getRowKey(), $this->selected));
        $this->selected = array_values(array_intersect($this->selected, $held));

        if ($this->selected === []) {
            return;
        }

        $params = $action['params'] ?? null;

        if ($params !== null) {
            $resolvedParams = is_callable($params) ? $params($this->selected) : $params;
            $this->{$action['action']}($this->selected, ...(array) $resolvedParams);
        } else {
            $this->{$action['action']}($this->selected);
        }

        $this->refreshTable();
    }

    public function emptyStateHtml(): string
    {
        $state = $this->emptyState();

        return match (true) {
            $state instanceof EmptyState => $state->render(),
            $state instanceof View => $state->render(),
            $state instanceof Htmlable => $state->toHtml(),
            is_string($state) => $state,
            default => neura_trans('noResultsFound'),
        };
    }

    /* -----------------------------------------------------------------
     | Empty state
     |----------------------------------------------------------------- */

    public function emptyState(): string|View|Htmlable|EmptyState|null
    {
        return null;
    }

    /* -----------------------------------------------------------------
     | Style packs
     |----------------------------------------------------------------- */

    protected function tableConfig(string $property, string $fallback): string
    {
        $value = PackResolver::componentDefault('table', $property);

        if ($value instanceof \BackedEnum) {
            return $value->value;
        }

        return filled($value) ? (string) $value : $fallback;
    }

    public function variant(): string|VariantEnum
    {
        $value = $this->tableConfig('variant', VariantEnum::DEFAULT->value);

        return VariantEnum::tryFrom($value) ?? $value;
    }

    public function rounded(): string|RoundedEnum
    {
        $value = $this->tableConfig('rounded', RoundedEnum::XL->value);

        return RoundedEnum::tryFrom($value) ?? $value;
    }

    public function shadow(): string|ShadowEnum
    {
        $value = $this->tableConfig('shadow', ShadowEnum::SM->value);

        return ShadowEnum::tryFrom($value) ?? $value;
    }

    public function density(): string|DensityEnum
    {
        $value = $this->tableConfig('density', DensityEnum::NORMAL->value);

        return DensityEnum::tryFrom($value) ?? $value;
    }

    public function bordered(): bool
    {
        return true;
    }

    public function hoverable(): bool
    {
        return true;
    }

    public function fullHeight(): bool
    {
        return false;
    }

    protected function resolvePackValue(string|\BackedEnum $value): string
    {
        return $value instanceof \BackedEnum ? $value->value : $value;
    }

    public function getTableStyles(): array
    {
        $variants = PackResolver::tablePack('variants') ?: Variant::all();
        $rounds = PackResolver::tablePack('rounders') ?: Rounded::all();
        $shadows = PackResolver::tablePack('shadows') ?: Shadow::all();
        $densities = PackResolver::tablePack('densities') ?: Density::all();

        $v = $this->resolvePackValue($this->variant());
        $r = $this->resolvePackValue($this->rounded());
        $s = $this->resolvePackValue($this->shadow());
        $d = $this->resolvePackValue($this->density());

        return [
            'variant' => $variants[$v] ?? $variants['default'],
            'rounded' => $rounds[$r] ?? $rounds['xl'],
            'shadow' => $shadows[$s] ?? '',
            'density' => $densities[$d] ?? $densities['normal'],
            'hoverable' => $this->hoverable(),
            'bordered' => $this->bordered(),
            'fullHeight' => $this->fullHeight(),
        ];
    }

    public function render(): View
    {
        // The page's box follows the rows shown: another page, search or sort has others.
        $this->selectPage = $this->pageIsSelected();

        return view('neura::table.index');
    }
}
