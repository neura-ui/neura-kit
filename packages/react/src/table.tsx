import { cloneElement, forwardRef, isValidElement, memo, useEffect, useMemo, useReducer, useRef, useState, type HTMLAttributes, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactElement, type ReactNode } from 'react';
import type { TableCell, TableColumn, TableRequest, TableResponse, TableRow } from '../../shared/src/table';
import {
    CELL_CLASSES,
    COPIED_FOR,
    DASH,
    DATE_DELAY,
    LOADING_DELAY,
    SEARCH_DELAY,
    TABLE_CLASSES,
    actionKey,
    activeFilters,
    alignClass,
    askBrowser,
    badgeCell,
    bulkTone,
    colorOf,
    columnWidth,
    confirmation,
    dragColumn,
    editedCellClass,
    editorDraft,
    filterChips,
    filterChoices,
    forRow,
    hasPages,
    holds,
    imageCell,
    isNarrowed,
    linkOf,
    onEnterOrSpace,
    pageWindow,
    relationText,
    rowActionTone,
    rowName,
    safeUrl,
    sameList,
    sortIconClass,
    splitBulk,
    statusDot,
    switchedCellClass,
    tableLook,
    tableModel,
    tagsOf,
    tdClass,
    textCell,
    thClass,
    toolbarIconClass,
    viewColumns,
    widthStyle,
    type TableActionBase,
    type TableBulkActionBase,
    type TableBulkRows,
    type TableColumnOptions,
    type TableEmptyBase,
    type TableLookClasses,
    type TableLookProps,
    type TableModel,
    type TableModelOptions,
    type TableRowActionBase,
    type TableToolbarActionBase,
    type TableViewColumn,
} from '../../shared/src/table-view';
import { copyText } from '../../shared/src/field';
import { Avatar } from './avatar';
import { Button } from './button';
import { Checkbox, CheckboxGroup } from './choice';
import { useDialog, type DialogApi } from './dialog';
import { Popover, PopoverOverlay, PopoverTrigger } from './floating';
import { withIcon } from './icon';
import { ChevronMiniIcon, MicroIcon, OutlineIcon } from './icons';
import { Input } from './input';
import { Dropdown, DropdownItem } from './menus';
import { useNeuraKit } from './provider';
import { Select, SelectOption } from './select';
import { filled } from './utils';

/**
 * The Livewire table (packages/laravel/resources/views/neura/table, packages/laravel/src/Components/Atoms/Table.php) in React,
 * drawn from the JSON of TableData: its search, filters, sort, pages, columns and ticked rows,
 * row actions, bulk actions and cells edited in place. The rows are the server's: the table
 * asks for them (`load`, or `onRequest` when the app fetches) and never sorts nor filters them.
 */

export type TableAction = TableRowActionBase<ReactNode>;
export type TableBulkAction = TableBulkActionBase<ReactNode>;
export type TableToolbarAction = TableToolbarActionBase<ReactNode>;
export type TableEmpty = TableEmptyBase;
/** Draws a column's cells. */
export type TableCellRenderer = (cell: TableCell | undefined, row: TableRow, column: TableColumn) => ReactNode;
/** What a badge's icon name stands for: `{ check: <CheckIcon /> }`, or a function. */
export type TableIcons = Record<string, ReactNode> | ((name: string) => ReactNode);

export interface TableProps extends TableLookProps, Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onError'> {
    /** What TableData answered. With `load` alone, the table asks for it itself. */
    data?: TableResponse;
    /** The app fetches: called with each request, a new `data` answers it. A promise holds the table loading. */
    onRequest?: (request: TableRequest) => unknown;
    /** The table fetches: it holds the request, and drops an answer that comes after another request. */
    load?: (request: TableRequest, context: { signal: AbortSignal }) => Promise<TableResponse>;
    /** With `load` and no `data`: what is asked for first. */
    defaultRequest?: TableRequest;
    /** Shows the table loading, for an app that fetches. */
    loading?: boolean;
    /** A request, an action or an update that failed: the rows stay as they were. */
    onError?: (error: unknown) => void;
    /** Rows a page; the server's own number when not given. */
    perPage?: number;
    /** The ticked rows' keys. */
    selected?: string[];
    defaultSelected?: string[];
    /** `all`: every row of the search and filters, of which `keys` holds those seen. */
    onSelectedChange?: (keys: string[], info: { all: boolean }) => void;
    /** Each row's actions, in a column of their own. Keep the list out of the render, or in useMemo, so ticking a row does not draw them all. */
    actions?: TableAction[];
    /** That column: its key (`actions`: a column of the data with this key gives its place), its label and width. */
    actionsColumn?: { key?: string; label?: string; width?: number };
    /** What can be done to the ticked rows: gives each row its box. */
    bulkActions?: TableBulkAction[];
    /** A bulk action was picked. Once done, nothing is ticked and the first page is asked for. */
    onBulkAction?: (key: string, rows: TableBulkRows) => unknown;
    /** Buttons at the end of the toolbar. */
    toolbarActions?: TableToolbarAction[];
    /** Anything else there. */
    toolbar?: ReactNode;
    /** What the JSON does not say of a column, by its key: `editable`, `resizable`, a badge's `dot`, an image's size. */
    columnOptions?: Record<string, TableColumnOptions>;
    /** A cell was edited: its new value, saved by the app. */
    onUpdate?: (rowKey: string, column: string, value: string | boolean) => unknown;
    /** Draws the cells of a column, by its key. */
    renderCell?: Record<string, TableCellRenderer>;
    /** The icons badges name. */
    icons?: TableIcons;
    /** What a table without rows says: a title, a message and an action, or any content. */
    empty?: ReactNode | TableEmpty;
}

