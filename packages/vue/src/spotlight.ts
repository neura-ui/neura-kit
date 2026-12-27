import {
    computed,
    defineComponent,
    h,
    inject,
    markRaw,
    onBeforeUnmount,
    onMounted,
    onUpdated,
    provide,
    ref,
    shallowRef,
    toRaw,
    type Component,
    type ComputedRef,
    type InjectionKey,
    type PropType,
} from 'vue';
import { alpineTransitionStyle, type Stage } from '../../shared/src/presence';
import {
    SPOTLIGHT_AREA_CLASS,
    SPOTLIGHT_ARROW_KEY_CLASS,
    SPOTLIGHT_BACKDROP_CLASS,
    SPOTLIGHT_BADGE_CLASS,
    SPOTLIGHT_CARET_CLASS,
    SPOTLIGHT_CLASS,
    SPOTLIGHT_CLOSE_CLASS,
    SPOTLIGHT_CROSS,
    SPOTLIGHT_ENTER_CLASS,
    SPOTLIGHT_ESC_CLASS,
    SPOTLIGHT_HEADER_CLASS,
    SPOTLIGHT_ICONS_CLASS,
    SPOTLIGHT_ICON_CLASS,
    SPOTLIGHT_INPUT_CLASS,
    SPOTLIGHT_KEY_CLASS,
    SPOTLIGHT_MODES,
    SPOTLIGHT_PANEL_CLASS,
    SPOTLIGHT_PHONE_ICON_CLASS,
    SPOTLIGHT_POP,
    SPOTLIGHT_PROSE_CLASS,
    SPOTLIGHT_RISE,
    SPOTLIGHT_SHORTCUT_CLASS,
    SPOTLIGHT_SPARK_CLASS,
    SPOTLIGHT_TABS_CLASS,
    SPOTLIGHT_TOOLS_CLASS,
    createSpotlight,
    spotlightAnswer,
    spotlightBoxClass,
    spotlightIcon,
    spotlightModes,
    spotlightRow,
    spotlightTabClass,
    type SpotlightActionEvent as ActionEvent,
    type SpotlightApi as Api,
    type SpotlightCommand as Command,
    type SpotlightEngine,
    type SpotlightMode,
    type SpotlightOptions,
    type SpotlightResult as Result,
    type SpotlightSize,
} from '../../shared/src/spotlight';
import type { OutlineIconName } from '../../shared/src/icons';
import { IconStack } from './avatar';
import { OutlineIcon, SparklesSolidIcon } from './icons';
import { FADE, transitionClasses, usePresence } from './presence';
import { useNeuraKit } from './provider';
import { Spinner } from './spinner';
import { cx } from './utils';

export type { SpotlightAction, SpotlightActionType, SpotlightAnswer, SpotlightAskContext, SpotlightMessage, SpotlightMode, SpotlightOpenOptions, SpotlightParams, SpotlightSize } from '../../shared/src/spotlight';
export type SpotlightResult = Result<Component>;
export type SpotlightCommand = Command<Component>;
export type SpotlightActionEvent = ActionEvent<Component>;

export interface SpotlightHandle extends Api {
    isOpen: ComputedRef<boolean>;
    /** The mode it is in, or was in last. */
    mode: ComputedRef<SpotlightMode>;
}

type Engine = SpotlightEngine<Component>;
type Options = SpotlightOptions<Component>;

const SpotlightKey: InjectionKey<SpotlightHandle> = Symbol('neura-kit-spotlight');

/** Opens and closes the spotlight of the <SpotlightProvider> above, and says if it is open. */
export function useSpotlight(): SpotlightHandle {
    const spotlight = inject(SpotlightKey, null);
    if (!spotlight) throw new Error('useSpotlight() needs a <SpotlightProvider> above it.');

    return spotlight;
}

const hidden = (shown: boolean) => (shown ? undefined : { display: 'none' });

/** A bare x-transition's styles, display none while it is out of the page. */
const scaled = (mounted: boolean, stage: Stage) => (mounted ? (alpineTransitionStyle(stage) ?? {}) : { ...alpineTransitionStyle(stage), display: 'none' });

/** The icon of a mode, in the field: it comes in, and goes at once. */
const ModeIcon = defineComponent({
    name: 'NeuraSpotlightModeIcon',
    props: { name: { type: String as PropType<OutlineIconName>, required: true }, shown: { type: Boolean, required: true } },
    setup(props) {
        const el = ref<HTMLElement | null>(null);
        const { mounted, stage } = usePresence(() => props.shown, el, false, false, true);

        return () => h('div', { ref: el, class: cx(SPOTLIGHT_ICON_CLASS, transitionClasses(stage.value, SPOTLIGHT_POP)), style: hidden(mounted.value) }, [h(OutlineIcon, { name: props.name, 'data-slot': 'icon', class: 'size-5' })]);
    },
});

