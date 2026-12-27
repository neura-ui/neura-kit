import { forwardRef, useReducer, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import {
    THINKING_CHEVRON_PATH,
    TODO_ACTIVE_PATH,
    TODO_CHECK_PATH,
    TODO_CHEVRON_PATH,
    TODO_DONE_PATH,
    TODO_LIST_PATH,
    WS_ARROW_PATH,
    WS_CHECK_PATH,
    WS_CHEVRON_PATH,
    WS_GLOBE_PATH,
    WS_GLOBE_SPLINES,
    WS_GLOBE_VALUES,
    WS_SEARCH_PATH,
    changedProps,
    searchPlace,
    thinkingPlace,
    todoPlace,
    dispatchFrom,
    seenProps,
    thinkingMachine,
    thinkingSize,
    thinkingSteps,
    todoHasStatus,
    todoItems,
    todoMachine,
    todoTiming,
    webSearchDone,
    webSearchMachine,
    webSources,
    type TodoItem,
    type WebSearchSource,
} from '../../shared/src/ai';
import { cx, phpInt, prefersReducedMotion } from '../../shared/src/utils';
import { useNeuraKit } from './provider';
import { filled, mergeRefs, useIsomorphicLayoutEffect } from './utils';

/**
 * The AI widgets: <neura::thinking-state>, <neura::web-search> and <neura::todo-list> in
 * React, drawn as their Blade views draw them and run as their Alpine scripts run them
 * (shared/src/ai.ts). Data that changes after the first drawing goes to the script's sync():
 * only the props that changed, so a panel the user opened stays open.
 */

/** A drawing asked for by the machine. */
const useRedraw = () => useReducer((n: number) => n + 1, 0)[1];

/** The machine started once in the page, stopped as the widget goes; new props, then, to sync(). */
function useLife(
    machine: { start(reduced: boolean): void; stop(): void; sync(next: any): void },
    props: Record<string, unknown>,
    place: Parameters<typeof changedProps>[2],
) {
    const seen = useRef<Record<string, string> | null>(null);
    seen.current ??= seenProps(props);
    useIsomorphicLayoutEffect(() => {
        const next = changedProps(seen.current!, props, place);
        if (next) machine.sync(next);
    });
    useIsomorphicLayoutEffect(() => {
        machine.start(prefersReducedMotion());
        return () => machine.stop();
    }, []);
}

export interface ThinkingStateProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
    /** The text; with reasoning, the text while thinking (thinkingLabel first). */
    label?: string | null;
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
    /** The shimmer. */
    animate?: boolean;
    /** The steps: with any, the widget shows them, then folds them under "Thought for Ns". */
    reasoning?: string[] | null;
    /** Each step's wait with autoPlay (ms); 800 each by default. */
    delays?: number[] | null;
    /** The seconds "Thought for" names; the delays' sum by default. */
    duration?: number | null;
    /** The steps shown one by one, then folded. */
    autoPlay?: boolean;
    done?: boolean;
    /** Done: the steps shown. */
    open?: boolean;
    /** The steps' height before they scroll (px). */
    maxHeight?: number;
    thinkingLabel?: string | null;
    /** "Thought for {seconds}s". */
    thoughtFor?: string | null;
    /** How many steps are shown, while thinking (an app that streams them). */
    revealed?: number | null;
    children?: ReactNode;
}

export const ThinkingState = forwardRef<HTMLElement, ThinkingStateProps>(function ThinkingState(props, ref) {
    const { t } = useNeuraKit();
    const { label, size = 'md', animate = true, reasoning, delays, duration, autoPlay = false, done = false, open = false, maxHeight = 180, thinkingLabel, thoughtFor, revealed, children, className, ...rest } = props;
    const sizeClass = thinkingSize(size);
    if (thinkingSteps(reasoning).length) {
        return <ThinkingReasoning {...props} ref={ref as never} sizeClass={sizeClass} />;
    }

    return (
        <span
            data-slot="thinking-state"
            data-animate={animate ? 'true' : 'false'}
            role="status"
            aria-live="polite"
            {...rest}
            ref={ref}
            className={cx('inline-block font-medium tracking-tight select-none', sizeClass, animate ? '' : 'text-fg-secondary', className)}
        >
            {filled(children) ? children : (label ?? t('thinking'))}
        </span>
    );
});

