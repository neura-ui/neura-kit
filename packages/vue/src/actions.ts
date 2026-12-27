import { Teleport, defineComponent, h, inject, mergeProps, nextTick, normalizeClass, onBeforeUnmount, onMounted, provide, ref, shallowRef, useId, watch, type InjectionKey, type PropType, type VNode, type VNodeChild } from 'vue';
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
    type ActionButtonOptions,
    type ActionView,
    type SplitAction,
    type SplitButtonOptions,
    type SplitChoice,
    type SplitView,
} from '../../shared/src/actions';
import { anchor } from '../../shared/src/anchor';
import { menuClass, xShow } from '../../shared/src/presence';
import { iconNode, slottedIcon, type Icon } from './icon';
import { OutlineIcon } from './icons';
import { useNeuraKit } from './provider';
import { transitionClasses, useMenuPresence, usePresence } from './presence';
import { Spinner } from './spinner';
import { cx, isBlank } from './utils';

/** An x-show with an x-transition: shown, hidden (display: none), and each stage in between, as Alpine steps them. */
const Phase = defineComponent({
    name: 'NeuraActionPhase',
    props: {
        shown: { type: Boolean, required: true },
        motion: { type: Object as PropType<typeof ACTION_ICON_MOTION>, required: true },
        base: { type: String, default: 'nk-action-phase' },
    },
    setup(props, { slots }) {
        const el = ref<HTMLElement | null>(null);
        const { mounted, stage } = usePresence(() => props.shown, el);

        return () => h('span', { ref: el, class: cx(props.base, transitionClasses(stage.value, props.motion)), style: mounted.value ? undefined : { display: 'none' } }, slots.default?.());
    },
});

type Listener = (event: MouseEvent) => void;

/** The app's own click listeners on the root, one or several. */
function listeners(value: unknown): Listener[] {
    if (typeof value === 'function') return [value as Listener];
    return Array.isArray(value) ? (value.filter((fn) => typeof fn === 'function') as Listener[]) : [];
}

/**
 * <neura::action-button> in Vue: one press runs one action, the label morphing letter by
 * letter through pending and success and back, its width springing; a trailing arrow at
 * rest, a spinner, then a check. Pending, it stays focusable (aria-disabled, not disabled).
 * `@action` (the `onAction` prop) is what a press runs: a promise holds the button pending.
 * With none, the press waits `delay` ms. `@action-error`: the action failed; the button also
 * sends an `action-error` event, as the Blade view does.
 */
