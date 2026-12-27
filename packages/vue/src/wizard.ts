import { computed, defineComponent, h, inject, nextTick, normalizeClass, onBeforeUnmount, onMounted, provide, ref, useId, watch, type ComputedRef, type InjectionKey, type PropType, type SlotsType, type VNodeChild } from 'vue';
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
import { iconNode, type Icon } from './icon';
import { ChevronMiniIcon, OutlineIcon } from './icons';
import { usePresence } from './presence';
import { useNeuraKit } from './provider';
import { Text } from './typography';

export type { WizardAction, WizardAnswer, WizardErrors, WizardOrientation, WizardScope, WizardStepScope } from '../../shared/src/wizard';

/** A step in the header: its label, or its label with a description and an icon (a component or a vnode from any icon set). */
export type WizardStepItem = string | WizardItem<Icon>;

const HIDDEN = { display: 'none' };

interface WizardSettings {
    steps?: ReadonlyArray<WizardStepItem>;
    totalSteps?: number | null;
    id?: string;
}

interface WizardHeaderSettings {
    orientation?: string;
    linear?: boolean;
    color?: string | null;
    size?: string | null;
}

interface WizardContext {
    engine: WizardEngine;
    /** Read to be drawn again when the wizard moves. */
    version: () => number;
    settings: () => WizardSettings & WizardHeaderSettings;
    /** What the ids start with: the wizard's id, or one of its own. */
    prefix: () => string;
}

const WIZARD: InjectionKey<WizardContext> = Symbol('neura-wizard');

/** The step, for a wizard, or for a part on its own. */
const valueProps = {
    /** The current step, from 1 (v-model). Past the total, the wizard is finished. */
    modelValue: { type: Number, default: undefined },
    /** The step to start on, without v-model. */
    defaultValue: { type: Number, default: undefined },
};

/** What a wizard hands down to its parts, each of which may be given its own instead. */
const settingsProps = {
    /** The steps of the header, by their labels. */
    steps: { type: Array as PropType<ReadonlyArray<WizardStepItem>>, default: undefined },
    /** How many steps there are to go through, where the header shows more (a last "Done"): past it, the wizard is finished. */
    totalSteps: { type: Number as PropType<number | null>, default: undefined },
    /** Starts the ids that tie each tab to its panel. */
    id: { type: String, default: undefined },
};

const headerProps = {
    /** Only the steps already reached can be gone to from the header. */
    linear: { type: Boolean, default: undefined },
    /** neutral, primary, success… or a colour ("teal"); the config's without it. */
    color: { type: String as PropType<string | null>, default: undefined },
    /** sm, md or lg: the markers of the header, when it is neither tabs nor pills. */
    size: { type: String as PropType<'sm' | 'md' | 'lg' | (string & {}) | null>, default: undefined },
};

interface ValueProps {
    modelValue?: number;
    defaultValue?: number;
}

/** A step held: a wizard's, or a part's that is on its own. */
function useStep(props: ValueProps, total: () => number | null, changed: (step: number) => void): { engine: WizardEngine; version: () => number } {
    const version = ref(0);
    let live = false;
    const engine = createWizard({ render: () => void (live && version.value++), changed, options: () => ({ total: total() }) }, props.modelValue ?? props.defaultValue ?? 1);

    onMounted(() => {
        live = true;
        engine.attach();
    });
    onBeforeUnmount(() => {
        live = false;
        engine.destroy();
    });
    // The app's step, when it changes.
    watch(
        () => props.modelValue,
        (step) => {
            if (step !== undefined && step !== null) engine.setStep(step);
        },
    );
    // Steps that come or go.
    watch(total, (after, before) => engine.totalChanged(before, after));

    return { engine, version: () => version.value };
}

