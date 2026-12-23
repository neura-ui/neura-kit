<?php

namespace Neura\Kit\Tests\Support;

use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Support\Facades\DB;
use Neura\Kit\Components\Atoms\Table;

/** A table that is what each test of TableViewTest says; loaded only with Livewire. */
class FaultyTable extends Table
{
    /** @var array<string, mixed> */
    public static array $given = [];

    protected function query(): QueryBuilder
    {
        return DB::table('people');
    }

    protected function columns(): array
    {
        return (self::$given['columns'])();
    }

    public function actions(): array
    {
        return self::$given['actions'] ?? [];
    }

    public function bulkActions(): array
    {
        return self::$given['bulkActions'] ?? [];
    }

    public function hoverable(): bool
    {
        return self::$given['hoverable'] ?? true;
    }

    public function nothing(): void {}
}
