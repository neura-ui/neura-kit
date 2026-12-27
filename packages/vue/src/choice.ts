import { computed, defineComponent, h, inject, mergeProps, nextTick, onBeforeUnmount, provide, ref, useId, watch, type InjectionKey, type PropType, type Ref, type VNode } from 'vue';
import {
    CHECKBOX_CARD_DESCRIPTION,
    CHECKBOX_CARD_ICON_BOX,
    CHECKBOX_CARD_ICON_BOX_ON,
    CHECKBOX_CARD_LABEL,
    CHECKBOX_CARD_TEXT,
    CHECKBOX_DEFAULT_CLASS,
    CHECKBOX_DESCRIPTION_CLASS,
    CHECKBOX_ROW_CLASS,
    CHECK_MICRO_PATH,
    CHECK_MINI_PATH,
    MINUS_MICRO_PATH,
    MINUS_MINI_PATH,
    PILL_CHECK_PATH,
    RADIO_CARD_ICON_BOX,
    RADIO_ERROR_CLASS,
    RADIO_GROUP_CLASS,
    RADIO_PILL_CHECK,
    RADIO_TEXT,
    RADIO_TITLE,
    RADIO_TITLE_ROW,
    SWITCH_DESCRIPTION_CLASS,
    SWITCH_LABEL_CLASS,
    checkboxCardClass,
    checkboxGroupClass,
    checkboxIconClass,
    checkboxIconMini,
    checkboxIndicatorClass,
    checkboxLabelClass,
    checkboxPillClass,
    checkboxPillIconClass,
    checkboxState,
    radioArrow,
    radioDescriptionClass,
    radioGroupLabelClass,
    radioIndicatorClass,
    radioItemClass,
    radioItemId,
    radioLabelClass,
    radioListClass,
    radioParts,
    stagedClass,
    switchModel,
    toggledValues,
} from '../../shared/src/choice';
import { cx } from '../../shared/src/utils';
import { iconNode, type Icon } from './icon';
import { usePresence } from './presence';
import { useNeuraKit } from './provider';
import { isBlank, safeId } from './utils';

/**
 * <neura::checkbox> (with <neura::checkbox.group>), <neura::radio.group> (with
 * <neura::radio.item>) and <neura::switch> in Vue, with v-model: a boolean for a checkbox and
 * a switch, the ticked values for a checkbox group, the chosen value for a radio group. The
 * attributes go where the views put them: on the root.
 */

const icon = { type: [Object, Function, String] as PropType<Icon>, default: undefined };
/** A boolean prop that can be left out, so a group's value shows through. */
const maybe = { type: Boolean, default: undefined };
const filled = (nodes: VNode[] | undefined) => nodes !== undefined && !isBlank(nodes);
const text = (value: string | undefined) => value !== undefined && value !== null && value !== '';

/** An svg x-show keeps in the page, with the check's x-transition:enter. */
const Shown = defineComponent({
    name: 'NeuraChoiceShown',
    props: { shown: { type: Boolean, required: true }, base: { type: String, required: true } },
    setup(props, { slots }) {
        const el = ref<Element | null>(null);
        const { stage } = usePresence(() => props.shown, el);

        return () => slots.default?.({ ref: el, class: stagedClass(props.base, stage.value), style: stage.value === 'hidden' ? { display: 'none' } : undefined });
    },
});