const ResultRow = defineComponent({
    name: 'NeuraSpotlightResult',
    props: {
        engine: { type: Object as PropType<Engine>, required: true },
        result: { type: Object as PropType<SpotlightResult>, required: true },
        index: { type: Number, required: true },
        on: { type: Boolean, required: true },
    },
    setup(props) {
        const kit = useNeuraKit();
        const mark = ref<HTMLElement | null>(null);
        const { mounted, stage } = usePresence(() => props.on, mark, false, true, true);

        return () => {
            const { engine, result, index, on } = props;
            const look = spotlightRow(kit.value.config, on);
            const { icon } = result;

            return h(
                'li',
                {
                    onClick: (event: MouseEvent) => {
                        event.stopPropagation();
                        engine.choose(result);
                    },
                    onMouseenter: () => engine.select(index),
                    class: look.row,
                    role: 'option',
                    'aria-selected': on,
                },
                [
                    h('div', { class: look.icon }, [
                        typeof icon === 'string' && icon
                            ? h('span', { class: 'size-4', innerHTML: spotlightIcon(icon) })
                            : icon
                              ? h('span', { class: 'size-4' }, [h(toRaw(icon) as Component)])
                              : h(OutlineIcon, { name: 'arrow-right', 'data-slot': 'icon', class: 'size-4' }),
                    ]),
                    h('div', { class: 'flex-1 min-w-0' }, [
                        h('div', { class: 'flex items-center gap-2' }, [h('span', { class: look.title }, result.title), result.badge ? h('span', { class: SPOTLIGHT_BADGE_CLASS }, result.badge) : null]),
                        result.description ? h('p', { class: 'text-xs text-fg-muted truncate mt-0.5' }, result.description) : null,
                    ]),
                    h('div', { class: 'shrink-0 flex items-center gap-2' }, [
                        h('kbd', { class: SPOTLIGHT_SHORTCUT_CLASS, style: hidden(Boolean(result.shortcut)) }, result.shortcut ?? ''),
                        h('kbd', { ref: mark, class: SPOTLIGHT_ENTER_CLASS, style: scaled(mounted.value, stage.value) }, '↵'),
                    ]),
                ],
            );
        };
    },
});

const spark = () => h('div', { class: SPOTLIGHT_SPARK_CLASS }, [h(SparklesSolidIcon, { 'data-slot': 'icon', class: 'size-4 text-white' })]);

const AiResponse = defineComponent({
    name: 'NeuraSpotlightAiResponse',
    props: { query: { type: String, required: true }, aiResponse: { type: String, required: true }, isLoading: { type: Boolean, required: true } },
    setup(props) {
        const kit = useNeuraKit();

        return () => {
            const { query, aiResponse, isLoading } = props;
            const { t } = kit.value;

            return [
                h('div', { class: 'py-12 text-center', style: hidden(!aiResponse && !isLoading && query.length === 0) }, [
                    h('div', { class: 'mx-auto mb-4 flex justify-center' }, [h(IconStack, { size: 'lg', color: 'primary' }, { icon: () => h(OutlineIcon, { name: 'sparkles' }) })]),
                    h('p', { class: 'text-sm font-medium text-neutral-700 dark:text-neutral-300' }, t('askAiAnything', {}, 'Ask AI anything')),
                    h('p', { class: 'text-xs text-neutral-500 dark:text-neutral-400 mt-1' }, t('pressEnterToSend', {}, 'Press Enter to send your question')),
                ]),
                h('div', { class: 'p-6', style: hidden(isLoading && !aiResponse) }, [
                    h('div', { class: 'flex items-start gap-3' }, [
                        spark(),
                        h('div', { class: 'flex-1 pt-1' }, [h(Spinner, { variant: 'ring', size: 'xs' }), h('p', { class: 'text-xs text-neutral-500 mt-2' }, t('aiThinking', {}, 'AI is thinking...'))]),
                    ]),
                ]),
                h('div', { class: 'p-6', style: hidden(Boolean(aiResponse)) }, [
                    h('div', { class: 'flex items-start gap-3' }, [
                        spark(),
                        h(
                            'div',
                            { class: 'flex-1 min-w-0' },
                            isLoading
                                ? [h('div', { key: 'coming', class: `${SPOTLIGHT_PROSE_CLASS} whitespace-pre-wrap` }, aiResponse), h('span', { class: SPOTLIGHT_CARET_CLASS })]
                                : [h('div', { key: 'whole', class: SPOTLIGHT_PROSE_CLASS, innerHTML: spotlightAnswer(aiResponse) })],
                        ),
                    ]),
                ]),
            ];
        };
    },
});

