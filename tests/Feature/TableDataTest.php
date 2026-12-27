<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\HtmlString;
use Inertia\Inertia;
use InvalidArgumentException;
use Livewire\LivewireManager;
use Neura\Kit\Support\Table\Column;
use Neura\Kit\Support\Table\TableCell;
use Neura\Kit\Support\Table\TableData;
use Neura\Kit\Tests\Support\PeopleTable;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\RequiresMethod;

/**
 * TableData: the Livewire Table's columns and query pipeline as JSON, for React and Vue.
 */
class TableDataTest extends TestCase
{
    protected function getEnvironmentSetUp($app)
    {
        parent::getEnvironmentSetUp($app);

        $app['config']->set('database.default', 'testing');
        $app['config']->set('database.connections.testing', ['driver' => 'sqlite', 'database' => ':memory:', 'prefix' => '']);
    }

    protected function getPackageProviders($app)
    {
        $providers = parent::getPackageProviders($app);
        if (class_exists(\Inertia\ServiceProvider::class)) {
            $providers[] = \Inertia\ServiceProvider::class;
        }

        return $providers;
    }

    protected function setUp(): void
    {
        parent::setUp();

        Schema::create('people', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('city');
            $table->string('status');
            $table->boolean('is_active');
            $table->date('joined_on');
            $table->decimal('price', 8, 2);
            $table->string('secret');
        });

