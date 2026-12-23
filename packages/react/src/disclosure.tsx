import {
    createContext,
    forwardRef,
    useCallback,
    useContext,
    useId,
    useMemo,
    useRef,
    useState,
    type ButtonHTMLAttributes,
    type CSSProperties,
    type HTMLAttributes,
    type ReactNode,
} from 'react';
import { stagedClass } from '../../shared/src/choice';
import {
    ACCORDION_CHEVRON_CLASS,
    ACCORDION_CLASS,
    ACCORDION_CONTENT_CLASS,
    ACCORDION_LABEL_CLASS,
    TABS_CLASS,
    TABS_CONTENT_CLASS,
    TAB_MOTION,
    TIMELINE_BODY_CLASS,
    TIMELINE_CLASS,
    TIMELINE_DATE_CLASS,
    TIMELINE_DESCRIPTION_CLASS,
    TIMELINE_ICON_CLASS,
    TIMELINE_ITEM_CLASS,
    TIMELINE_MARKER_CLASS,
    TIMELINE_SLOT_CLASS,
    TIMELINE_TITLE_CLASS,
    accordionItemClass,
    accordionTriggerClass,
    createCollapse,
    createTabIndicator,
    findTabTrigger,
    tabBoxStyle,
    tabDirection,
    tabKey,
    tabTriggers,
    tabsIndicatorClass,
    tabsListClass,
    tabsTriggerClass,
    tabsVariantName,
    timelineLineClass,
    timelineListClass,
    timelineMarkerClass,
    type Collapse,
    type TabBox,
    type TabIndicator,
} from '../../shared/src/disclosure';
import { filledValue } from '../../shared/src/utils';
import { withIcon } from './icon';
import { OutlineIcon } from './icons';
import { usePresence } from './presence';
import { useNeuraKit } from './provider';
import { Heading, Text } from './typography';
import { cx, filled, mergeRefs, useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::accordion> (item, trigger, content), <neura::tabs> (list, trigger, content) and
 * <neura::timeline> (item) in React, with the views' markup. The accordion opens one item at
 * a time and slides it open as x-collapse does; the tabs show one panel, slide the list's
 * indicator to its trigger and bring the panel in from the side of the move.
 */

const HIDDEN: CSSProperties = { display: 'none' };

// —— Accordion ————————————————————————————————————————————————————————————

interface AccordionState {
    /** The open item's id; undefined until the items have said which starts open. */
    active: string | null | undefined;
    setActive: (id: string | null) => void;
    expand: (id: string) => void;
    reverse: boolean;
    /** True while the accordion settles on the item that starts open: the others shut at once. */
    settling: () => boolean;
}

const AccordionContext = createContext<AccordionState | null>(null);

interface AccordionItemState {
    visible: boolean;
    disabled: boolean;
    reverse: boolean;
    toggle: () => void;
    settling: () => boolean;
}

const never = () => false;
const AccordionItemContext = createContext<AccordionItemState>({ visible: false, disabled: false, reverse: false, toggle: () => {}, settling: never });

export interface AccordionProps extends HTMLAttributes<HTMLDivElement> {
    /** The chevron before the text. */
    reverse?: boolean;
}

/** One item open at a time: opening one shuts the one that was open. */
export const Accordion = forwardRef<HTMLDivElement, AccordionProps>(function Accordion({ reverse = false, className, ...rest }, ref) {
    const [active, setActive] = useState<string | null | undefined>(undefined);
    // The items that start expanded, in order: the last one opens, as each item's init() in turn sets it.
    const expanded = useRef<string[]>([]);
    const expand = useCallback((id: string) => {
        expanded.current.push(id);
    }, []);
    const settled = useRef(false);
    const settling = useCallback(() => !settled.current, []);
    // The items' effects run before this one: all of them have spoken. Where two started
    // expanded, the first shuts at once (Alpine slides it shut as the page loads).
    useIsomorphicLayoutEffect(() => {
        setActive((current) => (current === undefined ? (expanded.current[expanded.current.length - 1] ?? null) : current));
    }, []);
    // The items have followed (their effects run first): from now on, they move.
    useIsomorphicLayoutEffect(() => {
        if (active !== undefined) settled.current = true;
    }, [active]);
    const state = useMemo(() => ({ active, setActive, expand, reverse, settling }), [active, expand, reverse, settling]);

    return (
        <AccordionContext.Provider value={state}>
            <div {...rest} ref={ref} className={cx(ACCORDION_CLASS, className)} />
        </AccordionContext.Provider>
    );
});

export interface AccordionItemProps extends HTMLAttributes<HTMLDivElement> {
    /** The trigger's text: the item draws its trigger, and its children become the content. */
    trigger?: ReactNode;
    disabled?: boolean;
    /** Open from the start. Inside an accordion, the last expanded item wins. */
    expanded?: boolean;
}

export const AccordionItem = forwardRef<HTMLDivElement, AccordionItemProps>(function AccordionItem(
    { trigger, disabled = false, expanded = false, className, children, ...rest },
    ref,
) {
    const accordion = useContext(AccordionContext);
    const id = useId();
    // Alone, the item keeps its own state, as its x-data does outside an accordion.
    const [own, setOwn] = useState<string | null>(expanded ? id : null);
    useIsomorphicLayoutEffect(() => {
        if (expanded) accordion?.expand(id);
    }, []);

    const active = accordion ? (accordion.active === undefined ? (expanded ? id : null) : accordion.active) : own;
    const visible = active === id && !disabled;
    const setActive = accordion ? accordion.setActive : setOwn;
    // A disabled item does nothing: in Blade, its click shut the open item.
    const toggle = useCallback(() => {
        if (!disabled) setActive(visible ? null : id);
    }, [disabled, visible, id, setActive]);
    const state = useMemo(
        () => ({ visible, disabled, reverse: accordion?.reverse ?? false, toggle, settling: accordion?.settling ?? never }),
        [visible, disabled, accordion?.reverse, toggle, accordion?.settling],
    );

    return (
        <AccordionItemContext.Provider value={state}>
            <div {...rest} ref={ref} role="region" className={cx(accordionItemClass(disabled), className)}>
                {filled(trigger) ? (
                    <>
                        <AccordionTrigger>{trigger}</AccordionTrigger>
                        <AccordionContent>{children}</AccordionContent>
                    </>
                ) : (
                    children
                )}
            </div>
        </AccordionItemContext.Provider>
    );
});

export type AccordionTriggerProps = ButtonHTMLAttributes<HTMLButtonElement>;

/**
 * The item's button: its text, then the chevron. type="button", which the view leaves out: in
 * a form, its button would submit the form.
 */
export const AccordionTrigger = forwardRef<HTMLButtonElement, AccordionTriggerProps>(function AccordionTrigger({ className, onClick, children, ...rest }, ref) {
    const { visible, disabled, reverse, toggle } = useContext(AccordionItemContext);

    return (
        <button
            type="button"
            {...rest}
            ref={ref}
            aria-expanded={visible}
            className={cx(accordionTriggerClass(disabled, reverse), className)}
            onClick={(event) => {
                onClick?.(event);
                if (!event.defaultPrevented) toggle();
            }}
        >
            <span className={ACCORDION_LABEL_CLASS}>{children}</span>
            <span style={visible ? undefined : HIDDEN}>
                <OutlineIcon name="chevron-up" className={ACCORDION_CHEVRON_CLASS} data-slot="icon" />
            </span>
            <span style={visible ? HIDDEN : undefined}>
                <OutlineIcon name="chevron-down" className={ACCORDION_CHEVRON_CLASS} data-slot="icon" />
            </span>
        </button>
    );
});

export type AccordionContentProps = HTMLAttributes<HTMLDivElement>;

/** The item's panel; its props go on the padded box inside the part that slides. */
export const AccordionContent = forwardRef<HTMLDivElement, AccordionContentProps>(function AccordionContent({ className, ...rest }, ref) {
    const { visible, settling } = useContext(AccordionItemContext);
    const outer = useRef<HTMLDivElement | null>(null);
    const collapse = useRef<Collapse | null>(null);
    // How it renders first, the server's HTML: the styles are the collapse's from then on.
    const [initial] = useState(() => (visible ? undefined : HIDDEN));

    useIsomorphicLayoutEffect(() => {
        const el = outer.current;
        if (!el) return;
        collapse.current = createCollapse(el, visible);

        return () => {
            collapse.current?.destroy();
            collapse.current = null;
        };
    }, []);
    useIsomorphicLayoutEffect(() => {
        collapse.current?.set(visible, settling());
    }, [visible]);

    return (
        <div ref={outer} style={initial}>
            <div {...rest} ref={ref} className={cx(ACCORDION_CONTENT_CLASS, className)} />
        </div>
    );
});

// —— Tabs —————————————————————————————————————————————————————————————————

interface TabsState {
    /** The active tab, as a trigger's data-tab-trigger writes it. */
    active: string | null;
    /** False until mounted: the panels show as the server drew them. */
    ready: boolean;
    select: (value: string) => void;
}

const TabsContext = createContext<TabsState | null>(null);
/** The variant a trigger inherits: its list's, else the tabs' (Blade's @aware). */
const TabsVariantContext = createContext<string | undefined>(undefined);

export interface TabsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
    /** The tab that starts active. Without it, the first trigger is, once mounted. */
    defaultTab?: string | number;
    /** The active tab, controlled (what Livewire's activeTab is to the view). */
    value?: string | number | null;
    /** A trigger was chosen, or the first one was picked: its value, as a string. */
    onChange?: (value: string) => void;
    /** line or pills; the config's tabs.variant when not given. */
    variant?: string;
}

