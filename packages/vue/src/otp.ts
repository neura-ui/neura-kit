import { computed, defineComponent, h, inject, onMounted, provide, ref, watch, type InjectionKey, type PropType, type VNode } from 'vue';
import { OTP_ERROR_CLASS, OTP_GROUP_CLASS, OTP_ROOT_CLASS, OTP_SEPARATOR_CLASS, otpBoxLabel, otpChars, otpCode, otpInputClass, otpOpenBoxes, otpPattern, otpRowClass, otpStep } from '../../shared/src/otp';
import { Separator } from './layout';
import { useNeuraKit } from './provider';
import { phpTruthy } from '../../shared/src/utils';
import { visible } from './utils';

/**
 * <neura::otp> in Vue: a one-time code, a box per character. Same markup and classes as
 * packages/laravel/resources/views/neura/otp; a typed character moves on to the next box, Backspace goes
 * back, a paste fills the boxes from the one pasted in, the arrows move between the boxes
 * open to the focus, as the Alpine one does. A box opens once the code reaches it.
 *
 * `v-model` holds the code; without it, `defaultValue` sets the start. With `name`, a hidden
 * input holds the whole code for a form (the view names every box, which sends one
 * character). Give your own boxes and separators in the slot: <OtpInput /> and <OtpSeparator />.
 */

interface OtpBox {
    value: string;
    open: boolean;
    label: string;
    type: string;
    invalid: boolean;
    ref: (el: unknown) => void;
    onInput: (event: Event) => void;
    onKeydown: (event: KeyboardEvent) => void;
    onPaste: (event: ClipboardEvent) => void;
    onFocus: (event: FocusEvent) => void;
}

const BOXES: InjectionKey<(index: number) => OtpBox> = Symbol('neura-otp');
const INDEX: InjectionKey<{ value: number }> = Symbol('neura-otp-index');

const frame = (fn: () => void) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : setTimeout(fn, 16));

/** Gives one box of the row its place. */
const OtpPlace = defineComponent({
    name: 'NeuraOtpPlace',
    props: { index: { type: Number, required: true } },
    setup(props, { slots }) {
        provide(INDEX, computed(() => props.index));
        return () => slots.default?.();
    },
});

export const OtpInput = defineComponent({
    name: 'NeuraOtpInput',
    inheritAttrs: false,
    setup(_, { attrs }) {
        const kit = useNeuraKit();
        const boxOf = inject(BOXES, null);
        const index = inject(INDEX, null);

        return () => {
            const { class: className, ...rest } = attrs;
            const shared = { maxlength: 1, required: true, 'data-slot': 'otp-input', autocomplete: 'one-time-code' };
            const box = boxOf && index ? boxOf(index.value) : null;
            if (!box) return h('input', { type: 'text', ...shared, ...rest, class: [otpInputClass(false, kit.value.config), className] });

            return h('input', {
                ref: box.ref,
                type: box.type,
                ...shared,
                ...rest,
                'data-order': index!.value,
                'aria-label': box.label,
                disabled: !box.open,
                value: box.value,
                onInput: box.onInput,
                onKeydown: box.onKeydown,
                onPaste: box.onPaste,
                onFocus: box.onFocus,
                class: [otpInputClass(box.invalid, kit.value.config), className],
            });
        };
    },
});

/** <neura::otp.separator>: a short line between two groups of boxes. */
export const OtpSeparator = defineComponent({
    name: 'NeuraOtpSeparator',
    inheritAttrs: false,
    setup(_, { attrs }) {
        return () => h(Separator, { ...attrs, class: [OTP_SEPARATOR_CLASS, attrs.class] });
    },
});

