import { defineComponent, h, mergeProps, nextTick, onBeforeUnmount, onMounted, ref, watch, type PropType, type VNode } from 'vue';
import {
    COPIED_ICON_CLASS,
    COPY_ICON_CLASS,
    INPUT_ACTIONS_CLASS,
    INPUT_GRID_CLASS,
    INPUT_LEFT_ICON_CLASS,
    INPUT_OPTION_CLASS,
    INPUT_RIGHT_ICON_CLASS,
    REVEALED_ICON_CLASS,
    REVEAL_ICON_CLASS,
    clearField,
    copyField,
    fitTextarea,
    followTextarea,
    inputModel,
    textareaClass,
} from '../../shared/src/field';
import { iconNode, type Icon } from './icon';
import { naturalIconSize } from '../../shared/src/utils';
import { OutlineIcon } from './icons';
import { useNeuraKit } from './provider';
import { isBlank } from './utils';

/**
 * <neura::input> and <neura::textarea> in Vue, with v-model. The class goes on the wrapper,
 * every other attribute and listener on the native field, as the view puts its attributes on
 * the <input>.
 */

const icon = { type: [Object, Function, String] as PropType<Icon>, default: undefined };

export const Input = defineComponent({
    name: 'NeuraInput',
    inheritAttrs: false,
    props: {
        modelValue: { type: [String, Number], default: undefined },
        /** A box before the field; the `prefix` slot takes markup. */
        prefix: { type: String, default: undefined },
        /** A box after the field; the `suffix` slot takes markup. */
        suffix: { type: String, default: undefined },
        /** An icon in the box before the field, when there is no prefix. */
        prefixIcon: icon,
        suffixIcon: icon,
        /** An icon inside the field, on the left (or the `leftIcon` slot). */
        leftIcon: icon,
        /** An icon inside the field, on the right, after the buttons (or the `rightIcon` slot). */
        rightIcon: icon,
        /** A button that empties the field. */
        clearable: { type: Boolean, default: false },
        /** A button that copies the value; it dispatches `clipboard:copied` or `clipboard:error`. */
        copyable: { type: Boolean, default: false },
        /** A button that shows and hides a password. */
        revealable: { type: Boolean, default: false },
        /** Drawn as an error (Blade reads it from the request's errors). */
        invalid: { type: Boolean, default: false },
        type: { type: String, default: 'text' },
        /** xs, sm, md, lg or xl. */
        size: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        shadow: { type: String, default: undefined },
    },
    emits: ['update:modelValue'],
    setup(props, { attrs, slots, emit, expose }) {
        const kit = useNeuraKit();
        const field = ref<HTMLInputElement | null>(null);
        const revealed = ref(false);
        const copied = ref(false);
        let timer: ReturnType<typeof setTimeout> | undefined;
        let alive = true;
        onBeforeUnmount(() => {
            alive = false;
            clearTimeout(timer);
        });
        expose({ field, focus: () => field.value?.focus() });

        const copy = (event: MouseEvent) => {
            void copyField(event.currentTarget as Element).then((done) => {
                if (!done || !alive) return;
                copied.value = true;
                clearTimeout(timer);
                timer = setTimeout(() => (copied.value = false), 2000);
            });
        };

        /** The prefix or suffix box: the slot, else the text, else the icon. */
        const box = (nodes: VNode[] | undefined, text: string | undefined, given: Icon | undefined, iconNodes: VNode[] | undefined, slot: string, className: string) => {
            const content = nodes && !isBlank(nodes) ? nodes : text !== undefined && text.trim() !== '' ? text : null;
            const drawn = content ?? iconNode(given, iconNodes, '', 'icon', naturalIconSize('outline'));

            return drawn === null ? null : h('div', { class: className, 'data-slot': slot }, drawn);
        };

        return () => {
            const { class: className, ...rest } = attrs;
            const left = iconNode(props.leftIcon, slots.leftIcon?.(), INPUT_LEFT_ICON_CLASS, 'left-icon');
            const right = iconNode(props.rightIcon, slots.rightIcon?.(), INPUT_RIGHT_ICON_CLASS, 'input-option', naturalIconSize('outline'));
            const icons = [props.clearable, props.copyable, props.revealable, right !== null].filter(Boolean).length;
            const model = inputModel({ size: props.size, rounded: props.rounded, shadow: props.shadow, invalid: props.invalid, icons, leftIcon: left !== null, type: props.type, clearable: props.clearable }, kit.value.config);
            const t = kit.value.t;
            const copyLabel = copied.value ? t('copied', undefined, 'Copied!') : t('copyToClipboard', undefined, 'Copy to clipboard');
            const revealLabel = revealed.value ? t('hidePassword', undefined, 'Hide password') : t('showPassword', undefined, 'Show password');

            return h('div', { class: [model.wrapper, className] }, [
                box(slots.prefix?.(), props.prefix, props.prefixIcon, slots.prefixIcon?.(), 'input-prefix', model.extra),
                h('div', { class: INPUT_GRID_CLASS, style: { '--icon-count': String(icons), '--icon-width': '2rem', gridTemplateColumns: model.columns } }, [
                    left,
                    h(
                        'input',
                        mergeProps(rest, {
                            ref: field,
                            class: model.control,
                            type: props.revealable && revealed.value ? 'text' : props.type,
                            'data-slot': 'control',
                            'data-control-id': 'input',
                            ...(props.modelValue !== undefined ? { value: props.modelValue } : {}),
                            // The view writes `invalid`; aria-invalid tells a screen reader too.
                            ...(props.invalid ? { invalid: '', 'aria-invalid': rest['aria-invalid'] ?? 'true' } : {}),
                            onInput: (event: Event) => emit('update:modelValue', (event.target as HTMLInputElement).value),
                        }),
                    ),
                    h('div', { class: INPUT_ACTIONS_CLASS, 'data-slot': 'input-actions' }, [
                        props.copyable
                            ? h('button', { 'data-slot': 'input-option', type: 'button', class: INPUT_OPTION_CLASS, 'data-slot-copied': copied.value ? 'true' : undefined, 'aria-label': copyLabel, title: copyLabel, onClick: copy }, [
                                  h(OutlineIcon, { name: 'clipboard-document-check', class: COPIED_ICON_CLASS, 'data-slot': 'icon', 'aria-hidden': 'true' }),
                                  h(OutlineIcon, { name: 'clipboard-document', class: COPY_ICON_CLASS, 'data-slot': 'icon', 'aria-hidden': 'true' }),
                              ])
                            : null,
                        props.clearable
                            ? h('button', { 'data-slot': 'input-option', type: 'button', class: INPUT_OPTION_CLASS, 'aria-label': kit.value.t('clear', undefined, 'Clear'), onClick: (event: MouseEvent) => clearField(event.currentTarget as Element) }, [
                                  h(OutlineIcon, { name: 'x-mark', 'data-slot': 'icon' }),
                              ])
                            : null,
                        props.revealable
                            ? h(
                                  'button',
                                  {
                                      'data-slot': 'input-option',
                                      type: 'button',
                                      class: INPUT_OPTION_CLASS,
                                      'data-slot-revealed': revealed.value ? 'true' : undefined,
                                      'aria-label': revealLabel,
                                      title: revealLabel,
                                      onClick: () => (revealed.value = !revealed.value),
                                  },
                                  [
                                      h(OutlineIcon, { name: 'eye-slash', class: REVEALED_ICON_CLASS, 'data-slot': 'icon', 'aria-hidden': 'true' }),
                                      h(OutlineIcon, { name: 'eye', class: REVEAL_ICON_CLASS, 'data-slot': 'icon', 'aria-hidden': 'true' }),
                                  ],
                              )
                            : null,
                        right,
                    ]),
                ]),
                box(slots.suffix?.(), props.suffix, props.suffixIcon, slots.suffixIcon?.(), 'input-suffix', model.extra),
            ]);
        };
    },
});