/** Asks before an action: the kit's dialog where the app has one, else the browser's. */
function useConfirm(): (action: TableActionBase<ReactNode>) => Promise<boolean> {
    let dialog: DialogApi | null;
    try {
        dialog = useDialog();
    } catch {
        dialog = null;
    }

    return async ({ confirm, variant }) => {
        if (!confirm) return true;
        const asked = confirmation(confirm, variant);

        return dialog ? dialog.confirm(asked) : askBrowser(asked);
    };
}

const isEmptyState = (empty: ReactNode | TableEmpty): empty is TableEmpty => typeof empty === 'object' && empty !== null && !isValidElement(empty) && !(Symbol.iterator in empty) && ['title', 'message', 'description', 'action'].some((key) => key in empty);

/** What a function depends on is not seen: an object of settings is taken again when what it says changes. */
function useSame<Value>(value: Value): Value {
    const known = useRef(value);
    if (known.current !== value && JSON.stringify(known.current) !== JSON.stringify(value)) known.current = value;

    return known.current;
}

export const Table = forwardRef<HTMLDivElement, TableProps>(function Table(props, ref) {
    const {
        data: given, onRequest, load, defaultRequest, loading, onError, perPage, selected, defaultSelected, onSelectedChange, actions, actionsColumn, bulkActions, onBulkAction, toolbarActions, toolbar, columnOptions, onUpdate, renderCell, icons, empty,
        variant, rounded, shadow, density, bordered, hoverable, fullHeight, className, ...rest
    } = props;
    const { config, t } = useNeuraKit();
    const [, redraw] = useReducer((n: number) => n + 1, 0);
    const latest = useRef<TableModelOptions>(props);
    latest.current = { data: given, onRequest, load, defaultRequest, loading, onError, perPage, selected, defaultSelected, onSelectedChange, onBulkAction, onUpdate };
    const held = useRef<TableModel | null>(null);
    held.current ??= tableModel(() => latest.current, redraw);
    const model = held.current;
    model.take(given);

    useEffect(() => {
        const again = () => model.refresh();
        model.start();
        // Livewire's table answers this event (#[On('table-refresh')]).
        window.addEventListener('table-refresh', again);

        return () => {
            model.stop();
            window.removeEventListener('table-refresh', again);
        };
    }, [model]);
    const size = useRef(perPage);
    useEffect(() => {
        if (size.current === perPage) return;
        size.current = perPage;
        if (perPage !== undefined) model.setPerPage(perPage);
    }, [model, perPage]);

    const look = useMemo(() => tableLook({ variant, rounded, shadow, density, bordered, hoverable, fullHeight }, config), [variant, rounded, shadow, density, bordered, hoverable, fullHeight, config]);
    const options = useSame(columnOptions);
    const place = useSame(actionsColumn);
    const { data } = model;
    const known = useSame(data?.columns);
    const acts = !!actions?.length;
    const updates = !!onUpdate;
    const all = useMemo(() => {
        const columns = viewColumns(known ?? [], options, acts ? { key: place?.key ?? 'actions', label: place?.label ?? 'Actions', width: place?.width } : null);

        return updates ? columns : columns.map((column) => (column.editor ? { ...column, editor: null } : column));
    }, [known, options, place, acts, updates]);
    const drawn = useRef<TableViewColumn[]>([]);
    const now = model.columns(all);
    if (!sameList(drawn.current, now)) drawn.current = now;
    const columns = drawn.current;

    const bulk = (bulkActions ?? []).filter((action) => holds(action.visible));
    const hasBulk = !!bulkActions?.length;
    const ticking = hasBulk || selected !== undefined || defaultSelected !== undefined || onSelectedChange !== undefined;
    const isTicked = model.ticks();
    const { count, total } = model;
    const rows = data?.rows ?? [];

    return (
        <div {...rest} ref={ref} className={[look.wrapper, className].filter(Boolean).join(' ')}>
            <Toolbar model={model} all={all} look={look} actions={toolbarActions} extra={toolbar} />

            <div className={look.scroll}>
                <table className={look.table} aria-busy={model.loading || undefined}>
                    <Head model={model} columns={columns} look={look} box={ticking && total > 0} />
                    <tbody>
                        {rows.map((row) => (
                            <Row
                                key={row.key}
                                row={row}
                                columns={columns}
                                widths={model.widths}
                                look={look}
                                model={model}
                                box={ticking}
                                ticked={ticking && isTicked(row.key)}
                                actions={actions}
                                renderCell={renderCell}
                                icons={icons}
                            />
                        ))}
                        {data && rows.length === 0 && (
                            <tr>
                                <td colSpan={columns.length + (ticking ? 1 : 0)}>
                                    <div className="nk-table-empty">
                                        <div className="nk-table-empty-mark">
                                            <OutlineIcon name={isNarrowed(model.state) ? 'magnifying-glass' : 'inbox'} className="size-5" data-slot="icon" />
                                        </div>
                                        <div className="nk-table-empty-text">{isEmptyState(empty) ? <EmptyState {...empty} /> : (empty ?? t('noResultsFound'))}</div>
                                        {model.asks && isNarrowed(model.state) && (
                                            <Button variant="outline" size="sm" className={TABLE_CLASSES.emptyClear} loading={model.runs('clear')} onClick={model.clear}>
                                                {t('clearFilters')}
                                            </Button>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {total > 0 && (
                <div className={look.footer}>
                    <Foot model={model} {...data!.pagination} />
                </div>
            )}

            {ticking && count > 0 && (bulk.length > 0 || !hasBulk) && <BulkBar model={model} actions={bulk} count={count} total={total} />}
        </div>
    );
});

/** EmptyState::render(). */
function EmptyState({ title, message, description, action }: TableEmpty) {
    return (
        <div className={TABLE_CLASSES.emptyBox}>
            {title ? <h3 className={TABLE_CLASSES.emptyTitle}>{title}</h3> : null}
            <p className={TABLE_CLASSES.emptyText}>{message ?? description ?? 'No results found.'}</p>
            {action?.label && action.onClick ? <Button onClick={() => void action.onClick!()}>{action.label}</Button> : action?.label && action.href ? <Button href={safeUrl(action.href)}>{action.label}</Button> : null}
        </div>
    );
}

// ---- The toolbar (parts/toolbar.blade.php) --------------------------------------------------

interface ToolbarProps {
    model: TableModel;
    all: TableViewColumn[];
    look: TableLookClasses;
    actions?: TableToolbarAction[];
    extra?: ReactNode;
}

function Toolbar({ model, all, look, actions = [], extra }: ToolbarProps) {
    const { t } = useNeuraKit();
    const ask = useConfirm();
    const field = useRef<HTMLInputElement>(null);
    const searched = model.asks && all.some((column) => column.searchable);
    const filtered = model.asks ? all.filter((column) => column.filter) : [];
    const active = model.asks ? activeFilters(model.state) : 0;

    return (
        <div className={look.toolbar}>
            {searched && (
                <label className="nk-table-search">
                    <OutlineIcon name="magnifying-glass" className={TABLE_CLASSES.searchIcon} data-slot="icon" />
                    <input ref={field} type="text" placeholder={`${t('search')}...`} aria-label={t('search')} value={model.search} onChange={(event) => model.type(event.target.value)} />
                    {model.search !== '' && (
                        <button
                            type="button"
                            className={TABLE_CLASSES.searchClear}
                            aria-label={t('clearSearch')}
                            onClick={() => {
                                model.clearSearch();
                                field.current?.focus();
                            }}
                        >
                            <OutlineIcon name="x-mark" className="size-3.5" data-slot="icon" />
                        </button>
                    )}
                </label>
            )}

            <div className="nk-table-tools">
                {filtered.length > 0 && (
                    <Dropdown
                        position="bottom-end"
                        menuProps={{ className: TABLE_CLASSES.filterMenu }}
                        button={
                            <button type="button" className="nk-table-tool" aria-label={t('filters')}>
                                <OutlineIcon name="funnel" className="size-4" data-slot="icon" />
                                <span className="nk-table-tool-word">{t('filters')}</span>
                                {active > 0 && <span className="nk-table-filtercount">{active}</span>}
                            </button>
                        }
                    >
                        <div className={TABLE_CLASSES.filterList}>
                            {filtered.map((column) => (
                                <div key={column.key} className={TABLE_CLASSES.filterItem}>
                                    <span className="nk-table-filterlabel">{column.label}</span>
                                    <FilterField model={model} column={column} />
                                </div>
                            ))}
                            {active > 0 && (
                                <Button variant="ghost" size="sm" className={TABLE_CLASSES.wide} loading={model.runs('clear')} onClick={model.clear}>
                                    {t('clearFilters')}
                                </Button>
                            )}
                        </div>
                    </Dropdown>
                )}

                {all.length > 1 && (
                    <Dropdown
                        position="bottom-end"
                        button={
                            <button type="button" className="nk-table-tool" aria-label={t('columns')}>
                                <OutlineIcon name="view-columns" className="size-4" data-slot="icon" />
                                <span className="nk-table-tool-word">{t('columns')}</span>
                            </button>
                        }
                    >
                        {all.map((column) => (
                            <DropdownItem key={column.key} className={TABLE_CLASSES.columnItem} role="none" tabIndex={undefined}>
                                <Checkbox size="sm" label={column.label} checked={model.isShown(column)} onChange={(on) => model.showColumn(column.key, on)} />
                            </DropdownItem>
                        ))}
                    </Dropdown>
                )}

                {actions.map((action) => (holds(action.visible) ? <ToolbarButton key={actionKey(action)} action={action} model={model} ask={ask} /> : null))}
                {extra}
            </div>

            {/* What is filtered, each with its own way out. */}
            {active > 0 && (
                <div className="nk-table-chips">
                    {filterChips(filtered, model.state, t).map((chip) => (
                        <span key={chip.key} className="nk-table-filterchip">
                            <span className="nk-table-filterchip-name">{chip.label}</span>
                            <span className="truncate">{chip.text}</span>
                            <button type="button" aria-label={t('removeFilter', { name: chip.label })} onClick={() => model.setFilter(chip.key, null)}>
                                <MicroIcon name="x-mark" className="size-3" data-slot="icon" />
                            </button>
                        </span>
                    ))}
                    <button type="button" className="nk-table-clear" onClick={model.clear}>
                        {t('clearFilters')}
                    </button>
                </div>
            )}

            <Progress on={model.loading} />
        </div>
    );
}

/** The line that runs along the head of the table while an answer takes its time. */
function Progress({ on }: { on: boolean }) {
    const [late, setLate] = useState(false);
    useEffect(() => {
        if (!on) return undefined;
        const timer = setTimeout(() => setLate(true), LOADING_DELAY);

        return () => {
            clearTimeout(timer);
            setLate(false);
        };
    }, [on]);

    return <span className="nk-table-progress" style={{ display: late ? 'inline-block' : 'none' }} aria-hidden="true" />;
}

/**
 * parts/bulk-banner.blade.php: the rows ticked, and what can be done with them, over the foot of
 * the table, and of the window while the table goes on under it.
 */
function BulkBar({ model, actions, count, total }: { model: TableModel; actions: TableBulkAction[]; count: number; total: number }) {
    const { t } = useNeuraKit();
    const ask = useConfirm();
    const { shown, menu } = splitBulk(actions);
    const run = (action: TableBulkAction) => void ask(action).then((yes) => (yes ? model.bulk(actionKey(action)) : undefined));

    return (
        <div className="nk-table-bar-place">
            <div className="nk-table-bar" role="toolbar" aria-label={t('bulkActions')}>
                <span className="nk-table-bar-count" role="status">
                    {model.all ? t('allRowsSelected', { count: total }) : `${count} ${count === 1 ? t('rowSelected') : t('rowsSelected')}`}
                </span>

                {!model.all && count < total && model.pageTicked && (
                    <button type="button" className="nk-table-clear" onClick={model.tickAll}>
                        {t('selectAllRows', { count: total })}
                    </button>
                )}

                {actions.length > 0 && <span className="nk-table-bar-rule" />}

                {shown.map((action) => (
                    <button key={actionKey(action)} type="button" className="nk-table-bar-action" data-tone={bulkTone(action.variant)} disabled={model.runs('bulk')} onClick={() => run(action)}>
                        {withIcon(action.icon, 'size-4', 'icon')}
                        <span>{action.label}</span>
                    </button>
                ))}

                {menu.length > 0 && (
                    <Dropdown
                        position="top-end"
                        button={
                            <button type="button" className="nk-table-iconbtn" aria-label={t('bulkActions')}>
                                <OutlineIcon name="ellipsis-horizontal" className="size-4" data-slot="icon" />
                            </button>
                        }
                    >
                        {menu.map((action) => (
                            <DropdownItem key={actionKey(action)} variant={bulkTone(action.variant) === 'danger' ? 'danger' : 'soft'} icon={action.icon} onClick={() => run(action)}>
                                {action.label}
                            </DropdownItem>
                        ))}
                    </Dropdown>
                )}

                <button type="button" className="nk-table-iconbtn" aria-label={t('deselectAll')} onClick={model.untickAll}>
                    <OutlineIcon name="x-mark" className="size-4" data-slot="icon" />
                </button>
            </div>
        </div>
    );
}

/** One filter's field (parts/filter-input.blade.php). */
function FilterField({ model, column }: { model: TableModel; column: TableViewColumn }) {
    const { t } = useNeuraKit();
    const { type } = column.filter!;
    const name = `filters.${column.key}`;
    const value = model.filter(column.key);

    if (type === 'select' || type === 'boolean') {
        const choices = filterChoices(column.filter!, t);
        if (choices.length === 0) return null;

        return (
            <Select name={name} placeholder={`${t('select')} ${column.label}`} clearable size="md" value={value} onChange={(next) => model.setFilter(column.key, next === null ? null : String(next))}>
                <SelectOption value="">{t('all')}</SelectOption>
                {choices.map((choice) => (
                    <SelectOption key={choice.value} value={choice.value}>
                        {choice.label}
                    </SelectOption>
                ))}
            </Select>
        );
    }

    return <Input type={type === 'date' ? 'date' : 'text'} name={name} placeholder={`${t('filter')} ${column.label}`} size="md" value={value ?? ''} onChange={(event) => model.setFilter(column.key, event.target.value, type === 'date' ? DATE_DELAY : SEARCH_DELAY)} />;
}

type Ask = ReturnType<typeof useConfirm>;

/** A press that asks, runs and shows itself running until it is done. */
function useAct(model: TableModel, ask: Ask, action: TableActionBase<ReactNode>, run: () => unknown): { busy: boolean; press: () => void } {
    const [busy, setBusy] = useState(false);
    const on = useRef(false);

    return {
        busy,
        press: () => {
            if (on.current) return;
            on.current = true;
            void ask(action)
                .then((yes) =>
                    yes
                        ? model.act(null, () => {
                              const answer = run();
                              if (typeof (answer as PromiseLike<unknown> | null)?.then === 'function') setBusy(true);

                              return answer;
                          })
                        : false,
                )
                .finally(() => {
                    on.current = false;
                    setBusy(false);
                });
        },
    };
}

/** parts/action.blade.php. */
function ToolbarButton({ action, model, ask }: { action: TableToolbarAction; model: TableModel; ask: Ask }) {
    const variant = action.variant ?? 'primary';
    const { busy, press } = useAct(model, ask, action, () => action.onClick?.());

    return (
        <Button variant={variant} size={action.size ?? 'sm'} icon={action.icon} iconClasses={toolbarIconClass(variant)} href={action.onClick ? undefined : safeUrl(action.href)} loading={busy} onClick={action.onClick ? press : undefined}>
            {action.label}
        </Button>
    );
}

// ---- The header (parts/header.blade.php) ----------------------------------------------------

function Head({ model, columns, look, box }: { model: TableModel; columns: TableViewColumn[]; look: TableLookClasses; box: boolean }) {
    const { t } = useNeuraKit();
    const { state, widths } = model;
    const drag = useRef<(() => void) | null>(null);
    /** The click a browser sends once the edge is let go, over the header: no sort. */
    const dragged = useRef(false);
    useEffect(() => () => drag.current?.(), []);

    const grab = (event: ReactPointerEvent<HTMLDivElement>, column: TableViewColumn) => {
        if (event.button !== 0) return;
        event.preventDefault();
        event.stopPropagation();
        drag.current?.();
        dragged.current = true;
        drag.current = dragColumn(event.currentTarget, event.clientX, column.minWidth ?? 50, (width) => model.resize(column.key, width), () => {
            drag.current = null;
            setTimeout(() => (dragged.current = false));
        });
    };

    return (
        <thead className="sticky top-0 z-10">
            <tr className="border-b border-separator">
                {box && (
                    <th scope="col" className={`${TABLE_CLASSES.headBox} ${look.head}`}>
                        <Checkbox size="sm" controlLabel={t('selectAll')} checked={model.pageTicked} onChange={model.tickPage} />
                    </th>
                )}
                {columns.map((column, index) => {
                    const sortable = column.sortable && model.asks;
                    const on = state.sort === column.key;
                    const down = state.direction === 'desc';
                    const sort = () => {
                        if (!dragged.current) model.sort(column.key);
                    };

                    return (
                        <th
                            key={column.key}
                            scope="col"
                            className={thClass(look, sortable)}
                            style={widthStyle(columnWidth(column, widths))}
                            {...(sortable ? { onClick: sort, onKeyDown: (event) => onEnterOrSpace(event, sort), tabIndex: 0, 'aria-sort': on ? (down ? 'descending' : 'ascending') : 'none' } : {})}
                        >
                            <div className="flex items-center gap-1">
                                <span className={column.type === 'actions' ? 'sr-only' : undefined}>{column.label}</span>
                                {sortable && <OutlineIcon name="chevron-up" className={sortIconClass(on, down)} data-slot="icon" />}
                            </div>
                            {column.resizable && index < columns.length - 1 && <div className="nk-table-resize" onPointerDown={(event) => grab(event, column)} />}
                        </th>
                    );
                })}
            </tr>
        </thead>
    );
}

// ---- The rows (parts/row.blade.php, parts/cell.blade.php) -----------------------------------

interface RowProps {
    row: TableRow;
    columns: TableViewColumn[];
    widths: Record<string, number>;
    look: TableLookClasses;
    model: TableModel;
    box: boolean;
    ticked: boolean;
    actions?: TableAction[];
    renderCell?: Record<string, TableCellRenderer>;
    icons?: TableIcons;
}

/** One row. Drawn again only when what it shows changes: a tick draws its own row, not the page's hundred. */
const Row = memo(function Row({ row, columns, widths, look, model, box, ticked, actions, renderCell, icons }: RowProps) {
    const { t } = useNeuraKit();

    return (
        <tr className={ticked ? `${look.row} is-selected` : look.row}>
            {box && (
                <td className={TABLE_CLASSES.rowBox}>
                    <CheckboxGroup value={ticked ? [row.key] : []} onChange={(keys) => model.tick(row.key, keys.length > 0)}>
                        <Checkbox value={row.key} size="sm" controlLabel={`${t('select')} ${rowName(row, columns)}`} />
                    </CheckboxGroup>
                </td>
            )}
            {columns.map((column, index) => {
                const own = renderCell && Object.prototype.hasOwnProperty.call(renderCell, column.key) ? renderCell[column.key] : undefined;
                const cell = row.cells[column.key];
                const content =
                    column.type === 'actions' ? <RowActions row={row} actions={actions ?? []} model={model} /> : own ? own(cell, row, column as TableColumn) : cell ? <Cell cell={cell} column={column} icons={icons} /> : null;

                return (
                    <td key={column.key} className={tdClass(look, column.editor !== null)} data-lead={index === 0 ? '' : undefined} style={widthStyle(columnWidth(column, widths))}>
                        {column.editor ? <EditedCell row={row} column={column} look={look} model={model}>{content}</EditedCell> : content}
                    </td>
                );
            })}
        </tr>
    );
});

const Pencil = () => <MicroIcon name="pencil-square" className={TABLE_CLASSES.pencil} data-slot="icon" />;

/** A cell changed in place: a click, or Enter, opens its field; Enter or leaving it saves, Escape does not. */
function EditedCell({ row, column, look, model, children }: { row: TableRow; column: TableViewColumn; look: TableLookClasses; model: TableModel; children: ReactNode }) {
    const { type, options } = column.editor!;
    const cell = row.cells[column.key];
    const [draft, setDraft] = useState<string | null>(null);
    const original = useRef('');
    const editing = useRef(false);
    const field = useRef<HTMLInputElement & HTMLTextAreaElement & HTMLSelectElement>(null);
    const view = useRef<HTMLDivElement>(null);
    const back = useRef(false);
    const open = draft !== null;
    useEffect(() => {
        if (open) {
            field.current?.focus();
            field.current?.select?.();
        } else if (back.current) view.current?.focus();
        back.current = false;
    }, [open]);

    if (type === 'boolean') {
        const flip = () => void model.update(row.key, column.key, !cell?.value);

        return (
            <div className={switchedCellClass(look)} tabIndex={0} onClick={flip} onKeyDown={(event) => onEnterOrSpace(event, flip)}>
                {children}
                <Pencil />
            </div>
        );
    }

    const start = () => {
        original.current = editorDraft(cell, type);
        editing.current = true;
        setDraft(original.current);
    };
    const leave = (keyboard: boolean) => {
        editing.current = false;
        back.current = keyboard;
        setDraft(null);
    };
    const save = (value: string, keyboard = false) => {
        if (!editing.current) return;
        leave(keyboard);
        if (value !== original.current) void model.update(row.key, column.key, value);
    };
    const shared = {
        ref: field,
        className: type === 'textarea' ? 'nk-table-editor resize-none' : 'nk-table-editor',
        'aria-label': column.label,
        value: draft ?? '',
        onBlur: () => save(draft ?? ''),
        onKeyDown: (event: { key: string; preventDefault: () => void; stopPropagation: () => void }) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                leave(true);
            } else if (event.key === 'Enter' && type !== 'textarea' && type !== 'select') {
                event.preventDefault();
                save(draft ?? '', true);
            }
        },
    };

    return (
        <div>
            <div ref={view} className={editedCellClass(look)} style={open ? { display: 'none' } : undefined} tabIndex={0} onClick={start} onKeyDown={(event) => onEnterOrSpace(event, start)}>
                {children}
                <Pencil />
            </div>
            <div className={TABLE_CLASSES.editor} style={open ? undefined : { display: 'none' }}>
                {type === 'select' ? (
                    <select {...shared} onChange={(event) => save(event.target.value, true)}>
                        {options.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </select>
                ) : type === 'textarea' ? (
                    <textarea {...shared} rows={2} onChange={(event) => setDraft(event.target.value)} />
                ) : (
                    <input {...shared} type={type === 'number' || type === 'date' ? type : 'text'} onChange={(event) => setDraft(event.target.value)} />
                )}
            </div>
        </div>
    );
}

/** What a cell shows, by its column's type (table/columns/*.blade.php). */
function Cell({ cell, column, icons }: { cell: TableCell; column: TableViewColumn; icons?: TableIcons }): ReactElement {
    switch (column.type) {
        case 'date':
            return <div className="nk-table-muted">{cell.text ?? DASH}</div>;
        case 'human-diff':
            return <div className="nk-table-muted">{cell.text ?? <span className="nk-table-dash">{DASH}</span>}</div>;
        case 'boolean':
            return (
                <div className="flex items-center">
                    <div className={cell.value ? CELL_CLASSES.yes : CELL_CLASSES.no}>
                        <MicroIcon name={cell.value ? 'check' : 'x-mark'} className={cell.value ? CELL_CLASSES.yesIcon : CELL_CLASSES.noIcon} data-slot="icon" />
                    </div>
                </div>
            );
        case 'badge': {
            const look = badgeCell(cell.color);

            return (
                <div className="flex items-center">
                    <span className={look.badge}>
                        {column.options.dot !== false && <span className={look.dot} />}
                        {cell.icon ? badgeIcon(cell.icon, icons) : null}
                        {cell.text}
                    </span>
                </div>
            );
        }
        case 'status':
            return (
                <div className="nk-table-status">
                    <span className={statusDot(cell.color)} />
                    <span>{cell.text}</span>
                </div>
            );
        case 'relation':
            return <div className={CELL_CLASSES.relation}>{relationText(cell) ?? <span className={CELL_CLASSES.noRelation}>{DASH}</span>}</div>;
        case 'link':
            return (
                <div>
                    <a href={linkOf(cell)} target={cell.target ?? '_self'} className={CELL_CLASSES.link}>
                        {cell.text}
                    </a>
                </div>
            );
        case 'image':
            return <ImageCell cell={cell} options={column.options} />;
        case 'color':
            return (
                <div className="flex items-center gap-2">
                    <div className={CELL_CLASSES.color} style={{ backgroundColor: colorOf(cell) }} />
                    <span className={CELL_CLASSES.colorName}>{colorOf(cell)}</span>
                </div>
            );
        case 'array': {
            const tags = tagsOf(cell);

            return (
                <div className="flex flex-wrap gap-1">
                    {tags.map((tag, index) => (
                        <span key={index} className={CELL_CLASSES.tag}>
                            {tag}
                        </span>
                    ))}
                    {tags.length === 0 && <span className={CELL_CLASSES.noRelation}>{DASH}</span>}
                </div>
            );
        }
        default:
            return <TextCell cell={cell} column={column} />;
    }
}

/** The app's icon under the name the server gives, with the view's size. */
function badgeIcon(name: string, icons: TableIcons | undefined): ReactNode {
    const icon = typeof icons === 'function' ? icons(name) : icons && Object.prototype.hasOwnProperty.call(icons, name) ? icons[name] : null;
    if (!filled(icon)) return null;

    return isValidElement<{ className?: string }>(icon) ? cloneElement(icon, { className: ['size-3', icon.props.className].filter(Boolean).join(' ') }) : <span className="size-3">{icon}</span>;
}

/** columns/column.blade.php. */
function TextCell({ cell, column }: { cell: TableCell; column: TableViewColumn }) {
    const { text, placeholder, maxWidth } = textCell(cell, column);

    return (
        <div className={alignClass(column.align)}>
            {text === null ? (
                placeholder !== null ? <span className="nk-table-muted">{placeholder}</span> : <span className="nk-table-dash">{DASH}</span>
            ) : (
                <div className={CELL_CLASSES.value}>
                    <span className={maxWidth ? 'nk-table-value truncate' : 'nk-table-value'} style={maxWidth ? { maxWidth } : undefined} title={maxWidth ? text : undefined}>
                        {text}
                    </span>
                    {column.copyable && <CopyButton text={text} />}
                </div>
            )}
        </div>
    );
}

function CopyButton({ text }: { text: string }) {
    const { t } = useNeuraKit();
    const [copied, setCopied] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const alive = useRef(false);
    useEffect(() => {
        alive.current = true;

        return () => {
            alive.current = false;
            clearTimeout(timer.current);
        };
    }, []);
    const copy = async (event: ReactMouseEvent<HTMLButtonElement>) => {
        event.stopPropagation();
        if (!(await copyText(text, event.currentTarget)) || !alive.current) return;
        setCopied(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopied(false), COPIED_FOR);
    };

    return (
        <button type="button" className={CELL_CLASSES.copy} aria-label={copied ? t('copied') : t('copyToClipboard')} onClick={(event) => void copy(event)} onKeyDown={(event) => event.stopPropagation()}>
            <OutlineIcon name={copied ? 'check' : 'clipboard-document'} className={copied ? CELL_CLASSES.copiedIcon : CELL_CLASSES.copyIcon} data-slot="icon" />
        </button>
    );
}

/** columns/image.blade.php: a picture, or an avatar with its name. */
function ImageCell({ cell, options }: { cell: TableCell; options: TableColumnOptions }) {
    const { src, alt, width, height, className, emptyClass } = imageCell(cell, options);

    if (cell.avatar) {
        return (
            <div className={CELL_CLASSES.avatar}>
                <Avatar src={src} name={alt || undefined} alt={alt} size="sm" circle color="auto" />
                {alt.trim() !== '' && <span className={CELL_CLASSES.avatarName}>{alt}</span>}
            </div>
        );
    }

    return (
        <div className="flex items-center">
            {src ? (
                <img src={src} alt={alt} width={width} height={height} loading="lazy" className={className} />
            ) : (
                <div className={emptyClass} style={{ width: `${width}px`, height: `${height}px` }}>
                    <OutlineIcon name="photo" className="size-4" data-slot="icon" />
                </div>
            )}
        </div>
    );
}

// ---- The row actions (columns/actions.blade.php) --------------------------------------------

function RowActions({ row, actions, model }: { row: TableRow; actions: TableAction[]; model: TableModel }) {
    const ask = useConfirm();

    return (
        <div className="nk-table-actions">
            {actions.map((action) => {
                if (!holds(action.visible, row) || (action.href === undefined && !action.onClick)) return null;
                const key = actionKey(action);
                const tooltip = forRow(action.tooltip, row);
                const button = <RowAction key={key} row={row} action={action} model={model} ask={ask} />;

                return tooltip ? (
                    <Popover key={key} onHover variant="tooltip" size="xs">
                        <PopoverTrigger>{button}</PopoverTrigger>
                        <PopoverOverlay className="whitespace-nowrap">
                            <div className="px-2 py-1 text-xs">{tooltip}</div>
                        </PopoverOverlay>
                    </Popover>
                ) : (
                    button
                );
            })}
        </div>
    );
}

function RowAction({ row, action, model, ask }: { row: TableRow; action: TableAction; model: TableModel; ask: Ask }) {
    const enabled = holds(action.enabled, row);
    const { busy, press } = useAct(model, ask, action, () => action.onClick?.(row.key, row));

    if (action.href !== undefined) {
        return (
            <a href={enabled ? safeUrl(forRow(action.href, row)) : undefined} className={enabled ? CELL_CLASSES.action : `${CELL_CLASSES.action} ${CELL_CLASSES.actionOff}`} aria-label={action.label} aria-disabled={enabled ? undefined : 'true'}>
                {withIcon(action.icon, 'size-3.5', 'icon')}
            </a>
        );
    }

    return <Button variant={action.variant ?? 'ghost'} size={action.size ?? 'sm'} icon={action.icon} className="nk-table-action" data-tone={rowActionTone(action.variant)} aria-label={action.label} disabled={!enabled} loading={busy} onClick={press} />;
}

// ---- The pages (parts/pagination.blade.php) -------------------------------------------------

function Foot({ model, page, lastPage, total, from, to }: { model: TableModel } & TableResponse['pagination']) {
    const { t } = useNeuraKit();
    const pages = hasPages({ page, lastPage });
    const previous = () => model.goTo(page - 1, 'previous');
    const next = () => model.goTo(page + 1, 'next');

    return (
        <nav role="navigation" aria-label={t('paginationNavigation')} className="nk-table-foot">
            <p className="nk-table-meta">
                {pages ? (
                    <>
                        <strong>{from ? `${from}–${to}` : 0}</strong>
                        {` ${t('of')} `}
                        <strong>{total}</strong>
                    </>
                ) : (
                    <>
                        <strong>{total}</strong>
                        {` ${t(total === 1 ? 'result' : 'results')}`}
                    </>
                )}
            </p>

            {/* Livewire holds a button while its own move is asked for, and the pages' numbers together. */}
            {pages && model.asks && (
                <div className={TABLE_CLASSES.pages}>
                    <button type="button" disabled={page <= 1 || model.runs('previous')} className="nk-table-iconbtn" aria-label={t('previousPage')} onClick={previous}>
                        <ChevronMiniIcon to="left" className={TABLE_CLASSES.pageIcon} data-slot="icon" />
                    </button>

                    {/* Narrow: where one is, without every page. */}
                    <span className={TABLE_CLASSES.pageNarrow}>{`${page} / ${lastPage}`}</span>

                    <span className={TABLE_CLASSES.pageNumbers}>
                        {pageWindow(lastPage, page).map((item, index) =>
                            item === '...' ? (
                                <span key={`gap-${index}`} className="nk-table-page is-gap">
                                    ...
                                </span>
                            ) : item === page ? (
                                <button key={item} type="button" disabled className="nk-table-page is-current" aria-current="page">
                                    {item}
                                </button>
                            ) : (
                                <button key={item} type="button" disabled={model.runs('page')} className="nk-table-page" onClick={() => model.goTo(item, 'page')}>
                                    {item}
                                </button>
                            ),
                        )}
                    </span>

                    <button type="button" disabled={page >= lastPage || model.runs('next')} className="nk-table-iconbtn" aria-label={t('nextPage')} onClick={next}>
                        <ChevronMiniIcon to="right" className={TABLE_CLASSES.pageIcon} data-slot="icon" />
                    </button>
                </div>
            )}
        </nav>
    );
}
