import { Fragment, Teleport, defineComponent, h, inject, mergeProps, onBeforeUnmount, onMounted, onUpdated, provide, ref, watch, type InjectionKey, type PropType, type Ref, type VNode } from 'vue';
import { anchor } from '../../shared/src/anchor';
import { menuClass } from '../../shared/src/presence';
import { filledValue, phpTruthy } from '../../shared/src/utils';
import {
    BG_CHECK_PATH,
    BG_CHEVRON_PATH,
    BG_DEFAULTS,
    BG_MENU_KEY,
    bgItems,
    bgItemStyle,
    bgMorphGlyphs,
    bgSegment,
    bgTone,
    buttonGroupLook,
    buttonGroupMachine,
    phpJson,
    phpString,
    type ButtonGroupItem as ButtonGroupItemShape,
    type ButtonGroupMachine,
    type ButtonGroupOptions,
    type ButtonGroupStep,
    EBG_CHECK_PATH,
    EBG_DEFAULTS,
    ebgColor,
    ebgConfirmDuration,
    ebgItemColor,
    ebgItemId,
    ebgRest,
    ebgTone,
    expandingGroupLook,
    expandingGroupMachine,
    type ExpandingGroupItem,
    type ExpandingGroupMachine,
    type ExpandingGroupOptions,
} from '../../shared/src/groups';
import { iconNode, slottedIcon, type Icon } from './icon';
import { useMenuPresence } from './presence';
import { useNeuraKit } from './provider';
import { Spinner } from './spinner';
import { cx, isBlank } from './utils';

/** A style the view writes as text ("--nk-ebg-tone: …;"), as an object Vue sets property by property. */
function styleOf(text: string | undefined): Record<string, string> | undefined {
    if (!text) return undefined;
    return Object.fromEntries(text.split(';').map((part) => part.split(':')).filter(([name]) => name?.trim()).map(([name, ...value]) => [name.trim(), value.join(':').trim()]));
}

/* ------------------------------------------------------------------------------------------ */
/* ExpandingButtonGroup                                                                         */
/* ------------------------------------------------------------------------------------------ */

interface EbgShared {
    machine: ExpandingGroupMachine;
    actions: WeakMap<HTMLElement, () => (() => unknown) | undefined>;
}

const EBG: InjectionKey<EbgShared> = Symbol('neura-expanding-group');

export type ExpandingButtonGroupItemData = ExpandingGroupItem<Icon>;

/**
 * One button of an expanding group (expanding-button-group/button.blade.php): drawn once, as
 * the view draws it; its width, tab stop, glyph, word and state are the script's, on the DOM.
 */
