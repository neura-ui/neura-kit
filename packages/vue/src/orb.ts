import { computed, defineComponent, h, normalizeClass, normalizeStyle, onBeforeUnmount, onMounted, ref, watch, type PropType, type StyleValue } from 'vue';
import {
    ORB_CANVAS,
    ORB_CSS,
    ORB_FAMILY_CLASS,
    ORB_NODE_CLASS,
    orbNodeStyle,
    orbSettings,
    startOrbCanvas,
    type CanvasOrbSettings,
    type CssOrbSettings,
} from '../../shared/src/orb';
import { PRELOADER_GLYPH, PRELOADER_LEAVE, PRELOADER_TEXT, createPreloader, preloaderSettings } from '../../shared/src/preloader';
import { transitionClasses } from '../../shared/src/presence';
import { cx } from '../../shared/src/utils';
import { Brand } from './blocks';
import { usePresence } from './presence';
import { useNeuraKit } from './provider';
import { Spinner } from './spinner';
import { Text } from './typography';

const text = [String, Number] as PropType<string | number | null>;

/** The view's style, then the page's: as `$attributes->merge(['style' => …])` writes both. */
const withStyle = (own: string, given: unknown) => [own, normalizeStyle(given as StyleValue) ?? ''] as StyleValue;

const CanvasOrb = defineComponent({
    name: 'NeuraOrbCanvas',
    inheritAttrs: false,
    props: { settings: { type: Object as PropType<CanvasOrbSettings>, required: true } },
    setup(props, { attrs }) {
        const canvas = ref<HTMLCanvasElement | null>(null);
        let stop: (() => void) | null = null;
        const start = () => {
            stop?.();
            stop = canvas.value ? startOrbCanvas(canvas.value, { mode: props.settings.mode, speed: props.settings.speed }) : null;
        };
        // init() and destroy(): drawn from the first frame on, its frames stopped when it goes.
        onMounted(start);
        // Each source on its own: a new colour or size (new settings) does not start it again.
        watch([() => props.settings.mode, () => props.settings.speed], start);
        onBeforeUnmount(() => stop?.());

        // The view writes its own attributes first: those win over the page's, the class and style merged.
        return () =>
            h('canvas', {
                'aria-hidden': 'true',
                ...attrs,
                ref: canvas,
                'data-slot': 'orb',
                'data-engine': 'canvas',
                'data-nk-orb': '',
                'data-state': props.settings.state,
                class: cx(ORB_CANVAS, props.settings.colorClass, normalizeClass(attrs.class)),
                style: withStyle(props.settings.style, attrs.style),
            });
    },
});

const CssOrb = defineComponent({
    name: 'NeuraOrbCss',
    inheritAttrs: false,
    props: { settings: { type: Object as PropType<CssOrbSettings>, required: true } },
    setup(props, { attrs }) {
        return () => {
            const { family, nodes, variant, size, scale, pill, text: name, colorClass } = props.settings;
            const glyph = h(
                'span',
                { class: 'nk-orb-glyph', ...(pill ? { 'aria-hidden': 'true' } : { role: 'img', 'aria-label': name }), style: `width: ${size}px; height: ${size}px; --orb-k: ${scale};` },
                [
                    family === 'lens'
                        ? h('span', { class: 'nk-orb-lens', 'data-variant': variant }, [
                              h('span', { class: 'nk-orb-shape nk-orb-shape-a' }),
                              h('span', { class: 'nk-orb-shape nk-orb-shape-b' }),
                              h('span', { class: 'nk-orb-shape nk-orb-shape-c' }),
                              variant === 'B1' ? h('span', { class: 'nk-orb-shape nk-orb-shape-d' }) : null,
                          ])
                        : h(
                              'span',
                              { class: ORB_FAMILY_CLASS[family], 'data-variant': variant },
                              nodes.map((node) =>
                                  h('span', {
                                      key: String(node.key),
                                      class: ORB_NODE_CLASS[family],
                                      'data-still': 'still' in node && node.still ? '' : undefined,
                                      'data-mid': 'mid' in node && node.mid ? '' : undefined,
                                      style: orbNodeStyle(family, node),
                                  }),
                              ),
                          ),
                ],
            );

            return h('span', { 'data-slot': 'orb', 'data-engine': 'css', 'data-variant': variant, 'data-pill': pill ? '' : undefined, ...attrs, class: cx(ORB_CSS, colorClass, normalizeClass(attrs.class)) }, [
                glyph,
                pill ? h('span', { class: 'nk-orb-pill-label' }, name) : null,
            ]);
        };
    },
});

