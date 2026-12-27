import { Teleport, computed, defineComponent, h, inject, onBeforeUnmount, onMounted, provide, ref, useId, watch, type InjectionKey, type PropType, type VNode } from 'vue';
import { anchor, anchorPlacement } from '../../shared/src/anchor';
import { clickAway } from '../../shared/src/floating';
import { holdMenu } from '../../shared/src/dialog-focus';
import {
    CONTEXT_GROUP,
    CONTEXT_SEPARATOR,
    DROPDOWN_GROUP,
    DROPDOWN_GROUP_LABEL,
    DROPDOWN_SEPARATOR,
    abstractTag,
    contextMenuClass,
    contextMenuController,
    contextMenuItemClass,
    dropdownController,
    dropdownItemModel,
    dropdownModel,
    focusables,
    focusLater,
    followTrigger,
    keepInWindow,
    openAtPointer,
    menuKeys,
    pressItem,
    submenuController,
    submenuModel,
    watchFocus,
    whenShown,
} from '../../shared/src/menu';
import { menuClass } from '../../shared/src/presence';
import { cx, naturalIconSize, phpTruthy } from '../../shared/src/utils';
import { iconNode, type Icon } from './icon';
import { OutlineIcon } from './icons';
import { useMenuPresence } from './presence';
import { useNeuraKit } from './provider';
import { isBlank } from './utils';

/**
 * The menus in Vue: <neura::dropdown> (with its item, group, separator and submenu) and
 * <neura::context-menu> (with its item, group and separator). The panels are placed as
 * x-anchor places them and move as x-transition moves them; the arrows walk the items as
 * Alpine's $focus does.
 */

type Attributes = Record<string, unknown>;

/* ------------------------------------------------------------------ dropdown */

/**
 * A button (the `button` slot, or prop) and the menu it opens (the default slot, or `menu`):
 * a click, Enter or Space toggles it; Escape or a click outside closes it and gives the focus
 * back to the button; the arrows, Home and End move through its items.
 */
/** What the menu's content calls to close it, as Blade's items call `close()`. */
const DROPDOWN_CLOSE: InjectionKey<() => void> = Symbol('neura-dropdown-close');

/**
 * Inside a dropdown's menu: what closes it, the focus left where it is (the view's `close()`).
 * Outside one it does nothing. The `menu` slot is given it too, as `close`.
 */
export function useDropdownClose(): () => void {
    return inject(DROPDOWN_CLOSE, () => {});
}

