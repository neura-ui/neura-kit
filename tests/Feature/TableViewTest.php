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
use Neura\Kit\Support\Table\LinkUrl;
use Neura\Kit\Tests\Support\FaultyTable;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\RequiresMethod;

/**
 * What the Livewire table draws from its columns, its actions and its state, past the states of
 * TableMarkupFixturesTest. What Alpine does with it: tests/js/parity/table-states.test.ts.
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

    public function test_the_search_can_be_emptied(): void
    {
        $table = $this->table();
        $this->assertStringNotContainsString('aria-label="Clear search"', $table->html());
        $this->assertStringContainsString('aria-label="Clear search"', $table->set('search', 'a')->html());
        $this->assertStringNotContainsString('aria-label="Clear search"', $table->set('search', '')->html());
    }

    public function test_a_table_that_is_not_hoverable_does_not_light_its_rows_up(): void
    {
        $rows = fn (Testable $table) => preg_match_all('/<tr[^>]* class="[^"]*hover:[^"]*"/', $table->html());

        $this->assertSame(2, $rows($this->table()));
        $this->assertSame(0, $rows($this->table(['hoverable' => false])));
    }

    /** @param array<string, mixed> $action */
    private function action(array $action): string
    {
        return $this->table(['columns' => fn () => [Column::text('name', 'Name'), Column::actions('actions', 'Actions', [$action])]])->html();
    }

    public function test_the_confirmation_of_an_action_is_asked(): void
    {
        $empty = ['label' => 'Empty', 'icon' => 'trash', 'wireClick' => 'nothing'];

        $this->assertStringNotContainsString('wire:confirm', $this->action($empty));
        $this->assertMatchesRegularExpression('/<button[^>]*wire:confirm="Sure of it\?"[^>]*>/s', $this->action($empty + ['confirm' => 'Sure of it?']));
        $this->assertStringContainsString("wire:confirm=\"Sure of it?\n\nNothing brings it back.\"", $this->action($empty + ['confirm' => ['title' => 'Sure of it?', 'message' => 'Nothing brings it back.']]));
        $this->assertStringContainsString('wire:confirm="Empty Ada?"', $this->action($empty + ['confirm' => fn ($row) => "Empty {$row->name}?"]));
    }

    public function test_the_confirmation_of_an_action_that_dispatches_is_asked(): void
    {
        $html = html_entity_decode($this->action(['label' => 'Empty', 'icon' => 'trash', 'dispatch' => 'emptied', 'confirm' => 'Sure of it?']), ENT_QUOTES);

        $this->assertStringContainsString("window.confirm('Sure of it?') && \$dispatch('emptied', [1])", $html);
    }

    public function test_the_words_of_an_action_stay_words(): void
    {
        $html = $this->action(['label' => 'Say "hi" <b>', 'icon' => 'trash', 'wireClick' => 'nothing', 'confirm' => '" onclick="alert(1)']);

        $this->assertStringContainsString('aria-label="Say &quot;hi&quot; &lt;b&gt;"', $html);
        $this->assertStringContainsString('wire:confirm="&quot; onclick=&quot;alert(1)"', $html);
    }

    public function test_a_row_action_that_is_off_runs_nothing_and_its_link_leads_nowhere(): void
    {
        $drawn = function (bool $enabled): array {
            $html = $this->table(['columns' => fn () => [Column::text('name', 'Name'), Column::actions('actions', 'Actions', [
                ['label' => 'Edit', 'icon' => 'pencil', 'wireClick' => 'nothing', 'enabled' => $enabled],
                ['label' => 'Open', 'icon' => 'eye', 'href' => '/open', 'enabled' => $enabled],
            ])]])->html();
            preg_match('/<button[^>]*wire:click="nothing\(1\)"[^>]*>/s', $html, $button);
            preg_match('/<a [^>]*aria-label="Open"[^>]*>/s', $html, $link);

            return [preg_replace('/class="[^"]*"/', '', $button[0]), $link[0]];
        };

        [$button, $link] = $drawn(true);
        $this->assertDoesNotMatchRegularExpression('/\sdisabled(?=[\s=>])/', $button);
        $this->assertStringContainsString('aria-disabled="false"', $button);
        $this->assertStringContainsString('href="/open"', $link);
        $this->assertStringNotContainsString('aria-disabled', $link);

        [$button, $link] = $drawn(false);
        $this->assertMatchesRegularExpression('/\sdisabled(?=[\s=>])/', $button);
        $this->assertStringContainsString('aria-disabled="true"', $button);
        $this->assertStringNotContainsString('href', $link);
        $this->assertStringContainsString('aria-disabled="true"', $link);
    }

    public function test_a_row_action_is_named_by_its_label(): void
    {
        $html = $this->table(['columns' => fn () => [Column::text('name', 'Name'), Column::actions('actions', 'Actions', [
            ['label' => 'Rename', 'icon' => 'pencil', 'wireClick' => 'nothing'],
            ['label' => 'Open the page', 'icon' => 'eye', 'href' => '/open'],
            ['icon' => 'trash', 'wireClick' => 'nothing'],
        ])]])->html();

        $this->assertMatchesRegularExpression('/<button[^>]*aria-label="Rename"/s', $html);
        $this->assertMatchesRegularExpression('/<a [^>]*aria-label="Open the page"/s', $html);
        $this->assertStringNotContainsString('aria-label="Pencil"', $html);
        $this->assertStringContainsString('aria-label="Trash"', $html, 'an action with no label keeps the name of its icon');
    }

    public function test_the_actions_of_the_rows_ticked_come_with_them_and_past_three_in_a_menu(): void
    {
        $actions = fn (int $count) => ['bulkActions' => array_map(fn (int $n) => Action::make("Action {$n}")->key("a{$n}")->variant($n === 1 ? 'danger' : 'soft'), range(1, $count))];

        $this->assertStringNotContainsString('nk-table-bar', $this->table($actions(3))->html());
        $three = $this->table($actions(3))->set('selected', ['1'])->html();
        $this->assertSame(3, substr_count($three, 'class="nk-table-bar-action"'));
        $this->assertStringContainsString('data-tone="danger" wire:click="runBulkAction(\'a1\')"', $three);
        $five = $this->table($actions(5))->set('selected', ['1'])->html();
        $this->assertSame(2, substr_count($five, 'class="nk-table-bar-action"'));
        $this->assertSame(5, substr_count($five, 'runBulkAction('));
    }

    public function test_each_filter_in_use_is_named_and_can_be_taken_away(): void
    {
        $table = $this->table(['columns' => fn () => [Column::text('name', 'Name')->filterable('select', ['Ada' => 'Ada L.']), Column::text('mail', 'Mail')->filterable()]]);

        $this->assertStringNotContainsString('nk-table-filterchip', $table->html());
        $html = $table->set('filters.name', 'Ada')->html();
        $this->assertSame(1, substr_count($html, 'class="nk-table-filterchip"'));
        $this->assertStringContainsString('<span class="truncate">Ada L.</span>', $html);
        $this->assertStringContainsString('aria-label="Remove the filter Name"', $html);
    }

    public function test_the_foot_counts_the_rows_even_on_one_page(): void
    {
        $this->assertMatchesRegularExpression('/<strong>1–2<\/strong>\s*of\s*<strong>5<\/strong>/', $this->table()->html());
        $this->assertMatchesRegularExpression('/<strong>5<\/strong> results/', $this->table()->set('perPage', 20)->html());
    }

    public function test_the_menu_and_the_headers_have_a_name_and_the_keyboard(): void
    {
        $html = $this->table($this->bulk() + ['columns' => fn () => [Column::text('name', 'Name')->sortable()->copyable()->editable()]])->set('selected', ['1'])->html();

        // The buttons for the rows ticked have a type: they send no form around the table.
        $this->assertStringContainsString('role="toolbar" aria-label="Bulk actions"', $html);
        $this->assertMatchesRegularExpression('/<button type="button" class="nk-table-bar-action" data-tone="default" wire:click="runBulkAction\(\'export\'\)"/', $html);
        $this->assertSame(2, substr_count($html, 'scope="col"'));
        preg_match('/<th[^>]*wire:click="sort[^>]*>/s', $html, $header);
        $this->assertStringContainsString('tabindex="0"', $header[0]);
        $this->assertStringContainsString("wire:keydown.enter.self.prevent=\"sort('name')\"", $header[0]);
        preg_match('/<div x-show="!editing"[^>]*>/s', $html, $cell);
        $this->assertStringContainsString('tabindex="0"', $cell[0]);
        $this->assertMatchesRegularExpression('/<input[^>]*aria-label="Name"[^>]*class="nk-table-editor"/s', $html);
    }

    public function test_each_box_says_what_it_selects(): void
    {
        $html = $this->table($this->bulk() + ['columns' => fn () => [Column::text('name', 'Name')]])->html();
        preg_match_all('/<div[^>]*role="checkbox"[^>]*>/s', $html, $boxes);

        // The page's box and two rows'.
        $this->assertCount(3, $boxes[0]);
        $names = array_map(fn (string $box): ?string => preg_match('/aria-label="([^"]*)"/', $box, $found) ? $found[1] : null, $boxes[0]);
        $this->assertSame('Select all', $names[0]);
        $this->assertStringStartsWith('Select ', (string) $names[1]);
        $this->assertCount(3, array_unique($names), 'a name of its own for each');
    }

    public function test_the_page_box_is_ticked_when_the_rows_of_the_page_are(): void
    {
        $table = $this->table($this->bulk())->set('selectPage', true);
        $this->assertTrue($table->get('selectPage'));
        $this->assertStringContainsString('Select all 5 rows', $table->html());

        $table->call('gotoPage', 2);
        $this->assertFalse($table->get('selectPage'));
        $this->assertSame(['1', '2'], $table->get('selected'), 'those ticked stay so');
        $this->assertStringNotContainsString('Select all 5 rows', $table->html());

        $this->assertTrue($table->call('gotoPage', 1)->get('selectPage'));
        $this->assertTrue($table->call('selectAllRows')->call('gotoPage', 3)->get('selectPage'));
        $this->assertFalse($table->set('search', 'nobody')->get('selectPage'), 'a page with no row');
    }

    public function test_every_row_is_no_longer_said_once_a_search_or_a_filter_shows_others(): void
    {
        foreach (['search' => 'Ada', 'filters.name' => 'Ada'] as $field => $value) {
            $table = $this->table($this->bulk() + ['columns' => fn () => [Column::text('name', 'Name')->searchable()->filterable()]])->set('selectPage', true)->call('selectAllRows');
            $this->assertStringContainsString('All 5 rows are selected', $table->html());

            $html = $table->set($field, $value)->html();
            $this->assertStringNotContainsString('rows are selected', $html, $field);
            // Those ticked stay so.
            $this->assertMatchesRegularExpression('/5\s+rows selected/', $html, $field);
        }
    }

    public function test_every_row_is_no_longer_said_once_the_table_starts_again(): void
    {
        $table = $this->table($this->bulk())->set('selectPage', true)->call('selectAllRows')->call('refreshTable')->set('selectPage', true);

        $this->assertFalse($table->get('selectAll'));
        $this->assertStringContainsString('Select all 5 rows', $table->html());
    }

    public function test_a_link_runs_no_script_and_a_mail_or_a_phone_leads_to_it(): void
    {
        DB::table('people')->where('id', 1)->update(['name' => '+33 (0)1 02 03']);
        $html = $this->table(['columns' => fn () => [
            Column::link('site', 'Site', fn ($row) => $row->site), Column::email('mail', 'Mail'), Column::phone('name', 'Phone'),
            Column::actions('actions', 'Actions', [['label' => 'Visit', 'icon' => 'eye', 'href' => fn ($row) => $row->site]]),
        ]])->html();

        $this->assertStringNotContainsString('href="javascript:', $html);
        $this->assertStringContainsString('javascript:alert(1)', $html, 'its text still shows');
        $this->assertStringContainsString('href="mailto:ada@example.test"', $html);
        $this->assertStringContainsString('href="tel:+3301020', $html);
    }

    public function test_an_address_that_runs_a_script_is_known_however_it_is_written(): void
    {
        foreach (['javascript:alert(1)', ' JavaScript:alert(1)', "java\tscript:alert(1)", "\x01javascript:alert(1)", "java\nscript\r:alert(1)", 'vbscript:x', 'data:text/html,<script>'] as $url) {
            $this->assertNull(LinkUrl::safe($url), $url);
            $this->assertNull(LinkUrl::forCell($url, 'email'), $url);
        }
        foreach (['#', '', '/people?next=javascript:', 'https://example.test/?a=1&b=2', 'mailto:a@b.test', 'sms:123', 'people'] as $url) {
            $this->assertSame($url, LinkUrl::safe($url));
        }
        $this->assertSame('/mail/1', LinkUrl::forCell('/mail/1', 'email'));
        $this->assertSame('mailto:a@b.test', LinkUrl::forCell('mailto:a@b.test', 'email'));
        $this->assertSame('#', LinkUrl::forCell('#', 'phone'));
    }

    public function test_the_box_of_a_missing_image_has_its_corners(): void
    {
        DB::table('people')->update(['site' => null]);
        $html = $this->table(['columns' => fn () => [Column::image('site', 'Image')]])->html();

        preg_match('/<div[^>]*bg-neutral-100[^>]*>/s', $html, $box);
        $this->assertSame(1, substr_count($box[0], 'class='));
        $this->assertStringContainsString('rounded-md', $box[0]);
    }

    public function test_the_field_of_a_date_is_given_the_day(): void
    {
        $html = html_entity_decode($this->table(['columns' => fn () => [Column::date('seen_at', 'Seen', 'date')->editable()]])->html(), ENT_QUOTES);

        $this->assertStringContainsString("draft: '2026-07-01',", $html);
        $this->assertStringContainsString('type="date"', $html);
        // A text keeps all of it.
        $this->assertStringContainsString("draft: '2026-07-01 09:00:00',", html_entity_decode($this->table(['columns' => fn () => [Column::text('seen_at', 'Seen')->editable()]])->html(), ENT_QUOTES));
    }

    public function test_each_row_has_its_key(): void
    {
        preg_match_all('/<tr wire:key="(\d+)"/', $this->table()->html(), $rows);

        $this->assertSame(['1', '2'], $rows[1]);
    }

    public function test_the_menu_of_columns_stays_with_the_last_column_shown(): void
    {
        $table = $this->table();
        $this->assertStringContainsString('aria-label="Columns"', $table->html());
        $this->assertStringContainsString('aria-label="Columns"', $table->set('visibleColumns.mail', false)->html());
        $this->assertStringNotContainsString('aria-label="Columns"', $this->table(['columns' => fn () => [Column::text('name', 'Name')]])->html());
    }

    public function test_a_column_the_server_hides_is_drawn_once_it_is_asked_for(): void
    {
        foreach ([Column::text('mail', 'Mail')->hidden(), Column::text('mail', 'Mail')->visible(fn () => false)] as $mail) {
            $table = $this->table(['columns' => fn () => [Column::text('name', 'Name'), $mail]]);

            $this->assertStringNotContainsString('ada@example.test', $table->html());
            $this->assertStringContainsString('ada@example.test', $table->set('visibleColumns.mail', true)->html());
        }
    }
}
