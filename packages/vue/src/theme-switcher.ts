import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref, shallowRef, useId, watch, type ComputedRef, type PropType, type ShallowRef, type VNode } from 'vue';
import { themeIconVariant, type ThemeIconName } from '../../shared/src/icons';
import { createPullCord } from '../../shared/src/pullcord';
import { UNREAD, themeMarks, themeStore, type ThemeState, type ThemeStore } from '../../shared/src/theme';
import {
    PULLCORD,
    PULLCORD_DROP,
    PULLCORD_EMBEDDED,
    PULLCORD_INK,
    PULLCORD_INNER,
    PULLCORD_REST_PATH,
    THEME_INLINE,
    THEME_INLINE_BUTTON,
    THEME_ITEM_CHOSEN,
    THEME_STACKED,
    THEME_STACKED_ACTIVE,
    THEME_STACKED_BUTTON,
    THEME_SWITCHER,
    THEME_TRIGGER,
    THEME_TRIGGER_DARK,
    THEME_TRIGGER_LIGHT,
    pullCordSettings,
    themeAnimationAttribute,
    themeSwitcherVariant,
} from '../../shared/src/theme-switcher';
import { cx, naturalIconSize, phpTruthy } from '../../shared/src/utils';
import { Button } from './button';
import { ButtonGroup } from './groups';
import { iconNode, sizedIcon, type Icon } from './icon';
import { ThemeIcon } from './icons';
import { Dropdown, DropdownItem } from './menus';
import { useNeuraKit } from './provider';

/**
 * The page's theme in Vue: light, dark or system, as the kit's `$theme` keeps it
 * (shared/src/theme.ts), with `store` to change it and its transition's defaults. Called in a
 * component's setup: the page is read once it is mounted, and drawn on <html>; before that (on
 * the server, and while hydrating) the state is `UNREAD`, as Blade's markup is before Alpine runs.
 */
export function useTheme(): { state: ShallowRef<ThemeState>; marks: ComputedRef<ReturnType<typeof themeMarks>>; store: ThemeStore } {
    const store = themeStore();
    const state = shallowRef<ThemeState>(UNREAD);
    let stop: (() => void) | null = null;
    onMounted(() => {
        store.install();
        state.value = store.state();
        stop = store.subscribe(() => (state.value = store.state()));
    });
    onBeforeUnmount(() => stop?.());

    return { state, marks: computed(() => themeMarks(state.value)), store };
}

const HIDDEN = { display: 'none' };

/** An icon the app gave, or the Heroicon the view names by default, in its variant. */
function iconOf(given: Icon | undefined | null, name: ThemeIconName, variant: unknown): Icon {
    const drawn = themeIconVariant(variant);

    return sizedIcon(given !== undefined && given !== null && given !== '' ? given : h(ThemeIcon, { name, variant: drawn }), naturalIconSize(drawn));
}

const iconProp = { type: [Object, Function, String] as PropType<Icon>, default: undefined };
const looseNumber = { type: [Number, String] as PropType<number | string | null>, default: undefined };

/**
 * <neura::theme-switcher> in Vue, drawn as its Blade views draw it: a dropdown of light, dark
 * and system, three buttons side by side (stacked), one button that turns the page over
 * (inline), or a cord hung from the top of the page (pullcord). Each sets the page's theme
 * (useTheme), through the kit's transition from what was pressed. Its attributes reach its
 * root, where Blade drops them.
 */