export const Dropdown = defineComponent({
    name: 'NeuraDropdown',
    props: {
        button: { type: String, default: undefined },
        /** The `button` slot's own attributes, on the element around it. */
        buttonProps: { type: Object as PropType<Attributes>, default: undefined },
        /** The `menu` slot's own attributes, on the panel. */
        menuProps: { type: Object as PropType<Attributes>, default: undefined },
        /** top, bottom, left or right, with -start, -end or -center (bottom-center). */
        position: { type: String, default: undefined },
        /** In the body (or `teleport`) rather than next to the button. */
        portal: { type: Boolean, default: false },
        teleport: { type: String, default: 'body' },
        disabled: { type: Boolean, default: false },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();
        const model = computed(() => dropdownModel({ position: props.position }, kit.value.config));
        const buttonEl = ref<HTMLElement | null>(null);
        const panel = ref<HTMLElement | null>(null);
        const open = ref(false);
        const ready = ref(false);
        const { stage, mounted } = useMenuPresence(() => open.value, panel);
        const id = 'dropdown-panel-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
        const control = dropdownController({
            isOpen: () => open.value,
            set: (now) => (open.value = now),
            disabled: () => props.disabled,
            button: () => buttonEl.value,
            panel: () => panel.value,
        });
        // x-effect: disabled while open, it closes.
        watch(
            () => props.disabled,
            (now) => now && control.close(),
        );
        const close = () => control.close();
        provide(DROPDOWN_CLOSE, close);

        let release: (() => void) | null = null;
        const place = () => {
            release?.();
            release = buttonEl.value && panel.value ? anchor(buttonEl.value, panel.value, { placement: anchorPlacement(model.value.position), offset: 6 }) : null;
        };
        let away: (() => void) | null = null;
        let focus: (() => void) | null = null;
        // What it was given is what Tab stops at and what says the menu is open, or the element around it.
        let trigger: ReturnType<typeof followTrigger> | null = null;
        onMounted(() => {
            ready.value = true;
            if (buttonEl.value) trigger = followTrigger(buttonEl.value, () => ({ open: open.value, disabled: props.disabled, panel: id }));
            away = clickAway(() => null, () => panel.value, () => control.close(buttonEl.value));
            focus = watchFocus(control);
        });
        watch(
            open,
            (now, _was, onCleanup) => {
                if (now && props.portal) onCleanup(holdMenu(panel.value, buttonEl.value));
            },
            { flush: 'post' },
        );
        watch([open, () => props.disabled], () => trigger?.update(), { flush: 'post' });
        watch(panel, place, { flush: 'post' });
        watch(() => model.value.position, place, { flush: 'post' });
        onBeforeUnmount(() => {
            release?.();
            away?.();
            focus?.();
            trigger?.stop();
        });

        return () => {
            const { class: buttonClass, ...buttonRest } = props.buttonProps ?? {};
            const { class: menuClassName, style: menuStyle, ...menuRest } = props.menuProps ?? {};
            const panelEl = h(
                'div',
                {
                    ...menuRest,
                    ref: panel,
                    id,
                    role: 'menu',
                    'data-side': model.value.side,
                    'data-align': model.value.align,
                    class: menuClass(cx(model.value.panelClass, menuClassName as string | undefined), stage.value),
                    style: [menuStyle as never, { display: mounted.value ? undefined : 'none', zIndex: 9999, '--dropdown-radius': model.value.radius }],
                    onKeydown: (event: KeyboardEvent) => {
                        if (menuKeys(event, panel.value)) return;
                        pressItem(event);
                        // A panel in the body is not inside the dropdown: its Escape is handled here.
                        if (props.portal && event.key === 'Escape') {
                            event.preventDefault();
                            event.stopPropagation();
                            control.close(buttonEl.value);
                        }
                    },
                },
                (slots.menu ?? slots.default)?.({ close }),
            );

            return h('div', { disabled: props.disabled ? '' : undefined }, [
                h(
                    'div',
                    {
                        class: 'relative',
                        onKeydown: (event: KeyboardEvent) => {
                            // Shut, it leaves Escape to what is around it: a modal.
                            if (event.key !== 'Escape' || !open.value) return;
                            event.preventDefault();
                            event.stopPropagation();
                            control.close(buttonEl.value);
                        },
                    },
                    [
                        h(
                            'div',
                            {
                                ...buttonRest,
                                ...('aria-expanded' in buttonRest ? { 'aria-expanded': open.value } : {}),
                                ref: buttonEl,
                                class: cx('flex items-center rounded-field', buttonClass as string | undefined),
                                onClick: (event: MouseEvent) => {
                                    event.preventDefault();
                                    control.toggle();
                                },
                                onKeydown: (event: KeyboardEvent) => {
                                    if (event.key !== 'Enter' && event.key !== ' ') return control.enter(event);
                                    event.preventDefault();
                                    control.toggle();
                                },
                                // Or Firefox clicks a button once Space is let go, and shuts the menu it opened.
                                onKeyup: (event: KeyboardEvent) => {
                                    if (event.key === ' ') event.preventDefault();
                                },
                            },
                            slots.button?.() ?? props.button,
                        ),
                        props.portal ? (ready.value ? h(Teleport, { to: props.teleport }, [panelEl]) : null) : panelEl,
                    ],
                ),
            ]);
        };
    },
});

