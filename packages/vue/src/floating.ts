import { Teleport, computed, defineComponent, h, inject, onBeforeUnmount, onMounted, provide, ref, useId, watch, type ComponentPublicInstance, type InjectionKey, type PropType } from 'vue';
import { anchor, anchorPlacement, type Placement } from '../../shared/src/anchor';
import { clickAway, hoverCardController, hoverCardListeners, hoverCardModel, overlayModel, popoverController, popupModel, trapFocus } from '../../shared/src/floating';
import { POPOVER_TRIGGERS } from '../../shared/src/layout';
import { menuClass } from '../../shared/src/presence';
import { followSide, tooltipWarmth } from '../../shared/src/tooltip';
import { phpInt, phpTruthy } from '../../shared/src/utils';
import { Avatar } from './avatar';
import { useMenuPresence } from './presence';
import { useNeuraKit } from './provider';
import { isBlank } from './utils';

/**
 * The floating panels in Vue: <neura::hover-card> (with its header, stats and footer),
 * <neura::popup> and <neura::popover> (with its trigger and overlay). Each is placed as
 * x-anchor places it (shared/src/anchor.ts) and moves as x-transition moves it.
 */

/* ------------------------------------------------------------------ hover card */

/**
 * A card that opens over its trigger (the `trigger` slot, or prop) on hover, and on keyboard
 * focus, after `delay`; it stays open while the pointer is on the trigger or the card. The
 * card goes to the body, as Blade teleports it, so it can sit inside a paragraph or a cell.
 */
export const HoverCard = defineComponent({
    name: 'NeuraHoverCard',
    props: {
        trigger: { type: String, default: undefined },
        /** top, bottom, left or right, with -start or -end (bottom-start). */
        position: { type: String, default: undefined },
        offset: { type: [Number, String], default: undefined },
        delay: { type: [Number, String], default: undefined },
        closeDelay: { type: [Number, String], default: undefined },
        size: { type: String, default: undefined },
        rounded: { type: String, default: undefined },
        shadow: { type: String, default: undefined },
        disabled: { type: Boolean, default: false },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();
        const model = computed(() => hoverCardModel(props, kit.value.config));
        const root = ref<HTMLElement | null>(null);
        const anchorEl = ref<HTMLElement | null>(null);
        const card = ref<HTMLElement | null>(null);
        const open = ref(false);
        const side = ref(model.value.side);
        const body = ref(false);
        const { stage, mounted } = useMenuPresence(() => open.value, card);

        const control = computed(() =>
            hoverCardController(model.value, {
                isOpen: () => open.value,
                set: (now) => (open.value = now),
                root: () => root.value,
                card: () => card.value,
                trigger: () => anchorEl.value,
            }),
        );
        watch(control, (_, before) => before.destroy());
        watch(() => model.value.side, (now) => (side.value = now));

        let release: (() => void) | null = null;
        let observer: MutationObserver | null = null;
        let off: (() => void) | null = null;
        const place = () => {
            release?.();
            observer?.disconnect();
            release = observer = null;
            if (!anchorEl.value || !card.value) return;
            release = anchor(anchorEl.value, card.value, { placement: model.value.position as Placement, offset: model.value.offset });
            observer = followSide(card.value, () => anchorEl.value, (now) => (side.value = now), model.value.side);
        };
        const listen = () => {
            off?.();
            off = root.value && card.value ? hoverCardListeners(root.value, card.value, control.value) : null;
        };
        onMounted(() => (body.value = true));
        watch(card, () => {
            place();
            listen();
        }, { flush: 'post' });
        watch(() => [model.value.position, model.value.offset], place, { flush: 'post' });
        watch(control, listen, { flush: 'post' });
        onBeforeUnmount(() => {
            control.value.destroy();
            release?.();
            observer?.disconnect();
            off?.();
        });

        return () =>
            h('span', { ref: root, class: 'nk-hover-card-trigger', 'data-slot': 'hover-card' }, [
                // The spaces the view leaves around its trigger: in a sentence, Blade's card reads "Ada ."
                ' ',
                h('span', { ref: anchorEl, class: 'nk-hover-card-anchor' }, slots.trigger?.() ?? props.trigger),
                ' ',
                body.value
                    ? h(Teleport, { to: 'body' }, [
                          h(
                              'div',
                              {
                                  ref: card,
                                  'data-side': side.value,
                                  'data-align': model.value.align,
                                  'data-slot': 'hover-card-content',
                                  class: menuClass(model.value.cardClass, stage.value),
                                  style: { display: mounted.value ? undefined : 'none' },
                              },
                              slots.default?.(),
                          ),
                      ])
                    : null,
            ]);
    },
});

