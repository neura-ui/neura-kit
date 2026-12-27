<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\DataProvider;

/**
 * A part takes its size, its look and the rest from its own component, and from nothing else around
 * it: the same markup inside a sized container, a card with a variant or an app's panel as on its own.
 */
class ComponentOwnerTest extends TestCase
{
    /** Every name a part reads from its owner, given to what is around it. */
    private const AROUND = [
        'a sized container' => ['<x-neura::container size="xl">', '</x-neura::container>'],
        'a card with a variant' => ['<x-neura::card variant="pills" size="lg" color="danger">', '</x-neura::card>'],
        'a component given all of it' => ['<x-app::panel size="xl" variant="pills" icon="bolt" label="Panel" description="Of the panel" name="panel[]" type="password" title="Panel" id="panel" separator="slash" truncate="4rem" default-tab="b" step-property="other" :current-step="2" :total-steps="7" :steps="[\'x\']" color="danger" orientation="vertical" placeholder="Of the panel" trigger-class="panel" position="left" :offset="40" :on-hover="true" :disabled="true" :invalid="true" :required="true" :searchable="true" :multiple="true" :clearable="true" :reverse="true" :indicator="false" :collapsible="false" :collapsable="false" dark-icon="bolt" light-icon="bolt" system-icon="bolt" icon-variant="solid" icon-after="bolt">', '</x-app::panel>'],
    ];

    private const COMPONENTS = [
        'select' => '<x-neura::select name="c"><x-neura::select.option value="a" label="A" /></x-neura::select>',
        'checkbox' => '<x-neura::checkbox label="A" />',
        'checkbox: without a label' => '<x-neura::checkbox />',
        'checkbox: pill' => '<x-neura::checkbox variant="pills" label="A" />',
        'checkbox: card' => '<x-neura::checkbox variant="cards" label="A" />',
        'checkbox group' => '<x-neura::checkbox.group><x-neura::checkbox value="a" label="A" /></x-neura::checkbox.group>',
        'radio group' => '<x-neura::radio.group><x-neura::radio.item value="a" label="A" /></x-neura::radio.group>',
        'tabs' => '<x-neura::tabs><x-neura::tabs.list><x-neura::tabs.trigger value="a">A</x-neura::tabs.trigger></x-neura::tabs.list><x-neura::tabs.content value="a">A</x-neura::tabs.content></x-neura::tabs>',
        'navlist' => '<x-neura::navlist><x-neura::navlist.item href="/a" label="A" icon="home" /></x-neura::navlist>',
        'navlist item: on its own' => '<x-neura::navlist.item href="/a" label="A" />',
        'breadcrumbs' => '<x-neura::breadcrumbs><x-neura::breadcrumbs.item href="/">A</x-neura::breadcrumbs.item><x-neura::breadcrumbs.item>B</x-neura::breadcrumbs.item></x-neura::breadcrumbs>',
        'accordion' => '<x-neura::accordion><x-neura::accordion.item trigger="A">B</x-neura::accordion.item><x-neura::accordion.item><x-neura::accordion.trigger>A</x-neura::accordion.trigger></x-neura::accordion.item></x-neura::accordion>',
        'callout' => '<x-neura::callout><x-neura::callout.heading icon="bolt">A</x-neura::callout.heading><x-neura::callout.link href="/a">A</x-neura::callout.link></x-neura::callout>',
        'field' => '<x-neura::field><x-neura::label>A</x-neura::label></x-neura::field>',
        'otp' => '<x-neura::otp />',
        'otp: its boxes written' => '<x-neura::otp><x-neura::otp.input /></x-neura::otp>',
        'popover' => '<x-neura::popover><x-neura::popover.trigger>A</x-neura::popover.trigger><x-neura::popover.overlay>B</x-neura::popover.overlay></x-neura::popover>',
        'wizard' => '<x-neura::wizard :step-property="false"><x-neura::wizard.steps :steps="[\'a\', \'b\']" /><x-neura::wizard.step :step="1">A</x-neura::wizard.step><x-neura::wizard.navigation /></x-neura::wizard>',
        'layout' => '<x-neura::layout><x-neura::sidebar>A</x-neura::sidebar></x-neura::layout>',
        'theme switcher' => '<x-neura::theme-switcher />',
        'theme switcher: stacked' => '<x-neura::theme-switcher variant="stacked" />',
        'theme switcher: inline' => '<x-neura::theme-switcher variant="inline" />',
    ];

    protected function setUp(): void
    {
        parent::setUp();

        Blade::anonymousComponentPath(__DIR__.'/../fixtures/components', 'app');
    }

    public static function everywhere(): iterable
    {
        foreach (self::COMPONENTS as $name => $component) {
            foreach (self::AROUND as $where => $around) {
                yield "{$name}, in {$where}" => [$component, $around];
            }
        }
    }

