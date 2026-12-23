import { cloneElement, createContext, forwardRef, isValidElement, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactElement, type CSSProperties, type HTMLAttributes, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { buttonClasses } from '@neura-kit/tokens';
import {
    ACTION_ARROW_MOTION,
    ACTION_ARROW_PATHS,
    ACTION_BUTTON_CLASS,
    ACTION_BUTTON_DEFAULTS,
    ACTION_CHECK_PATH,
    ACTION_ICON_MOTION,
    actionButtonMachine,
    CONFIRM_CHECK_PATH,
    CONFIRM_MORPH_DEFAULTS,
    confirmMorphLook,
    confirmMorphMachine,
    confirmPrompt,
    type ConfirmMorphMachine,
    type ConfirmMorphOptions,
    type ConfirmView,
    SPLIT_BUTTON_DEFAULTS,
    SPLIT_CHEVRON_PATH,
    SPLIT_ICON_MOTION,
    splitButtonClasses,
    splitButtonMachine,
    splitChoice,
    splitItemStyle,
    splitTone,
    splitTriggerLabel,
    type ActionButtonMachine,
    type ActionButtonOptions,
    type ActionView,
    type SplitAction,
    type SplitButtonMachine,
    type SplitButtonOptions,
    type SplitChoice,
    type SplitView,
} from '../../shared/src/actions';
import { anchor } from '../../shared/src/anchor';
import { menuClass, xShow } from '../../shared/src/presence';
import { withIcon } from './icon';
import { OutlineIcon } from './icons';
import { useNeuraKit } from './provider';
import { transitionClasses, useMenuPresence, usePresence, type Presence } from './presence';
import { Spinner } from './spinner';
import { cx, filled as filledNode, mergeRefs, useIsomorphicLayoutEffect } from './utils';

/**
 * An x-show with an x-transition: shown, hidden (display: none), and the classes of each
 * stage in between, as Alpine steps them.
 */
function Phase({ shown, motion, className = 'nk-action-phase', children }: { shown: boolean; motion: typeof ACTION_ICON_MOTION; className?: string; children: ReactNode }) {
    const el = useRef<HTMLSpanElement | null>(null);
    const { mounted, stage } = usePresence(shown, el);

    return (
        <span ref={el} className={cx(className, transitionClasses(stage, motion))} style={shown || mounted ? undefined : { display: 'none' }}>
            {children}
        </span>
    );
}

/** A style the view writes as text ("--i: 0; --nk-item: …"), for React. */
function styleOf(text: string | undefined): CSSProperties | undefined {
    if (!text) return undefined;
    return Object.fromEntries(text.split(';').map((part) => part.split(':')).filter(([name]) => name?.trim()).map(([name, ...value]) => [name.trim(), value.join(':').trim()])) as CSSProperties;
}

const HIDDEN: CSSProperties = { display: 'none' };

/**
 * Runs what a machine asked to run once React has drawn (Alpine's $nextTick): after every
 * commit, in a layout effect, before the page is painted; `held`: the menu's presence, which
 * holds it while its transition starts.
 */
function useDrawn(held?: { current: Presence['held'] | null }) {
    const queue = useRef<Array<() => void>>([]);
    useIsomorphicLayoutEffect(() => {
        const run = queue.current.splice(0);
        // While a menu's transition starts, Alpine holds it until the "to" classes are on.
        for (const fn of run) if (!held?.current?.(fn)) fn();
    });

    return (fn: () => void) => {
        queue.current.push(fn);
    };
}

export interface ActionButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color' | 'children'>, Partial<Omit<ActionButtonOptions, 'onAction' | 'onActionError'>> {
    /** What a press runs; a promise holds the button pending until it settles. With none, the press waits `delay` ms. */
    onAction?: () => unknown;
    /** The action failed. The button also sends an `action-error` event, as the Blade view does. */
    onActionError?: (error: unknown) => void;
    /** "danger-outline", a colour ("red"), a style ("ghost") or nothing for the default. */
    variant?: string;
    color?: string;
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | string;
    rounded?: string;
    shadow?: string;
}