/**
 * <neura::orb> in Vue: an animated "thinking" orb. With no `variant`, dots drawn on a canvas in
 * one of six geometries (the kit's own, orb-modes.ts), in the text colour; with a variant, the
 * CSS orb, its nodes placed as OrbCssGeometry places them.
 */
export const Orb = defineComponent({
    name: 'NeuraOrb',
    inheritAttrs: false,
    props: {
        /** The canvas orb's state: working, searching (the default), solving, listening, composing or shaping. */
        state: { type: String, default: undefined },
        /** A CSS orb (S1–S5, B1–B5, C1–C5, G1–G5, M1–M5) in place of the canvas. */
        variant: { type: String, default: undefined },
        /** In px: 64 for the canvas, 20 for the CSS orb. */
        size: { type: text, default: undefined },
        /** The canvas orb's speed (1). */
        speed: { type: text, default: undefined },
        /** foreground (the default), muted, primary, secondary, success, warning, danger, info, white, black or current. */
        color: { type: String, default: undefined },
        /** The CSS orb's name ("Thinking…" for S1, and so on). */
        label: { type: text, default: undefined },
        /** The CSS orb with its label beside it. */
        pill: { type: [Boolean, String], default: false },
    },
    setup(props, { attrs }) {
        const kit = useNeuraKit();
        const settings = computed(() => orbSettings({ ...props }, kit.value.config));

        return () => (settings.value.engine === 'css' ? h(CssOrb, { ...attrs, settings: settings.value }) : h(CanvasOrb, { ...attrs, settings: settings.value }));
    },
});

/**
 * <neura::preloader> in Vue: the page's boot overlay, shown at once and faded out once the page
 * is read, as its Blade view and script do. `window.NeuraKitPreloader.hide()` and `.show()`
 * drive it, as on a Blade page.
 */