    #[DataProvider('everywhere')]
    public function test_what_is_around_a_component_does_not_change_it(string $component, array $around): void
    {
        $this->assertSame($this->render($component), $this->render($around[0].'<i></i>'.$component.'<i></i>'.$around[1], cut: true));
    }

    public function test_what_a_group_is_given_reaches_its_items(): void
    {
        $same = fn (string $given, string $own) => $this->assertSame($this->render($own), $this->render($given), $given);
        $box = fn (string $group, string $box = ''): string => explode('data-slot="checkbox-group"', $this->render('<x-neura::checkbox.group '.$group.'><x-neura::checkbox value="a" label="A" '.$box.' /></x-neura::checkbox.group>'))[1];

        foreach (['size="lg"', ':disabled="true"', ':invalid="true"', 'variant="cards" size="xl"', 'variant="pills" size="sm"', 'variant="cards" :indicator="false"'] as $given) {
            $this->assertSame($box('', $given), $box($given), $given);
            $this->assertNotSame($box(''), $box($given), $given);
        }

        $this->assertSame($box('', 'size="sm"'), $box('size="lg"', 'size="sm"'), "a box's own size comes first");
        $this->assertSame($box(''), $box(':disabled="true"', ':disabled="false"'), "a box's own false too");

        $item = '<x-neura::navlist.item href="/a" label="A" %s />';
        $same('<x-neura::navlist size="lg" variant="rail">'.sprintf($item, '').'</x-neura::navlist>', '<x-neura::navlist>'.sprintf($item, 'size="lg" variant="rail"').'</x-neura::navlist>');
        // As in React and Vue: a group's size is its items', its look is not.
        $this->assertStringContainsString($this->render(sprintf($item, 'size="lg" variant="rail"')), $this->render('<x-neura::navlist variant="rail"><x-neura::navlist.group size="lg" variant="card">'.sprintf($item, '').'</x-neura::navlist.group></x-neura::navlist>'));

        foreach (['<x-neura::field required><x-neura::label>A</x-neura::label></x-neura::field>', '<x-neura::dropzone required label="A" />'] as $required) {
            $this->assertMatchesRegularExpression('/data-slot="label">\s*A\s*<span[^>]*>\s*\*/', $this->render($required), 'its asterisk');
        }
        $this->assertStringContainsString('sr-only', $this->render('<x-neura::select multiple><x-neura::select.option value="a" label="A" /></x-neura::select>'));
    }

    public function test_the_nearest_of_two_owners_is_the_one_read(): void
    {
        $inner = '<x-neura::radio.group name="inner"><x-neura::radio.item value="b" label="B" /></x-neura::radio.group>';
        $outer = $this->render('<x-neura::radio.group name="outer" variant="cards" :disabled="true"><x-neura::radio.item value="a" label="A"><i></i>'.$inner.'<i></i></x-neura::radio.item></x-neura::radio.group>');

        $this->assertSame($this->render($inner), trim(explode('<i></i>', $outer)[1]));

        $tabs = fn (string $around): string => $this->render($around.'<i></i><x-neura::tabs><x-neura::tabs.list><x-neura::tabs.trigger value="a">A</x-neura::tabs.trigger></x-neura::tabs.list></x-neura::tabs><i></i>'.($around ? '</x-neura::tabs>' : ''), cut: true);
        $this->assertSame($tabs(''), $tabs('<x-neura::tabs variant="pills" default-tab="a">'));
    }

    /** The part is drawn before the app's component, and the select in its view: what the app's was given is all there is. */
    public function test_a_part_in_an_apps_component_reads_that_component(): void
    {
        $option = '<x-neura::select.option value="a" label="A" />';

        $this->assertSame(
            $this->render('<x-neura::select size="lg" :multiple="true">'.$option.'</x-neura::select>'),
            $this->render('<x-neura::container size="xl"><i></i><x-app::select size="lg" :multiple="true">'.$option.'</x-app::select><i></i></x-neura::container>', cut: true),
        );
        $this->assertSame(
            $this->render('<x-neura::select>'.$option.'</x-neura::select>'),
            $this->render('<x-neura::container size="xl"><i></i><x-app::select>'.$option.'</x-app::select><i></i></x-neura::container>', cut: true),
        );
    }

    /** The ids drawn at random, and what is around the component, taken away. */
    private function render(string $blade, bool $cut = false): string
    {
        $html = Blade::render($blade);
        $html = $cut ? explode('<i></i>', $html)[1] : $html;

        return trim((string) preg_replace('/(?<=-)[0-9a-f]{8}(?![0-9a-f])/', 'id', $html));
    }
}