/** An avatar, a title and a line under it, with an optional aside (prop or slot). */
export const HoverCardHeader = defineComponent({
    name: 'NeuraHoverCardHeader',
    props: {
        title: { type: String, default: undefined },
        subtitle: { type: String, default: undefined },
        initials: { type: String, default: undefined },
        src: { type: String, default: undefined },
        color: { type: String, default: undefined },
        circle: { type: Boolean, default: undefined },
        aside: { type: String, default: undefined },
    },
    setup(props, { slots }) {
        return () => {
            const avatar = phpTruthy(props.initials) || phpTruthy(props.src) || phpTruthy(props.title);
            const inner = slots.default?.();
            const more = inner && !isBlank(inner) ? inner : null;
            const aside = slots.aside?.() ?? (phpTruthy(props.aside) ? props.aside : null);

            return h('div', { class: 'nk-hover-card-header' }, [
                avatar
                    ? h(Avatar, {
                          initials: props.initials,
                          src: props.src,
                          name: phpTruthy(props.initials) || phpTruthy(props.src) ? undefined : props.title,
                          color: props.color,
                          circle: props.circle,
                          size: 'md',
                      })
                    : null,
                h('div', { class: 'nk-hover-card-titles' }, [
                    phpTruthy(props.title) ? h('span', { class: 'nk-hover-card-title' }, props.title) : null,
                    phpTruthy(props.title) && (phpTruthy(props.subtitle) || more) ? ' ' : null,
                    phpTruthy(props.subtitle) ? h('span', { class: 'nk-hover-card-subtitle' }, props.subtitle) : null,
                    phpTruthy(props.subtitle) && more ? ' ' : null,
                    more,
                ]),
                aside !== null ? h('div', { class: 'nk-hover-card-aside' }, aside) : null,
            ]);
        };
    },
});

/** A row of figures, `columns` across. */
export const HoverCardStats = defineComponent({
    name: 'NeuraHoverCardStats',
    props: { columns: { type: [Number, String], default: 3 } },
    setup(props, { slots }) {
        return () => h('div', { class: 'nk-hover-card-stats', style: { '--nk-hover-card-columns': String(Math.max(1, phpInt(props.columns))) } }, slots.default?.());
    },
});

/** One figure: a label and its value (the prop, or the slot). */
export const HoverCardStat = defineComponent({
    name: 'NeuraHoverCardStat',
    props: {
        label: { type: [String, Number], default: undefined },
        value: { type: [String, Number], default: undefined },
    },
    setup(props, { slots }) {
        return () =>
            h('div', { class: 'nk-hover-card-stat' }, [
                h('span', { class: 'nk-hover-card-stat-label' }, props.label === undefined ? undefined : String(props.label)),
                h('span', { class: 'nk-hover-card-stat-value' }, props.value !== undefined && props.value !== null ? String(props.value) : slots.default?.()),
            ]);
    },
});

/** Actions at the foot of the card, sharing its width. */
export const HoverCardFooter = defineComponent({
    name: 'NeuraHoverCardFooter',
    setup(_, { slots }) {
        return () => h('div', { class: 'nk-hover-card-footer' }, slots.default?.());
    },
});

/* ------------------------------------------------------------------ popup */