/** A textarea as tall as its text: fitted once it shows, as it is typed in, on a window resize, and when its v-model changes. */
export const Textarea = defineComponent({
    name: 'NeuraTextarea',
    props: {
        modelValue: { type: String, default: undefined },
        /** none, both, horizontal or vertical. */
        resize: { type: String, default: undefined },
        invalid: { type: Boolean, default: false },
        rows: { type: [Number, String], default: 3 },
    },
    emits: ['update:modelValue'],
    setup(props, { emit, expose }) {
        const kit = useNeuraKit();
        const field = ref<HTMLTextAreaElement | null>(null);
        const fit = () => {
            if (field.value) fitTextarea(field.value, props.rows);
        };
        let stop: (() => void) | undefined;
        onMounted(() => {
            if (field.value) stop = followTextarea(field.value, fit);
        });
        onBeforeUnmount(() => stop?.());
        // A value set from code, which Blade's never fits (only typing does).
        watch(() => props.modelValue, () => void nextTick(fit));
        expose({ field, focus: () => field.value?.focus() });

        return () =>
            h('textarea', {
                ref: field,
                class: textareaClass({ invalid: props.invalid, resize: props.resize }, kit.value.config),
                rows: props.rows,
                // The view writes data-slot twice on an invalid textarea: the page keeps the first.
                'data-slot': props.invalid ? 'invalid' : 'textarea',
                ...(props.invalid ? { 'aria-invalid': 'true' } : {}),
                ...(props.modelValue !== undefined ? { value: props.modelValue } : {}),
                onInput: (event: Event) => {
                    emit('update:modelValue', (event.target as HTMLTextAreaElement).value);
                    fit();
                },
                onKeydown: fit,
            });
    },
});