/** An entry of the menu: a link, a button, a form's submit, or a plain row. */
export const DropdownItem = defineComponent({
    name: 'NeuraDropdownItem',
    props: {
        /** div (the default), a, button or form; an address makes it a link. */
        as: { type: String, default: 'div' },
        href: { type: String, default: undefined },
        /** Before the text: from any icon set, or the `icon` slot. */
        icon: { type: [Object, Function, String] as PropType<Icon>, default: undefined },
        iconAfter: { type: [Object, Function, String] as PropType<Icon>, default: undefined },
        /** soft or danger. */
        variant: { type: String, default: 'soft' },
        disabled: { type: Boolean, default: false },
        /** Taken and not drawn, as Blade's item declares it and never renders it. */
        shortcut: { type: String, default: undefined },
    },
    setup(props, { slots }) {
        return () => {
            const tag = abstractTag(props.as, props.href);
            const model = dropdownItemModel(props, tag);
            const text = slots.default?.();
            const inner = [
                iconNode(props.icon, slots.icon?.(), model.iconClass, 'icon', naturalIconSize('mini')),
                isBlank(text) ? null : h('span', { class: 'flex-1' }, text),
                iconNode(props.iconAfter, slots.iconAfter?.(), model.iconClass, 'icon', naturalIconSize('mini')),
            ];
            const attrs = {
                class: model.className,
                'data-slot': 'dropdown-item',
                // A form's button is the item: with the form too, Tab stopped twice.
                ...(tag === 'form' ? { role: 'none' } : { role: 'menuitem', tabindex: props.disabled ? '-1' : '0' }),
                disabled: props.disabled ? '' : undefined,
            };

            if (tag === 'form') return h('form', attrs, [h('button', { type: 'submit', role: 'menuitem', class: 'flex w-full items-center gap-2 text-left cursor-pointer', disabled: props.disabled }, inner)]);
            if (tag === 'a') return h('a', { ...attrs, href: props.href }, inner);
            if (tag === 'div') return h('div', attrs, inner);

            return h('button', { type: 'button', ...attrs }, inner);
        };
    },
});

/** Items under a small heading (`label`). */
export const DropdownGroup = defineComponent({
    name: 'NeuraDropdownGroup',
    props: { label: { type: String, default: undefined } },
    setup(props, { slots }) {
        return () =>
            h('div', { class: DROPDOWN_GROUP }, [
                phpTruthy(props.label) || slots.label ? h('div', { class: DROPDOWN_GROUP_LABEL }, slots.label?.() ?? props.label) : null,
                slots.default?.(),
            ]);
    },
});

/** A line between items, across the menu's padding. */
export const DropdownSeparator = defineComponent({
    name: 'NeuraDropdownSeparator',
    setup() {
        return () => h('div', { class: DROPDOWN_SEPARATOR });
    },
});

/**
 * A row that opens a menu beside it: on hover (after 50ms; it closes 100ms after the pointer
 * leaves), on focus, or with the right arrow, which also moves the focus into it. The left
 * arrow and Escape close it and give the focus back to the row.
 */