/**
 * <neura::action-button> in React: one press runs one action, the label morphing letter by
 * letter through pending and success and back, its width springing; a trailing arrow at
 * rest, a spinner, then a check. Pending, it stays focusable (aria-disabled, not disabled).
 * The classes are the Blade button's (buttonClasses()), the motion the view's script's
 * (shared/src/actions.ts).
 */
export const ActionButton = forwardRef<HTMLButtonElement, ActionButtonProps>(function ActionButton(
    {
        label = ACTION_BUTTON_DEFAULTS.label,
        pendingLabel = ACTION_BUTTON_DEFAULTS.pendingLabel,
        successLabel = ACTION_BUTTON_DEFAULTS.successLabel,
        resetAfter = ACTION_BUTTON_DEFAULTS.resetAfter,
        delay = ACTION_BUTTON_DEFAULTS.delay,
        onAction,
        onActionError,
        variant,
        color,
        size,
        rounded,
        shadow,
        className,
        type,
        onClick,
        ...rest
    },
    ref,
) {
    const { button: defaults } = useNeuraKit();
    const options = useRef<ActionButtonOptions>({ label, pendingLabel, successLabel, resetAfter, delay, onAction, onActionError });
    options.current = { label, pendingLabel, successLabel, resetAfter, delay, onAction, onActionError };
    const drawn = useDrawn();
    const draw = useRef<(view: ActionView) => void>(() => {});
    const machine = useRef<ActionButtonMachine | null>(null);
    machine.current ??= actionButtonMachine(() => options.current, { draw: (next) => draw.current(next), drawn: (fn) => drawn(fn) });
    const [view, setView] = useState<ActionView>(() => machine.current!.view());
    draw.current = setView;
    const button = useRef<HTMLButtonElement | null>(null);
    const morph = useRef<HTMLSpanElement | null>(null);
    const row = useRef<HTMLSpanElement | null>(null);

    // As Alpine's init(): the row watched as soon as it is on the page, before it is painted.
    useIsomorphicLayoutEffect(() => {
        const own = machine.current!;
        own.attach(button.current!, morph.current!, row.current!);

        return () => own.detach();
    }, []);
    useEffect(() => machine.current!.refresh(), [label]);

    const styles = buttonClasses({ variant: variant ?? null, color: color ?? null, size: size ?? null, rounded: rounded ?? null, shadow: shadow ?? null }, defaults);
    const pending = view.state === 'pending';

    return (
        <button
            {...rest}
            ref={mergeRefs(button, ref)}
            type={type ?? 'button'}
            className={cx(styles.class, ACTION_BUTTON_CLASS, className)}
            data-slot="button"
            data-state={view.state}
            aria-busy={pending ? 'true' : 'false'}
            aria-disabled={pending ? 'true' : undefined}
            onClick={(event) => {
                onClick?.(event);
                if (!event.defaultPrevented) void machine.current!.run();
            }}
        >
            <div className="absolute inset-0 hidden items-center justify-center">
                <Spinner variant="ring" size="sm" color="current" data-slot="loading-indicator" />
            </div>
            <span className="inline-flex items-center">
                <span className="nk-action-content">
                    <span ref={morph} className="nk-action-morph" aria-hidden="true">
                        <span ref={row} className="nk-action-glyphs">
                            {view.glyphs.map((glyph) => (
                                <span key={glyph.id} className="nk-action-glyph" data-glyph={glyph.id} data-fresh={glyph.fresh ? '' : undefined} style={{ ['--glyph-i' as string]: glyph.order }}>
                                    {glyph.char}
                                </span>
                            ))}
                        </span>
                    </span>
                    <span className="nk-action-icon" aria-hidden="true">
                        <Phase shown={view.state === 'idle'} motion={ACTION_ARROW_MOTION}>
                            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                {ACTION_ARROW_PATHS.map((d) => (
                                    <path key={d} d={d} />
                                ))}
                            </svg>
                        </Phase>
                        <Phase shown={pending} motion={ACTION_ICON_MOTION}>
                            <Spinner variant="ring" size="sm" color="current" />
                        </Phase>
                        <Phase shown={view.state === 'success'} motion={ACTION_ICON_MOTION}>
                            <svg className="nk-action-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d={ACTION_CHECK_PATH} />
                            </svg>
                        </Phase>
                    </span>
                </span>
                <span className="sr-only">{label}</span>
                <span className="sr-only" role="status">
                    {view.announcement}
                </span>
            </span>
        </button>
    );
});

