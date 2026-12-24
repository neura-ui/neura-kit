import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref, shallowRef, watch, type PropType } from 'vue';
import { createDateReel, dateReelFocused, dateReelParts, dateReelPhrases, dateReelRest, dateReelSettings, dateReelShape, dateReelWords, localToday, type DateReelEngine } from '../../shared/src/date-reel';
import { useNeuraKit } from './provider';
import { cx } from './utils';

/**
 * <neura::date-reel> in Vue, drawn as its Blade view draws it and run as its Alpine script runs
 * it (shared/src/date-reel.ts): a phone-style wheel of days, hours and minutes (or months, dates
 * and years, or the time alone), flicked, dragged, scrolled or stepped with the keys, with quick
 * picks and a confirm button. `v-model` is the value, a local YYYY-MM-DDTHH:mm string;
 * `date-reel-change` and `date-reel-confirm` go out from its root, as the view sends them.
 */

const HIDDEN = { display: 'none' };

export const DateReel = defineComponent({
    name: 'NeuraDateReel',
    inheritAttrs: false,
    props: {
        mode: { type: String as PropType<'datetime' | 'date' | 'time'>, default: 'datetime' },
        /** The value (v-model), YYYY-MM-DDTHH:mm (or YYYY-MM-DD): the app's changes turn the reels. */
        modelValue: { type: String as PropType<string | null>, default: undefined },
        /** The value to start with, without v-model. */
        defaultValue: { type: String as PropType<string | null>, default: undefined },
        /** The day the reels count from ("Today", "Tomorrow"); the browser's by default. */
        today: { type: String as PropType<string | null>, default: null },
        min: { type: String as PropType<string | null>, default: null },
        max: { type: String as PropType<string | null>, default: null },
        minuteStep: { type: [Number, String], default: 5 },
        hourCycle: { type: [Number, String] as PropType<12 | 24 | '12' | '24'>, default: 12 },
        /** Quick picks: a label and a value each; false for none; this evening, tomorrow and Monday by default. */
        presets: { type: [Array, Boolean] as PropType<Array<{ label: string; value: string }> | false | null>, default: null },
        title: { type: [String, Number] as PropType<string | number | null>, default: null },
        // Truthy as PHP reads them: the view's (bool) and filter_var().
        confirm: { type: [Boolean, String, Number], default: false },
        intro: { type: [Boolean, String, Number], default: true },
        speed: { type: [Number, String], default: 1 },
        paused: { type: [Boolean, String, Number], default: false },
        label: { type: String as PropType<string | null>, default: null },
        /** The language of its dates; the provider's by default. */
        locale: { type: String, default: undefined },
        /** The hidden input's name. */
        name: { type: String, default: undefined },
        /** The confirm button pressed, with the value; also sent as a `date-reel-confirm` event. */
        onConfirm: { type: Function as PropType<(value: string) => void>, default: undefined },
    },
    emits: { 'update:modelValue': (value: string) => typeof value === 'string' },
    setup(props, { attrs, emit }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const root = ref<HTMLElement | null>(null);
        const stage = ref<HTMLElement | null>(null);
        const input = ref<HTMLInputElement | null>(null);
        const engine = shallowRef<DateReelEngine | null>(null);
        const settings = computed(() =>
            dateReelSettings(
                {
                    mode: props.mode,
                    value: props.modelValue ?? props.defaultValue ?? null,
                    today: props.today,
                    min: props.min,
                    max: props.max,
                    minuteStep: props.minuteStep,
                    hourCycle: props.hourCycle,
                    presets: props.presets,
                    title: props.title,
                    confirm: props.confirm,
                    intro: props.intro,
                    speed: props.speed,
                    paused: props.paused,
                    label: props.label,
                },
                dateReelPhrases(kit.value.t),
                props.locale || kit.value.locale || 'en',
                kit.value.config,
            ),
        );
        // The reels are built again when a setting that shapes them changes, keeping their value and
        // their focus; the words around them reach them as they are, and the value alone turns them.
        const signature = computed(() => dateReelShape(settings.value.engine));
        const words = computed(() => dateReelWords(settings.value.engine));

        const build = () => {
            const was = engine.value;
            const keep = was ? was.state.iso : null;
            const refocus = dateReelFocused(stage.value);
            was?.destroy();
            const next = createDateReel(
                {
                    ...settings.value.engine,
                    value: (keep ? dateReelParts(keep) : null) ?? settings.value.engine.value,
                    today: settings.value.engine.today ?? localToday(),
                    // Once played, the entrance is not played again for new settings.
                    intro: was?.introduced ? false : settings.value.engine.intro,
                },
                {
                    root: () => root.value,
                    stage: () => stage.value,
                    input: () => input.value,
                    emit(event, detail) {
                        root.value?.dispatchEvent(new CustomEvent(event, { detail, bubbles: true, composed: true, cancelable: true }));
                        if (event === 'date-reel-confirm') props.onConfirm?.(detail.value);
                    },
                    changed: (iso) => emit('update:modelValue', iso),
                    notify: () => version.value++,
                },
            );
            engine.value = next;
            next.attach();
            if (refocus) stage.value?.querySelector<HTMLElement>(`[data-reel="${refocus}"]`)?.focus();
            version.value++;
        };
        onMounted(build);
        watch(signature, () => {
            if (engine.value) build();
        });
        watch(words, () => engine.value?.configure(settings.value.engine));
        watch(
            () => props.modelValue,
            (next) => engine.value?.receive(next),
        );
        onBeforeUnmount(() => engine.value?.destroy());

        return () => {
            void version.value;
            const m = engine.value;
            const rounded = settings.value.roundedClass;
            const state = m?.state ?? dateReelRest(settings.value.engine);
            const confirmText = m ? m.confirmText() : state.phrases.schedule;
            return h('div', { ...attrs, ref: root, class: cx('nk-date-reel', attrs.class as string, state.dragging && 'is-dragging') }, [
                h('p', { class: 'nk-reel-title', style: state.title ? undefined : HIDDEN }, state.title),
                h('p', { class: 'nk-reel-summary', 'aria-hidden': 'true' }, state.summary),
                h('div', { class: 'nk-reel-stage', ref: stage }),
                h('div', { class: 'nk-reel-foot', style: state.presets.length || state.showConfirm ? undefined : HIDDEN }, [
                    h(
                        'div',
                        { class: 'nk-reel-presets', role: 'group', 'aria-label': state.phrases.presets, style: state.presets.length ? undefined : HIDDEN },
                        state.presets.map((preset, at) =>
                            h(
                                'button',
                                { key: at, type: 'button', class: cx('nk-reel-chip', rounded), onClick: () => m?.spinTo(preset.value), 'aria-pressed': state.live === preset.value ? 'true' : 'false' },
                                preset.label,
                            ),
                        ),
                    ),
                    h(
                        'button',
                        {
                            type: 'button',
                            class: cx('nk-reel-confirm', rounded),
                            style: state.showConfirm ? undefined : HIDDEN,
                            onClick: () => m?.confirm(),
                            disabled: state.phase === 'pending',
                            'aria-busy': state.phase === 'pending' ? 'true' : 'false',
                        },
                        [
                            h('span', { class: 'nk-reel-confirm-grid' }, [
                                h('span', null, confirmText),
                                h('span', { class: 'nk-reel-sizer', 'aria-hidden': 'true' }, state.phrases.schedule),
                                h('span', { class: 'nk-reel-sizer', 'aria-hidden': 'true' }, state.phrases.scheduling),
                                h('span', { class: 'nk-reel-sizer', 'aria-hidden': 'true' }, state.phrases.scheduled),
                            ]),
                        ],
                    ),
                ]),
                h('input', { type: 'hidden', ref: input, name: props.name || undefined }),
                h('p', { class: 'nk-date-reel-status', role: 'status' }, state.announcement),
            ]);
        };
    },
});