export const DropdownSubmenu = defineComponent({
    name: 'NeuraDropdownSubmenu',
    // Blade takes no attribute but the class, which goes on the row.
    inheritAttrs: false,
    props: {
        label: { type: String, default: undefined },
        icon: { type: [Object, Function, String] as PropType<Icon>, default: undefined },
        disabled: { type: Boolean, default: false },
        /** Where the panel goes beside its row (right-start). */
        position: { type: String, default: undefined },
    },
    setup(props, { slots, attrs }) {
        const kit = useNeuraKit();
        const model = computed(() => submenuModel(props, kit.value.config));
        const trigger = ref<HTMLElement | null>(null);
        const panel = ref<HTMLElement | null>(null);
        const open = ref(false);
        const { stage, mounted } = useMenuPresence(() => open.value, panel);
        const control = submenuController({ set: (now) => (open.value = now), disabled: () => props.disabled });
        let returning = false;
        let waiting: (() => void) | null = null;

        let release: (() => void) | null = null;
        const place = () => {
            release?.();
            release = trigger.value && panel.value ? anchor(trigger.value, panel.value, { placement: anchorPlacement(model.value.position), offset: 4 }) : null;
        };
        onMounted(place);
        watch(() => model.value.position, place, { flush: 'post' });
        onBeforeUnmount(() => {
            control.destroy();
            waiting?.();
            release?.();
        });

        const back = () => {
            open.value = false;
            returning = true;
            setTimeout(() => {
                trigger.value?.focus();
                returning = false;
            });
        };

        return () =>
            h('div', { class: 'relative', onMouseenter: () => control.enter(), onMouseleave: () => control.leave() }, [
                h(
                    'div',
                    {
                        ref: trigger,
                        class: cx(model.value.triggerClass, attrs.class as string | undefined),
                        tabindex: props.disabled ? '-1' : '0',
                        role: 'menuitem',
                        'aria-haspopup': 'true',
                        'aria-expanded': open.value ? 'true' : 'false',
                        onFocus: () => {
                            if (!returning && !props.disabled) open.value = true;
                        },
                        onKeydown: (event: KeyboardEvent) => {
                            if (event.key !== 'ArrowRight') return;
                            event.preventDefault();
                            event.stopPropagation();
                            if (props.disabled) return;
                            open.value = true;
                            waiting?.();
                            waiting = whenShown(() => panel.value, () => focusLater(panel.value ? focusables(panel.value)[0] : null));
                        },
                    },
                    [
                        h('span', { class: 'flex items-center gap-2' }, [iconNode(props.icon, slots.icon?.(), 'shrink-0 size-4', 'icon'), h('span', null, slots.label?.() ?? props.label)]),
                        h(OutlineIcon, { name: 'chevron-down', class: 'size-3.5 shrink-0 text-fg-muted', 'data-slot': 'icon' }),
                    ],
                ),
                h(
                    'div',
                    {
                        ref: panel,
                        'data-side': model.value.side,
                        'data-align': model.value.align,
                        role: 'menu',
                        class: menuClass(model.value.panelClass, stage.value),
                        style: { display: mounted.value ? undefined : 'none', '--dropdown-radius': model.value.radius },
                        onMouseenter: () => control.keep(),
                        onKeydown: (event: KeyboardEvent) => {
                            if (event.key === 'ArrowLeft' || event.key === 'Escape') {
                                event.preventDefault();
                                event.stopPropagation();
                                back();
                                return;
                            }
                            menuKeys(event, panel.value);
                        },
                    },
                    slots.default?.(),
                ),
            ]);
    },
});

/* ------------------------------------------------------------------ context menu */

/** What an item calls to close its menu. */
const CONTEXT_CLOSE: InjectionKey<() => void> = Symbol('NeuraContextMenu');

/**
 * A menu (the `content` slot, or prop) opened with a right click on the default slot, where the
 * pointer is, kept inside the window. One is open at a time; a press outside it, Escape, a
 * scroll or a resize closes it, and so does a click on one of its items. The menu goes to
 * the body, as Blade teleports it.
 */