/** What a <SplitButtonItem> calls on its split button. */
const SplitContext = createContext<((choice: SplitChoice<ReactNode>, key: string | null) => void) | null>(null);

export type SplitButtonAction = SplitAction<ReactNode>;

export interface SplitButtonProps extends Omit<HTMLAttributes<HTMLDivElement>, 'color' | 'children'> {
    label?: string;
    /** The menu's choices: a label, or a label with its action, icon, colour and timings. */
    actions?: Array<SplitButtonAction | string>;
    /** What the main half runs; a promise holds it pending. After a swap, it is given the action shown. With none, the press waits `delay` ms. */
    onAction?: (action?: SplitChoice<ReactNode>) => unknown;
    /** An action failed. The split button also sends an `action-error` event, as the Blade view does. */
    onActionError?: (error: unknown) => void;
    /** The main half's icon, from any set. */
    icon?: ReactNode;
    variant?: string;
    color?: string;
    size?: string;
    rounded?: string;
    shadow?: string;
    pendingLabel?: string;
    successLabel?: string;
    doneLabel?: string;
    resetAfter?: number;
    delay?: number;
    disabled?: boolean;
    /** Blade's `menu` slot: more of the menu, after the actions. */
    menu?: ReactNode;
    /** Blade's `leading` slot: drawn in place of the icons. */
    leading?: ReactNode;
    /** More items (<SplitButtonItem>), after the menu slot. */
    children?: ReactNode;
}

/**
 * <neura::split-button> in React: the main half runs its action, its label (and icon)
 * morphing in place while its width springs; the chevron opens a menu in the body, from the
 * keyboard too; a choice swaps its label in and runs its own action. The classes are the
 * view's, the behaviour its script's (shared/src/actions.ts).
 */
