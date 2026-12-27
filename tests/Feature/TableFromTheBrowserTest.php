<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Livewire\Exceptions\MethodNotFoundException;
use Livewire\Livewire;
use Livewire\LivewireManager;
use Neura\Kit\Components\Atoms\Table;
use Neura\Kit\Support\Table\Column;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\RequiresMethod;

/** What the browser can ask of a table: every public property and method of a Livewire component is within its reach. */
#[RequiresMethod(LivewireManager::class, 'component')]
class TableFromTheBrowserTest extends TestCase
{
    protected function getEnvironmentSetUp($app)
    {
        parent::getEnvironmentSetUp($app);

        $app['config']->set('database.default', 'testing');
        $app['config']->set('database.connections.testing', ['driver' => 'sqlite', 'database' => ':memory:', 'prefix' => '']);
    }

    protected function setUp(): void
    {
        parent::setUp();

        Schema::create('owners', function ($table) {
            $table->id();
            $table->string('title');
        });
        Schema::create('tasks', function ($table) {
            $table->id();
            $table->unsignedInteger('owner_id');
            $table->string('slug');
            $table->string('title');
            $table->string('secret')->default('s3cret');
            $table->timestamps();
            $table->softDeletes();
        });

        // Their ids are not their owners', in either order.
        DB::table('owners')->insert([['id' => 3, 'title' => 'Ada'], ['id' => 1, 'title' => 'Bob']]);
        DB::table('tasks')->insert([
            ['id' => 1, 'owner_id' => 3, 'slug' => 'a', 'title' => 'mine', 'deleted_at' => null],
            ['id' => 2, 'owner_id' => 1, 'slug' => 'a', 'title' => 'theirs', 'deleted_at' => null],
            ['id' => 3, 'owner_id' => 3, 'slug' => 'b', 'title' => 'mine, thrown away', 'deleted_at' => '2026-01-01 00:00:00'],
        ]);
    }

    #[DataProvider('queries')]
    public function test_a_cell_is_written_in_the_rows_of_the_table_alone(string $query, array $written): void
    {
        $table = Livewire::test(TasksTable::class, ['asks' => $query]);

        foreach ([1, 2, 3] as $id) {
            $table->call('updateField', $id, 'title', 'new');
        }

        $this->assertSame($written, DB::table('tasks')->where('title', 'new')->orderBy('id')->pluck('id')->all());
        $this->assertSame(['Bob', 'Ada'], DB::table('owners')->orderBy('id')->pluck('title')->all());
    }

    #[DataProvider('queries')]
    public function test_a_bulk_action_is_given_the_rows_of_the_table_alone(string $query, array $given): void
    {
        $table = Livewire::test(TasksTable::class, ['asks' => $query])->set('selected', ['3', '2', '1'])->call('runBulkAction', 'archive');

        $this->assertSame(array_map(strval(...), array_reverse($given)), $table->get('archived'));
    }

    /** Each asks for the tasks of owner 3, in its own way, and the rows it holds. */
    public static function queries(): array
    {
        return [
            'eloquent' => ['eloquent', [1]],
            'the deleted too' => ['trashed', [1, 3]],
            'after an or' => ['or', [1]],
            'joined, both tables with an id and a title' => ['joined', [1]],
            'joined under another name' => ['aliased', [1]],
            'having' => ['having', [1]],
            'a condition on the table itself' => ['nested', [1]],
            'without a model' => ['base', [1, 3]],
            'without a model, joined' => ['base joined', [1, 3]],
        ];
    }

    public function test_a_row_named_by_a_column_others_share_is_written_alone(): void
    {
        Livewire::test(TasksTable::class, ['asks' => 'eloquent', 'named' => 'slug'])->call('updateField', 'a', 'title', 'new');

        $this->assertSame([1], DB::table('tasks')->where('title', 'new')->pluck('id')->all());
    }

    #[DataProvider('namedKeys')]
    public function test_a_key_the_query_names_itself(string $query, string $named): void
    {
        $table = Livewire::test(TasksTable::class, ['asks' => $query, 'named' => $named]);
        $table->call('updateField', 1, 'title', 'new')->call('updateField', 2, 'title', 'new');
        $table->set('selected', ['1', '2'])->call('runBulkAction', 'archive')->assertSet('archived', ['1']);

        $this->assertSame([1], DB::table('tasks')->where('title', 'new')->pluck('id')->all());
    }

    public static function namedKeys(): array
    {
        return [['named', 'task_id'], ['named raw', 'task_id'], ['joined', 'tasks.id']];
    }

    public function test_a_union_is_held_to_its_rows(): void
    {
        $table = Livewire::test(TasksTable::class, ['asks' => 'union'])->set('selected', ['1', '2', '3'])->call('runBulkAction', 'archive');

        $this->assertSame(['1', '3'], $table->get('archived'));
    }

    /** No condition can name these: the key is made by the query, by the model, or asked of rows already grouped. */
    #[DataProvider('computedKeys')]
    public function test_a_key_that_is_no_column_of_the_table(string $query, string $named, array $ticked, array $given): void
    {
        $table = Livewire::test(TasksTable::class, ['asks' => $query, 'named' => $named])->set('selected', $ticked)->call('runBulkAction', 'archive');

        $this->assertSame($given, $table->get('archived'));
    }