export const Tabs = forwardRef<HTMLDivElement, TabsProps>(function Tabs({ defaultTab, value, onChange, variant, className, style, ...rest }, ref) {
    const root = useRef<HTMLDivElement | null>(null);
    const [own, setOwn] = useState<string | null>(() => (filledValue(defaultTab) ? tabKey(defaultTab) : null));
    const active = value !== undefined ? tabKey(value) : own;
    const [ready, setReady] = useState(false);
    const [direction, setDirection] = useState(1);
    const change = useRef(onChange);
    change.current = onChange;
    const select = useCallback((next: string) => {
        setOwn(next);
        change.current?.(next);
    }, []);

    // Once mounted: no tab given, the first trigger's (once: StrictMode runs this twice).
    const picked = useRef(false);
    useIsomorphicLayoutEffect(() => {
        setReady(true);
        if (picked.current || active !== null || !root.current) return;
        picked.current = true;
        const first = tabTriggers(root.current)[0]?.dataset.tabTrigger;
        if (first !== undefined) select(first);
    }, []);

    // The next panel comes in from the side its trigger is on.
    const last = useRef(active);
    useIsomorphicLayoutEffect(() => {
        const previous = last.current;
        last.current = active;
        if (previous === active || !root.current) return;
        const side = tabDirection(findTabTrigger(root.current, previous)?.getBoundingClientRect(), findTabTrigger(root.current, active)?.getBoundingClientRect());
        if (side !== null) setDirection(side);
    }, [active]);

    const state = useMemo(() => ({ active, ready, select }), [active, ready, select]);

    return (
        <TabsContext.Provider value={state}>
            <TabsVariantContext.Provider value={variant}>
                <div {...rest} ref={mergeRefs(root, ref)} className={cx(TABS_CLASS, className)} style={{ ...style, '--nk-tab-dir': direction } as CSSProperties} data-slot="tabs" />
            </TabsVariantContext.Provider>
        </TabsContext.Provider>
    );
});

