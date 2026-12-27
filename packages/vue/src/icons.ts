import { defineComponent, h, type PropType } from 'vue';
import { ARROWS_MINI_PATHS, CHEVRON_DOWN_MICRO_PATH, CHEVRON_MINI_PATHS, ELLIPSIS_MINI_PATHS, FUNNEL_PATHS, OUTLINE_PATHS, type OutlineIconName, PLUS_MINI_PATH, THEME_ICON_PATHS, THEME_ICON_SIZES, type ThemeIconName, type ThemeIconVariant, X_MARK_PATH, SPARKLES_SOLID_PATHS, PENCIL_SQUARE_MICRO_PATHS, X_MARK_MICRO_PATH } from '../../shared/src/icons';
import { CHECK_MICRO_PATH } from '../../shared/src/choice';

/** The icons the components draw (shared/src/icons.ts); apps pass their own to buttons. */

/** A Heroicons outline icon, by name. */
export const OutlineIcon = defineComponent({
    name: 'NeuraOutlineIcon',
    props: { name: { type: String as PropType<OutlineIconName>, required: true } },
    setup(props) {
        return () =>
            h(
                'svg',
                { xmlns: 'http://www.w3.org/2000/svg', width: '24', height: '24', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'aria-hidden': 'true' },
                ([] as string[]).concat(OUTLINE_PATHS[props.name]).map((d) => h('path', { d, 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })),
            );
    },
});

/** Heroicons mini x-mark: what <neura::button icon="x-mark" size="sm"> draws. */
export const XMarkIcon = defineComponent({
    name: 'NeuraXMarkIcon',
    setup() {
        return () =>
            h('svg', { xmlns: 'http://www.w3.org/2000/svg', width: '20', height: '20', viewBox: '0 0 20 20', fill: 'currentColor', 'aria-hidden': 'true' }, [
                h('path', { d: X_MARK_PATH }),
            ]);
    },
});

/** Heroicons mini plus: what <neura::button icon="plus" size="sm"> draws. */
export const PlusMiniIcon = defineComponent({
    name: 'NeuraPlusMiniIcon',
    setup() {
        return () =>
            h('svg', { xmlns: 'http://www.w3.org/2000/svg', width: '20', height: '20', viewBox: '0 0 20 20', fill: 'currentColor', 'aria-hidden': 'true' }, [
                h('path', { d: PLUS_MINI_PATH }),
            ]);
    },
});

/** Heroicons mini chevrons: what <neura::button icon="chevron-left" size="sm"> draws. */
export const ChevronMiniIcon = defineComponent({
    name: 'NeuraChevronMiniIcon',
    props: { to: { type: String as PropType<'left' | 'right'>, required: true } },
    setup(props) {
        return () =>
            h('svg', { xmlns: 'http://www.w3.org/2000/svg', width: '20', height: '20', viewBox: '0 0 20 20', fill: 'currentColor', 'aria-hidden': 'true' }, [
                h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: CHEVRON_MINI_PATHS[props.to] }),
            ]);
    },
});

/** Heroicons mini arrows: what <neura::button icon="arrows-pointing-out" size="sm"> draws. */
export const ArrowsMiniIcon = defineComponent({
    name: 'NeuraArrowsMiniIcon',
    props: { to: { type: String as PropType<'in' | 'out'>, required: true } },
    setup(props) {
        return () =>
            h('svg', { xmlns: 'http://www.w3.org/2000/svg', width: '20', height: '20', viewBox: '0 0 20 20', fill: 'currentColor', 'aria-hidden': 'true' }, ARROWS_MINI_PATHS[props.to].map((d) => h('path', { key: d, d })));
    },
});

/** Heroicons micro chevron down: what <neura::icon name="chevron-down" variant="micro"> draws. */
export const ChevronDownMicroIcon = defineComponent({
    name: 'NeuraChevronDownMicroIcon',
    setup() {
        return () =>
            h('svg', { xmlns: 'http://www.w3.org/2000/svg', width: '16', height: '16', viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': 'true' }, [
                h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: CHEVRON_DOWN_MICRO_PATH }),
            ]);
    },
});

