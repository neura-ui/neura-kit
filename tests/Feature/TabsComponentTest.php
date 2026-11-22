<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\Config;
use Neura\Kit\NeuraKitConfig;
use Neura\Kit\Tests\TestCase;

/**
 * Tabs draw the active tab's underline or pill as one indicator that glides between
 * the triggers (the `indicators` pack), and render `defaultTab` before Alpine starts.
 */
class TabsComponentTest extends TestCase
{
    private function tabs(string $props = ''): string
    {
        return Blade::render(<<<BLADE
            <x-neura::tabs default-tab="one" {$props}>
                <x-neura::tabs.list>
                    <x-neura::tabs.trigger value="one">One</x-neura::tabs.trigger>
                    <x-neura::tabs.trigger value="two">Two</x-neura::tabs.trigger>
                </x-neura::tabs.list>
                <x-neura::tabs.content value="one">First</x-neura::tabs.content>
                <x-neura::tabs.content value="two">Second</x-neura::tabs.content>
            </x-neura::tabs>
        BLADE);
    }

    public function test_the_line_list_draws_one_indicator_under_the_active_trigger()
    {
        $html = $this->tabs();

        $this->assertSame(1, substr_count($html, 'data-slot="tab-indicator"'));
        $this->assertMatchesRegularExpression('/role="tablist"[^>]*x-data="\{\s*box: null/', $html);
        $this->assertMatchesRegularExpression('/<span[^>]*data-slot="tab-indicator"[^>]*class="[^"]*-bottom-px h-0\.5 w-\(--nk-tab-w\) translate-x-\(--nk-tab-x\)/', $html);
        $this->assertStringNotContainsString('data-[state=active]:border-neutral-900', $html);
    }

    public function test_pills_set_on_the_tabs_reach_the_list_and_its_indicator()
    {
        $html = $this->tabs('variant="pills"');

        $this->assertMatchesRegularExpression('/class="[^"]*bg-surface-inset[^"]*"\s*role="tablist"/', $html);
        $this->assertMatchesRegularExpression('/<span[^>]*data-slot="tab-indicator"[^>]*class="[^"]*h-\(--nk-tab-h\)[^"]*bg-white/', $html);
        $this->assertStringNotContainsString('data-[state=active]:bg-white', $html);
    }

    public function test_the_default_tab_is_in_the_html_before_alpine_starts()
    {
        $html = $this->tabs();

        $this->assertMatchesRegularExpression('/data-state="active"\s*aria-selected="true"[^>]*data-tab-trigger="one"/', $html);
        $this->assertMatchesRegularExpression('/data-state="inactive"\s*aria-selected="false"[^>]*data-tab-trigger="two"/', $html);
        $this->assertMatchesRegularExpression('/role="tabpanel"[^>]*class="mt-6"\s*data-slot="tab-content"\s*>\s*First/', $html);
        $this->assertMatchesRegularExpression('/role="tabpanel"[^>]*style="display: none;"[^>]*>\s*Second/', $html);
    }

    public function test_panels_only_animate_in()
    {
        $html = $this->tabs();

        $this->assertStringContainsString('x-transition:enter-start="opacity-0 translate-x-[calc(var(--nk-tab-dir,1)*0.5rem)]"', $html);
        $this->assertStringNotContainsString('x-transition:leave', $html);
    }

    public function test_the_indicators_pack_can_be_turned_off()
    {
        Config::set('neura-kit.tabs', NeuraKitConfig::tabs(['packs' => ['indicators' => null]]));
        $html = $this->tabs();

        $this->assertStringNotContainsString('tab-indicator', $html);
        $this->assertDoesNotMatchRegularExpression('/role="tablist"[^>]*x-data=/', $html);
    }
}
