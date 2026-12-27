<?php

namespace Neura\Kit\Tests\Feature;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Pagination\UrlWindow;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Livewire\Livewire;
use Livewire\LivewireManager;
use Neura\Kit\Support\Table\Action;
use Neura\Kit\Support\Table\Column;
use Neura\Kit\Support\Table\EmptyState;
use Neura\Kit\Support\Table\TableData;
use Neura\Kit\Tests\Support\KitTable;
use Neura\Kit\Tests\Support\Thing;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\RequiresMethod;

/**
 * The Livewire table drawn for a list of states (sorted, searched, filtered, on a page, rows
 * ticked, empty…), each with the JSON TableData gives for the same state, frozen in
 * tests/fixtures/table-markup.json: React and Vue draw the JSON, and are held to the HTML
 * (packages/shared/test/tables.mjs says what props each set takes, and what is done to reach
 * a state). `pages` holds the page numbers Laravel shows for each page of 1 to 30.
 *
 * Left out of the HTML, for no component has them: Livewire's own attributes on the root
 * (wire:id, wire:snapshot, wire:effects) and the comments it marks its blocks with. The clock
 * is held, for the dates written as a distance.
 *
 * Changing one of these views on purpose: run with NEURA_KIT_UPDATE_FIXTURES=1 to rewrite
 * the fixture, then bring the React and Vue components in line.
 */
#[RequiresMethod(LivewireManager::class, 'test')]
class TableMarkupFixturesTest extends TestCase
{
    private const FIXTURE = __DIR__.'/../fixtures/table-markup.json';

    public const NOW = '2026-07-01 12:00:00';

    private const CITIES = ['Paris', 'Lyon', 'Nice'];

    private const NAMES = ['Ada', 'Bob', 'Cyd', 'Dee', 'Eve', 'Fay', 'Gus', 'Hal', 'Ivy', 'Jan', 'Kim'];

    private const COLOURS = ['green', 'success', 'yellow', 'warning', 'orange', 'red', 'danger', 'blue', 'info', 'primary', 'purple', 'teal', 'neutral', 'pink'];

    protected function getEnvironmentSetUp($app)
    {
        parent::getEnvironmentSetUp($app);

        $app['config']->set('database.default', 'testing');
        $app['config']->set('database.connections.testing', ['driver' => 'sqlite', 'database' => ':memory:', 'prefix' => '']);
    }

    protected function setUp(): void
    {
        parent::setUp();

        Carbon::setTestNow(self::NOW);

        Schema::create('people', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('city');
            $table->string('role');
            $table->boolean('is_active');
            $table->date('joined_on');
        });
        foreach (self::NAMES as $i => $name) {
            DB::table('people')->insert([
                'name' => $name, 'city' => self::CITIES[$i % 3], 'role' => ['admin', 'editor', 'guest', 'owner'][$i % 4],
                'is_active' => $i % 3 !== 1, 'joined_on' => sprintf('2026-%02d-%02d', 1 + $i % 6, 1 + $i),
            ]);
        }

        Schema::create('things', function (Blueprint $table) {
            $table->id();
            $table->string('label')->nullable();
            $table->string('note')->nullable();
            $table->decimal('price', 8, 2)->nullable();
            $table->boolean('done')->nullable();
            // One column of the database for each of the table's: the JSON names a row's cells by it.
            foreach (['state', 'mood', 'owner', 'seen_at', 'day', 'ago', 'mail', 'site', 'photo', 'portrait', 'face', 'tint', 'tags'] as $text) {
                $table->string($text)->nullable();
            }
        });
        $moment = fn (?string $at) => ['seen_at' => $at, 'day' => $at, 'ago' => $at];
        $picture = fn (?string $path) => ['photo' => $path, 'portrait' => $path, 'face' => $path];
        foreach ([
            ['label' => 'Desk lamp', 'note' => 'A lamp with a long arm, for a desk by a window that gets no sun', 'price' => 1249.5, 'state' => 'active', 'mood' => 'active', 'owner' => 'Ada', 'done' => true, ...$moment('2026-07-01 09:00:00'), 'mail' => 'ada@example.test', 'site' => 'https://example.test/lamp?a=1&b=2', ...$picture('/lamp.png'), 'tint' => '#ff8800', 'tags' => ['light', 'desk', 3, true, ['a' => '/é']]],
            ['label' => '<b>Bold</b> & "quoted"', 'note' => 'Short', 'price' => 0, 'state' => 'pending', 'mood' => 'pending', 'owner' => '0', 'done' => false, ...$moment('2026-06-24 12:00:00'), 'mail' => 'bob@example.test', 'site' => '/shelf', ...$picture('/shelf.png'), 'tint' => 'abc', 'tags' => []],
            ['label' => null, 'note' => null, 'price' => null, 'state' => 'unknown', 'mood' => 'unknown', 'owner' => null, 'done' => null, ...$moment(null), 'mail' => null, 'site' => null, ...$picture(null), 'tint' => null, 'tags' => null],
        ] as $thing) {
            Thing::create($thing);
        }

