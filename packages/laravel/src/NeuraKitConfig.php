<?php

namespace Neura\Kit;

use Neura\Kit\Enum\Packs\Color;
use Neura\Kit\Enum\Packs\Rounded;
use Neura\Kit\Enum\Packs\Shadow;
use Neura\Kit\Enum\Packs\Size;
use Neura\Kit\Enum\Packs\Variant;

class NeuraKitConfig
{
    public const GLOBAL = 'global';

    public static function button(array $options = []): array
    {
        return self::mix([
            'default' => [
                'color' => self::GLOBAL,
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
                'size' => Size::SM->value,
                'variant' => Variant::DARK->value,
                'loadingIndicator' => 'spinner',
                'orbVariant' => 'S3',
                'orbColor' => 'current',
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
                'colors' => Packs\Button\Color::class,
                'sizes' => Packs\Button\Size::class,
                'icon-sizes' => Packs\Button\IconSize::class,
            ],
        ], $options);
    }

    public static function expandingButtonGroup(array $options = []): array
    {
        return self::mix([
            'default' => [
                'color' => self::GLOBAL,
                'rounded' => self::GLOBAL,
                'shadow' => Shadow::NONE->value,
                'size' => Size::MD->value,
                'variant' => Variant::SOFT->value,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
                'colors' => Packs\Button\Color::class,
                'sizes' => Packs\Button\Size::class,
                'icon-sizes' => Packs\Button\IconSize::class,
            ],
        ], $options);
    }

    /**
     * Float button: `offset` is its distance from the two edges of its corner, in pixels.
     */
    public static function floatButton(array $options = []): array
    {
        return self::mix([
            'default' => [
                'color' => self::GLOBAL,
                'rounded' => Rounded::FULL->value,
                'shadow' => Shadow::LG->value,
                'size' => Size::LG->value,
                'variant' => Variant::DARK->value,
                'position' => 'bottom-right',
                'offset' => 24,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
                'colors' => Packs\Button\Color::class,
                'sizes' => Packs\Button\Size::class,
                'icon-sizes' => Packs\Button\IconSize::class,
            ],
        ], $options);
    }

    public static function confirmMorph(array $options = []): array
    {
        return self::mix([
            'default' => [
                'color' => Color::DANGER->value,
                'rounded' => self::GLOBAL,
                'shadow' => Shadow::NONE->value,
                'size' => Size::MD->value,
                'variant' => Variant::OUTLINE->value,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
                'colors' => Packs\Button\Color::class,
                'sizes' => Packs\Button\Size::class,
                'icon-sizes' => Packs\Button\IconSize::class,
            ],
        ], $options);
    }

    public static function buttonGroup(array $options = []): array
    {
        return self::mix([
            'default' => [
                'color' => self::GLOBAL,
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
                'size' => Size::SM->value,
                'variant' => Variant::OUTLINE->value,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
                'colors' => Packs\Button\Color::class,
                'sizes' => Packs\Button\Size::class,
                'icon-sizes' => Packs\Button\IconSize::class,
            ],
        ], $options);
    }

    public static function splitButton(array $options = []): array
    {
        return self::mix([
            'default' => [
                'color' => self::GLOBAL,
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
                'size' => Size::SM->value,
                'variant' => Variant::DARK->value,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
                'colors' => Packs\Button\Color::class,
                'sizes' => Packs\Button\Size::class,
                'icon-sizes' => Packs\Button\IconSize::class,
            ],
        ], $options);
    }

    public static function badge(array $options = []): array
    {
        return self::mix([
            'default' => [
                'color' => self::GLOBAL,
                'rounded' => self::GLOBAL,
                'size' => Size::SM->value,
                'variant' => Variant::SOLID->value,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'colors' => Packs\Badge\Color::class,
                'sizes' => Packs\Badge\Size::class,
            ],
        ], $options);
    }

    public static function alert(array $options = []): array
    {
        return self::mix([
            'default' => [
                'type' => Color::INFO->value,
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
                'colors' => Packs\Alert\Color::class,
            ],
        ], $options);
    }