/** The kit's floating panel: a surface that fades and rises in, as the menus do. */
export const Popup = defineComponent({
    name: 'NeuraPopup',
    props: {
        /** Shown (Blade's popup waits for the x-show of what holds it). */
        open: { type: Boolean, default: false },
        /** Takes the focus while shown, and keeps it inside (x-trap). */
        autofocus: { type: Boolean, default: false },
        variant: { type: String, default: undefined },
        size: { type: String, default: undefined },
        align: { type: String, default: undefined },
        side: { type: String, default: undefined },
        /** A tooltip opened within the skip window: it only fades. */
        instant: { type: Boolean, default: false },
    },
    setup(props, { slots, attrs }) {
        const kit = useNeuraKit();
        const model = computed(() => popupModel(props, kit.value.config));
        const panel = ref<HTMLElement | null>(null);
        const { stage, mounted } = useMenuPresence(() => props.open, panel);
        let release: (() => void) | null = null;
        watch(
            () => props.autofocus && props.open && mounted.value,
            (trap) => {
                release?.();
                release = trap && panel.value ? trapFocus(panel.value) : null;
            },
            { flush: 'post', immediate: true },
        );
        onBeforeUnmount(() => release?.());

        return () =>
            h(
                'div',
                {
                    ref: panel,
                    class: menuClass(model.value.className, stage.value),
                    'data-side': model.value.side,
                    'data-align': model.value.align,
                    role: model.value.tooltip ? 'tooltip' : (attrs.role as string | undefined),
                    'data-instant': model.value.tooltip && props.instant ? '' : undefined,
                    style: { display: mounted.value ? undefined : 'none' },
                },
                slots.default?.(),
            );
    },
});

/* ------------------------------------------------------------------ popover */

interface PopoverState {
    open: () => boolean;
    instant: () => boolean;
    id: string;
    onHover: () => boolean;
    variant: () => string;
    position: () => string | undefined;
    offset: () => number | string | undefined;
    size: () => string;
    trigger: { value: HTMLElement | null };
    popup: { value: HTMLElement | null };
    control: () => ReturnType<typeof popoverController>;
}

const POPOVER: InjectionKey<PopoverState> = Symbol('NeuraPopover');

function usePopover(name: string): PopoverState {
    const state = inject(POPOVER, null);
    if (!state) throw new Error(`<${name}> goes inside a <Popover>.`);
    return state;
}

/** A trigger and the panel it opens. A click outside or Escape closes it. */
export const Popover = defineComponent({
    name: 'NeuraPopover',
    props: {
        /** Opens on hover too, not only on a click. */
        onHover: { type: Boolean, default: false },
        /** Where the overlay goes (bottom; top for a tooltip). */
        position: { type: String, default: undefined },
        offset: { type: [Number, String], default: undefined },
        /** default, menu, compact, or tooltip: a tooltip's timing, focus and role. */
        variant: { type: String, default: 'default' },
        size: { type: String, default: 'md' },
    },
    setup(props, { slots }) {
        const root = ref<HTMLElement | null>(null);
        const trigger = ref<HTMLElement | null>(null);
        const popup = ref<HTMLElement | null>(null);
        const open = ref(false);
        const instant = ref(false);
        const id = 'nk-tooltip-' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
        const control = computed(() =>
            popoverController(props.variant === 'tooltip', {
                isOpen: () => open.value,
                set: (now, quick) => {
                    if (quick !== undefined) instant.value = quick;
                    open.value = now;
                },
            }),
        );
        watch(control, (_, before) => before.destroy());

        // A tooltip counts in the kit's skip window.
        watch(open, (now) => {
            if (props.variant !== 'tooltip') return;
            if (now) tooltipWarmth()?.opened();
            else tooltipWarmth()?.closed();
        });

        let away: (() => void) | null = null;
        onMounted(() => (away = clickAway(() => root.value, () => popup.value, () => control.value.hide())));
        onBeforeUnmount(() => {
            if (open.value && props.variant === 'tooltip') tooltipWarmth()?.closed();
            control.value.destroy();
            away?.();
        });

        provide(POPOVER, {
            open: () => open.value,
            instant: () => instant.value,
            id,
            onHover: () => props.onHover,
            variant: () => props.variant,
            position: () => props.position,
            offset: () => props.offset,
            size: () => props.size,
            trigger,
            popup,
            control: () => control.value,
        });

        return () =>
            h(
                'div',
                {
                    ref: root,
                    class: 'relative inline-flex',
                    onKeydown: (event: KeyboardEvent) => {
                        if (event.key === 'Escape') control.value.hide();
                    },
                },
                slots.default?.(),
            );
    },
});

