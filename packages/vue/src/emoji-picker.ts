import { computed, defineComponent, h, mergeProps, nextTick, normalizeClass, onBeforeUnmount, onMounted, ref, watch, type PropType } from 'vue';
import {
    createEmojiPicker,
    EMOJI_CLASSES,
    EMOJI_COLUMNS,
    EMOJI_RECENT_ICON,
    emojiPickerSettings,
    type EmojiItem,
} from '../../shared/src/emoji-picker';
import { composing } from '../../shared/src/filters';
import { menuClass } from '../../shared/src/presence';
import { cx } from '../../shared/src/utils';
import { OutlineIcon } from './icons';
import { useMenuPresence } from './presence';
import { useNeuraKit } from './provider';
import { Shown } from './shown';

const HIDDEN = { display: 'none' };

/** The emojis drawn: again only where they change, not at each letter typed in the field. */
const Emojis = defineComponent({
    name: 'NeuraEmojis',
    props: {
        list: { type: Array as PropType<EmojiItem[]>, required: true },
        choose: { type: Function as PropType<(emoji: string) => void>, required: true },
    },
    setup(props) {
        return () =>
            h(
                'div',
                { class: EMOJI_CLASSES.emojis },
                props.list.map((item, index) => h('button', { key: `${item.e}-${index}`, type: 'button', class: EMOJI_CLASSES.emoji, title: item.n, onClick: () => props.choose(item.e) }, item.e)),
            );
    },
});

/**
 * <neura::emoji-picker> in Vue, drawn as its Blade view draws it and run as its Alpine script
 * runs it (shared/src/emoji-picker.ts): a field with a button that opens the emojis, or the
 * button alone (`variant="button"`), which gives its emojis to the field `for` names. What the
 * field holds is the `v-model`; `select` tells each emoji picked, as the `emoji-select` event
 * (sent too) does. The label and the hint may be slots.
 */