const ThinkingReasoning = forwardRef<HTMLDivElement, ThinkingStateProps & { sizeClass: string }>(function ThinkingReasoning(
    { label, size, animate = true, reasoning, delays, duration, autoPlay = false, done = false, open = false, maxHeight = 180, thinkingLabel, thoughtFor, revealed, children, className, sizeClass, ...rest },
    ref,
) {
    const { t } = useNeuraKit();
    const redraw = useRedraw();
    const viewport = useRef<HTMLDivElement>(null);
    const stream = useRef<HTMLDivElement>(null);
    const [machine] = useState(() =>
        thinkingMachine({ steps: thinkingSteps(reasoning), delays, duration, autoPlay, done, open, maxHeight: phpInt(maxHeight), thoughtFor: thoughtFor ?? t('thoughtFor'), revealed }, redraw),
    );
    // Measured after each drawing, before the drawing that follows a change is asked for.
    useIsomorphicLayoutEffect(() => machine.measure(stream.current));
    useLife(machine, { steps: reasoning, revealed, done, open, duration }, thinkingPlace);

    return (
        <div data-slot="thinking-state" data-variant="reasoning" role="status" aria-live="polite" {...rest} ref={ref} className={cx('nk-thinking-reasoning w-full max-w-xl', className)}>
            <button
                type="button"
                className={cx('nk-tr-header group flex w-full items-center gap-1.5 text-left', sizeClass, machine.done && 'nk-tr-header--clickable cursor-pointer')}
                aria-expanded={machine.expanded}
                aria-label={t('toggleThought')}
                onClick={() => machine.toggle(viewport.current)}
                disabled={!machine.done}
            >
                {machine.done ? (
                    <span className="nk-tr-label font-medium text-fg-secondary tracking-tight">{machine.summaryLabel}</span>
                ) : (
                    <span className="nk-tr-label nk-tr-shimmer inline-block font-medium tracking-tight" data-animate={animate ? 'true' : 'false'}>
                        {thinkingLabel ?? label ?? t('thinkingEllipsis')}
                    </span>
                )}
                {machine.done ? (
                    <svg className={cx('nk-tr-chevron size-3 shrink-0 text-fg-muted transition-transform duration-fast ease-standard', machine.open && 'nk-tr-chevron--open')} viewBox="0 0 24 24" aria-hidden="true">
                        <path d={THINKING_CHEVRON_PATH} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                ) : null}
            </button>
            <div
                ref={viewport}
                className={cx('nk-tr-viewport overflow-hidden transition-[height,margin] duration-standard ease-standard', machine.scrollable && 'nk-tr-viewport--scroll overflow-y-auto')}
                style={{ height: `${machine.viewH}px`, marginTop: machine.expanded && machine.viewH > 0 ? '6px' : '0px', WebkitMaskImage: machine.mask, maskImage: machine.mask }}
                onScroll={(event) => machine.scrollable && machine.onScroll(event.currentTarget)}
            >
                <div ref={stream} className="nk-tr-stream flex flex-col transition-transform duration-fast ease-standard" style={{ gap: `${machine.gap}px`, transform: `translateY(${machine.translate}px)` }}>
                    {machine.steps.slice(0, machine.count).map((line, i) => (
                        <p key={i} className="nk-tr-sentence m-0 text-sm leading-5 text-fg-secondary">
                            {String(line)}
                        </p>
                    ))}
                </div>
            </div>
        </div>
    );
});

export interface WebSearchDoneDetail {
    query: string | null;
    sources: Array<Record<string, unknown>>;
}

export interface WebSearchProps extends HTMLAttributes<HTMLDivElement> {
    query?: string | null;
    sources?: WebSearchSource[];
    /** The sources found one by one (their discover and finish), for a demo. */
    autoPlay?: boolean;
    /** With autoPlay: played again and again. */
    loop?: boolean;
    open?: boolean;
    done?: boolean;
    /** "Searching". */
    searchingLabel?: string | null;
    /** With no source: "No sources yet". */
    emptyText?: string | null;
    /** Every source done; also sent as a `web-search-done` event, as the Blade view does. */
    onDone?: (detail: WebSearchDoneDetail) => void;
}

