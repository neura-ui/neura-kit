<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Support\Facades\Config;
use Livewire\Component;
use Neura\Kit\Components\Atoms\Table;
use Neura\Kit\Packs\Avatar\Color as AvatarColors;
use Neura\Kit\Support\CssColor;
use Neura\Kit\Support\PackResolver;
use Neura\Kit\Tests\TestCase;

/**
 * What PackResolver and CssColor answer for corners, shadows, colours and slider sizes,
 * frozen in tests/fixtures/shared-styles.json. The TypeScript twins in
 * packages/tokens/src/resolvers/shared.ts are tested against the same file
 * (packages/tokens/test/shared.test.mjs), so the React and Vue components read the
 * config the way the Blade views do.
 *
 * Changing one of these helpers on purpose: run with NEURA_KIT_UPDATE_FIXTURES=1 to
 * rewrite the fixture, then update the TypeScript twin.
 */
class SharedStylesParityTest extends TestCase
{
    private const FIXTURE = __DIR__.'/../fixtures/shared-styles.json';

    private const RADII = [null, '', '0', 'none', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', 'full', 'global', 'rounded-xl', 'rounded-', 'rounded-blobby', 'blobby', 'constructor'];

    private const SHADOWS = [null, '', 'none', 'sm', 'base', 'md', 'lg', 'xl', '2xl', 'global', 'inner', 'constructor'];

    private const COLORS = ['primary', 'warning-600', 'red', 'red-5', 'red-1000', ' blue-50 ', 'Primary', '#ff0000', 'transparent', 'currentcolor', 'inherit', 'none', 'var(--x)', 'oklch(0.5 0.1 200)', ''];

    private const SLIDER_SIZES = [null, '', 'sm', 'md', 'lg', 'huge', 'constructor'];

    private const BADGE_COLORS = [null, '', 'primary', 'secondary', 'danger', 'success', 'warning', 'info', 'red', 'teal', 'unknown', 'constructor'];

    private const BADGE_VARIANTS = ['solid', 'outline', 'soft', 'ghost'];

    private const BADGE_SIZES = [null, '', 'xs', 'sm', 'md', 'lg', 'huge', 'constructor'];

    private const LINK_VARIANTS = [null, '', 'default', 'ghost', 'soft', 'unknown', 'constructor'];

    private const ALERT_TYPES = [null, '', 'info', 'success', 'warning', 'danger', 'error', 'unknown', 'constructor'];

    private const CALLOUT_VARIANTS = [null, '', 'primary', 'secondary', 'success', 'warning', 'danger', 'info', 'unknown', 'constructor'];

    private const ICON_STACK_SIZES = [null, '', 'xs', 'sm', 'md', 'lg', 'xl', 'huge', 'constructor'];

    private const ICON_STACK_COLORS = [null, '', 'foreground', 'primary', 'success', 'warning', 'danger', 'info', 'unknown', 'constructor'];

    private const NAVBAR_VARIANTS = [null, '', 'default', 'unknown', 'constructor'];

    private const TABS_VARIANTS = [null, '', 'line', 'pills', 'unknown', 'constructor'];

    private const NAVLIST_SIZES = [null, '', 'xs', 'sm', 'md', 'lg', 'xl', 'huge', 'constructor'];

    private const NAVLIST_COLORS = [null, '', 'neutral', 'primary', 'success', 'warning', 'danger', 'pink', 'constructor'];

    private const NAVLIST_VARIANTS = [null, '', 'default', 'ghost', 'soft', 'rail', 'card', 'constructor'];

    private const WIZARD_COLORS = [null, '', 'neutral', 'primary', 'success', 'danger', 'red', 'teal', 'unknown', 'constructor'];

    private const FILTERS_SIZES = [null, '', '0', 'xs', 'sm', 'md', 'lg', 'xl', 'huge', 'constructor'];

    private const FILTERS_VARIANTS = [null, '', 'default', 'solid', 'card', 'minimal', 'unknown', 'constructor'];

    private const AVATAR_SIZES = [null, '', 'xs', 'sm', 'md', 'lg', 'xl', 'huge', 'constructor'];

    private const AVATAR_COLORS = [null, '', 'neutral', 'red', 'teal', 'rose', 'primary', 'unknown', 'constructor'];

    private const FLOW_THEMES = [null, '', 'classic', 'signal', 'unknown', 'constructor'];

    private const FLOW_SHAPES = [null, '', 'node', 'trigger', 'agent', 'sub', 'note', 'card', 'table', 'unknown', 'constructor'];

    private const FLOW_VARIANTS = [null, '', 'elevated', 'outline', 'soft', 'solid', 'unknown', 'constructor'];

    private const AVATAR_SEEDS = ['Ada Lovelace', 'Grace Hopper', 'Zoë', 'user', '', '日本', 'Élodie Dupont', 'Sam 🚀', '𝒜da'];

    /** What a table sets of its own (none: the config's), each name alone and one of them all. */
    private const TABLE_LOOKS = [
        [],
        ['variant' => 'default'], ['variant' => 'striped'], ['variant' => 'minimal'], ['variant' => 'flat'], ['variant' => 'bordered'], ['variant' => 'elevated'], ['variant' => 'unknown'], ['variant' => 'constructor'], ['variant' => ''],
        ['rounded' => 'none'], ['rounded' => 'sm'], ['rounded' => 'md'], ['rounded' => 'lg'], ['rounded' => 'xl'], ['rounded' => '2xl'], ['rounded' => 'full'], ['rounded' => 'constructor'], ['rounded' => ''],
        ['shadow' => 'none'], ['shadow' => 'xs'], ['shadow' => 'sm'], ['shadow' => 'md'], ['shadow' => 'lg'], ['shadow' => 'xl'], ['shadow' => '2xl'], ['shadow' => 'constructor'], ['shadow' => ''],
        ['density' => 'compact'], ['density' => 'normal'], ['density' => 'comfortable'], ['density' => 'unknown'], ['density' => 'constructor'], ['density' => ''],
        ['variant' => 'striped', 'rounded' => 'md', 'shadow' => 'lg', 'density' => 'comfortable'],
    ];

    /** @return list<array{name: string, style?: array<string, string>, components?: array<string, array<string, string>>}> */
    private static function configs(): array
    {
        return [
            ['name' => 'kit defaults'],
            ['name' => 'global style', 'style' => ['rounded' => 'xl', 'shadow' => 'md']],
            ['name' => 'global style unknown', 'style' => ['rounded' => 'blobby', 'shadow' => 'huge']],
            ['name' => 'global style as a class', 'style' => ['rounded' => 'rounded-2xl']],
            ['name' => 'slider size in config', 'components' => ['slider' => ['size' => 'lg']]],
            ['name' => 'slider size global', 'components' => ['slider' => ['size' => 'global']]],
            ['name' => 'global colour', 'style' => ['color' => 'success']],
            ['name' => 'link defaults in config', 'components' => ['link' => ['variant' => 'ghost', 'primary' => false]]],
            ['name' => 'pack defaults in config', 'components' => ['callout' => ['variant' => 'success'], 'icon-stack' => ['size' => 'lg', 'color' => 'danger'], 'navbar' => ['variant' => 'unknown']]],
            ['name' => 'tabs defaults in config', 'components' => ['tabs' => ['variant' => 'pills', 'rounded' => 'xl']]],
            ['name' => 'tabs variant unknown in config', 'components' => ['tabs' => ['variant' => 'unknown']]],
            ['name' => 'rating defaults in config', 'components' => ['rating' => ['size' => 'lg', 'color' => 'rose', 'icon' => 'heart']]],
            ['name' => 'rating size global', 'components' => ['rating' => ['size' => 'global', 'color' => '']]],
            ['name' => 'time picker size in config', 'components' => ['time-picker' => ['size' => 'lg', 'rounded' => 'xl', 'shadow' => 'none']]],
            ['name' => 'otp defaults in config', 'components' => ['otp' => ['rounded' => 'none', 'shadow' => 'lg']]],
            ['name' => 'navlist defaults in config', 'components' => ['navlist' => ['size' => 'lg', 'variant' => 'rail', 'color' => 'primary', 'rounded' => 'full']]],
            ['name' => 'navlist empty colour in config', 'components' => ['navlist' => ['color' => '', 'variant' => 'unknown', 'size' => '']]],
            ['name' => 'flow defaults in config', 'components' => ['flow' => ['theme' => 'signal', 'shape' => 'node', 'variant' => 'soft', 'rounded' => 'xl']]],
            ['name' => 'flow defaults unknown in config', 'components' => ['flow' => ['theme' => 'unknown', 'shape' => 'global', 'variant' => '']]],
            ['name' => 'file defaults in config', 'components' => ['dropzone' => ['size' => 'lg', 'variant' => 'avatar'], 'file-manager' => ['size' => 'sm']]],
            ['name' => 'table defaults in config', 'components' => ['table' => ['variant' => 'striped', 'rounded' => '2xl', 'shadow' => 'none', 'density' => 'compact']]],
            ['name' => 'table defaults blank or unknown in config', 'components' => ['table' => ['variant' => '', 'rounded' => ' ', 'shadow' => 'huge', 'density' => '0']]],
            ['name' => 'badge defaults in config', 'components' => ['badge' => ['color' => 'danger', 'size' => 'lg', 'variant' => 'soft', 'rounded' => 'none']]],
            ['name' => 'wizard colour in config', 'components' => ['wizard' => ['color' => 'success']]],
            ['name' => 'filters variant in config', 'components' => ['filters' => ['variant' => 'card', 'size' => 'lg']]],
        ];
    }

    public function test_the_helpers_give_the_frozen_answers(): void
    {
        $results = [];

        foreach (self::configs() as $config) {
            $results[] = $config + ['answers' => $this->answers($config)];
        }

        if (getenv('NEURA_KIT_UPDATE_FIXTURES')) {
            $this->assertTrue(class_exists(Component::class), 'Rewrite the fixture with Livewire installed: it holds the table\'s styles.');
            file_put_contents(
                self::FIXTURE,
                json_encode(['colors' => $this->colors(), 'configs' => $results], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)."\n"
            );
            $this->markTestSkipped('Fixture rewritten: '.self::FIXTURE);
        }

        $frozen = json_decode((string) file_get_contents(self::FIXTURE), true, 512, JSON_THROW_ON_ERROR);

        $this->assertSame($frozen['colors'], $this->colors(), 'cssColor');
        if (! class_exists(Component::class)) {
            foreach ($frozen['configs'] as $i => $config) {
                unset($frozen['configs'][$i]['answers']['tableStyles']);
            }
        }
        $this->assertSame($frozen['configs'], $results);
    }

    /** @return list<array{input: string, output: string}> */
    private function colors(): array
    {
        return array_map(fn (string $color) => ['input' => $color, 'output' => CssColor::resolve($color)], self::COLORS);
    }

    /**
     * A two-argument helper on every pair of inputs: the package resolver takes them in the same order.
     *
     * @param  list<mixed>  $first
     * @param  list<mixed>  $second
     * @return list<array{input: array{mixed, mixed}, output: mixed}>
     */
    private function pairs(array $first, array $second, callable $helper): array
    {
        $answers = [];

        foreach ($first as $a) {
            foreach ($second as $b) {
                $answers[] = ['input' => [$a, $b], 'output' => $helper($a, $b)];
            }
        }

        return $answers;
    }

    /**
     * What the Livewire table draws with (Table::getTableStyles()), less the three settings that are not classes.
     *
     * @param  array<string, string>  $look
     * @return array<string, mixed>
     */
    private function tableStyles(array $look): array
    {
        $table = new class($look) extends Table
        {
            /** @param array<string, string> $look */
            public function __construct(private readonly array $look = []) {}

            protected function columns(): array
            {
                return [];
            }

            protected function query(): Builder|QueryBuilder
            {
                throw new \LogicException('Not queried.');
            }

            public function variant(): string|\Neura\Kit\Enum\Table\Variant
            {
                return $this->look['variant'] ?? parent::variant();
            }

            public function rounded(): string|\Neura\Kit\Enum\Table\Rounded
            {
                return $this->look['rounded'] ?? parent::rounded();
            }

            public function shadow(): string|\Neura\Kit\Enum\Table\Shadow
            {
                return $this->look['shadow'] ?? parent::shadow();
            }

            public function density(): string|\Neura\Kit\Enum\Table\Density
            {
                return $this->look['density'] ?? parent::density();
            }
        };

        return array_diff_key($table->getTableStyles(), ['hoverable' => true, 'bordered' => true, 'fullHeight' => true]);
    }

    /** @param array{style?: array<string, string>, components?: array<string, array<string, string>>} $config */
    private function answers(array $config): array
    {
        $original = Config::get('neura-kit');

        foreach ($config['style'] ?? [] as $key => $value) {
            Config::set("neura-kit.style.{$key}", $value);
        }

        foreach ($config['components'] ?? [] as $component => $values) {
            foreach ($values as $key => $value) {
                Config::set("neura-kit.{$component}.default.{$key}", $value);
            }
        }

        $answers = [
            'rounded' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::rounded($v)], self::RADII),
            'roundedToken' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::roundedToken($v)], self::RADII),
            'radiusValue' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::radiusValue($v)], self::RADII),
            'shadow' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::shadow($v)], self::SHADOWS),
            'sliderSize' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::sliderSize($v)], self::SLIDER_SIZES),
            'breadcrumbsSize' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::breadcrumbsSize($v)], self::SLIDER_SIZES),
            'hoverCardSize' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::hoverCardSize($v)], self::SLIDER_SIZES),
            'ratingSize' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::ratingSize($v)], self::SLIDER_SIZES),
            'timePickerSize' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::timePickerSize($v)], self::SLIDER_SIZES),
            'recurrenceSize' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::recurrenceSize($v)], self::SLIDER_SIZES),
            'eventCalendarSize' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::eventCalendarSize($v)], self::SLIDER_SIZES),
            'timeGridSize' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::timeGridSize($v)], self::SLIDER_SIZES),
            'selectionClasses' => [['input' => null, 'output' => PackResolver::selectionClasses()]],
            'flowTheme' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::flowTheme($v)], self::FLOW_THEMES),
            'flowShape' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::flowShape($v)], self::FLOW_SHAPES),
            'flowVariant' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::flowVariant($v)], self::FLOW_VARIANTS),
            'otpInputRounded' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::otpInputRounded($v)], self::RADII),
            'otpGroupRounded' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::otpGroupRounded($v)], self::RADII),
            'navlistSize' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::navlistSize($v)], self::NAVLIST_SIZES),
            'navlistColor' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::navlistColor($v)], self::NAVLIST_COLORS),
            'navlistVariant' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::navlistVariant($v)], self::NAVLIST_VARIANTS),
            'badgeColor' => $this->pairs(self::BADGE_COLORS, self::BADGE_VARIANTS, fn ($color, $variant) => PackResolver::badgeColor($color, $variant)),
            'alertColor' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::alertColor($v)], self::ALERT_TYPES),
            'calloutColor' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::calloutColor($v)], self::CALLOUT_VARIANTS),
            'iconStackSize' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::iconStackSize($v)], self::ICON_STACK_SIZES),
            'iconStackColor' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::iconStackColor($v)], self::ICON_STACK_COLORS),
            'navbarItem' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::navbarItem($v)], self::NAVBAR_VARIANTS),
            'tabsVariant' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::tabsVariant($v)], self::TABS_VARIANTS),
            'tabsIndicator' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::tabsIndicator($v)], self::TABS_VARIANTS),
            'avatarSize' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::avatarSize($v)], self::AVATAR_SIZES),
            'avatarColor' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::avatarColor($v)], self::AVATAR_COLORS),
            // What <neura::avatar color="auto"> picks for a seed.
            'avatarAutoColor' => array_map(fn ($v) => ['input' => $v, 'output' => AvatarColors::autoColors()[crc32($v) % count(AvatarColors::autoColors())]], self::AVATAR_SEEDS),
            'wizardColor' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::wizardColor($v)], self::WIZARD_COLORS),
            'linkVariant' => $this->pairs(self::LINK_VARIANTS, [true, false], fn ($variant, $primary) => PackResolver::linkVariant($variant, $primary)),
            'dropzoneSize' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::dropzoneSize($v)], self::SLIDER_SIZES),
            'dropzoneVariant' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::dropzoneVariant($v)], [null, '', 'default', 'solid', 'card', 'minimal', 'cover', 'avatar', 'unknown', 'constructor']),
            'fileManagerSize' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::fileManagerSize($v)], self::SLIDER_SIZES),
            'badgeSize' => $this->pairs(self::BADGE_SIZES, [false, true], fn ($size, $pill) => PackResolver::badgeSize($size, $pill)),
            // The table is a Livewire component: without Livewire there is no such class to ask.
            ...(class_exists(Component::class) ? ['tableStyles' => array_map(fn (array $look) => ['input' => $look, 'output' => $this->tableStyles($look)], self::TABLE_LOOKS)] : []),
            'filtersSize' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::filtersSize($v)], self::FILTERS_SIZES),
            'filtersVariant' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::filtersVariant($v)], self::FILTERS_VARIANTS),
            'roundedSidesLogical' => array_map(fn ($v) => ['input' => $v, 'output' => PackResolver::roundedSidesLogical($v)], self::RADII),
            // What the toast, dialog and modal views read through neura_config().
            'componentDefault' => array_map(
                fn (array $pair) => ['input' => $pair, 'output' => neura_config(...$pair)],
                [['link', 'variant'], ['link', 'primary'], ['card', 'rounded'], ['card', 'shadow'], ['fieldset', 'rounded'], ['badge', 'color'], ['badge', 'rounded'], ['badge', 'size'], ['badge', 'variant'], ['toast', 'rounded'], ['toast', 'shadow'], ['dialog', 'rounded'], ['dialog', 'shadow'], ['modal', 'rounded'], ['modal', 'shadow'], ['input', 'rounded'], ['slider', 'size'], ['slider', 'rounded'], ['slider', 'color'], ['tabs', 'variant'], ['tabs', 'rounded'], ['rating', 'size'], ['rating', 'color'], ['rating', 'icon'], ['otp', 'rounded'], ['otp', 'shadow'], ['navlist', 'size'], ['navlist', 'variant'], ['navlist', 'color'], ['navlist', 'rounded'], ['time-picker', 'size'], ['time-picker', 'rounded'], ['time-picker', 'shadow'], ['flow', 'rounded']],
            ),
        ];

        Config::set('neura-kit', $original);

        return $answers;
    }
}
