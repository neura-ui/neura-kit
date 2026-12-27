import {
    Comment,
    Fragment,
    Text,
    cloneVNode,
    computed,
    defineComponent,
    h,
    inject,
    isVNode,
    onBeforeUnmount,
    onMounted,
    onUpdated,
    provide,
    ref,
    watch,
    type InjectionKey,
    type PropType,
    type Ref,
    type VNode,
} from 'vue';
import { anchor } from '../../shared/src/anchor';
import { dotColor, hiddenIn, modes, optionAvatar, optionShown, settle, trailItemModel, trailModel, type Mode, type TrailItem, type TrailOption } from '../../shared/src/breadcrumbs';
import { menuClass } from '../../shared/src/presence';
import { cx, phpTruthy } from '../../shared/src/utils';
import { Badge } from './badge';
import { iconNode, type Icon } from './icon';
import { useMenuPresence } from './presence';
import { useNeuraKit } from './provider';
import { Tooltip } from './tooltip';
import { isBlank } from './utils';

/**
 * <neura::breadcrumbs> and <neura::breadcrumbs.item> in Vue. The trail reads its items as
 * Blade reads their tags: label (`label`, or the text of the default slot), link and
 * `current`. It folds the middle into "…" past `maxItems`, marks the last item as the page
 * you are on, and with `responsive` keeps the widest layout that fits (the full trail, the
 * folded one, then a link back to the parent), measured as the view's script measures it.
 *
 * Separators: chevron, slash, dot, arrow or pipe, or an icon (the prop or the `separator` slot).
 */

interface Trail {
    separator: () => unknown;
    separatorSlot: () => VNode[] | undefined;
    truncate: () => unknown;
}

const TRAIL: InjectionKey<Trail> = Symbol('neura-breadcrumbs');

/** A separator given as a slot: custom, drawn from the slot. */
const SLOTTED = Symbol('slotted');

/** Blade's strip_tags() on the rendered slot: the text of the nodes. */
function textOf(nodes: unknown): string {
    if (nodes === null || nodes === undefined || typeof nodes === 'boolean') return '';
    if (typeof nodes === 'string' || typeof nodes === 'number') return String(nodes);
    if (Array.isArray(nodes)) return nodes.map(textOf).join('');
    if (!isVNode(nodes)) return '';
    if (nodes.type === Comment) return '';
    if (nodes.type === Text) return String(nodes.children ?? '');
    const children = nodes.children as unknown;
    if (children && typeof children === 'object' && !Array.isArray(children) && typeof (children as { default?: unknown }).default === 'function') {
        return textOf((children as { default: () => VNode[] }).default());
    }
    return textOf(children);
}

const itemText = (label: unknown, nodes: unknown) => (label !== undefined && label !== null ? String(label) : textOf(nodes).replace(/\s+/g, ' ')).trim();

function flatten(nodes: VNode[] | undefined): VNode[] {
    return (nodes ?? []).flatMap((node) => (node.type === Fragment ? flatten(node.children as VNode[]) : [node]));
}

/** A prop as written on a vnode: camelCase from a render function, kebab-case from a template. */
const raw = (node: VNode, name: string) => {
    const props = (node.props ?? {}) as Record<string, unknown>;
    return name in props ? props[name] : props[name.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase())];
};

/** Closes a menu on a click outside it (its own button toggles it), as x-on:click.outside does. */
function useOutside(open: Ref<boolean>, menu: Ref<HTMLElement | null>, toggle: Ref<HTMLElement | null>) {
    const outside = (event: MouseEvent) => {
        const el = menu.value;
        const target = event.target as Node | null;
        if (!el || !target || el.contains(target) || toggle.value?.contains(target)) return;
        if (el.offsetWidth < 1 && el.offsetHeight < 1) return;
        open.value = false;
    };
    watch(open, (now) => {
        if (now) document.addEventListener('click', outside);
        else document.removeEventListener('click', outside);
    });
    onBeforeUnmount(() => document.removeEventListener('click', outside));
}

