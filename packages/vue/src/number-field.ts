import { defineComponent, h, onBeforeUnmount, onMounted, ref, useId, watch, type PropType, type StyleValue } from 'vue';
import { NUMBER_FIELD_ICONS, numberFieldId, numberFieldMachine, numberFieldSettings } from '../../shared/src/number-field';
import { filledValue } from '../../shared/src/utils';
import { useNeuraKit } from './provider';
import { cx, useFormReset } from './utils';

/**
 * <neura::number-field> in Vue, drawn as its Blade view draws it and run as its Alpine script
 * runs it (shared/src/number-field.ts): steppers that repeat while held, the arrows, Page Up
 * and Down, Home and End, a typed number kept to its limits, rolling digits, and the label to
 * scrub sideways. `v-model` is the value, as x-model gives it.
 */

const NUMBER = [Number, String] as PropType<number | string>;
const ICON = { 'data-slot': 'icon', stroke: 'currentColor', xmlns: 'http://www.w3.org/2000/svg', width: '24', height: '24', viewBox: '0 0 24 24', fill: 'none' };

export const NumberField = defineComponent({
    name: 'NeuraNumberField',
    inheritAttrs: false,
    props: {
        label: { type: String, default: 'Amount' },
        /** The value (v-model): the app's changes reach the field, kept to its limits. */
        modelValue: { type: Number as PropType<number | null>, default: undefined },
        /** The value to start with, without v-model. */
        defaultValue: { type: NUMBER, default: undefined },
        min: { type: NUMBER, default: 0 },
        max: { type: NUMBER as PropType<number | string | null>, default: null },
        step: { type: NUMBER, default: 1 },
        /** Shift with an arrow, Page Up and Down: ten steps by default. */
        largeStep: { type: NUMBER as PropType<number | string | null>, default: null },
        prefix: { type: String, default: '' },
        suffix: { type: String, default: '' },
        /** The suffix for 1 and -1, with `suffixMany` for the rest. */
        suffixOne: { type: String, default: '' },
        suffixMany: { type: String, default: '' },
        description: { type: String as PropType<string | null>, default: null },
        /** Drag the label sideways to change the value. */
        scrub: { type: Boolean, default: false },
        /** "Min 1", "Max 5" beside the label at a limit. */
        limitHint: { type: [Boolean, String], default: true },
        decimals: { type: NUMBER as PropType<number | string | null>, default: null },
        /** The hidden input's name. */
        name: { type: String, default: undefined },
        id: { type: String, default: undefined },
        size: { type: String, default: undefined },
        variant: { type: String, default: undefined },
        color: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        shadow: { type: String, default: undefined },
        disabled: { type: Boolean, default: false },
        /** The user changed the value. */
        onChange: { type: Function as PropType<(value: number) => void>, default: undefined },
    },
    emits: { 'update:modelValue': (value: number) => typeof value === 'number' },
    setup(props, { attrs, emit }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const reels = ref<HTMLElement | null>(null);
        const input = ref<HTMLInputElement | null>(null);
        const figure = ref<HTMLElement | null>(null);
        const dec = ref<HTMLElement | null>(null);
        const inc = ref<HTMLElement | null>(null);
        const generated = numberFieldId(useId());
        const settingsOf = () =>
            numberFieldSettings(
                {
                    label: props.label,
                    value: props.modelValue ?? props.defaultValue ?? 0,
                    min: props.min,
                    max: props.max,
                    step: props.step,
                    largeStep: props.largeStep,
                    prefix: props.prefix,
                    suffix: props.suffix,
                    suffixOne: props.suffixOne,
                    suffixMany: props.suffixMany,
                    description: props.description,
                    scrub: props.scrub,
                    limitHint: props.limitHint,
                    decimals: props.decimals,
                    size: props.size,
                    variant: props.variant,
                    color: props.color,
                    rounded: props.rounded,
                    shadow: props.shadow,
                    disabled: props.disabled,
                },
                kit.value.config,
            );
        const first = settingsOf();
        const machine = numberFieldMachine(
            first.machine,
            {
                reels: () => reels.value,
                input: () => input.value,
                figure: () => figure.value,
                button: (direction) => (direction < 0 ? dec.value : inc.value),
                changed: (next) => {
                    emit('update:modelValue', next);
                    props.onChange?.(next);
                },
            },
            () => version.value++,
        );
        onMounted(() => machine.start());
        onBeforeUnmount(() => machine.stop());
        useFormReset(input, () => machine.back(props.modelValue ?? props.defaultValue ?? 0));
        watch(
            () => props.modelValue,
            (next) => {
                // The limits it comes with first: the watch runs before the render.
                machine.configure(settingsOf().machine);
                machine.receive(next);
            },
        );

        return () => {
            void version.value;
            const settings = settingsOf();
            // New limits, steps and words reach the field; its value is its own, or the app's.
            machine.configure(settings.machine);
            const m = machine;
            const ready = m.ready;
            const fieldId = props.id || generated;
            const hintId = `${fieldId}-hint`;
            const descriptionId = filledValue(props.description) ? `${fieldId}-desc` : null;
            const tone = settings.toneStyle;
            const stepKey = (direction: number) => (event: KeyboardEvent) => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                event.preventDefault();
                m.stepBy(direction, m.step);
            };
            const icon = (d: string) => h('svg', ICON, [h('path', { d, 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })]);
            const step = (direction: number) =>
                h(
                    'button',
                    {
                        ref: direction < 0 ? dec : inc,
                        type: 'button',
                        class: 'nk-num-step',
                        'aria-label': direction < 0 ? kit.value.t('numberDecrease', { label: settings.label }, 'Decrease {label}') : kit.value.t('numberIncrease', { label: settings.label }, 'Increase {label}'),
                        disabled: m.disabled,
                        'aria-disabled': (direction < 0 ? m.atMin() : m.atMax()) ? 'true' : 'false',
                        onPointerdown: (event: PointerEvent) => m.hold(event, direction),
                        onPointerup: () => m.release(),
                        onPointercancel: () => m.release(),
                        onKeydown: stepKey(direction),
                    },
                    [icon(direction < 0 ? NUMBER_FIELD_ICONS.minus : NUMBER_FIELD_ICONS.plus)],
                );

            return h(
                'div',
                {
                    ...attrs,
                    class: cx('nk-num', attrs.class as string, ready && 'is-ready'),
                    style: tone ? ([tone, attrs.style] as StyleValue) : (attrs.style as StyleValue),
                    'data-size': settings.size,
                    'data-variant': settings.variant,
                    'data-color': settings.color,
                    'data-rounded': settings.roundedToken,
                    'data-editing': m.editing ? '' : undefined,
                    'data-invalid': m.invalid ? '' : undefined,
                    'data-disabled': m.disabled ? '' : undefined,
                    onKeydown: (event: KeyboardEvent) => m.onKey(event),
                },
                [
                    h('div', { class: 'nk-num-label-row' }, [
                        h('label', { class: cx('nk-num-label', m.scrub && 'nk-num-scrub'), for: fieldId, onPointerdown: (event: PointerEvent) => m.scrubStart(event) }, settings.label),
                        h('span', { class: 'nk-num-hint', id: hintId, hidden: m.hint === '' }, m.hint),
                    ]),
                    h('div', { class: cx('nk-num-shell', settings.roundedClass, settings.shadowClass) }, [
                        step(-1),
                        h('div', { class: 'nk-num-value' }, [
                            settings.prefix !== '' ? h('span', { class: 'nk-num-affix' }, settings.prefix) : null,
                            h('span', { ref: figure, class: cx('nk-num-figure', m.warning && 'is-warning') }, [
                                h('span', { class: 'nk-num-sizer' }, ready ? m.figureText() : first.initialNumber),
                                h('span', { ref: reels, class: 'nk-num-reels', 'aria-hidden': 'true' }),
                                h('input', {
                                    ref: input,
                                    id: fieldId,
                                    class: 'nk-num-input',
                                    type: 'text',
                                    inputmode: 'decimal',
                                    autocomplete: 'off',
                                    spellcheck: 'false',
                                    size: '1',
                                    role: 'spinbutton',
                                    // The attribute, as the view writes it: the text itself is the script's.
                                    '^value': first.initialNumber,
                                    'aria-valuenow': m.value,
                                    'aria-valuemin': m.min,
                                    'aria-valuemax': m.max === null ? undefined : m.max,
                                    'aria-valuetext': m.valueText(),
                                    'aria-invalid': m.invalid ? 'true' : 'false',
                                    'aria-describedby': m.describedBy(hintId, descriptionId),
                                    disabled: m.disabled,
                                    onInput: (event: Event) => m.onInput((event.target as HTMLInputElement).value),
                                    onFocus: () => m.onFocus(),
                                    onBlur: () => m.commitDraft(),
                                }),
                            ]),
                            settings.hasSuffix ? h('span', { class: 'nk-num-affix' }, ready ? m.suffixLabel() : first.initialSuffix) : null,
                        ]),
                        step(1),
                    ]),
                    descriptionId ? h('p', { class: 'nk-num-description', id: descriptionId }, String(props.description)) : null,
                    props.name ? h('input', { type: 'hidden', name: props.name, value: ready ? String(m.value) : first.initialNumber }) : null,
                    h('span', { class: 'nk-num-live', 'aria-live': 'polite' }, m.live),
                ],
            );
        };
    },
});