export const ActionButton = defineComponent({
    name: 'NeuraActionButton',
    inheritAttrs: false,
    props: {
        label: { type: String, default: ACTION_BUTTON_DEFAULTS.label },
        pendingLabel: { type: String, default: ACTION_BUTTON_DEFAULTS.pendingLabel },
        successLabel: { type: String, default: ACTION_BUTTON_DEFAULTS.successLabel },
        resetAfter: { type: Number, default: ACTION_BUTTON_DEFAULTS.resetAfter },
        delay: { type: Number, default: ACTION_BUTTON_DEFAULTS.delay },
        onAction: { type: Function as PropType<() => unknown>, default: undefined },
        onActionError: { type: Function as PropType<(error: unknown) => void>, default: undefined },
        /** "danger-outline", a colour ("red"), a style ("ghost") or nothing for the default. */
        variant: { type: String, default: undefined },
        color: { type: String, default: undefined },
        size: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        shadow: { type: String, default: undefined },
        type: { type: String as PropType<'button' | 'submit' | 'reset'>, default: 'button' },
    },
    setup(props, { attrs }) {
        const kit = useNeuraKit();
        const view = shallowRef<ActionView>(null as never);
        const options = (): ActionButtonOptions => ({
            label: props.label,
            pendingLabel: props.pendingLabel,
            successLabel: props.successLabel,
            resetAfter: props.resetAfter,
            delay: props.delay,
            onAction: props.onAction,
            onActionError: props.onActionError,
        });
        const machine = actionButtonMachine(options, { draw: (next) => (view.value = next), drawn: (fn) => void nextTick(fn) });
        view.value = machine.view();
        const button = ref<HTMLButtonElement | null>(null);
        const morph = ref<HTMLElement | null>(null);
        const row = ref<HTMLElement | null>(null);

        onMounted(() => machine.attach(button.value!, morph.value!, row.value!));
        onBeforeUnmount(() => machine.detach());
        watch(() => props.label, () => machine.refresh());

        return () => {
            const { class: given, onClick, ...rest } = attrs as Record<string, unknown>;
            const now = view.value;
            const pending = now.state === 'pending';
            const styles = buttonClasses(
                { variant: props.variant ?? null, color: props.color ?? null, size: props.size ?? null, rounded: props.rounded ?? null, shadow: props.shadow ?? null },
                kit.value.button,
            );
            const svg = (attributes: Record<string, unknown>, paths: readonly string[]): VNodeChild =>
                h('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', ...attributes }, paths.map((d) => h('path', { d })));

            return h(
                'button',
                {
                    ...rest,
                    ref: button,
                    type: props.type,
                    class: cx(styles.class, ACTION_BUTTON_CLASS, normalizeClass(given)),
                    'data-slot': 'button',
                    'data-state': now.state,
                    'aria-busy': pending ? 'true' : 'false',
                    'aria-disabled': pending ? 'true' : undefined,
                    onClick: (event: MouseEvent) => {
                        for (const fn of listeners(onClick)) fn(event);
                        if (!event.defaultPrevented) void machine.run();
                    },
                },
                [
                    h('div', { class: 'absolute inset-0 hidden items-center justify-center' }, [h(Spinner, { variant: 'ring', size: 'sm', color: 'current', 'data-slot': 'loading-indicator' })]),
                    h('span', { class: 'inline-flex items-center' }, [
                        h('span', { class: 'nk-action-content' }, [
                            h('span', { ref: morph, class: 'nk-action-morph', 'aria-hidden': 'true' }, [
                                h(
                                    'span',
                                    { ref: row, class: 'nk-action-glyphs' },
                                    now.glyphs.map((glyph) =>
                                        h('span', { key: glyph.id, class: 'nk-action-glyph', 'data-glyph': glyph.id, 'data-fresh': glyph.fresh ? '' : undefined, style: { '--glyph-i': glyph.order } }, glyph.char),
                                    ),
                                ),
                            ]),
                            h('span', { class: 'nk-action-icon', 'aria-hidden': 'true' }, [
                                h(Phase, { shown: now.state === 'idle', motion: ACTION_ARROW_MOTION }, () => svg({ class: 'size-4' }, ACTION_ARROW_PATHS)),
                                h(Phase, { shown: pending, motion: ACTION_ICON_MOTION }, () => h(Spinner, { variant: 'ring', size: 'sm', color: 'current' })),
                                h(Phase, { shown: now.state === 'success', motion: ACTION_ICON_MOTION }, () => svg({ class: 'nk-action-check' }, [ACTION_CHECK_PATH])),
                            ]),
                        ]),
                        h('span', { class: 'sr-only' }, props.label),
                        h('span', { class: 'sr-only', role: 'status' }, now.announcement),
                    ]),
                ],
            );
        };
    },
});

/** What a <SplitButtonItem> calls on its split button. */
const SPLIT_CHOOSE: InjectionKey<(choice: SplitChoice<Icon>, key: string | null) => void> = Symbol('NeuraSplitButton');
const HIDDEN = { display: 'none' };
const SHOWN = { display: '' };

export type SplitButtonAction = SplitAction<Icon>;

