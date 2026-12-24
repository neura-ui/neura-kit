<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Livewire\Features\SupportTesting\Testable;
use Livewire\Livewire;
use Livewire\LivewireManager;
use Neura\Kit\Support\Table\Action;
use Neura\Kit\Support\Table\Column;
use Neura\Kit\Tests\Support\FaultyTable;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\RequiresMethod;

/**
 * Faults of the Livewire table's views, as they are: the React and Vue tables do otherwise
 * (packages/shared/test/tables.mjs, CORRECTIONS, and table-behaviour.mjs). One that starts to
 * fail here was mended: take the matching correction out of the package tests. What Alpine does
 * wrong is pinned in tests/js/parity/table-states.test.ts.
 */
#[RequiresMethod(LivewireManager::class, 'test')]
class TableViewTest extends TestCase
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

        Schema::create('people', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('mail')->nullable();
            $table->string('site')->nullable();
            $table->dateTime('seen_at')->nullable();
        });
        foreach (['Ada', 'Bob', 'Cyd', 'Dee', 'Eve'] as $name) {
            DB::table('people')->insert(['name' => $name, 'mail' => strtolower($name).'@example.test', 'site' => 'javascript:alert(1)', 'seen_at' => '2026-07-01 09:00:00']);
        }
        FaultyTable::$given = [];
    }

    /** @param array<string, mixed> $given */
    private function table(array $given = []): Testable
    {
        FaultyTable::$given = $given + ['columns' => fn () => [Column::text('name', 'Name')->sortable()->searchable(), Column::text('mail', 'Mail')]];

        return Livewire::test(FaultyTable::class, ['perPage' => 2]);
    }

    private function bulk(): array
    {
        return ['bulkActions' => [Action::make('Export')->key('export')]];
    }

    public function test_the_button_that_empties_the_search_is_never_drawn(): void
    {
        // The toolbar tests a $search nobody gives it: an anonymous component sees only its props.
        $this->assertStringNotContainsString('aria-label="Clear search"', $this->table()->set('search', 'a')->html());
    }

    public function test_a_table_that_is_not_hoverable_lights_its_rows_up_all_the_same(): void
    {
        $rows = fn (Testable $table) => preg_match_all('/<tr class="[^"]*hover:[^"]*"/', $table->html());

        $this->assertSame(2, $rows($this->table()));
        $this->assertSame(2, $rows($this->table(['hoverable' => false])));
    }

    public function test_the_confirmation_of_an_action_is_never_asked(): void
    {
        // columns/actions.blade.php reads `confirm` from an action, and does nothing with it.
        $html = $this->table(['columns' => fn () => [Column::text('name', 'Name'), Column::actions('actions', 'Actions', [
            ['label' => 'Empty', 'icon' => 'trash', 'wireClick' => 'nothing', 'confirm' => 'Sure of it?'],
        ])]])->html();

        $this->assertStringContainsString('wire:click="nothing(1)"', $html);
        $this->assertStringNotContainsString('Sure of it?', $html);
        $this->assertStringNotContainsString('wire:confirm', $html);
    }

    public function test_a_row_action_that_is_off_still_runs_and_its_link_still_leads(): void
    {
        $html = $this->table(['columns' => fn () => [Column::text('name', 'Name'), Column::actions('actions', 'Actions', [
            ['label' => 'Edit', 'icon' => 'pencil', 'wireClick' => 'nothing', 'enabled' => false],
            ['label' => 'Open', 'icon' => 'eye', 'href' => '/open', 'enabled' => false],
        ])]])->html();

        preg_match('/<button[^>]*wire:click="nothing\(1\)"[^>]*>/s', $html, $button);
        $this->assertNotEmpty($button);
        $this->assertDoesNotMatchRegularExpression('/\sdisabled(?=[\s=>])(?!:)/', preg_replace('/class="[^"]*"/', '', $button[0]));
        $this->assertStringContainsString('<a href="/open"', $html);
    }

    public function test_a_row_action_is_named_by_its_icon_and_a_link_has_no_name(): void
    {
        $html = $this->table(['columns' => fn () => [Column::text('name', 'Name'), Column::actions('actions', 'Actions', [
            ['label' => 'Rename', 'icon' => 'pencil', 'wireClick' => 'nothing'],
            ['label' => 'Open the page', 'icon' => 'eye', 'href' => '/open'],
        ])]])->html();

        $this->assertStringContainsString('aria-label="Pencil"', $html);
        $this->assertStringNotContainsString('Rename', $html);
        $this->assertStringNotContainsString('Open the page', $html);
    }

    public function test_the_boxes_the_menu_and_the_headers_have_no_name_nor_the_keyboard(): void
    {
        $html = $this->table($this->bulk() + ['columns' => fn () => [Column::text('name', 'Name')->sortable()->copyable()->editable()]])->html();

        preg_match_all('/<div[^>]*role="checkbox"[^>]*>/s', $html, $boxes);
        // The page's box and two rows'. None says what it ticks.
        $this->assertCount(3, $boxes[0]);
        foreach ($boxes[0] as $box) {
            $this->assertDoesNotMatchRegularExpression('/aria-label/', $box);
        }
        // The menu's button: no name, and no type, so that it sends the form around the table.
        $this->assertMatchesRegularExpression('/<button\s+class="nk-table-iconbtn disabled:opacity-30 disabled:pointer-events-none"\s+disabled\s*>/', $html);
        $this->assertStringNotContainsString('scope="col"', $html);
        preg_match('/<th[^>]*wire:click="sort[^>]*>/s', $html, $header);
        $this->assertStringNotContainsString('tabindex', $header[0]);
        preg_match('/<div x-show="!editing"[^>]*>/s', $html, $cell);
        $this->assertStringNotContainsString('tabindex', $cell[0]);
    }

    public function test_the_page_box_stays_ticked_on_the_next_page_which_is_not(): void
    {
        $table = $this->table($this->bulk())->set('selectPage', true)->call('gotoPage', 2);

        $this->assertTrue($table->get('selectPage'));
        $this->assertSame(['1', '2'], array_map(strval(...), $table->get('selected')));
        $this->assertStringContainsString('Select all 5 rows', $table->html(), 'offered from a page with no row ticked');
    }

    public function test_every_row_stays_said_of_a_search_that_shows_others(): void
    {
        $html = $this->table($this->bulk())->set('selectPage', true)->call('selectAllRows')->set('search', 'Ada')->html();

        $this->assertStringContainsString('All 1 rows are selected', $html);
        $this->assertMatchesRegularExpression('/5\s+rows selected/', $html);
    }

    public function test_a_link_runs_the_script_of_a_row_and_a_mail_or_a_phone_leads_nowhere(): void
    {
        $html = $this->table(['columns' => fn () => [Column::link('site', 'Site', fn ($row) => $row->site), Column::email('mail', 'Mail'), Column::phone('name', 'Phone')]])->html();

        $this->assertStringContainsString('href="javascript:alert(1)"', $html);
        $this->assertStringContainsString('href="ada@example.test"', $html);
        $this->assertStringNotContainsString('mailto:', $html);
        $this->assertStringContainsString('href="Ada"', $html);
        $this->assertStringNotContainsString('tel:', $html);
    }

    public function test_the_box_of_a_missing_image_has_two_classes_and_a_page_keeps_the_first(): void
    {
        DB::table('people')->update(['site' => null]);
        $html = $this->table(['columns' => fn () => [Column::image('site', 'Image')]])->html();

        $this->assertMatchesRegularExpression('/<div\s+class="[^"]*"\s+class="[^"]*bg-neutral-100[^"]*"|<div\s+class="[^"]*bg-neutral-100[^"]*"[^>]*\sclass="[^"]*rounded-md/s', $html);
    }

    public function test_the_field_of_a_date_is_given_its_time_which_it_cannot_show(): void
    {
        $html = $this->table(['columns' => fn () => [Column::date('seen_at', 'Seen', 'date')->editable()]])->html();

        $this->assertStringContainsString("draft: '2026-07-01 09:00:00'", html_entity_decode($html, ENT_QUOTES));
        $this->assertStringContainsString('type="date"', $html);
    }

    public function test_the_rows_have_no_key_so_a_sort_leaves_an_open_field_on_another_row(): void
    {
        preg_match_all('/<tr[^>]*>/', $this->table()->html(), $rows);

        $this->assertStringNotContainsString('wire:key', implode($rows[0]));
    }

    public function test_the_menu_of_columns_goes_with_the_last_but_one_and_nothing_brings_them_back(): void
    {
        $table = $this->table();
        $this->assertStringContainsString('aria-label="Columns"', $table->html());
        $this->assertStringNotContainsString('aria-label="Columns"', $table->set('visibleColumns.mail', false)->html());
    }

    public function test_a_column_the_server_hides_is_drawn(): void
    {
        $columns = fn () => [Column::text('name', 'Name'), Column::text('mail', 'Mail')->hidden()];

        $this->assertStringContainsString('ada@example.test', $this->table(['columns' => $columns])->html());
    }
}
