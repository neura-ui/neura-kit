import { Children, Fragment, createContext, createElement, forwardRef, isValidElement, memo, useContext, useEffect, useMemo, useReducer, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type HTMLAttributes, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { anchor } from '../../shared/src/anchor';
import { menuClass } from '../../shared/src/presence';
import {
    BG_CHECK_PATH,
    BG_CHEVRON_PATH,
    BG_DEFAULTS,
    BG_MENU_KEY,
    bgItems,
    bgItemStyle,
    bgSegment,
    bgTone,
    buttonGroupLook,
    buttonGroupMachine,
    phpJson,
    phpString,
    type BgSegmentModel,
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
import { slottedIcon, withIcon } from './icon';
import { useMenuPresence, type Presence } from './presence';
import { useNeuraKit } from './provider';
import { Spinner } from './spinner';
import { cx, filled as filledNode, mergeRefs, useIsomorphicLayoutEffect } from './utils';
import { phpTruthy } from '../../shared/src/utils';

/** A style the view writes as text ("--nk-ebg-tone: …;"), for React. */
function styleOf(text: string | undefined): CSSProperties | undefined {
    if (!text) return undefined;
    return Object.fromEntries(text.split(';').map((part) => part.split(':')).filter(([name]) => name?.trim()).map(([name, ...value]) => [name.trim(), value.join(':').trim()])) as CSSProperties;
}

/* ------------------------------------------------------------------------------------------ */
/* ExpandingButtonGroup                                                                         */
/* ------------------------------------------------------------------------------------------ */

interface EbgShared {
    machine: ExpandingGroupMachine;
    /** Each button's action, as its item gives it now. */
    actions: WeakMap<HTMLElement, () => (() => unknown) | undefined>;
}

const EbgContext = createContext<EbgShared | null>(null);

export type ExpandingButtonGroupItemData = ExpandingGroupItem<ReactNode>;

interface EbgButtonProps {
    id: string;
    label: string;
    icon?: ReactNode;
    onSelect?: () => unknown;
    doneLabel?: string;
    /** The colour as the view keeps it ('' for none). */
    color: string;
    disabled: boolean;
    expanded: boolean;
    rest?: ButtonHTMLAttributes<HTMLButtonElement>;
}

/**
 * One button of an expanding group (expanding-button-group/button.blade.php): drawn once, as
 * the view draws it; its width, tab stop, glyph, word and state are the script's, on the DOM.
 */
const EbgButton = forwardRef<HTMLButtonElement, EbgButtonProps>(function EbgButton({ id, label, icon, onSelect, doneLabel, color, disabled, expanded, rest = {} }, ref) {
    const shared = useContext(EbgContext);
    const latest = useRef(onSelect);
    latest.current = onSelect;
    // What the script writes, as the server drew it: never drawn again.
    const [first] = useState(() => ({ expanded }));
    const tone = ebgTone(color);
    const done = doneLabel !== undefined && doneLabel !== null && String(doneLabel).trim() !== '' ? String(doneLabel) : null;
    const { className, style, onPointerDown, onClick, onFocus, ...attributes } = rest;

    return (
        <button
            {...attributes}
            ref={mergeRefs((el: HTMLButtonElement | null) => {
                if (el) shared?.actions.set(el, () => latest.current);
            }, ref)}
            type="button"
            className={cx('nk-ebg-item', className)}
            data-ebg-item=""
            data-id={id}
            data-done={done ?? undefined}
            data-color={color !== '' ? color : undefined}
            style={{ ...styleOf(tone), ...style }}
            data-state="idle"
            data-expanded={first.expanded ? '' : undefined}
            aria-label={label}
            aria-disabled={disabled ? 'true' : undefined}
            onPointerDown={(event) => {
                onPointerDown?.(event);
                shared?.machine.notePress(event.nativeEvent, event.currentTarget);
            }}
            onClick={(event) => {
                onClick?.(event);
                shared?.machine.itemClick(event.currentTarget);
            }}
            onFocus={(event) => {
                onFocus?.(event);
                // React's focus bubbles: the view listens on the button itself.
                if (event.target === event.currentTarget) shared?.machine.noteFocus(event.currentTarget);
            }}
        >
            <span className="nk-ebg-icon" aria-hidden="true">
                <span className="nk-ebg-glyph" data-glyph="icon" data-on="">
                    {slottedIcon(icon)}
                </span>
                <span className="nk-ebg-glyph" data-glyph="check">
                    <svg className="nk-ebg-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d={EBG_CHECK_PATH} />
                    </svg>
                </span>
                <span className="nk-ebg-glyph" data-glyph="busy">
                    <Spinner variant="ring" size="xs" color="current" />
                </span>
            </span>
            <span className="nk-ebg-label" aria-hidden="true">
                <span className="nk-ebg-word" data-word="rest" data-on="">
                    {label}
                </span>
                {done !== null ? (
                    <span className="nk-ebg-word" data-word="done">
                        {done}
                    </span>
                ) : null}
                <span className="nk-ebg-sizer" data-sizer="">
                    <span>{label}</span>
                    {done !== null ? <span>{done}</span> : null}
                </span>
            </span>
        </button>
    );
});

export interface ExpandingButtonGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, 'color'> {
    /** The toolbar's name. */
    label?: string;
    /** The actions: an id, a label, an icon, what it runs (`onSelect`), a done label, a colour. */
    items?: ExpandingButtonGroupItemData[];
    size?: string;
    /** "soft" (the default), "solid", "dark", "outline", "ghost", or "danger-outline". */
    variant?: string;
    color?: string;
    rounded?: string;
    shadow?: string;
    /** The item open at rest; the first enabled one otherwise. */
    defaultExpanded?: string;
    /** How long a done label shows, in ms. */
    confirmDuration?: number;
    /** More items (<ExpandingButtonGroupItem>), after `items`. */
    children?: ReactNode;
}

/**
 * <neura::expanding-button-group> in React: one action always shows its label; the pointer or
 * the keyboard moves it, the others sliding aside. An action done draws a check and its done
 * label. The markup is the view's, drawn once; the widths, the glyphs and the tab stop are its
 * script's (shared/src/groups.ts), on the DOM.
 */
export const ExpandingButtonGroup = forwardRef<HTMLDivElement, ExpandingButtonGroupProps>(function ExpandingButtonGroup(
    { label = EBG_DEFAULTS.label, items = [], size, variant, color, rounded, shadow, defaultExpanded, confirmDuration = EBG_DEFAULTS.confirmDuration, className, style, children, onPointerMove, onPointerLeave, onKeyDown, onBlur, ...rest },
    ref,
) {
    const { config } = useNeuraKit();
    const look = expandingGroupLook({ size, variant, color, rounded, shadow }, config);
    const restId = ebgRest(items, defaultExpanded);
    const options = useRef<ExpandingGroupOptions>(null as never);
    options.current = { defaultExpanded: restId, confirmDuration: ebgConfirmDuration(confirmDuration) };
    const [announcement, setAnnouncement] = useState('');
    const shared = useRef<EbgShared | null>(null);
    if (!shared.current) {
        const actions: EbgShared['actions'] = new WeakMap();
        const machine = expandingGroupMachine(() => options.current, { announce: (text) => setAnnouncement(text), action: (button) => actions.get(button)?.() });
        shared.current = { machine, actions };
    }
    const root = useRef<HTMLDivElement | null>(null);
    const ids = items.map(ebgItemId).join('\u0000');

    // As Alpine's init(): the widths jump where they belong before the page is painted.
    useIsomorphicLayoutEffect(() => {
        const own = shared.current!.machine;
        own.attach(root.current!);

        return () => own.detach();
    }, []);
    const seen = useRef(ids);
    useIsomorphicLayoutEffect(() => {
        if (seen.current === ids) return;
        seen.current = ids;
        shared.current!.machine.refresh();
    }, [ids]);

    const machine = shared.current.machine;

    return (
        <div
            {...rest}
            ref={mergeRefs(root, ref)}
            className={cx(look.className, className)}
            style={{ ...styleOf(look.tone), ...style }}
            role="toolbar"
            aria-label={label}
            aria-orientation="horizontal"
            data-size={look.size}
            data-variant={look.variant}
            data-color={look.dataColor}
            onPointerMove={(event) => {
                onPointerMove?.(event);
                machine.pointerMove(event.nativeEvent);
            }}
            onPointerLeave={(event) => {
                onPointerLeave?.(event);
                machine.pointerLeave(event.nativeEvent);
            }}
            onKeyDown={(event) => {
                onKeyDown?.(event);
                machine.keyDown(event.nativeEvent);
            }}
            onBlur={(event) => {
                onBlur?.(event);
                machine.focusOut(event.nativeEvent);
            }}
        >
            <EbgContext.Provider value={shared.current}>
                {items.map((item, index) => {
                    const id = ebgItemId(item);
                    return (
                        <EbgButton
                            key={`${index}:${id}`}
                            id={id}
                            label={String(item.label ?? '')}
                            icon={item.icon}
                            onSelect={item.onSelect}
                            doneLabel={item.doneLabel}
                            color={ebgItemColor(item.color, look.color)}
                            disabled={!!item.disabled}
                            expanded={(item.id ?? null) === restId}
                        />
                    );
                })}
                {children}
            </EbgContext.Provider>
            <span className="sr-only" role="status" aria-live="polite">
                {announcement}
            </span>
        </div>
    );
});

export interface ExpandingButtonGroupItemProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color' | 'onSelect' | 'id'> {
    id: string;
    label: string;
    icon?: ReactNode;
    /** The view's method: what the item runs; a promise holds it busy. */
    onSelect?: () => unknown;
    doneLabel?: string;
    color?: string;
    disabled?: boolean;
}

/** <neura::expanding-button-group.item>: an action of the group's slot (its own colour only, as in the view). */
export const ExpandingButtonGroupItem = forwardRef<HTMLButtonElement, ExpandingButtonGroupItemProps>(function ExpandingButtonGroupItem({ id, label, icon, onSelect, doneLabel, color, disabled = false, ...rest }, ref) {
    return <EbgButton ref={ref} id={id} label={label} icon={icon} onSelect={onSelect} doneLabel={doneLabel} color={ebgColor(color)} disabled={disabled} expanded={false} rest={rest} />;
});

/* ------------------------------------------------------------------------------------------ */
/* ButtonGroup                                                                                  */
/* ------------------------------------------------------------------------------------------ */

interface BgShared {
    machine: ButtonGroupMachine;
    /** Bumped each time what the machine draws changes: the segments draw again. */
    version: number;
    disabled: boolean;
}

const BgContext = createContext<BgShared | null>(null);
const HIDDEN: CSSProperties = { display: 'none' };
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

export type ButtonGroupItemData = ButtonGroupItemShape<ReactNode>;

/** An item of the dropdown (`dropdown.items`). */
export interface ButtonGroupMenuItem {
    label?: string;
    icon?: ReactNode;
    color?: string;
    disabled?: boolean;
    /** The view's method. */
    onSelect?: () => unknown;
}

export interface ButtonGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, 'color'> {
    label?: string;
    items?: ButtonGroupItemData[];
    /** The menu behind the chevron: its name and its items. */
    dropdown?: { label?: string; items?: ButtonGroupMenuItem[] } | null;
    /** More of the menu, after the dropdown's items: ButtonGroupAction. */
    menu?: ReactNode;
    variant?: string;
    size?: string;
    color?: string;
    rounded?: string;
    shadow?: string;
    orientation?: 'horizontal' | 'vertical' | (string & {});
    /** The labels of the items with an icon fold away when the group runs out of room. */
    collapseLabels?: boolean;
    disabled?: boolean;
    /** Buttons alone (no items, no menu): drawn touching. */
    attached?: boolean;
    /** Buttons alone: stacked. */
    vertical?: boolean;
}

/** Whether the children hold a segment: the view draws buttons alone as a plain cluster. */
function holdsSegment(nodes: ReactNode): boolean {
    let found = false;
    Children.forEach(nodes, (child) => {
        if (found || !isValidElement(child)) return;
        const props = child.props as { className?: unknown; children?: ReactNode };
        if (child.type === ButtonGroupItem || (typeof props.className === 'string' && props.className.includes('nk-group-segment'))) found = true;
        else if (child.type === Fragment) found = holdsSegment(props.children);
    });

    return found;
}

/** <neura::icon name="check">: an item's confirmation by default. */
function BgCheck() {
    return (
        <svg data-slot="icon" stroke="currentColor" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d={BG_CHECK_PATH} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}

/** A number's columns, drawn once: the script rolls them, adds and takes them away. */
const ReelTrack = memo(
    function ReelTrack({ digits }: { digits: number[] }) {
        return (
            <span className="nk-group-reel-track">
                {digits.map((digit, index) => (
                    <span key={index} className="nk-group-reel-column" data-digit={digit}>
                        <span className="nk-group-reel-sizer">0</span>
                        {DIGITS.map((glyph) => (
                            <span key={glyph} className="nk-group-reel-glyph" data-on={glyph === digit ? '' : undefined}>
                                {glyph}
                            </span>
                        ))}
                    </span>
                ))}
            </span>
        );
    },
    () => true,
);

/** A text's glyphs, drawn once: the script morphs them, and sizes the frame. */
const MorphTrack = memo(
    function MorphTrack({ glyphs }: { glyphs: NonNullable<BgSegmentModel['morph']>['glyphs'] }) {
        return (
            <span className="nk-group-morph-frame">
                <span className="nk-group-morph-track">
                    {glyphs.map((glyph) => (
                        <span key={glyph.key} className="nk-group-morph-glyph" data-glyph={glyph.key}>
                            {glyph.char === ' ' ? '\u00a0' : glyph.char}
                        </span>
                    ))}
                </span>
            </span>
        );
    },
    () => true,
);

/**
 * One segment (button-group/segment.blade.php). A counter's value changes by `data-reel` or
 * `data-morph`, which the script watches: its glyphs are the script's.
 */
function Segment({ item }: { item: ButtonGroupItemData & ButtonGroupStep }) {
    const shared = useContext(BgContext);
    const hasIcon = filledNode(item.icon);
    const model = bgSegment(item, hasIcon);
    const confirming = shared ? shared.machine.view().confirmId === model.id : false;
    const quiet = shared ? shared.machine.quiet(model.id) : null;
    const value = model.reel ? (
        <span className="nk-group-value nk-group-reel" data-reel={model.reel.value} data-min={model.reel.min ?? undefined} data-max={model.reel.max ?? undefined}>
            <ReelTrack digits={model.reel.digits} />
            {model.reel.suffix !== '' ? <span className="nk-group-reel-suffix">{model.reel.suffix}</span> : null}
        </span>
    ) : model.morph ? (
        <span className="nk-group-value nk-group-morph" data-morph={model.morph.text} data-values={model.morph.values.length ? phpJson(model.morph.values) : undefined}>
            <MorphTrack glyphs={model.morph.glyphs} />
        </span>
    ) : !model.iconOnly ? (
        <span className="nk-group-label" data-collapsible={model.collapsible ? '' : undefined}>
            {model.label}
        </span>
    ) : null;

    return createElement(
        model.tag,
        {
            ...(model.tag === 'a' ? { href: model.href ?? undefined } : { type: 'button' }),
            className: 'nk-group-segment',
            'data-key': model.id,
            'data-icon-only': model.iconOnly ? '' : undefined,
            'data-collapsible': model.collapsible ? '' : undefined,
            'aria-disabled': model.disabled ? 'true' : undefined,
            'aria-label': model.named ? model.label : undefined,
            title: model.named ? model.label : undefined,
            'data-quiet': quiet ?? undefined,
            disabled: shared?.disabled || undefined,
            onClick: () => shared?.machine.select(model.payload),
        },
        <span className="nk-group-content" aria-hidden="true">
            <span className="nk-group-grid">
                {model.sizers.map((text, index) => (
                    <span key={index} className="nk-group-sizer">
                        {hasIcon ? <span className="nk-group-icon-box" aria-hidden="true" /> : null}
                        <span className="nk-group-label" data-collapsible={model.collapsible ? '' : undefined}>
                            {text}
                        </span>
                    </span>
                ))}
                <span className="nk-group-phase" data-on={confirming ? undefined : ''}>
                    {hasIcon ? (
                        <span className="nk-group-icon" aria-hidden="true">
                            {slottedIcon(item.icon)}
                        </span>
                    ) : null}
                    {value}
                </span>
                {model.hasConfirm ? (
                    <span className="nk-group-phase nk-group-phase-in" data-on={confirming ? '' : undefined}>
                        <span className="nk-group-icon" aria-hidden="true">
                            {filledNode(item.confirmIcon) ? slottedIcon(item.confirmIcon) : <BgCheck />}
                        </span>
                        <span className="nk-group-label">{model.confirm}</span>
                    </span>
                ) : null}
            </span>
        </span>,
        !model.named ? <span className="sr-only">{model.spoken(confirming)}</span> : null,
    );
}

/**
 * <neura::button-group>: segments under one highlight, a counter that rolls or morphs, a
 * confirmation, a menu behind a chevron. With buttons alone (no items, no menu), a plain
 * cluster of them, as the view draws it.
 */
export const ButtonGroup = forwardRef<HTMLDivElement, ButtonGroupProps>(function ButtonGroup(props, ref) {
    const { items, dropdown, menu, children, vertical = false, attached = true, orientation = 'horizontal', className } = props;
    const choices = dropdown && Array.isArray(dropdown.items) ? dropdown.items : [];
    const hasMenu = choices.length > 0 || filledNode(menu);
    if ((!Array.isArray(items) || items.length === 0) && !hasMenu && filledNode(children) && !holdsSegment(children)) {
        const { label: _label, items: _items, dropdown: _dropdown, menu: _menu, variant: _variant, size: _size, color: _color, rounded: _rounded, shadow: _shadow, orientation: _orientation, collapseLabels: _collapse, disabled: _disabled, attached: _attached, vertical: _vertical, className: _class, children: _children, ...rest } = props;

        return (
            <div {...rest} ref={ref} className={cx('nk-btn-group', className)} role="group" data-vertical={phpTruthy(vertical) || orientation === 'vertical' ? '' : undefined} data-attached={phpTruthy(attached) ? '' : undefined}>
                {children}
            </div>
        );
    }

    return <SegmentedGroup {...props} ref={ref} />;
});

const SegmentedGroup = forwardRef<HTMLDivElement, ButtonGroupProps>(function SegmentedGroup(
    { label = BG_DEFAULTS.label, items, dropdown, menu, variant, size, color, rounded, shadow, orientation = 'horizontal', collapseLabels = true, disabled = false, attached: _attached, vertical: _vertical, className, children, onPointerMove, onPointerDown, onFocus, onBlur, onKeyDown, ...rest },
    ref,
) {
    const { config } = useNeuraKit();
    const look = buttonGroupLook({ variant, color, size, rounded, shadow }, config);
    const orient = orientation === 'vertical' ? 'vertical' : 'horizontal';
    const options = useRef<ButtonGroupOptions>(null as never);
    options.current = { disabled: phpTruthy(disabled), orientation: orient, collapse: phpTruthy(collapseLabels) };
    const [version, changed] = useReducer((count: number) => count + 1, 0);
    const root = useRef<HTMLDivElement | null>(null);
    const panel = useRef<HTMLDivElement | null>(null);
    const trigger = useRef<HTMLButtonElement | null>(null);
    const machine = useRef<ButtonGroupMachine | null>(null);
    const holding = useRef<Presence['held'] | null>(null);
    machine.current ??= buttonGroupMachine(() => options.current, { changed: () => changed(), menu: () => panel.current, trigger: () => trigger.current, held: (fn) => holding.current?.(fn) ?? false });
    const group = machine.current;
    const view = group.view();
    const [body, setBody] = useState<HTMLElement | null>(null);
    const { mounted, stage, held } = useMenuPresence(view.open, panel);
    holding.current = held;
    const choices = dropdown && Array.isArray(dropdown.items) ? dropdown.items : [];
    const hasMenu = choices.length > 0 || filledNode(menu);
    const menuLabel = phpString(dropdown?.label ?? BG_DEFAULTS.menuLabel);

    useIsomorphicLayoutEffect(() => {
        group.attach(root.current!);

        return () => group.detach();
    }, []);
    // Segments drawn anew: their counters mounted, their boxes watched.
    useIsomorphicLayoutEffect(() => group.refresh());
    useEffect(() => setBody(document.body), []);
    // x-anchor.bottom-end.offset.6 (bottom-start when vertical), from the start, open or not.
    useEffect(() => (body && hasMenu && trigger.current && panel.current ? anchor(trigger.current, panel.current, { placement: orient === 'vertical' ? 'bottom-start' : 'bottom-end', offset: 6 }) : undefined), [body, hasMenu, orient]);
    useEffect(() => {
        const away = (event: MouseEvent) => group.clickAway(event);
        document.addEventListener('click', away);

        return () => document.removeEventListener('click', away);
    }, []);

    const shared = useMemo<BgShared>(() => ({ machine: group, version, disabled: phpTruthy(disabled) }), [group, version, disabled]);
    // What the menu (in the body) sends through React's tree is not the group's: the view's
    // listeners, on the group, never hear it.
    const within = (event: { target: EventTarget }) => !!root.current?.contains(event.target as Node);
    const used = new Set<string>();
    const key = (id: string, index: number) => {
        const mine = used.has(id) ? `${id}\u0000${index}` : id;
        used.add(id);
        return mine;
    };

    return (
        <BgContext.Provider value={shared}>
            <div
                {...rest}
                ref={mergeRefs(root, ref)}
                className={cx(look.className, className)}
                data-compact={view.compact ? '' : undefined}
                aria-disabled={phpTruthy(disabled) ? 'true' : undefined}
                role="group"
                aria-label={label}
                data-size={look.size}
                data-orientation={orient}
                onPointerMove={(event) => {
                    onPointerMove?.(event);
                    if (within(event)) group.pointerMove(event.nativeEvent);
                }}
                onPointerDown={(event) => {
                    onPointerDown?.(event);
                    if (within(event)) group.pointerDown(event.nativeEvent);
                }}
                onFocus={(event) => {
                    onFocus?.(event);
                    if (within(event)) group.focusIn(event.nativeEvent);
                }}
                onBlur={(event) => {
                    onBlur?.(event);
                    if (within(event)) group.focusOut(event.nativeEvent);
                }}
                onKeyDown={(event) => {
                    onKeyDown?.(event);
                    if (within(event)) group.keyDown(event.nativeEvent);
                }}
            >
                <span className="nk-group-highlight" aria-hidden="true" />
                {bgItems(items).map((item, index) => (
                    <Segment key={key(item.id!, index)} item={item} />
                ))}
                {children}
                {hasMenu ? (
                    <button
                        ref={trigger}
                        type="button"
                        className="nk-group-segment nk-group-trigger"
                        data-key={BG_MENU_KEY}
                        disabled={phpTruthy(disabled) || undefined}
                        aria-expanded={view.open ? 'true' : 'false'}
                        data-quiet={group.quiet(BG_MENU_KEY) ?? undefined}
                        aria-haspopup="menu"
                        aria-label={menuLabel}
                        title={menuLabel}
                        onClick={(event) => {
                            event.stopPropagation();
                            group.triggerClick(event.nativeEvent);
                        }}
                    >
                        <span className="nk-group-content">
                            <svg className="nk-group-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d={BG_CHEVRON_PATH} />
                            </svg>
                        </span>
                    </button>
                ) : null}
                {hasMenu && body
                    ? createPortal(
                          <div
                              ref={panel}
                              data-align={orient === 'vertical' ? 'start' : 'end'}
                              data-side="bottom"
                              role="menu"
                              className={menuClass(look.menu, stage)}
                              style={mounted ? undefined : HIDDEN}
                              onKeyDown={(event) => group.menuKey(event.nativeEvent)}
                          >
                              {choices.map((action, index) => {
                                  const tone = bgTone(action.color);
                                  return (
                                      <button
                                          key={index}
                                          type="button"
                                          role="menuitem"
                                          className={cx('nk-menu-item', tone !== '' && 'has-tone')}
                                          style={styleOf(bgItemStyle(index, action.color))}
                                          disabled={phpTruthy(action.disabled ?? false) || undefined}
                                          onClick={() => group.choose({ disabled: phpTruthy(action.disabled ?? false), onSelect: action.onSelect })}
                                      >
                                          {filledNode(action.icon) ? withIcon(action.icon, 'size-4 shrink-0', 'icon') : null}
                                          <span>{phpString(action.label ?? '')}</span>
                                      </button>
                                  );
                              })}
                              {menu}
                          </div>,
                          body,
                      )
                    : null}
                <span className="sr-only" aria-live="polite">
                    {view.announcement}
                </span>
            </div>
        </BgContext.Provider>
    );
});

export interface ButtonGroupItemProps extends ButtonGroupItemData, ButtonGroupStep {
    id: string;
    label: string;
}

/** <neura::button-group.item>: a segment of the group's slot; only it can step a counter. */
export function ButtonGroupItem(props: ButtonGroupItemProps) {
    return <Segment item={props} />;
}

export interface ButtonGroupActionProps extends Omit<HTMLAttributes<HTMLElement>, 'color' | 'onSelect'> {
    label: string;
    /** The view's method. */
    onSelect?: () => unknown;
    icon?: ReactNode;
    color?: string;
    disabled?: boolean;
    /** A link, when not disabled. */
    href?: string;
}

/** <neura::button-group.action>: an item of the group's menu, its children in place of the label. */
export const ButtonGroupAction = forwardRef<HTMLElement, ButtonGroupActionProps>(function ButtonGroupAction({ label, onSelect, icon, color, disabled = false, href, className, style, children, onClick, ...rest }, ref) {
    const shared = useContext(BgContext);
    const tone = bgTone(color);
    const off = phpTruthy(disabled);
    const props = {
        ...rest,
        ref,
        role: 'menuitem',
        className: cx('nk-menu-item', tone !== '' && 'has-tone', className),
        style: { ...styleOf(bgItemStyle(null, color)), ...style },
        // The view's x-on:click chooses whatever came before it (a link a router follows itself).
        onClick: (event: ReactMouseEvent<HTMLElement>) => {
            onClick?.(event);
            shared?.machine.choose({ disabled: off, onSelect });
        },
    };
    const inside = [filledNode(icon) ? <Fragment key="icon">{withIcon(icon, 'size-4 shrink-0', 'icon')}</Fragment> : null, <span key="label">{filledNode(children) ? children : label}</span>];

    return filledNode(href) && !off ? createElement('a', { ...props, href }, ...inside) : createElement('button', { ...props, type: 'button', disabled: off || undefined }, ...inside);
});