const SpotlightHost = defineComponent({
    name: 'NeuraSpotlight',
    props: {
        engine: { type: Object as PropType<Engine>, required: true },
        modes: { type: Array as PropType<SpotlightMode[]>, required: true },
        placeholders: { type: Object as PropType<Partial<Record<SpotlightMode, string>>>, default: undefined },
        showModes: { type: Boolean, required: true },
        showFooter: { type: Boolean, required: true },
        panelSize: { type: String as PropType<SpotlightSize>, default: undefined },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();
        const { engine } = props;
        const state = shallowRef(engine.state());
        const off = engine.subscribe(() => {
            state.value = engine.state();
        });
        const root = ref<HTMLElement | null>(null);
        const backdrop = ref<HTMLElement | null>(null);
        const panel = ref<HTMLElement | null>(null);
        const input = ref<HTMLInputElement | null>(null);
        const spinner = ref<HTMLElement | null>(null);
        const list = ref<HTMLElement | null>(null);
        const found = ref<HTMLElement | null>(null);
        const answer = ref<HTMLElement | null>(null);
        const fade = usePresence(() => state.value.open, backdrop, false, true, true);
        const rise = usePresence(() => state.value.open, panel, false, true, true);
        const spin = usePresence(() => state.value.loading, spinner, false, true, true);
        const finding = usePresence(() => state.value.mode !== 'ai', found, false, true, true);
        const asking = usePresence(() => state.value.mode === 'ai', answer, false, true, true);

        onMounted(() => {
            engine.attach({ root: root.value!, panel: panel.value!, input: input.value!, list: list.value!, held: rise.held });
            engine.drawn();
        });
        onUpdated(() => engine.drawn());
        onBeforeUnmount(() => {
            off();
            engine.destroy();
        });

        const shut = (event: MouseEvent) => {
            event.stopPropagation();
            engine.api.close();
        };
        const go = (to: SpotlightMode) => (event: MouseEvent) => {
            event.stopPropagation();
            engine.api.setMode(to);
        };

        return () => {
            const { mode, query, results, selected, loading, response, placeholder } = state.value;
            const { modes } = props;
            const { config, t } = kit.value;
            const label = (name: SpotlightMode) => t(SPOTLIGHT_MODES[name].label, {}, { search: 'Search', command: 'Commands', ai: 'AI' }[name]);
            const hint = placeholder ?? props.placeholders?.[mode] ?? t(SPOTLIGHT_MODES[mode].placeholder, {}, { search: 'Search anything...', command: 'Type a command...', ai: 'Ask AI anything...' }[mode]);
            const several = props.showModes && modes.length > 1;
            const close = t('close', {}, 'Close');
            const ai = { query, aiResponse: response, isLoading: loading };

            return h('div', { ref: root, class: SPOTLIGHT_CLASS }, [
                h('div', { ref: backdrop, onClick: engine.clickOutside, class: cx(SPOTLIGHT_BACKDROP_CLASS, transitionClasses(fade.stage.value, FADE)), style: hidden(fade.mounted.value), 'aria-hidden': 'true' }),
                h(
                    'div',
                    {
                        ref: panel,
                        class: cx(SPOTLIGHT_PANEL_CLASS, transitionClasses(rise.stage.value, SPOTLIGHT_RISE)),
                        style: hidden(rise.mounted.value),
                        role: 'dialog',
                        'aria-modal': 'true',
                        'aria-label': mode === 'ai' ? t('askAi', {}, 'Ask AI') : t('search', {}, 'Search'),
                    },
                    [
                        h('div', { onClick: (event: MouseEvent) => event.stopPropagation(), class: spotlightBoxClass(config, props.panelSize) }, [
                            h('div', { class: SPOTLIGHT_HEADER_CLASS }, [
                                h(
                                    'div',
                                    { class: SPOTLIGHT_ICONS_CLASS },
                                    (['search', 'command', 'ai'] as const).map((name) => h(ModeIcon, { key: name, name: SPOTLIGHT_MODES[name].icon as OutlineIconName, shown: mode === name })),
                                ),
                                h('input', {
                                    ref: input,
                                    value: query,
                                    onInput: (event: Event) => engine.type((event.target as HTMLInputElement).value),
                                    onKeydown: (event: KeyboardEvent) => {
                                        if (engine.key(event.key, event.isComposing)) event.preventDefault();
                                    },
                                    type: 'text',
                                    class: SPOTLIGHT_INPUT_CLASS,
                                    placeholder: hint,
                                    autocomplete: 'off',
                                    autocorrect: 'off',
                                    autocapitalize: 'off',
                                    spellcheck: 'false',
                                }),
                                h('div', { ref: spinner, class: 'shrink-0', style: scaled(spin.mounted.value, spin.stage.value) }, [h(Spinner, { variant: 'ring', size: 'sm' })]),
                                h('div', { class: SPOTLIGHT_TOOLS_CLASS, style: hidden(several) }, [
                                    h(
                                        'div',
                                        { class: SPOTLIGHT_TABS_CLASS, role: 'tablist', 'aria-label': t('switchMode', {}, 'Switch mode') },
                                        modes.map((name) =>
                                            h(
                                                'button',
                                                {
                                                    key: name,
                                                    type: 'button',
                                                    role: 'tab',
                                                    onClick: go(name),
                                                    'aria-selected': mode === name,
                                                    class: spotlightTabClass(mode === name),
                                                    title: `${label(name)} (${SPOTLIGHT_MODES[name].shortcut})`,
                                                },
                                                [h('span', { class: 'size-3 shrink-0', innerHTML: spotlightIcon(SPOTLIGHT_MODES[name].icon) }), h('span', label(name))],
                                            ),
                                        ),
                                    ),
                                    h('button', { type: 'button', onClick: shut, class: SPOTLIGHT_ESC_CLASS, 'aria-label': close, title: close }, 'ESC'),
                                ]),
                                h('button', { type: 'button', onClick: shut, class: SPOTLIGHT_CLOSE_CLASS, 'aria-label': close }, [h(OutlineIcon, { name: 'x-mark', 'data-slot': 'icon', class: 'size-5' })]),
                            ]),
                            h('div', { class: 'relative grid' }, [
                                h('div', { ref: found, class: cx(SPOTLIGHT_AREA_CLASS, transitionClasses(finding.stage.value, SPOTLIGHT_CROSS)), style: hidden(finding.mounted.value) }, [
                                    h('div', { class: 'py-12 text-center', style: hidden(query.length > 0 && !results.length && !loading) }, [
                                        h('div', { class: 'mx-auto size-12 rounded-full bg-surface-inset flex items-center justify-center mb-3' }, [h(OutlineIcon, { name: 'magnifying-glass', 'data-slot': 'icon', class: 'size-5 text-neutral-400' })]),
                                        h('p', { class: 'text-sm text-fg-secondary' }, [`${t('noResultsFor', {}, 'No results found for')} "`, h('span', { class: 'font-medium text-fg' }, query), '"']),
                                        h('p', { class: 'text-xs text-fg-disabled mt-1' }, t('tryDifferentSearch', {}, 'Try a different search term')),
                                    ]),
                                    h('div', { class: 'py-8 text-center', style: hidden(mode === 'command' && !query.length && !results.length && !loading) }, [
                                        h('p', { class: 'text-sm text-fg-muted' }, t('typeToSearchCommands', {}, 'Start typing to search commands...')),
                                    ]),
                                    h(
                                        'ul',
                                        { ref: list, class: 'py-2', role: 'listbox', style: hidden(results.length > 0) },
                                        results.map((result, index) => h(ResultRow, { key: result.id, engine, result, index, on: index === selected })),
                                    ),
                                ]),
                                h(
                                    'div',
                                    { ref: answer, class: cx(SPOTLIGHT_AREA_CLASS, transitionClasses(asking.stage.value, SPOTLIGHT_CROSS)), style: hidden(asking.mounted.value) },
                                    slots.ai ? slots.ai(ai) : [h(AiResponse, ai)],
                                ),
                            ]),
                            props.showFooter
                                ? h('div', { class: 'flex items-center justify-between px-4 py-2 border-t border-separator bg-surface-inset' }, [
                                      h('div', { class: 'flex items-center gap-4 text-mini text-fg-muted' }, [
                                          h('span', { class: 'hidden sm:flex items-center gap-1.5' }, [
                                              h('kbd', { class: SPOTLIGHT_ARROW_KEY_CLASS }, '↑'),
                                              h('kbd', { class: SPOTLIGHT_ARROW_KEY_CLASS }, '↓'),
                                              h('span', { class: 'ml-0.5' }, t('navigate', {}, 'Navigate')),
                                          ]),
                                          h('span', { class: 'hidden sm:flex items-center gap-1.5' }, [h('kbd', { class: SPOTLIGHT_KEY_CLASS }, '↵'), h('span', { class: 'ml-0.5' }, t('select', {}, 'Select'))]),
                                          several
                                              ? h('span', { class: 'hidden sm:flex items-center gap-1.5' }, [h('kbd', { class: SPOTLIGHT_KEY_CLASS }, 'Tab'), h('span', { class: 'ml-0.5' }, t('switchMode', {}, 'Switch mode'))])
                                              : null,
                                      ]),
                                      several
                                          ? h(
                                                'div',
                                                { class: 'flex sm:hidden items-center gap-1' },
                                                modes.map((name) =>
                                                    h('button', { key: name, type: 'button', onClick: go(name), class: cx('p-2 rounded-lg transition-colors', mode === name && 'bg-active'), 'aria-label': label(name) }, [
                                                        h('span', { class: SPOTLIGHT_PHONE_ICON_CLASS, innerHTML: spotlightIcon(SPOTLIGHT_MODES[name].icon) }),
                                                    ]),
                                                ),
                                            )
                                          : null,
                                      h('div', { class: 'hidden sm:block text-mini text-fg-disabled font-medium' }, 'NeuraKit Spotlight'),
                                  ])
                                : null,
                        ]),
                    ],
                ),
            ]);
        };
    },
});

