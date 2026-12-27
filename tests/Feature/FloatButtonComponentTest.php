<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\Config;
use Livewire\Component;
use Livewire\Livewire;
use Livewire\LivewireManager;
use Neura\Kit\NeuraKitConfig;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\RequiresMethod;

/** `<neura::float-button>`, its menu, its group and the way back to the top. */
class FloatButtonComponentTest extends TestCase
{
    public function test_it_is_a_button_of_the_kit_in_a_corner(): void
    {
        $html = Blade::render('<x-neura::float-button icon="pencil" label="Write" wire:click="write" class="lg:hidden" id="write" />');

        $this->assertMatchesRegularExpression('/<div\s[^>]*class="nk-fab lg:hidden"[^>]*data-position="bottom-right"/', $html);
        $this->assertStringContainsString('--nk-fab-x: 24px; --nk-fab-y: 24px;', $html);
        $this->assertStringNotContainsString('data-contained', $html);
        // What it does is the button's, not the corner's.
        $this->assertMatchesRegularExpression('/<button [^>]*w-12 h-12[^>]*aria-label="Write" wire:click="write" id="write"/', $html);
        $this->assertStringContainsString('rounded-full', $html);
        $this->assertStringContainsString('nk-fab-face shadow-lg', $html);
    }

    public function test_its_label_is_its_tooltip_on_the_side_with_room(): void
    {
        $right = Blade::render('<x-neura::float-button icon="pencil" label="Write" kbd="⌘ N" />');
        $left = Blade::render('<x-neura::float-button icon="pencil" label="Write" position="top-left" />');

        $this->assertStringContainsString('x-anchor.left.offset.10', $right);
        $this->assertStringContainsString('<kbd>⌘</kbd>', $right);
        $this->assertStringContainsString('x-anchor.right.offset.10', $left);

        $quiet = Blade::render('<x-neura::float-button icon="pencil" label="Write" :tooltip="false" />');
        $this->assertStringNotContainsString('role="tooltip"', $quiet);
        $this->assertStringContainsString('aria-label="Write"', $quiet);
    }

    public function test_with_text_it_grows_and_its_text_is_its_name(): void
    {
        $html = Blade::render('<x-neura::float-button icon="pencil">Compose</x-neura::float-button>');

        $this->assertStringContainsString('ps-4 pe-5 h-12', $html);
        $this->assertStringNotContainsString('aria-label', $html);
        $this->assertStringNotContainsString('role="tooltip"', $html);
    }

    #[DataProvider('counts')]
    public function test_a_count_is_drawn_and_said(string $badge, ?string $drawn, string $name): void
    {
        $html = Blade::render('<x-neura::float-button icon="inbox" label="Inbox" '.$badge.' />');

        $this->assertStringContainsString('aria-label="'.$name.'"', $html);
        $drawn === null
            ? $this->assertStringNotContainsString('nk-fab-count', $html)
            : $this->assertMatchesRegularExpression('/class="nk-fab-count [^"]*"[^>]*aria-hidden="true">'.preg_quote($drawn, '/').'</', $html);
    }

    /** @return array<string, array{string, ?string, string}> */
    public static function counts(): array
    {
        return [
            'a number' => ['badge="3"', '3', 'Inbox, 3'],
            'many' => [':badge="240"', '99+', 'Inbox, 99+'],
            'a word' => ['badge="New"', 'New', 'Inbox, New'],
            'a dot' => ['badge', '', 'Inbox'],
            'none left' => [':badge="0"', null, 'Inbox'],
            'none' => [':badge="null"', null, 'Inbox'],
        ];
    }

    public function test_a_link_and_a_disabled_button(): void
    {
        $this->assertMatchesRegularExpression('#<a href="/help" #', Blade::render('<x-neura::float-button icon="pencil" label="Help" href="/help" />'));
        $this->assertStringContainsString('disabled="disabled"', Blade::render('<x-neura::float-button icon="pencil" label="Help" disabled />'));
    }

    public function test_a_variant_that_names_its_color_keeps_it(): void
    {
        Config::set('neura-kit.float-button', NeuraKitConfig::floatButton(['default' => ['color' => 'success']]));

        $this->assertStringContainsString('bg-danger-600', Blade::render('<x-neura::float-button icon="trash" variant="danger" />'));
        $this->assertStringContainsString('bg-success-900', Blade::render('<x-neura::float-button icon="trash" />'));
        $this->assertStringContainsString('data-look="soft"', Blade::render('<x-neura::float-button icon="trash" variant="danger-soft" />'));
    }

    public function test_its_place_and_look_come_from_the_config(): void
    {
        Config::set('neura-kit.float-button', NeuraKitConfig::floatButton(['default' => ['position' => 'top-left', 'offset' => 12, 'rounded' => 'xl', 'size' => 'sm', 'shadow' => 'sm']]));
        $html = Blade::render('<x-neura::float-button icon="pencil" />');

        $this->assertStringContainsString('data-position="top-left"', $html);
        $this->assertStringContainsString('--nk-fab-x: 12px; --nk-fab-y: 12px;', $html);
        $this->assertStringContainsString('--nk-fab-radius: var(--radius-xl);', $html);
        $this->assertStringContainsString('nk-fab-face shadow-sm', $html);
        $this->assertStringContainsString('w-8 h-8', $html);
    }