        Schema::create('numbers', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('hue');
        });
        foreach (range(1, 23) as $number) {
            $name = self::COLOURS[$number - 1] ?? "colour {$number}";
            DB::table('numbers')->insert(['name' => $name, 'hue' => $name]);
        }

        Schema::create('nothing', function (Blueprint $table) {
            $table->id();
            $table->string('name');
        });
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();

        parent::tearDown();
    }

    /** A table's query: the things are models, for the list one of their columns holds. */
    public static function rowsOf(string $table): Builder|QueryBuilder
    {
        return $table === 'things' ? Thing::query() : DB::table($table);
    }

    /** The people's columns, less the row actions, which the JSON does not carry. */
    private static function people(): array
    {
        return [
            Column::text('name', 'Name')->sortable()->searchable(),
            Column::text('city', 'City')->sortable()->filterable('select', ['Paris' => 'Paris', 'Lyon' => 'Lyon', 'Nice' => 'Nice']),
            Column::badgeColumn('role', 'Role', ['colors' => ['admin' => 'danger', 'editor' => 'info', 'owner' => 'purple']])->filterable(),
            Column::boolean('is_active', 'Active')->filterable('boolean'),
            Column::date('joined_on', 'Joined', 'date')->sortable()->filterable('date'),
        ];
    }

    private static function bulk(): array
    {
        return [
            Action::make('Export')->key('export')->icon('arrow-down-tray')->variant('soft'),
            ['key' => 'delete', 'label' => 'Delete', 'icon' => 'trash', 'variant' => 'danger', 'action' => 'bulkDelete'],
            Action::make('Hidden')->key('hidden')->visible(false),
        ];
    }

    private static function small(array $settings): array
    {
        return $settings + ['columns' => fn () => [Column::text('name', 'Name')->sortable()->searchable(), Column::text('city', 'City')], 'perPage' => 6];
    }

    /** @return array<string, array<string, mixed>> what each table is given; `columns` is called for each render */
    public static function sets(): array
    {
        $row = fn (string $key) => fn ($row) => $row->{$key};
        $colours = array_combine(self::COLOURS, self::COLOURS);

        return [
            'people' => [
                'columns' => fn () => [
                    ...self::people(),
                    Column::actions('actions', 'Actions', [
                        ['label' => 'Open', 'icon' => 'eye', 'href' => fn ($row) => "/people/{$row->id}", 'tooltip' => 'Open'],
                        ['label' => 'Edit', 'icon' => 'pencil', 'wireClick' => 'edit', 'visible' => fn ($row) => (bool) $row->is_active],
                    ]),
                ],
                'bulkActions' => self::bulk(),
                'actions' => [Action::make('New person')->icon('plus')->url('/people/new')],
            ],
            // No row actions, nothing to tick.
            'read' => ['columns' => fn () => self::people()],
            'pages' => ['table' => 'numbers', 'columns' => fn () => [Column::text('name', 'Name')], 'perPage' => 1],
            'cells' => ['table' => 'things', 'columns' => fn () => [
                Column::text('label', 'Text')->placeholder('Not named'),
                Column::text('note', 'Cut, copied')->truncate(true, 20)->copyable()->alignCenter(),
                Column::text('price', 'Price')->formatUsing('currency')->alignEnd()->width(120),
                Column::text('id', 'Id')->format(fn ($value) => $value === 3 ? '' : "#{$value}")->align('right')->copyable(),
                Column::date('seen_at', 'Date'),
                Column::date('day', 'Day', 'd/m/Y'),
                Column::humanDiff('ago', 'Seen'),
                Column::boolean('done', 'Done'),
                Column::badgeColumn('state', 'Badge', ['colors' => ['active' => 'success', 'pending' => 'warning'], 'icons' => ['active' => 'check'], 'uppercase' => false]),
                Column::status('mood', 'Status', null, ['active' => 'success', 'Pending' => 'warning'])->format(fn ($value) => $value === 'unknown' ? '' : ucfirst($value)),
                Column::relation('owner', 'Relation'),
                Column::link('site', 'Link', $row('site'))->extraAttributes(['label' => $row('label'), 'target' => '_blank']),
                Column::email('mail', 'Mail'),
                Column::image('photo', 'Image')->extraAttributes(['alt' => 'A picture']),
                Column::avatar('portrait', 'Avatar', 'label'),
                Column::avatar('face', 'Face'),
                Column::color('tint', 'Colour'),
                Column::array('tags', 'Tags'),
            ]],
            // More to do than the bar of the ticked rows shows: the rest is in its menu.
            'bar' => self::small(['perPage' => 3, 'bulkActions' => [
                Action::make('Export')->icon('arrow-down-tray'),
                Action::make('Tag'),
                Action::make('Archive')->icon('trash'),
                Action::make('Delete')->icon('trash')->variant('danger-soft'),
            ]]),
            'colours' => ['table' => 'numbers', 'columns' => fn () => [
                Column::badgeColumn('name', 'Badge', ['colors' => $colours]),
                Column::status('hue', 'Status', null, $colours),
            ], 'perPage' => 14],
            'edit' => ['table' => 'things', 'columns' => fn () => [
                Column::text('label', 'Label')->editable(),
                Column::text('note', 'Note')->editable('textarea')->width(200),
                Column::text('price', 'Price')->editable('number'),
                Column::text('state', 'State')->editable('select', ['active' => 'Active', 'pending' => 'Pending']),
                Column::status('mood', 'Status', null, ['active' => 'success'])->editable('select', ['active' => 'Active']),
                Column::date('seen_at', 'Seen', 'date')->editable(),
                Column::boolean('done', 'Done')->editable(),
            ]],
            'resize' => ['columns' => fn () => [
                Column::text('name', 'Name')->sortable()->resizable()->width(220, 100),
                Column::text('city', 'City')->resizable(),
                Column::text('role', 'Role')->width(90),
                Column::text('joined_on', 'Joined')->resizable(),
            ], 'perPage' => 3, 'bulkActions' => self::bulk()],
            'actions' => ['columns' => fn () => [
                Column::text('name', 'Name'),
                Column::actions('tools', 'Tools', [
                    ['label' => 'Open', 'icon' => 'eye', 'href' => '/open'],
                    ['label' => 'Locked', 'icon' => 'eye', 'url' => '/locked', 'enabled' => false],
                    ['label' => 'Shown', 'icon' => 'eye', 'url' => '/shown', 'tooltip' => fn ($row) => "Show {$row->name}", 'enabled' => fn ($row) => $row->id === 1],
                    ['label' => 'Edit', 'icon' => 'pencil', 'wireClick' => 'edit'],
                    ['label' => 'Delete', 'icon' => 'trash', 'wireClick' => 'edit', 'variant' => 'danger', 'size' => 'xs', 'tooltip' => 'Delete', 'visible' => fn ($row) => $row->id === 1],
                    Action::make('Archive')->icon('trash')->wireClick('edit')->variant('outline'),
                    ['label' => 'Send', 'icon' => 'pencil', 'dispatch' => 'person-sent'],
                    ['label' => 'Nothing to do', 'icon' => 'eye'],
                ]),
            ], 'perPage' => 3],
            'toolbar' => self::small([
                'actions' => [
                    Action::make('New')->icon('plus')->url('/new'),
                    Action::make('Import')->icon('arrow-down-tray')->wireClick('edit')->variant('outline'),
                    Action::make('Soft')->variant('soft')->size('md'),
                ],
            ]),
            'look: striped' => self::small(['variant' => 'striped', 'rounded' => 'md', 'shadow' => 'none', 'density' => 'compact']),
            'look: no border' => self::small(['variant' => 'minimal', 'rounded' => 'none', 'bordered' => false]),
            'look: full height' => self::small(['variant' => 'flat', 'shadow' => 'lg', 'density' => 'comfortable', 'fullHeight' => true]),
            'look: bordered' => self::small(['variant' => 'bordered', 'rounded' => '2xl', 'shadow' => 'xl', 'bordered' => false, 'fullHeight' => true]),
            'look: elevated, no hover' => self::small(['variant' => 'elevated', 'rounded' => 'sm', 'shadow' => 'md', 'hoverable' => false]),
            'empty' => ['table' => 'nothing', 'columns' => fn () => [Column::text('name', 'Name')->sortable()->searchable(), Column::text('id', 'Id')]],
            'empty: to tick' => ['table' => 'nothing', 'columns' => fn () => [Column::text('name', 'Name')], 'bulkActions' => self::bulk()],
            'empty: said' => ['table' => 'nothing', 'columns' => fn () => [Column::text('name', 'Name')], 'emptyState' => EmptyState::make()->title('Nobody yet')->message('Add the first one.')->action('Add', '/people/new')],
            'empty: described' => ['table' => 'nothing', 'columns' => fn () => [Column::text('name', 'Name')], 'emptyState' => EmptyState::make()->description('Nobody is here.')->wireClick('Add', 'edit')],
            'empty: bare' => ['table' => 'nothing', 'columns' => fn () => [Column::text('name', 'Name')], 'emptyState' => EmptyState::make()],
            'empty: a text' => ['table' => 'nothing', 'columns' => fn () => [Column::text('name', 'Name')], 'emptyState' => 'Nobody <em>at all</em>'],
        ];
    }

    /**
     * Each state: its set, and what is done to the Livewire table to reach it, as the page does it.
     *
     * @return array<string, array{0: string, 1?: list<array<int, mixed>>, 2?: string}>
     */
    private static function cases(): array
    {
        $page = ['1', '2', '3', '4'];

        return [
            'people' => ['people'],
            'people: sorted' => ['people', [['call', 'sort', 'name']]],
            'people: sorted, down' => ['people', [['call', 'sort', 'name'], ['call', 'sort', 'name']]],
            'people: sorted by another' => ['people', [['call', 'sort', 'name'], ['call', 'sort', 'name'], ['call', 'sort', 'city']]],
            'people: searched' => ['people', [['set', 'search', 'a']]],
            'people: searched, nothing found' => ['people', [['set', 'search', 'zzz']]],
            'people: filtered by a choice' => ['people', [['set', 'filters.city', 'Lyon']]],
            'people: filtered by no' => ['people', [['set', 'filters.is_active', '0']]],
            'people: filtered by a text' => ['people', [['set', 'filters.role', 'adm']]],
            'people: filtered by a day' => ['people', [['set', 'filters.joined_on', '2026-01-01']]],
            'people: filtered twice' => ['people', [['set', 'filters.city', 'Lyon'], ['set', 'filters.is_active', '0']]],
            'people: page 2' => ['people', [['call', 'gotoPage', 2]]],
            'people: page 3' => ['people', [['call', 'gotoPage', 3]]],
            'people: past the last page' => ['people', [['call', 'gotoPage', 9]]],
            'people: page 2, sorted' => ['people', [['call', 'gotoPage', 2], ['call', 'sort', 'name']]],
            'people: two rows ticked' => ['people', [['set', 'selected', ['2', '4']]]],
            'people: one row ticked' => ['people', [['set', 'selected', ['2']]]],
            'people: the page ticked' => ['people', [['set', 'selectPage', true]]],
            'people: the page ticked, row by row' => ['people', [['set', 'selected', $page]]],
            'people: every row ticked' => ['people', [['set', 'selectPage', true], ['call', 'selectAllRows']]],
            'people: every row ticked, page 2' => ['people', [['set', 'selectPage', true], ['call', 'selectAllRows'], ['call', 'gotoPage', 2]]],
            'people: the page unticked' => ['people', [['set', 'selectPage', true], ['set', 'selectPage', false]]],
            'people: ticked, searched' => ['people', [['set', 'selected', ['2', '4']], ['set', 'search', 'a']]],
            'people: a column hidden' => ['people', [['set', 'visibleColumns.city', false]]],
            'people: a column hidden, searched' => ['people', [['set', 'visibleColumns.city', false], ['set', 'search', 'a']]],
            'people: in French' => ['people', [['set', 'selectPage', true]], 'fr'],
            'read' => ['read'],
            'read: nothing found, in French' => ['read', [['set', 'search', 'zzz']], 'fr'],
            'pages' => ['pages'],
            'pages: in the middle' => ['pages', [['call', 'gotoPage', 12]]],
            'pages: the last' => ['pages', [['call', 'gotoPage', 23]]],
            'cells' => ['cells'],
            'bar' => ['bar', [['set', 'selected', ['2']]]],
            'colours' => ['colours'],
            'edit' => ['edit'],
            'resize' => ['resize'],
            'resize: resized' => ['resize', [['call', 'resizeColumn', 'city', 260], ['call', 'sort', 'name']]],
            'actions' => ['actions'],
            'toolbar' => ['toolbar'],
            'look: striped' => ['look: striped'],
            'look: no border' => ['look: no border'],
            'look: full height' => ['look: full height'],
            'look: bordered' => ['look: bordered'],
            'look: elevated, no hover' => ['look: elevated, no hover'],
            'empty' => ['empty'],
            'empty: to tick' => ['empty: to tick'],
            'empty: said' => ['empty: said'],
            'empty: described' => ['empty: described'],
            'empty: bare' => ['empty: bare'],
            'empty: a text' => ['empty: a text'],
        ];
    }

    /** The states whose Alpine code tests/js/parity/table-states.test.ts runs: `source` keeps it. */
    private const LIVE = ['people', 'edit', 'resize', 'cells', 'actions'];

    /** The page's HTML without what Livewire marks a component with, which no component of the packages has, nor what Blade indents. */
    private static function plain(string $html): string
    {
        $html = preg_replace('/\s(?:wire:id|wire:snapshot|wire:effects|wire:key|wire:name)="[^"]*"/', '', $html);

        // A box takes its id from Livewire's: they are counted instead.
        $ids = [];
        $html = preg_replace_callback('/(?<=nk-checkbox-)[0-9a-f]{8}(?:-\d+)?/', function (array $id) use (&$ids): string {
            return (string) ($ids[$id[0]] ??= count($ids) + 1);
        }, $html);

        // The id the ticked rows are read by is Livewire's own, another at each render. The lines
        // stay: Alpine's code has comments that end with theirs.
        return trim(preg_replace(['/<!--.*?-->/s', "/(?<=Livewire\.find\(')\w+/", '/[ \t]+/', '/\s*\n\s*/'], ['', 'table', ' ', "\n"], $html));
    }

    /** Without the code Alpine runs either: the walk of the package tests reads what is drawn, and what is bound (x-bind, x-show). */
    private static function drawn(string $html): string
    {
        return preg_replace(['/\s+/', '/\sx-data="[^"]*"/', '/\s(?:x-on:|@|x-transition|x-init|x-effect|x-id|x-ref|x-trap)[^\s=>"]*(?:="[^"]*")?/'], [' ', ' x-data=""', ''], self::plain($html));
    }

    /** @return array<string, mixed> */
    private function draw(string $name, string $set, array $steps = [], string $locale = 'en'): array
    {
        app()->setLocale($locale);
        $given = self::sets()[$set];
        $perPage = $given['perPage'] ?? 4;
        $table = Livewire::test(KitTable::class, ['set' => $set, 'perPage' => $perPage]);
        foreach ($steps as $step) {
            $do = array_shift($step);
            $table->{$do}(...$step);
        }

        $component = $table->instance();
        $state = array_filter(['search' => $component->search, 'filters' => $component->filters, 'sort' => $component->sortBy, 'direction' => $component->sortBy ? $component->sortDirection : '', 'page' => $component->getPage()], fn ($value) => $value !== '' && $value !== [] && $value !== 1);
        // Row actions are drawn from props: the JSON has every other column.
        $columns = array_values(array_filter(($given['columns'])(), fn ($column) => ! str_ends_with($column->component, '.actions')));
        $data = TableData::make(self::rowsOf($given['table'] ?? 'people'), $columns)->perPage($perPage, 100)->state($state);
        $answer = json_decode(json_encode($data, JSON_THROW_ON_ERROR), true, 512, JSON_THROW_ON_ERROR);
        $answer['state']['filters'] = (object) $answer['state']['filters'];

        $drawn = [
            'name' => $name,
            'set' => $set,
            'locale' => $locale,
            'request' => (object) $state,
            'ticked' => $component->selected,
            'data' => $answer,
            'html' => self::drawn($table->html()),
        ];
        if (in_array($name, self::LIVE, true)) {
            $drawn['source'] = self::plain($table->html());
        }
        app()->setLocale('en');

        return $drawn;
    }

    /** @return list<array{lastPage: int, page: int, items: list<int|string>}> the numbers and the "..." of parts/pagination, as LengthAwarePaginator lists them */
    private static function pages(): array
    {
        $pages = [];
        foreach (range(2, 30) as $last) {
            foreach (range(1, $last) as $page) {
                $window = UrlWindow::make(new LengthAwarePaginator([], $last, 1, $page));
                $items = [];
                foreach (array_filter([$window['first'], is_array($window['slider']) ? '...' : null, $window['slider'], is_array($window['last']) ? '...' : null, $window['last']]) as $element) {
                    array_push($items, ...(is_array($element) ? array_keys($element) : [$element]));
                }
                $pages[] = ['lastPage' => $last, 'page' => $page, 'items' => $items];
            }
        }

        return $pages;
    }

    public function test_the_table_as_livewire_draws_it_is_frozen(): void
    {
        $results = [];
        foreach (self::cases() as $name => $case) {
            $results[] = $this->draw($name, ...$case);
        }
        foreach ($results as $result) {
            $this->assertDoesNotMatchRegularExpression('/<(x-)?neura::/', $result['html'], $result['name'].': a component tag was left unrendered');
        }

        // A long attribute (classes, an icon's path) is written once, in `words`, and named by its place there: ~12~.
        $words = [];
        foreach ($results as $i => $result) {
            foreach (array_intersect(['html', 'source'], array_keys($result)) as $key) {
                $results[$i][$key] = preg_replace_callback('/(?<==")[^"]{32,}(?=")/', function (array $match) use (&$words) {
                    return '~'.($words[$match[0]] ??= count($words)).'~';
                }, $result[$key]);
            }
        }

        $now = json_encode(['now' => self::NOW, 'words' => array_map(strval(...), array_keys($words)), 'cases' => $results, 'pages' => self::pages()], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
        // One case, one window a line: a change shows where it is.
        $now = str_replace(['{"name":', '],"pages":[', '{"lastPage":'], ["\n{\"name\":", "\n],\"pages\":[", "\n{\"lastPage\":"], $now)."\n";

        if (getenv('NEURA_KIT_UPDATE_FIXTURES')) {
            file_put_contents(self::FIXTURE, $now);
            $this->markTestSkipped('Fixture rewritten: '.self::FIXTURE);
        }

        $frozen = json_decode((string) file_get_contents(self::FIXTURE), true, 512, JSON_THROW_ON_ERROR);
        $drawn = json_decode($now, true, 512, JSON_THROW_ON_ERROR);

        // Read back: a word that moved in the list changes no case.
        foreach ([&$frozen, &$drawn] as &$side) {
            foreach ($side['cases'] as &$case) {
                foreach (array_intersect(['html', 'source'], array_keys($case)) as $key) {
                    $case[$key] = preg_replace_callback('/~(\d+)~/', fn (array $match) => $side['words'][(int) $match[1]], $case[$key]);
                }
            }
            unset($case);
        }
        unset($side);

        $this->assertSame(array_column($frozen['cases'], 'name'), array_column($drawn['cases'], 'name'), 'The fixture lists other cases: rewrite it.');
        foreach ($frozen['cases'] as $i => $expected) {
            foreach ($expected as $key => $value) {
                $this->assertSame($value, $drawn['cases'][$i][$key], "{$expected['name']}, {$key}: the table's views changed. Rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1) and bring React and Vue in line.");
            }
        }
        $this->assertSame($frozen['pages'], $drawn['pages'], 'The page numbers Laravel shows changed.');
    }
}