/**
 * <neura::spotlight-manager> in Vue: the page's command palette, in three modes (search,
 * commands, the AI), opened by its shortcuts (Ctrl or Cmd with K, P, I) or from code.
 *
 *     <SpotlightProvider :commands="commands" :search="findPages" :ask="askTheAssistant"><App /></SpotlightProvider>
 *     const spotlight = useSpotlight();
 *     spotlight.open({ mode: 'command' });
 *
 * Same markup, classes and motion as packages/laravel/resources/views/neura/spotlight-manager; what Livewire and
 * SpotlightRegistry hold on the server is held here (shared/src/spotlight.ts). It draws its
 * markup in place, after its slot. `action` hears what a result asks of the app (an event, a
 * method, a modal; a text copied), `openChange` each opening and closing; the slot `ai`
 * (`{ query, aiResponse, isLoading }`) takes the place of the question and answer.
 */
export const SpotlightProvider = defineComponent({
    name: 'NeuraSpotlightProvider',
    props: {
        /** With them, the search and command modes. */
        commands: { type: Array as PropType<SpotlightCommand[]>, default: undefined },
        /** Finds results in search mode. The answer to an older query is dropped, its `signal` aborted. */
        search: { type: Function as PropType<NonNullable<Options['search']>>, default: undefined },
        /** Answers in AI mode, whole or in parts. */
        ask: { type: Function as PropType<NonNullable<Options['ask']>>, default: undefined },
        /** The mode open() takes without one: the first there is. */
        defaultMode: { type: String as PropType<SpotlightMode>, default: undefined },
        /** How long after the last key `search` is asked. */
        debounceMs: { type: Number, default: 150 },
        maxResults: { type: Number, default: 20 },
        closeOnEscape: { type: Boolean, default: true },
        closeOnClickOutside: { type: Boolean, default: true },
        /** Follows a page of the site: window.location by default. */
        navigate: { type: Function as PropType<(url: string) => void>, default: undefined },
        /** The field's placeholder, mode by mode. */
        placeholders: { type: Object as PropType<Partial<Record<SpotlightMode, string>>>, default: undefined },
        /** The modes' tabs, with more than one mode. */
        showModes: { type: Boolean, default: true },
        showFooter: { type: Boolean, default: true },
        panelSize: { type: String as PropType<SpotlightSize>, default: 'lg' },
    },
    emits: {
        action: (_event: SpotlightActionEvent) => true,
        openChange: (_open: boolean) => true,
    },
    setup(props, { slots, emit }) {
        const engine = markRaw(createSpotlight<Component>({ options: () => props as Options, events: { action: (event) => emit('action', event), openChange: (open) => emit('openChange', open) } }));
        const opened = shallowRef(engine.opened());
        onBeforeUnmount(
            engine.subscribe(() => {
                opened.value = engine.opened();
            }),
        );
        provide(SpotlightKey, { ...engine.api, isOpen: computed(() => opened.value.isOpen), mode: computed(() => opened.value.mode) });

        return () => {
            const { placeholders, showModes, showFooter, panelSize } = props;

            return [slots.default?.(), h(SpotlightHost, { engine, modes: spotlightModes(props as Options), placeholders, showModes, showFooter, panelSize }, slots.ai ? { ai: slots.ai } : undefined)];
        };
    },
});
