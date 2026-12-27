import {
    createContext,
    forwardRef,
    useContext,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
    type AnchorHTMLAttributes,
    type ButtonHTMLAttributes,
    type CSSProperties,
    type HTMLAttributes,
    type MouseEvent,
    type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { holdMenu } from '../../shared/src/dialog-focus';
import { anchor, anchorPlacement } from '../../shared/src/anchor';
import { clickAway } from '../../shared/src/floating';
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
    type ContextMenuHost,
} from '../../shared/src/menu';
import { menuClass } from '../../shared/src/presence';
import { naturalIconSize, phpTruthy } from '../../shared/src/utils';
import { withIcon } from './icon';
import { OutlineIcon } from './icons';
import { useMenuPresence } from './presence';
import { useNeuraKit } from './provider';
import { cx, filled, mergeRefs } from './utils';

/**
 * The menus in React: <neura::dropdown> (with its item, group, separator and submenu) and
 * <neura::context-menu> (with its item, group and separator). The panels are placed as
 * x-anchor places them and move as x-transition moves them; the arrows walk the items as
 * Alpine's $focus does.
 */

/** PHP's truthiness for text, React's for anything else. */
const shown = (value: ReactNode) => (typeof value === 'string' || typeof value === 'number' ? phpTruthy(value) : filled(value));

/* ------------------------------------------------------------------ dropdown */

export interface DropdownProps extends HTMLAttributes<HTMLDivElement> {
    /** What opens the menu: Blade's `button` slot. */
    button?: ReactNode;
    /** The `button` slot's own attributes, on the element around it. */
    buttonProps?: HTMLAttributes<HTMLDivElement>;
    /** The `menu` slot's own attributes, on the panel. The children are the menu. */
    menuProps?: HTMLAttributes<HTMLDivElement>;
    /** top, bottom, left or right, with -start, -end or -center (bottom-center). */
    position?: string;
    /** In the body (or `teleport`) rather than next to the button. */
    portal?: boolean;
    /** Where a portal goes: a selector (body). */
    teleport?: string;
    disabled?: boolean;
}

/** What the menu's content calls to close it, as Blade's items call `close()`. */
const DropdownClose = createContext<(() => void) | null>(null);

/**
 * Inside a dropdown's menu: what closes it, the focus left where it is (the view's `close()`).
 * Outside one it does nothing.
 */
export function useDropdownClose(): () => void {
    return useContext(DropdownClose) ?? noop;
}

const noop = () => {};

/**
 * A button and the menu it opens: a click, Enter or Space toggles it; Escape or a click
 * outside closes it and gives the focus back to the button; the arrows go into it; they, Home and
 * End move through its items, and Enter or Space presses one. What it holds closes it with useDropdownClose().
 */