    public function test_a_place_it_does_not_have_and_a_length_that_is_not_one(): void
    {
        $html = Blade::render('<x-neura::float-button icon="pencil" position="middle" offset-x="1rem" offset-y="0; color: red" contained />');

        $this->assertStringContainsString('data-position="bottom-right"', $html);
        $this->assertStringContainsString('--nk-fab-x: 1rem; --nk-fab-y: 24px;', $html);
        $this->assertStringContainsString('data-contained', $html);
    }

    public function test_a_group_gives_its_corner_to_its_buttons(): void
    {
        $html = Blade::render('<x-neura::float-button.group position="bottom-left" label="Tools"><x-neura::float-button icon="pencil" label="Write" /><x-neura::float-button.menu label="Add" /></x-neura::float-button.group>');

        $this->assertSame(3, substr_count($html, 'data-position="bottom-left"'));
        $this->assertStringContainsString('role="group" aria-label="Tools"', $html);
        $this->assertStringContainsString('x-anchor.right.offset.10', $html);
    }

    public function test_a_group_does_not_take_the_place_of_what_is_around(): void
    {
        // A dropdown has a `position` too, which is not a corner.
        $html = Blade::render('<x-neura::card position="top-left"><x-neura::float-button icon="pencil" /></x-neura::card>');

        $this->assertStringContainsString('data-position="bottom-right"', $html);
    }

    public function test_a_menu_opens_on_its_actions(): void
    {
        $html = Blade::render('<x-neura::float-button.menu label="Create" :items="$items"><x-neura::float-button.item label="Import" icon="arrow-up-tray" x-on:click="go()" /></x-neura::float-button.menu>', ['items' => [
            ['label' => 'Document', 'icon' => 'document-text', 'method' => 'newDocument'],
            ['label' => 'Folder', 'icon' => 'folder', 'href' => '/folders/new', 'badge' => 2],
            ['label' => 'Delete', 'icon' => 'trash', 'color' => 'danger', 'href' => '/drop', 'disabled' => true],
        ]]);

        $this->assertStringContainsString('data-direction="up"', $html);
        $this->assertMatchesRegularExpression('/<button [^>]*aria-label="Create"[^>]*aria-expanded="false" aria-haspopup="menu" data-square/', $html);
        $this->assertStringContainsString('role="menu"', $html);
        $this->assertSame(4, substr_count($html, 'role="menuitem"'));
        $this->assertStringContainsString('wire:click="newDocument"', $html);
        $this->assertStringContainsString('<a href="/folders/new" class="nk-fab-action"', $html);
        $this->assertStringContainsString('x-on:click="go()"', $html);
        $this->assertStringContainsString('--nk-fab-tone: var(--color-danger-600)', $html);
        // A disabled link is not one.
        $this->assertStringNotContainsString('href="/drop"', $html);
    }

    #[DataProvider('directions')]
    public function test_a_menu_opens_away_from_its_edge_or_where_told(string $props, string $direction, bool $named): void
    {
        $html = Blade::render('<x-neura::float-button.menu label="Add" '.$props.' :items="[[\'label\' => \'Note\', \'icon\' => \'pencil\']]"><x-neura::float-button.item label="Other" icon="folder" /></x-neura::float-button.menu>');

        $this->assertStringContainsString('data-direction="'.$direction.'"', $html);
        // Side by side there is no room for the names: they are tooltips.
        $this->assertSame($named ? 2 : 0, substr_count($html, 'class="nk-fab-name"'));
        $this->assertSame($named ? 0 : 2, substr_count($html, 'role="tooltip"'));
    }

    /** @return array<string, array{string, string, bool}> */
    public static function directions(): array
    {
        return [
            'at the bottom' => ['', 'up', true],
            'at the top' => ['position="top-right"', 'down', true],
            'to the left' => ['direction="left"', 'left', false],
            'to the right' => ['direction="right" position="top-left"', 'right', false],
            'unknown' => ['direction="around"', 'up', true],
        ];
    }

    public function test_back_to_top_is_hidden_until_the_page_has_scrolled(): void
    {
        $html = Blade::render('<x-neura::float-button.back-to-top :after="600" target="#list" progress class="print:hidden" />');

        $this->assertMatchesRegularExpression('/<div\s[^>]*display: none;[^>]*x-show="shown"/', $html);
        $this->assertStringContainsString('\u0022after\u0022:600,\u0022target\u0022:\u0022#list\u0022', $html);
        $this->assertMatchesRegularExpression('/<button [^>]*aria-label="Back to top" x-on:click="top\(\$event\)"/', $html);
        $this->assertStringContainsString('class="nk-fab print:hidden"', $html);
        $this->assertStringContainsString('class="nk-fab-ring"', $html);
        $this->assertStringNotContainsString('nk-fab-ring', Blade::render('<x-neura::float-button.back-to-top />'));
    }

    /** Livewire marks the conditions of a view, and a mark in a button is text to it: it was wider than high. */
    #[RequiresMethod(LivewireManager::class, 'component')]
    public function test_in_a_livewire_component_a_button_without_text_stays_round(): void
    {
        $html = Livewire::test(new class extends Component
        {
            public function render(): string
            {
                return '<div><x-neura::float-button icon="pencil" label="Write" /><x-neura::float-button.menu label="Add" /></div>';
            }
        })->html();

        $this->assertStringContainsString('w-12 h-12', $html);
        $this->assertSame(1, substr_count($html, 'data-square'));
    }
}
