<?php

namespace Neura\Kit\Tests\Support;

use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Support\Facades\DB;
use Neura\Kit\Components\Atoms\Table;
use Neura\Kit\Support\Table\Column;

/** The Livewire table TableFilterTest filters; loaded only with Livewire. */
class FilterableItemsTable extends Table
{
    public function filtered(): QueryBuilder
    {
        return $this->applyFilters($this->query());
    }

    protected function query(): QueryBuilder
    {
        return DB::table('items');
    }

    protected function columns(): array
    {
        return [
            Column::make('status', 'Status')->filterable('select', ['Active' => 'Active', 'Inactive' => 'Inactive']),
            Column::make('is_active', 'Active')->filterable('boolean', ['1' => 'Yes, active', '0' => 'No, inactive']),
            Column::make('city', 'City')->filterable(),
            Column::make('created_on', 'Created')->filterable('date'),
        ];
    }
}