export const ThemeSwitcher = defineComponent({
    name: 'NeuraThemeSwitcher',
    props: {
        /** dropdown (the default), stacked, inline or pullcord. */
        variant: { type: String as PropType<'dropdown' | 'stacked' | 'inline' | 'pullcord' | (string & {}) | null>, default: undefined },
        /** The icons, from any set; Heroicons' moon, sun and computer-desktop by default. */
        darkIcon: iconProp,
        lightIcon: iconProp,
        systemIcon: iconProp,
        /** The default icons' Heroicons variant: mini (the default), outline, solid or micro. The inline toggle's are outline. */
        iconVariant: { type: String, default: 'mini' },
        /** The page's transition: circle (the default), blur-circle, qr-scan, polygon, polygon-gradient, gif or none. Not the cord's. */
        animation: { type: String as PropType<string | null>, default: undefined },
        /** The cord: its knob's name (Pull the cord); its drop-in left out; its physics; inside its parent (absolute) rather than the page (fixed). */
        ariaLabel: { type: String as PropType<string | null>, default: undefined },
        noEntrance: { type: Boolean, default: false },
        gravity: looseNumber,
        damping: looseNumber,
        iterations: looseNumber,
        stretchMax: looseNumber,
        embedded: { type: Boolean, default: false },
    },
    setup(props) {
        // The page's theme drawn on <html> once a switcher is on it, whatever it draws: Blade's
        // `$theme` draws it on every page.
        const kit = useNeuraKit();
        onMounted(() => themeStore().install());

        return () => {
            const drawn = themeSwitcherVariant(props.variant);
            if (drawn === 'pullcord') {
                const { ariaLabel, noEntrance, gravity, damping, iterations, stretchMax } = props;

                return h(PullCordSwitcher, { embedded: props.embedded, settings: pullCordSettings({ ariaLabel, noEntrance, gravity, damping, iterations, stretchMax }, kit.value.t) });
            }

            return h('div', { class: THEME_SWITCHER, 'data-nk-theme-animation': themeAnimationAttribute(props.animation) }, [
                h('span', { class: 'sr-only' }, kit.value.t('theme', {}, 'Theme')),
                h('div', null, drawn === null ? [] : [h(Variant, { variant: drawn, darkIcon: props.darkIcon, lightIcon: props.lightIcon, systemIcon: props.systemIcon, iconVariant: props.iconVariant })]),
            ]);
        };
    },
});