export const ContextMenu = defineComponent({
    name: 'NeuraContextMenu',
    props: {
        /** The menu as text; the `content` slot otherwise. */
        content: { type: String, default: undefined },
        disabled: { type: Boolean, default: false },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();
        const root = ref<HTMLElement | null>(null);
        const menu = ref<HTMLElement | null>(null);
        const open = ref(false);
        // Where the menu goes: x and y, 0 until a right click, as the view's :style binds them.
        const place = ref({ x: 0, y: 0 });
        const ready = ref(false);
        // Its :style string writes the whole style attribute, display and all: it shows at once.
        const { stage, mounted } = useMenuPresence(() => open.value, menu, true);
        const close = () => (open.value = false);
        provide(CONTEXT_CLOSE, close);
        let control: ReturnType<typeof contextMenuController> | null = null;
        let adjust = false;
        const escape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') close();
        };

        onMounted(() => {
            ready.value = true;
            control = contextMenuController({ isOpen: () => open.value, close, menu: () => menu.value, trigger: () => root.value });
            window.addEventListener('keydown', escape);
        });
        onBeforeUnmount(() => {
            control?.release();
            control = null;
            window.removeEventListener('keydown', escape);
        });
        // adjustPosition(), once the menu is drawn: as Alpine's $nextTick, held by x-show's transition.
        const settle = () => {
            if (!adjust || !menu.value || (stage.value !== 'enter-to' && stage.value !== 'shown')) return;
            adjust = false;
            place.value = keepInWindow(menu.value, place.value.x, place.value.y);
        };
        watch(stage, settle, { flush: 'post' });

        return () =>
            h(
                'div',
                {
                    ref: root,
                    class: 'inline-block',
                    onContextmenu: (event: MouseEvent) => {
                        if (props.disabled) return;
                        event.preventDefault();
                        event.stopPropagation();
                        control?.claim();
                        open.value = true;
                        place.value = menu.value ? openAtPointer(menu.value, event.clientX, event.clientY) : { x: event.clientX, y: event.clientY };
                        adjust = true;
                        // Open already: no transition holds it back.
                        void Promise.resolve().then(settle);
                    },
                },
                [
                    slots.default?.(),
                    ready.value
                        ? h(Teleport, { to: 'body' }, [
                              h(
                                  'div',
                                  {
                                      ref: menu,
                                      'data-side': 'bottom',
                                      'data-align': 'start',
                                      class: menuClass(contextMenuClass(kit.value.config), stage.value),
                                      style: { top: `${place.value.y}px`, left: `${place.value.x}px`, display: mounted.value ? undefined : 'none' },
                                      onClick: (event: MouseEvent) => event.stopPropagation(),
                                      onContextmenu: (event: MouseEvent) => event.preventDefault(),
                                  },
                                  slots.content?.() ?? props.content,
                              ),
                          ])
                        : null,
                ],
            );
    },
});

/** An entry of the context menu: a click runs it and closes the menu. The default slot stands in for the icon. */
export const ContextMenuItem = defineComponent({
    name: 'NeuraContextMenuItem',
    props: {
        label: { type: String, default: '' },
        /** Where it leads: the entry is a link then, unless it is disabled. */
        href: { type: String, default: undefined },
        icon: { type: [Object, Function, String] as PropType<Icon>, default: undefined },
        /** Its key, after the label. */
        shortcut: { type: String, default: undefined },
        /** default, danger or primary. */
        variant: { type: String, default: 'default' },
        disabled: { type: Boolean, default: false },
    },
    setup(props, { slots }) {
        const close = inject(CONTEXT_CLOSE, null);

        return () => {
            const inside = slots.default?.();
            const icon: VNode | null = iconNode(props.icon, slots.icon?.(), 'size-4 shrink-0 opacity-70', 'icon');

            // A disabled entry leads nowhere: it stays a button, which can be disabled.
            const link = Boolean(props.href) && !props.disabled;

            return h(
                link ? 'a' : 'button',
                {
                    ...(link ? { href: props.href } : { type: 'button' }),
                    role: 'menuitem',
                    disabled: props.disabled ? '' : undefined,
                    class: contextMenuItemClass(props),
                    onClick: () => {
                        if (!props.disabled) close?.();
                    },
                },
                [
                    icon ?? (isBlank(inside) ? null : h('div', { class: 'size-4 shrink-0 flex items-center justify-center opacity-70' }, inside)),
                    h('span', { class: 'flex-1 truncate' }, slots.label?.() ?? props.label),
                    phpTruthy(props.shortcut) ? h('span', { class: 'text-xs text-fg-disabled font-sans ml-auto pl-4' }, props.shortcut) : null,
                ],
            );
        };
    },
});

/** A small heading in the context menu. */
export const ContextMenuGroup = defineComponent({
    name: 'NeuraContextMenuGroup',
    props: { label: { type: String, default: undefined } },
    setup(props, { slots }) {
        return () => h('div', { class: CONTEXT_GROUP }, slots.default?.() ?? props.label);
    },
});

/** A line between the context menu's items. */
export const ContextMenuSeparator = defineComponent({
    name: 'NeuraContextMenuSeparator',
    setup() {
        return () => h('div', { class: CONTEXT_SEPARATOR });
    },
});