export const SplitButton = forwardRef<HTMLDivElement, SplitButtonProps>(function SplitButton(
    {
        label = SPLIT_BUTTON_DEFAULTS.label,
        actions = [],
        onAction,
        onActionError,
        icon,
        variant,
        color,
        size,
        rounded,
        shadow,
        pendingLabel,
        successLabel,
        doneLabel,
        resetAfter = SPLIT_BUTTON_DEFAULTS.resetAfter,
        delay = SPLIT_BUTTON_DEFAULTS.delay,
        disabled = false,
        menu,
        leading,
        className,
        children,
        onKeyDown,
        ...rest
    },
    ref,
) {
    const { config } = useNeuraKit();
    const options = useRef<SplitButtonOptions>(null as never);
    options.current = { label, onAction: onAction as SplitButtonOptions['onAction'], onActionError, pendingLabel, successLabel, doneLabel, resetAfter, delay, disabled };
    const holding = useRef<Presence['held'] | null>(null);
    const drawn = useDrawn(holding);
    const draw = useRef<(view: SplitView) => void>(() => {});
    const panel = useRef<HTMLDivElement | null>(null);
    const machine = useRef<SplitButtonMachine | null>(null);
    machine.current ??= splitButtonMachine(() => options.current, { draw: (next) => draw.current(next), drawn: (fn) => drawn(fn), menu: () => panel.current }, icon ? 'main' : null);
    const [view, setView] = useState<SplitView>(() => machine.current!.view());
    draw.current = setView;
    const root = useRef<HTMLDivElement | null>(null);
    const morph = useRef<HTMLSpanElement | null>(null);
    const content = useRef<HTMLSpanElement | null>(null);
    const row = useRef<HTMLSpanElement | null>(null);
    const trigger = useRef<HTMLButtonElement | null>(null);
    const [body, setBody] = useState<HTMLElement | null>(null);
    const { mounted, stage, held } = useMenuPresence(view.open, panel);
    holding.current = held;
    // The spinner and the check: x-show with no transition, drawn hidden once, then Alpine's way.
    const phaseIcon = useRef<HTMLSpanElement | null>(null);
    const phaseSpinner = useRef<HTMLSpanElement | null>(null);
    const phaseCheck = useRef<HTMLSpanElement | null>(null);
    const phaseShown = useRef({ icon: false, spinner: false, check: false });
    useIsomorphicLayoutEffect(() => {
        const want = { icon: view.state !== 'idle', spinner: view.state === 'pending', check: view.state === 'success' };
        const els = { icon: phaseIcon.current, spinner: phaseSpinner.current, check: phaseCheck.current };
        for (const key of ['icon', 'spinner', 'check'] as const) {
            if (want[key] === phaseShown.current[key]) continue;
            phaseShown.current[key] = want[key];
            xShow(els[key], want[key]);
        }
    }, [view.state]);

    useIsomorphicLayoutEffect(() => {
        const own = machine.current!;
        own.attach({ root: root.current!, morph: morph.current!, content: content.current!, glyphs: row.current!, trigger: () => trigger.current });

        return () => own.detach();
    }, []);
    useEffect(() => machine.current!.refresh(), [label]);
    useEffect(() => setBody(document.body), []);
    const looks = splitButtonClasses({ variant, color, size, rounded, shadow }, config);
    const choices = actions.map((action) => splitChoice(action));
    const hasMenu = choices.length > 0 || filledNode(menu) || filledNode(children);
    // x-anchor.bottom-end.offset.4, from the start, open or not; from when the menu comes.
    useEffect(() => (body && hasMenu && trigger.current && panel.current ? anchor(trigger.current, panel.current, { placement: 'bottom-end', offset: 4 }) : undefined), [body, hasMenu]);
    useEffect(() => {
        const away = (event: MouseEvent) => machine.current!.clickAway(event);
        document.addEventListener('click', away);

        return () => document.removeEventListener('click', away);
    }, []);

    // The main half's icons: its own, then each action's, shown by key.
    const icons = [...(icon ? [{ key: 'main', icon }] : []), ...choices.flatMap((choice, i) => (choice.icon ? [{ key: `a${i}`, icon: choice.icon as ReactNode }] : []))];
    const pending = view.state === 'pending';
    const busy = pending || disabled ? 'true' : undefined;
    const choose = (choice: SplitChoice<ReactNode>, key: string | null) => machine.current!.choose(choice, key);

    return (
        <div
            {...rest}
            ref={mergeRefs(root, ref)}
            className={cx(looks.root, className)}
            data-state={view.state}
            onKeyDown={(event) => {
                onKeyDown?.(event);
                machine.current!.rootKey(event as unknown as KeyboardEvent);
            }}
        >
            <button type="button" className={looks.main} disabled={disabled} data-state={view.state} aria-busy={pending ? 'true' : 'false'} aria-disabled={busy} onClick={() => void machine.current!.press()}>
                <span ref={morph} className="nk-split-slot" aria-hidden="true">
                    <span ref={content} className="nk-split-content">
                        {filledNode(leading) ? (
                            <span className="nk-split-icon">{leading}</span>
                        ) : icons.length ? (
                            <span className="nk-split-icon">
                                {icons.map(({ key, icon: drawn }) => (
                                    <Phase key={key} className="nk-split-icon-phase" shown={view.icon === key} motion={SPLIT_ICON_MOTION}>
                                        {withIcon(drawn, looks.icon, 'icon')}
                                    </Phase>
                                ))}
                            </span>
                        ) : null}
                        <span ref={row} className="nk-action-glyphs">
                            {view.glyphs.map((glyph) => (
                                <span key={glyph.id} className="nk-action-glyph" data-glyph={glyph.id} data-fresh={glyph.fresh ? '' : undefined} style={{ ['--glyph-i' as string]: glyph.order }}>
                                    {glyph.char}
                                </span>
                            ))}
                        </span>
                        <span ref={phaseIcon} className="nk-action-icon" style={HIDDEN} aria-hidden="true">
                            <span ref={phaseSpinner} className="nk-action-phase" style={HIDDEN}>
                                <Spinner variant="ring" size={looks.spinner} color="current" />
                            </span>
                            <span ref={phaseCheck} className="nk-action-phase" style={HIDDEN}>
                                <svg className="nk-action-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d={ACTION_CHECK_PATH} />
                                </svg>
                            </span>
                        </span>
                    </span>
                </span>
                <span className="sr-only">{view.label}</span>
                <span className="sr-only" role="status">
                    {view.announcement}
                </span>
            </button>
            {hasMenu ? (
                <button
                    ref={trigger}
                    type="button"
                    className={looks.trigger}
                    disabled={disabled}
                    aria-expanded={view.open ? 'true' : 'false'}
                    aria-disabled={busy}
                    aria-label={splitTriggerLabel(view.label)}
                    aria-haspopup="menu"
                    onClick={(event) => {
                        event.stopPropagation();
                        machine.current!.toggle();
                    }}
                    onKeyDown={(event: ReactKeyboardEvent) => machine.current!.triggerKey(event as unknown as KeyboardEvent)}
                >
                    <svg viewBox="0 0 24 24" className={cx('nk-split-chevron', looks.icon)} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d={SPLIT_CHEVRON_PATH} />
                    </svg>
                </button>
            ) : null}
            {hasMenu && body
                ? createPortal(
                      <div
                          ref={panel}
                          data-side="bottom"
                          data-align="end"
                          role="menu"
                          className={menuClass(looks.menu, stage)}
                          style={mounted ? undefined : HIDDEN}
                          onKeyDown={(event) => machine.current!.menuKey(event as unknown as KeyboardEvent)}
                      >
                          <SplitContext.Provider value={choose}>
                              {choices.map((choice, i) => {
                                  const tone = splitTone(choice.color);
                                  return (
                                      <button key={i} type="button" role="menuitem" className={cx('nk-menu-item', tone !== '' && 'has-tone')} style={styleOf(splitItemStyle(i, choice.color))} disabled={choice.disabled || undefined} onClick={() => choose(choice, `a${i}`)}>
                                          {choice.icon ? withIcon(choice.icon as ReactNode, 'size-4 shrink-0', 'icon') : null}
                                          <span>{choice.label}</span>
                                      </button>
                                  );
                              })}
                              {menu}
                              {children}
                          </SplitContext.Provider>
                      </div>,
                      body,
                  )
                : null}
        </div>
    );
});