export const Dropdown = forwardRef<HTMLDivElement, DropdownProps>(function Dropdown(
    { button, buttonProps, menuProps, position, portal = false, teleport = 'body', disabled = false, children, ...rest },
    ref,
) {
    const { config } = useNeuraKit();
    const model = dropdownModel({ position }, config);
    const buttonEl = useRef<HTMLDivElement | null>(null);
    const panel = useRef<HTMLDivElement | null>(null);
    const [open, setOpen] = useState(false);
    const openRef = useRef(open);
    openRef.current = open;
    const disabledRef = useRef(disabled);
    disabledRef.current = disabled;
    const [target, setTarget] = useState<Element | null>(null);
    const { mounted, stage } = useMenuPresence(open, panel);
    const id = 'dropdown-panel-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');

    const control = useMemo(
        () =>
            dropdownController({
                isOpen: () => openRef.current,
                set: (now) => {
                    openRef.current = now;
                    setOpen(now);
                },
                disabled: () => disabledRef.current,
                button: () => buttonEl.current,
                panel: () => panel.current,
            }),
        [],
    );
    const close = useMemo(() => () => control.close(), [control]);
    // x-effect: disabled while open, it closes.
    useEffect(() => {
        if (disabled) control.close();
    }, [disabled, control]);
    useEffect(() => watchFocus(control), [control]);
    // x-on:click.away, on the panel.
    useEffect(() => clickAway(() => null, () => panel.current, () => control.close(buttonEl.current)), [control]);
    useEffect(() => setTarget(portal ? (document.querySelector(teleport) ?? document.body) : null), [portal, teleport]);
    useEffect(() => {
        if (!buttonEl.current || !panel.current) return;
        return anchor(buttonEl.current, panel.current, { placement: anchorPlacement(model.position), offset: 6 });
    }, [model.position, target, portal]);

    // What it was given is what Tab stops at and what says the menu is open, or the element around it.
    const follow = useRef<ReturnType<typeof followTrigger> | null>(null);
    useEffect(() => {
        if (!buttonEl.current) return;
        const trigger = (follow.current = followTrigger(buttonEl.current, () => ({ open: openRef.current, disabled: disabledRef.current, panel: id })));
        return () => trigger.stop();
    }, [id]);
    useEffect(() => follow.current?.update(), [open, disabled]);

    useEffect(() => (open && portal ? holdMenu(panel.current, buttonEl.current) : undefined), [open, portal]);

    const { className: buttonClass, onClick, onKeyDown: onButtonKey, onKeyUp: onButtonKeyUp, ...buttonRest } = buttonProps ?? {};
    const { className: menuClassName, style: menuStyle, onKeyDown: onMenuKey, ...menuRest } = menuProps ?? {};
    const panelEl = (
        <div
            {...menuRest}
            ref={panel}
            id={id}
            role="menu"
            data-side={model.side}
            data-align={model.align}
            className={menuClass(cx(model.panelClass, menuClassName), stage)}
            style={{ ...menuStyle, display: mounted ? menuStyle?.display : 'none', zIndex: 9999, '--dropdown-radius': model.radius } as CSSProperties}
            onKeyDown={(event) => {
                if (!menuKeys(event, panel.current)) pressItem(event);
                onMenuKey?.(event);
            }}
        >
            <DropdownClose.Provider value={close}>{children}</DropdownClose.Provider>
        </div>
    );

    return (
        <div {...(rest as HTMLAttributes<HTMLDivElement>)} {...(disabled ? { disabled: true } : {})} ref={ref}>
            <div
                className="relative"
                onKeyDown={(event) => {
                    // Shut, it leaves Escape to what is around it: a modal.
                    if (event.key !== 'Escape' || !openRef.current) return;
                    event.preventDefault();
                    event.stopPropagation();
                    control.close(buttonEl.current);
                }}
            >
                <div
                    {...buttonRest}
                    {...('aria-expanded' in buttonRest ? { 'aria-expanded': open } : {})}
                    ref={buttonEl}
                    className={cx('flex items-center rounded-field', buttonClass)}
                    onClick={(event) => {
                        event.preventDefault();
                        control.toggle();
                        onClick?.(event);
                    }}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            control.toggle();
                        } else control.enter(event);
                        onButtonKey?.(event);
                    }}
                    onKeyUp={(event) => {
                        // Or Firefox clicks a button once Space is let go, and shuts the menu it opened.
                        if (event.key === ' ') event.preventDefault();
                        onButtonKeyUp?.(event);
                    }}
                >
                    {button}
                </div>
                {portal ? (target ? createPortal(panelEl, target) : null) : panelEl}
            </div>
        </div>
    );
});

export interface DropdownItemProps extends HTMLAttributes<HTMLElement> {
    /** div (the default), a, button or form; an address makes it a link. */
    as?: 'div' | 'a' | 'button' | 'form' | (string & {});
    href?: string;
    /** Before the text: an element from any icon set. */
    icon?: ReactNode;
    iconAfter?: ReactNode;
    /** soft or danger. */
    variant?: 'soft' | 'danger' | (string & {});
    disabled?: boolean;
    /** Taken and not drawn, as Blade's item declares it and never renders it. */
    shortcut?: ReactNode;
    type?: string;
    action?: string;
    method?: string;
    target?: string;
}

