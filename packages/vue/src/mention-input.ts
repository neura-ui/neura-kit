import { computed, defineComponent, h, nextTick, onBeforeUnmount, onMounted, ref, useId, vShow, watch, withDirectives, type PropType, type StyleValue } from 'vue';
import {
    createMentionInput,
    mentionActiveDescendant,
    mentionInitials,
    mentionInputId,
    mentionInputSettings,
    mentionMeta,
    mentionOptionId,
    serializeMentions,
    type Mention,
    type MentionChannel,
    type MentionPerson,
    type MentionSubmit,
} from '../../shared/src/mention-input';
import { menuClass } from '../../shared/src/presence';
import { useMenuPresence } from './presence';
import { useNeuraKit } from './provider';
import { cx, useFormReset } from './utils';

/**
 * <neura::mention-input> in Vue, drawn as its Blade view draws it and run as its Alpine script
 * runs it (shared/src/mention-input.ts): an autosizing textarea where @people and #channels are
 * single tokens, with suggestions at the caret, the arrows, Enter and Tab to choose, Escape to
 * dismiss, Backspace and the arrows over a whole token. `v-model` is the text, `v-model:mentions`
 * the mentions in it; `mention-add` and `mention-submit` go out from its root, as the view sends them.
 */

const HIDDEN = { display: 'none' };
const SHOWN = { display: '' };