/** The theme switcher's moon, sun and screen, in the Heroicons variant it is given. */
export const ThemeIcon = defineComponent({
    name: 'NeuraThemeIcon',
    props: {
        name: { type: String as PropType<ThemeIconName>, required: true },
        variant: { type: String as PropType<ThemeIconVariant>, required: true },
    },
    setup(props) {
        return () => {
            const size = String(THEME_ICON_SIZES[props.variant]);
            const outline = props.variant === 'outline';
            const look = outline ? { fill: 'none', stroke: 'currentColor' } : { fill: 'currentColor' };

            return h(
                'svg',
                { xmlns: 'http://www.w3.org/2000/svg', width: size, height: size, viewBox: `0 0 ${size} ${size}`, ...look, 'aria-hidden': 'true' },
                THEME_ICON_PATHS[props.variant][props.name].map((path) =>
                    typeof path !== 'string'
                        ? h('path', { d: path.d, 'fill-rule': 'evenodd', 'clip-rule': 'evenodd' })
                        : outline
                          ? h('path', { d: path, 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })
                          : h('path', { d: path }),
                ),
            );
        };
    },
});

/** Heroicons mini ellipsis: what <neura::icon name="ellipsis-horizontal" variant="mini"> draws. */
export const EllipsisMiniIcon = defineComponent({
    name: 'NeuraEllipsisMiniIcon',
    setup() {
        return () =>
            h(
                'svg',
                { xmlns: 'http://www.w3.org/2000/svg', width: '20', height: '20', viewBox: '0 0 20 20', fill: 'currentColor', 'aria-hidden': 'true' },
                ELLIPSIS_MINI_PATHS.map((d) => h('path', { d })),
            );
    },
});

/** Heroicons solid sparkles: what <neura::icon name="sparkles" variant="solid"> draws. */
export const SparklesSolidIcon = defineComponent({
    name: 'NeuraSparklesSolidIcon',
    setup() {
        return () =>
            h(
                'svg',
                { xmlns: 'http://www.w3.org/2000/svg', width: '24', height: '24', viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true' },
                SPARKLES_SOLID_PATHS.map((d) => h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d })),
            );
    },
});

/** Heroicons micro check, cross and pencil: what the table's views draw with <neura::icon variant="micro">. */
export const MicroIcon = defineComponent({
    name: 'NeuraMicroIcon',
    props: { name: { type: String as PropType<'check' | 'x-mark' | 'pencil-square'>, required: true } },
    setup(props) {
        return () =>
            h(
                'svg',
                { xmlns: 'http://www.w3.org/2000/svg', width: '16', height: '16', viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': 'true' },
                props.name === 'check' ? [h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: CHECK_MICRO_PATH })] : (props.name === 'x-mark' ? [X_MARK_MICRO_PATH] : PENCIL_SQUARE_MICRO_PATHS).map((d) => h('path', { d })),
            );
    },
});

/** The funnel of a button, in the Heroicons variant its size draws (micro, mini or outline). */
export const FunnelIcon = defineComponent({
    name: 'NeuraFunnelIcon',
    props: { variant: { type: String as PropType<keyof typeof FUNNEL_PATHS>, required: true } },
    setup(props) {
        return () => {
            const size = String({ micro: 16, mini: 20, outline: 24 }[props.variant]);
            const outline = props.variant === 'outline';

            return h(
                'svg',
                { xmlns: 'http://www.w3.org/2000/svg', width: size, height: size, viewBox: `0 0 ${size} ${size}`, ...(outline ? { fill: 'none', stroke: 'currentColor' } : { fill: 'currentColor' }), 'aria-hidden': 'true' },
                [
                    h('path', {
                        d: FUNNEL_PATHS[props.variant],
                        ...(outline ? { 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } : props.variant === 'mini' ? { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd' } : {}),
                    }),
                ],
            );
        };
    },
});