const Variant = defineComponent({
    name: 'NeuraThemeSwitcherVariant',
    props: {
        variant: { type: String as PropType<'dropdown' | 'stacked' | 'inline'>, required: true },
        darkIcon: iconProp,
        lightIcon: iconProp,
        systemIcon: iconProp,
        iconVariant: { type: String, default: 'mini' },
    },
    setup(props) {
        const kit = useNeuraKit();
        const { state, marks, store } = useTheme();

        return () => {
            const { t } = kit.value;
            const theme = marks.value;
            const read = state.value.stored !== null;
            const dark = iconOf(props.darkIcon, 'moon', props.iconVariant);
            const light = iconOf(props.lightIcon, 'sun', props.iconVariant);
            const system = iconOf(props.systemIcon, 'computer-desktop', props.iconVariant);

            if (props.variant === 'inline') {
                // Its buttons are outline, whatever the variant: the view gives them iconVariant twice.
                const pair = [
                    { icon: iconOf(props.lightIcon, 'sun', 'outline'), shown: theme.isResolvedToLight, label: t('activateLightTheme') },
                    { icon: iconOf(props.darkIcon, 'moon', 'outline'), shown: theme.isResolvedToDark, label: t('activateDarkTheme') },
                ];

                return h(
                    'div',
                    { class: THEME_INLINE },
                    pair.map(({ icon, shown, label }) =>
                        h(Button, {
                            icon,
                            variant: 'none',
                            class: THEME_INLINE_BUTTON,
                            style: shown ? undefined : HIDDEN,
                            role: 'button',
                            'aria-pressed': read ? String(shown) : 'true',
                            'aria-label': label,
                            onClick: (event: MouseEvent) => store.toggle(event.currentTarget as HTMLElement),
                        }),
                    ),
                );
            }

            const choices = [
                { icon: light, chosen: theme.isLight, label: t('activateLightTheme'), choose: store.setLight, text: 'light' },
                { icon: dark, chosen: theme.isDark, label: t('activateDarkTheme'), choose: store.setDark, text: 'dark' },
                { icon: system, chosen: theme.isSystem, label: t('activateSystemTheme'), choose: store.setSystem, text: 'system' },
            ];

            if (props.variant === 'stacked') {
                return h(ButtonGroup, { class: THEME_STACKED }, () =>
                    choices.map(({ icon, chosen, label, choose }) =>
                        h(Button, {
                            icon,
                            variant: 'soft',
                            class: cx(THEME_STACKED_BUTTON, chosen && THEME_STACKED_ACTIVE),
                            role: 'button',
                            'aria-pressed': read ? String(chosen) : undefined,
                            'aria-label': label,
                            onClick: (event: MouseEvent) => choose(event.currentTarget as HTMLElement),
                        }),
                    ),
                );
            }

            return h(
                Dropdown,
                { buttonProps: { class: THEME_TRIGGER, role: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-label': t('theme', {}, 'Theme') } },
                {
                    button: () => [iconNode(dark, undefined, THEME_TRIGGER_DARK, 'icon'), iconNode(light, undefined, THEME_TRIGGER_LIGHT, 'icon')],
                    // Each item chooses, then closes the menu (the view's `close()`).
                    menu: ({ close }: { close: () => void }) =>
                        choices.map(({ icon, chosen, choose, text }) =>
                            h(
                                DropdownItem,
                                {
                                    icon,
                                    class: chosen ? THEME_ITEM_CHOSEN : undefined,
                                    onClick: (event: MouseEvent) => {
                                        choose(event.currentTarget as HTMLElement);
                                        close();
                                    },
                                },
                                () => text,
                            ),
                        ),
                },
            );
        };
    },
});

/** The cord (variants/pullcord.blade.php): its rope and knob drawn by the engine (shared/src/pullcord.ts). */
const PullCordSwitcher = defineComponent({
    name: 'NeuraPullCord',
    props: {
        settings: { type: Object as PropType<ReturnType<typeof pullCordSettings>>, required: true },
        embedded: { type: Boolean, default: false },
    },
    setup(props) {
        const id = 'pc' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
        const dropping = ref(false);
        const pulled = ref<boolean | null>(null);
        const root = ref<HTMLElement | null>(null);
        const inner = ref<HTMLElement | null>(null);
        const path = ref<SVGPathElement | null>(null);
        const group = ref<SVGGElement | null>(null);
        const knob = ref<HTMLElement | null>(null);
        const shape = computed(() => {
            const { ariaLabel: _label, ...physics } = props.settings;

            return JSON.stringify(physics);
        });
        let stop: (() => void) | null = null;
        // The view reads its settings once, at init; here a new setting starts the cord again.
        const start = () => {
            stop?.();
            const store = themeStore();
            store.install();
            const engine = createPullCord(
                JSON.parse(shape.value),
                {
                    root: () => root.value,
                    inner: () => inner.value,
                    path: () => path.value,
                    knobGroup: () => group.value,
                    knob: () => knob.value,
                    dropping: (on) => (dropping.value = on),
                    pulled: (on) => (pulled.value = on),
                },
                store,
            );
            engine.start();
            stop = () => engine.stop();
        };
        onMounted(start);
        watch(shape, start);
        onBeforeUnmount(() => stop?.());

        return (): VNode => {
            const label = props.settings.ariaLabel;

            return h('div', { ref: root, class: cx(PULLCORD, phpTruthy(props.embedded) && PULLCORD_EMBEDDED), 'data-nk-pullcord': '', 'data-slot': 'pullcord' }, [
                h('div', { ref: inner, class: cx(PULLCORD_INNER, dropping.value && PULLCORD_DROP) }, [
                    h('svg', { viewBox: '0 0 64 340', width: '64', height: '340', 'aria-hidden': 'true', class: 'nk-pullcord-svg' }, [
                        h('defs', null, [
                            h('linearGradient', { id: `nk-pc-knob-${id}`, x1: '0', y1: '0', x2: '0', y2: '1' }, [h('stop', { offset: '0%', 'stop-color': '#ffffff' }), h('stop', { offset: '100%', 'stop-color': '#e7e7ec' })]),
                            h('filter', { id: `nk-pc-knob-sh-${id}`, x: '-70%', y: '-70%', width: '240%', height: '240%' }, [h('feDropShadow', { dx: '0', dy: '1.4', stdDeviation: '1.5', 'flood-color': 'rgba(0,0,0,0.32)' })]),
                        ]),
                        h('path', { ref: path, d: PULLCORD_REST_PATH, stroke: PULLCORD_INK, 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none', 'vector-effect': 'non-scaling-stroke' }),
                        h('g', { ref: group }, [
                            h('g', { filter: `url(#nk-pc-knob-sh-${id})` }, [h('circle', { cx: '32', cy: '176', r: '6.5', fill: `url(#nk-pc-knob-${id})`, stroke: 'rgba(0,0,0,0.10)', 'stroke-width': '0.5' })]),
                        ]),
                    ]),
                    h('button', { type: 'button', class: 'nk-pullcord-knob', ref: knob, 'aria-label': label, 'aria-pressed': pulled.value === null ? undefined : String(pulled.value), title: label }),
                ]),
            ]);
        };
    },
});