    public static function computedKeys(): array
    {
        return [
            'of two columns' => ['computed', 'id', ['2-1', '3-9', '3-3', '3-1'], ['3-3', '3-1']],
            'the last of each group' => ['last of each', 'id', ['1', '2', '3'], ['2', '3']],
            'grouped by another column' => ['grouped', 'slug', ['a', 'b', 'c'], ['a', 'b']],
            'among others in one raw select' => ['raw list', 'task_id', ['1', '2', '3'], ['1', '3']],
            'of a query that has no name, joined' => ['from joined', 'id', ['1', '2', '3'], ['1', '3']],
            'of the last table joined' => ['both', 'id', ['1', '2', '3'], ['3']],
            'a model with another form of it' => ['shaped', 'id', ['T1', 'T2', '1', 'T3'], ['T1']],
        ];
    }

    public function test_a_cell_is_written_whatever_form_the_key_has(): void
    {
        foreach ([['shaped', 'id', 'T1', 'T2'], ['last of each', 'id', '2', '1']] as [$query, $named, $held, $not]) {
            DB::table('tasks')->update(['title' => 'old']);
            Livewire::test(TasksTable::class, ['asks' => $query, 'named' => $named])->call('updateField', $held, 'title', 'new')->call('updateField', $not, 'title', 'new');

            $this->assertSame([(int) ltrim($held, 'T')], DB::table('tasks')->where('title', 'new')->pluck('id')->all());
        }
    }

    public function test_a_table_with_a_limit_of_its_own_is_held_to_what_it_lists(): void
    {
        foreach (['limited', 'union limited'] as $query) {
            Livewire::test(TasksTable::class, ['asks' => $query])->set('selected', ['1', '3'])->call('runBulkAction', 'archive')->assertSet('archived', ['1', '3']);
        }
    }

    public function test_the_rows_of_a_grouped_table_are_counted(): void
    {
        DB::table('tasks')->insert(['id' => 4, 'owner_id' => 1, 'slug' => 'c', 'title' => 'theirs']);

        $this->assertSame(3, Livewire::test(TasksTable::class, ['asks' => 'last of each'])->instance()->totalRows);
        $this->assertSame(1, Livewire::test(TasksTable::class, ['asks' => 'eloquent'])->instance()->totalRows);
    }

    public function test_a_cell_takes_one_value_in_a_column_that_can_be_written(): void
    {
        $table = Livewire::test(TasksTable::class, ['asks' => 'eloquent']);

        $table->call('updateField', 1, 'title', ['a' => 1])->call('updateField', 1, 'secret', 'x')->call('updateField', 1, 'owner_id', 1);

        $this->assertSame(['mine', 's3cret', 3], array_values((array) DB::table('tasks')->where('id', 1)->first(['title', 'secret', 'owner_id'])));
    }

    public function test_a_day_or_a_number_emptied_is_none(): void
    {
        Schema::table('tasks', function ($table) {
            $table->date('due')->nullable();
            $table->unsignedInteger('points')->nullable();
        });
        DB::table('tasks')->where('id', 1)->update(['due' => '2026-05-01', 'points' => 3]);

        Livewire::test(TasksTable::class, ['asks' => 'eloquent'])->call('updateField', 1, 'due', '')->call('updateField', 1, 'points', '')->call('updateField', 1, 'title', '');

        $this->assertSame([null, null, ''], array_values((array) DB::table('tasks')->where('id', 1)->first(['due', 'points', 'title'])));
    }

    public function test_nothing_ticked_that_is_the_tables_runs_nothing(): void
    {
        Livewire::test(TasksTable::class, ['asks' => 'eloquent'])->set('selected', ['2', '99'])->call('runBulkAction', 'archive')->assertSet('archived', null);
    }

    public function test_the_size_of_the_page_is_held_but_not_what_the_table_sets(): void
    {
        foreach ([[-1, 1], [0, 1], [25, 25], [1000000, 500]] as [$asked, $given]) {
            Livewire::test(TasksTable::class, ['asks' => 'eloquent'])->set('perPage', $asked)->assertSet('perPage', $given);
        }

        Livewire::test(TasksTable::class, ['asks' => 'eloquent', 'perPage' => 2000])->call('sort', 'title')->assertSet('perPage', 2000);
    }

    public function test_what_is_ticked_is_ids(): void
    {
        Livewire::test(TasksTable::class, ['asks' => 'eloquent'])->set('selected', [['a'], 1, null, '1', '__rm__'])->assertSet('selected', ['1']);
    }

    public function test_the_rows_themselves_are_not_given(): void
    {
        $table = Livewire::test(TasksTable::class, ['asks' => 'eloquent'])->assertSee('mine')->assertDontSee('s3cret');

        foreach (['data', 'query', 'columns', 'visibleColumns', 'getFilterableColumns'] as $method) {
            try {
                $table->call($method);
                $this->fail("{$method}() answers the browser");
            } catch (MethodNotFoundException) {
            }
        }
    }
}

class Task extends Model
{
    use SoftDeletes;

    protected $guarded = [];

    public function siblings()
    {
        return $this->hasMany(self::class, 'owner_id', 'owner_id');
    }
}

class ShapedTask extends Model
{
    protected $table = 'tasks';

    protected $guarded = [];

    protected function id(): Attribute
    {
        return Attribute::get(fn ($value) => "T{$value}");
    }
}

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