export const EmojiPicker = defineComponent({
    name: 'NeuraEmojiPicker',
    inheritAttrs: false,
    props: {
        /** What the field holds (v-model); the app's changes reach it. */
        modelValue: { type: String as PropType<string | null>, default: undefined },
        /** What the field holds to start with, without v-model. */
        defaultValue: { type: String as PropType<string | null>, default: undefined },
        /** A hidden input holding the value, for a form. */
        name: { type: String as PropType<string | null>, default: undefined },
        disabled: { type: Boolean, default: false },
        label: { type: String as PropType<string | null>, default: undefined },
        hint: { type: String as PropType<string | null>, default: undefined },
        placeholder: { type: String as PropType<string | null>, default: undefined },
        size: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        shadow: { type: String, default: undefined },
        /** `input` (a field and its button) or `button` (alone). */
        variant: { type: String, default: undefined },
        /** Shuts the panel at each pick; on by default. */
        closeOnSelect: { type: Boolean, default: undefined },
        /** The id of an input or a textarea of the page that takes the emojis, at its caret. */
        for: { type: String as PropType<string | null>, default: undefined },
        popupAlign: { type: String, default: undefined },
        popupPlacement: { type: String, default: undefined },
        /** A change made in the picker: the text, or the emoji where the button stands alone. */
        onChange: { type: Function as PropType<(value: string) => void>, default: undefined },
        /** An emoji picked, wherever it went. */
        onSelect: { type: Function as PropType<(emoji: string) => void>, default: undefined },
    },
    emits: { 'update:modelValue': (value: string) => typeof value === 'string' },
    setup(props, { attrs, emit, slots }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const root = ref<HTMLElement | null>(null);
        const field = ref<HTMLInputElement | null>(null);
        const hidden = ref<HTMLInputElement | null>(null);
        const button = ref<HTMLElement | null>(null);
        const panel = ref<HTMLElement | null>(null);
        const search = ref<HTMLElement | null>(null);
        let alive = false;
        const settings = computed(() =>
            emojiPickerSettings(
                {
                    name: props.name,
                    disabled: props.disabled,
                    label: slots.label ? 'slot' : props.label,
                    hint: slots.hint ? 'slot' : props.hint,
                    placeholder: props.placeholder,
                    size: props.size,
                    rounded: props.rounded,
                    shadow: props.shadow,
                    variant: props.variant,
                    closeOnSelect: props.closeOnSelect,
                    popupAlign: props.popupAlign,
                    popupPlacement: props.popupPlacement,
                },
                kit.value.t,
                kit.value.config,
            ),
        );
        const options = () => ({ disabled: settings.value.disabled, closeOnSelect: settings.value.closeOnSelect, target: props.for });
        const controlled = () => props.modelValue !== undefined;
        const engine = createEmojiPicker(
            {
                root: () => root.value,
                field: () => field.value,
                hidden: () => hidden.value,
                button: () => button.value,
                panel: () => panel.value,
                search: () => search.value,
                render: () => alive && version.value++,
                after: (fn, hold = false) => {
                    version.value++;
                    void nextTick(() => {
                        if (alive && (!hold || !held(fn))) fn();
                    });
                },
                changed: (text) => {
                    emit('update:modelValue', text);
                    props.onChange?.(text);
                },
                selected: (emoji) => {
                    root.value?.dispatchEvent(new CustomEvent('emoji-select', { detail: { emoji }, bubbles: true, composed: true, cancelable: true }));
                    props.onSelect?.(emoji);
                },
            },
            options(),
            controlled() ? props.modelValue : props.defaultValue,
        );
        const state = engine.state;
        // New settings before the render that shows them: a picker disabled leaves as any other.
        watch(options, (next) => {
            const open = state.open;
            engine.configure(next);
            if (state.open !== open) version.value++;
        });
        const { mounted, stage, held } = useMenuPresence(() => (void version.value, state.open), panel);

        onMounted(() => {
            alive = true;
            engine.attach();
        });
        onBeforeUnmount(() => {
            alive = false;
            engine.destroy();
        });
        watch(
            () => props.modelValue,
            (value) => engine.setValue(value),
        );

        const stop = (event: Event) => event.stopPropagation();
        const keydown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !composing(event) && engine.escape()) event.stopPropagation();
        };
        const opener = (className: string, title?: string) =>
            h(
                'button',
                {
                    ref: button,
                    type: 'button',
                    onClick: (event: Event) => {
                        stop(event);
                        engine.toggle();
                    },
                    disabled: settings.value.disabled,
                    class: className,
                    'aria-expanded': state.open,
                    'aria-label': settings.value.words.pick,
                    title,
                },
                [h(OutlineIcon, { name: 'face-smile', class: EMOJI_CLASSES.icon, 'data-slot': 'icon' })],
            );
        const category = (id: string) => (state.ready ? cx(EMOJI_CLASSES.category, state.category === id && !state.query ? EMOJI_CLASSES.current : EMOJI_CLASSES.other) : EMOJI_CLASSES.category);

        return () => {
            void version.value;
            const s = settings.value;
            const c = s.classes;
            const { class: className, onKeydown, ...others } = attrs;
            const emojis = engine.emojis();

            return h(
                'div',
                {
                    ...others,
                    ref: root,
                    class: cx(c.root, normalizeClass(className)),
                    'data-nk-emoji-picker': '',
                    onKeydown: mergeProps({ onKeydown }, { onKeydown: keydown }).onKeydown as (event: KeyboardEvent) => void,
                },
                [
                    s.name !== null || controlled() ? h('input', { ref: hidden, type: 'hidden', name: s.name ?? undefined, value: state.value }) : null,
                    s.label ? h('label', { class: EMOJI_CLASSES.label }, slots.label?.() ?? String(props.label)) : null,
                    s.button
                        ? opener(EMOJI_CLASSES.button, s.words.emoji)
                        : h('div', { class: c.frame }, [
                              h('div', { class: EMOJI_CLASSES.grid, style: { gridTemplateColumns: EMOJI_COLUMNS } }, [
                                  h('input', {
                                      ref: field,
                                      type: 'text',
                                      placeholder: s.placeholder,
                                      autocomplete: 'off',
                                      'data-slot': 'control',
                                      disabled: s.disabled,
                                      class: c.control,
                                      value: state.value,
                                      onInput: (event: Event) => engine.input((event.target as HTMLInputElement).value),
                                  }),
                                  h('div', { class: EMOJI_CLASSES.actions, 'data-slot': 'input-actions' }, [opener(EMOJI_CLASSES.fieldButton)]),
                              ]),
                          ]),
                    s.hint ? h('p', { class: EMOJI_CLASSES.hint }, slots.hint?.() ?? String(props.hint)) : null,
                    h(
                        'div',
                        { ref: panel, class: menuClass(c.panel, stage.value), 'data-side': 'bottom', 'data-align': 'start', style: mounted.value ? undefined : HIDDEN, role: 'dialog', 'aria-label': s.words.dialog, onClick: stop },
                        [
                            h('div', { class: 'mb-2' }, [
                                h('input', { ref: search, type: 'text', placeholder: s.words.search, autocomplete: 'off', class: c.search, value: state.query, onInput: (event: Event) => engine.search((event.target as HTMLInputElement).value) }),
                            ]),
                            h('div', { class: EMOJI_CLASSES.categories }, [
                                h(Shown, { as: 'button', when: !state.ready || state.recent.length > 0, type: 'button', onClick: () => engine.setCategory('recent'), class: category('recent'), title: s.words.recent }, () => EMOJI_RECENT_ICON),
                                ...state.categories.map((one) => h('button', { key: one.id, type: 'button', onClick: () => engine.setCategory(one.id), class: category(one.id), title: one.label }, one.icon)),
                            ]),
                            h('div', { class: EMOJI_CLASSES.list }, [
                                h(Shown, { as: 'div', when: emojis.length === 0, class: EMOJI_CLASSES.none }, () => s.words.none),
                                h(Emojis, { list: emojis, choose: engine.choose }),
                            ]),
                            s.button
                                ? null
                                : h('div', { class: EMOJI_CLASSES.footer }, [
                                      h('span', { class: EMOJI_CLASSES.chosen }, state.value || s.words.empty),
                                      h('button', { type: 'button', class: EMOJI_CLASSES.clear, onClick: () => engine.clear() }, s.words.clear),
                                  ]),
                        ],
                    ),
                ],
            );
        };
    },
});