export interface SplitButtonItemProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color' | 'onSelect'>, Omit<SplitButtonAction, 'icon'> {
    icon?: ReactNode;
}

/** <neura::split-button.item>: a choice of a split button's menu, its children in place of the label. */
export const SplitButtonItem = forwardRef<HTMLButtonElement, SplitButtonItemProps>(function SplitButtonItem(
    { label, onSelect, icon, color, disabled = false, swap = true, pendingLabel, successLabel, doneLabel, resetAfter, className, style, children, onClick, ...rest },
    ref,
) {
    const choose = useContext(SplitContext);
    // A key no icon of the main half has: chosen, its icon shows none of them, as in Blade.
    const key = useId();
    const tone = splitTone(color);

    return (
        <button
            {...rest}
            ref={ref}
            type="button"
            role="menuitem"
            className={cx('nk-menu-item', tone !== '' && 'has-tone', className)}
            disabled={disabled || undefined}
            style={{ ...styleOf(splitItemStyle(null, color)), ...style }}
            onClick={(event) => {
                onClick?.(event);
                if (!event.defaultPrevented) choose?.(splitChoice<ReactNode>({ label, onSelect, icon, color, disabled, swap, pendingLabel, successLabel, doneLabel, resetAfter }), key);
            }}
        >
            {icon ? withIcon(icon, 'size-4 shrink-0', 'icon') : null}
            <span>{filledNode(children) ? children : label}</span>
        </button>
    );
});