/** An entry of the menu: a link, a button, a form's submit, or a plain row. */
export const DropdownItem = forwardRef<HTMLElement, DropdownItemProps>(function DropdownItem(
    { as = 'div', href, icon, iconAfter, variant = 'soft', disabled = false, shortcut, className, children, ...rest },
    ref,
) {
    void shortcut;
    const tag = abstractTag(as, href);
    const model = dropdownItemModel({ variant, disabled }, tag);
    const inner = (
        <>
            {filled(icon) ? withIcon(icon, model.iconClass, 'icon', naturalIconSize('mini')) : null}
            {filled(children) ? <span className="flex-1">{children}</span> : null}
            {filled(iconAfter) ? withIcon(iconAfter, model.iconClass, 'icon', naturalIconSize('mini')) : null}
        </>
    );
    const props = {
        // A form's button is the item: with the form too, Tab stopped twice.
        ...(tag === 'form' ? { role: 'none' } : { role: 'menuitem', tabIndex: disabled ? -1 : 0 }),
        ...rest,
        ref: ref as never,
        className: cx(model.className, className),
        'data-slot': 'dropdown-item',
        ...(disabled ? { disabled: true } : {}),
    };

    if (tag === 'form') {
        return (
            <form {...(props as HTMLAttributes<HTMLFormElement>)}>
                <button type="submit" role="menuitem" className="flex w-full items-center gap-2 text-left cursor-pointer" disabled={disabled}>
                    {inner}
                </button>
            </form>
        );
    }
    if (tag === 'a') return <a {...(props as HTMLAttributes<HTMLAnchorElement>)} href={href}>{inner}</a>;
    if (tag === 'div') return <div {...(props as HTMLAttributes<HTMLDivElement>)}>{inner}</div>;

    return (
        <button type="button" {...(props as ButtonHTMLAttributes<HTMLButtonElement>)}>
            {inner}
        </button>
    );
});

export interface DropdownGroupProps extends HTMLAttributes<HTMLDivElement> {
    /** A small heading over the group's items. */
    label?: ReactNode;
}

export const DropdownGroup = forwardRef<HTMLDivElement, DropdownGroupProps>(function DropdownGroup({ label, className, children, ...rest }, ref) {
    return (
        <div {...rest} ref={ref} className={cx(DROPDOWN_GROUP, className)}>
            {shown(label) ? <div className={DROPDOWN_GROUP_LABEL}>{label}</div> : null}
            {children}
        </div>
    );
});

/** A line between items, across the menu's padding. */
export const DropdownSeparator = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function DropdownSeparator({ className, ...rest }, ref) {
    return <div {...rest} ref={ref} className={cx(DROPDOWN_SEPARATOR, className)} />;
});

export interface DropdownSubmenuProps {
    label?: ReactNode;
    icon?: ReactNode;
    disabled?: boolean;
    /** Where the panel goes beside its row (right-start). */
    position?: string;
    /** On the row. Blade takes no other attribute. */
    className?: string;
    children?: ReactNode;
}

/**
 * A row that opens a menu beside it: on hover (after 50ms; it closes 100ms after the pointer
 * leaves), on focus, or with the right arrow, which also moves the focus into it. The left
 * arrow and Escape close it and give the focus back to the row.
 */