export const Preloader = defineComponent({
    name: 'NeuraPreloader',
    inheritAttrs: false,
    props: {
        /** Under the mark or the indicator: the kit's "Loading…" by default; "" for none. */
        label: { type: text, default: undefined },
        /** mark (the default), orb, spinner, or none. */
        indicator: { type: String, default: undefined },
        /** The orb's state (working) and size (72). */
        orbState: { type: String, default: undefined },
        orbSize: { type: text, default: undefined },
        /** The spinner's variant (ring). */
        spinnerVariant: { type: String, default: undefined },
        /** In the mark: the logo (or one per theme) and the brand's name; beside the orb or spinner, the brand. */
        logo: { type: String, default: undefined },
        logoLight: { type: String, default: undefined },
        logoDark: { type: String, default: undefined },
        brand: { type: String, default: undefined },
        /** Hide once the page is read (true), after `minDuration` ms at least (400). */
        autoHide: { type: [Boolean, String], default: undefined },
        minDuration: { type: text, default: undefined },
        /** The overlay's z-index (100). */
        zIndex: { type: text, default: undefined },
        /** Over the whole page (true), leaving it once hidden; or in its place, hidden but kept. */
        overlay: { type: [Boolean, String], default: undefined },
    },
    setup(props, { attrs, slots }) {
        const kit = useNeuraKit();
        const settings = computed(() => preloaderSettings({ ...props }, kit.value.config, kit.value.t('loading')));
        const root = ref<HTMLElement | null>(null);
        const visible = ref(true);
        const removed = ref(false);
        // `hold`: x-show's frames, as Alpine plays them here (no enter classes, a fade out): shown
        // again the frame after, and the fade's "to" classes two frames after its first ones.
        const { mounted, stage } = usePresence(() => visible.value, root, false, true, true);
        let machine: ReturnType<typeof createPreloader> | null = null;
        const start = () => {
            machine?.stop();
            const { autoHide, minDuration, overlay } = settings.value;
            machine = createPreloader({ autoHide, minDuration, remove: overlay }, { el: () => root.value, visible: (on) => (visible.value = on), removed: () => (removed.value = true) });
            machine.start();
        };
        onMounted(start);
        // Each source on its own: a new label or look (new settings) keeps the controller.
        watch([() => settings.value.autoHide, () => settings.value.minDuration, () => settings.value.overlay], start);
        onBeforeUnmount(() => machine?.stop());

        return () => {
            if (removed.value) return null;
            const s = settings.value;
            const label = s.label;
            const body =
                s.indicator === 'mark'
                    ? [
                          h('div', { class: 'nk-preloader-scene' }, [
                              h('div', { class: 'nk-preloader-stage' }, [
                                  h('span', { class: 'nk-preloader-glow', 'aria-hidden': 'true' }),
                                  h('svg', { class: 'nk-preloader-orbits', viewBox: '0 0 160 160', fill: 'none', 'aria-hidden': 'true' }, [
                                      h('circle', { class: 'nk-preloader-ring', cx: '80', cy: '80', r: '74' }),
                                      h('circle', { class: 'nk-preloader-ring nk-preloader-ring--dashed', cx: '80', cy: '80', r: '62' }),
                                      h('circle', { class: 'nk-preloader-arc', cx: '80', cy: '80', r: '74', pathLength: '100' }),
                                      h('circle', { class: 'nk-preloader-arc nk-preloader-arc--reverse', cx: '80', cy: '80', r: '62', pathLength: '100' }),
                                      h('g', { class: 'nk-preloader-bead' }, [h('circle', { cx: '80', cy: '6', r: '2.35' })]),
                                      h('g', { class: 'nk-preloader-bead nk-preloader-bead--slow' }, [h('circle', { cx: '142', cy: '80', r: '1.6' })]),
                                  ]),
                                  h(
                                      'div',
                                      { class: 'nk-preloader-mark' },
                                      s.markLight || s.markDark
                                          ? [
                                                s.markLight ? h('img', { src: String(s.markLight), alt: '', class: 'nk-preloader-logo dark:hidden', width: '48', height: '49' }) : null,
                                                s.markDark ? h('img', { src: String(s.markDark), alt: '', class: 'nk-preloader-logo hidden dark:block', width: '48', height: '49' }) : null,
                                            ]
                                          : [h('svg', { class: 'nk-preloader-glyph', viewBox: '0 0 64 68', fill: 'none', 'aria-hidden': 'true' }, PRELOADER_GLYPH.map((d) => h('path', { pathLength: '100', d })))],
                                  ),
                              ]),
                              s.brand !== null ? h('p', { class: 'nk-preloader-word' }, s.brand) : null,
                              h('span', { class: 'nk-preloader-bar', 'aria-hidden': 'true' }, [h('span')]),
                              label !== null ? h('p', { class: 'nk-preloader-label' }, label) : null,
                          ]),
                      ]
                    : [
                          s.hasBrand ? h('div', { class: 'shrink-0' }, [h(Brand, { name: props.brand ?? '', logo: props.logo, logoLight: props.logoLight, logoDark: props.logoDark, class: 'justify-center' })]) : null,
                          h('div', { class: 'flex flex-col items-center gap-4' }, [
                              s.indicator === 'orb' ? h(Orb, { state: s.orbState, size: s.orbSize, color: 'muted' }) : s.indicator === 'spinner' ? h(Spinner, { variant: s.spinnerVariant as never, size: 'xl', color: 'primary' }) : null,
                              label !== null ? h(Text, { size: 'sm', class: PRELOADER_TEXT }, () => label) : null,
                          ]),
                      ];

            return h(
                'div',
                {
                    'data-slot': 'preloader',
                    'data-nk-preloader': '',
                    'data-indicator': s.indicator,
                    role: 'status',
                    'aria-live': 'polite',
                    'aria-busy': 'true',
                    ...attrs,
                    ref: root,
                    class: cx(s.shellClass, normalizeClass(attrs.class), transitionClasses(stage.value, PRELOADER_LEAVE)),
                    style: [s.style ?? '', normalizeStyle(attrs.style as StyleValue) ?? '', mounted.value ? '' : 'display: none;'] as StyleValue,
                },
                [...body, slots.default?.()],
            );
        };
    },
});