/** An icon of the app's, marked as <neura::icon> marks one: its data-slot, no class of its own. */
function slotted(icon: ReactNode): ReactNode {
    if (icon === null || icon === undefined || icon === false) return null;
    if (isValidElement(icon)) return cloneElement(icon as ReactElement<{ 'data-slot'?: string }>, { 'data-slot': 'icon' });

    return <span data-slot="icon">{icon}</span>;
}

export interface ConfirmMorphProps extends Omit<HTMLAttributes<HTMLDivElement>, 'color' | 'children' | 'prompt'> {
    label?: string;
    /** Before the label, from any set. */
    icon?: ReactNode;
    /** What it asks; the label and a question mark otherwise. */
    prompt?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    pendingLabel?: string;
    doneLabel?: string;
    errorLabel?: string;
    retryLabel?: string;
    undoLabel?: string;
    undoingLabel?: string;
    /** What confirming runs (the view's `method`): a promise holds it pending, a rejection shows the error. None: done at once. */
    onConfirm?: () => unknown;
    /** What undo runs (`undo-method`): with it, the result offers undo. */
    onUndo?: () => unknown;
    color?: string;
    size?: string;
    variant?: string;
    confirmTimeout?: number;
    resultTimeout?: number;
    rounded?: string;
    shadow?: string;
    disabled?: boolean;
}

/**
 * <neura::confirm-morph> in React: one pill asks in place, waits, then shows the result with
 * undo. Its faces are drawn once; which shows, the surface's width springing between them,
 * the slides and the drain are the view's script's (shared/src/actions.ts), on the DOM.
 */