export function DropdownSubmenu({ label, icon, disabled = false, position, className, children }: DropdownSubmenuProps) {
    const { config } = useNeuraKit();
    const model = submenuModel({ position, disabled }, config);
    const trigger = useRef<HTMLDivElement | null>(null);
    const panel = useRef<HTMLDivElement | null>(null);
    const [open, setOpen] = useState(false);
    const disabledRef = useRef(disabled);
    disabledRef.current = disabled;
    const { mounted, stage } = useMenuPresence(open, panel);
    const returning = useRef(false);
    const waiting = useRef<(() => void) | null>(null);

    const control = useMemo(() => submenuController({ set: setOpen, disabled: () => disabledRef.current }), []);
    useEffect(
        () => () => {
            control.destroy();
            waiting.current?.();
        },
        [control],
    );
    useEffect(() => {
        if (!trigger.current || !panel.current) return;
        return anchor(trigger.current, panel.current, { placement: anchorPlacement(model.position), offset: 4 });
    }, [model.position]);

    const back = () => {
        setOpen(false);
        returning.current = true;
        setTimeout(() => {
            trigger.current?.focus();
            returning.current = false;
        });
    };

    return (
        <div className="relative" onMouseEnter={() => control.enter()} onMouseLeave={() => control.leave()}>
            <div
                ref={trigger}
                className={cx(model.triggerClass, className)}
                tabIndex={disabled ? -1 : 0}
                role="menuitem"
                aria-haspopup="true"
                aria-expanded={open}
                onFocus={() => {
                    if (!returning.current && !disabled) setOpen(true);
                }}
                onKeyDown={(event) => {
                    if (event.key !== 'ArrowRight') return;
                    event.preventDefault();
                    event.stopPropagation();
                    if (disabled) return;
                    setOpen(true);
                    waiting.current?.();
                    waiting.current = whenShown(() => panel.current, () => focusLater(panel.current ? focusables(panel.current)[0] : null));
                }}
            >
                <span className="flex items-center gap-2">
                    {filled(icon) ? withIcon(icon, 'shrink-0 size-4', 'icon') : null}
                    <span>{label}</span>
                </span>
                <OutlineIcon name="chevron-down" className="size-3.5 shrink-0 text-fg-muted" data-slot="icon" />
            </div>
            <div
                ref={panel}
                data-side={model.side}
                data-align={model.align}
                role="menu"
                className={menuClass(model.panelClass, stage)}
                style={{ display: mounted ? undefined : 'none', '--dropdown-radius': model.radius } as CSSProperties}
                onMouseEnter={() => control.keep()}
                onKeyDown={(event) => {
                    if (event.key === 'ArrowLeft' || event.key === 'Escape') {
                        event.preventDefault();
                        event.stopPropagation();
                        back();
                        return;
                    }
                    menuKeys(event, panel.current);
                }}
            >
                {children}
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ context menu */

/** What an item calls to close its menu. */
const ContextMenuClose = createContext<(() => void) | null>(null);

export interface ContextMenuProps extends Omit<HTMLAttributes<HTMLDivElement>, 'content'> {
    /** The menu: Blade's `content` slot. The children are what a right click opens it on. */
    content?: ReactNode;
    disabled?: boolean;
}

/**
 * A menu opened with a right click, where the pointer is, kept inside the window. One is
 * open at a time; a press outside it, Escape, a scroll or a resize closes it, and so does
 * a click on one of its items. The menu goes to the body, as Blade teleports it.
 */
export const ContextMenu = forwardRef<HTMLDivElement, ContextMenuProps>(function ContextMenu(
    { content, disabled = false, className, children, onContextMenu, ...rest },
    ref,
) {
    const { config } = useNeuraKit();
    const root = useRef<HTMLDivElement | null>(null);
    const menu = useRef<HTMLDivElement | null>(null);
    const [open, setOpen] = useState(false);
    const openRef = useRef(open);
    openRef.current = open;
    // Where the menu goes: x and y, 0 until a right click, as the view's :style binds them.
    const [place, setPlace] = useState({ x: 0, y: 0 });
    const [opened, setOpened] = useState(0);
    const adjust = useRef(false);
    const [body, setBody] = useState<HTMLElement | null>(null);
    // Its :style string writes the whole style attribute, display and all: it shows at once.
    const { mounted, stage } = useMenuPresence(open, menu, true);
    const control = useRef<ReturnType<typeof contextMenuController> | null>(null);

    const close = useMemo(
        () => () => {
            openRef.current = false;
            setOpen(false);
        },
        [],
    );
    const host = useMemo<ContextMenuHost>(() => ({ isOpen: () => openRef.current, close, menu: () => menu.current, trigger: () => root.current }), [close]);

    useEffect(() => setBody(document.body), []);
    useEffect(() => {
        const own = contextMenuController(host);
        control.current = own;
        const escape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') close();
        };
        window.addEventListener('keydown', escape);

        return () => {
            own.release();
            control.current = null;
            window.removeEventListener('keydown', escape);
        };
    }, [host, close]);
    // adjustPosition(), once the menu is drawn: as Alpine's $nextTick, held by x-show's transition.
    useEffect(() => {
        if (!adjust.current || !menu.current || (stage !== 'enter-to' && stage !== 'shown')) return;
        adjust.current = false;
        const el = menu.current;
        setPlace((now) => keepInWindow(el, now.x, now.y));
    }, [stage, opened]);

    return (
        <div
            {...rest}
            ref={mergeRefs(root, ref)}
            className={cx('inline-block', className)}
            onContextMenu={(event) => {
                onContextMenu?.(event);
                if (disabled) return;
                event.preventDefault();
                event.stopPropagation();
                control.current?.claim();
                openRef.current = true;
                setOpen(true);
                setPlace(menu.current ? openAtPointer(menu.current, event.clientX, event.clientY) : { x: event.clientX, y: event.clientY });
                adjust.current = true;
                setOpened((count) => count + 1);
            }}
        >
            {children}
            {body
                ? createPortal(
                      <ContextMenuClose.Provider value={close}>
                          <div
                              ref={menu}
                              data-side="bottom"
                              data-align="start"
                              className={menuClass(contextMenuClass(config), stage)}
                              style={{ top: `${place.y}px`, left: `${place.x}px`, display: mounted ? undefined : 'none' }}
                              onClick={(event) => event.stopPropagation()}
                              onContextMenu={(event) => event.preventDefault()}
                          >
                              {content}
                          </div>
                      </ContextMenuClose.Provider>,
                      body,
                  )
                : null}
        </div>
    );
});

export interface ContextMenuItemProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    label?: ReactNode;
    /** Where it leads: the entry is a link then, unless it is disabled. */
    href?: string;
    target?: string;
    rel?: string;
    /** Before the label: an element from any icon set. The children stand in for it when there is none. */
    icon?: ReactNode;
    /** Its key, after the label. */
    shortcut?: ReactNode;
    /** default, danger or primary. */
    variant?: 'default' | 'danger' | 'primary' | (string & {});
    disabled?: boolean;
}