export interface TabsListProps extends HTMLAttributes<HTMLDivElement> {
    variant?: string;
}

/** The triggers' row, with the indicator that slides under (line) or behind (pills) the active one. */
export const TabsList = forwardRef<HTMLDivElement, TabsListProps>(function TabsList({ variant, className, children, ...rest }, ref) {
    const { config } = useNeuraKit();
    const tabs = useContext(TabsContext);
    const inherited = useContext(TabsVariantContext);
    const given = variant ?? inherited;
    const name = tabsVariantName(given, config);
    const indicatorClass = tabsIndicatorClass(name, config);
    const list = useRef<HTMLDivElement | null>(null);
    const indicator = useRef<HTMLSpanElement | null>(null);
    const follower = useRef<TabIndicator | null>(null);
    const [box, setBox] = useState<TabBox | null>(null);
    const active = tabs?.active ?? null;

    useIsomorphicLayoutEffect(() => {
        if (!indicatorClass || !list.current) return;
        follower.current = createTabIndicator(list.current, () => indicator.current, setBox);

        return () => {
            follower.current?.destroy();
            follower.current = null;
        };
    }, [indicatorClass]);
    useIsomorphicLayoutEffect(() => {
        follower.current?.sync(active, true);
    }, [active, indicatorClass]);

    return (
        <TabsVariantContext.Provider value={given}>
            <div {...rest} ref={mergeRefs(list, ref)} className={cx(tabsListClass(name, config), className)} role="tablist" data-slot="tab-list">
                {indicatorClass ? (
                    <span ref={indicator} style={box ? (tabBoxStyle(box) as CSSProperties) : HIDDEN} aria-hidden="true" data-slot="tab-indicator" className={indicatorClass} />
                ) : null}
                {children}
            </div>
        </TabsVariantContext.Provider>
    );
});