export const WebSearch = forwardRef<HTMLDivElement, WebSearchProps>(function WebSearch(
    { query = '', sources = [], autoPlay = false, loop = false, open = true, done = false, searchingLabel, emptyText, onDone, className, ...rest },
    ref,
) {
    const { t } = useNeuraKit();
    const redraw = useRedraw();
    const root = useRef<HTMLDivElement>(null);
    const text = String(query ?? '');
    const sites = webSources(sources);
    const host = useRef({ text, onDone });
    host.current = { text, onDone };
    const [machine] = useState(() =>
        webSearchMachine(
            { sources: sites, autoPlay, loop, open, done: webSearchDone(done, sites) },
            {
                emit(detail) {
                    dispatchFrom(root.current, 'web-search-done', detail);
                    host.current.onDone?.(detail);
                },
                query: () => host.current.text,
            },
            redraw,
        ),
    );
    useLife(machine, { sources, done, open }, searchPlace);

    return (
        <div data-slot="web-search" {...rest} ref={mergeRefs(ref, root)} className={cx('nk-ws', className)} data-state={machine.done ? 'done' : 'loading'} role="status" aria-live="polite">
            <div className="nk-ws-row">
                <span className="nk-ws-search-icon" aria-hidden="true">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d={WS_SEARCH_PATH} />
                    </svg>
                </span>
                <span className="nk-ws-label">
                    <span className={cx('nk-ws-shimmer', machine.done && 'nk-ws-shimmer-done')}>
                        {searchingLabel ?? t('searching')}
                        {text !== '' ? (
                            <>
                                {' '}
                                <span className="nk-ws-quote">“{text}”</span>
                            </>
                        ) : null}
                    </span>
                    <button type="button" className="nk-ws-chevron" aria-label={t('toggleSearchResults')} aria-expanded={machine.open} onClick={() => machine.toggle()}>
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d={WS_CHEVRON_PATH} />
                        </svg>
                    </button>
                </span>
            </div>
            <div className={cx('nk-ws-collapsible', !machine.open && 'nk-ws-collapsed')}>
                <div className="nk-ws-collapsible-inner">
                    {sites.length === 0 ? (
                        <p className="nk-ws-empty mt-2 text-sm text-fg-muted">{emptyText ?? t('webSearchEmpty')}</p>
                    ) : (
                        <div className="nk-ws-results">
                            <span className="nk-ws-rail" aria-hidden="true" />
                            <ul className="nk-ws-list">
                                {machine.sources.map((site, i) => (
                                    <li key={i} className="nk-ws-site" data-state={machine.states[i]} style={{ animationDelay: `${i * 70}ms` }} onClick={() => machine.states[i] === 'done' && machine.openSource(site.url)}>
                                        {/* A link once its source is done: a tab stop that Enter opens; the row's click opens the page. */}
                                        <a className="nk-ws-link" href={machine.states[i] === 'done' ? (machine.sourceHref(site.url) ?? undefined) : undefined} target="_blank" rel="noopener noreferrer" onClick={(event) => event.preventDefault()}>
                                            <span className="nk-ws-bullet" aria-hidden="true">
                                                <span className="nk-ws-dots">
                                                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor">
                                                        <circle cx="12" cy="12" r="9" strokeWidth="1.8" strokeDasharray="1.8 3.6" strokeLinecap="round" />
                                                    </svg>
                                                </span>
                                                <span className="nk-ws-globe">
                                                    <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="0.85" strokeLinecap="round" style={{ overflow: 'visible' }}>
                                                        <circle cx="6" cy="6" r="5.7" opacity="0.9" />
                                                        <line x1="0.3" y1="6" x2="11.7" y2="6" opacity="0.9" />
                                                        <path d={WS_GLOBE_PATH} opacity="0.9">
                                                            <animate attributeName="d" dur="7.2s" begin="0s" repeatCount="indefinite" calcMode="spline" keyTimes="0;0.25;0.5;0.75;1" keySplines={WS_GLOBE_SPLINES} values={WS_GLOBE_VALUES} />
                                                        </path>
                                                    </svg>
                                                </span>
                                                <span className="nk-ws-check">
                                                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                                                        <path d={WS_CHECK_PATH} />
                                                    </svg>
                                                </span>
                                            </span>
                                            <span className="nk-ws-site-title">{site.title == null ? '' : String(site.title)}</span>
                                            <span className="nk-ws-sep" aria-hidden="true" style={site.url ? undefined : { display: 'none' }}>
                                                ·
                                            </span>
                                            <span className="nk-ws-url" style={site.url ? undefined : { display: 'none' }}>
                                                {site.url == null ? '' : String(site.url)}
                                            </span>
                                            <span className="nk-ws-arrow" aria-hidden="true">
                                                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                                                    <path d={WS_ARROW_PATH} />
                                                </svg>
                                            </span>
                                        </a>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
});

export interface TodoListDoneDetail {
    items: string[];
    current: number;
}

export interface TodoListProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
    /** Labels, or { label, status } (pending, active or done). */
    items?: Array<string | TodoItem>;
    /** "To-dos". */
    title?: string | null;
    /** The item in progress: -1 none yet, past the last all done. Labels with a status set it. */
    current?: number | null;
    /** Labels without a status, done one by one, for a demo. */
    autoPlay?: boolean;
    startDelay?: number;
    stepMs?: number;
    collapsed?: boolean;
    done?: boolean;
    /** Every item done; also sent as a `todo-list-done` event, as the Blade view does. */
    onDone?: (detail: TodoListDoneDetail) => void;
}

export const TodoList = forwardRef<HTMLDivElement, TodoListProps>(function TodoList(
    { items = [], title, current = null, autoPlay = false, startDelay = 700, stepMs = 2250, collapsed = false, done = false, onDone, className, ...rest },
    ref,
) {
    const { t } = useNeuraKit();
    const redraw = useRedraw();
    const root = useRef<HTMLDivElement>(null);
    const done$ = useRef(onDone);
    done$.current = onDone;
    const [machine] = useState(() =>
        todoMachine(
            { items: todoItems(items), hasStatus: todoHasStatus(items), current, autoPlay, ...todoTiming(startDelay, stepMs), collapsed, done },
            (detail) => {
                dispatchFrom(root.current, 'todo-list-done', detail);
                done$.current?.(detail);
            },
            redraw,
        ),
    );
    useLife(machine, { items, current, done, collapsed }, todoPlace);

    return (
        <div data-slot="todo-list" {...rest} ref={mergeRefs(ref, root)} className={cx('nk-todo', className, machine.collapsed && 'nk-todo-collapsed-card')}>
            <button type="button" className="nk-todo-head" aria-expanded={!machine.collapsed} aria-label={t('toggleTodos')} onClick={() => machine.toggle()}>
                <span className="nk-todo-head-icon">
                    {machine.allDone ? (
                        <svg className="nk-todo-head-check" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                            <path fillRule="evenodd" clipRule="evenodd" d={TODO_CHECK_PATH} fill="currentColor" />
                        </svg>
                    ) : null}
                    {machine.running ? (
                        <span className="nk-todo-head-pie" style={{ '--todo-pie': `${machine.pct}%` } as CSSProperties} aria-hidden="true">
                            <svg className="nk-todo-head-pie-ring" viewBox="0 0 24 24">
                                <circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeDasharray="2.2 4.4" strokeLinecap="round" />
                            </svg>
                        </span>
                    ) : null}
                    {!machine.started ? (
                        <svg className="nk-todo-list-icon" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                            <path d={TODO_LIST_PATH} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                    ) : null}
                    <svg className="nk-todo-chevron" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                        <path d={TODO_CHEVRON_PATH} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                </span>
                <span className="nk-todo-title">{title ?? t('todos')}</span>
                <span className="nk-todo-count">
                    <span className="nk-roll-count">{machine.countLabel}</span>
                </span>
            </button>
            <div className={cx('nk-todo-collapsible', machine.collapsed && 'nk-todo-collapsed')}>
                <div className="nk-todo-inner">
                    <ul className="nk-todo-list">
                        {machine.items.map((label, i) => {
                            const itemDone = machine.itemDone(i);
                            const itemActive = machine.itemActive(i);
                            return (
                                <li key={i} className={cx('nk-todo-item', itemDone ? 'nk-todo-done' : itemActive ? 'nk-todo-active' : '')} style={{ '--todo-i': i } as CSSProperties}>
                                    <span className="nk-todo-icon-wrap" aria-hidden="true">
                                        <svg className={cx('nk-todo-icon', !itemDone && !itemActive && 'nk-todo-icon-on')} viewBox="0 0 24 24" width="16" height="16">
                                            <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeDasharray="1.8 3.6" strokeLinecap="round" />
                                        </svg>
                                        <svg className={cx('nk-todo-icon nk-todo-icon-strong', itemActive && 'nk-todo-icon-on')} viewBox="0 0 24 24" width="16" height="16">
                                            <path d={TODO_ACTIVE_PATH} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                                        </svg>
                                        <svg className={cx('nk-todo-icon', itemDone && 'nk-todo-icon-on')} viewBox="0 0 24 24" width="16" height="16">
                                            <path d={TODO_DONE_PATH} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                                        </svg>
                                    </span>
                                    <span className="nk-todo-label" data-label={label}>
                                        {label}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            </div>
        </div>
    );
});