    public static function avatar(array $options = []): array
    {
        return self::mix([
            'default' => [
                'size' => Size::MD->value,
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
                'color' => null,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
                'sizes' => Packs\Avatar\Size::class,
                'colors' => Packs\Avatar\Color::class,
            ],
        ], $options);
    }

    public static function iconStack(array $options = []): array
    {
        return self::mix([
            'default' => [
                'size' => Size::MD->value,
                'color' => 'foreground',
            ],
            'packs' => [
                'sizes' => Packs\IconStack\Size::class,
                'colors' => Packs\IconStack\Color::class,
            ],
        ], $options);
    }

    public static function icon(array $options = []): array
    {
        return self::mix([
            'default' => [
                'set' => 'neura',
                'variant' => 'line',
                'size' => 'size-5',
            ],
            'packs' => [
                'animations' => Packs\Icon\Animation::class,
            ],
        ], $options);
    }

    public static function orb(array $options = []): array
    {
        return self::mix([
            'default' => [
                'state' => 'searching',
                'size' => 64,
                'speed' => 1,
                'color' => 'foreground',
            ],
            'packs' => [
                'states' => Packs\Orb\State::class,
                'colors' => Packs\Orb\Color::class,
            ],
        ], $options);
    }

    public static function preloader(array $options = []): array
    {
        return self::mix([
            'default' => [
                'indicator' => 'mark',
                'orbState' => 'working',
                'orbSize' => 72,
                'autoHide' => true,
                'minDuration' => 400,
            ],
        ], $options);
    }

    public static function contributionGraph(array $options = []): array
    {
        return self::mix([
            'default' => [
                'color' => 'green',
                'size' => Size::MD->value,
                'rounded' => 'sm',
                'thresholds' => [1, 3, 6, 10],
                'showLegend' => true,
                'showMonths' => true,
                'showWeekdays' => true,
                'showTotal' => true,
            ],
        ], $options);
    }

    public static function input(array $options = []): array
    {
        return self::mix([
            'default' => [
                'color' => self::GLOBAL,
                'shadow' => self::GLOBAL,
                'rounded' => self::GLOBAL,
                'size' => Size::MD->value,
            ],
            'packs' => [
                'shadows' => Packs\Shadow::class,
                'rounders' => Packs\Rounded::class,
                'sizes' => Packs\Input\Size::class,
                'colors' => Packs\Input\Color::class,
            ],
        ], $options);
    }

    public static function numberField(array $options = []): array
    {
        return self::mix([
            'default' => [
                'color' => self::GLOBAL,
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
                'size' => Size::MD->value,
                'variant' => Variant::OUTLINE->value,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
                'colors' => Packs\Button\Color::class,
                'sizes' => Packs\Button\Size::class,
            ],
        ], $options);
    }

    public static function mentionInput(array $options = []): array
    {
        return self::mix([
            'default' => [
                'color' => self::GLOBAL,
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
                'size' => Size::MD->value,
                'variant' => Variant::OUTLINE->value,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
                'colors' => Packs\Button\Color::class,
                'sizes' => Packs\Button\Size::class,
            ],
        ], $options);
    }

    public static function signaturePad(array $options = []): array
    {
        return self::mix([
            'default' => [
                'color' => self::GLOBAL,
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
                'size' => Size::MD->value,
                'variant' => Variant::OUTLINE->value,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
                'colors' => Packs\Button\Color::class,
                'sizes' => Packs\Button\Size::class,
            ],
        ], $options);
    }

    public static function filters(array $options = []): array
    {
        return self::mix([
            'default' => [
                'color' => self::GLOBAL,
                'shadow' => self::GLOBAL,
                'rounded' => self::GLOBAL,
                'size' => Size::SM->value,
                'variant' => 'default',
            ],
            'packs' => [
                'shadows' => Packs\Shadow::class,
                'rounders' => Packs\Rounded::class,
                'sizes' => Packs\Filters\Size::class,
                'colors' => Packs\Input\Color::class,
                'variants' => Packs\Filters\Variant::class,
            ],
        ], $options);
    }