function mark(kind: 'check' | 'minus', shown: boolean, size: string | undefined): VNode {
    const mini = checkboxIconMini(size);
    const box = mini ? 20 : 16;
    const d = kind === 'check' ? (mini ? CHECK_MINI_PATH : CHECK_MICRO_PATH) : mini ? MINUS_MINI_PATH : MINUS_MICRO_PATH;
    const even = kind === 'check' || mini;

    return h(Shown, { shown, base: checkboxIconClass(size) }, {
        default: (bound: { ref: Ref<Element | null>; class: string; style?: object }) =>
            h('svg', { ref: bound.ref, 'data-slot': 'icon', class: bound.class, style: bound.style, fill: 'currentColor', xmlns: 'http://www.w3.org/2000/svg', width: box, height: box, viewBox: `0 0 ${box} ${box}`, 'aria-hidden': 'true' }, [
                h('path', { ...(even ? { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd' } : {}), d }),
            ]),
    });
}

function tick(shown: boolean, base: string): VNode {
    return h(Shown, { shown, base }, {
        default: (bound: { ref: Ref<Element | null>; class: string; style?: object }) =>
            h('svg', { ref: bound.ref, class: bound.class, fill: 'none', stroke: 'currentColor', viewBox: '0 0 24 24', 'stroke-width': '2.5', style: bound.style }, [
                h('path', { 'stroke-linecap': 'round', 'stroke-linejoin': 'round', d: PILL_CHECK_PATH }),
            ]),
    });
}

/** Space and Enter toggle the focused control, as the views' x-on:keydown does. */
const keys = (toggle: () => void) => (event: KeyboardEvent) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    toggle();
};

const controlState = (on: boolean, mixed: boolean, invalid: boolean) => ({ ...checkboxState(on, mixed), ...(invalid ? { 'aria-invalid': 'true' } : {}) });

// ---- Checkbox ---------------------------------------------------------------------------

interface CheckboxGroupContext {
    values: () => string[];
    toggle: (value: string, checked: boolean) => void;
    variant: () => string | undefined;
    size: () => string | undefined;
    disabled: () => boolean | undefined;
    invalid: () => boolean | undefined;
    indicator: () => boolean | undefined;
}

const GROUP: InjectionKey<CheckboxGroupContext> = Symbol('neura-checkbox-group');

export const Checkbox = defineComponent({
    name: 'NeuraCheckbox',
    props: {
        /** Ticked or not, with v-model. */
        modelValue: maybe,
        defaultChecked: { type: Boolean, default: false },
        /** The hidden checkbox's name: a form sends `value` (or "on") while it is ticked. */
        name: { type: String, default: undefined },
        value: { type: String, default: undefined },
        /** Its text, or the default slot. */
        label: { type: String, default: undefined },
        /** Or the `description` slot. */
        description: { type: String, default: undefined },
        /** Drawn as a dash until it is toggled, and again whenever this changes. */
        indeterminate: { type: Boolean, default: false },
        disabled: maybe,
        invalid: maybe,
        /** xs, sm, md, lg or xl. */
        size: { type: String, default: undefined },
        /** default, pills or cards. */
        variant: { type: String, default: undefined },
        /** A card's icon (or the `icon` slot). */
        icon,
        /** A card's box on the right; on by default. */
        indicator: maybe,
        /** The box's name for screen readers, where there is no text (a table's rows). */
        controlLabel: { type: String, default: undefined },
    },
    emits: ['update:modelValue'],
    setup(props, { slots, emit }) {
        const kit = useNeuraKit();
        const group = inject(GROUP, null);
        const own = ref(props.defaultChecked);
        const mixed = ref(props.indeterminate);
        watch(
            () => props.indeterminate,
            (now) => {
                mixed.value = now;
            },
        );
        const ownId = safeId(useId());
        const [labelId, descriptionId] = [`nk-checkbox-${ownId}`, `desc-${ownId}`];
        const grouped = () => group !== null && props.value !== undefined;
        const on = computed(() => (grouped() ? group!.values().includes(props.value!) : (props.modelValue ?? own.value)));
        const look = computed(() => ({
            size: props.size ?? group?.size(),
            disabled: props.disabled ?? group?.disabled() ?? false,
            invalid: props.invalid ?? group?.invalid() ?? false,
        }));

        const toggle = () => {
            if (look.value.disabled) return;
            const next = !on.value;
            mixed.value = false;
            if (grouped()) group!.toggle(props.value!, next);
            else own.value = next;
            emit('update:modelValue', next);
        };
        const onKeydown = keys(toggle);

        // `keyed` false: drawn in a card, which is the checkbox itself.
        const indicator = (className: string, keyed: boolean, labelledBy?: string, label?: string) => {
            const { disabled, invalid, size } = look.value;
            const { 'aria-checked': checked, 'aria-invalid': wrong, ...state } = controlState(on.value, mixed.value, invalid);

            return h(
                'div',
                {
                    ...(keyed
                        ? { 'aria-checked': checked, 'aria-invalid': wrong, tabindex: disabled ? -1 : 0, type: 'button', role: 'checkbox', ...(disabled ? { 'aria-disabled': 'true' } : {}) }
                        : { 'aria-hidden': 'true' }),
                    ...state,
                    ...(disabled ? { disabled: '' } : {}),
                    'aria-labelledby': labelledBy,
                    'aria-label': label,
                    'data-slot': 'checkbox-indicator',
                    class: cx(checkboxIndicatorClass(look.value, kit.value.config), className),
                    onKeydown: keyed && !disabled ? onKeydown : undefined,
                },
                [mark('check', on.value && !mixed.value, size), mark('minus', mixed.value, size)],
            );
        };

        return () => {
            const { disabled, invalid, size } = look.value;
            const variant = props.variant ?? group?.variant() ?? 'default';
            const labelNodes = text(props.label) ? [props.label] : filled(slots.default?.()) ? slots.default!() : undefined;
            const hasLabel = labelNodes !== undefined;
            const description = text(props.description) ? [props.description] : filled(slots.description?.()) ? slots.description!() : undefined;
            const control = { ...controlState(on.value, mixed.value, invalid), tabindex: disabled ? -1 : 0, role: 'checkbox', onKeydown: disabled ? undefined : onKeydown };

            let body: VNode;
            if (variant === 'pills') {
                body = h('span', { ...control, class: checkboxPillClass(look.value) }, [tick(on.value && !mixed.value, checkboxPillIconClass(size)), ...(labelNodes ?? [])]);
            } else if (variant === 'cards') {
                const describedBy = description ? descriptionId : undefined;
                const iconVNode = iconNode(props.icon, slots.icon?.(), 'size-5', 'icon');
                body = h('div', { ...control, 'aria-describedby': describedBy, class: checkboxCardClass(look.value) }, [
                    iconVNode ? h('div', { class: cx(CHECKBOX_CARD_ICON_BOX, on.value && !mixed.value && CHECKBOX_CARD_ICON_BOX_ON) }, [iconVNode]) : null,
                    h('div', { class: CHECKBOX_CARD_TEXT, style: iconVNode ? undefined : { gridColumn: 'span 2' } }, [
                        hasLabel ? h('span', { class: CHECKBOX_CARD_LABEL }, labelNodes) : h('label', { class: checkboxLabelClass(size), 'data-slot': 'checkbox-label' }),
                        description ? h('span', { id: describedBy, class: CHECKBOX_CARD_DESCRIPTION }, description) : null,
                    ]),
                    (props.indicator ?? group?.indicator() ?? true) ? indicator('z-10 shrink-0', false) : null,
                ]);
            } else {
                body = h('div', { class: CHECKBOX_DEFAULT_CLASS }, [
                    h('div', { class: CHECKBOX_ROW_CLASS }, [
                        indicator('col-start-1', true, hasLabel ? labelId : undefined, hasLabel ? undefined : props.controlLabel),
                        hasLabel ? h('label', { id: labelId, class: checkboxLabelClass(size), 'data-slot': 'checkbox-label' }, labelNodes) : null,
                    ]),
                    description ? h('span', { 'data-slot': 'checkbox-description', class: CHECKBOX_DESCRIPTION_CLASS }, description) : null,
                ]);
            }

            return h('div', { 'data-slot': 'checkbox-wrapper', onClick: toggle }, [
                // What a form sends: ticked, and not disabled.
                h('input', { type: 'checkbox', tabindex: -1, hidden: true, name: props.name, value: props.value, checked: on.value, disabled: disabled || undefined }),
                body,
            ]);
        };
    },
});

export const CheckboxGroup = defineComponent({
    name: 'NeuraCheckboxGroup',
    props: {
        /** The ticked boxes' values, in the order they were ticked, with v-model. */
        modelValue: { type: Array as PropType<string[]>, default: undefined },
        defaultValue: { type: Array as PropType<string[]>, default: undefined },
        /** default, pills or cards, for every box in it. */
        variant: { type: String, default: undefined },
        /** The boxes' size, disabled, invalid and indicator, unless a box sets its own. */
        size: { type: String, default: undefined },
        disabled: maybe,
        invalid: maybe,
        indicator: maybe,
    },
    emits: ['update:modelValue'],
    setup(props, { slots, emit }) {
        const own = ref<string[]>(props.defaultValue ?? []);
        const values = () => props.modelValue ?? own.value;
        let latest: string[] | null = null;
        provide(GROUP, {
            values,
            toggle: (item, checked) => {
                // Two toggles before a render each see the other's.
                const next = toggledValues(latest ?? values(), item, checked);
                latest = next;
                void nextTick(() => (latest = null));
                own.value = next;
                emit('update:modelValue', next);
            },
            variant: () => props.variant,
            size: () => props.size,
            disabled: () => props.disabled,
            invalid: () => props.invalid,
            indicator: () => props.indicator,
        });

        return () => h('div', { class: checkboxGroupClass(props.variant), 'data-slot': 'checkbox-group' }, slots.default?.());
    },
});

// ---- Radio ------------------------------------------------------------------------------

interface RadioContext {
    name: () => string;
    /** What the items' ids end with: the name, or the group's own id. */
    scope: () => string;
    current: () => string | null;
    select: (value: string) => void;
    /** The first item marked `checked`, which stands for the value while there is none. */
    first: { value: string | undefined };
    variant: () => string;
    disabled: () => boolean;
    indicator: () => boolean;
    /** Each item's way to put its radio back as the state says. */
    items: Set<() => void>;
}

const RADIO: InjectionKey<RadioContext> = Symbol('neura-radio-group');

export const RadioGroup = defineComponent({
    name: 'NeuraRadioGroup',
    props: {
        /** The chosen value, with v-model. */
        modelValue: { type: String as PropType<string | null>, default: undefined },
        defaultValue: { type: String as PropType<string | null>, default: null },
        /** The radios' name, which a form sends. */
        name: { type: String, default: '' },
        /** Or the `label` slot. */
        label: { type: String, default: undefined },
        /** Or the `error` slot. */
        error: { type: String, default: undefined },
        direction: { type: String, default: 'vertical' },
        /** default, segmented, cards or pills. */
        variant: { type: String, default: 'default' },
        disabled: { type: Boolean, default: false },
        /** The dot (default, segmented) or the cards' circle; on by default. */
        indicator: { type: Boolean, default: true },
        labelClass: { type: String, default: undefined },
        /** Classes for the list around the items. */
        wrapperClass: { type: String, default: undefined },
    },
    emits: ['update:modelValue'],
    setup(props, { slots, emit }) {
        const kit = useNeuraKit();
        const own = ref<string | null>(props.defaultValue);
        const items = new Set<() => void>();
        const id = 'radio-group-' + safeId(useId());
        provide(RADIO, {
            name: () => props.name,
            scope: () => props.name || id,
            current: () => (props.modelValue !== undefined ? props.modelValue : own.value),
            select: (value) => {
                own.value = value;
                emit('update:modelValue', value);
                // A parent that keeps its value: the radio the browser ticked goes back.
                void nextTick(() => items.forEach((sync) => sync()));
            },
            first: { value: undefined },
            variant: () => props.variant,
            disabled: () => props.disabled,
            indicator: () => props.indicator,
            items,
        });

        return () => {
            const label = text(props.label) ? [props.label] : filled(slots.label?.()) ? slots.label!() : undefined;
            const error = text(props.error) ? [props.error] : filled(slots.error?.()) ? slots.error!() : undefined;

            return h('div', { 'data-slot': 'group-controller', class: RADIO_GROUP_CLASS }, [
                label ? h('label', { id: `${id}-label`, class: radioGroupLabelClass(props.labelClass) }, label) : null,
                h('div', { role: 'radiogroup', onKeydown: (event: KeyboardEvent) => radioArrow(event, event.currentTarget as HTMLElement), class: radioListClass({ direction: props.direction, variant: props.variant, wrapperClass: props.wrapperClass }, kit.value.config), 'aria-labelledby': label ? `${id}-label` : undefined }, slots.default?.()),
                error ? h('p', { class: RADIO_ERROR_CLASS }, error) : null,
            ]);
        };
    },
});

const LONE: RadioContext = { name: () => '', scope: () => '', current: () => null, select: () => {}, first: { value: undefined }, variant: () => 'default', disabled: () => false, indicator: () => true, items: new Set() };

export const RadioItem = defineComponent({
    name: 'NeuraRadioItem',
    props: {
        value: { type: String, required: true },
        /** Or the `label` slot. */
        label: { type: String, default: undefined },
        /** Chosen while the group has no value; the first such item wins. */
        checked: { type: Boolean, default: false },
        disabled: maybe,
        /** Or the `description` slot. */
        description: { type: String, default: undefined },
        /** Drawn in the segmented and the card items (or the `icon` slot). */
        icon,
        iconClass: { type: String, default: '' },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();
        const group = inject(RADIO, LONE);
        const input = ref<HTMLInputElement | null>(null);
        const selected = () => {
            if (props.checked && group.current() == null && group.first.value === undefined) group.first.value = props.value;

            return (group.current() ?? group.first.value) === props.value;
        };
        const sync = () => {
            if (input.value) input.value.checked = selected();
        };
        group.items.add(sync);
        onBeforeUnmount(() => group.items.delete(sync));

        return () => {
            const variant = group.variant();
            const off = props.disabled ?? group.disabled();
            const id = radioItemId(props.value, group.scope());
            const description = text(props.description) ? [props.description] : filled(slots.description?.()) ? slots.description!() : undefined;
            const label = text(props.label) ? [props.label] : slots.label?.();
            const describedBy = description ? `${id}-desc` : undefined;
            const cardIcon = iconNode(props.icon, slots.icon?.(), cx('size-5', props.iconClass), 'icon');
            const inlineIcon = iconNode(props.icon, slots.icon?.(), props.iconClass, 'icon');
            const parts = radioParts(variant, group.indicator(), cardIcon !== null, description !== undefined);
            const on = selected();
            const dot = () => h('div', { class: radioIndicatorClass(), 'data-slot': 'radio-item-indicator', 'aria-hidden': 'true' });
            const extra = slots.default?.();

            return h('div', { class: radioItemClass(variant, off, kit.value.config) }, [
                h('input', {
                    ref: input,
                    'data-slot': 'radio-item-control',
                    class: 'peer sr-only',
                    name: group.name(),
                    id,
                    value: props.value,
                    type: 'radio',
                    checked: on,
                    onChange: () => group.select(props.value),
                    'aria-describedby': describedBy,
                    disabled: off || undefined,
                }),
                h(
                    'label',
                    {
                        for: id,
                        class: radioLabelClass(variant, group.indicator(), kit.value.config),
                        onClick: (event: MouseEvent) => {
                            // Another group with the same values and name holds the same id:
                            // its radio would be the one chosen. Choose this item's.
                            const own = input.value;
                            if (own && own.ownerDocument.getElementById(id) !== own) {
                                event.preventDefault();
                                own.click();
                            }
                        },
                    },
                    [
                        parts.leadingIndicator ? dot() : null,
                        parts.cardIcon ? h('div', { class: RADIO_CARD_ICON_BOX }, [cardIcon]) : null,
                        h('div', { class: RADIO_TEXT }, [
                            h('div', { class: RADIO_TITLE_ROW }, [parts.inlineIcon ? inlineIcon : null, h('span', { class: RADIO_TITLE }, label)]),
                            parts.description ? h('p', { 'data-slot': 'radio-item-control-description', id: describedBy, class: radioDescriptionClass(variant) }, description) : null,
                        ]),
                        parts.trailingIndicator ? dot() : null,
                        parts.pillCheck ? tick(on, RADIO_PILL_CHECK) : null,
                    ],
                ),
                parts.slot && filled(extra) ? h('div', { class: 'mt-2' }, extra) : null,
            ]);
        };
    },
});

// ---- Switch -----------------------------------------------------------------------------

export const Switch = defineComponent({
    name: 'NeuraSwitch',
    inheritAttrs: false,
    props: {
        /** On or off, with v-model. */
        modelValue: maybe,
        defaultChecked: { type: Boolean, default: false },
        /** A hidden input sends "1" or "0" under this name. */
        name: { type: String, default: undefined },
        /** Or the `label` slot. */
        label: { type: String, default: undefined },
        /** Or the `description` slot. */
        description: { type: String, default: undefined },
        disabled: { type: Boolean, default: false },
        /** Where the switch sits beside its label: right (default) or left. */
        align: { type: String, default: undefined },
        maxWidth: { type: String, default: undefined },
        /** sm, md or lg. */
        size: { type: String, default: undefined },
        switchClass: { type: String, default: undefined },
        thumbClass: { type: String, default: undefined },
        /** Icons in the thumb, on and off (or the `iconOn` and `iconOff` slots). */
        iconOn: icon,
        iconOff: icon,
        onClass: { type: String, default: undefined },
        offClass: { type: String, default: undefined },
        thumbOnClass: { type: String, default: undefined },
        thumbOffClass: { type: String, default: undefined },
    },
    emits: ['update:modelValue'],
    setup(props, { attrs, slots, emit }) {
        const kit = useNeuraKit();
        const own = ref(props.defaultChecked);
        const on = computed(() => props.modelValue ?? own.value);
        const generated = 'nk-switch-' + safeId(useId());
        const toggle = () => {
            if (props.disabled) return;
            const next = !on.value;
            own.value = next;
            emit('update:modelValue', next);
        };

        return () => {
            const id = props.name ?? generated;
            const look = switchModel(props, on.value, kit.value.config);
            const label = text(props.label) ? [props.label] : filled(slots.label?.()) ? slots.label!() : undefined;
            const description = text(props.description) ? [props.description] : filled(slots.description?.()) ? slots.description!() : undefined;
            const shown = (node: VNode | null, visible: boolean) => (node && !visible ? h(node, { style: { display: 'none' } }) : node);

            // The switch itself is what the app names, not the box around it.
            const { 'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledBy, ...rest } = attrs;

            return h('div', mergeProps({ class: look.wrapper, onClick: toggle }, rest), [
                h('div', { class: look.row }, [
                    h('button', { type: 'button', role: 'switch', 'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledBy ?? (label && !ariaLabel ? `${id}-label` : undefined), disabled: props.disabled, 'aria-checked': on.value ? 'true' : 'false', class: look.track }, [
                        h('span', { class: look.thumb }, [
                            shown(iconNode(props.iconOn, slots.iconOn?.(), look.iconOn, 'icon'), on.value),
                            shown(iconNode(props.iconOff, slots.iconOff?.(), look.iconOff, 'icon'), !on.value),
                        ]),
                    ]),
                    label ? h('label', { id: `${id}-label`, class: SWITCH_LABEL_CLASS }, label) : null,
                    props.name ? h('input', { type: 'hidden', name: props.name, value: on.value ? '1' : '0' }) : null,
                ]),
                description ? h('p', { class: SWITCH_DESCRIPTION_CLASS }, description) : null,
            ]);
        };
    },
});
