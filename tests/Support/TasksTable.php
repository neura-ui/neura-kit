<?php

namespace Neura\Kit\Tests\Support;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Support\Facades\DB;
use Neura\Kit\Components\Atoms\Table;
use Neura\Kit\Support\Table\Column;

class TasksTable extends Table
{
    public string $asks;

    public string $named = 'id';

    public ?array $archived = null;

    public function query(): Builder|QueryBuilder
    {
        return match ($this->asks) {
            'eloquent' => Task::where('owner_id', 3),
            'trashed' => Task::withTrashed()->where('owner_id', 3),
            'or' => Task::where('title', 'nothing')->orWhere('owner_id', 3),
            'joined' => Task::select('tasks.*', 'owners.title as owner')->join('owners', 'owners.id', '=', 'tasks.owner_id')->where('owners.title', 'Ada')->orderBy('owner'),
            'aliased' => Task::withoutGlobalScopes()->from('tasks as t')->select('t.*')->join('owners as o', 'o.id', '=', 't.owner_id')->where('o.title', 'Ada')->whereNull('t.deleted_at'),
            'named' => Task::select('tasks.id as task_id', 'tasks.title')->join('owners', 'owners.id', '=', 'tasks.owner_id')->where('owners.title', 'Ada'),
            'named raw' => Task::selectRaw('"tasks"."id" AS "task_id"')->addSelect('title')->where('owner_id', 3),
            'union' => DB::table('tasks')->select('id', 'title', 'owner_id')->where('id', 1)->union(DB::table('tasks')->select('id', 'title', 'owner_id')->where('id', 3)),
            'computed' => DB::table('tasks')->selectRaw("owner_id || '-' || id as id")->addSelect('title'),
            'last of each' => Task::withTrashed()->select('slug')->selectRaw('MAX(id) as id')->groupBy('slug'),
            'grouped' => DB::table('tasks')->select('slug')->selectRaw('COUNT(*) as title')->groupBy('slug'),
            'raw list' => DB::table('tasks')->selectRaw("tasks.id as task_id, COALESCE(title, 'a, b') as title")->where('owner_id', 3),
            'from joined' => DB::query()->fromSub(DB::table('tasks')->where('owner_id', 3), 't')->join('owners', 'owners.id', '=', 't.owner_id')->select('t.*', 'owners.title as owner'),
            'both' => DB::table('tasks')->select('tasks.*', 'owners.*')->join('owners', 'owners.id', '=', 'tasks.owner_id')->where('owner_id', 3),
            'shaped' => ShapedTask::query()->where('owner_id', 3)->whereNull('deleted_at'),
            'limited' => Task::withTrashed()->where('owner_id', 3)->limit(1),
            'union limited' => DB::table('tasks')->select('id', 'title')->where('id', 1)->union(DB::table('tasks')->select('id', 'title')->where('id', 3))->limit(1),
            'having' => Task::select('tasks.*')->selectRaw('owner_id * 2 as twice')->groupBy('tasks.id')->having('twice', 6),
            'nested' => Task::whereHas('siblings', fn ($query) => $query->where('owner_id', 3)),
            'base' => DB::table('tasks')->where('owner_id', 3),
            'base joined' => DB::table('tasks')->select('tasks.*')->join('owners', 'owners.id', '=', 'tasks.owner_id')->where('owners.title', 'Ada'),
        };
    }

    public function columns(): array
    {
        return [
            Column::text('title', 'Title')->sortable()->editable(), Column::text('owner_id', 'Owner'),
            Column::text('due', 'Due')->editable('date'), Column::text('points', 'Points')->editable('number'),
        ];
    }

    protected function getRowKey(): string
    {
        return $this->named;
    }

    public function bulkActions(): array
    {
        return [['key' => 'archive', 'label' => 'Archive', 'action' => 'archive']];
    }

    protected function archive(array $ids): void
    {
        $this->archived = $ids;
    }
}