const EbgButton = defineComponent({
    name: 'NeuraExpandingGroupButton',
    inheritAttrs: false,
    props: {
        itemId: { type: String, required: true },
        label: { type: String, default: '' },
        icon: { type: [Object, String, Function] as PropType<Icon>, default: undefined },
        onSelect: { type: Function as PropType<() => unknown>, default: undefined },
        doneLabel: { type: String, default: undefined },
        color: { type: String, default: '' },
        disabled: { type: Boolean, default: false },
        expanded: { type: Boolean, default: false },
    },
    setup(props, { attrs, slots }) {
        const shared = inject(EBG, null);
        // What the script writes, as the server drew it: never drawn again.
        const first = { expanded: props.expanded };
        const el = ref<HTMLElement | null>(null);
        const register = () => {
            if (el.value) shared?.actions.set(el.value, () => props.onSelect);
        };
        onMounted(register);

        return () => {
            const done = props.doneLabel !== undefined && props.doneLabel !== null && String(props.doneLabel).trim() !== '' ? String(props.doneLabel) : null;
            const icon: VNode | null = slottedIcon(props.icon, slots.icon?.());

            return h(
                'button',
                mergeProps(
                    { class: 'nk-ebg-item', style: styleOf(ebgTone(props.color)) },
                    attrs,
                    {
                        ref: el,
                        type: 'button',
                        'data-ebg-item': '',
                        'data-id': props.itemId,
                        'data-done': done ?? undefined,
                        'data-color': props.color !== '' ? props.color : undefined,
                        'data-state': 'idle',
                        'data-expanded': first.expanded ? '' : undefined,
                        'aria-label': props.label,
                        'aria-disabled': props.disabled ? 'true' : undefined,
                        onPointerdown: (event: PointerEvent) => shared?.machine.notePress(event, event.currentTarget as HTMLButtonElement),
                        onClick: (event: MouseEvent) => shared?.machine.itemClick(event.currentTarget as HTMLButtonElement),
                        onFocus: (event: FocusEvent) => shared?.machine.noteFocus(event.currentTarget as HTMLButtonElement),
                    },
                ),
                [
                    h('span', { class: 'nk-ebg-icon', 'aria-hidden': 'true' }, [
                        h('span', { class: 'nk-ebg-glyph', 'data-glyph': 'icon', 'data-on': '' }, icon ? [icon] : []),
                        h('span', { class: 'nk-ebg-glyph', 'data-glyph': 'check' }, [
                            h('svg', { class: 'nk-ebg-check', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, [h('path', { d: EBG_CHECK_PATH })]),
                        ]),
                        h('span', { class: 'nk-ebg-glyph', 'data-glyph': 'busy' }, [h(Spinner, { variant: 'ring', size: 'xs', color: 'current' })]),
                    ]),
                    h('span', { class: 'nk-ebg-label', 'aria-hidden': 'true' }, [
                        h('span', { class: 'nk-ebg-word', 'data-word': 'rest', 'data-on': '' }, props.label),
                        done !== null ? h('span', { class: 'nk-ebg-word', 'data-word': 'done' }, done) : null,
                        h('span', { class: 'nk-ebg-sizer', 'data-sizer': '' }, [h('span', null, props.label), done !== null ? h('span', null, done) : null]),
                    ]),
                ],
            );
        };
    },
});

/**
 * <neura::expanding-button-group> in Vue: one action always shows its label; the pointer or
 * the keyboard moves it, the others sliding aside. An action done draws a check and its done
 * label. The markup is the view's, drawn once; the widths, the glyphs and the tab stop are its
 * script's (shared/src/groups.ts), on the DOM. Items (<ExpandingButtonGroupItem>) may follow
 * `items` in the default slot.
 */
export const ExpandingButtonGroup = defineComponent({
    name: 'NeuraExpandingButtonGroup',
    inheritAttrs: false,
    props: {
        label: { type: String, default: EBG_DEFAULTS.label },
        items: { type: Array as PropType<ExpandingButtonGroupItemData[]>, default: () => [] },
        size: { type: String, default: undefined },
        variant: { type: String, default: undefined },
        color: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        shadow: { type: String, default: undefined },
        defaultExpanded: { type: String, default: undefined },
        confirmDuration: { type: [Number, String], default: EBG_DEFAULTS.confirmDuration },
    },
    setup(props, { attrs, slots }) {
        const kit = useNeuraKit();
        const announcement = ref('');
        const options = (): ExpandingGroupOptions => ({ defaultExpanded: ebgRest(props.items, props.defaultExpanded), confirmDuration: ebgConfirmDuration(props.confirmDuration) });
        const actions: EbgShared['actions'] = new WeakMap();
        const machine = expandingGroupMachine(options, { announce: (text) => (announcement.value = text), action: (button) => actions.get(button)?.() });
        provide(EBG, { machine, actions });
        const root = ref<HTMLElement | null>(null);

        onMounted(() => machine.attach(root.value!));
        onBeforeUnmount(() => machine.detach());
        watch(
            () => props.items.map(ebgItemId).join('\u0000'),
            () => machine.refresh(),
            { flush: 'post' },
        );

        return () => {
            const look = expandingGroupLook({ size: props.size, variant: props.variant, color: props.color, rounded: props.rounded, shadow: props.shadow }, kit.value.config);
            const rest = ebgRest(props.items, props.defaultExpanded);

            return h(
                'div',
                mergeProps({ class: look.className, style: styleOf(look.tone) }, attrs, {
                    ref: root,
                    role: 'toolbar',
                    'aria-label': props.label,
                    'aria-orientation': 'horizontal',
                    'data-size': look.size,
                    'data-variant': look.variant,
                    'data-color': look.dataColor,
                    onPointermove: (event: PointerEvent) => machine.pointerMove(event),
                    onPointerleave: (event: PointerEvent) => machine.pointerLeave(event),
                    onKeydown: (event: KeyboardEvent) => machine.keyDown(event),
                    onFocusout: (event: FocusEvent) => machine.focusOut(event),
                }),
                [
                    ...props.items.map((item, index) => {
                        const id = ebgItemId(item);
                        return h(EbgButton, {
                            key: `${index}:${id}`,
                            itemId: id,
                            label: String(item.label ?? ''),
                            icon: item.icon,
                            onSelect: item.onSelect,
                            doneLabel: item.doneLabel,
                            color: ebgItemColor(item.color, look.color),
                            disabled: !!item.disabled,
                            expanded: (item.id ?? null) === rest,
                        });
                    }),
                    slots.default?.(),
                    h('span', { class: 'sr-only', role: 'status', 'aria-live': 'polite' }, announcement.value),
                ],
            );
        };
    },
});

/** <neura::expanding-button-group.item>: an action of the group's slot (its own colour only, as in the view). */
export const ExpandingButtonGroupItem = defineComponent({
    name: 'NeuraExpandingButtonGroupItem',
    inheritAttrs: false,
    props: {
        id: { type: String, required: true },
        label: { type: String, required: true },
        icon: { type: [Object, String, Function] as PropType<Icon>, default: undefined },
        onSelect: { type: Function as PropType<() => unknown>, default: undefined },
        doneLabel: { type: String, default: undefined },
        color: { type: String, default: undefined },
        disabled: { type: Boolean, default: false },
    },
    setup(props, { attrs, slots }) {
        return () =>
            h(
                EbgButton as never,
                mergeProps(attrs, { itemId: props.id, label: props.label, icon: props.icon, onSelect: props.onSelect, doneLabel: props.doneLabel, color: ebgColor(props.color), disabled: props.disabled, expanded: false }) as never,
                slots.icon ? { icon: slots.icon } : undefined,
            );
    },
});

/* ------------------------------------------------------------------------------------------ */
/* ButtonGroup                                                                                  */
/* ------------------------------------------------------------------------------------------ */

interface BgShared {
    machine: ButtonGroupMachine;
    /** Bumped each time what the machine draws changes: the segments draw again. */
    version: Ref<number>;
    disabled: () => boolean;
}

const BG: InjectionKey<BgShared> = Symbol('neura-button-group');
const HIDDEN = { display: 'none' };
const SHOWN = { display: '' };
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

export type ButtonGroupItemData = ButtonGroupItemShape<Icon>;

/** An item of the dropdown (`dropdown.items`). */
export interface ButtonGroupMenuItem {
    label?: string;
    icon?: Icon;
    color?: string;
    disabled?: boolean;
    /** The view's method. */
    onSelect?: () => unknown;
}

/** Whether the slot holds a segment: the view draws buttons alone as a plain cluster. */
function holdsSegment(nodes: VNode[] | undefined): boolean {
    return (nodes ?? []).some((node) => {
        if (node.type === Fragment) return holdsSegment(node.children as VNode[]);
        const own = (node.props as { class?: unknown } | null)?.class;
        return node.type === ButtonGroupItem || (typeof own === 'string' && own.includes('nk-group-segment'));
    });
}

/** <neura::icon name="check">: an item's confirmation by default. */
const check = () =>
    h('svg', { 'data-slot': 'icon', stroke: 'currentColor', xmlns: 'http://www.w3.org/2000/svg', width: '24', height: '24', viewBox: '0 0 24 24', fill: 'none' }, [h('path', { d: BG_CHECK_PATH, 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })]);

/** A number's columns, drawn once: the script rolls them, adds and takes them away. */
const ReelTrack = defineComponent({
    name: 'NeuraButtonGroupReel',
    props: { digits: { type: String, required: true } },
    setup(props) {
        const digits = [...props.digits].map(Number);

        return () =>
            h(
                'span',
                { class: 'nk-group-reel-track' },
                digits.map((digit, index) =>
                    h('span', { key: index, class: 'nk-group-reel-column', 'data-digit': digit }, [
                        h('span', { class: 'nk-group-reel-sizer' }, '0'),
                        ...DIGITS.map((glyph) => h('span', { key: glyph, class: 'nk-group-reel-glyph', 'data-on': glyph === digit ? '' : undefined }, String(glyph))),
                    ]),
                ),
            );
    },
});

/** A text's glyphs, drawn once: the script morphs them, and sizes the frame. */
const MorphTrack = defineComponent({
    name: 'NeuraButtonGroupMorph',
    props: { text: { type: String, required: true } },
    setup(props) {
        const glyphs = bgMorphGlyphs(props.text);

        return () =>
            h('span', { class: 'nk-group-morph-frame' }, [
                h(
                    'span',
                    { class: 'nk-group-morph-track' },
                    glyphs.map((glyph) => h('span', { key: glyph.key, class: 'nk-group-morph-glyph', 'data-glyph': glyph.key }, glyph.char === ' ' ? '\u00a0' : glyph.char)),
                ),
            ]);
    },
});

/**
 * One segment (button-group/segment.blade.php); its `icon` and `confirmIcon` slots in place of
 * the props. A counter's value changes by `data-reel` or `data-morph`, which the script
 * watches: its glyphs are the script's.
 */
const BgSegment = defineComponent({
    name: 'NeuraButtonGroupSegment',
    props: { item: { type: Object as PropType<ButtonGroupItemData & ButtonGroupStep>, required: true } },
    setup(props, { slots }) {
        const shared = inject(BG, null);

        return () => {
            void shared?.version.value;
            const item = props.item;
            const icon = slottedIcon(item.icon, slots.icon?.());
            const confirmIcon = slottedIcon(item.confirmIcon, slots.confirmIcon?.());
            const hasIcon = icon !== null;
            const model = bgSegment(item, hasIcon);
            const confirming = shared ? shared.machine.view().confirmId === model.id : false;
            const quiet = shared ? shared.machine.quiet(model.id) : null;
            const collapsible = model.collapsible ? '' : undefined;
            const value = model.reel
                ? h('span', { class: 'nk-group-value nk-group-reel', 'data-reel': model.reel.value, 'data-min': model.reel.min ?? undefined, 'data-max': model.reel.max ?? undefined }, [
                      h(ReelTrack, { digits: model.reel.digits.join('') }),
                      model.reel.suffix !== '' ? h('span', { class: 'nk-group-reel-suffix' }, model.reel.suffix) : null,
                  ])
                : model.morph
                  ? h('span', { class: 'nk-group-value nk-group-morph', 'data-morph': model.morph.text, 'data-values': model.morph.values.length ? phpJson(model.morph.values) : undefined }, [h(MorphTrack, { text: model.morph.text })])
                  : !model.iconOnly
                    ? h('span', { class: 'nk-group-label', 'data-collapsible': collapsible }, model.label)
                    : null;

            return h(
                model.tag,
                {
                    ...(model.tag === 'a' ? { href: model.href ?? undefined } : { type: 'button' }),
                    class: 'nk-group-segment',
                    'data-key': model.id,
                    'data-icon-only': model.iconOnly ? '' : undefined,
                    'data-collapsible': collapsible,
                    'aria-disabled': model.disabled ? 'true' : undefined,
                    'aria-label': model.named ? model.label : undefined,
                    title: model.named ? model.label : undefined,
                    'data-quiet': quiet ?? undefined,
                    // '' as the view's x-bind writes it, a link's too (true would be written "true" there).
                    disabled: shared?.disabled() ? '' : undefined,
                    onClick: () => shared?.machine.select(model.payload),
                },
                [
                    h('span', { class: 'nk-group-content', 'aria-hidden': 'true' }, [
                        h('span', { class: 'nk-group-grid' }, [
                            ...model.sizers.map((text, index) =>
                                h('span', { key: index, class: 'nk-group-sizer' }, [hasIcon ? h('span', { class: 'nk-group-icon-box', 'aria-hidden': 'true' }) : null, h('span', { class: 'nk-group-label', 'data-collapsible': collapsible }, text)]),
                            ),
                            h('span', { class: 'nk-group-phase', 'data-on': confirming ? undefined : '' }, [hasIcon ? h('span', { class: 'nk-group-icon', 'aria-hidden': 'true' }, [icon]) : null, value]),
                            model.hasConfirm
                                ? h('span', { class: 'nk-group-phase nk-group-phase-in', 'data-on': confirming ? '' : undefined }, [
                                      h('span', { class: 'nk-group-icon', 'aria-hidden': 'true' }, [confirmIcon ?? check()]),
                                      h('span', { class: 'nk-group-label' }, model.confirm ?? ''),
                                  ])
                                : null,
                        ]),
                    ]),
                    !model.named ? h('span', { class: 'sr-only' }, model.spoken(confirming)) : null,
                ],
            );
        };
    },
});

const groupProps = {
    label: { type: String, default: BG_DEFAULTS.label },
    items: { type: Array as PropType<ButtonGroupItemData[]>, default: () => [] },
    /** The menu behind the chevron: its name and its items. */
    dropdown: { type: Object as PropType<{ label?: string; items?: ButtonGroupMenuItem[] } | null>, default: null },
    variant: { type: String, default: undefined },
    size: { type: String, default: undefined },
    color: { type: String, default: undefined },
    rounded: { type: String, default: undefined },
    shadow: { type: String, default: undefined },
    orientation: { type: String, default: 'horizontal' },
    /** The labels of the items with an icon fold away when the group runs out of room. */
    collapseLabels: { type: Boolean, default: true },
    disabled: { type: Boolean, default: false },
    /** Buttons alone (no items, no menu): drawn touching. */
    attached: { type: Boolean, default: true },
    /** Buttons alone: stacked. */
    vertical: { type: Boolean, default: false },
};

const SegmentedGroup = defineComponent({
    name: 'NeuraButtonGroupSegments',
    inheritAttrs: false,
    props: groupProps,
    setup(props, { attrs, slots }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const root = ref<HTMLElement | null>(null);
        const panel = ref<HTMLElement | null>(null);
        const trigger = ref<HTMLButtonElement | null>(null);
        const ready = ref(false);
        const vertical = () => props.orientation === 'vertical';
        const options = (): ButtonGroupOptions => ({ disabled: props.disabled, orientation: vertical() ? 'vertical' : 'horizontal', collapse: props.collapseLabels });
        // Alpine's $nextTick, held while the menu's transition starts (see useMenuPresence).
        let held: (fn: () => void) => boolean = () => false;
        const machine = buttonGroupMachine(options, { changed: () => void version.value++, menu: () => panel.value, trigger: () => trigger.value, held: (fn) => held(fn) });
        provide(BG, { machine, version, disabled: () => props.disabled });
        const menuPresence = useMenuPresence(() => {
            void version.value;
            return machine.view().open;
        }, panel);
        const { stage, mounted } = menuPresence;
        held = menuPresence.held;
        const away = (event: MouseEvent) => machine.clickAway(event);
        let release: (() => void) | null = null;
        // x-anchor.bottom-end.offset.6 (bottom-start when vertical), from the start, open or not.
        const place = () => {
            release?.();
            release = trigger.value && panel.value ? anchor(trigger.value, panel.value, { placement: vertical() ? 'bottom-start' : 'bottom-end', offset: 6 }) : null;
        };

        onMounted(() => {
            machine.attach(root.value!);
            document.addEventListener('click', away);
            ready.value = true;
        });
        // Segments drawn anew: their counters mounted, their boxes watched.
        onUpdated(() => machine.refresh());
        watch(panel, place, { flush: 'post' });
        onBeforeUnmount(() => {
            machine.detach();
            document.removeEventListener('click', away);
            release?.();
        });

        return () => {
            void version.value;
            const view = machine.view();
            const look = buttonGroupLook({ variant: props.variant, color: props.color, size: props.size, rounded: props.rounded, shadow: props.shadow }, kit.value.config);
            const orient = vertical() ? 'vertical' : 'horizontal';
            const extra = slots.menu?.();
            const choices = props.dropdown && Array.isArray(props.dropdown.items) ? props.dropdown.items : [];
            const hasMenu = choices.length > 0 || !isBlank(extra);
            const menuLabel = phpString(props.dropdown?.label ?? BG_DEFAULTS.menuLabel);
            const used = new Set<string>();
            const key = (id: string, index: number) => {
                const mine = used.has(id) ? `${id}\u0000${index}` : id;
                used.add(id);
                return mine;
            };

            return h(
                'div',
                mergeProps({ class: look.className }, attrs, {
                    ref: root,
                    'data-compact': view.compact ? '' : undefined,
                    'aria-disabled': props.disabled ? 'true' : undefined,
                    role: 'group',
                    'aria-label': props.label,
                    'data-size': look.size,
                    'data-orientation': orient,
                    onPointermove: (event: PointerEvent) => machine.pointerMove(event),
                    onPointerdown: (event: PointerEvent) => machine.pointerDown(event),
                    onFocusin: (event: FocusEvent) => machine.focusIn(event),
                    onFocusout: (event: FocusEvent) => machine.focusOut(event),
                    onKeydown: (event: KeyboardEvent) => machine.keyDown(event),
                }),
                [
                    h('span', { class: 'nk-group-highlight', 'aria-hidden': 'true' }),
                    ...bgItems(props.items).map((item, index) => h(BgSegment, { key: key(item.id!, index), item })),
                    slots.default?.(),
                    hasMenu
                        ? h(
                              'button',
                              {
                                  ref: trigger,
                                  type: 'button',
                                  class: 'nk-group-segment nk-group-trigger',
                                  'data-key': BG_MENU_KEY,
                                  disabled: props.disabled || undefined,
                                  'aria-expanded': view.open ? 'true' : 'false',
                                  'data-quiet': machine.quiet(BG_MENU_KEY) ?? undefined,
                                  'aria-haspopup': 'menu',
                                  'aria-label': menuLabel,
                                  title: menuLabel,
                                  onClick: (event: MouseEvent) => {
                                      event.stopPropagation();
                                      machine.triggerClick(event);
                                  },
                              },
                              [
                                  h('span', { class: 'nk-group-content' }, [
                                      h('svg', { class: 'nk-group-chevron', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, [h('path', { d: BG_CHEVRON_PATH })]),
                                  ]),
                              ],
                          )
                        : null,
                    hasMenu && ready.value
                        ? h(Teleport, { to: 'body' }, [
                              h(
                                  'div',
                                  {
                                      ref: panel,
                                      'data-align': orient === 'vertical' ? 'start' : 'end',
                                      'data-side': 'bottom',
                                      role: 'menu',
                                      class: menuClass(look.menu, stage.value),
                                      // x-show: only its display, not what the anchor wrote (left, top).
                                      style: mounted.value ? SHOWN : HIDDEN,
                                      onKeydown: (event: KeyboardEvent) => machine.menuKey(event),
                                  },
                                  [
                                      ...choices.map((action, index) => {
                                          const off = phpTruthy(action.disabled ?? false);
                                          return h(
                                              'button',
                                              {
                                                  key: index,
                                                  type: 'button',
                                                  role: 'menuitem',
                                                  class: cx('nk-menu-item', bgTone(action.color) !== '' && 'has-tone'),
                                                  style: styleOf(bgItemStyle(index, action.color)),
                                                  disabled: off || undefined,
                                                  onClick: () => machine.choose({ disabled: off, onSelect: action.onSelect }),
                                              },
                                              [iconNode(action.icon, undefined, 'size-4 shrink-0', 'icon'), h('span', phpString(action.label ?? ''))],
                                          );
                                      }),
                                      extra,
                                  ],
                              ),
                          ])
                        : null,
                    h('span', { class: 'sr-only', 'aria-live': 'polite' }, view.announcement),
                ],
            );
        };
    },
});

/**
 * <neura::button-group>: segments under one highlight, a counter that rolls or morphs, a
 * confirmation, a menu behind a chevron (its `menu` slot: ButtonGroupAction). With buttons
 * alone (no items, no menu), a plain cluster of them, as the view draws it.
 */
export const ButtonGroup = defineComponent({
    name: 'NeuraButtonGroup',
    inheritAttrs: false,
    props: groupProps,
    setup(props, { attrs, slots }) {
        return () => {
            const children = slots.default?.();
            const choices = props.dropdown && Array.isArray(props.dropdown.items) ? props.dropdown.items : [];
            const hasMenu = choices.length > 0 || !isBlank(slots.menu?.());
            if ((!Array.isArray(props.items) || props.items.length === 0) && !hasMenu && !isBlank(children) && !holdsSegment(children)) {
                return h('div', mergeProps({ class: 'nk-btn-group' }, attrs, { role: 'group', 'data-vertical': props.vertical || props.orientation === 'vertical' ? '' : undefined, 'data-attached': props.attached ? '' : undefined }), children);
            }

            return h(SegmentedGroup, { ...attrs, ...props }, slots);
        };
    },
});

/** <neura::button-group.item>: a segment of the group's slot; only it can step a counter. */
export const ButtonGroupItem = defineComponent({
    name: 'NeuraButtonGroupItem',
    props: {
        id: { type: String, required: true },
        label: { type: String, required: true },
        icon: { type: [Object, String, Function] as PropType<Icon>, default: undefined },
        /** The view's method; a step's new value when the item steps a counter. */
        onSelect: { type: Function as PropType<(value?: number) => unknown>, default: undefined },
        href: { type: String, default: undefined },
        disabled: { type: Boolean, default: false },
        iconOnly: { type: Boolean, default: false },
        content: { type: [String, Number], default: undefined },
        step: { type: [Number, String], default: undefined },
        reel: { type: String, default: undefined },
        min: { type: [Number, String], default: undefined },
        max: { type: [Number, String], default: undefined },
        values: { type: null as unknown as PropType<any>, default: undefined },
        confirm: { type: String, default: undefined },
        confirmIcon: { type: [Object, String, Function] as PropType<Icon>, default: undefined },
        reserve: { type: Array as PropType<unknown[]>, default: () => [] },
        resetAfter: { type: [Number, String], default: BG_DEFAULTS.resetAfter },
    },
    setup(props, { slots }) {
        return () => h(BgSegment, { item: { ...props } }, slots);
    },
});

/** <neura::button-group.action>: an item of the group's menu; the default slot in place of the label, the `icon` slot in place of the prop. */
export const ButtonGroupAction = defineComponent({
    name: 'NeuraButtonGroupAction',
    inheritAttrs: false,
    props: {
        label: { type: String, default: '' },
        /** The view's method. */
        onSelect: { type: Function as PropType<() => unknown>, default: undefined },
        icon: { type: [Object, String, Function] as PropType<Icon>, default: undefined },
        color: { type: String, default: undefined },
        disabled: { type: Boolean, default: false },
        /** A link, when not disabled. */
        href: { type: String, default: undefined },
    },
    setup(props, { attrs, slots }) {
        const shared = inject(BG, null);

        return () => {
            const tone = bgTone(props.color);
            const drawn = iconNode(props.icon, slots.icon?.(), 'size-4 shrink-0', 'icon');
            const body = slots.default?.();
            const inside = [drawn, h('span', isBlank(body) ? props.label : body)];
            const own = mergeProps({ class: cx('nk-menu-item', tone !== '' && 'has-tone'), style: styleOf(bgItemStyle(null, props.color)) }, attrs, {
                role: 'menuitem',
                // The view's x-on:click chooses whatever came before it (a link a router follows itself).
                onClick: () => shared?.machine.choose({ disabled: props.disabled, onSelect: props.onSelect }),
            });

            return filledValue(props.href) && !props.disabled ? h('a', mergeProps(own, { href: props.href }), inside) : h('button', mergeProps(own, { type: 'button', disabled: props.disabled || undefined }), inside);
        };
    },
});
