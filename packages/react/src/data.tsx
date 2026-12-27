import { forwardRef, useReducer, useRef, useState, type HTMLAttributes } from 'react';
import {
    JSON_CHECK_PATH,
    JSON_CHEVRON_PATH,
    JSON_COPY_PATH,
    JSON_PATH_PATHS,
    jsonPhrases,
    jsonRounded,
    jsonViewerMachine,
    jsonViewerSettings,
    styleObject,
    viewCopy,
} from '../../shared/src/data';
import { cx } from '../../shared/src/utils';
import { useNeuraKit } from './provider';
import { mergeRefs, useIsomorphicLayoutEffect } from './utils';

/**
 * The data widgets: <neura::json-viewer> in React, drawn as its Blade view draws it and run as
 * its Alpine script runs it (shared/src/data.ts).
 */

/** A drawing asked for by the machine, once the widget is in the page. */
function useRedraw() {
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const live = useRef(false);
    return { live, redraw: () => live.current && redraw() };
}

const hidden = (shown: unknown) => (shown ? undefined : { display: 'none' });

export interface JsonViewerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
    /** Any JSON value, or JSON text. */
    data?: unknown;
    /** The root row's key. */
    rootName?: string;
    /** How many levels start open. */
    defaultExpandDepth?: number;
    searchable?: boolean;
    /** Rows a branch shows before "Show more". */
    pageSize?: number;
    /** Each row's copy buttons. */
    copyable?: boolean;
    /** The path bar, under the tree. */
    showPath?: boolean;
    /** The tree's height before it scrolls (px, 120 at least). */
    maxHeight?: number;
    /** The tree's name; "JSON" by default. */
    label?: string | null;
}