/** A part's step: the wizard's it is in, or its own (outside one, or given a step). */
function usePart(props: ValueProps & WizardSettings, otherwise: number, changed: (step: number) => void) {
    const wizard = inject(WIZARD, null);
    const settings = computed<WizardSettings>(() => {
        const given = wizard?.settings();
        return { steps: props.steps ?? given?.steps, totalSteps: props.totalSteps ?? given?.totalSteps, id: props.id ?? given?.id };
    });
    const total = computed(() => wizardTotal(settings.value.totalSteps, settings.value.steps?.length ?? 0, otherwise));
    const mine = useStep(props, () => total.value, changed);
    const alone = () => wizard === null || (props.modelValue ?? props.defaultValue) !== undefined;
    /** The step's, read as it is drawn: again when it moves. */
    const engine = () => {
        const from = alone() ? mine : wizard!;
        from.version();
        return from.engine;
    };
    // A wizard whose steps are only its header's learns their number from it.
    watch(
        () => [total.value, alone()] as const,
        ([count, own]) => {
            if (!own && (settings.value.totalSteps != null || (settings.value.steps?.length ?? 0) > 0)) wizard!.engine.tell(count);
        },
        { immediate: true },
    );

    return { wizard, engine, settings, total, prefix: () => props.id || wizard?.prefix() || WIZARD_PREFIX };
}

/* ----------------------------------------------------------------------- the wizard */

/**
 * <neura::wizard> in Vue: it holds the step for its parts (WizardSteps, WizardStep,
 * WizardNavigation) and hands them what it is given, as the view does with @aware. Its root is
 * the view's; `orientation="vertical"` puts the header beside the panels.
 */