/**
 * <neura::split-button> in Vue: the main half runs its action, its label (and icon) morphing
 * in place while its width springs; the chevron opens a menu in the body, from the keyboard
 * too; a choice swaps its label in and runs its own action. `@action` (the `onAction` prop) is
 * what the main half runs, given the action shown after a swap; with none, it waits `delay`
 * ms. Slots: `menu` and the default one (items) after the actions, `leading` in place of the
 * icons.
 */
export const SplitButton = defineComponent({
    name: 'NeuraSplitButton',
    inheritAttrs: false,
    props: {
        label: { type: String, default: SPLIT_BUTTON_DEFAULTS.label },
        actions: { type: Array as PropType<Array<SplitButtonAction | string>>, default: () => [] },
        onAction: { type: Function as PropType<(action?: SplitChoice<Icon>) => unknown>, default: undefined },
        onActionError: { type: Function as PropType<(error: unknown) => void>, default: undefined },
        icon: { type: [Object, String, Function] as PropType<Icon>, default: undefined },
        variant: { type: String, default: undefined },
        color: { type: String, default: undefined },
        size: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        shadow: { type: String, default: undefined },
        pendingLabel: { type: String, default: undefined },
        successLabel: { type: String, default: undefined },
        doneLabel: { type: String, default: undefined },
        resetAfter: { type: Number, default: SPLIT_BUTTON_DEFAULTS.resetAfter },
        delay: { type: Number, default: SPLIT_BUTTON_DEFAULTS.delay },
        disabled: { type: Boolean, default: false },
    },
    setup(props, { attrs, slots }) {
        const kit = useNeuraKit();
        const view = shallowRef<SplitView>(null as never);
        const panel = ref<HTMLElement | null>(null);
        const options = (): SplitButtonOptions => ({
            label: props.label,
            onAction: props.onAction as SplitButtonOptions['onAction'],
            onActionError: props.onActionError,
            pendingLabel: props.pendingLabel,
            successLabel: props.successLabel,
            doneLabel: props.doneLabel,
            resetAfter: props.resetAfter,
            delay: props.delay,
            disabled: props.disabled,
        });
        // Alpine's $nextTick, held while the menu's transition starts (see useMenuPresence).
        let held: (fn: () => void) => boolean = () => false;
        const machine = splitButtonMachine(options, { draw: (next) => (view.value = next), drawn: (fn) => void nextTick(() => held(fn) || fn()), menu: () => panel.value }, props.icon ? 'main' : null);
        view.value = machine.view();
        const root = ref<HTMLElement | null>(null);
        const morph = ref<HTMLElement | null>(null);
        const content = ref<HTMLElement | null>(null);
        const row = ref<HTMLElement | null>(null);
        const trigger = ref<HTMLButtonElement | null>(null);
        const ready = ref(false);
        const open = () => view.value.open;
        const menuPresence = useMenuPresence(open, panel);
        const { stage, mounted } = menuPresence;
        held = menuPresence.held;
        const choose = (choice: SplitChoice<Icon>, key: string | null) => machine.choose(choice, key);
        provide(SPLIT_CHOOSE, choose);
        const away = (event: MouseEvent) => machine.clickAway(event);
        let release: (() => void) | null = null;
        // x-anchor.bottom-end.offset.4, from the start, open or not.
        const place = () => {
            release?.();
            release = trigger.value && panel.value ? anchor(trigger.value, panel.value, { placement: 'bottom-end', offset: 4 }) : null;
        };

        onMounted(() => {
            machine.attach({ root: root.value!, morph: morph.value!, content: content.value!, glyphs: row.value!, trigger: () => trigger.value });
            document.addEventListener('click', away);
            ready.value = true;
        });
        watch(panel, place, { flush: 'post' });
        onBeforeUnmount(() => {
            machine.detach();
            document.removeEventListener('click', away);
            release?.();
        });
        watch(() => props.label, () => machine.refresh());
        // The spinner and the check: x-show with no transition, drawn hidden once, then Alpine's way.
        const phaseIcon = ref<HTMLElement | null>(null);
        const phaseSpinner = ref<HTMLElement | null>(null);
        const phaseCheck = ref<HTMLElement | null>(null);
        watch(
            () => view.value.state,
            (state, was) => {
                const shown = (phase: string) => ({ icon: phase !== 'idle', spinner: phase === 'pending', check: phase === 'success' });
                const want = shown(state);
                const had = shown(was);
                if (want.icon !== had.icon) xShow(phaseIcon.value, want.icon);
                if (want.spinner !== had.spinner) xShow(phaseSpinner.value, want.spinner);
                if (want.check !== had.check) xShow(phaseCheck.value, want.check);
            },
            { flush: 'post' },
        );

        return () => {
            const now = view.value;
            const pending = now.state === 'pending';
            const busy = pending || props.disabled ? 'true' : undefined;
            const looks = splitButtonClasses({ variant: props.variant, color: props.color, size: props.size, rounded: props.rounded, shadow: props.shadow }, kit.value.config);
            const choices = props.actions.map((action) => splitChoice<Icon>(action));
            const icons = [...(props.icon ? [{ key: 'main', icon: props.icon }] : []), ...choices.flatMap((choice, i) => (choice.icon ? [{ key: `a${i}`, icon: choice.icon }] : []))];
            const leading = slots.leading?.();
            const extra = slots.menu?.();
            const items = slots.default?.();
            const hasMenu = choices.length > 0 || !isBlank(extra) || !isBlank(items);
            const chevron = h('svg', { viewBox: '0 0 24 24', class: cx('nk-split-chevron', looks.icon), fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, [h('path', { d: SPLIT_CHEVRON_PATH })]);
            const check = h('svg', { class: 'nk-action-check', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '2', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, [h('path', { d: ACTION_CHECK_PATH })]);

            return h(
                'div',
                mergeProps({ class: looks.root }, attrs, {
                    ref: root,
                    'data-state': now.state,
                    onKeydown: (event: KeyboardEvent) => machine.rootKey(event),
                }),
                [
                    h(
                        'button',
                        { type: 'button', class: looks.main, disabled: props.disabled, 'data-state': now.state, 'aria-busy': pending ? 'true' : 'false', 'aria-disabled': busy, onClick: () => void machine.press() },
                        [
                            h('span', { ref: morph, class: 'nk-split-slot', 'aria-hidden': 'true' }, [
                                h('span', { ref: content, class: 'nk-split-content' }, [
                                    !isBlank(leading)
                                        ? h('span', { class: 'nk-split-icon' }, leading)
                                        : icons.length
                                          ? h(
                                                'span',
                                                { class: 'nk-split-icon' },
                                                icons.map(({ key, icon }) => h(Phase, { key, base: 'nk-split-icon-phase', shown: now.icon === key, motion: SPLIT_ICON_MOTION }, () => iconNode(icon, undefined, looks.icon, 'icon'))),
                                            )
                                          : null,
                                    h(
                                        'span',
                                        { ref: row, class: 'nk-action-glyphs' },
                                        now.glyphs.map((glyph) => h('span', { key: glyph.id, class: 'nk-action-glyph', 'data-glyph': glyph.id, 'data-fresh': glyph.fresh ? '' : undefined, style: { '--glyph-i': glyph.order } }, glyph.char)),
                                    ),
                                    h('span', { ref: phaseIcon, class: 'nk-action-icon', style: HIDDEN, 'aria-hidden': 'true' }, [
                                        h('span', { ref: phaseSpinner, class: 'nk-action-phase', style: HIDDEN }, [h(Spinner, { variant: 'ring', size: looks.spinner, color: 'current' })]),
                                        h('span', { ref: phaseCheck, class: 'nk-action-phase', style: HIDDEN }, [check]),
                                    ]),
                                ]),
                            ]),
                            h('span', { class: 'sr-only' }, now.label),
                            h('span', { class: 'sr-only', role: 'status' }, now.announcement),
                        ],
                    ),
                    hasMenu
                        ? h(
                              'button',
                              {
                                  ref: trigger,
                                  type: 'button',
                                  class: looks.trigger,
                                  disabled: props.disabled,
                                  'aria-expanded': now.open ? 'true' : 'false',
                                  'aria-disabled': busy,
                                  'aria-label': splitTriggerLabel(now.label),
                                  'aria-haspopup': 'menu',
                                  onClick: (event: MouseEvent) => {
                                      event.stopPropagation();
                                      machine.toggle();
                                  },
                                  onKeydown: (event: KeyboardEvent) => machine.triggerKey(event),
                              },
                              [chevron],
                          )
                        : null,
                    hasMenu && ready.value
                        ? h(Teleport, { to: 'body' }, [
                              h(
                                  'div',
                                  {
                                      ref: panel,
                                      'data-side': 'bottom',
                                      'data-align': 'end',
                                      role: 'menu',
                                      class: menuClass(looks.menu, stage.value),
                                      // x-show: only its display, not what the anchor wrote (left, top).
                                      style: mounted.value ? SHOWN : HIDDEN,
                                      onKeydown: (event: KeyboardEvent) => machine.menuKey(event),
                                  },
                                  [
                                      ...choices.map((choice, i) =>
                                          h(
                                              'button',
                                              {
                                                  key: i,
                                                  type: 'button',
                                                  role: 'menuitem',
                                                  class: cx('nk-menu-item', splitTone(choice.color) !== '' && 'has-tone'),
                                                  style: splitItemStyle(i, choice.color),
                                                  disabled: choice.disabled || undefined,
                                                  onClick: () => choose(choice, `a${i}`),
                                              },
                                              [choice.icon ? iconNode(choice.icon, undefined, 'size-4 shrink-0', 'icon') : null, h('span', choice.label)],
                                          ),
                                      ),
                                      extra,
                                      items,
                                  ],
                              ),
                          ])
                        : null,
                ],
            );
        };
    },
});

/** <neura::split-button.item>: a choice of a split button's menu; the default slot in place of the label, the `icon` slot in place of the prop. */
export const SplitButtonItem = defineComponent({
    name: 'NeuraSplitButtonItem',
    inheritAttrs: false,
    props: {
        label: { type: String, default: '' },
        onSelect: { type: Function as PropType<() => unknown>, default: undefined },
        icon: { type: [Object, String, Function] as PropType<Icon>, default: undefined },
        color: { type: String, default: undefined },
        disabled: { type: Boolean, default: false },
        swap: { type: Boolean, default: true },
        pendingLabel: { type: String, default: undefined },
        successLabel: { type: String, default: undefined },
        doneLabel: { type: String, default: undefined },
        resetAfter: { type: [Number, String], default: undefined },
    },
    setup(props, { attrs, slots }) {
        const choose = inject(SPLIT_CHOOSE, null);
        // A key no icon of the main half has: chosen, its icon shows none of them, as in Blade.
        const key = useId() ?? 'item';

        return () => {
            const tone = splitTone(props.color);
            const icon = slots.icon?.();
            const label = slots.default?.();
            const drawn: VNode | null = iconNode(props.icon, icon, 'size-4 shrink-0', 'icon');

            return h(
                'button',
                mergeProps({ class: cx('nk-menu-item', tone !== '' && 'has-tone') }, attrs, {
                    type: 'button',
                    role: 'menuitem',
                    disabled: props.disabled || undefined,
                    style: splitItemStyle(null, props.color),
                    onClick: (event: MouseEvent) => {
                        if (event.defaultPrevented) return;
                        choose?.(
                            splitChoice<Icon>({
                                label: props.label,
                                onSelect: props.onSelect,
                                icon: props.icon ?? (isBlank(icon) ? null : 'slot'),
                                color: props.color,
                                disabled: props.disabled,
                                swap: props.swap,
                                pendingLabel: props.pendingLabel,
                                successLabel: props.successLabel,
                                doneLabel: props.doneLabel,
                                resetAfter: props.resetAfter,
                            }),
                            key,
                        );
                    },
                }),
                [drawn, h('span', isBlank(label) ? props.label : label)],
            );
        };
    },
});

/**
 * <neura::confirm-morph> in Vue: one pill asks in place, waits, then shows the result with
 * undo. Its faces are drawn once; which shows, the surface's width springing between them,
 * the slides and the drain are the view's script's (shared/src/actions.ts), on the DOM.
 * `onConfirm` (the view's `method`) and `onUndo` (`undo-method`) are what it runs; a promise
 * holds it pending, a rejection shows the error. The `icon` slot stands in for the prop.
 */
export const ConfirmMorph = defineComponent({
    name: 'NeuraConfirmMorph',
    inheritAttrs: false,
    props: {
        label: { type: String, default: CONFIRM_MORPH_DEFAULTS.label },
        icon: { type: [Object, String, Function] as PropType<Icon>, default: undefined },
        prompt: { type: String, default: undefined },
        confirmLabel: { type: String, default: CONFIRM_MORPH_DEFAULTS.confirmLabel },
        cancelLabel: { type: String, default: CONFIRM_MORPH_DEFAULTS.cancelLabel },
        pendingLabel: { type: String, default: CONFIRM_MORPH_DEFAULTS.pendingLabel },
        doneLabel: { type: String, default: CONFIRM_MORPH_DEFAULTS.doneLabel },
        errorLabel: { type: String, default: CONFIRM_MORPH_DEFAULTS.errorLabel },
        retryLabel: { type: String, default: CONFIRM_MORPH_DEFAULTS.retryLabel },
        undoLabel: { type: String, default: CONFIRM_MORPH_DEFAULTS.undoLabel },
        undoingLabel: { type: String, default: CONFIRM_MORPH_DEFAULTS.undoingLabel },
        onConfirm: { type: Function as PropType<() => unknown>, default: undefined },
        onUndo: { type: Function as PropType<() => unknown>, default: undefined },
        color: { type: String, default: undefined },
        size: { type: String, default: undefined },
        variant: { type: String, default: undefined },
        confirmTimeout: { type: Number, default: CONFIRM_MORPH_DEFAULTS.confirmTimeout },
        resultTimeout: { type: Number, default: CONFIRM_MORPH_DEFAULTS.resultTimeout },
        rounded: { type: String, default: undefined },
        shadow: { type: String, default: undefined },
        disabled: { type: Boolean, default: false },
    },
    setup(props, { attrs, slots }) {
        const kit = useNeuraKit();
        const view = shallowRef<ConfirmView>(null as never);
        const options = (): ConfirmMorphOptions => ({
            onConfirm: props.onConfirm,
            onUndo: props.onUndo,
            pendingLabel: props.pendingLabel,
            undoingLabel: props.undoingLabel,
            doneLabel: props.doneLabel,
            errorLabel: props.errorLabel,
            undoLabel: props.undoLabel,
            confirmTimeout: props.confirmTimeout,
            resultTimeout: props.resultTimeout,
            prompt: confirmPrompt(props.label, props.prompt),
        });
        const machine = confirmMorphMachine(options, { draw: (next) => (view.value = next) });
        view.value = machine.view();
        const root = ref<HTMLElement | null>(null);
        const surface = ref<HTMLElement | null>(null);
        const drain = ref<HTMLElement | null>(null);
        const confirming = ref<HTMLElement | null>(null);
        const undoing = ref<HTMLElement | null>(null);

        onMounted(() => machine.attach({ root: root.value!, surface: surface.value!, drain: drain.value!, confirming: confirming.value, undoing: undoing.value }));
        onBeforeUnmount(() => machine.detach());

        return () => {
            const now = view.value;
            const look = confirmMorphLook({ size: props.size, variant: props.variant, color: props.color, rounded: props.rounded, shadow: props.shadow }, kit.value.config);
            const asked = confirmPrompt(props.label, props.prompt);
            const secondary = cx('nk-confirm-secondary', look.rounded);
            const icon = slottedIcon(props.icon, slots.icon?.());

            return h(
                'div',
                mergeProps({ class: look.root, style: look.tone || undefined }, attrs, {
                    ref: root,
                    'data-state': now.state,
                    'data-size': look.size,
                    'data-variant': look.variant,
                    'data-color': look.color,
                    'data-prompt': asked,
                    tabindex: '-1',
                    'aria-busy': now.state === 'pending' ? 'true' : undefined,
                    // After the app's own handlers; one that prevents the default keeps Escape for the app.
                    onKeydown: (event: KeyboardEvent) => {
                        if (!event.defaultPrevented) machine.key(event);
                    },
                    onPointerenter: () => machine.hold(true),
                    onPointerleave: () => machine.hold(false),
                }),
                [
                    h('div', { ref: surface, class: look.surface }, [
                        h('div', { class: 'nk-confirm-face', 'data-face': 'idle' }, [
                            h('button', { type: 'button', class: 'nk-confirm-trigger', 'data-autofocus': '', disabled: props.disabled, onClick: () => machine.ask() }, [
                                icon ? h('span', { class: 'nk-confirm-icon', 'aria-hidden': 'true' }, [icon]) : null,
                                h('span', props.label),
                            ]),
                        ]),
                        h('div', { class: 'nk-confirm-face', 'data-face': 'confirming', hidden: true, role: 'group', 'aria-label': asked }, [
                            h('span', { class: 'nk-confirm-prompt' }, asked),
                            h('button', { type: 'button', class: secondary, 'data-autofocus': '', onClick: () => machine.cancel() }, props.cancelLabel),
                            h('button', { type: 'button', class: cx('nk-confirm-primary', look.rounded), onClick: () => machine.confirm() }, props.confirmLabel),
                        ]),
                        h('div', { class: 'nk-confirm-face', 'data-face': 'pending', hidden: true }, [
                            h('span', { class: 'nk-confirm-status' }, [
                                h(Spinner, { variant: 'ring', size: 'xs', color: 'current' }),
                                h('span', { ref: confirming }, props.pendingLabel),
                                h('span', { ref: undoing, style: HIDDEN }, props.undoingLabel),
                            ]),
                        ]),
                        h('div', { class: 'nk-confirm-face', 'data-face': 'done', hidden: true }, [
                            h('span', { class: 'nk-confirm-status', 'data-tone': 'success' }, [
                                h('svg', { class: 'nk-confirm-check', viewBox: '0 0 18 18', fill: 'none', 'aria-hidden': 'true' }, [
                                    h('circle', { cx: '9', cy: '9', r: '8' }),
                                    h('path', { d: CONFIRM_CHECK_PATH, 'stroke-width': '1.9', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
                                ]),
                                h('span', props.doneLabel),
                            ]),
                            props.onUndo ? h('button', { type: 'button', class: secondary, 'data-autofocus': '', onClick: () => machine.undo() }, props.undoLabel) : null,
                        ]),
                        h('div', { class: 'nk-confirm-face', 'data-face': 'error', hidden: true }, [
                            h('span', { class: 'nk-confirm-status' }, [h(OutlineIcon, { name: 'exclamation-circle', class: 'size-4 text-danger-600', 'data-slot': 'icon' }), h('span', props.errorLabel)]),
                            h('button', { type: 'button', class: secondary, 'data-autofocus': '', onClick: () => machine.retry() }, props.retryLabel),
                        ]),
                        h('span', { class: 'nk-confirm-drain', 'aria-hidden': 'true' }, [h('span', { ref: drain, class: 'nk-confirm-drain-fill' })]),
                    ]),
                    h('span', { class: 'sr-only', role: 'status', 'aria-live': 'polite' }, now.announcement),
                ],
            );
        };
    },
});