export const MentionInput = defineComponent({
    name: 'NeuraMentionInput',
    inheritAttrs: false,
    props: {
        label: { type: String as PropType<string | null>, default: null },
        placeholder: { type: String, default: undefined },
        people: { type: [Array, String] as PropType<MentionPerson[] | string>, default: undefined },
        channels: { type: [Array, String] as PropType<MentionChannel[] | string>, default: undefined },
        /** The text (v-model): the app's changes reach the field, with the mentions they still read. */
        modelValue: { type: String as PropType<string | null>, default: undefined },
        /** The text to start with, without v-model. */
        defaultValue: { type: String, default: undefined },
        /** The mentions in the text (v-model:mentions): those to start with, and the app's when they change. */
        mentions: { type: [Array, String] as PropType<Mention[] | string>, default: undefined },
        /** The textarea's name; `{name}_mentions` holds the text with <@id> and <#id>. */
        name: { type: String, default: undefined },
        id: { type: String, default: undefined },
        minRows: { type: [Number, String], default: 1 },
        maxRows: { type: [Number, String], default: 8 },
        maxSuggestions: { type: [Number, String], default: 6 },
        placement: { type: String as PropType<'auto' | 'top' | 'bottom'>, default: 'auto' },
        submitOnEnter: { type: [Boolean, String, Number], default: false },
        size: { type: String, default: undefined },
        variant: { type: String, default: undefined },
        color: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        shadow: { type: String, default: undefined },
        disabled: { type: Boolean, default: false },
        ariaLabel: { type: String as PropType<string | null>, default: null },
        /** A person or channel chosen; also sent as a `mention-add` event. */
        onMentionAdd: { type: Function as PropType<(mention: Mention) => void>, default: undefined },
        /** Enter pressed with `submitOnEnter`; also sent as a `mention-submit` event. The view's Livewire `method`. */
        onSubmit: { type: Function as PropType<(submit: MentionSubmit) => void>, default: undefined },
    },
    emits: {
        'update:modelValue': (text: string) => typeof text === 'string',
        'update:mentions': (mentions: Mention[]) => Array.isArray(mentions),
    },
    setup(props, { attrs, emit }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const root = ref<HTMLElement | null>(null);
        const shell = ref<HTMLElement | null>(null);
        const input = ref<HTMLTextAreaElement | null>(null);
        const mirror = ref<HTMLElement | null>(null);
        const probe = ref<HTMLElement | null>(null);
        const panel = ref<HTMLElement | null>(null);
        const list = ref<HTMLElement | null>(null);
        const glide = ref<HTMLElement | null>(null);
        const generated = mentionInputId(useId() ?? '');
        const fieldId = computed(() => props.id || generated);
        const settings = computed(() =>
            mentionInputSettings(
                {
                    label: props.label,
                    placeholder: props.placeholder,
                    people: props.people,
                    channels: props.channels,
                    value: props.modelValue ?? props.defaultValue ?? '',
                    mentions: props.mentions,
                    name: props.name,
                    minRows: props.minRows,
                    maxRows: props.maxRows,
                    maxSuggestions: props.maxSuggestions,
                    placement: props.placement,
                    submitOnEnter: props.submitOnEnter,
                    size: props.size,
                    variant: props.variant,
                    color: props.color,
                    rounded: props.rounded,
                    shadow: props.shadow,
                    disabled: props.disabled,
                    ariaLabel: props.ariaLabel || (attrs['aria-label'] as string | undefined),
                },
                fieldId.value,
                kit.value.config,
            ),
        );
        const first = settings.value.engine.text;
        // Alpine's $nextTick, held while the panel's transition starts (see useMenuPresence).
        let held: (fn: () => void) => boolean = () => false;
        const engine = createMentionInput(settings.value.engine, {
            root: () => root.value,
            shell: () => shell.value,
            input: () => input.value,
            mirror: () => mirror.value,
            probe: () => probe.value,
            panel: () => panel.value,
            list: () => list.value,
            glide: () => glide.value,
            emit(event, detail) {
                root.value?.dispatchEvent(new CustomEvent(event, { detail, bubbles: true, composed: true, cancelable: true }));
                if (event === 'mention-add') props.onMentionAdd?.(detail as Mention);
                else props.onSubmit?.(detail as MentionSubmit);
            },
            changed(text, now) {
                emit('update:modelValue', text);
                emit('update:mentions', now);
            },
            notify: () => version.value++,
            // Alpine's $nextTick: held while the panel's transition starts, else a task later.
            afterDraw: (fn) => void nextTick(() => held(fn) || void setTimeout(() => panel.value && fn())),
        });

        onMounted(() => {
            engine.attach();
            version.value++;
        });
        onBeforeUnmount(() => engine.destroy());

        // New lists and settings reach the field as they are: its text, caret and open panel kept.
        const shape = computed(() => {
            const { text: _text, mentions: _mentions, ...rest } = settings.value.engine;
            return rest;
        });
        watch(
            () => JSON.stringify(shape.value),
            () => engine.configure(shape.value),
        );
        useFormReset(input, () => engine.back(props.modelValue === undefined ? { text: props.defaultValue ?? '', mentions: props.mentions } : undefined));

        // The app's text, then its mentions: the text first, as they come together.
        watch(
            [() => props.modelValue, () => JSON.stringify(props.mentions ?? null)],
            ([text], [before, beforeMentions]) => {
                if (text !== before && text !== undefined && text !== null) engine.receive(text);
                else if (text !== before && text === null) engine.receive('');
                if (JSON.stringify(props.mentions ?? null) !== beforeMentions) engine.setMentions(props.mentions);
            },
        );

        const state = engine.state;
        // x-show with x-transition: the panel shows a frame after its "from" classes, its $nextTick
        // (where the engine places it) once its "to" classes are on, and the popup motion then.
        const menuPresence = useMenuPresence(() => (void version.value, state.open), panel);
        const { mounted, stage } = menuPresence;
        held = menuPresence.held;

        return () => {
            void version.value;
            const look = settings.value;
            const kind = state.kind;
            const heading = kind === 'channel' ? 'Channels' : 'People';
            const tone = look.toneStyle;
            const { 'aria-label': _label, 'aria-describedby': describedBy, class: className, style, ...others } = attrs;

            return h(
                'div',
                {
                    ...others,
                    ref: root,
                    class: cx('nk-mention', className as string),
                    style: tone ? ([tone, style] as StyleValue) : (style as StyleValue),
                    'data-size': look.size,
                    'data-variant': look.variant,
                    'data-color': look.color,
                    'data-rounded': look.roundedToken,
                    'data-disabled': state.disabled ? '' : undefined,
                },
                [
                    look.label !== null ? h('label', { class: 'nk-mention-label', for: fieldId.value }, look.label) : null,
                    h('div', { ref: shell, class: cx('nk-mention-shell', look.roundedClass, look.shadowClass) }, [
                        h('div', { class: 'nk-mention-field' }, [
                            h('div', { ref: mirror, class: 'nk-mention-mirror', 'aria-hidden': 'true' }),
                            h(
                                'textarea',
                                {
                                    ref: input,
                                    id: fieldId.value,
                                    class: 'nk-mention-input',
                                    rows: look.minRows,
                                    placeholder: look.placeholder,
                                    role: 'combobox',
                                    'aria-autocomplete': 'list',
                                    'aria-haspopup': 'listbox',
                                    'aria-label': look.ariaLabel ?? undefined,
                                    'aria-describedby': describedBy || undefined,
                                    'aria-expanded': state.open ? 'true' : 'false',
                                    'aria-controls': state.open ? state.listId : undefined,
                                    'aria-activedescendant': mentionActiveDescendant(state) ?? undefined,
                                    disabled: look.engine.disabled,
                                    name: look.name ?? undefined,
                                },
                                // The text as the view writes it; what the field holds is the script's.
                                first,
                            ),
                            h('div', { ref: probe, class: 'nk-mention-probe' }),
                        ]),
                        h(
                            'div',
                            {
                                ref: panel,
                                class: menuClass(cx('nk-mention-panel nk-menu-motion', look.roundedClass, look.shadowClass), stage.value),
                                // x-show: only its display, not where the engine placed it.
                                style: mounted.value ? SHOWN : HIDDEN,
                                'data-side': 'bottom',
                                'data-align': 'start',
                            },
                            [
                                h('div', { class: 'nk-mention-panel-label' }, heading),
                                h('div', { ref: list, class: 'nk-mention-list', role: 'listbox', id: state.listId, 'aria-label': heading }, [
                                    withDirectives(h('div', { ref: glide, class: 'nk-mention-glide' }), [[vShow, state.suggestions.length > 0]]),
                                    ...state.suggestions.map((item, index) => {
                                        const meta = mentionMeta(item);
                                        return h(
                                            'button',
                                            {
                                                key: index,
                                                type: 'button',
                                                class: 'nk-mention-option',
                                                role: 'option',
                                                id: mentionOptionId(state.listId, index),
                                                'data-index': index,
                                                'data-kind': kind,
                                                'aria-selected': index === state.active ? 'true' : 'false',
                                                onPointerdown: (event: PointerEvent) => {
                                                    event.preventDefault();
                                                    engine.choose(item);
                                                },
                                                onPointermove: () => engine.hover(index),
                                            },
                                            [
                                                h('span', { class: 'nk-mention-avatar', 'aria-hidden': 'true' }, [
                                                    'avatar' in item && item.avatar ? h('img', { src: item.avatar, alt: '' }) : kind === 'channel' ? h('span', '#') : h('span', mentionInitials(item.name)),
                                                ]),
                                                h('span', { class: 'nk-mention-copy' }, [
                                                    h('span', { class: 'nk-mention-name' }, item.name),
                                                    withDirectives(h('span', { class: 'nk-mention-meta' }, meta), [[vShow, meta !== '']]),
                                                ]),
                                            ],
                                        );
                                    }),
                                ]),
                                withDirectives(h('p', { class: 'nk-mention-empty' }, 'No matches'), [[vShow, state.suggestions.length === 0]]),
                            ],
                        ),
                    ]),
                    look.name !== null ? h('input', { type: 'hidden', name: `${look.name}_mentions`, value: serializeMentions(state.text, state.mentions) }) : null,
                    h('span', { class: 'nk-mention-live', 'aria-live': 'polite' }, state.live),
                ],
            );
        };
    },
});
