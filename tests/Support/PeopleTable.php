<?php

namespace Neura\Kit\Tests\Support;

use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Support\Facades\DB;
use Neura\Kit\Components\Atoms\Table;
use Neura\Kit\Tests\Feature\TableDataTest;

/** The Livewire table TableDataTest compares TableData to; loaded only with Livewire. */
class PeopleTable extends Table
{
    protected function query(): QueryBuilder
    {
        return DB::table('people');
    }

    protected function columns(): array
    {
        return TableDataTest::columns();
    }
}
