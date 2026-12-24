import { componentDefault, wizardColor, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { cx, laravelTrans, own } from './utils';

/**
 * <neura::wizard> and its parts (packages/laravel/resources/views/neura/wizard, packages/laravel/src/Support/Wizard/State.php),
 * for the component packages: what the views work out in PHP, and their inline Alpine, step
 * for step, outside Alpine.
 *
 * In Blade each part is bound to the server's `$step`, and Next, Back, Finish and Start Over
 * call a method of the server's, which moves it or not. Here the wizard holds the step for its
 * parts, and those methods are functions of the app's (onNext, onPrevious, onComplete,
 * onRestart), awaited with the views' own waiting look: the step passes, or stays and has its
 * errors.
 *
 * Where the components part from the views, on purpose:
 * - a second click while an answer is awaited is dropped (the views send it too);
 * - without a server (`stepProperty` false in Blade) the parts share the step, and Finish and
 *   Start Over work: in Blade each part holds its own, so Next moves neither the header nor
 *   the panels, and nothing finishes;
 * - when the button pressed goes away (Next on the last step, Back on the first, Finish), or
 *   Finish comes back after being disabled, the focus is not lost: it goes to the step's
 *   panel, or back to Finish;
 * - past the last step the header is still reached with Tab (no tab has tabindex 0 in Blade);
 * - a wizard with no `id` has one of its own: two in one page share theirs in Blade;
 * - when steps come or go the header and the buttons count again, and a wizard on a step that is
 *   gone goes back to the last (in Blade the step is the server's to move).
 */

export interface WizardItem<Icon = unknown> {
    label?: string;
    description?: string | null;
    icon?: Icon | null;
}

export type WizardOrientation = 'horizontal' | 'vertical';

/** What the app answers with: the messages of each field, as Laravel gives them. */
export type WizardErrors = Record<string, string | string[]>;

/**
 * The answer of onNext, onPrevious, onComplete and onRestart. Nothing or true: the step
 * passes. False: it stays. Errors: it stays, and they are shown to its panel. A number: the
 * step to go to instead.
 */
export type WizardAnswer = void | null | boolean | number | WizardErrors;
export type WizardAction = (step: number) => WizardAnswer | Promise<WizardAnswer>;
export type WizardMove = 'previous' | 'next' | 'complete' | 'restart';

type Translate = (key: string) => string;

/* ------------------------------------------------- packages/laravel/src/Support/Wizard/State */

export interface NormalizedWizardItem<Icon = unknown> {
    label: string;
    description: string | null;
    icon: Icon | null;
}

/** State::normalize(): a string, or a label with a description and an icon. */
export function wizardItems<Icon>(steps: ReadonlyArray<string | WizardItem<Icon>> | null | undefined): Array<NormalizedWizardItem<Icon>> {
    return (steps ?? []).map((step) =>
        step !== null && typeof step === 'object'
            ? { label: String(step.label ?? ''), description: step.description ? String(step.description) : null, icon: step.icon || null }
            : { label: String(step ?? ''), description: null, icon: null },
    );
}

const SIZES = {
    sm: { circle: 'size-7 text-xs', icon: 'size-3.5', label: 'text-xs', description: 'text-micro', verticalPad: 'pb-6' },
    md: { circle: 'size-9 text-sm', icon: 'size-4', label: 'text-sm', description: 'text-mini', verticalPad: 'pb-8' },
    lg: { circle: 'size-12 text-base', icon: 'size-5', label: 'text-base', description: 'text-xs', verticalPad: 'pb-10' },
};

/** `$totalSteps ?? (count($steps) ?: otherwise)`. */
export const wizardTotal = (totalSteps: number | null | undefined, count: number, otherwise: number): number => totalSteps ?? (count || otherwise);

/* ----------------------------------------------------------------------- the container */

const VERTICAL_GRID = [
    'md:grid md:grid-cols-[18rem_minmax(0,1fr)] md:grid-rows-[auto_auto] md:gap-x-8',
    '[&>[data-slot=wizard-steps]]:md:col-start-1 [&>[data-slot=wizard-steps]]:md:row-span-full',
    '[&>[data-slot=wizard-step]]:md:col-start-2 [&>[data-slot=wizard-step]]:md:row-start-1',
    '[&>[data-slot=wizard-navigation]]:md:col-start-2 [&>[data-slot=wizard-navigation]]:md:row-start-2',
].join(' ');

export const wizardClass = (orientation: string) => (orientation === 'vertical' ? `w-full ${VERTICAL_GRID}` : 'w-full');

/** The ids that tie a tab to its panel. */
export const wizardTabId = (prefix: string, step: number) => `${prefix}-tab-${step}`;
export const wizardPanelId = (prefix: string, step: number) => `${prefix}-panel-${step}`;
/** The views' own, for a part outside a wizard. */
export const WIZARD_PREFIX = 'neura-wizard';

/* -------------------------------------------------------------------------- the header */

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/50 focus-visible:ring-offset-2 focus-visible:ring-offset-surface';

export const WIZARD_HEADING_BOX_CLASS = 'mb-6';
export const WIZARD_HEADING_CLASS = 'text-sm font-heading font-semibold text-fg';
export const WIZARD_SUBHEADING_CLASS = 'mt-1 text-xs text-fg-muted';
export const WIZARD_MARKER_CLASS = `col-start-1 row-start-1 group rounded-full aria-disabled:cursor-not-allowed ${FOCUS}`;
export const WIZARD_NUMBER_CLASS = 'font-medium leading-none';
export const WIZARD_TRACK_BACK_CLASS = 'absolute inset-0 bg-neutral-200 dark:bg-white/[0.08]';

export interface WizardStepsLookProps {
    variant?: string | null;
    orientation: string;
    color?: string | null;
    size?: string | null;
    count: number;
    total: number;
}

/** What wizard/steps.blade.php works out: its classes, for each state of a step. */
export function wizardStepsLook({ variant = 'tabs', orientation, color, size, count, total }: WizardStepsLookProps, config: NeuraKitStyleConfig | undefined, t: Translate) {
    const colors = wizardColor(color ?? null, config);
    const tokens = own(SIZES as Record<string, (typeof SIZES)['md']>, size ?? (componentDefault('wizard', 'size', config) as string | null), SIZES.md);
    const vertical = orientation === 'vertical';
    const pills = variant === 'pills';
    const tabs = variant === 'tabs';

    let container = 'flex items-start w-full mb-8';
    if (vertical) container = 'flex flex-col w-full';
    else if (pills) container = 'inline-flex w-full items-center rounded-md bg-surface-inset p-1 mb-8';
    else if (tabs) container = 'flex items-center justify-start border-b border-edge w-full mb-8 overflow-x-auto';

    const tab = cx(
        'inline-flex items-center whitespace-nowrap text-sm font-medium transition-colors aria-disabled:opacity-50 aria-disabled:cursor-not-allowed',
        FOCUS,
        pills && 'rounded-sm px-3 py-1.5',
        pills && !vertical && 'flex-1 justify-center',
        vertical && 'w-full justify-start',
        tabs && 'px-4 py-2.5 border-transparent',
        tabs && !vertical && 'justify-center border-b-2 -mb-[1px]',
        tabs && vertical && 'border-l-2 text-left',
    );
    const activeTab = pills ? colors.activePill : colors.activeTab;

    return {
        vertical,
        stepper: !pills && !tabs,
        container,
        list: cx('flex w-full gap-1', vertical && 'flex-col'),
        tabIcon: `${tokens.icon} me-2 shrink-0`,
        icon: tokens.icon,
        track: cx('relative overflow-hidden rounded-full', vertical ? 'col-start-1 row-start-2 justify-self-center w-[2px] my-1.5 min-h-4 h-full' : 'col-start-2 row-start-1 self-center h-[2px] mx-3'),
        trackFill: cx(
            'absolute rounded-full',
            colors.connector,
            vertical ? 'inset-x-0 top-0 transition-[height] duration-spring ease-spring' : 'inset-y-0 left-0 transition-[width] duration-spring ease-spring',
        ),
        description: cx('mt-0.5 block font-normal text-fg-muted', tokens.description),
        /** The words a screen reader has before a step's label. */
        position: (step: number) => laravelTrans(t, 'Step :n of :total', { n: step, total }),
        tabClass: ({ active, reachable }: WizardStepState) => cx(tab, active ? activeTab : reachable ? 'text-fg-muted hover:text-fg' : 'text-fg-disabled cursor-not-allowed'),
        cell: (step: number) => cx('grid grid-cols-[auto_minmax(0,1fr)]', vertical ? 'w-full grid-rows-[auto_auto]' : step === count ? 'flex-none' : 'flex-1'),
        circleClass: ({ active, done, reachable }: WizardStepState) =>
            cx(
                'flex items-center justify-center rounded-full border transition-colors duration-fast ease-standard',
                tokens.circle,
                active && `${colors.active} border-transparent`,
                done && colors.completed,
                !active && !done && 'bg-transparent border-neutral-300 dark:border-white/[0.15] text-fg-disabled',
                !active && !done && reachable && 'group-hover:border-neutral-400 dark:group-hover:border-white/25 group-hover:text-fg-muted',
            ),
        /** The done part of a connector: all of it, or none. */
        filled: (done: boolean) => (vertical ? { height: done ? '100%' : '0%' } : { width: done ? '100%' : '0%' }),
        textBox: (step: number) => cx(vertical ? 'col-start-2 row-start-1 row-span-2 ps-3' : 'col-start-1 col-span-2 row-start-2 mt-2 pe-3', vertical && step !== count && tokens.verticalPad),
        labelClass: ({ active, done }: WizardStepState) =>
            cx(
                'block font-medium leading-tight transition-colors duration-fast ease-standard',
                tokens.label,
                active && colors.labelActive,
                done && colors.labelCompleted,
                !active && !done && 'text-fg-disabled',
            ),
    };
}

/** Where a step stands: the views' isActive(), isDone() and canGoTo(). */
export interface WizardStepState {
    active: boolean;
    done: boolean;
    reachable: boolean;
}

export const wizardDataState = ({ active, done }: WizardStepState) => (active ? 'active' : done ? 'complete' : 'inactive');

/** The one tab Tab reaches: the active step's; past the last, the last one. */
export const wizardTabindex = (step: number, current: number, count: number) => (step === Math.min(current, count) ? 0 : -1);

/** The header's keys: the tab to focus, or null for a key that is not its own. */
export function wizardKey(key: string, index: number, vertical: boolean, total: number): number | null {
    if (key === (vertical ? 'ArrowDown' : 'ArrowRight')) return index + 1;
    if (key === (vertical ? 'ArrowUp' : 'ArrowLeft')) return index - 1;
    if (key === 'Home') return 0;
    if (key === 'End') return total - 1;
    return null;
}

export function focusWizardTab(header: Element | null, index: number): void {
    const tabs = Array.from(header?.querySelectorAll<HTMLElement>('[data-wizard-tab]') ?? []);
    tabs[Math.max(0, Math.min(tabs.length - 1, index))]?.focus();
}

/* --------------------------------------------------------------------------- the panel */

export const WIZARD_STEP_CLASS = 'w-full';

/** wizard/step.blade.php's x-transition: a panel comes in, and leaves at once. */
export const WIZARD_STEP_MOTION = {
    enter: 'transition ease-enter duration-standard',
    enterFrom: 'opacity-0 translate-y-1',
    enterTo: 'opacity-100 translate-y-0',
    leave: '',
    leaveFrom: '',
    leaveTo: '',
};

/* ---------------------------------------------------------------------- the navigation */

export const WIZARD_NAVIGATION_CLASS = 'flex items-center justify-between gap-4 pt-6';
export const WIZARD_NAVIGATION_SIDE_CLASS = 'flex items-center gap-3';
export const WIZARD_COUNTER_CLASS = 'text-fg-muted tabular-nums';

/**
 * After a button of the navigation: the focus it held, once the step is drawn. The button gone,
 * it goes to the step's panel (not to the button that took its place, which a key held down
 * would press), or without one to the last button shown; the button back (Finish, disabled
 * while it waited), it goes back to it. Focus the app moved is left where it is.
 */
export function followWizardFocus(navigation: HTMLElement | null, pressed: HTMLElement, panelId: string): void {
    const page = pressed.ownerDocument;
    const active = page.activeElement;
    if (active && active !== page.body && active !== pressed) return;
    if (pressed.isConnected && pressed.style.display !== 'none') {
        if (active !== pressed) pressed.focus();
        return;
    }
    const panel = page.getElementById(panelId);
    if (panel) return panel.focus();
    const shown = Array.from(navigation?.querySelectorAll<HTMLElement>('[data-slot=button]') ?? []).filter((button) => button.style.display !== 'none');
    shown[shown.length - 1]?.focus();
}

/* --------------------------------------------------------------------------- the engine */

export interface WizardHost {
    /** Draw again. */
    render(): void;
    /** A step reached by the header or a button. */
    changed(step: number): void;
    /** The settings of now; the total, when the wizard knows it. */
    options(): { total: number | null };
}

const isPromise = (value: unknown): value is Promise<WizardAnswer> => typeof (value as Promise<WizardAnswer> | null)?.then === 'function';

const errorsOf = (answer: WizardAnswer): WizardErrors | null => (answer !== null && typeof answer === 'object' && Object.keys(answer).length > 0 ? answer : null);

export function createWizard(host: WizardHost, value: unknown) {
    const state = {
        step: value,
        /** The furthest step reached: in a linear wizard, how far the header goes. */
        furthest: 1,
        /** The move whose answer is awaited. */
        busy: null as WizardMove | null,
        errors: null as WizardErrors | null,
    };
    /** The total a part gave, for a wizard whose steps are its header's. */
    let told: number | null = null;
    let alive = true;
    let asked = 0;

    /** The views' `current`: 1 for what is no step. */
    const current = (): number => {
        const step = Number(state.step);

        return Number.isFinite(step) && step >= 1 ? step : 1;
    };
    const total = () => host.options().total ?? told;

    /** Capped at the total: past the last step is never a step reached. */
    const reach = () => {
        const reached = Math.min(current(), total() ?? Infinity);
        if (reached > state.furthest) state.furthest = reached;
    };

    const set = (step: unknown) => {
        const before = Number(state.step);
        const last = total();
        state.step = step;
        // From past the end back to the start: started over, the steps reached are to reach again.
        if (last !== null && before > last && Number(step) <= 1) state.furthest = 1;
        reach();
    };

    /** A step of the wizard's own: shown, then told to the app. */
    const go = (step: number) => {
        state.errors = null;
        if (step === current()) return;
        set(step);
        host.changed(step);
    };

    reach();

    return {
        state,
        current,

        attach() {
            alive = true;
        },

        /** Gone: an answer that comes after is dropped. */
        destroy() {
            alive = false;
            asked++;
            state.busy = null;
        },

        /** The app's step. */
        setStep(step: unknown) {
            if (step === state.step) return;
            state.errors = null;
            set(step);
            host.render();
        },

        /** The number of steps, from a part that knows it. */
        tell(count: number) {
            told = count;
            reach();
        },

        /** Steps came or went: on one that is gone, back to the last. */
        totalChanged(before: number | null, after: number | null) {
            if (before === null || after === null) return;
            state.furthest = Math.min(state.furthest, Math.max(1, after));
            if (current() <= before && current() > after) go(Math.max(1, after));
            host.render();
        },

        /** The step you are on is always reachable, so a step past the total is never disabled. */
        canGoTo(step: number, count: number, linear: boolean): boolean {
            if (current() === step) return true;
            if (step < 1 || step > count) return false;

            return linear ? step <= Math.max(state.furthest, current()) : true;
        },

        /** The header: a step reached directly. It drops an answer awaited. */
        goTo(step: number, count: number, linear: boolean) {
            if (!this.canGoTo(step, count, linear) || step === current()) return;
            asked++;
            state.busy = null;
            go(step);
            host.render();
        },

        /** To a step, whatever the header allows: the app's own way (useWizard). */
        jump(step: number) {
            asked++;
            state.busy = null;
            go(step);
            host.render();
        },

        /** Draw again: for a focus to follow once it is drawn. */
        redraw() {
            if (alive) host.render();
        },

        /**
         * A button of the navigation. The app's answer first, if it is asked; then, unless the
         * step moved meanwhile (the app moved it itself), the move.
         */
        async act(move: WizardMove, action: WizardAction | null | undefined, count: number): Promise<void> {
            if (state.busy) return;
            const from = current();
            const to = { previous: Math.max(1, from - 1), next: from + 1, complete: count + 1, restart: 1 }[move];
            let answer = action?.(from);
            if (isPromise(answer)) {
                const mine = ++asked;
                state.busy = move;
                host.render();
                try {
                    answer = await answer;
                } finally {
                    if (alive && mine === asked) {
                        state.busy = null;
                        host.render();
                    }
                }
                if (!alive || mine !== asked) return;
            }
            const errors = errorsOf(answer as WizardAnswer);
            if (errors) state.errors = errors;
            else if (answer === false) state.errors = null;
            else if (current() === from) {
                go(typeof answer === 'number' ? answer : to);
                if (move === 'restart') state.furthest = Math.max(1, Math.min(current(), count));
            }
            host.render();
        },
    };
}

export type WizardEngine = ReturnType<typeof createWizard>;

/** What a panel is given: its step, the errors of the last answer (its own step's only), and whether one is awaited. */
export interface WizardStepScope {
    step: number;
    errors: WizardErrors;
    busy: boolean;
}

/** What useWizard() gives, inside a wizard. */
export interface WizardScope extends WizardStepScope {
    total: number;
    /** Past the last step: finished. */
    isComplete: boolean;
    /** Go to a step, whatever the header allows. */
    setStep: (step: number) => void;
}