export const Otp = defineComponent({
    name: 'NeuraOtp',
    inheritAttrs: false,
    props: {
        name: { type: String, default: undefined },
        /** The number of boxes, without a slot (4). */
        length: { type: [Number, String], default: 4 },
        /** The boxes' type: text, password, number. */
        type: { type: String, default: 'text' },
        /** A character a box takes, as a regular expression (`[0-9]`). */
        allowedPattern: { type: String, default: '[0-9]' },
        autofocus: { type: Boolean, default: false },
        invalid: { type: Boolean, default: false },
        /** A message under the boxes. */
        error: { type: String, default: undefined },
        modelValue: { type: String as PropType<string | null>, default: undefined },
        defaultValue: { type: String as PropType<string | null>, default: null },
    },
    emits: {
        'update:modelValue': (code: string) => typeof code === 'string',
    },
    setup(props, { attrs, slots, emit }) {
        const kit = useNeuraKit();
        const pattern = computed(() => otpPattern(props.allowedPattern));
        const controlled = () => props.modelValue !== undefined && props.modelValue !== null;
        const items = () => visible(slots.default?.());
        const counted = (nodes: VNode[]) => (nodes.length ? nodes.filter((node) => node.type === OtpInput).length : Math.max(0, Math.trunc(Number(props.length)) || 0));

        // What the Alpine one keeps: each box's character, and the boxes open to the focus (the
        // filled ones and the one after them, to begin with). The slot's boxes are counted
        // as it renders.
        let count = 0;
        const first = otpChars(controlled() ? props.modelValue : props.defaultValue, Infinity);
        const values = ref(first);
        const open = ref(otpOpenBoxes(first, first.length + 1));
        const boxes: Array<HTMLInputElement | null> = [];
        let code = otpCode(first);

        const write = (nextValues: string[], nextOpen: boolean[]) => {
            values.value = nextValues;
            open.value = nextOpen;
            const joined = otpCode(nextValues.slice(0, count));
            if (joined === code) return;
            code = joined;
            emit('update:modelValue', joined);
        };
        // A code given from outside fills the boxes again, as when first drawn.
        watch(
            () => props.modelValue,
            (next) => {
                if (next === undefined || next === null || String(next) === otpCode(values.value)) return;
                const chars = otpChars(next, Infinity);
                code = otpCode(chars);
                values.value = chars;
                open.value = otpOpenBoxes(chars, chars.length + 1);
            },
        );
        const focusAndSelect = (index: number, nextOpen: boolean[]) => {
            nextOpen[index] = true;
            frame(() => {
                boxes[index]?.focus();
                boxes[index]?.select();
            });
        };
        const typed = (index: number, el: HTMLInputElement) => {
            const nextValues = [...values.value];
            const nextOpen = [...open.value];
            if (!pattern.value.typed(el.value)) {
                el.value = '';
                nextValues[index] = '';
                write(nextValues, nextOpen);
                return;
            }
            nextValues[index] = el.value;
            if (index + 1 < count) focusAndSelect(index + 1, nextOpen);
            write(nextValues, nextOpen);
        };

        const box = (index: number): OtpBox => ({
            value: values.value[index] ?? '',
            open: !!open.value[index],
            label: otpBoxLabel(kit.value.t, index, count),
            type: props.type,
            invalid: props.invalid,
            ref: (el) => {
                boxes[index] = (el as HTMLInputElement | null) ?? null;
            },
            onInput: (event) => typed(index, event.target as HTMLInputElement),
            onKeydown(event) {
                const key = event.key;
                if (key === 'Enter') {
                    typed(index, event.target as HTMLInputElement);
                } else if (key === 'Backspace') {
                    event.preventDefault();
                    (event.target as HTMLInputElement).value = '';
                    const nextValues = [...values.value];
                    const nextOpen = [...open.value];
                    nextValues[index] = '';
                    // The first box stays open.
                    if (index !== 0) nextOpen[index] = false;
                    if (index > 0) frame(() => boxes[index - 1]?.focus());
                    write(nextValues, nextOpen);
                } else if (key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowLeft' || key === 'ArrowDown') {
                    const to = otpStep(open.value, index, key === 'ArrowRight' || key === 'ArrowUp' ? 1 : -1);
                    if (to !== null) setTimeout(() => boxes[to]?.focus());
                }
            },
            onPaste(event) {
                event.preventDefault();
                const chars = pattern.value.pasted(event.clipboardData?.getData('text') ?? '');
                const nextValues = [...values.value];
                const nextOpen = [...open.value];
                chars.forEach((char, offset) => {
                    const at = index + offset;
                    if (at >= count) return;
                    nextOpen[at] = true;
                    nextValues[at] = char;
                });
                const after = index + chars.length;
                if (after < count) focusAndSelect(after, nextOpen);
                write(nextValues, nextOpen);
            },
            onFocus(event) {
                const el = event.target as HTMLInputElement;
                frame(() => el.select());
            },
        });
        provide(BOXES, box);

        // `autofocus`: the box after the code, once drawn.
        onMounted(() => {
            if (props.autofocus) boxes[otpCode(values.value).length]?.focus();
        });

        return () => {
            const nodes = items();
            count = counted(nodes);
            let at = 0;
            const row = nodes.length
                ? nodes.map((node) => (node.type === OtpInput ? h(OtpPlace, { index: at++ }, () => node) : node))
                : Array.from({ length: count }, (_, index) => h(OtpPlace, { index, key: index }, () => h(OtpInput)));
            const { class: className, ...rest } = attrs;

            return h('div', { class: OTP_ROOT_CLASS }, [
                h('div', { ...rest, role: 'group', 'aria-label': kit.value.t('oneTimePasswordInput'), class: [OTP_GROUP_CLASS, className] }, [
                    h('div', { class: otpRowClass(kit.value.config) }, row),
                    phpTruthy(props.error) ? h('p', { class: OTP_ERROR_CLASS }, props.error) : null,
                    props.name ? h('input', { type: 'hidden', name: props.name, value: otpCode(values.value.slice(0, count)) }) : null,
                ]),
            ]);
        };
    },
});