/** A menu's motion: the stage of its x-transition and the class Alpine leaves it with. */
function useMenu(open: Ref<boolean>, menu: Ref<HTMLElement | null>) {
    const { stage, mounted } = useMenuPresence(() => open.value, menu);

    return { mounted, className: () => menuClass('nk-bc-menu nk-menu-motion', stage.value) };
}

/** Places a panel next to its reference while both are in the page, as x-anchor does. */
function useAnchor(reference: () => Element | null, panel: Ref<HTMLElement | null>) {
    let release: (() => void) | null = null;
    const place = () => {
        const from = reference();
        if (release && from && panel.value) return;
        release?.();
        release = from && panel.value ? anchor(from, panel.value, { placement: 'bottom-start', offset: 6 }) : null;
    };
    onMounted(place);
    watch(panel, () => {
        release?.();
        release = null;
        place();
    }, { flush: 'post' });
    onBeforeUnmount(() => release?.());
}

const branch = () =>
    h('svg', { class: 'nk-bc-branch', viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, [
        h('path', { d: 'M4 3v6.5h8M9 7l3 2.5-3 2.5' }),
    ]);

const sameList = (a: number[], b: number[]) => a.length === b.length && a.every((value, index) => value === b[index]);

export const Breadcrumbs = defineComponent({
    name: 'NeuraBreadcrumbs',
    props: {
        /** default, ghost, pills, steps, contained or underline. */
        variant: { type: String, default: undefined },
        /** chevron, slash, dot, arrow or pipe, or an icon (or the `separator` slot). */
        separator: { type: [String, Object, Function] as PropType<Icon>, default: undefined },
        size: { type: String, default: undefined },
        /** neutral, a design-system colour, a Tailwind one or any CSS colour. */
        color: { type: String, default: undefined },
        tinted: { type: Boolean, default: false },
        rounded: { type: String, default: undefined },
        /** Folds the middle into "…" past that many items. */
        maxItems: { type: [Number, String], default: undefined },
        itemsBefore: { type: [Number, String], default: undefined },
        itemsAfter: { type: [Number, String], default: undefined },
        /** Folds the middle, then keeps only a link back, when the trail does not fit. */
        responsive: { type: Boolean, default: undefined },
        /** Cuts long labels (true: 12rem), each shown in full in a tooltip. */
        truncate: { type: [Boolean, String], default: undefined },
        /** The nav's aria-label. */
        label: { type: String, default: undefined },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();
        provide(TRAIL, { separator: () => props.separator, separatorSlot: () => slots.separator?.(), truncate: () => props.truncate });

        const root = ref<HTMLElement | null>(null);
        const moreButton = ref<HTMLElement | null>(null);
        const menu = ref<HTMLElement | null>(null);
        const mode = ref<Mode>('full');
        const hidden = ref<number[]>([]);
        const more = ref(false);
        const mounted = ref(false);
        const motion = useMenu(more, menu);
        useOutside(more, menu, moreButton);
        useAnchor(() => moreButton.value, menu);

        let last = { model: null as ReturnType<typeof trailModel> | null, count: 0 };
        let frame = 0;
        let observer: ResizeObserver | null = null;

        // The view's script: the layouts tried widest first, each applied and measured in one go.
        const layout = () => {
            frame = 0;
            const el = root.value;
            const model = last.model;
            if (!el || !model) return;
            const { before, after } = model;
            const list = el.querySelector<HTMLElement>('[data-bc-list]');
            const parts = () => {
                const found = list ? Array.from(list.querySelectorAll<HTMLElement>(':scope > [data-bc-item]')) : [];
                return { items: found, more: list?.querySelector<HTMLElement>(':scope > [data-bc-more]') ?? null };
            };
            let applied = { mode: 'full' as Mode, hidden: [] as number[] };
            const apply = (next: Mode) => {
                const { items: found, more: dots } = parts();
                const base = found.flatMap((item, i) => (item.hasAttribute('data-bc-folded') ? [i] : []));
                const shut = hiddenIn(next, found.length, before, after, base);
                found.forEach((item, i) => {
                    item.hidden = shut.includes(i);
                });
                if (dots) dots.hidden = shut.length === 0;
                el.dataset.mode = next;
                applied = { mode: next, hidden: shut };
            };
            if (!list) return;
            if (!model.responsive) apply('full');
            else {
                const { items: found } = parts();
                const base = found.flatMap((item, i) => (item.hasAttribute('data-bc-folded') ? [i] : []));
                const candidates = modes(found.length, before, after, base, !!el.querySelector('[data-bc-back]'));
                const chosen = settle(candidates, (next) => {
                    apply(next);
                    return next === 'back' || list.scrollWidth <= list.clientWidth + 1;
                });
                if (el.dataset.mode !== chosen) apply(chosen);
            }
            mode.value = applied.mode;
            if (!sameList(hidden.value, applied.hidden)) hidden.value = applied.hidden;
            if (applied.mode !== 'folded' && !applied.hidden.length) more.value = false;
        };
        const schedule = () => {
            if (!frame) frame = requestAnimationFrame(layout);
        };
        const watchSize = () => {
            observer?.disconnect();
            observer = null;
            if (last.model?.responsive && root.value && typeof ResizeObserver !== 'undefined') {
                observer = new ResizeObserver(schedule);
                observer.observe(root.value);
            }
        };

        onMounted(() => {
            mounted.value = true;
            layout();
            watchSize();
        });
        onBeforeUnmount(() => {
            observer?.disconnect();
            if (frame) cancelAnimationFrame(frame);
        });

        // New items, or other folding props: lay the trail out again once they are drawn.
        let shape = '';
        let laid = '';
        onMounted(() => (laid = shape));
        onUpdated(() => {
            if (shape === laid) return;
            laid = shape;
            layout();
            watchSize();
        });

        return () => {
            const nodes = flatten(slots.default?.());
            const isItem = (node: VNode) => node.type === BreadcrumbsItem;
            const items: TrailItem[] = nodes.filter(isItem).map((node) => ({
                label: itemText(raw(node, 'label'), node),
                href: (raw(node, 'href') as string) || null,
                current: raw(node, 'current') === true || raw(node, 'current') === '',
            }));
            const separator = props.separator ?? (slots.separator ? SLOTTED : undefined);
            const model = trailModel({ ...props, separator }, items, kit.value.config);
            last = { model, count: items.length };
            shape = [model.responsive, model.before, model.after, items.length, model.folded.join(',')].join('|');
            // Before the script runs, what the server folds.
            const shut = mounted.value ? hidden.value : model.folded;

            const sep =
                model.separatorKey === 'custom'
                    ? h('span', { class: 'nk-bc-sep', 'aria-hidden': 'true' }, [iconNode(props.separator, slots.separator?.(), 'nk-bc-icon', 'icon')])
                    : null;
            const t = kit.value.t;

            const moreItem = h('li', { key: 'nk-bc-more', class: 'nk-bc-item nk-bc-more', 'data-bc-more': '', 'data-sep': model.separatorKey, hidden: shut.length === 0 ? true : undefined }, [
                h(
                    'button',
                    {
                        ref: moreButton,
                        type: 'button',
                        class: 'nk-bc-ellipsis',
                        'aria-haspopup': 'true',
                        'aria-expanded': more.value ? 'true' : 'false',
                        onClick: () => (more.value = !more.value),
                        'aria-label': t('breadcrumbsMore', undefined, 'Show the hidden levels'),
                    },
                    [h('svg', { viewBox: '0 0 16 16', fill: 'currentColor', 'aria-hidden': 'true' }, [3.5, 8, 12.5].map((cx) => h('circle', { cx: String(cx), cy: '8', r: '1.3' })))],
                ),
                h(
                    'div',
                    {
                        ref: menu,
                        class: motion.className(),
                        'data-side': 'bottom',
                        'data-align': 'start',
                        onKeydown: (event: KeyboardEvent) => {
                            if (event.key !== 'Escape') return;
                            event.stopPropagation();
                            more.value = false;
                            moreButton.value?.focus();
                        },
                        style: { display: motion.mounted.value ? undefined : 'none' },
                    },
                    model.middle.map((index, depth) => {
                        const item = items[index];
                        const look = { '--nk-bc-depth': String(depth), display: mounted.value && !shut.includes(index) ? 'none' : undefined };
                        const body = [branch(), h('span', { class: 'nk-bc-option-label' }, item.label)];
                        return item.href ? h('a', { key: index, href: item.href, class: 'nk-bc-option', style: look }, body) : h('span', { key: index, class: 'nk-bc-option', style: look }, body);
                    }),
                ),
                sep,
            ]);

            let position = -1;
            const list = nodes.flatMap((node, n) => {
                if (!isItem(node)) return [node];
                position += 1;
                const i = position;
                const marked = cloneVNode(node, { key: node.key ?? n, bcIndex: i, bcFolded: model.folded.includes(i), bcHidden: shut.includes(i), bcHere: i === model.here });
                return model.showMore && i === model.before ? [moreItem, marked] : [marked];
            });
            const parent = model.parent !== null ? items[model.parent] : null;
            const actions = slots.actions?.();

            return h(
                'nav',
                {
                    ref: root,
                    'aria-label': props.label ?? t('breadcrumbsLabel', undefined, 'Breadcrumb'),
                    class: ['nk-bc', model.textClass],
                    style: model.style,
                    'data-slot': 'breadcrumbs',
                    'data-variant': model.variant,
                    'data-mode': mode.value,
                    'data-responsive': model.responsive ? '' : undefined,
                    'data-tinted': model.tinted ? '' : undefined,
                },
                [
                    h('ol', { class: 'nk-bc-list', 'data-bc-list': '' }, list),
                    model.responsive && parent
                        ? h('a', { href: parent.href ?? undefined, class: 'nk-bc-back', 'data-bc-back': '' }, [
                              h('svg', { class: 'nk-bc-icon', viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.7', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, [
                                  h('path', { d: 'M12.5 8h-9M7 4 3 8l4 4' }),
                              ]),
                              h('span', { class: 'nk-bc-label' }, parent.label),
                          ])
                        : null,
                    actions && !isBlank(actions) ? h('div', { class: 'nk-bc-actions' }, actions) : null,
                ],
            );
        };
    },
});

export interface BreadcrumbsItemOption extends Omit<TrailOption, 'active' | 'icon'> {
    active?: boolean;
    /** From any icon set. */
    icon?: Icon;
}

export const BreadcrumbsItem = defineComponent({
    name: 'NeuraBreadcrumbsItem',
    inheritAttrs: false,
    props: {
        href: { type: String, default: undefined },
        /** From any icon set, or the `icon` slot. */
        icon: { type: [Object, Function, String] as PropType<Icon>, default: undefined },
        /** This item's own separator: chevron, slash, dot, arrow or pipe, or an icon (or the `separator` slot). */
        separator: { type: [String, Object, Function] as PropType<Icon>, default: undefined },
        /** The page you are on (the last item by default). */
        current: { type: Boolean, default: undefined },
        /** The label the trail and its menus use, when the slot is not plain text. */
        label: { type: String, default: undefined },
        initials: { type: String, default: undefined },
        src: { type: String, default: undefined },
        /** The avatar's colour. */
        color: { type: String, default: undefined },
        /** A coloured dot: a design-system colour, a Tailwind one or any CSS colour. */
        dot: { type: String, default: undefined },
        badge: { type: [String, Number], default: undefined },
        badgeColor: { type: String, default: undefined },
        /** Neighbours to switch to: names, `{ href: name }`, or full options. */
        options: { type: [Array, Object] as PropType<Array<string | BreadcrumbsItemOption> | Record<string, string | BreadcrumbsItemOption>>, default: undefined },
        /** A search field in the menu (by default past six options). */
        searchable: { type: Boolean, default: undefined },
        // Set by the trail.
        bcIndex: { type: Number, default: undefined },
        bcFolded: { type: Boolean, default: false },
        bcHidden: { type: Boolean, default: false },
        bcHere: { type: Boolean, default: false },
    },
    setup(props, { slots, attrs }) {
        const kit = useNeuraKit();
        const trail = inject(TRAIL, { separator: () => undefined, separatorSlot: () => undefined, truncate: () => undefined });
        const open = ref(false);
        const query = ref('');
        const mounted = ref(false);
        const li = ref<HTMLElement | null>(null);
        const toggle = ref<HTMLElement | null>(null);
        const menu = ref<HTMLElement | null>(null);
        const search = ref<HTMLInputElement | null>(null);
        const motion = useMenu(open, menu);
        onMounted(() => (mounted.value = true));
        useOutside(open, menu, toggle);
        useAnchor(() => li.value, menu);

        // The search takes the focus once the menu shows.
        watch(
            () => open.value && motion.mounted.value,
            (shown) => {
                if (shown) search.value?.focus();
            },
            { flush: 'post' },
        );

        return () => {
            const nodes = slots.default?.();
            const text = itemText(props.label, nodes);
            const trailSeparator = trail.separator() ?? (trail.separatorSlot() ? SLOTTED : undefined);
            const own = props.separator ?? (slots.separator ? SLOTTED : undefined);
            const model = trailItemModel({ ...props, separator: own }, text, { separator: trailSeparator, truncate: trail.truncate() }, kit.value.config);
            const t = kit.value.t;
            const switching = model.options.length > 0;

            const target = h(
                model.link ? 'a' : 'span',
                {
                    href: model.link ? props.href : undefined,
                    'data-bc-target': '',
                    'aria-current': props.current === true || props.bcHere ? 'page' : undefined,
                    ...attrs,
                    class: [model.link ? 'nk-bc-link' : 'nk-bc-text', attrs.class],
                },
                [
                    model.avatarClass ? h('span', { class: cx('nk-bc-avatar', model.avatarClass), 'aria-hidden': 'true' }, props.src ? [h('img', { src: props.src, alt: '' })] : props.initials) : null,
                    phpTruthy(props.dot) ? h('span', { class: 'nk-bc-dot', style: { background: dotColor(props.dot) }, 'aria-hidden': 'true' }) : null,
                    iconNode(props.icon, slots.icon?.(), 'nk-bc-icon', 'icon'),
                    nodes && !isBlank(nodes) ? h('span', { class: 'nk-bc-label' }, nodes) : null,
                    props.badge != null && String(props.badge).trim() !== '' ? h(Badge, { as: 'span', size: 'xs', variant: 'soft', color: props.badgeColor ?? 'neutral', pill: true }, () => String(props.badge)) : null,
                ],
            );
            const searchText = t('breadcrumbsSearch', undefined, 'Search…');
            const footer = slots.footer?.();
            const custom = own !== undefined ? iconNode(props.separator, slots.separator?.(), 'nk-bc-icon', 'icon') : iconNode(trail.separator() as Icon | undefined, trail.separatorSlot(), 'nk-bc-icon', 'icon');

            return h(
                'li',
                {
                    ref: li,
                    'data-bc-item': '',
                    'data-bc-index': props.bcIndex,
                    'data-bc-folded': props.bcFolded ? '' : undefined,
                    hidden: props.bcHidden ? true : undefined,
                    'data-bc-label': text,
                    'data-bc-href': props.href ?? '',
                    'data-sep': model.separatorKey,
                    class: 'nk-bc-item',
                    'data-bc-current': props.current === true ? '' : undefined,
                    onKeydown: switching
                        ? (event: KeyboardEvent) => {
                              if (event.key !== 'Escape' || !open.value) return;
                              open.value = false;
                              toggle.value?.focus();
                          }
                        : undefined,
                },
                [
                    model.truncate && text !== '' ? h(Tooltip, { content: text, overflow: true, position: 'bottom' }, () => target) : target,
                    switching
                        ? [
                              h(
                                  'button',
                                  {
                                      ref: toggle,
                                      type: 'button',
                                      class: 'nk-bc-switch',
                                      'aria-haspopup': 'true',
                                      'aria-expanded': open.value ? 'true' : 'false',
                                      onClick: () => (open.value = !open.value),
                                      'aria-label': t('breadcrumbsSwitch', { label: text }, 'Switch {label}'),
                                  },
                                  [
                                      h('svg', { viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, [
                                          h('path', { d: 'M5 6l3-3 3 3M5 10l3 3 3-3' }),
                                      ]),
                                  ],
                              ),
                              h('div', { ref: menu, class: motion.className(), 'data-side': 'bottom', 'data-align': 'start', style: { display: motion.mounted.value ? undefined : 'none' } }, [
                                  model.searchable
                                      ? h('label', { class: 'nk-bc-search' }, [
                                            h('svg', { viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.6', 'stroke-linecap': 'round', 'aria-hidden': 'true' }, [
                                                h('circle', { cx: '7', cy: '7', r: '4.5' }),
                                                h('path', { d: 'm10.5 10.5 3 3' }),
                                            ]),
                                            h('input', {
                                                ref: search,
                                                type: 'text',
                                                onInput: (event: Event) => (query.value = (event.target as HTMLInputElement).value),
                                                autocomplete: 'off',
                                                placeholder: searchText,
                                                'aria-label': searchText,
                                            }),
                                        ])
                                      : null,
                                  ...model.options.map((option, index) =>
                                      h(
                                          'a',
                                          {
                                              key: index,
                                              href: option.href ?? '#',
                                              class: 'nk-bc-option',
                                              'aria-current': option.active ? 'true' : undefined,
                                              style: mounted.value && model.searchable && !optionShown(option.label, query.value) ? { display: 'none' } : undefined,
                                          },
                                          [
                                              phpTruthy(option.initials)
                                                  ? h('span', { class: cx('nk-bc-avatar', optionAvatar(option.color)), 'aria-hidden': 'true' }, String(option.initials))
                                                  : phpTruthy(option.dot)
                                                    ? h('span', { class: 'nk-bc-dot', style: { background: dotColor(option.dot) }, 'aria-hidden': 'true' })
                                                    : phpTruthy(option.icon)
                                                      ? iconNode(option.icon as Icon, undefined, 'nk-bc-icon', 'icon')
                                                      : null,
                                              h('span', { class: 'nk-bc-option-label' }, option.label),
                                              phpTruthy(option.meta) ? h('span', { class: 'nk-bc-option-meta' }, String(option.meta)) : null,
                                              option.active
                                                  ? h('svg', { class: 'nk-bc-check', viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, [
                                                        h('path', { d: 'm3.5 8.5 3 3 6-7' }),
                                                    ])
                                                  : null,
                                          ],
                                      ),
                                  ),
                                  footer && !isBlank(footer) ? h('div', { class: 'nk-bc-menu-footer' }, footer) : null,
                              ]),
                          ]
                        : null,
                    model.separatorKey === 'custom' ? h('span', { class: 'nk-bc-sep', 'aria-hidden': 'true' }, [custom]) : null,
                ],
            );
        };
    },
});
