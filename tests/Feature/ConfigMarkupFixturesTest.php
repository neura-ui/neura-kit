<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\Config;
use Neura\Kit\Tests\TestCase;

/**
 * What the views render when config/neura-kit.php changes their defaults, frozen in
 * tests/fixtures/config-markup.json. The React and Vue packages render the same component
 * under a provider given the same config (`style` and `components`, the shape of
 * NeuraKitStyleConfig) and are held to this markup (packages/react/test/config.test.mjs,
 * packages/vue/test/config.test.mjs): the design system stays the one Blade draws.
 *
 * Changing one of these views on purpose: run with NEURA_KIT_UPDATE_FIXTURES=1 to rewrite.
 */
class ConfigMarkupFixturesTest extends TestCase
{
    private const FIXTURE = __DIR__.'/../fixtures/config-markup.json';

    /** @return list<array{name: string, style?: array<string, string>, components?: array<string, array<string, mixed>>, blade: string}> */
    public static function cases(): array
    {
        return [
            ['name' => 'badge: component defaults', 'components' => ['badge' => ['color' => 'danger', 'size' => 'lg', 'variant' => 'soft', 'rounded' => 'none']], 'blade' => '<x-neura::badge>Hot</x-neura::badge>'],
            ['name' => 'badge: global colour and radius', 'style' => ['color' => 'success', 'rounded' => 'xl'], 'blade' => '<x-neura::badge>Ok</x-neura::badge>'],
            ['name' => 'link: component defaults', 'components' => ['link' => ['variant' => 'ghost', 'primary' => false]], 'blade' => '<x-neura::link href="/">Home</x-neura::link>'],
            ['name' => 'card: global style', 'style' => ['rounded' => 'xl', 'shadow' => 'md'], 'blade' => '<x-neura::card>Body</x-neura::card>'],
            ['name' => 'card: component defaults', 'components' => ['card' => ['rounded' => 'none', 'shadow' => 'none']], 'blade' => '<x-neura::card>Body</x-neura::card>'],
            ['name' => 'fieldset: global radius', 'style' => ['rounded' => '2xl'], 'blade' => '<x-neura::fieldset label="Account">Body</x-neura::fieldset>'],
            ['name' => 'fieldset: component default', 'components' => ['fieldset' => ['rounded' => 'none']], 'blade' => '<x-neura::fieldset label="Account">Body</x-neura::fieldset>'],
            ['name' => 'alert: component defaults', 'components' => ['alert' => ['type' => 'success', 'rounded' => 'none', 'shadow' => 'lg']], 'blade' => '<x-neura::alerts>Saved</x-neura::alerts>'],
            ['name' => 'alert: global style', 'style' => ['rounded' => 'xl', 'shadow' => 'md'], 'blade' => '<x-neura::alerts>Saved</x-neura::alerts>'],
            ['name' => 'avatar: component defaults', 'components' => ['avatar' => ['size' => 'lg', 'color' => 'teal', 'rounded' => 'full', 'shadow' => 'none']], 'blade' => '<x-neura::avatar name="Ada Lovelace" />'],
            ['name' => 'avatar: auto colour by default', 'components' => ['avatar' => ['color' => 'auto']], 'blade' => '<x-neura::avatar name="Grace Hopper" />'],
            ['name' => 'avatar: global style', 'style' => ['rounded' => 'none', 'shadow' => 'lg'], 'blade' => '<x-neura::avatar name="Ada Lovelace" />'],
            // The link takes the variant the callout was given (@aware), not the configured one.
            ['name' => 'callout: component defaults, link', 'components' => ['callout' => ['variant' => 'success', 'rounded' => 'none', 'shadow' => 'lg']], 'blade' => '<x-neura::callout><x-neura::callout.link href="/more">More</x-neura::callout.link></x-neura::callout>'],
            ['name' => 'callout: global style', 'style' => ['rounded' => 'xl', 'shadow' => 'md'], 'blade' => '<x-neura::callout>Body</x-neura::callout>'],
            ['name' => 'empty state: component defaults', 'components' => ['empty-state' => ['rounded' => 'none', 'shadow' => 'lg']], 'blade' => '<x-neura::empty-state variant="card" title="Nothing" />'],
            ['name' => 'empty state: global style', 'style' => ['rounded' => 'xl', 'shadow' => 'md'], 'blade' => '<x-neura::empty-state variant="card" title="Nothing" />'],
            ['name' => 'skeleton: component default', 'components' => ['skeleton' => ['rounded' => 'xl']], 'blade' => '<x-neura::skeleton variant="button" />'],
            ['name' => 'skeleton: global radius', 'style' => ['rounded' => 'none'], 'blade' => '<x-neura::skeleton variant="card" />'],
            ['name' => 'progress: component default', 'components' => ['progress' => ['rounded' => 'none']], 'blade' => '<x-neura::progress :value="50" />'],
            ['name' => 'icon stack: component defaults', 'components' => ['icon-stack' => ['size' => 'lg', 'color' => 'danger']], 'blade' => '<x-neura::icon-stack>A</x-neura::icon-stack>'],
            ['name' => 'navbar item: component default', 'components' => ['navbar' => ['variant' => 'odd']], 'blade' => '<x-neura::navbar.item href="/home" label="Home" :active="false" />'],
            ['name' => 'contribution graph: component defaults', 'components' => ['contribution-graph' => ['color' => 'primary', 'size' => 'lg', 'rounded' => 'full', 'thresholds' => [2, 4, 8, 16], 'showLegend' => false, 'showWeekdays' => false]], 'blade' => '<x-neura::contribution-graph :data="[\'2024-01-02\' => 3, \'2024-01-03\' => 9]" from="2024-01-01" to="2024-01-06" />'],
            ['name' => 'contribution graph: props over defaults', 'components' => ['contribution-graph' => ['color' => 'primary', 'showLegend' => false, 'showTotal' => false]], 'blade' => '<x-neura::contribution-graph color="emerald" :show-legend="true" from="2024-01-01" to="2024-01-06" />'],
            ['name' => 'contribution graph: global radius', 'style' => ['rounded' => 'none'], 'blade' => '<x-neura::contribution-graph from="2024-01-01" to="2024-01-06" />'],
            ['name' => 'tooltip: component defaults', 'components' => ['tooltip' => ['variant' => 'light', 'position' => 'bottom-end', 'arrow' => false, 'delay' => 0, 'rounded' => 'none']], 'blade' => '<x-neura::tooltip content="Run">Go</x-neura::tooltip>'],
            ['name' => 'tooltip: props over defaults', 'components' => ['tooltip' => ['variant' => 'light', 'position' => 'bottom', 'arrow' => false, 'rounded' => 'none']], 'blade' => '<x-neura::tooltip content="Run" variant="dark" position="left" :arrow="true" rounded="xl">Go</x-neura::tooltip>'],
            ['name' => 'tooltip: global radius', 'style' => ['rounded' => 'none'], 'blade' => '<x-neura::tooltip content="Run">Go</x-neura::tooltip>'],
            ['name' => 'hover card: component defaults', 'components' => ['hover-card' => ['position' => 'top', 'delay' => 0, 'closeDelay' => 0, 'size' => 'lg', 'rounded' => 'none', 'shadow' => 'sm']], 'blade' => '<x-neura::hover-card><x-slot:trigger>Ada</x-slot:trigger> Card</x-neura::hover-card>'],
            ['name' => 'hover card: props over defaults', 'components' => ['hover-card' => ['position' => 'top', 'size' => 'lg', 'rounded' => 'none', 'shadow' => 'sm']], 'blade' => '<x-neura::hover-card position="left-end" size="sm" rounded="xl" shadow="md" :delay="500"><x-slot:trigger>Ada</x-slot:trigger> Card</x-neura::hover-card>'],
            ['name' => 'hover card: global radius', 'style' => ['rounded' => 'none'], 'blade' => '<x-neura::hover-card><x-slot:trigger>Ada</x-slot:trigger> Card</x-neura::hover-card>'],
            ['name' => 'popup: component defaults', 'components' => ['popup' => ['rounded' => 'xl', 'shadow' => 'lg']], 'blade' => '<x-neura::popup>Menu</x-neura::popup>'],
            ['name' => 'popup: global radius', 'style' => ['rounded' => 'none'], 'blade' => '<x-neura::popup>Menu</x-neura::popup>'],
            ['name' => 'dropdown: component defaults', 'components' => ['dropdown' => ['rounded' => 'xl', 'shadow' => 'lg']], 'blade' => '<x-neura::dropdown><x-slot:button>Go</x-slot:button><x-slot:menu><x-neura::dropdown.submenu label="Move">Inbox</x-neura::dropdown.submenu></x-slot:menu></x-neura::dropdown>'],
            ['name' => 'dropdown: global radius', 'style' => ['rounded' => 'none'], 'blade' => '<x-neura::dropdown><x-slot:button>Go</x-slot:button><x-slot:menu><x-neura::dropdown.submenu label="Move">Inbox</x-neura::dropdown.submenu></x-slot:menu></x-neura::dropdown>'],
            ['name' => 'context menu: component defaults', 'components' => ['context-menu' => ['rounded' => 'xl', 'shadow' => 'lg']], 'blade' => '<x-neura::context-menu>Here<x-slot:content>Menu</x-slot:content></x-neura::context-menu>'],
            ['name' => 'context menu: global radius', 'style' => ['rounded' => 'none'], 'blade' => '<x-neura::context-menu>Here<x-slot:content>Menu</x-slot:content></x-neura::context-menu>'],
            ['name' => 'input: component defaults', 'components' => ['input' => ['size' => 'lg', 'rounded' => 'xl', 'shadow' => 'lg']], 'blade' => '<x-neura::input name="q" clearable><x-slot:prefix>@</x-slot:prefix></x-neura::input>'],
            ['name' => 'input: props over defaults', 'components' => ['input' => ['size' => 'lg', 'rounded' => 'xl', 'shadow' => 'lg']], 'blade' => '<x-neura::input name="q" size="sm" rounded="none" shadow="none"><x-slot:prefix>@</x-slot:prefix></x-neura::input>'],
            ['name' => 'input: global style', 'style' => ['rounded' => 'none', 'shadow' => 'lg'], 'blade' => '<x-neura::input name="q"><x-slot:prefix>@</x-slot:prefix></x-neura::input>'],
            ['name' => 'textarea: component defaults', 'components' => ['textarea' => ['rounded' => 'xl', 'shadow' => 'lg']], 'blade' => '<x-neura::textarea name="bio" />'],
            ['name' => 'textarea: global style', 'style' => ['rounded' => 'none', 'shadow' => 'none'], 'blade' => '<x-neura::textarea name="bio" />'],
            ['name' => 'checkbox: component defaults', 'components' => ['checkbox' => ['rounded' => 'full']], 'blade' => '<x-neura::checkbox label="Box" />'],
            ['name' => 'checkbox: global radius', 'style' => ['rounded' => 'none'], 'blade' => '<x-neura::checkbox label="Box" />'],
            ['name' => 'switch: component defaults', 'components' => ['toggle' => ['shadow' => 'lg']], 'blade' => '<x-neura::switch name="s" label="Switch" />'],
            ['name' => 'switch: global shadow', 'style' => ['shadow' => 'none'], 'blade' => '<x-neura::switch name="s" label="Switch" />'],
            ['name' => 'radio: the input radius', 'components' => ['input' => ['rounded' => 'xl']], 'blade' => '<x-neura::radio.group name="v" variant="segmented"><x-neura::radio.item value="a" label="A" /></x-neura::radio.group>'],
            ['name' => 'radio cards: the input radius', 'components' => ['input' => ['rounded' => 'xl']], 'blade' => '<x-neura::radio.group name="v" variant="cards"><x-neura::radio.item value="a" label="A" /></x-neura::radio.group>'],
            ['name' => 'radio: global radius', 'style' => ['rounded' => 'none'], 'blade' => '<x-neura::radio.group name="v" variant="segmented"><x-neura::radio.item value="a" label="A" /></x-neura::radio.group>'],
            ['name' => 'breadcrumbs: component defaults', 'components' => ['breadcrumbs' => ['variant' => 'pills', 'separator' => 'slash', 'size' => 'lg', 'color' => 'primary', 'rounded' => 'full', 'maxItems' => 3, 'itemsBefore' => 1, 'itemsAfter' => 1, 'responsive' => false]], 'blade' => '<x-neura::breadcrumbs><x-neura::breadcrumbs.item href="/">Home</x-neura::breadcrumbs.item><x-neura::breadcrumbs.item href="/a">Docs</x-neura::breadcrumbs.item><x-neura::breadcrumbs.item href="/b">Guides</x-neura::breadcrumbs.item><x-neura::breadcrumbs.item href="/c">Setup</x-neura::breadcrumbs.item><x-neura::breadcrumbs.item>Page</x-neura::breadcrumbs.item></x-neura::breadcrumbs>'],
            ['name' => 'breadcrumbs: props over defaults', 'components' => ['breadcrumbs' => ['variant' => 'pills', 'separator' => 'slash', 'size' => 'lg', 'maxItems' => 3, 'responsive' => false]], 'blade' => '<x-neura::breadcrumbs variant="steps" separator="dot" size="sm" :max-items="0" :responsive="true"><x-neura::breadcrumbs.item href="/">Home</x-neura::breadcrumbs.item><x-neura::breadcrumbs.item href="/a">Docs</x-neura::breadcrumbs.item><x-neura::breadcrumbs.item href="/b">Guides</x-neura::breadcrumbs.item><x-neura::breadcrumbs.item href="/c">Setup</x-neura::breadcrumbs.item><x-neura::breadcrumbs.item>Page</x-neura::breadcrumbs.item></x-neura::breadcrumbs>'],
            ['name' => 'breadcrumbs: global radius', 'style' => ['rounded' => 'none'], 'blade' => '<x-neura::breadcrumbs variant="contained"><x-neura::breadcrumbs.item href="/">Home</x-neura::breadcrumbs.item><x-neura::breadcrumbs.item href="/a">Docs</x-neura::breadcrumbs.item><x-neura::breadcrumbs.item href="/b">Guides</x-neura::breadcrumbs.item><x-neura::breadcrumbs.item href="/c">Setup</x-neura::breadcrumbs.item><x-neura::breadcrumbs.item>Page</x-neura::breadcrumbs.item></x-neura::breadcrumbs>'],
            // The list and its triggers read tabs.variant when no variant is given, the tabs' own included.
            ['name' => 'tabs: component defaults', 'components' => ['tabs' => ['variant' => 'pills', 'rounded' => 'xl']], 'blade' => '<x-neura::tabs default-tab="a"><x-neura::tabs.list><x-neura::tabs.trigger value="a">A</x-neura::tabs.trigger><x-neura::tabs.trigger value="b">B</x-neura::tabs.trigger></x-neura::tabs.list><x-neura::tabs.content value="a">Body</x-neura::tabs.content></x-neura::tabs>'],
            ['name' => 'tabs: props over defaults', 'components' => ['tabs' => ['variant' => 'pills', 'rounded' => 'xl']], 'blade' => '<x-neura::tabs variant="line" default-tab="a"><x-neura::tabs.list><x-neura::tabs.trigger value="a">A</x-neura::tabs.trigger><x-neura::tabs.trigger value="b">B</x-neura::tabs.trigger></x-neura::tabs.list><x-neura::tabs.content value="a">Body</x-neura::tabs.content></x-neura::tabs>'],
            ['name' => 'rating: component defaults', 'components' => ['rating' => ['size' => 'lg', 'color' => 'rose', 'icon' => 'heart']], 'blade' => '<x-neura::rating :value="2" />'],
            ['name' => 'rating: props over defaults', 'components' => ['rating' => ['size' => 'lg', 'color' => 'rose', 'icon' => 'heart']], 'blade' => '<x-neura::rating :value="2" size="sm" color="teal" icon="circle" />'],
            ['name' => 'otp: component defaults', 'components' => ['otp' => ['rounded' => 'none', 'shadow' => 'lg']], 'blade' => '<x-neura::otp />'],
            ['name' => 'otp: global radius', 'style' => ['rounded' => 'full', 'shadow' => 'none'], 'blade' => '<x-neura::otp><x-neura::otp.input /><x-neura::otp.input /><x-neura::otp.separator /><x-neura::otp.input /></x-neura::otp>'],
            // The items read navlist.size only when they are given no size, which @aware never
            // leaves them (its default is md): the packages read it. navlist.variant reaches them.
            ['name' => 'navlist: component defaults', 'components' => ['navlist' => ['size' => 'lg', 'variant' => 'rail', 'rounded' => 'full']], 'blade' => '<x-neura::navlist><x-neura::navlist.item href="/a" label="A" /><x-neura::navlist.item href="/b" label="B" :active="true" /></x-neura::navlist>'],
            ['name' => 'navlist: the defaults as props', 'components' => ['navlist' => ['size' => 'lg', 'variant' => 'rail', 'rounded' => 'full']], 'blade' => '<x-neura::navlist size="lg" variant="rail"><x-neura::navlist.item href="/a" label="A" /><x-neura::navlist.item href="/b" label="B" :active="true" /></x-neura::navlist>'],
            ['name' => 'navlist: props over defaults', 'components' => ['navlist' => ['size' => 'lg', 'variant' => 'rail', 'rounded' => 'full']], 'blade' => '<x-neura::navlist size="sm" variant="ghost"><x-neura::navlist.item href="/a" label="A" /><x-neura::navlist.item href="/b" label="B" :active="true" /></x-neura::navlist>'],
            ['name' => 'navlist: a colour in config', 'components' => ['navlist' => ['color' => 'success']], 'blade' => '<x-neura::navlist><x-neura::navlist.item href="/a" label="A" /><x-neura::navlist.item href="/b" label="B" :active="true" /></x-neura::navlist>'],
            ['name' => 'navlist: an empty colour in config', 'components' => ['navlist' => ['color' => '']], 'blade' => '<x-neura::navlist><x-neura::navlist.item href="/a" label="A" /><x-neura::navlist.item href="/b" label="B" :active="true" /></x-neura::navlist>'],
            ['name' => 'navlist: global radius', 'style' => ['rounded' => 'none'], 'blade' => '<x-neura::navlist><x-neura::navlist.item href="/a" label="A" /><x-neura::navlist.item href="/b" label="B" :active="true" /></x-neura::navlist>'],
            ['name' => 'tabs: global radius', 'style' => ['rounded' => 'none'], 'blade' => '<x-neura::tabs variant="pills" default-tab="a"><x-neura::tabs.list><x-neura::tabs.trigger value="a">A</x-neura::tabs.trigger><x-neura::tabs.trigger value="b">B</x-neura::tabs.trigger></x-neura::tabs.list><x-neura::tabs.content value="a">Body</x-neura::tabs.content></x-neura::tabs>'],
            // The size too is in the config, and never read (tests/Feature/SelectViewTest.php).
            ['name' => 'select: component defaults', 'components' => ['select' => ['rounded' => 'none', 'shadow' => 'lg'], 'checkbox' => ['rounded' => 'full'], 'popup' => ['rounded' => 'xl', 'shadow' => 'none']], 'blade' => '<x-neura::select name="c" multiple :clearable="true"><x-neura::select.option value="a" label="A" /><x-neura::select.option value="b" label="B" /></x-neura::select>'],
            ['name' => 'select: global style', 'style' => ['rounded' => 'xl', 'shadow' => 'none'], 'blade' => '<x-neura::select name="c" multiple :clearable="true"><x-neura::select.option value="a" label="A" /><x-neura::select.option value="b" label="B" /></x-neura::select>'],
            ['name' => 'command: component defaults', 'components' => ['command' => ['rounded' => 'none', 'shadow' => 'lg']], 'blade' => '<x-neura::command :commands="[[\'id\' => \'a\', \'name\' => \'A\']]" />'],
        ];
    }

    public function test_the_views_render_the_frozen_markup_under_config(): void
    {
        $results = [];

        foreach (self::cases() as $case) {
            $original = Config::get('neura-kit');

            foreach ($case['style'] ?? [] as $key => $value) {
                Config::set("neura-kit.style.{$key}", $value);
            }
            foreach ($case['components'] ?? [] as $component => $values) {
                foreach ($values as $key => $value) {
                    Config::set("neura-kit.{$component}.default.{$key}", $value);
                }
            }

            // The id of a box is random outside Livewire
            $results[] = $case + ['html' => preg_replace('/nk-checkbox-[0-9a-f]{8}/', 'nk-checkbox-00000000', trim(Blade::render($case['blade'])))];
            Config::set('neura-kit', $original);
        }

        if (getenv('NEURA_KIT_UPDATE_FIXTURES')) {
            file_put_contents(
                self::FIXTURE,
                json_encode($results, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)."\n"
            );
            $this->markTestSkipped('Fixture rewritten: '.self::FIXTURE);
        }

        $this->assertSame(json_decode((string) file_get_contents(self::FIXTURE), true, 512, JSON_THROW_ON_ERROR), $results);
    }
}
