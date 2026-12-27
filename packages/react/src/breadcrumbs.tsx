import {
    Children,
    Fragment,
    cloneElement,
    createContext,
    forwardRef,
    isValidElement,
    useContext,
    useEffect,
    useRef,
    useState,
    type CSSProperties,
    type HTMLAttributes,
    type ReactElement,
    type ReactNode,
    type RefObject,
} from 'react';
import { anchor } from '../../shared/src/anchor';
import { dotColor, hiddenIn, modes, optionAvatar, optionShown, settle, trailItemModel, trailModel, type Mode, type TrailItem, type TrailOption } from '../../shared/src/breadcrumbs';
import { menuClass } from '../../shared/src/presence';
import { phpTruthy } from '../../shared/src/utils';
import { Badge } from './badge';
import { withIcon } from './icon';
import { useMenuPresence } from './presence';
import { useNeuraKit } from './provider';
import { Tooltip } from './tooltip';
import { cx, filled, mergeRefs, useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::breadcrumbs> and <neura::breadcrumbs.item> in React. The trail reads its items as
 * Blade reads their tags: label (`label`, or the text of the children), link and `current`.
 * It folds the middle into "…" past `maxItems`, marks the last item as the page you are on,
 * and with `responsive` keeps the widest layout that fits (the full trail, the folded one,
 * then a link back to the parent), measured as the view's script measures it.
 *
 * Separators: chevron, slash, dot, arrow or pipe, or an icon from any set.
 */

interface Trail {
    separator?: unknown;
    truncate?: unknown;
}

const TrailContext = createContext<Trail>({});

/** Blade's strip_tags() on the rendered slot: the text of the children. */
function textOf(node: ReactNode): string {
    if (node === null || node === undefined || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(textOf).join('');
    if (isValidElement(node)) return textOf((node.props as { children?: ReactNode }).children);
    return '';
}

const itemText = (label: unknown, children: ReactNode) => (label !== undefined && label !== null ? String(label) : textOf(children).replace(/\s+/g, ' ')).trim();

/** The children, fragments opened. */
function flatten(children: ReactNode): ReactNode[] {
    return Children.toArray(children).flatMap((child) =>
        isValidElement(child) && child.type === Fragment ? flatten((child.props as { children?: ReactNode }).children) : [child],
    );
}

/** Closes a menu on a click outside it (its own button toggles it), as x-on:click.outside does. */
function useOutside(open: boolean, menu: RefObject<HTMLElement | null>, toggle: RefObject<HTMLElement | null>, close: () => void) {
    useEffect(() => {
        if (!open) return;
        const outside = (event: MouseEvent) => {
            const el = menu.current;
            const target = event.target as Node | null;
            if (!el || !target || el.contains(target) || toggle.current?.contains(target)) return;
            if (el.offsetWidth < 1 && el.offsetHeight < 1) return;
            close();
        };
        document.addEventListener('click', outside);
        return () => document.removeEventListener('click', outside);
    }, [open]);
}

/** A menu's motion: the stage of its x-transition and the class Alpine leaves it with. */
function useMenu(open: boolean, menu: RefObject<HTMLElement | null>) {
    const { mounted, stage } = useMenuPresence(open, menu);

    return { mounted, className: menuClass('nk-bc-menu nk-menu-motion', stage) };
}

const Branch = () => (
    <svg className="nk-bc-branch" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 3v6.5h8M9 7l3 2.5-3 2.5" />
    </svg>
);

export interface BreadcrumbsProps extends Omit<HTMLAttributes<HTMLElement>, 'color'> {
    /** default, ghost, pills, steps, contained or underline. */
    variant?: string;
    /** chevron, slash, dot, arrow or pipe, or an icon. */
    separator?: ReactNode;
    size?: 'sm' | 'md' | 'lg' | (string & {});
    /** neutral, a design-system colour, a Tailwind one or any CSS colour. */
    color?: string;
    tinted?: boolean;
    rounded?: string;
    /** Folds the middle into "…" past that many items. */
    maxItems?: number | string;
    itemsBefore?: number | string;
    itemsAfter?: number | string;
    /** Folds the middle, then keeps only a link back, when the trail does not fit. */
    responsive?: boolean;
    /** Cuts long labels (true: 12rem), each shown in full in a tooltip. */
    truncate?: boolean | string;
    /** The nav's aria-label. */
    label?: string;
    actions?: ReactNode;
}

const sameList = (a: number[], b: number[]) => a.length === b.length && a.every((value, index) => value === b[index]);

export const Breadcrumbs = forwardRef<HTMLElement, BreadcrumbsProps>(function Breadcrumbs(
    { variant, separator, size, color, tinted, rounded, maxItems, itemsBefore, itemsAfter, responsive, truncate, label, actions, className, style, children, ...rest },
    ref,
) {
    const { config, t } = useNeuraKit();
    const nodes = flatten(children);
    const isItem = (node: ReactNode): node is ReactElement<BreadcrumbsItemProps> => isValidElement(node) && node.type === BreadcrumbsItem;
    const items: TrailItem[] = nodes.filter(isItem).map((node) => ({
        label: itemText(node.props.label, node.props.children),
        href: node.props.href || null,
        current: node.props.current === true,
    }));
    const model = trailModel({ variant, separator, size, color, tinted, rounded, maxItems, itemsBefore, itemsAfter, responsive, truncate }, items, config);

    const root = useRef<HTMLElement | null>(null);
    const moreButton = useRef<HTMLButtonElement | null>(null);
    const menu = useRef<HTMLDivElement | null>(null);
    const [mode, setMode] = useState<Mode>('full');
    const [hidden, setHidden] = useState<number[]>(model.folded);
    const [more, setMore] = useState(false);
    const [mounted, setMounted] = useState(false);
    const motion = useMenu(more, menu);
    useEffect(() => setMounted(true), []);
    useOutside(more, menu, moreButton, () => setMore(false));

    // The view's script: the layouts tried widest first, each applied and measured in one go.
    const folded = model.folded.join(',');
    useIsomorphicLayoutEffect(() => {
        const el = root.current;
        if (!el) return;
        const { before, after } = model;
        let frame = 0;
        let last = { mode: 'full' as Mode, hidden: [] as number[] };

        const parts = () => {
            const list = el.querySelector<HTMLElement>('[data-bc-list]');
            const found = list ? Array.from(list.querySelectorAll<HTMLElement>(':scope > [data-bc-item]')) : [];
            return { list, items: found, more: list?.querySelector<HTMLElement>(':scope > [data-bc-more]') ?? null };
        };
        const apply = (next: Mode) => {
            const { items: found, more: dots } = parts();
            const base = found.flatMap((item, i) => (item.hasAttribute('data-bc-folded') ? [i] : []));
            const shut = hiddenIn(next, found.length, before, after, base);
            found.forEach((item, i) => {
                item.hidden = shut.includes(i);
            });
            if (dots) dots.hidden = shut.length === 0;
            el.dataset.mode = next;
            last = { mode: next, hidden: shut };
        };
        const layout = () => {
            frame = 0;
            const { list, items: found } = parts();
            if (!list) return;
            if (!model.responsive) apply('full');
            else {
                const base = found.flatMap((item, i) => (item.hasAttribute('data-bc-folded') ? [i] : []));
                const candidates = modes(found.length, before, after, base, !!el.querySelector('[data-bc-back]'));
                const chosen = settle(candidates, (next) => {
                    apply(next);
                    return next === 'back' || list.scrollWidth <= list.clientWidth + 1;
                });
                if (el.dataset.mode !== chosen) apply(chosen);
            }
            setMode(last.mode);
            setHidden((now) => (sameList(now, last.hidden) ? now : last.hidden));
            if (last.mode !== 'folded' && !last.hidden.length) setMore(false);
        };
        const schedule = () => {
            if (!frame) frame = requestAnimationFrame(layout);
        };

        layout();
        const observer = model.responsive && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
        observer?.observe(el);

        return () => {
            observer?.disconnect();
            if (frame) cancelAnimationFrame(frame);
        };
    }, [model.responsive, model.before, model.after, items.length, folded]);

    useEffect(() => {
        if (!model.showMore || !moreButton.current || !menu.current) return;
        return anchor(moreButton.current, menu.current, { placement: 'bottom-start', offset: 6 });
    }, [model.showMore]);

    const sep = model.separatorKey === 'custom' ? (
        <span className="nk-bc-sep" aria-hidden="true">
            {withIcon(model.separator as ReactNode, 'nk-bc-icon', 'icon')}
        </span>
    ) : null;

    const moreItem = (
        <li key="nk-bc-more" className="nk-bc-item nk-bc-more" data-bc-more="" data-sep={model.separatorKey} hidden={hidden.length === 0}>
            <button
                ref={moreButton}
                type="button"
                className="nk-bc-ellipsis"
                aria-haspopup="true"
                aria-expanded={more ? 'true' : 'false'}
                onClick={() => setMore(!more)}
                aria-label={t('breadcrumbsMore', undefined, 'Show the hidden levels')}
            >
                <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                    <circle cx="3.5" cy="8" r="1.3" />
                    <circle cx="8" cy="8" r="1.3" />
                    <circle cx="12.5" cy="8" r="1.3" />
                </svg>
            </button>
            <div
                ref={menu}
                className={motion.className}
                data-side="bottom"
                data-align="start"
                onKeyDown={(event) => {
                    if (event.key !== 'Escape') return;
                    event.stopPropagation();
                    setMore(false);
                    moreButton.current?.focus();
                }}
                style={{ display: motion.mounted ? undefined : 'none' }}
            >
                {model.middle.map((index, depth) => {
                    const item = items[index];
                    const look = { '--nk-bc-depth': depth, display: mounted && !hidden.includes(index) ? 'none' : undefined } as CSSProperties;
                    const body = (
                        <>
                            <Branch />
                            <span className="nk-bc-option-label">{item.label}</span>
                        </>
                    );
                    return item.href ? (
                        <a key={index} href={item.href} className="nk-bc-option" style={look}>
                            {body}
                        </a>
                    ) : (
                        <span key={index} className="nk-bc-option" style={look}>
                            {body}
                        </span>
                    );
                })}
            </div>
            {sep}
        </li>
    );

    let position = -1;
    // Typed: left to inference, the result's type hangs on the order tsc reads the files in.
    const list = nodes.flatMap<ReactNode>((node, n) => {
        if (!isItem(node)) return [node];
        position += 1;
        const i = position;
        const marks: Marks & { key: string | number } = { key: node.key ?? n, _index: i, _folded: model.folded.includes(i), _hidden: hidden.includes(i), _here: i === model.here };
        const marked = cloneElement(node as ReactElement<BreadcrumbsItemProps & Marks>, marks);
        return model.showMore && i === model.before ? [moreItem, marked] : [marked];
    });
    const parent = model.parent !== null ? items[model.parent] : null;

    return (
        <TrailContext.Provider value={{ separator, truncate }}>
            <nav
                ref={mergeRefs(root, ref)}
                aria-label={label ?? t('breadcrumbsLabel', undefined, 'Breadcrumb')}
                {...rest}
                className={cx('nk-bc', model.textClass, className)}
                style={{ ...model.style, ...style } as CSSProperties}
                data-slot="breadcrumbs"
                data-variant={model.variant}
                data-mode={mode}
                data-responsive={model.responsive ? '' : undefined}
                data-tinted={model.tinted ? '' : undefined}
            >
                <ol className="nk-bc-list" data-bc-list="">
                    {list}
                </ol>
                {model.responsive && parent ? (
                    <a href={parent.href ?? undefined} className="nk-bc-back" data-bc-back="">
                        <svg className="nk-bc-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M12.5 8h-9M7 4 3 8l4 4" />
                        </svg>
                        <span className="nk-bc-label">{parent.label}</span>
                    </a>
                ) : null}
                {filled(actions) ? <div className="nk-bc-actions">{actions}</div> : null}
            </nav>
        </TrailContext.Provider>
    );
});

export interface BreadcrumbsItemOption extends Omit<TrailOption, 'active' | 'icon'> {
    active?: boolean;
    /** From any icon set. */
    icon?: ReactNode;
}

export interface BreadcrumbsItemProps extends Omit<HTMLAttributes<HTMLElement>, 'color'> {
    href?: string;
    /** From any icon set. */
    icon?: ReactNode;
    /** This item's own separator: chevron, slash, dot, arrow or pipe, or an icon. */
    separator?: ReactNode;
    /** The page you are on (the last item by default). */
    current?: boolean;
    /** The label the trail and its menus use, when the children are not plain text. */
    label?: string;
    initials?: string;
    src?: string;
    /** The avatar's colour. */
    color?: string;
    /** A coloured dot: a design-system colour, a Tailwind one or any CSS colour. */
    dot?: string;
    badge?: ReactNode;
    badgeColor?: string;
    /** Neighbours to switch to: names, `{ href: name }`, or full options. */
    options?: Array<string | BreadcrumbsItemOption> | Record<string, string | BreadcrumbsItemOption>;
    /** A search field in the menu (by default past six options). */
    searchable?: boolean;
    /** Below the options. */
    footer?: ReactNode;
}

interface Marks {
    _index?: number;
    _folded?: boolean;
    _hidden?: boolean;
    _here?: boolean;
}

export const BreadcrumbsItem = forwardRef<HTMLElement, BreadcrumbsItemProps>(function BreadcrumbsItem(props, ref) {
    const { href, icon, separator, current, label, initials, src, color, dot, badge, badgeColor, options, searchable, footer, className, children, _index, _folded, _hidden, _here, ...rest } = props as BreadcrumbsItemProps & Marks;
    const { config, t } = useNeuraKit();
    const trail = useContext(TrailContext);
    const text = itemText(label, children);
    const model = trailItemModel({ separator, href, initials, src, color, options, searchable }, text, trail, config);
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [mounted, setMounted] = useState(false);
    const li = useRef<HTMLLIElement | null>(null);
    const toggle = useRef<HTMLButtonElement | null>(null);
    const menu = useRef<HTMLDivElement | null>(null);
    const search = useRef<HTMLInputElement | null>(null);
    const motion = useMenu(open, menu);
    const switching = model.options.length > 0;
    useEffect(() => setMounted(true), []);
    useOutside(open, menu, toggle, () => setOpen(false));

    useEffect(() => {
        if (!switching || !li.current || !menu.current) return;
        return anchor(li.current, menu.current, { placement: 'bottom-start', offset: 6 });
    }, [switching]);

    // The search takes the focus once the menu shows.
    const focused = useRef(false);
    useEffect(() => {
        if (!open) focused.current = false;
        else if (motion.mounted && !focused.current) {
            focused.current = true;
            search.current?.focus();
        }
    }, [open, motion.mounted]);

    const Tag = model.link ? 'a' : 'span';
    const target = (
        <Tag
            ref={ref as never}
            href={model.link ? href : undefined}
            data-bc-target=""
            aria-current={current === true || _here ? 'page' : undefined}
            {...rest}
            className={cx(model.link ? 'nk-bc-link' : 'nk-bc-text', className)}
        >
            {model.avatarClass ? (
                <span className={cx('nk-bc-avatar', model.avatarClass)} aria-hidden="true">
                    {src ? <img src={src} alt="" /> : initials}
                </span>
            ) : null}
            {phpTruthy(dot) ? <span className="nk-bc-dot" style={{ background: dotColor(dot) }} aria-hidden="true"></span> : null}
            {icon ? withIcon(icon, 'nk-bc-icon', 'icon') : null}
            {filled(children) ? <span className="nk-bc-label">{children}</span> : null}
            {filled(badge) ? (
                <Badge as="span" size="xs" variant="soft" color={badgeColor ?? 'neutral'} pill>
                    {badge}
                </Badge>
            ) : null}
        </Tag>
    );
    const searchText = t('breadcrumbsSearch', undefined, 'Search…');

    return (
        <li
            ref={li}
            data-bc-item=""
            data-bc-index={_index}
            data-bc-folded={_folded ? '' : undefined}
            hidden={_hidden || undefined}
            data-bc-label={text}
            data-bc-href={href ?? ''}
            data-sep={model.separatorKey}
            className="nk-bc-item"
            data-bc-current={current === true ? '' : undefined}
            onKeyDown={
                switching
                    ? (event) => {
                          if (event.key !== 'Escape' || !open) return;
                          setOpen(false);
                          toggle.current?.focus();
                      }
                    : undefined
            }
        >
            {model.truncate && text !== '' ? (
                <Tooltip content={text} overflow position="bottom">
                    {target}
                </Tooltip>
            ) : (
                target
            )}
            {switching ? (
                <>
                    <button
                        ref={toggle}
                        type="button"
                        className="nk-bc-switch"
                        aria-haspopup="true"
                        aria-expanded={open ? 'true' : 'false'}
                        onClick={() => setOpen(!open)}
                        aria-label={t('breadcrumbsSwitch', { label: text }, 'Switch {label}')}
                    >
                        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M5 6l3-3 3 3M5 10l3 3 3-3" />
                        </svg>
                    </button>
                    <div ref={menu} className={motion.className} data-side="bottom" data-align="start" style={{ display: motion.mounted ? undefined : 'none' }}>
                        {model.searchable ? (
                            <label className="nk-bc-search">
                                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
                                    <circle cx="7" cy="7" r="4.5" />
                                    <path d="m10.5 10.5 3 3" />
                                </svg>
                                <input type="text" ref={search} onChange={(event) => setQuery(event.target.value)} autoComplete="off" placeholder={searchText} aria-label={searchText} />
                            </label>
                        ) : null}
                        {model.options.map((option, index) => (
                            <a
                                key={index}
                                href={option.href ?? '#'}
                                className="nk-bc-option"
                                aria-current={option.active ? 'true' : undefined}
                                style={mounted && model.searchable && !optionShown(option.label, query) ? { display: 'none' } : undefined}
                            >
                                {phpTruthy(option.initials) ? (
                                    <span className={cx('nk-bc-avatar', optionAvatar(option.color))} aria-hidden="true">
                                        {String(option.initials)}
                                    </span>
                                ) : phpTruthy(option.dot) ? (
                                    <span className="nk-bc-dot" style={{ background: dotColor(option.dot) }} aria-hidden="true"></span>
                                ) : phpTruthy(option.icon) ? (
                                    withIcon(option.icon as ReactNode, 'nk-bc-icon', 'icon')
                                ) : null}
                                <span className="nk-bc-option-label">{option.label}</span>
                                {phpTruthy(option.meta) ? <span className="nk-bc-option-meta">{option.meta as ReactNode}</span> : null}
                                {option.active ? (
                                    <svg className="nk-bc-check" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <path d="m3.5 8.5 3 3 6-7" />
                                    </svg>
                                ) : null}
                            </a>
                        ))}
                        {filled(footer) ? <div className="nk-bc-menu-footer">{footer}</div> : null}
                    </div>
                </>
            ) : null}
            {model.separatorKey === 'custom' ? (
                <span className="nk-bc-sep" aria-hidden="true">
                    {withIcon(model.separator as ReactNode, 'nk-bc-icon', 'icon')}
                </span>
            ) : null}
        </li>
    );
});