export const Wizard = defineComponent({
    name: 'NeuraWizard',
    inheritAttrs: false,
    props: { ...valueProps, ...settingsProps, orientation: { type: String as PropType<WizardOrientation | (string & {})>, default: 'horizontal' }, ...headerProps, linear: { type: Boolean, default: true } },
    emits: { 'update:modelValue': (step: number) => typeof step === 'number' },
    setup(props, { attrs, slots, emit }) {
        const unique = (useId() ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
        const { engine, version } = useStep(props, () => props.totalSteps ?? (props.steps?.length || null), (step) => emit('update:modelValue', step));
        provide(WIZARD, {
            engine,
            version,
            settings: () => ({ steps: props.steps, totalSteps: props.totalSteps, id: props.id, orientation: props.orientation, linear: props.linear, color: props.color, size: props.size }),
            prefix: () => props.id || `${WIZARD_PREFIX}-${unique}`,
        });

        return () => h('div', { ...attrs, id: props.id, class: cx(wizardClass(props.orientation), normalizeClass(attrs.class)), 'data-slot': 'wizard', 'data-orientation': props.orientation }, slots.default?.());
    },
});

/** Inside a wizard: its step, its total, the errors of the last answer, whether one is awaited, and a way to another step. Null outside. */
export function useWizard(): ComputedRef<WizardScope> | null {
    const wizard = inject(WIZARD, null);
    if (!wizard) return null;
    const { engine } = wizard;
    const setStep = (step: number) => engine.jump(step);

    return computed(() => {
        wizard.version();
        const settings = wizard.settings();
        const total = wizardTotal(settings.totalSteps, settings.steps?.length ?? 0, 4);
        const step = engine.current();
        return { step, total, isComplete: step > total, errors: engine.state.errors ?? {}, busy: engine.state.busy !== null, setStep };
    });
}

/* ----------------------------------------------------------------------- the header */

/**
 * <neura::wizard.steps>: the steps, as tabs, as pills, or (any other variant) as numbered
 * markers joined by a line that fills up. A step already reached is gone to with a click; the
 * arrows, Home and End move the focus from one to the next.
 */
export const WizardSteps = defineComponent({
    name: 'NeuraWizardSteps',
    inheritAttrs: false,
    props: {
        ...valueProps,
        ...settingsProps,
        orientation: { type: String as PropType<WizardOrientation | (string & {})>, default: undefined },
        ...headerProps,
        /** tabs, pills, or any other word for the markers ("default"). */
        variant: { type: String as PropType<'tabs' | 'pills' | 'default' | (string & {})>, default: 'tabs' },
        /** Its name for a screen reader. */
        label: { type: String, default: 'Progress' },
        /** Over the steps, in a vertical wizard. */
        heading: { type: String as PropType<string | null>, default: undefined },
        subheading: { type: String as PropType<string | null>, default: undefined },
    },
    emits: { 'update:modelValue': (step: number) => typeof step === 'number' },
    setup(props, { attrs, emit }) {
        const kit = useNeuraKit();
        const root = ref<HTMLElement | null>(null);
        const { wizard, engine: held, settings, total, prefix } = usePart(props, 1, (step) => emit('update:modelValue', step));

        return () => {
            const { config, t } = kit.value;
            const engine = held();
            const outer = wizard?.settings();
            const way = props.orientation ?? outer?.orientation ?? 'horizontal';
            const straight = props.linear ?? outer?.linear ?? true;
            const items = wizardItems<Icon>(settings.value.steps);
            const look = wizardStepsLook({ variant: props.variant, orientation: way, color: props.color ?? outer?.color, size: props.size ?? outer?.size, count: items.length, total: total.value }, config, t);
            const current = engine.current();

            const stateOf = (step: number) => ({ active: current === step, done: current > step, reachable: engine.canGoTo(step, total.value, straight) });
            /** What both kinds of tab have. */
            const tab = (step: number) => {
                const state = stateOf(step);
                return {
                    type: 'button',
                    role: 'tab',
                    'data-wizard-tab': '',
                    id: wizardTabId(prefix(), step),
                    'aria-controls': wizardPanelId(prefix(), step),
                    onClick: () => engine.goTo(step, total.value, straight),
                    onKeydown: (event: KeyboardEvent) => {
                        const to = wizardKey(event.key, step - 1, look.vertical, total.value);
                        if (to === null) return;
                        event.preventDefault();
                        focusWizardTab(root.value, to);
                    },
                    'aria-selected': state.active ? 'true' : 'false',
                    'aria-current': state.active ? ('step' as const) : undefined,
                    tabindex: wizardTabindex(step, current, items.length),
                    'aria-disabled': state.reachable ? 'false' : 'true',
                    'data-state': wizardDataState(state),
                };
            };

            const tabs = () =>
                h(
                    'div',
                    { class: look.list },
                    items.map((item, index) => {
                        const step = index + 1;
                        return h('button', { key: step, ...tab(step), class: look.tabClass(stateOf(step)) }, [
                            h('span', { class: 'sr-only' }, look.position(step)),
                            iconNode(item.icon, undefined, look.tabIcon, 'icon'),
                            h('span', item.label),
                            item.description ? h('span', { class: 'sr-only' }, item.description) : null,
                        ]);
                    }),
                );
            const markers = () =>
                items.map((item, index) => {
                    const step = index + 1;
                    const state = stateOf(step);
                    return h('div', { key: step, class: look.cell(step) }, [
                        h('button', { ...tab(step), class: WIZARD_MARKER_CLASS }, [
                            h('span', { class: look.circleClass(state) }, [
                                h('span', { class: 'sr-only' }, look.named(step, item.label)),
                                h('span', { style: state.done ? undefined : HIDDEN, 'aria-hidden': 'true' }, [h(OutlineIcon, { name: 'check', class: look.icon, 'data-slot': 'icon' })]),
                                // The number and the icon go when the step is done, as the view hides them.
                                state.done ? null : h('span', { class: WIZARD_NUMBER_CLASS, 'aria-hidden': 'true' }, item.icon ? '' : String(step)),
                                item.icon && !state.done ? iconNode(item.icon, undefined, look.icon, 'icon') : null,
                            ]),
                        ]),
                        step < items.length ? h('div', { class: look.track }, [h('div', { class: WIZARD_TRACK_BACK_CLASS }), h('div', { class: look.trackFill, style: look.filled(state.done) })]) : null,
                        h('div', { class: look.textBox(step) }, [
                            h('span', { class: look.labelClass(state) }, item.label),
                            item.description ? h('span', { class: look.description }, item.description) : null,
                        ]),
                    ]);
                });

            return h(
                'div',
                {
                    ...attrs,
                    ref: root,
                    class: cx(look.container, normalizeClass(attrs.class)),
                    id: settings.value.id ? `${settings.value.id}-steps` : undefined,
                    'data-slot': 'wizard-steps',
                    'data-variant': props.variant,
                    role: 'tablist',
                    'aria-label': props.label,
                    'aria-orientation': way as WizardOrientation,
                },
                [
                    look.vertical && (props.heading || props.subheading)
                        ? h('div', { class: WIZARD_HEADING_BOX_CLASS }, [
                              props.heading ? h('h3', { class: WIZARD_HEADING_CLASS }, props.heading) : null,
                              props.subheading ? h('p', { class: WIZARD_SUBHEADING_CLASS }, props.subheading) : null,
                          ])
                        : null,
                    look.stepper ? markers() : tabs(),
                ],
            );
        };
    },
});

/* ------------------------------------------------------------------------ a panel */

/**
 * <neura::wizard.step>: the panel of a step, shown while it is the current one. Its slot is
 * given the errors of the app's last answer and whether one is awaited. Every panel stays in
 * the page, so a field keeps what was typed in it.
 */
export const WizardStep = defineComponent({
    name: 'NeuraWizardStep',
    inheritAttrs: false,
    props: {
        ...valueProps,
        /** Its number, from 1. One past the total is the wizard's last word. */
        step: { type: Number, default: 1 },
        /** Starts its id and its tab's: the wizard's without it. */
        id: { type: String, default: undefined },
    },
    slots: Object as SlotsType<{ default?: WizardStepScope }>,
    setup(props, { attrs, slots }) {
        const wizard = inject(WIZARD, null);
        const mine = useStep(props, () => null, () => {});
        const engine = () => {
            const from = wizard === null || (props.modelValue ?? props.defaultValue) !== undefined ? mine : wizard;
            from.version();
            return from.engine;
        };
        const panel = ref<HTMLElement | null>(null);
        // Number(this.step) === step: a step that is none shows no panel.
        const shown = () => Number(engine().state.step) === props.step;
        const { stage } = usePresence(shown, panel, false, false);

        return () => {
            const { state } = engine();
            const prefix = props.id || wizard?.prefix() || WIZARD_PREFIX;

            return h(
                'div',
                {
                    ...attrs,
                    ref: panel,
                    class: stagedClass(cx(WIZARD_STEP_CLASS, normalizeClass(attrs.class)), stage.value, WIZARD_STEP_MOTION),
                    ...(stage.value === 'hidden' ? { style: [attrs.style, HIDDEN] } : attrs.style === undefined ? {} : { style: attrs.style }),
                    id: wizardPanelId(prefix, props.step),
                    'data-slot': 'wizard-step',
                    role: 'tabpanel',
                    tabindex: 0,
                    'aria-labelledby': wizardTabId(prefix, props.step),
                },
                slots.default?.({ step: props.step, errors: (shown() && state.errors) || {}, busy: state.busy !== null }),
            );
        };
    },
});

/* ------------------------------------------------------------------ the navigation */

const label = (text: string) => ({ type: String, default: text });
const action = { type: Function as PropType<WizardAction>, default: undefined };

/**
 * <neura::wizard.navigation>: Back, Next, then Finish on the last step and Start Over (or a
 * link) once finished; Cancel and a counter if asked. Each button asks the app first, with the
 * step it is on (@next…): the step passes, or stays, as it answers; a promise is awaited with
 * the button's spinner.
 */
export const WizardNavigation = defineComponent({
    name: 'NeuraWizardNavigation',
    inheritAttrs: false,
    props: {
        ...valueProps,
        ...settingsProps,
        /** Before the step goes on: nothing (or true) lets it, false holds it, errors hold it and are given to its panel, a number is the step to go to. */
        onNext: action,
        /** The same, before the step goes back. */
        onPrevious: action,
        /** The same, on Finish: past it, the wizard is finished (the step after the total). */
        onComplete: action,
        /** The same, on Start Over: past it, the first step. */
        onRestart: action,
        showPrevious: { type: Boolean, default: true },
        showNext: { type: Boolean, default: true },
        previousLabel: label('Back'),
        nextLabel: label('Next'),
        finishLabel: label('Finish'),
        /** A link out of the wizard, with `cancelUrl`. */
        showCancel: { type: Boolean, default: false },
        cancelUrl: { type: String as PropType<string | null>, default: null },
        cancelLabel: label('Cancel'),
        /** Once finished: Start Over, or a link with `completeUrl`. */
        showCompleteButton: { type: Boolean, default: true },
        completeUrl: { type: String as PropType<string | null>, default: null },
        completeLabel: { type: String as PropType<string | null>, default: null },
        /** "Step 2 of 4". */
        showCounter: { type: Boolean, default: false },
        cancelVariant: label('ghost'),
        previousVariant: label('outline'),
        nextVariant: label('primary'),
        finishVariant: label('primary'),
        /** The Finish button's without it. */
        completeVariant: { type: String as PropType<string | null>, default: null },
    },
    emits: { 'update:modelValue': (step: number) => typeof step === 'number' },
    setup(props, { attrs, emit }) {
        const kit = useNeuraKit();
        const root = ref<HTMLElement | null>(null);
        const { engine: held, total, prefix } = usePart(props, 4, (step) => emit('update:modelValue', step));

        const act = (move: WizardMove) => async (event: MouseEvent) => {
            const engine = held();
            const button = event.currentTarget as HTMLElement;
            if (engine.state.busy) return;
            // The button pressed holds the focus: it follows once the step is drawn.
            const focused = button.contains(button.ownerDocument.activeElement);
            const actions = { previous: props.onPrevious, next: props.onNext, complete: props.onComplete, restart: props.onRestart };
            try {
                await engine.act(move, actions[move], total.value);
            } finally {
                if (focused) void nextTick(() => root.value && followWizardFocus(root.value, button, wizardPanelId(prefix(), engine.current())));
            }
        };

        const chevron = (to: 'left' | 'right', variant: string) =>
            buttonClasses({ variant, icon: 'icon' }, kit.value.button).iconVariant === 'mini' ? h(ChevronMiniIcon, { to }) : h(OutlineIcon, { name: to === 'left' ? 'chevron-left' : 'chevron-right' });
        const when = (shown: boolean) => (shown ? undefined : HIDDEN);

        return () => {
            const { t } = kit.value;
            const engine = held();
            const { busy } = engine.state;
            const current = engine.current();
            const count = total.value;
            const complete = current > count;
            const { cancelVariant, previousVariant, nextVariant, finishVariant } = props;
            const completeVariant = props.completeVariant ?? finishVariant;
            const position = (): VNodeChild[] => [`${t('Step')} `, h('span', String(current)), ` ${t('of')} ${count}`];

            return h('div', { ...attrs, ref: root, class: cx(WIZARD_NAVIGATION_CLASS, normalizeClass(attrs.class)), 'data-slot': 'wizard-navigation' }, [
                h('div', { class: WIZARD_NAVIGATION_SIDE_CLASS }, [
                    props.showCancel && props.cancelUrl ? h(Button, { variant: cancelVariant, as: 'a', href: props.cancelUrl, style: when(!complete) }, () => props.cancelLabel) : null,
                    props.showPrevious
                        ? h(Button, { variant: previousVariant, icon: chevron('left', previousVariant), loading: busy === 'previous', onClick: act('previous'), style: when(current > 1 && !complete) }, () => props.previousLabel)
                        : null,
                ]),
                h('div', { class: WIZARD_NAVIGATION_SIDE_CLASS }, [
                    props.showCounter ? h(Text, { size: 'sm', class: WIZARD_COUNTER_CLASS, style: when(!complete) }, position) : null,
                    props.showNext ? h(Button, { variant: nextVariant, iconAfter: chevron('right', nextVariant), loading: busy === 'next', onClick: act('next'), style: when(current < count) }, () => props.nextLabel) : null,
                    h(Button, { variant: finishVariant, loading: busy === 'complete', disabled: busy === 'complete', onClick: act('complete'), style: when(current === count) }, () => [
                        h('span', { style: busy === 'complete' ? HIDDEN : undefined }, props.finishLabel),
                        h('span', { style: busy === 'complete' ? { display: 'inline-block' } : HIDDEN }, t('Processing...')),
                    ]),
                    props.showCompleteButton && props.completeUrl ? h(Button, { variant: completeVariant, as: 'a', href: props.completeUrl, style: when(complete) }, () => props.completeLabel ?? t('Done')) : null,
                    props.showCompleteButton && !props.completeUrl
                        ? h(Button, { variant: completeVariant, loading: busy === 'restart', onClick: act('restart'), style: when(complete) }, () => props.completeLabel ?? t('Start Over'))
                        : null,
                ]),
                // Tells the step to a screen reader without moving the focus.
                h('span', { class: 'sr-only', 'aria-live': 'polite', 'aria-atomic': 'true' }, [complete ? null : h('span', position())]),
            ]);
        };
    },
});
