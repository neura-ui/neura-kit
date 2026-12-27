import { computed, defineComponent, h, onBeforeUnmount, onMounted, onUpdated, ref, watch, type ComponentPublicInstance, type PropType } from 'vue';
import { componentDefault, roundedClass } from '@neura-kit/tokens';
import { anchor } from '../../shared/src/anchor';
import {
    AUTOCOMPLETE_CHECK_CLASS,
    AUTOCOMPLETE_CLEAR_CLASS,
    AUTOCOMPLETE_EMPTY_CLASS,
    AUTOCOMPLETE_EMPTY_ICON_CLASS,
    AUTOCOMPLETE_EMPTY_ICON_PATH,
    AUTOCOMPLETE_EMPTY_TEXT_CLASS,
    AUTOCOMPLETE_EMPTY_TITLE_CLASS,
    AUTOCOMPLETE_ITEM_CLASS,
    AUTOCOMPLETE_LIST_CLASS,
    AUTOCOMPLETE_OPTION_ROW,
    autocompleteOptionClass,
    autocompleteSettings,
    createAutocomplete,
    readAutocompleteOptions,
} from '../../shared/src/autocomplete';
import { cx } from '../../shared/src/utils';
import { Popup } from './floating';
import type { Icon } from './icon';
import { OutlineIcon } from './icons';
import { Input } from './input';
import { useNeuraKit } from './provider';

const HIDDEN = { display: 'none' };
const icon = { type: [Object, Function, String] as PropType<Icon>, default: undefined };

/**
 * <neura::autocomplete> in Vue, drawn as its Blade view draws it and run as its inline Alpine
 * runs it (shared/src/autocomplete.ts): a field to type in and the options of its default
 * slot, <AutocompleteOption>s, filtered as it is typed (after `debounce` ms, from `minChars`
 * letters), walked with the arrows and picked with Enter or the mouse. What it holds is the
 * value picked: `v-model` gives it and hears each pick and clear, and with a `name` a hidden
 * input holds it. Its attributes reach its root, as the view's do.
 */