        $rows = [
            ['Ada', 'Paris', 'active', true, '2026-01-05', 12.5],
            ['Bob', 'Lyon', 'inactive', false, '2026-02-10', 3],
            ['Cyd', 'Paris', 'active', true, '2026-03-15', 99.99],
            ['Dee', 'Nice', 'pending', false, '2026-04-20', 0],
            ['Eve', 'paris', 'active', false, '2026-05-25', 7.25],
        ];
        foreach ($rows as [$name, $city, $status, $active, $joined, $price]) {
            DB::table('people')->insert(['name' => $name, 'city' => $city, 'status' => $status, 'is_active' => $active, 'joined_on' => $joined, 'price' => $price, 'secret' => "pw-$name"]);
        }
    }

    /** @return list<Column> */
    public static function columns(): array
    {
        return [
            Column::text('name', 'Name')->sortable()->searchable()->width(200),
            Column::text('city', 'City')->searchable()->filterable('select', ['Paris' => 'Paris', 'Lyon' => 'Lyon']),
            Column::status('status', 'Status', null, ['active' => 'success', 'inactive' => 'danger'])->filterable(),
            Column::boolean('is_active', 'Active')->filterable('boolean'),
            Column::date('joined_on', 'Joined', 'date')->sortable()->filterable('date'),
            Column::text('price', 'Price')->formatUsing('currency')->sortable()->alignEnd()->placeholder('n/a'),
        ];
    }

    private function table(array $state = []): array
    {
        return TableData::make(DB::table('people'), self::columns())->perPage(2, 4)->state($state)->toArray();
    }

    private function names(array $data): array
    {
        return array_map(fn ($row) => $row['cells']['name']['text'], $data['rows']);
    }

    public function test_the_columns_describe_what_a_client_draws(): void
    {
        $columns = collect($this->table()['columns'])->keyBy('key');

        $this->assertSame(['name', 'city', 'status', 'is_active', 'joined_on', 'price'], $columns->keys()->all());
        $this->assertSame(
            ['key' => 'name', 'label' => 'Name', 'type' => 'text', 'sortable' => true, 'searchable' => true, 'filter' => null, 'align' => 'start', 'width' => 200, 'minWidth' => null, 'maxWidth' => null, 'placeholder' => null, 'helpText' => null, 'copyable' => false, 'truncate' => null, 'visible' => true],
            $columns['name']
        );
        $this->assertSame(['type' => 'select', 'options' => [['value' => 'Paris', 'label' => 'Paris'], ['value' => 'Lyon', 'label' => 'Lyon']]], $columns['city']['filter']);
        $this->assertSame('boolean', $columns['is_active']['filter']['type']);
        $this->assertSame(['1', '0'], array_column($columns['is_active']['filter']['options'], 'value'), 'yes and no, as the Blade filter offers');
        $this->assertSame(['status', 'boolean', 'date', 'end', 'n/a'], [$columns['status']['type'], $columns['is_active']['type'], $columns['joined_on']['type'], $columns['price']['align'], $columns['price']['placeholder']]);
    }

    public function test_rows_carry_the_key_and_the_declared_columns_only(): void
    {
        $data = $this->table();
        $row = $data['rows'][0];

        $this->assertSame('1', $row['key']);
        $this->assertSame(['name', 'city', 'status', 'is_active', 'joined_on', 'price'], array_keys($row['cells']));
        $this->assertStringNotContainsString('pw-', json_encode($data), 'a column not declared is not sent');
        $this->assertSame(['value' => 'Ada', 'text' => 'Ada'], $row['cells']['name']);
        $this->assertSame(['value' => 'active', 'text' => 'active', 'color' => 'success'], $row['cells']['status']);
        $this->assertSame(['value' => true, 'text' => null], $row['cells']['is_active']);
        $this->assertSame('2026-01-05', $row['cells']['joined_on']['text']);
        $this->assertSame('$12.50', $row['cells']['price']['text']);
    }

    public function test_pages_search_filters_and_sorting(): void
    {
        $first = $this->table();
        $this->assertSame(['Ada', 'Bob'], $this->names($first));
        $this->assertSame(['page' => 1, 'perPage' => 2, 'total' => 5, 'lastPage' => 3, 'from' => 1, 'to' => 2], $first['pagination']);
        $this->assertSame(['Eve'], $this->names($this->table(['page' => 3])));

        $this->assertSame(['Ada', 'Cyd'], $this->names($this->table(['search' => 'PAR'])), 'any searchable column, whatever its case');
        $this->assertSame(3, $this->table(['search' => 'par'])['pagination']['total']);
        $this->assertSame(['Bob'], $this->names($this->table(['filters' => ['city' => 'Lyon']])));
        $this->assertSame(['Ada', 'Cyd'], $this->names($this->table(['filters' => ['city' => ['Paris', 'Lyon'], 'is_active' => '1']])));
        $this->assertSame(['Dee'], $this->names($this->table(['filters' => ['joined_on' => '2026-04-20']])));
        $this->assertSame(['Eve', 'Dee'], $this->names($this->table(['sort' => 'joined_on', 'direction' => 'desc'])));
        $this->assertSame(['Dee', 'Bob'], $this->names($this->table(['sort' => 'price'])));

        $state = $this->table(['search' => ' a ', 'sort' => 'name', 'direction' => 'desc', 'filters' => ['city' => 'Paris']])['state'];
        $this->assertEquals(['search' => 'a', 'filters' => (object) ['city' => 'Paris'], 'sort' => 'name', 'direction' => 'desc'], $state);
    }

    public function test_what_the_request_may_not_ask_for_is_dropped(): void
    {
        $data = $this->table([
            'sort' => 'secret',
            'direction' => 'sideways',
            'search' => ['nested' => 'x'],
            'perPage' => 1000,
            'page' => -3,
            'filters' => [
                'secret' => 'pw-Ada',          // not a column
                'name' => 'Ada',               // a column, not filterable
                'status' => ['active'],        // a list, on a text filter
                'is_active' => ['1' => ['x']], // nested
                'city' => [['Paris']],
            ],
        ]);

        $this->assertEquals(['search' => '', 'filters' => (object) [], 'sort' => null, 'direction' => 'asc'], $data['state']);
        $this->assertSame(4, $data['pagination']['perPage'], 'held under the cap');
        $this->assertSame(1, $data['pagination']['page']);
        $this->assertSame(5, $data['pagination']['total']);
        $this->assertSame(2, $this->table(['perPage' => 'lots'])['pagination']['perPage'], 'not a number: the default');
    }

    #[RequiresMethod(LivewireManager::class, 'component')]
    public function test_it_gives_the_rows_the_livewire_table_gives(): void
    {
        if (! class_exists(\Livewire\Component::class)) {
            $this->markTestSkipped('Livewire is not installed');
        }

        foreach ([
            ['search' => 'par', 'sortBy' => 'name', 'sortDirection' => 'desc', 'filters' => []],
            ['search' => '', 'sortBy' => 'price', 'sortDirection' => 'asc', 'filters' => ['is_active' => '0']],
            ['search' => '', 'sortBy' => '', 'sortDirection' => 'asc', 'filters' => ['city' => 'Paris', 'status' => 'act']],
        ] as $state) {
            $livewire = new PeopleTable;
            $livewire->perPage = 2;
            $livewire->search = $state['search'];
            $livewire->sortBy = $state['sortBy'];
            $livewire->sortDirection = $state['sortDirection'];
            $livewire->filters = $state['filters'];
            $page = $livewire->data();

            $json = $this->table(['search' => $state['search'], 'sort' => $state['sortBy'], 'direction' => $state['sortDirection'], 'filters' => $state['filters']]);

            $this->assertSame($page->getCollection()->pluck('id')->map(fn ($id) => (string) $id)->all(), array_column($json['rows'], 'key'), json_encode($state));
            $this->assertSame($page->total(), $json['pagination']['total']);
        }
    }

    #[RequiresMethod(LivewireManager::class, 'component')]
    public function test_a_livewire_table_that_overrides_a_step_keeps_its_override(): void
    {
        if (! class_exists(\Livewire\Component::class)) {
            $this->markTestSkipped('Livewire is not installed');
        }

        $table = new class extends PeopleTable
        {
            public array $calls = [];

            protected function applyFilter($query, string $type, string $key, mixed $value): void
            {
                $this->calls[] = "$type:$key";
                $query->where('city', 'Nice');
            }
        };
        $table->filters = ['city' => 'Paris'];

        $this->assertSame(['Dee'], $table->data()->getCollection()->pluck('name')->all());
        $this->assertSame(['select:city'], $table->calls);
    }

    /** @return array<string, array{0: Column, 1: array<string, mixed>}> */
    public static function cells(): array
    {
        return [
            'text' => [Column::text('name', 'Name'), ['name' => 'Ada']],
            'text, format()' => [Column::text('name', 'Name')->format(fn ($value, $row) => strtoupper($value).' of '.$row->city), ['name' => 'Ada', 'city' => 'Paris']],
            'text, number' => [Column::text('price', 'Price')->formatUsing('number'), ['price' => 1234.5]],
            'text, percentage' => [Column::text('rate', 'Rate')->formatUsing('percentage'), ['rate' => 12.345]],
            'date' => [Column::date('at', 'At', 'd/m/Y'), ['at' => '2026-03-04 10:00:00']],
            'date, time' => [Column::date('at', 'At', 'time'), ['at' => '2026-03-04 10:20:30']],
            'status, colours' => [Column::status('status', 'Status', null, ['active' => 'success']), ['status' => 'active']],
            'badge' => [Column::badgeColumn('plan', 'Plan', ['colors' => ['pro' => 'blue']]), ['plan' => 'pro']],
            'relation' => [Column::relation('team_id', 'Team', 'team', 'title'), ['team_id' => 3, 'team' => (object) ['title' => 'Core']]],
            'link' => [Column::link('site', 'Site'), ['site' => 'https://example.com']],
        ];
    }

    #[DataProvider('cells')]
    public function test_a_cell_says_what_its_blade_view_prints(Column $column, array $row): void
    {
        $row = (object) $row;
        $cell = TableCell::make($column, $row);
        $value = TableCell::valueOf($row, $column->key);

        $html = Blade::render(
            '<x-dynamic-component :component="$column->component" :value="$value" :row="$row" :column="$column" :format="$column->format" :formatUsing="$column->formatUsing" :html="$column->html" :extraAttributes="$column->extraAttributes" />',
            compact('column', 'row', 'value')
        );
        $printed = trim(preg_replace('/\s+/', ' ', html_entity_decode(strip_tags($html), ENT_QUOTES)));

        $this->assertNotNull($cell['text']);
        $this->assertStringContainsString($cell['text'], $printed);
        if (isset($cell['url'])) {
            $this->assertStringContainsString('href="'.e($cell['url']).'"', $html);
        }
    }

    public function test_status_and_badge_colours_match_their_views(): void
    {
        $status = Column::status('status', 'Status', null, ['active' => 'success']);
        $row = (object) ['status' => 'active'];
        $html = Blade::render('<x-dynamic-component :component="$c->component" :value="\'active\'" :row="$row" :column="$c" :extraAttributes="$c->extraAttributes" />', ['c' => $status, 'row' => $row]);

        $this->assertSame('success', TableCell::make($status, $row)['color']);
        $this->assertStringContainsString('text-emerald-500', $html, 'the view draws success as emerald');
        $this->assertSame('neutral', TableCell::make($status, (object) ['status' => 'other'])['color']);
    }

    /** By the value first, then by what format() writes of it: the view and the JSON alike. */
    public function test_a_status_finds_its_colour_by_its_value_then_by_its_label(): void
    {
        $colours = ['active' => 'success', 'Pending' => 'warning', 'Late' => 'info', 'late' => 'danger', 1 => 'purple'];
        $column = Column::status('status', 'Status', null, $colours)->format(fn ($value) => ucfirst((string) $value));

        foreach (['active' => ['success', 'emerald'], 'pending' => ['warning', 'amber'], 'late' => ['danger', 'red'], 1 => ['purple', 'violet'], 'other' => ['neutral', 'neutral']] as $value => [$colour, $tone]) {
            $row = (object) ['status' => $value];
            $html = Blade::render('<x-dynamic-component :component="$c->component" :value="$row->status" :row="$row" :column="$c" :extraAttributes="$c->extraAttributes" />', ['c' => $column, 'row' => $row]);

            $this->assertSame($colour, TableCell::make($column, $row)['color'], "$value");
            $this->assertStringContainsString("nk-table-dot text-$tone-", $html, "$value");
        }
    }

    public function test_cells_left_empty_have_no_text(): void
    {
        $this->assertNull(TableCell::make(Column::text('name', 'Name'), (object) ['name' => ''])['text']);
        $this->assertNull(TableCell::make(Column::date('at', 'At'), (object) ['at' => null])['text']);
        $this->assertSame('#ff0000', TableCell::make(Column::color('c', 'C'), (object) ['c' => 'ff0000'])['value']);
        $this->assertSame('#000000', TableCell::make(Column::color('c', 'C'), (object) ['c' => 'red'])['value']);
        $this->assertSame(['a', 'b'], TableCell::make(Column::array('tags', 'Tags'), (object) ['tags' => ['a', 'b']])['value']);
        $this->assertSame(
            ['value' => 'a.png', 'text' => null, 'alt' => 'Ada', 'avatar' => true],
            TableCell::make(Column::avatar('photo', 'Photo', 'name'), (object) ['photo' => 'a.png', 'name' => 'Ada'])
        );
    }

    public function test_a_value_json_cannot_carry_is_left_out(): void
    {
        $model = new class extends \Illuminate\Database\Eloquent\Model {
            protected $guarded = [];
        };
        $row = (object) ['owner' => $model->fill(['password' => 'pw'])];

        $this->assertSame('2026-03-04T10:00:00+00:00', TableCell::json(new \DateTimeImmutable('2026-03-04 10:00:00', new \DateTimeZone('UTC'))));
        $this->assertNull(TableCell::json($row->owner), 'a model is Stringable (its JSON): not sent');
        $this->assertNull(TableCell::json(collect(['pw'])));
        $this->assertSame([null, 'x'], TableCell::json([$row->owner, 'x']));

        $this->expectException(InvalidArgumentException::class);
        TableCell::make(Column::text('owner', 'Owner'), $row);
    }

    /** @return array<string, array{0: Column}> */
    public static function refused(): array
    {
        return [
            'html' => [Column::htmlContent('bio', 'Bio')],
            'html template' => [Column::text('bio', 'Bio')->html('<b>{bio}</b>')],
            'Blade component' => [Column::componentColumn('x', 'X', 'my-cell')],
            'Livewire component' => [Column::livewire('x', 'X', 'row-menu')],
            'actions' => [Column::actions('actions', '', [])],
            'belongs to (queries in the view)' => [Column::belongsTo('team_id', 'Team', 'App\\Models\\Team')],
            'relation count' => [Column::relationCount('posts', 'Posts', 'posts')],
        ];
    }

    #[DataProvider('refused')]
    public function test_a_column_json_cannot_carry_is_refused_up_front(Column $column): void
    {
        $this->expectException(InvalidArgumentException::class);
        $this->expectExceptionMessage("Column [{$column->key}] renders through");

        TableData::make(DB::table('people'), [Column::text('name', 'Name'), $column]);
    }

    public function test_a_format_giving_html_is_refused(): void
    {
        $this->expectException(InvalidArgumentException::class);
        $this->expectExceptionMessage('gives HTML');

        TableData::make(DB::table('people'), [Column::text('name', 'Name')->format(fn ($v) => new HtmlString("<b>$v</b>"))])->toArray();
    }

    public const REQUESTS = __DIR__.'/../fixtures/table-requests.json';

    /**
     * The query strings a client sends (http_build_query, which tableQuery() in packages/shared
     * writes the same way), and the state TableData reads from them. Rewritten with
     * NEURA_KIT_UPDATE_FIXTURES=1; packages/{react,vue}/test/table.test.mjs read it.
     *
     * @return array<string, array<string, mixed>>
     */
    public static function requests(): array
    {
        return [
            'nothing asked' => [],
            'search' => ['search' => 'par'],
            'sort, descending' => ['sort' => 'name', 'direction' => 'desc'],
            'a page and its size' => ['page' => 3, 'perPage' => 2],
            'filters: text, boolean, date' => ['filters' => ['status' => 'act', 'is_active' => true, 'joined_on' => '2026-04-20']],
            'a boolean filter set to false' => ['filters' => ['is_active' => false]],
            'a select with several options' => ['filters' => ['city' => ['Paris', 'Lyon']]],
            'everything, with spaces and accents' => ['search' => 'Saint Étienne & co', 'filters' => ['city' => 'Paris'], 'sort' => 'joined_on', 'direction' => 'asc', 'page' => 2, 'perPage' => 3],
        ];
    }

    public function test_the_query_strings_a_client_sends_give_this_state(): void
    {
        $results = [];
        foreach (self::requests() as $name => $request) {
            $query = http_build_query($request);
            $data = TableData::make(DB::table('people'), self::columns())->perPage(2, 4)->fromRequest(Request::create('/people?'.$query))->toArray();
            $results[] = ['name' => $name, 'request' => (object) $request, 'query' => $query, 'state' => $data['state'] + ['page' => $data['pagination']['page'], 'perPage' => $data['pagination']['perPage']]];
        }

        $json = json_encode($results, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)."\n";
        if (getenv('NEURA_KIT_UPDATE_FIXTURES')) {
            file_put_contents(self::REQUESTS, $json);
            $this->markTestSkipped('Fixture rewritten: '.self::REQUESTS);
        }

        $this->assertSame((string) file_get_contents(self::REQUESTS), $json, 'TableData reads these requests differently now: rewrite the fixture.');
    }

    public function test_a_route_returns_it_as_json_from_the_query_string(): void
    {
        Route::get('/people', fn (Request $request) => TableData::make(DB::table('people'), self::columns())->perPage(2)->fromRequest($request));

        $this->getJson('/people?search=par&sort=name&direction=desc&filters[is_active]=1&perPage=1&page=2')
            ->assertOk()
            ->assertJsonPath('rows.0.cells.name.text', 'Ada')
            ->assertJsonPath('pagination.total', 2)
            ->assertJsonPath('state.filters.is_active', '1');
    }

    public function test_it_is_an_inertia_prop(): void
    {
        if (! class_exists(Inertia::class)) {
            $this->markTestSkipped('inertiajs/inertia-laravel is not installed.');
        }

        Route::middleware('web')->get('/people', fn (Request $request) => Inertia::render('People', [
            'people' => TableData::make(DB::table('people'), self::columns())->perPage(2)->fromRequest($request),
        ]));

        $page = $this->get('/people?sort=name&direction=desc', ['X-Inertia' => 'true'])->assertOk()->json();

        $this->assertSame(['Eve', 'Dee'], array_map(fn ($row) => $row['cells']['name']['text'], $page['props']['people']['rows']));
    }
}
