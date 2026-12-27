import { computed, defineComponent, h, onBeforeUnmount, onMounted, ref, watch, type PropType } from 'vue';
import {
    COLOR_ACTIONS_CLASS,
    COLOR_CLEAR_CLASS,
    COLOR_DOT_CLASS,
    COLOR_FOOTER_CLASS,
    COLOR_FOOTER_ROW_CLASS,
    COLOR_FOOTER_TEXT_CLASS,
    COLOR_GRID_CLASS,
    COLOR_HINT_CLASS,
    COLOR_LABEL_CLASS,
    COLOR_LEFT_ICON_CLASS,
    COLOR_OPTION_CHIP_CLASS,
    COLOR_OPTION_CLASS,
    COLOR_OPTION_TOKEN_CLASS,
    COLOR_SEARCH_ROW_CLASS,
    COLOR_SWATCHES_CLASS,
    COLOR_SWATCH_CLASS,
    COLOR_TOGGLE_CLASS,
    COLOR_TOGGLE_ICON_CLASS,
    COLOR_WORDS,
    colorPickerSettings,
    colorSwatchKey,
    colorSwatches,
    colorSwatchTitle,
    createColorPicker,
    rgbToString,
    type ColorSwatch,
} from '../../shared/src/color-picker';
import { menuClass } from '../../shared/src/presence';
import { cx } from '../../shared/src/utils';
import { iconNode, type Icon } from './icon';
import { OutlineIcon } from './icons';
import { useMenuPresence } from './presence';
import { useNeuraKit } from './provider';
import { useFormReset } from './utils';

const HIDDEN = { display: 'none' };

/**
 * <neura::color-picker> in Vue, drawn as its Blade view draws it and run as its Alpine script
 * runs it (shared/src/color-picker.ts): a field that reads a Tailwind token (red-500), a hex or
 * an rgb(), the swatch it makes beside it, and a palette to pick from, searched by token or hex.
 * What it holds is a hex: `v-model` gives the color and hears each change made in it, and with
 * a `name` (or a v-model) a hidden input holds it and sends `input` and `change`, as the view's
 * does. Its attributes reach its root, where Blade drops them.
 */