export const Autocomplete = defineComponent({
    name: 'NeuraAutocomplete',
    inheritAttrs: false,
    props: {
        /** The value (v-model); the app's changes reach the field. */
        modelValue: { type: [String, Number] as PropType<string | number | null>, default: undefined },
        /** The value to start with, without v-model. */
        defaultValue: { type: [String, Number] as PropType<string | number | null>, default: undefined },
        name: { type: String as PropType<string | null>, default: undefined },
        /** Taken, not drawn (as the view). */
        label: { type: String, default: undefined },
        placeholder: { type: String as PropType<string | null>, default: undefined },
        /** The field's own clear button (the autocomplete draws its own in any case, as the view). */
        clearable: { type: Boolean as PropType<boolean | null>, default: undefined },
        disabled: { type: Boolean, default: false },
        invalid: { type: Boolean, default: false },
        leftIcon: icon,
        rightIcon: icon,
        size: { type: String, default: undefined },
        /** The letters to type before the list opens; 1 by default. */
        minChars: { type: Number, default: undefined },
        /** How long typing waits before the list follows, in ms; 300 by default. */
        debounce: { type: Number, default: undefined },
    },
    emits: {
        /** A pick (its value) or a clear (null). */
        'update:modelValue': (value: string | null) => value === null || typeof value === 'string',
    },
    setup(props, { attrs, slots, emit, expose }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const root = ref<HTMLElement | null>(null);
        const box = ref<HTMLElement | null>(null);
        const input = ref<{ field: HTMLInputElement | null } | null>(null);
        const popup = ref<ComponentPublicInstance | null>(null);
        const settings = computed(() =>
            autocompleteSettings(
                {
                    name: props.name,
                    label: props.label,
                    placeholder: props.placeholder,
                    // Vue's Boolean prop: an absent `clearable` is undefined here, as in Blade.
                    clearable: props.clearable,
                    disabled: props.disabled,
                    invalid: props.invalid,
                    size: props.size,
                    minChars: props.minChars,
                    debounce: props.debounce,
                    id: attrs.id as string | undefined,
                },
                (key) => kit.value.t(key),
            ),
        );
        const controlled = () => props.modelValue !== undefined;
        let alive = false;
        const field = () => input.value?.field ?? null;
        const engine = createAutocomplete(
            {
                root: () => root.value,
                field,
                options: () => readAutocompleteOptions(root.value),
                render: () => alive && version.value++,
                changed: (value) => emit('update:modelValue', value),
            },
            { minChars: () => settings.value.minChars, debounce: () => settings.value.debounce, disabled: () => settings.value.disabled },
        );
        expose({ field: computed(field) });

        let unanchor: (() => void) | undefined;
        onMounted(() => {
            alive = true;
            engine.attach(controlled() ? props.modelValue : props.defaultValue);
            const panel = popup.value?.$el as HTMLElement | undefined;
            // x-anchor.offset.6: the list under the field.
            if (box.value && panel) unanchor = anchor(box.value, panel, { placement: 'bottom', offset: 6 });
        });
        // Its options, after each render: the list follows them.
        onUpdated(() => engine.reload());
        onBeforeUnmount(() => {
            alive = false;
            unanchor?.();
            engine.destroy();
        });

        watch(
            () => props.modelValue,
            (value) => {
                if (controlled()) engine.setValue(value);
            },
        );

        const state = engine.state;

        return () => {
            void version.value;
            const look = settings.value;
            const { class: className, ...others } = attrs;
            const optionRounded = roundedClass(componentDefault('popup', 'rounded', kit.value.config) as string | null, kit.value.config);
            const t = kit.value.t;

            return h('div', { ...others, ref: root, class: cx(look.rootClass, className as string) }, [
                look.name !== null ? h('input', { type: 'hidden', name: look.name, value: state.selectedValue ?? '' }) : null,
                h('div', { ref: box, class: 'relative' }, [
                    h(
                        Input,
                        {
                            ref: input,
                            invalid: look.invalid,
                            placeholder: look.placeholder ?? '',
                            size: look.size,
                            leftIcon: props.leftIcon as never,
                            rightIcon: props.rightIcon as never,
                            clearable: look.fieldClearable,
                            disabled: look.disabled,
                            name: 'search',
                            // What the view writes on the field as attributes of its own.
                            inputid: look.inputId,
                            displayname: look.displayName,
                            autocomplete: 'off',
                            modelValue: state.search,
                            'onUpdate:modelValue': (value: string) => engine.input(String(value)),
                            onKeydown: (event: KeyboardEvent) => engine.keydown(event),
                            onFocus: () => engine.focus(),
                            onBlur: () => engine.blur(),
                        },
                        { leftIcon: slots.leftIcon, rightIcon: slots.rightIcon },
                    ),
                    look.ownClear
                        ? h(
                              'button',
                              {
                                  type: 'button',
                                  class: AUTOCOMPLETE_CLEAR_CLASS,
                                  style: !look.disabled && (state.selectedValue || state.search.length > 0) ? undefined : HIDDEN,
                                  onClick: (event: MouseEvent) => {
                                      event.stopPropagation();
                                      engine.clear();
                                  },
                              },
                              [h(OutlineIcon, { name: 'x-mark', class: 'size-4', 'data-slot': 'icon' })],
                          )
                        : null,
                ]),
                h('div', null, slots.default?.()),
                h(
                    Popup,
                    { ref: popup, open: state.open, class: 'w-full!', onKeydown: (event: KeyboardEvent) => event.key === 'Escape' && engine.escape() },
                    () => [
                        state.filtered.length > 0
                            ? h(
                                  'ul',
                                  { role: 'listbox', class: AUTOCOMPLETE_LIST_CLASS },
                                  state.filtered.map((option, index) =>
                                      h(
                                          'li',
                                          {
                                              key: index,
                                              'data-option-index': index,
                                              'data-value': option.value,
                                              'data-label': option.label,
                                              class: autocompleteOptionClass(optionRounded, state.activeIndex === index),
                                              role: 'option',
                                              'aria-selected': state.activeIndex === index ? 'true' : 'false',
                                              onClick: () => engine.select(option),
                                              onMouseenter: () => engine.hover(index),
                                          },
                                          [
                                              h('div', { class: AUTOCOMPLETE_OPTION_ROW }, [
                                                  h('span', { class: 'truncate flex-1' }, option.label),
                                                  h(OutlineIcon, { name: 'check', class: AUTOCOMPLETE_CHECK_CLASS, 'data-slot': 'icon', style: state.selectedValue === option.value ? undefined : HIDDEN }),
                                              ]),
                                          ],
                                      ),
                                  ),
                              )
                            : null,
                        state.filtered.length === 0 && state.search.length >= look.minChars
                            ? h('div', { class: AUTOCOMPLETE_EMPTY_CLASS }, [
                                  h('svg', { class: AUTOCOMPLETE_EMPTY_ICON_CLASS, fill: 'none', viewBox: '0 0 24 24', stroke: 'currentColor', 'stroke-width': '1.5' }, [
                                      h('path', { 'stroke-linecap': 'round', 'stroke-linejoin': 'round', d: AUTOCOMPLETE_EMPTY_ICON_PATH }),
                                  ]),
                                  h('p', { class: AUTOCOMPLETE_EMPTY_TITLE_CLASS }, t('noResultsFound')),
                                  h('p', { class: AUTOCOMPLETE_EMPTY_TEXT_CLASS }, t('tryAdjustingSearchTerms')),
                              ])
                            : null,
                    ],
                ),
            ]);
        };
    },
});

/** <neura::autocomplete.option>: an option, held in a hidden item where the autocomplete reads it. */
export const AutocompleteOption = defineComponent({
    name: 'NeuraAutocompleteOption',
    props: {
        value: { type: [String, Number], required: true },
        /** What the list shows; the value without it. */
        label: { type: String as PropType<string | null>, default: undefined },
    },
    setup(props) {
        return () => {
            const text = props.label ?? String(props.value);
            return h('li', { 'data-slot': 'option', 'data-value': String(props.value), 'data-label': text, class: AUTOCOMPLETE_ITEM_CLASS }, text);
        };
    },
});