    public static function ruleBuilder(array $options = []): array
    {
        return self::mix([
            'default' => [
                'color' => self::GLOBAL,
                'shadow' => self::GLOBAL,
                'rounded' => self::GLOBAL,
                'size' => Size::SM->value,
                'max-depth' => 3,
            ],
            'packs' => [
                'shadows' => Packs\Shadow::class,
                'rounders' => Packs\Rounded::class,
                'sizes' => Packs\RuleBuilder\Size::class,
                'colors' => Packs\Input\Color::class,
            ],
        ], $options);
    }

    public static function modal(array $options = []): array
    {
        return self::mix([
            'default' => [
                'max-width' => 'xl',
                'close-on-click-away' => true,
                'close-on-escape' => true,
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
            ],
            'component_defaults' => [
                'modal_max_width' => 'xl',
                'close_modal_on_click_away' => true,
                'close_modal_on_escape' => true,
                'close_modal_on_escape_is_forceful' => true,
                'dispatch_close_event' => true,
                'destroy_on_close' => true,
            ],
        ], $options);
    }

    /**
     * `mode` is what a sideover does to the page: `push` slides it aside to make room, `over`
     * leaves it where it is, under the sideover.
     */
    public static function sideover(array $options = []): array
    {
        return self::mix([
            'default' => [
                'side' => 'right',
                'width' => 'md',
                'mode' => 'push',
                'close-on-click-away' => true,
                'close-on-escape' => true,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
            ],
            'component_defaults' => [
                'sideover_side' => 'right',
                'sideover_width' => 'md',
                'sideover_mode' => 'push',
                'close_sideover_on_click_away' => true,
                'close_sideover_on_escape' => true,
                'close_sideover_on_escape_is_forceful' => true,
                'dispatch_close_event' => false,
                'destroy_on_close' => true,
            ],
        ], $options);
    }

    /**
     * `width` and `height` are pixels, or a CSS length in px, rem, vw, vh or %. A window does not
     * get smaller than `min-width` by `min-height`, whoever resizes it.
     */
    public static function floatingWindow(array $options = []): array
    {
        return self::mix([
            'default' => [
                'width' => 480,
                'height' => 600,
                'min-width' => 280,
                'min-height' => 200,
                'placement' => 'bottom-right',
                'close-on-escape' => true,
                'rounded' => self::GLOBAL,
                'shadow' => '2xl',
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
            ],
        ], $options);
    }