export const ConfirmMorph = forwardRef<HTMLDivElement, ConfirmMorphProps>(function ConfirmMorph(
    {
        label = CONFIRM_MORPH_DEFAULTS.label,
        icon,
        prompt,
        confirmLabel = CONFIRM_MORPH_DEFAULTS.confirmLabel,
        cancelLabel = CONFIRM_MORPH_DEFAULTS.cancelLabel,
        pendingLabel = CONFIRM_MORPH_DEFAULTS.pendingLabel,
        doneLabel = CONFIRM_MORPH_DEFAULTS.doneLabel,
        errorLabel = CONFIRM_MORPH_DEFAULTS.errorLabel,
        retryLabel = CONFIRM_MORPH_DEFAULTS.retryLabel,
        undoLabel = CONFIRM_MORPH_DEFAULTS.undoLabel,
        undoingLabel = CONFIRM_MORPH_DEFAULTS.undoingLabel,
        onConfirm,
        onUndo,
        color,
        size,
        variant,
        confirmTimeout = CONFIRM_MORPH_DEFAULTS.confirmTimeout,
        resultTimeout = CONFIRM_MORPH_DEFAULTS.resultTimeout,
        rounded,
        shadow,
        disabled = false,
        className,
        style,
        onKeyDown,
        onPointerEnter,
        onPointerLeave,
        ...rest
    },
    ref,
) {
    const { config } = useNeuraKit();
    const asked = confirmPrompt(label, prompt);
    const options = useRef<ConfirmMorphOptions>(null as never);
    options.current = { onConfirm, onUndo, pendingLabel, undoingLabel, doneLabel, errorLabel, undoLabel, confirmTimeout, resultTimeout, prompt: asked };
    const draw = useRef<(view: ConfirmView) => void>(() => {});
    const machine = useRef<ConfirmMorphMachine | null>(null);
    machine.current ??= confirmMorphMachine(() => options.current, { draw: (next) => draw.current(next) });
    const [view, setView] = useState<ConfirmView>(() => machine.current!.view());
    draw.current = setView;
    const root = useRef<HTMLDivElement | null>(null);
    const surface = useRef<HTMLDivElement | null>(null);
    const drain = useRef<HTMLSpanElement | null>(null);
    const confirming = useRef<HTMLSpanElement | null>(null);
    const undoing = useRef<HTMLSpanElement | null>(null);

    useIsomorphicLayoutEffect(() => {
        const own = machine.current!;
        own.attach({ root: root.current!, surface: surface.current!, drain: drain.current!, confirming: confirming.current, undoing: undoing.current });

        return () => own.detach();
    }, []);

    const look = confirmMorphLook({ size, variant, color, rounded, shadow }, config);
    const own = machine.current;
    const secondary = cx('nk-confirm-secondary', look.rounded);

    return (
        <div
            {...rest}
            ref={mergeRefs(root, ref)}
            className={cx(look.root, className)}
            style={{ ...styleOf(look.tone), ...style }}
            data-state={view.state}
            data-size={look.size}
            data-variant={look.variant}
            data-color={look.color}
            data-prompt={asked}
            tabIndex={-1}
            aria-busy={view.state === 'pending' ? 'true' : undefined}
            // The app's own handlers first; one that prevents the default keeps Escape for the app.
            onKeyDown={(event) => {
                onKeyDown?.(event);
                if (!event.defaultPrevented) own.key(event);
            }}
            onPointerEnter={(event) => {
                onPointerEnter?.(event);
                own.hold(true);
            }}
            onPointerLeave={(event) => {
                onPointerLeave?.(event);
                own.hold(false);
            }}
        >
            <div ref={surface} className={look.surface}>
                <div className="nk-confirm-face" data-face="idle">
                    <button type="button" className="nk-confirm-trigger" data-autofocus="" disabled={disabled} onClick={() => own.ask()}>
                        {icon ? (
                            <span className="nk-confirm-icon" aria-hidden="true">
                                {slotted(icon)}
                            </span>
                        ) : null}
                        <span>{label}</span>
                    </button>
                </div>
                <div className="nk-confirm-face" data-face="confirming" hidden role="group" aria-label={asked}>
                    <span className="nk-confirm-prompt">{asked}</span>
                    <button type="button" className={secondary} data-autofocus="" onClick={() => own.cancel()}>
                        {cancelLabel}
                    </button>
                    <button type="button" className={cx('nk-confirm-primary', look.rounded)} onClick={() => own.confirm()}>
                        {confirmLabel}
                    </button>
                </div>
                <div className="nk-confirm-face" data-face="pending" hidden>
                    <span className="nk-confirm-status">
                        <Spinner variant="ring" size="xs" color="current" />
                        <span ref={confirming}>{pendingLabel}</span>
                        <span ref={undoing} style={HIDDEN}>
                            {undoingLabel}
                        </span>
                    </span>
                </div>
                <div className="nk-confirm-face" data-face="done" hidden>
                    <span className="nk-confirm-status" data-tone="success">
                        <svg className="nk-confirm-check" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                            <circle cx="9" cy="9" r="8" />
                            <path d={CONFIRM_CHECK_PATH} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                        <span>{doneLabel}</span>
                    </span>
                    {onUndo ? (
                        <button type="button" className={secondary} data-autofocus="" onClick={() => own.undo()}>
                            {undoLabel}
                        </button>
                    ) : null}
                </div>
                <div className="nk-confirm-face" data-face="error" hidden>
                    <span className="nk-confirm-status">
                        <OutlineIcon name="exclamation-circle" className="size-4 text-danger-600" data-slot="icon" />
                        <span>{errorLabel}</span>
                    </span>
                    <button type="button" className={secondary} data-autofocus="" onClick={() => own.retry()}>
                        {retryLabel}
                    </button>
                </div>
                <span className="nk-confirm-drain" aria-hidden="true">
                    <span ref={drain} className="nk-confirm-drain-fill" />
                </span>
            </div>
            <span className="sr-only" role="status" aria-live="polite">
                {view.announcement}
            </span>
        </div>
    );
});