export interface TabsTriggerProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'value'> {
    value: string | number;
    variant?: string;
}

export const TabsTrigger = forwardRef<HTMLButtonElement, TabsTriggerProps>(function TabsTrigger({ value, variant, className, onClick, ...rest }, ref) {
    const { config } = useNeuraKit();
    const tabs = useContext(TabsContext);
    const inherited = useContext(TabsVariantContext);
    const key = tabKey(value);
    const selected = tabs !== null && key !== null && tabs.active === key;

    return (
        <button
            type="button"
            role="tab"
            {...rest}
            ref={ref}
            data-state={selected ? 'active' : 'inactive'}
            aria-selected={selected}
            data-tab-trigger={key ?? ''}
            className={cx(tabsTriggerClass(tabsVariantName(variant ?? inherited, config), config), className)}
            onClick={(event) => {
                onClick?.(event);
                if (!event.defaultPrevented && key !== null) tabs?.select(key);
            }}
        />
    );
});

export interface TabsContentProps extends HTMLAttributes<HTMLDivElement> {
    value: string | number;
}

/** A tab's panel: it comes in from the side of the move, and leaves at once. */
export const TabsContent = forwardRef<HTMLDivElement, TabsContentProps>(function TabsContent({ value, className, style, ...rest }, ref) {
    const tabs = useContext(TabsContext);
    const panel = useRef<HTMLDivElement | null>(null);
    const key = tabKey(value);
    const active = tabs?.active ?? null;
    // Until mounted, as the server drew it: with no tab given, every panel shows.
    const shown = tabs?.ready ? active === key : active === null || active === key;
    const { stage } = usePresence(shown, panel, false, false);

    return (
        <div
            {...rest}
            ref={mergeRefs(panel, ref)}
            role="tabpanel"
            // Alpine drops aria-hidden when false (it keeps "false" only for pressed, checked, expanded, selected).
            aria-hidden={shown ? undefined : true}
            className={stagedClass(cx(TABS_CONTENT_CLASS, className), stage, TAB_MOTION)}
            style={stage === 'hidden' ? { ...style, ...HIDDEN } : style}
            data-slot="tab-content"
        />
    );
});

// —— Timeline —————————————————————————————————————————————————————————————

export interface TimelineProps extends HTMLAttributes<HTMLDivElement> {
    variant?: 'vertical' | 'horizontal' | (string & {});
}

/** The line, then the items. Its props go on its root, which the view leaves without them. */
export const Timeline = forwardRef<HTMLDivElement, TimelineProps>(function Timeline({ variant = 'vertical', className, children, ...rest }, ref) {
    const horizontal = variant === 'horizontal';

    return (
        <div {...rest} ref={ref} className={cx(TIMELINE_CLASS, className)}>
            <div className={timelineLineClass(horizontal)} />
            <div className={timelineListClass(horizontal)}>{children}</div>
        </div>
    );
});

export interface TimelineItemProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
    title?: ReactNode;
    description?: ReactNode;
    /** An element from any icon set, drawn in a disc instead of the dot. */
    icon?: ReactNode;
    date?: ReactNode;
    active?: boolean;
    completed?: boolean;
}

export const TimelineItem = forwardRef<HTMLDivElement, TimelineItemProps>(function TimelineItem(
    { title, description, icon, date, active = false, completed = false, className, children, ...rest },
    ref,
) {
    const hasIcon = filled(icon);

    return (
        <div {...rest} ref={ref} className={cx(TIMELINE_ITEM_CLASS, className)}>
            <div className={TIMELINE_MARKER_CLASS}>
                <div className={timelineMarkerClass(active, completed, hasIcon)}>{hasIcon ? withIcon(icon, TIMELINE_ICON_CLASS, 'icon') : null}</div>
            </div>
            {filled(title) || filled(description) || filled(date) || filled(children) ? (
                <div className={TIMELINE_BODY_CLASS}>
                    {filled(date) ? <Text className={TIMELINE_DATE_CLASS}>{date}</Text> : null}
                    {filled(title) ? (
                        <Heading level="h4" size="sm" className={TIMELINE_TITLE_CLASS}>
                            {title}
                        </Heading>
                    ) : null}
                    {filled(description) ? <Text className={TIMELINE_DESCRIPTION_CLASS}>{description}</Text> : null}
                    {filled(children) ? <div className={TIMELINE_SLOT_CLASS}>{children}</div> : null}
                </div>
            ) : null}
        </div>
    );
});