export const JsonViewer = forwardRef<HTMLDivElement, JsonViewerProps>(function JsonViewer(
    { data = null, rootName = 'root', defaultExpandDepth = 1, searchable = true, pageSize = 50, copyable = true, showPath = true, maxHeight = 420, label, className, onKeyDown, ...rest },
    ref,
) {
    const { t, config } = useNeuraKit();
    const { live, redraw } = useRedraw();
    const root = useRef<HTMLDivElement>(null);
    const tree = useRef<HTMLDivElement>(null);
    const search = useRef<HTMLInputElement>(null);
    const [machine] = useState(() =>
        jsonViewerMachine(
            jsonViewerSettings({ data, rootName, defaultExpandDepth, searchable, pageSize, copyable, showPath, maxHeight, label }, t('jsonLabel')),
            jsonPhrases(t),
            { tree: () => tree.current, search: () => search.current, copy: (text) => viewCopy(text, root.current) },
            redraw,
        ),
    );
    useIsomorphicLayoutEffect(() => {
        live.current = true;
        return () => {
            live.current = false;
            machine.stop();
        };
    }, []);
    // New data: the tree built again, what the user opened kept.
    const given = useRef(data);
    useIsomorphicLayoutEffect(() => {
        if (Object.is(given.current, data)) return;
        given.current = data;
        machine.setData(jsonViewerSettings({ data }, '').data);
    }, [data]);
    useIsomorphicLayoutEffect(() => machine.drawn());
    const phrases = machine.phrases;
    const rows = machine.visible;

    return (
        <div
            {...rest}
            ref={mergeRefs(ref, root)}
            className={cx('nk-json', jsonRounded(config), 'border border-edge bg-surface', className)}
            onKeyDown={(event) => {
                onKeyDown?.(event);
                machine.onKey(event);
            }}
        >
            <div className="nk-json-bar" style={hidden(machine.searchable)}>
                <input
                    ref={search}
                    className="nk-json-search"
                    type="search"
                    autoComplete="off"
                    spellCheck="false"
                    value={machine.query}
                    onChange={(event) => machine.setQuery(event.target.value)}
                    placeholder={phrases.search}
                    aria-label={phrases.search}
                />
                <span className="nk-json-count" aria-live="polite">
                    {machine.matchLabel}
                </span>
            </div>

            <div className="nk-json-tree" role="tree" tabIndex={0} ref={tree} aria-label={machine.label} style={{ maxHeight: `${machine.maxHeight}px` }}>
                <div className="nk-json-highlight" aria-hidden="true" style={styleObject(machine.highlight)} />

                {rows.map((row) => (
                    <div
                        key={row.id}
                        className={cx('nk-json-row', machine.selected === row.id && 'is-current')}
                        role="treeitem"
                        aria-level={row.level}
                        aria-posinset={row.pos || 1}
                        aria-setsize={row.size || 1}
                        aria-expanded={row.branch ? (row.open ? 'true' : 'false') : ('' as never)}
                        aria-selected={machine.selected === row.id}
                        style={{ paddingInlineStart: `calc(0.4rem + ${row.level - 1} * var(--nk-json-indent))` }}
                        onClick={() => machine.select(row)}
                    >
                        <button
                            type="button"
                            className={cx('nk-json-chevron', row.open && 'is-open')}
                            style={hidden(row.branch && !row.more)}
                            onClick={(event) => {
                                event.stopPropagation();
                                machine.toggle(row);
                            }}
                            tabIndex={-1}
                            aria-hidden="true"
                        >
                            <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6">
                                <path d={JSON_CHEVRON_PATH} strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                        </button>
                        <span className="nk-json-spacer" style={hidden(!row.branch && !row.more)} aria-hidden="true" />
                        <button
                            type="button"
                            className="nk-json-more"
                            style={hidden(row.more)}
                            onClick={(event) => {
                                event.stopPropagation();
                                machine.showMore(row);
                            }}
                        >
                            {phrases.more}
                        </button>
                        <span className="nk-json-key" style={hidden(!row.more)}>
                            {row.key}
                        </span>
                        <span className="nk-json-preview" style={hidden(!row.more)} data-type={row.type} title={row.title}>
                            {row.preview}
                        </span>
                        <span className="nk-json-meta" style={hidden(row.branch && !row.more)}>
                            {row.meta}
                        </span>
                        <span className="nk-json-actions" style={hidden(machine.copyable && !row.more)} aria-hidden={machine.selected !== row.id ? 'true' : undefined}>
                            <button
                                type="button"
                                tabIndex={-1}
                                aria-label={phrases.copyValue}
                                onClick={(event) => {
                                    event.stopPropagation();
                                    void machine.copy(row, 'value');
                                }}
                            >
                                <svg style={hidden(machine.copied !== `${row.id}:value`)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
                                    <rect x="5" y="5" width="8" height="8" rx="1.5" />
                                    <path d={JSON_COPY_PATH} />
                                </svg>
                                <svg style={hidden(machine.copied === `${row.id}:value`)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
                                    <path d={JSON_CHECK_PATH} strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                            </button>
                            <button
                                type="button"
                                tabIndex={-1}
                                aria-label={phrases.copyPath}
                                onClick={(event) => {
                                    event.stopPropagation();
                                    void machine.copy(row, 'path');
                                }}
                            >
                                <svg style={hidden(machine.copied !== `${row.id}:path`)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
                                    <path d={JSON_PATH_PATHS[0]} />
                                    <path d={JSON_PATH_PATHS[1]} />
                                </svg>
                                <svg style={hidden(machine.copied === `${row.id}:path`)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
                                    <path d={JSON_CHECK_PATH} strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                            </button>
                        </span>
                    </div>
                ))}

                <p className="nk-json-empty" style={hidden(machine.query && !rows.length)}>
                    {phrases.empty}
                </p>
            </div>

            <div className="nk-json-path" style={hidden(machine.showPath && machine.selectedNode)}>
                <span className="nk-json-path-text">{machine.selectedPath}</span>
                <span className="nk-json-path-type">{machine.selectedType}</span>
                <button type="button" onClick={() => machine.copySelected('path')}>
                    {machine.copied.endsWith(':path') ? phrases.copied : phrases.copyPath}
                </button>
            </div>

            <p className="nk-json-status" aria-live="polite">
                {machine.status}
            </p>
        </div>
    );
});