/** What opens the popover: a click, and with `onHover` the pointer. */
export const PopoverTrigger = defineComponent({
    name: 'NeuraPopoverTrigger',
    props: {
        onHover: { type: Boolean, default: undefined },
        variant: { type: String, default: undefined },
    },
    setup(props, { slots }) {
        const state = usePopover('PopoverTrigger');

        return () => {
            const hover = props.onHover ?? state.onHover();
            const tooltip = (props.variant ?? state.variant()) === 'tooltip';
            const control = state.control();

            return h(
                'div',
                {
                    ref: (el: Element | ComponentPublicInstance | null) => {
                        state.trigger.value = el as HTMLElement | null;
                        // Its links leave a phone's drawer open (Blade's x-ref="popoverTrigger").
                        if (el instanceof Element) POPOVER_TRIGGERS.add(el);
                    },
                    class: 'inline-flex cursor-pointer',
                    'aria-describedby': tooltip && state.open() ? state.id : undefined,
                    onMouseenter: () => hover && control.hoverShow(),
                    onMouseleave: () => hover && control.hoverHide(),
                    onFocusin: () => tooltip && control.focusShow(),
                    onFocusout: () => tooltip && control.hide(),
                    onClick: () => control.toggle(),
                },
                slots.default?.(),
            );
        };
    },
});

/** The popover's panel, placed next to its trigger. */
export const PopoverOverlay = defineComponent({
    name: 'NeuraPopoverOverlay',
    props: {
        position: { type: String, default: undefined },
        offset: { type: [Number, String], default: undefined },
        variant: { type: String, default: undefined },
        size: { type: String, default: undefined },
        /** At least as wide as the trigger. */
        matchWidth: { type: Boolean, default: false },
        autofocus: { type: Boolean, default: false },
    },
    setup(props, { slots }) {
        const state = usePopover('PopoverOverlay');
        const chosen = computed(() => props.variant ?? state.variant());
        const model = computed(() => overlayModel({ position: props.position ?? state.position(), offset: props.offset ?? state.offset(), variant: chosen.value }));
        const width = ref<number | null>(null);
        let release: (() => void) | null = null;
        const place = () => {
            release?.();
            release = state.trigger.value && state.popup.value ? anchor(state.trigger.value, state.popup.value, { placement: anchorPlacement(model.value.position), offset: model.value.offset }) : null;
        };
        onMounted(place);
        watch(() => [model.value.position, model.value.offset], place, { flush: 'post' });
        watch(
            () => props.matchWidth && state.open(),
            (now) => {
                if (now) width.value = state.trigger.value?.offsetWidth ?? 0;
            },
        );
        onBeforeUnmount(() => release?.());

        return () => {
            const control = state.control();
            const tooltip = chosen.value === 'tooltip';

            return h(
                Popup,
                {
                    ref: (el: Element | ComponentPublicInstance | null) => (state.popup.value = ((el as ComponentPublicInstance | null)?.$el as HTMLElement | undefined) ?? null),
                    open: state.open(),
                    instant: state.instant(),
                    autofocus: props.autofocus,
                    variant: chosen.value,
                    size: props.size ?? state.size(),
                    side: model.value.side,
                    align: model.value.align,
                    id: tooltip ? state.id : undefined,
                    style: props.matchWidth && width.value !== null ? { minWidth: `${width.value}px` } : undefined,
                    onMouseenter: () => state.onHover() && control.hoverShow(),
                    onMouseleave: () => state.onHover() && control.hoverHide(),
                    onKeydown: (event: KeyboardEvent) => {
                        if (event.key === 'Escape') control.hide();
                    },
                },
                slots,
            );
        };
    },
});