/** An entry of the context menu: a click runs it and closes the menu. */
export const ContextMenuItem = forwardRef<HTMLButtonElement, ContextMenuItemProps>(function ContextMenuItem(
    { label = '', href, target, rel, icon, shortcut, variant = 'default', disabled = false, className, children, onClick, ...rest },
    ref,
) {
    const close = useContext(ContextMenuClose);
    const props = {
        ...rest,
        ref,
        className: cx(contextMenuItemClass({ variant, disabled }), className),
        onClick: (event: MouseEvent<HTMLButtonElement>) => {
            onClick?.(event);
            if (!disabled) close?.();
        },
    };
    const inner = (
        <>
            {shown(icon) ? (
                withIcon(icon, 'size-4 shrink-0 opacity-70', 'icon')
            ) : filled(children) ? (
                <div className="size-4 shrink-0 flex items-center justify-center opacity-70">{children}</div>
            ) : null}
            <span className="flex-1 truncate">{label}</span>
            {shown(shortcut) ? <span className="text-xs text-fg-disabled font-sans ml-auto pl-4">{shortcut}</span> : null}
        </>
    );

    // A disabled entry leads nowhere: it stays a button, which can be disabled.
    if (href && !disabled) return <a role="menuitem" {...(props as unknown as AnchorHTMLAttributes<HTMLAnchorElement>)} href={href} target={target} rel={rel}>{inner}</a>;

    return <button type="button" role="menuitem" {...props} disabled={disabled || undefined}>{inner}</button>;
});

export interface ContextMenuGroupProps extends HTMLAttributes<HTMLDivElement> {
    label?: ReactNode;
}

/** A small heading in the context menu. */
export const ContextMenuGroup = forwardRef<HTMLDivElement, ContextMenuGroupProps>(function ContextMenuGroup({ label, className, children, ...rest }, ref) {
    return (
        <div {...rest} ref={ref} className={cx(CONTEXT_GROUP, className)}>
            {label ?? children}
        </div>
    );
});

/** A line between the context menu's items. */
export const ContextMenuSeparator = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function ContextMenuSeparator({ className, ...rest }, ref) {
    return <div {...rest} ref={ref} className={cx(CONTEXT_SEPARATOR, className)} />;
});