export const ColorPicker = defineComponent({
    name: 'NeuraColorPicker',
    inheritAttrs: false,
    props: {
        /** The color (v-model): a token, a hex or an rgb(); the app's changes reach the field. */
        modelValue: { type: String as PropType<string | null>, default: undefined },
        /** The color to start with, without v-model. */
        defaultValue: { type: String as PropType<string | null>, default: undefined },
        name: { type: String as PropType<string | null>, default: undefined },
        disabled: { type: [Boolean, String], default: false },
        label: { type: String as PropType<string | null>, default: undefined },
        hint: { type: String as PropType<string | null>, default: undefined },
        /** An icon at the field's start (or the `leftIcon` slot). */
        leftIcon: { type: [Object, Function, String] as PropType<Icon>, default: undefined },
        placeholder: { type: String as PropType<string | null>, default: undefined },
        size: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        shadow: { type: String, default: undefined },
        popupVariant: { type: String, default: undefined },
        popupSize: { type: String, default: undefined },
        popupAlign: { type: String, default: undefined },
        /** The palette, `{ token, hex }` each; the view's Tailwind colors without it. */
        colors: { type: Array as PropType<ColorSwatch[]>, default: undefined },
    },
    emits: {
        /** A change made in the picker: its hex, or '' once emptied or unreadable. */
        'update:modelValue': (hex: string) => typeof hex === 'string',
    },
    setup(props, { attrs, emit, slots }) {
        const kit = useNeuraKit();
        const word = (key: keyof typeof COLOR_WORDS) => kit.value.t(key, {}, COLOR_WORDS[key]);
        const version = ref(0);
        const root = ref<HTMLElement | null>(null);
        const field = ref<HTMLInputElement | null>(null);
        const hidden = ref<HTMLInputElement | null>(null);
        const panel = ref<HTMLElement | null>(null);
        const settings = computed(() =>
            colorPickerSettings(
                {
                    name: props.name,
                    disabled: props.disabled,
                    label: props.label,
                    hint: props.hint,
                    leftIcon: props.leftIcon ?? (slots.leftIcon ? 'slot' : undefined),
                    placeholder: props.placeholder,
                    size: props.size,
                    rounded: props.rounded,
                    shadow: props.shadow,
                    popupVariant: props.popupVariant,
                    popupSize: props.popupSize,
                    popupAlign: props.popupAlign,
                    colors: props.colors,
                },
                kit.value.config,
            ),
        );
        const controlled = () => props.modelValue !== undefined;
        let alive = false;
        const engine = createColorPicker(
            {
                root: () => root.value,
                field: () => field.value,
                hidden: () => hidden.value,
                render: () => alive && version.value++,
                changed: (hex) => emit('update:modelValue', hex),
            },
            { palette: () => settings.value.palette, disabled: () => settings.value.disabled, value: controlled() ? props.modelValue : props.defaultValue },
        );

        onMounted(() => {
            alive = true;
            engine.attach();
        });
        onBeforeUnmount(() => {
            alive = false;
            engine.destroy();
        });

        useFormReset(field, () => engine.back(controlled() ? undefined : (props.defaultValue ?? null)));

        // The app's value, when it changes: as the view's $watch.
        watch(
            () => props.modelValue,
            (value) => {
                if (controlled()) engine.setValue(value);
            },
        );

        const state = engine.state;
        const { mounted, stage } = useMenuPresence(() => (void version.value, state.open && !settings.value.disabled), panel);
        const stop = (event: Event) => event.stopPropagation();

        return () => {
            void version.value;
            const look = settings.value;
            const { class: className, ...others } = attrs;
            const left = look.leftIcon !== null ? iconNode(props.leftIcon, slots.leftIcon?.(), COLOR_LEFT_ICON_CLASS, 'left-icon') : null;

            return h('div', { ...others, ref: root, class: cx('w-full', className as string), 'data-nk-color-picker': '' }, [
                h('div', { class: 'relative' }, [
                    look.name !== null || controlled() ? h('input', { ref: hidden, type: 'hidden', name: look.name ?? undefined, value: state.hex || '' }) : null,
                    look.label !== null ? h('label', { class: COLOR_LABEL_CLASS }, look.label) : null,
                    h('div', { class: look.frame, 'data-menu-trigger': '' }, [
                        h('div', { class: COLOR_GRID_CLASS, style: { gridTemplateColumns: look.columns } }, [
                            left,
                            h('input', {
                                ref: field,
                                type: 'text',
                                placeholder: look.placeholder ?? word('colorExample'),
                                autocomplete: 'off',
                                'data-slot': 'control',
                                disabled: look.disabled,
                                class: look.control,
                                value: state.display,
                                onInput: (event: Event) => engine.input((event.target as HTMLInputElement).value),
                                onFocus: () => engine.reach(),
                                onClick: () => engine.reach(),
                                onKeydown: (event: KeyboardEvent) => event.key === 'Escape' && engine.close(),
                            }),
                            h('div', { class: COLOR_ACTIONS_CLASS, 'data-slot': 'input-actions' }, [
                                h('div', { class: cx(COLOR_SWATCH_CLASS, !state.hex && 'opacity-50'), style: { backgroundColor: state.hex || 'transparent' }, title: state.hex || '' }),
                                h(
                                    'button',
                                    {
                                        type: 'button',
                                        class: COLOR_TOGGLE_CLASS,
                                        'aria-label': word('chooseColor'),
                                        'aria-expanded': state.open,
                                        disabled: look.disabled,
                                        onClick: (event: Event) => {
                                            stop(event);
                                            engine.toggle();
                                        },
                                    },
                                    [h(OutlineIcon, { name: 'swatch', class: COLOR_TOGGLE_ICON_CLASS, 'data-slot': 'input-option' })],
                                ),
                            ]),
                        ]),
                    ]),
                    look.hint !== null ? h('p', { class: COLOR_HINT_CLASS }, look.hint) : null,
                    h('div', { ref: panel, class: menuClass(look.panel, stage.value), 'data-side': 'bottom', 'data-align': 'start', style: mounted.value ? undefined : HIDDEN, onClick: stop }, [
                        h('div', { class: COLOR_SEARCH_ROW_CLASS }, [
                            h('div', { class: look.searchFrame }, [
                                h('input', {
                                    type: 'text',
                                    value: state.query,
                                    placeholder: word('colorSearch'),
                                    autocomplete: 'off',
                                    class: look.search,
                                    onInput: (event: Event) => engine.search((event.target as HTMLInputElement).value),
                                    onKeydown: (event: KeyboardEvent) => event.key === 'Escape' && engine.close(),
                                    onClick: stop,
                                }),
                            ]),
                        ]),
                        h(
                            'div',
                            { class: COLOR_SWATCHES_CLASS },
                            colorSwatches(look.palette, state.query).map((color, index) =>
                                h(
                                    'button',
                                    {
                                        key: colorSwatchKey(color, index),
                                        type: 'button',
                                        class: COLOR_OPTION_CLASS,
                                        title: colorSwatchTitle(color),
                                        onClick: (event: Event) => {
                                            stop(event);
                                            engine.choose(color);
                                        },
                                    },
                                    [h('div', { class: COLOR_OPTION_CHIP_CLASS, style: { backgroundColor: color.hex ?? undefined } }), h('span', { class: COLOR_OPTION_TOKEN_CLASS }, color.token ?? '')],
                                ),
                            ),
                        ),
                        h('div', { class: COLOR_FOOTER_CLASS }, [
                            h('div', { class: COLOR_FOOTER_ROW_CLASS }, [
                                h('div', { class: COLOR_FOOTER_TEXT_CLASS }, [
                                    // The spaces the view leaves between its spans: drawn, beside the dot's margins.
                                    h('span', { class: 'font-mono' }, state.hex ? state.hex.toUpperCase() : ''),
                                    ' ',
                                    h('span', { class: COLOR_DOT_CLASS }, '·'),
                                    ' ',
                                    h('span', { class: 'font-mono' }, rgbToString(state.rgb)),
                                ]),
                                h('button', { type: 'button', class: COLOR_CLEAR_CLASS, onClick: () => engine.clear() }, word('clear')),
                            ]),
                        ]),
                    ]),
                ]),
            ]);
        };
    },
});
