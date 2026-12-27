import { createContext, forwardRef, useContext, useId, useMemo, useReducer, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';
import { buttonClasses } from '@neura-kit/tokens';
import { stagedClass } from '../../shared/src/choice';
import { cx } from '../../shared/src/utils';
import {
    WIZARD_COUNTER_CLASS,
    WIZARD_HEADING_BOX_CLASS,
    WIZARD_HEADING_CLASS,
    WIZARD_MARKER_CLASS,
    WIZARD_NAVIGATION_CLASS,
    WIZARD_NAVIGATION_SIDE_CLASS,
    WIZARD_NUMBER_CLASS,
    WIZARD_PREFIX,
    WIZARD_STEP_CLASS,
    WIZARD_STEP_MOTION,
    WIZARD_SUBHEADING_CLASS,
    WIZARD_TRACK_BACK_CLASS,
    createWizard,
    focusWizardTab,
    followWizardFocus,
    wizardClass,
    wizardDataState,
    wizardItems,
    wizardKey,
    wizardPanelId,
    wizardStepsLook,
    wizardTabId,
    wizardTabindex,
    wizardTotal,
    type WizardAction,
    type WizardEngine,
    type WizardItem,
    type WizardMove,
    type WizardOrientation,
    type WizardScope,
    type WizardStepScope,
} from '../../shared/src/wizard';
import { Button } from './button';
import { withIcon } from './icon';
import { ChevronMiniIcon, OutlineIcon } from './icons';
import { usePresence } from './presence';
import { useNeuraKit } from './provider';
import { Text } from './typography';
import { mergeRefs, useIsomorphicLayoutEffect } from './utils';

export type { WizardAction, WizardAnswer, WizardErrors, WizardOrientation, WizardScope, WizardStepScope } from '../../shared/src/wizard';

/** A step in the header: its label, or its label with a description and an icon (an element from any icon set). */
export type WizardStepItem = string | WizardItem<ReactNode>;

const HIDDEN: CSSProperties = { display: 'none' };

/** What a wizard hands down to its parts, each of which may be given its own instead. */
interface WizardSettings {
    /** The steps of the header, by their labels. */
    steps?: ReadonlyArray<WizardStepItem>;
    /** How many steps there are to go through, where the header shows more (a last "Done"): past it, the wizard is finished. */
    totalSteps?: number | null;
    /** Starts the ids that tie each tab to its panel. */
    id?: string;
}

/** The step, for a wizard, or for a part on its own. */
interface WizardValue {
    /** The current step, from 1. Past the total, the wizard is finished. */
    value?: number;
    /** The step to start on, without `value`. */
    defaultValue?: number;
    /** A step reached, by the header or by a button. */
    onChange?: (step: number) => void;
}

interface WizardHeaderSettings {
    orientation?: WizardOrientation | (string & {});
    /** Only the steps already reached can be gone to from the header. */
    linear?: boolean;
    /** neutral, primary, success… or a colour ("teal"); the config's without it. */
    color?: string | null;
    /** sm, md or lg: the markers of the header, when it is neither tabs nor pills. */
    size?: 'sm' | 'md' | 'lg' | (string & {}) | null;
}

interface WizardContextValue extends WizardSettings, WizardHeaderSettings {
    engine: WizardEngine;
    version: number;
    /** What the ids start with: the wizard's id, or one of its own. */
    prefix: string;
}

const WizardContext = createContext<WizardContextValue | null>(null);

/** A step held: a wizard's, or a part's that is on its own. */
function useStep({ value, defaultValue, onChange }: WizardValue, total: number | null): { engine: WizardEngine; version: number } {
    const [version, redraw] = useReducer((n: number) => n + 1, 0);
    const now = useRef({ onChange, total });
    now.current = { onChange, total };
    const live = useRef(false);
    const [engine] = useState(() =>
        createWizard({ render: () => live.current && redraw(), changed: (step) => now.current.onChange?.(step), options: () => ({ total: now.current.total }) }, value ?? defaultValue ?? 1),
    );

    useIsomorphicLayoutEffect(() => {
        live.current = true;
        engine.attach();

        return () => {
            live.current = false;
            engine.destroy();
        };
    }, []);

    // The app's step, when it changes.
    const given = useRef(value);
    useIsomorphicLayoutEffect(() => {
        if (given.current === value) return;
        given.current = value;
        if (value !== undefined) engine.setStep(value);
    }, [value]);

    // Steps that come or go.
    const counted = useRef(total);
    useIsomorphicLayoutEffect(() => {
        if (counted.current === total) return;
        const before = counted.current;
        counted.current = total;
        engine.totalChanged(before, total);
    }, [total]);

    return { engine, version };
}

/** A part's step: the wizard's it is in, or its own (outside one, or given a `value`). */
function usePart(props: WizardValue & WizardSettings, total: (settings: WizardSettings) => number) {
    const wizard = useContext(WizardContext);
    const alone = wizard === null || props.value !== undefined || props.defaultValue !== undefined;
    const settings: WizardSettings = {
        steps: props.steps ?? wizard?.steps,
        totalSteps: props.totalSteps ?? wizard?.totalSteps,
        id: props.id ?? wizard?.id,
    };
    const count = total(settings);
    const mine = useStep(props, count);
    const engine = alone ? mine.engine : wizard.engine;
    // A wizard whose steps are only its header's learns their number from it.
    const known = settings.totalSteps != null || (settings.steps?.length ?? 0) > 0;
    useIsomorphicLayoutEffect(() => {
        if (!alone && known) engine.tell(count);
    }, [alone, known, engine, count]);

    return { wizard, engine, settings, total: count, prefix: props.id || wizard?.prefix || WIZARD_PREFIX };
}

/* ----------------------------------------------------------------------- the wizard */

/**
 * <neura::wizard> in React: it holds the step for its parts (WizardSteps, WizardStep,
 * WizardNavigation) and hands them what it is given, as the view does with @aware. Its root is
 * the view's; `orientation="vertical"` puts the header beside the panels.
 */
export interface WizardProps extends Omit<HTMLAttributes<HTMLDivElement>, 'color' | 'defaultValue' | 'id' | 'onChange'>, WizardValue, WizardSettings, WizardHeaderSettings {}

export const Wizard = forwardRef<HTMLDivElement, WizardProps>(function Wizard(
    { value, defaultValue, onChange, steps, totalSteps, id, orientation = 'horizontal', linear = true, color, size, className, children, ...rest },
    ref,
) {
    const unique = useId().replace(/[^a-zA-Z0-9_-]/g, '');
    const { engine, version } = useStep({ value, defaultValue, onChange }, totalSteps ?? (steps?.length || null));
    const prefix = id || `${WIZARD_PREFIX}-${unique}`;
    const handed = useMemo<WizardContextValue>(() => ({ engine, version, steps, totalSteps, id, prefix, orientation, linear, color, size }), [engine, version, steps, totalSteps, id, prefix, orientation, linear, color, size]);

    return (
        <WizardContext.Provider value={handed}>
            <div {...rest} id={id} ref={ref} className={cx(wizardClass(orientation), className)} data-slot="wizard" data-orientation={orientation}>
                {children}
            </div>
        </WizardContext.Provider>
    );
});

/** Inside a wizard: its step, its total, the errors of the last answer, whether one is awaited, and a way to another step. Null outside. */
export function useWizard(): WizardScope | null {
    const wizard = useContext(WizardContext);

    return useMemo(() => {
        if (!wizard) return null;
        const { engine } = wizard;
        const total = wizardTotal(wizard.totalSteps, wizard.steps?.length ?? 0, 4);
        const step = engine.current();
        return { step, total, isComplete: step > total, errors: engine.state.errors ?? {}, busy: engine.state.busy !== null, setStep: (next: number) => engine.jump(next) };
    }, [wizard]);
}

/* ----------------------------------------------------------------------- the header */

/**
 * <neura::wizard.steps>: the steps, as tabs, as pills, or (any other variant) as numbered
 * markers joined by a line that fills up. A step already reached is gone to with a click; the
 * arrows, Home and End move the focus from one to the next.
 */
export interface WizardStepsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'color' | 'defaultValue' | 'id' | 'onChange'>, WizardValue, WizardSettings, WizardHeaderSettings {
    /** tabs, pills, or any other word for the markers ("default"). */
    variant?: 'tabs' | 'pills' | 'default' | (string & {});
    /** Its name for a screen reader. */
    label?: string;
    /** Over the steps, in a vertical wizard. */
    heading?: ReactNode;
    subheading?: ReactNode;
}

export const WizardSteps = forwardRef<HTMLDivElement, WizardStepsProps>(function WizardSteps(
    { value, defaultValue, onChange, steps, totalSteps, id, orientation, linear, color, size, variant = 'tabs', label = 'Progress', heading, subheading, className, ...rest },
    ref,
) {
    const { config, t } = useNeuraKit();
    const root = useRef<HTMLDivElement>(null);
    const { wizard, engine, settings, total, prefix } = usePart({ value, defaultValue, onChange, steps, totalSteps, id }, (given) => wizardTotal(given.totalSteps, given.steps?.length ?? 0, 1));
    const way = orientation ?? wizard?.orientation ?? 'horizontal';
    const straight = linear ?? wizard?.linear ?? true;
    const items = wizardItems<ReactNode>(settings.steps);
    const look = wizardStepsLook({ variant, orientation: way, color: color ?? wizard?.color, size: size ?? wizard?.size, count: items.length, total }, config, t);
    const current = engine.current();

    const stateOf = (step: number) => ({ active: current === step, done: current > step, reachable: engine.canGoTo(step, total, straight) });
    /** What both kinds of tab have. */
    const tab = (step: number) => {
        const state = stateOf(step);
        return {
            type: 'button' as const,
            role: 'tab',
            'data-wizard-tab': '',
            id: wizardTabId(prefix, step),
            'aria-controls': wizardPanelId(prefix, step),
            onClick: () => engine.goTo(step, total, straight),
            onKeyDown: (event: ReactKeyboardEvent) => {
                const to = wizardKey(event.key, step - 1, look.vertical, total);
                if (to === null) return;
                event.preventDefault();
                focusWizardTab(root.current, to);
            },
            'aria-selected': state.active,
            'aria-current': state.active ? ('step' as const) : undefined,
            tabIndex: wizardTabindex(step, current, items.length),
            'aria-disabled': !state.reachable,
            'data-state': wizardDataState(state),
        };
    };

    return (
        <div
            {...rest}
            ref={mergeRefs(ref, root)}
            className={cx(look.container, className)}
            id={settings.id ? `${settings.id}-steps` : undefined}
            data-slot="wizard-steps"
            data-variant={variant}
            role="tablist"
            aria-label={label}
            aria-orientation={way as WizardOrientation}
        >
            {look.vertical && (heading || subheading) ? (
                <div className={WIZARD_HEADING_BOX_CLASS}>
                    {heading ? <h3 className={WIZARD_HEADING_CLASS}>{heading}</h3> : null}
                    {subheading ? <p className={WIZARD_SUBHEADING_CLASS}>{subheading}</p> : null}
                </div>
            ) : null}
            {look.stepper ? (
                items.map((item, index) => {
                    const step = index + 1;
                    const state = stateOf(step);
                    return (
                        <div key={step} className={look.cell(step)}>
                            <button {...tab(step)} className={WIZARD_MARKER_CLASS}>
                                <span className={look.circleClass(state)}>
                                    <span className="sr-only">{look.named(step, item.label)}</span>
                                    <span style={state.done ? undefined : HIDDEN} aria-hidden="true">
                                        <OutlineIcon name="check" className={look.icon} data-slot="icon" />
                                    </span>
                                    {/* The number and the icon go when the step is done, as the view hides them. */}
                                    {state.done ? null : (
                                        <span className={WIZARD_NUMBER_CLASS} aria-hidden="true">
                                            {item.icon ? '' : step}
                                        </span>
                                    )}
                                    {item.icon && !state.done ? withIcon(item.icon, look.icon, 'icon') : null}
                                </span>
                            </button>
                            {step < items.length ? (
                                <div className={look.track}>
                                    <div className={WIZARD_TRACK_BACK_CLASS} />
                                    <div className={look.trackFill} style={look.filled(state.done)} />
                                </div>
                            ) : null}
                            <div className={look.textBox(step)}>
                                <span className={look.labelClass(state)}>{item.label}</span>
                                {item.description ? <span className={look.description}>{item.description}</span> : null}
                            </div>
                        </div>
                    );
                })
            ) : (
                <div className={look.list}>
                    {items.map((item, index) => {
                        const step = index + 1;
                        return (
                            <button key={step} {...tab(step)} className={look.tabClass(stateOf(step))}>
                                <span className="sr-only">{look.position(step)}</span>
                                {item.icon ? withIcon(item.icon, look.tabIcon, 'icon') : null}
                                <span>{item.label}</span>
                                {item.description ? <span className="sr-only">{item.description}</span> : null}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
});

/* ------------------------------------------------------------------------ a panel */

/**
 * <neura::wizard.step>: the panel of a step, shown while it is the current one. A function is
 * given the errors of the app's last answer and whether one is awaited. Every panel stays in
 * the page, so a field keeps what was typed in it.
 */
export interface WizardStepProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'defaultValue' | 'id' | 'onChange'>, Pick<WizardValue, 'value' | 'defaultValue'> {
    /** Its number, from 1. One past the total is the wizard's last word. */
    step?: number;
    /** Starts its id and its tab's: the wizard's without it. */
    id?: string;
    children?: ReactNode | ((scope: WizardStepScope) => ReactNode);
}

export const WizardStep = forwardRef<HTMLDivElement, WizardStepProps>(function WizardStep({ step = 1, value, defaultValue, id, className, style, children, ...rest }, ref) {
    const wizard = useContext(WizardContext);
    const alone = wizard === null || value !== undefined || defaultValue !== undefined;
    const mine = useStep({ value, defaultValue }, null);
    const engine = alone ? mine.engine : wizard.engine;
    const prefix = id || wizard?.prefix || WIZARD_PREFIX;
    const panel = useRef<HTMLDivElement>(null);
    // Number(this.step) === step: a step that is none shows no panel.
    const shown = Number(engine.state.step) === step;
    const { stage } = usePresence(shown, panel, false, false);

    return (
        <div
            {...rest}
            ref={mergeRefs(panel, ref)}
            className={stagedClass(cx(WIZARD_STEP_CLASS, className), stage, WIZARD_STEP_MOTION)}
            style={stage === 'hidden' ? { ...style, ...HIDDEN } : style}
            id={wizardPanelId(prefix, step)}
            data-slot="wizard-step"
            role="tabpanel"
            tabIndex={0}
            aria-labelledby={wizardTabId(prefix, step)}
        >
            {typeof children === 'function' ? children({ step, errors: (shown && engine.state.errors) || {}, busy: engine.state.busy !== null }) : children}
        </div>
    );
});

/* ------------------------------------------------------------------ the navigation */

/**
 * <neura::wizard.navigation>: Back, Next, then Finish on the last step and Start Over (or a
 * link) once finished; Cancel and a counter if asked. Each button asks the app first, with the
 * step it is on (onNext…): the step passes, or stays, as it answers; a promise is awaited with
 * the button's spinner.
 */
export interface WizardNavigationProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'defaultValue' | 'id' | 'onChange'>, WizardValue, WizardSettings {
    /** Before the step goes on: nothing (or true) lets it, false holds it, errors hold it and are given to its panel, a number is the step to go to. */
    onNext?: WizardAction;
    /** The same, before the step goes back. */
    onPrevious?: WizardAction;
    /** The same, on Finish: past it, the wizard is finished (the step after the total). */
    onComplete?: WizardAction;
    /** The same, on Start Over: past it, the first step. */
    onRestart?: WizardAction;
    showPrevious?: boolean;
    showNext?: boolean;
    previousLabel?: ReactNode;
    nextLabel?: ReactNode;
    finishLabel?: ReactNode;
    /** A link out of the wizard, with `cancelUrl`. */
    showCancel?: boolean;
    cancelUrl?: string | null;
    cancelLabel?: ReactNode;
    /** Once finished: Start Over, or a link with `completeUrl`. */
    showCompleteButton?: boolean;
    completeUrl?: string | null;
    completeLabel?: ReactNode;
    /** "Step 2 of 4". */
    showCounter?: boolean;
    cancelVariant?: string;
    previousVariant?: string;
    nextVariant?: string;
    finishVariant?: string;
    /** The Finish button's without it. */
    completeVariant?: string | null;
}

export const WizardNavigation = forwardRef<HTMLDivElement, WizardNavigationProps>(function WizardNavigation(
    {
        value,
        defaultValue,
        onChange,
        steps,
        totalSteps,
        id,
        onNext,
        onPrevious,
        onComplete,
        onRestart,
        showPrevious = true,
        showNext = true,
        previousLabel = 'Back',
        nextLabel = 'Next',
        finishLabel = 'Finish',
        showCancel = false,
        cancelUrl = null,
        cancelLabel = 'Cancel',
        showCompleteButton = true,
        completeUrl = null,
        completeLabel = null,
        showCounter = false,
        cancelVariant = 'ghost',
        previousVariant = 'outline',
        nextVariant = 'primary',
        finishVariant = 'primary',
        completeVariant = null,
        className,
        ...rest
    },
    ref,
) {
    const { button: defaults, t } = useNeuraKit();
    const root = useRef<HTMLDivElement>(null);
    const { engine, total, prefix } = usePart({ value, defaultValue, onChange, steps, totalSteps, id }, (given) => wizardTotal(given.totalSteps, given.steps?.length ?? 0, 4));
    const { busy } = engine.state;
    const current = engine.current();
    const complete = current > total;
    const actions = { previous: onPrevious, next: onNext, complete: onComplete, restart: onRestart };

    // The button pressed that held the focus, until the step is drawn.
    const pressed = useRef<HTMLElement | null>(null);
    const act = (move: WizardMove) => async (event: ReactMouseEvent<HTMLElement>) => {
        const button = event.currentTarget;
        if (engine.state.busy) return;
        const held = button.contains(button.ownerDocument.activeElement);
        try {
            await engine.act(move, actions[move], total);
        } finally {
            if (held) {
                pressed.current = button;
                engine.redraw();
            }
        }
    };
    useIsomorphicLayoutEffect(() => {
        const button = pressed.current;
        if (!button) return;
        pressed.current = null;
        // Once the panel shows: its own layout effect draws it after this one.
        queueMicrotask(() => root.current && followWizardFocus(root.current, button, wizardPanelId(prefix, engine.current())));
    });

    const chevron = (to: 'left' | 'right', variant: string) =>
        buttonClasses({ variant, icon: 'icon' }, defaults).iconVariant === 'mini' ? <ChevronMiniIcon to={to} /> : <OutlineIcon name={to === 'left' ? 'chevron-left' : 'chevron-right'} />;
    const when = (shown: boolean) => (shown ? undefined : HIDDEN);

    return (
        <div {...rest} ref={mergeRefs(ref, root)} className={cx(WIZARD_NAVIGATION_CLASS, className)} data-slot="wizard-navigation">
            <div className={WIZARD_NAVIGATION_SIDE_CLASS}>
                {showCancel && cancelUrl ? (
                    <Button variant={cancelVariant} as="a" href={cancelUrl} style={when(!complete)}>
                        {cancelLabel}
                    </Button>
                ) : null}
                {showPrevious ? (
                    <Button variant={previousVariant} icon={chevron('left', previousVariant)} loading={busy === 'previous'} onClick={act('previous')} style={when(current > 1 && !complete)}>
                        {previousLabel}
                    </Button>
                ) : null}
            </div>
            <div className={WIZARD_NAVIGATION_SIDE_CLASS}>
                {showCounter ? (
                    <Text size="sm" className={WIZARD_COUNTER_CLASS} style={when(!complete)}>
                        {t('Step')} <span>{current}</span> {t('of')} {total}
                    </Text>
                ) : null}
                {showNext ? (
                    <Button variant={nextVariant} iconAfter={chevron('right', nextVariant)} loading={busy === 'next'} onClick={act('next')} style={when(current < total)}>
                        {nextLabel}
                    </Button>
                ) : null}
                <Button variant={finishVariant} loading={busy === 'complete'} disabled={busy === 'complete'} onClick={act('complete')} style={when(current === total)}>
                    <span style={busy === 'complete' ? HIDDEN : undefined}>{finishLabel}</span>
                    <span style={busy === 'complete' ? { display: 'inline-block' } : HIDDEN}>{t('Processing...')}</span>
                </Button>
                {showCompleteButton && completeUrl ? (
                    <Button variant={completeVariant ?? finishVariant} as="a" href={completeUrl} style={when(complete)}>
                        {completeLabel ?? t('Done')}
                    </Button>
                ) : null}
                {showCompleteButton && !completeUrl ? (
                    <Button variant={completeVariant ?? finishVariant} loading={busy === 'restart'} onClick={act('restart')} style={when(complete)}>
                        {completeLabel ?? t('Start Over')}
                    </Button>
                ) : null}
            </div>
            {/* Tells the step to a screen reader without moving the focus. */}
            <span className="sr-only" aria-live="polite" aria-atomic="true">
                {complete ? null : (
                    <span>
                        {t('Step')} <span>{current}</span> {t('of')} {total}
                    </span>
                )}
            </span>
        </div>
    );
});
