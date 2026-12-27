<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Livewire\Livewire;
use Livewire\LivewireManager;
use Neura\Kit\Console\InstallDependenciesCommand;
use Neura\Kit\Tests\Support\LivewireBindingsHost;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\RequiresMethod;

/**
 * Livewire is not a dependency from 4.0: the tabs, the checkbox group and the editor bind
 * to a Livewire property inside a Livewire component, and work on their own anywhere else.
 * These run with and without Livewire installed (the CI leg without it).
 */
class WithoutLivewireTest extends TestCase
{
    public function test_the_tabs_start_on_their_first_tab_outside_livewire(): void
    {
        $html = Blade::render('<x-neura::tabs><x-neura::tabs.trigger value="a">A</x-neura::tabs.trigger></x-neura::tabs>');

        $this->assertStringContainsString('activeTab:  null', $html);
        $this->assertNoLivewire($html);
    }

    public function test_the_checkbox_group_keeps_its_own_values_outside_livewire(): void
    {
        $html = Blade::render('<x-neura::checkbox.group wire:model="picked"><x-neura::checkbox value="a" label="A" /></x-neura::checkbox.group>');

        $this->assertStringContainsString('state:  []', $html);
        $this->assertNoLivewire($html);
    }

    public function test_the_editor_ignores_wire_model_outside_livewire(): void
    {
        $html = Blade::render('<x-neura::editor wire:model="body" />');

        $this->assertStringContainsString('data-nk-editor', $html);
        $this->assertNoLivewire($html);
    }

    public function test_neura_kit_renders_the_toasts_and_the_dialog_manager_with_or_without_livewire(): void
    {
        $html = Blade::render('@neuraKit');

        $this->assertStringContainsString('neuraToast(', $html);
        $this->assertStringContainsString('x-on:dialog.window="showDialog($event.detail)"', $html);
        $this->assertStringNotContainsString('@livewire', $html);
        // The modal, sideover, floating window and spotlight managers are Livewire components: only with Livewire.
        $this->assertSame(class_exists(\Livewire\Livewire::class), str_contains($html, 'x-data="modalManager()"'));
        $this->assertSame(class_exists(\Livewire\Livewire::class), str_contains($html, 'data-floating-window-manager'));
    }

    public function test_install_deps_brings_alpine_and_its_plugins_only_without_livewire(): void
    {
        $expected = class_exists(Livewire::class)
            ? []
            : array_fill_keys(InstallDependenciesCommand::ALPINE, '^3.14.0');

        $this->assertSame($expected, InstallDependenciesCommand::dependencies());
        $this->assertSame('alpinejs', InstallDependenciesCommand::ALPINE[0]);
    }

    #[RequiresMethod(LivewireManager::class, 'component')]
    public function test_inside_a_livewire_component_they_bind_as_before(): void
    {
        $html = Livewire::test(LivewireBindingsHost::class)->html();

        $this->assertMatchesRegularExpression("/activeTab:\\s+window\\.Livewire\\.find\\('[^']+'\\)\\.entangle\\('activeTab'\\)\\.live/", $html);
        $this->assertMatchesRegularExpression("/state:\\s+window\\.Livewire\\.find\\('[^']+'\\)\\.entangle\\('picked'\\)\\.live/", $html);
        $this->assertMatchesRegularExpression("/nativeEditor\\(\\{ state: window\\.Livewire\\.find\\('[^']+'\\)\\.entangle\\('body'\\)/", $html);
    }

    private function assertNoLivewire(string $html): void
    {
        $this->assertStringNotContainsString('@entangle', $html);
        $this->assertStringNotContainsString('Livewire.find', $html);
    }
}