    public static function card(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'shadows' => Packs\Shadow::class,
                'rounders' => Packs\Rounded::class,
            ],
        ], $options);
    }

    public static function dropdown(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'shadows' => Packs\Shadow::class,
                'rounders' => Packs\Rounded::class,
            ],
        ], $options);
    }

    public static function popup(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'shadows' => Packs\Shadow::class,
                'rounders' => Packs\Rounded::class,
            ],
        ], $options);
    }

    public static function checkbox(array $options = []): array
    {
        return self::mix([
            'default' => [
                'color' => self::GLOBAL,
                'size' => Size::SM->value,
                'rounded' => Rounded::SM->value,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
            ],
        ], $options);
    }

    public static function radio(array $options = []): array
    {
        return self::mix([
            'default' => [
                'color' => self::GLOBAL,
                'size' => Size::SM->value,
            ],
        ], $options);
    }

    public static function toggle(array $options = []): array
    {
        return self::mix([
            'default' => [
                'color' => self::GLOBAL,
                'size' => Size::SM->value,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'shadows' => Packs\Shadow::class,
            ],
        ], $options);
    }

    public static function navlist(array $options = []): array
    {
        return self::mix([
            'default' => [
                'size' => Size::MD->value,
                'variant' => 'default',
                'color' => 'neutral',
                'rounded' => self::GLOBAL,
            ],
            'packs' => [
                'sizes' => Packs\Navlist\Size::class,
                'colors' => Packs\Navlist\Color::class,
                'variants' => Packs\Navlist\Variant::class,
                'rounders' => Packs\Rounded::class,
            ],
        ], $options);
    }

    public static function navbar(array $options = []): array
    {
        return self::mix([
            'default' => [
                'variant' => 'default',
            ],
            'packs' => [
                'items' => Packs\Navbar\Item::class,
            ],
        ], $options);
    }

    public static function tabs(array $options = []): array
    {
        return self::mix([
            'default' => [
                'variant' => 'line',
                'rounded' => self::GLOBAL,
            ],
            'packs' => [
                'variants' => Packs\Tabs\Variant::class,
                'indicators' => Packs\Tabs\Indicator::class,
                'rounders' => Packs\Rounded::class,
            ],
        ], $options);
    }

    public static function link(array $options = []): array
    {
        return self::mix([
            'default' => [
                'variant' => 'default',
                'primary' => true,
            ],
            'packs' => [
                'variants' => Packs\Link\Variant::class,
            ],
        ], $options);
    }

    public static function callout(array $options = []): array
    {
        return self::mix([
            'default' => [
                'variant' => Color::PRIMARY->value,
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'colors' => Packs\Callout\Color::class,
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
            ],
        ], $options);
    }

    public static function table(array $options = []): array
    {
        return self::mix([
            'default' => [
                'variant' => 'default',
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
                'density' => 'normal',
            ],
            'packs' => [
                'variants' => Packs\Table\Variant::class,
                'rounders' => Packs\Table\Rounded::class,
                'shadows' => Packs\Table\Shadow::class,
                'densities' => Packs\Table\Density::class,
            ],
        ], $options);
    }

    public static function wizard(array $options = []): array
    {
        return self::mix([
            'default' => [
                'color' => 'neutral',
            ],
            'packs' => [
                'colors' => Packs\Wizard\Color::class,
            ],
        ], $options);
    }

    public static function dropzone(array $options = []): array
    {
        return self::mix([
            'default' => [
                'size' => 'md',
                'variant' => 'default',
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'shadows' => Packs\Shadow::class,
                'rounders' => Packs\Rounded::class,
                'sizes' => Packs\Dropzone\Size::class,
                'colors' => Packs\Dropzone\Color::class,
                'variants' => Packs\Dropzone\Variant::class,
            ],
        ], $options);
    }

    public static function fileManager(array $options = []): array
    {
        return self::mix([
            'default' => [
                'size' => 'md',
                'view' => 'list',
                'sort' => 'name',
                'sortable' => true,
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
                // Selection, focus, active chips, progress: the theme's primary unless set.
                'color' => Color::PRIMARY->value,
            ],
            'packs' => [
                'shadows' => Packs\Shadow::class,
                'rounders' => Packs\Rounded::class,
                'sizes' => Packs\FileManager\Size::class,
                'colors' => Packs\FileManager\Color::class,
            ],
        ], $options);
    }

    public static function fieldset(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
            ],
        ], $options);
    }

    public static function dialog(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
            ],
        ], $options);
    }

    public static function toast(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
            ],
        ], $options);
    }

    public static function emptyState(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
            ],
        ], $options);
    }

    public static function progress(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => 'full',
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
            ],
        ], $options);
    }

    public static function skeleton(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
            ],
        ], $options);
    }

    /**
     * The native map: its default look, and the open datasets it draws. A dataset lists its
     * resolutions, coarsest first; a finer one is drawn from `detail_zoom`, or from its own
     * `from` zoom. Natural Earth is public domain; the URLs may point at a copy the application
     * serves itself.
     */
    public static function networkMap(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
            ],
        ], $options);
    }

    public static function map(array $options = []): array
    {
        $naturalEarth = 'https://cdn.jsdelivr.net/gh/nvkelso/natural-earth-vector@v5.1.2/geojson/%s.geojson';

        return self::mix([
            'default' => [
                'style' => 'standard',
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'detail_zoom' => 4,
            'datasets' => [
                'countries' => [
                    sprintf($naturalEarth, 'ne_110m_admin_0_countries'),
                    sprintf($naturalEarth, 'ne_50m_admin_0_countries'),
                ],
                'lakes' => [
                    sprintf($naturalEarth, 'ne_110m_lakes'),
                    sprintf($naturalEarth, 'ne_50m_lakes'),
                ],
                'places' => [
                    sprintf($naturalEarth, 'ne_50m_populated_places_simple'),
                    ['url' => sprintf($naturalEarth, 'ne_10m_populated_places_simple'), 'from' => 6],
                ],
            ],
            'credit' => [
                'text' => 'Natural Earth',
                'url' => 'https://www.naturalearthdata.com',
            ],
            /*
             * Subdivisions of a country (`divisions` on the map), cut from worldwide open data
             * the first time a country is asked for, then served from `path` (storage by
             * default). `states` is Natural Earth admin-1 with ISO 3166-2 codes; adm1 to adm5
             * come from geoBoundaries, country by country. `precision` is the decimals kept
             * (4 is about 11 m).
             */
            'divisions' => [
                'path' => null,
                'precision' => 4,
                'states' => 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_admin_1_states_provinces.geojson',
                'boundaries' => 'https://www.geoboundaries.org/api/current/gbOpen/%s/ADM%d/',
                'credit' => [
                    'text' => 'geoBoundaries',
                    'url' => 'https://www.geoboundaries.org',
                ],
            ],
            'packs' => [
                'styles' => Packs\Map\Style::class,
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
            ],
        ], $options);
    }

    public static function chart(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
            ],
        ], $options);
    }

    public static function sparkline(array $options = []): array
    {
        return self::mix([
            'default' => [
                'color' => 'primary',
                'fill' => true,
                'curve' => 'smooth',
            ],
        ], $options);
    }

    public static function bars(array $options = []): array
    {
        return self::mix([
            'default' => [
                'color' => 'primary',
                'rounded' => 'sm',
                'gap' => 'sm',
                'variant' => 'solid',
            ],
        ], $options);
    }

    public static function tree(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
            ],
        ], $options);
    }

    public static function jsonViewer(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
            ],
        ], $options);
    }

    public static function flow(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
                // Look of the flow, and the node shape and card style when a node names none (packs below).
                'theme' => 'classic',
                'shape' => 'card',
                'variant' => 'elevated',
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
                'themes' => Packs\Flow\Theme::class,
                'shapes' => Packs\Flow\Shape::class,
                'variants' => Packs\Flow\Variant::class,
            ],
        ], $options);
    }

    public static function activityRings(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
            ],
        ], $options);
    }

    public static function dateReel(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
            ],
        ], $options);
    }

    public static function timePicker(array $options = []): array
    {
        return self::mix([
            'default' => [
                'size' => Size::MD->value,
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
                'sizes' => Packs\TimePicker\Size::class,
            ],
        ], $options);
    }

    /**
     * The calendar (and the date picker's): `natural` adds a field above the months where a
     * date is typed in plain words ("next Friday", "du 3 au 7 mars").
     */
    public static function calendar(array $options = []): array
    {
        return self::mix([
            'default' => [
                'natural' => false,
            ],
            'packs' => [],
        ], $options);
    }

    public static function timeGrid(array $options = []): array
    {
        return self::mix([
            'default' => [
                'size' => Size::MD->value,
                'rounded' => self::GLOBAL,
                'color' => Color::PRIMARY->value,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'sizes' => Packs\TimeGrid\Size::class,
            ],
        ], $options);
    }

    /**
     * Breadcrumbs: `variant` (default, ghost, pills, steps, contained, underline), `separator`
     * (chevron, slash, dot, arrow, pipe, or an icon name), `color` of the current item,
     * `maxItems` to fold the middle of long trails, `responsive` to fold it, then keep only a
     * back link, when the trail does not fit.
     */
    public static function breadcrumbs(array $options = []): array
    {
        return self::mix([
            'default' => [
                'variant' => 'default',
                'separator' => 'chevron',
                'size' => Size::MD->value,
                'color' => 'neutral',
                'rounded' => self::GLOBAL,
                'maxItems' => null,
                'itemsBefore' => 1,
                'itemsAfter' => 2,
                'responsive' => true,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'sizes' => Packs\Breadcrumbs\Size::class,
            ],
        ], $options);
    }

    /**
     * Slider and range slider. Track, thumb and text come from the size pack, the radius
     * of the track and the thumbs from `rounded`, the fill from `color`.
     */
    public static function slider(array $options = []): array
    {
        return self::mix([
            'default' => [
                'size' => Size::MD->value,
                'rounded' => Rounded::FULL->value,
                'color' => Color::PRIMARY->value,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'sizes' => Packs\Slider\Size::class,
            ],
        ], $options);
    }

    public static function rating(array $options = []): array
    {
        return self::mix([
            'default' => [
                'size' => Size::MD->value,
                'color' => Color::AMBER->value,
                'icon' => 'star',
            ],
            'packs' => [
                'sizes' => Packs\Rating\Size::class,
            ],
        ], $options);
    }

    /**
     * Tooltip: `delay` is the wait before the first one opens (the next ones in a toolbar
     * open at once), `variant` dark or light.
     */
    public static function tooltip(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
                'variant' => 'dark',
                'position' => 'top',
                'arrow' => true,
                'delay' => 250,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
            ],
        ], $options);
    }

    /**
     * Hover card: `delay` is the wait before it opens, `closeDelay` the time the pointer
     * has to reach the card before it closes.
     */
    public static function hoverCard(array $options = []): array
    {
        return self::mix([
            'default' => [
                'size' => Size::MD->value,
                'rounded' => self::GLOBAL,
                'shadow' => Shadow::LG->value,
                'position' => 'bottom-start',
                'delay' => 300,
                'closeDelay' => 150,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
                'sizes' => Packs\HoverCard\Size::class,
            ],
        ], $options);
    }

    /**
     * Recurrence editor: `natural` adds the field where the repetition is typed in plain
     * words, `preview` is the number of upcoming dates listed (0 hides them).
     */
    public static function recurrence(array $options = []): array
    {
        return self::mix([
            'default' => [
                'size' => Size::MD->value,
                'rounded' => self::GLOBAL,
                'natural' => true,
                'preview' => 5,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'sizes' => Packs\Recurrence\Size::class,
            ],
        ], $options);
    }

    public static function timeDial(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
            ],
        ], $options);
    }

    public static function kanban(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
            ],
        ], $options);
    }

    public static function sheets(array $options = []): array
    {
        return self::mix([
            'default' => [
                'height' => '36rem',
                // The sign prices are written with, unless a sheet is given its own.
                'currency' => '$',
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
            ],
        ], $options);
    }

    public static function slides(array $options = []): array
    {
        return self::mix([
            'default' => [
                'height' => '42rem',
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
            ],
        ], $options);
    }

    public static function eventCalendar(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
                'size' => Size::MD->value,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
                'sizes' => Packs\EventCalendar\Size::class,
            ],
        ], $options);
    }

    public static function imageGallery(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
            ],
        ], $options);
    }

    public static function command(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
            ],
        ], $options);
    }

    public static function spotlight(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
            ],
        ], $options);
    }

    public static function composer(array $options = []): array
    {
        return self::mix([
            'default' => [
                'rounded' => self::GLOBAL,
                'shadow' => self::GLOBAL,
            ],
            'packs' => [
                'rounders' => Packs\Rounded::class,
                'shadows' => Packs\Shadow::class,
            ],
        ], $options);
    }

    protected static function mix(array $default, array $options): array
    {
        foreach ($options as $key => $value) {
            if (is_array($value) && isset($default[$key]) && is_array($default[$key])) {
                $default[$key] = self::mix($default[$key], $value);
            } else {
                $default[$key] = $value;
            }
        }

        return $default;
    }
}
