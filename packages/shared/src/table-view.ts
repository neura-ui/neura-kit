import { tableStyles, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { phpJson } from './groups';
import { nextSort, tableQuery, type TableCell, type TableCellType, type TableColumn, type TableFilterValue, type TableRequest, type TableResponse, type TableRow, type TableState } from './table';
import { cx, phpTruthy } from './utils';

/**
 * The table React and Vue draw from the JSON of TableData (./table.ts holds that contract):
 * what the Livewire table does (packages/laravel/src/Components/Atoms/Table.php) and what its views work out
 * in PHP (packages/laravel/resources/views/neura/table). The rows come from a server, sorted, searched and
 * filtered there: here is only what is asked of it, and what is ticked, hidden or resized.
 */

// ---- What the app gives ------------------------------------------------------------------

/** How a cell is edited: Column::editable(). */
export type TableEditorType = 'text' | 'number' | 'date' | 'select' | 'textarea' | 'boolean';

export interface TableEditor {
    type?: TableEditorType;
    /** A select's choices: value to label, as Column::editable('select', [...]) takes them, or a list. */
    options?: Record<string, string> | Array<{ value: string; label: string }>;
}

/** What a column can do that the JSON does not say, by its key. */
export interface TableColumnOptions {
    /** Edited in place: `true` (by the column's type), a type, or a type and its choices. */
    editable?: boolean | TableEditorType | TableEditor;
    /** Its right edge can be dragged; never the last column's. */
    resizable?: boolean;
    /** A badge's dot; shown unless false. */
    dot?: boolean;
    /** An image's size in px (32) and corners (`true`: a medium radius; `full`; `false`: none). */
    imageWidth?: number;
    imageHeight?: number;
    imageRounded?: boolean | 'full';
}

/** What is asked before an action runs. A text alone is the title. */
export interface TableConfirm {
    title?: string;
    message?: string;
    confirmText?: string;
    cancelText?: string;
    type?: 'info' | 'success' | 'warning' | 'danger';
}

/**
 * An action, after Action.php's fields, with functions for its wireClick, route and params;
 * `confirm` and `enabled` are what columns/actions.blade.php reads. `Node` is the framework's icon.
 */
export interface TableActionBase<Node> {
    label: string;
    /** Which one it is; from the label otherwise ("Send mail" is send_mail). */
    key?: string;
    icon?: Node;
    /** A button's look; `danger` (danger-soft, danger-ghost) draws a bulk action in red. */
    variant?: string;
    size?: string;
    /** Asked first: the kit's dialog under a DialogProvider, else the browser's own. */
    confirm?: string | TableConfirm;
}

/** An action of each row: a link (`href`) or a button (`onClick`); with neither it is not drawn. */
export interface TableRowActionBase<Node> extends TableActionBase<Node> {
    href?: string | ((row: TableRow) => string);
    /** A promise holds the table loading; with `load`, the page is asked for again once it is done. */
    onClick?: (rowKey: string, row: TableRow) => unknown;
    tooltip?: string | null | ((row: TableRow) => string | null | undefined);
    visible?: boolean | ((row: TableRow) => boolean);
    enabled?: boolean | ((row: TableRow) => boolean);
}

/** An action on the rows ticked, in the bar that comes with them; `onBulkAction` hears it. */
export interface TableBulkActionBase<Node> extends TableActionBase<Node> {
    visible?: boolean | (() => boolean);
}

/** A button of the toolbar (Table::actions()). */
export interface TableToolbarActionBase<Node> extends TableActionBase<Node> {
    href?: string;
    onClick?: () => unknown;
    visible?: boolean | (() => boolean);
}

/** The rows a bulk action is meant for. */
export interface TableBulkRows {
    /** The keys ticked. With `all`, those the browser has seen: every row of `state` is meant. */
    keys: string[];
    all: boolean;
    /** The search, filters and sort of the rows shown, for the server to find them again. */
    state: TableState;
}

/** What an empty table says: EmptyState.php. */
export interface TableEmptyBase {
    title?: string;
    message?: string;
    description?: string;
    action?: { label: string; href?: string; onClick?: () => unknown };
}

// ---- The look (Table::getTableStyles() and what table/index.blade.php makes of it) --------

export interface TableLookProps {
    variant?: string;
    rounded?: string;
    shadow?: string;
    density?: string;
    bordered?: boolean;
    hoverable?: boolean;
    fullHeight?: boolean;
}

export interface TableLookClasses {
    wrapper: string;
    toolbar: string;
    scroll: string;
    table: string;
    /** The header cells' ground. */
    head: string;
    th: string;
    td: string;
    row: string;
    footer: string;
}

export function tableLook({ bordered = true, hoverable = true, fullHeight = false, ...look }: TableLookProps, config: NeuraKitStyleConfig = {}): TableLookClasses {
    const { variant, rounded, shadow, density } = tableStyles(look, config);
    const bare = !bordered && '!border-transparent';
    const row = hoverable ? variant.row : variant.row.split(' ').filter((name) => !name.startsWith('hover:')).join(' ');

    return {
        wrapper: cx('nk-table w-full', fullHeight && 'flex flex-col h-full', variant.wrapper, !bordered && '!border-transparent !ring-0', rounded.wrapper, shadow),
        toolbar: cx('relative z-20 flex flex-wrap items-center gap-x-3 gap-y-2', density.toolbar, variant.toolbar, bare, rounded.toolbar),
        scroll: fullHeight ? 'flex-1 overflow-auto' : 'overflow-x-auto overflow-y-visible',
        table: cx('w-full', density.text, 'min-w-max'),
        head: variant.thead,
        th: density.th,
        td: density.td,
        row: cx('group last:border-b-0 transition-colors duration-fast ease-standard', row, bare),
        footer: cx(density.footer, variant.footer, bare, rounded.footer),
    };
}

export const thClass = (look: TableLookClasses, sortable: boolean) => cx(look.th, 'text-start font-medium whitespace-nowrap relative group select-none', look.head, sortable && 'cursor-pointer');
export const sortIconClass = (on: boolean, down: boolean) => cx('nk-table-sort', on && 'is-on', on && down && 'is-desc');
export const tdClass = (look: TableLookClasses, edited: boolean) => cx(edited ? 'p-0' : look.td, 'whitespace-nowrap');
export const switchedCellClass = (look: TableLookClasses) => cx(look.td, 'cursor-pointer select-none hover:bg-hover transition-colors flex items-center justify-between gap-2');
export const editedCellClass = (look: TableLookClasses) => cx(look.td, 'cursor-text rounded-sm hover:bg-hover transition-colors flex items-center justify-between gap-2');

export const TABLE_CLASSES = {
    searchIcon: 'size-4 shrink-0',
    searchClear: 'nk-table-iconbtn shrink-0',
    filterMenu: 'min-w-64!',
    filterList: 'grid gap-3 p-2',
    filterItem: 'grid gap-1.5',
    wide: 'w-full justify-center',
    columnItem: 'flex items-center gap-2',
    headBox: 'w-10 pl-3 pr-1 py-2',
    rowBox: 'pl-3 pr-1 py-1.5',
    pencil: 'size-3 shrink-0 text-fg-disabled opacity-0 group-hover:opacity-100 transition-opacity',
    editor: 'px-1.5 py-1',
    emptyBox: 'text-center py-8',
    emptyTitle: 'text-lg font-heading font-semibold text-neutral-900 dark:text-neutral-100 mb-2',
    emptyText: 'text-neutral-500 dark:text-neutral-400 mb-4',
    emptyClear: 'mt-3',
    pages: 'flex items-center gap-0.5',
    pageIcon: 'size-3.5 rtl:rotate-180',
    pageNarrow: 'nk-table-meta px-1.5 sm:hidden',
    pageNumbers: 'hidden items-center gap-0.5 sm:flex',
} as const;

/** What parts/action.blade.php gives a toolbar button's icon. */
export function toolbarIconClass(variant: string): string | undefined {
    if (variant === 'primary') return '!text-white dark:!text-neutral-900';
    if (variant === 'outline') return '!text-neutral-600 dark:!text-neutral-400';

    return undefined;
}

/** A bulk action in the bar of the ticked rows: red for the danger variants. */
export const bulkTone = (variant: string | undefined): 'danger' | 'default' => (variant === 'danger' || variant === 'danger-soft' || variant === 'danger-ghost' ? 'danger' : 'default');

/** Those the bar shows, three at most, and those its menu holds: past three, all but the first two. */
export const splitBulk = <Action>(actions: Action[]): { shown: Action[]; menu: Action[] } => (actions.length > 3 ? { shown: actions.slice(0, 2), menu: actions.slice(2) } : { shown: actions, menu: [] });

/** A row action's: red for what deletes, none else. */
export const rowActionTone = (variant: string | undefined): 'danger' | undefined => (variant?.startsWith('danger') ? 'danger' : undefined);

/** Action::getKey(). */
export const actionKey = (action: { key?: string; label: string }) => action.key ?? action.label.replaceAll(' ', '_').toLowerCase();

// ---- The cells (packages/laravel/resources/views/neura/table/columns) --------------------------------------

type Tone = 'green' | 'yellow' | 'orange' | 'red' | 'blue' | 'purple' | 'teal';

const TONES: Record<string, Tone> = { green: 'green', success: 'green', yellow: 'yellow', warning: 'yellow', orange: 'orange', red: 'red', danger: 'red', blue: 'blue', info: 'blue', purple: 'purple', teal: 'teal' };

const DOTS: Record<Tone, string> = {
    green: 'bg-emerald-500',
    yellow: 'bg-amber-500',
    orange: 'bg-orange-500',
    red: 'bg-red-500',
    blue: 'bg-blue-500',
    purple: 'bg-violet-500',
    teal: 'bg-teal-500',
};

const TEXTS: Record<Tone, string> = {
    green: 'text-emerald-700 dark:text-emerald-400',
    yellow: 'text-amber-700 dark:text-amber-400',
    orange: 'text-orange-700 dark:text-orange-400',
    red: 'text-red-700 dark:text-red-400',
    blue: 'text-blue-700 dark:text-blue-400',
    purple: 'text-violet-700 dark:text-violet-400',
    teal: 'text-teal-700 dark:text-teal-400',
};

const GROUNDS: Record<Tone, string> = {
    green: 'bg-emerald-50 dark:bg-emerald-500/10',
    yellow: 'bg-amber-50 dark:bg-amber-500/10',
    orange: 'bg-orange-50 dark:bg-orange-500/10',
    red: 'bg-red-50 dark:bg-red-500/10',
    blue: 'bg-blue-50 dark:bg-blue-500/10',
    purple: 'bg-violet-50 dark:bg-violet-500/10',
    teal: 'bg-teal-50 dark:bg-teal-500/10',
};

const NO_DOT = 'bg-neutral-400 dark:bg-neutral-500';

const tone = (color: string | undefined): Tone | undefined => (color !== undefined && Object.prototype.hasOwnProperty.call(TONES, color) ? TONES[color] : undefined);

/** columns/badge.blade.php: `primary` is blue there, and no colour of a status. */
export function badgeCell(color: string | undefined): { badge: string; dot: string } {
    const name = color === 'primary' ? 'blue' : tone(color);

    return {
        badge: cx('inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-xs font-medium leading-4 whitespace-nowrap select-none', name ? GROUNDS[name] : 'bg-neutral-100 dark:bg-white/[0.06]', name ? TEXTS[name] : 'text-neutral-600 dark:text-neutral-400'),
        dot: cx('size-1.5 rounded-full', name ? DOTS[name] : NO_DOT),
    };
}

const STATUS_DOTS: Record<Tone, string> = {
    green: 'text-emerald-500',
    yellow: 'text-amber-500',
    orange: 'text-orange-500',
    red: 'text-red-500',
    blue: 'text-blue-500',
    purple: 'text-violet-500',
    teal: 'text-teal-500',
};

/** columns/status.blade.php: the dot, its ring in the same colour. */
export function statusDot(color: string | undefined): string {
    const name = tone(color);

    return cx('nk-table-dot', name ? STATUS_DOTS[name] : 'text-neutral-400 dark:text-neutral-500');
}

/** columns/column.blade.php: the text's side. */
export const alignClass = (align: string | null | undefined) => (align === 'center' ? 'text-center' : align === 'end' || align === 'right' ? 'text-right' : 'text-left');

export const CELL_CLASSES = {
    value: 'inline-flex items-center gap-1.5 max-w-full',
    copy: 'shrink-0 opacity-0 group-hover:opacity-100 transition-opacity duration-fast ease-standard',
    copyIcon: 'size-3.5 text-fg-muted hover:text-fg transition-colors',
    copiedIcon: 'size-3.5 text-emerald-500',
    yes: 'size-5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center',
    yesIcon: 'size-3 text-emerald-600 dark:text-emerald-400',
    no: 'size-5 rounded-full bg-neutral-100 dark:bg-white/[0.06] flex items-center justify-center',
    noIcon: 'size-3 text-neutral-400 dark:text-neutral-500',
    relation: 'text-ui text-neutral-900 dark:text-neutral-100',
    noRelation: 'text-neutral-300 dark:text-neutral-600 text-xs',
    link: 'text-ui text-neutral-900 dark:text-neutral-100 hover:text-primary-600 dark:hover:text-primary-400 underline decoration-neutral-300 dark:decoration-neutral-600 underline-offset-2 hover:decoration-primary-400 dark:hover:decoration-primary-500 transition-colors',
    avatar: 'flex items-center gap-2.5 min-w-0',
    avatarName: 'truncate text-ui text-neutral-900 dark:text-neutral-100',
    noImage: 'bg-neutral-100 dark:bg-white/[0.06] flex items-center justify-center text-neutral-400 dark:text-neutral-500',
    color: 'size-5 rounded-md border border-neutral-200 dark:border-white/[0.1] shrink-0 shadow-xs',
    colorName: 'text-ui text-neutral-500 dark:text-neutral-400 font-mono',
    tag: 'inline-flex items-center px-1.5 py-0.5 rounded-md text-xs font-medium bg-neutral-100 dark:bg-white/[0.06] text-neutral-600 dark:text-neutral-400',
    action: 'nk-table-iconbtn',
    actionOff: 'pointer-events-none opacity-30',
} as const;

export const DASH = '—';

/** How long a copied text shows its check. */
export const COPIED_FOR = 1500;

export interface TextCellModel {
    /** What is printed; null for the placeholder, or the dash without one. */
    text: string | null;
    placeholder: string | null;
    /** A text cut short: how wide it may be, and all of it as its title. */
    maxWidth?: string;
}

export function textCell(cell: TableCell, column: Pick<TableColumn, 'placeholder' | 'truncate'>): TextCellModel {
    const text = cell.text === null || cell.text === undefined || cell.text === '' ? null : String(cell.text);

    return { text, placeholder: phpTruthy(column.placeholder) ? String(column.placeholder) : null, ...(text !== null && column.truncate !== null && column.truncate !== undefined ? { maxWidth: `${phpFloat(column.truncate * 0.55)}em` } : {}) };
}

/** A number as PHP prints a float: 14 digits at most, 27.5 for 27.500000000000004. */
const phpFloat = (value: number) => String(Number(value.toPrecision(14)));

/** What `@if ($displayValue)` prints in columns/relation.blade.php: neither '' nor '0'. */
export const relationText = (cell: TableCell) => (phpTruthy(cell.text) ? String(cell.text) : null);

/** columns/color.blade.php: a #rgb or #rrggbb colour, black otherwise. */
export function colorOf(cell: TableCell): string {
    const color = typeof cell.value === 'string' ? cell.value.trim() : '';
    const hex = color.startsWith('#') ? color : `#${color}`;

    return /^#(?:[0-9a-f]{6}|[0-9a-f]{3})$/i.test(hex) ? hex : '#000000';
}

/** columns/array.blade.php: each item as PHP prints it, a list or an object as JSON. */
export function tagsOf(cell: TableCell): string[] {
    const items = Array.isArray(cell.value) ? cell.value : cell.value !== null && typeof cell.value === 'object' ? Object.values(cell.value as object) : [];

    return items.map((item) => (item === null || item === undefined || item === false ? '' : item === true ? '1' : typeof item === 'object' ? phpJson(item) : String(item)));
}

const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const LINKS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

/**
 * An address a link may have: a page's, a mail's or a phone's; undefined for any other scheme
 * (`javascript:`, `data:`…), which a cell's value can hold. Read as a browser reads it, which
 * drops tabs and line ends inside an address and any control character before it.
 */
export function safeUrl(url: unknown): string | undefined {
    if (typeof url !== 'string') return undefined;
    const scheme = SCHEME.exec(bareUrl(url));

    return scheme && !LINKS.has(scheme[0].toLowerCase()) ? undefined : url;
}

/** The same for a picture, which may also be drawn from memory (`blob:`, `data:image/…`). */
export function safeImage(url: unknown): string | undefined {
    return typeof url === 'string' && /^(?:blob:|data:image\/)/i.test(bareUrl(url)) ? url : safeUrl(url);
}

// eslint-disable-next-line no-control-regex
const bareUrl = (url: string) => url.replace(/^[\u0000-\u0020]+/, '').replace(/[\t\n\r]/g, '');

/**
 * Where a link cell goes. A mail address and a phone number (an email() or phone() column) get
 * their scheme.
 */
export function linkOf(cell: TableCell): string | undefined {
    const url = cell.url ?? '';
    if (url !== '' && url !== '#' && !SCHEME.test(bareUrl(url)) && !url.includes('/')) {
        if (cell.linkType === 'email') return `mailto:${url.trim()}`;
        if (cell.linkType === 'phone') return `tel:${url.replace(/[^\d+*#]/g, '')}`;
    }

    return safeUrl(url);
}

export interface ImageCellModel {
    src: string | undefined;
    alt: string;
    width: number;
    height: number;
    /** On the picture. */
    className: string;
    /** On the box shown when there is none. */
    emptyClass: string;
}

export function imageCell(cell: TableCell, { imageWidth = 32, imageHeight = 32, imageRounded = true }: TableColumnOptions = {}): ImageCellModel {
    const corners = imageRounded === 'full' ? 'rounded-full' : imageRounded === true ? 'rounded-md' : '';
    const src = safeImage(cell.value);

    return { src: phpTruthy(src) ? src : undefined, alt: cell.alt ?? '', width: imageWidth, height: imageHeight, className: cx('object-cover', corners), emptyClass: cx(CELL_CLASSES.noImage, corners) };
}

// ---- The columns drawn --------------------------------------------------------------------

export interface TableViewColumn extends Omit<TableColumn, 'type'> {
    type: TableCellType | 'actions';
    /** How its cells are edited, or null. */
    editor: { type: TableEditorType; options: Array<{ value: string; label: string }> } | null;
    resizable: boolean;
    options: TableColumnOptions;
}

/** Column::editable(): `true` is by the column's view. */
function editorOf(editable: TableColumnOptions['editable'], type: TableCellType): TableViewColumn['editor'] {
    if (!editable) return null;
    const given = typeof editable === 'object' ? editable : typeof editable === 'string' ? { type: editable } : {};
    const options = given.options ?? [];

    return {
        type: given.type ?? (type === 'boolean' ? 'boolean' : type === 'date' ? 'date' : 'text'),
        options: Array.isArray(options) ? options : Object.entries(options).map(([value, label]) => ({ value, label })),
    };
}

/** The columns of a response with what the app adds to them, and the row actions' column: last, or where the data has one of its key. */
export function viewColumns(columns: TableColumn[], options: Record<string, TableColumnOptions> = {}, actions: { key: string; label: string; width?: number } | null = null): TableViewColumn[] {
    const drawn = columns.map((column): TableViewColumn => {
        const own = Object.prototype.hasOwnProperty.call(options, column.key) ? options[column.key] : {};
        const type = actions?.key === column.key ? 'actions' : column.type;

        return { ...column, type, editor: type === 'actions' ? null : editorOf(own.editable, column.type), resizable: own.resizable === true, options: own };
    });
    if (actions && !drawn.some((column) => column.type === 'actions')) {
        drawn.push({ key: actions.key, label: actions.label, type: 'actions', sortable: false, searchable: false, filter: null, align: 'start', width: actions.width ?? null, minWidth: null, maxWidth: null, placeholder: null, helpText: null, copyable: false, truncate: null, visible: true, editor: null, resizable: false, options: {} });
    }

    return drawn;
}

/** The words a row's box is named by: its first text, else its key. */
export function rowName(row: TableRow, columns: Array<Pick<TableViewColumn, 'key'>>): string {
    for (const { key } of columns) {
        const text = row.cells[key]?.text;
        if (text) return text;
    }

    return row.key;
}

/** What an editor starts from: the value as PHP prints it; a date field takes the day alone. */
export function editorDraft(cell: TableCell | undefined, type: TableEditorType): string {
    const value = cell?.value;
    const text = value === null || value === undefined || value === false ? '' : value === true ? '1' : typeof value === 'object' ? '' : String(value);

    return type === 'date' ? (/^\d{4}-\d{2}-\d{2}(?=[T ]|$)/.exec(text)?.[0] ?? text) : text;
}

// ---- The pages ----------------------------------------------------------------------------

/** The page numbers shown and the gaps ("...") between them: Laravel's UrlWindow, three on each side. */
export function pageWindow(lastPage: number, page: number): Array<number | '...'> {
    const side = 3;
    const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
    if (lastPage < side * 2 + 8) return range(1, lastPage);

    const near = side + 4;
    if (page <= near) return [...range(1, near + side), '...', ...range(lastPage - 1, lastPage)];
    if (page > lastPage - near) return [...range(1, 2), '...', ...range(lastPage - (near + side - 1), lastPage)];

    return [...range(1, 2), '...', ...range(page - side, page + side), '...', ...range(lastPage - 1, lastPage)];
}

/** Paginator::hasPages(): another page than this one, or this one is not the first. */
export const hasPages = ({ page, lastPage }: { page: number; lastPage: number }) => page !== 1 || page < lastPage;

// ---- What the table asks and holds ---------------------------------------------------------

/** How long after the last key a search or a text filter is asked for, and a date (wire:model.live). */
export const SEARCH_DELAY = 300;
export const DATE_DELAY = 150;

/** How long an answer may take before the line under the toolbar runs (wire:loading.delay). */
export const LOADING_DELAY = 200;

/** Every field of a request, as the table keeps it. */
export interface TableAsked {
    search: string;
    filters: Record<string, TableFilterValue | TableFilterValue[]>;
    sort: string | null;
    direction: 'asc' | 'desc';
    page: number;
    perPage?: number;
}

export interface TableModelOptions {
    data?: TableResponse;
    load?: (request: TableRequest, context: { signal: AbortSignal }) => Promise<TableResponse>;
    onRequest?: (request: TableRequest) => unknown;
    onError?: (error: unknown) => void;
    loading?: boolean;
    perPage?: number;
    defaultRequest?: TableRequest;
    selected?: string[];
    defaultSelected?: string[];
    onSelectedChange?: (keys: string[], info: { all: boolean }) => void;
    onBulkAction?: (key: string, rows: TableBulkRows) => unknown;
    onUpdate?: (rowKey: string, column: string, value: string | boolean) => unknown;
}

const NO_STATE: TableState = { search: '', filters: {}, sort: null, direction: 'asc' };

const blank = (value: unknown) => value === null || value === undefined || (typeof value === 'string' && value.trim() === '') || (Array.isArray(value) && value.length === 0);
/** As a filter's field shows it: PHP's own text. */
const filterText = (value: TableFilterValue | TableFilterValue[] | null | undefined) => (value === null || value === undefined || Array.isArray(value) ? null : value === true ? '1' : value === false ? '0' : String(value));
const thenable = (value: unknown): value is PromiseLike<unknown> => typeof (value as PromiseLike<unknown> | null)?.then === 'function';
const union = (...lists: Array<Iterable<string>>) => [...new Set(lists.flatMap((list) => [...list]))];
const same = (a: string[], b: string[]) => a.length === b.length && a.every((key, i) => key === b[i]);

/** Table::activeFilterCount(): a filter set to "0" counts. */
export const activeFilters = (state: Pick<TableState, 'filters'>) => Object.values(state.filters ?? {}).filter((value) => !blank(value)).length;

/** Whether the rows are what is left of others: an empty table then offers them back. */
export const isNarrowed = (state: TableState) => activeFilters(state) > 0 || !blank(state.search);

/** A select's choices, and yes or no for a boolean without its own, in the app's words. */
export function filterChoices(filter: NonNullable<TableColumn['filter']>, t: (key: string) => string): Array<{ value: string; label: string }> {
    if (filter.options?.length) return filter.options;

    return filter.type === 'boolean' ? [{ value: '1', label: t('yes') }, { value: '0', label: t('no') }] : [];
}

/** What is filtered, under the toolbar: each filter of the rows shown, as its field names it. A list of values has no chip. */
export function filterChips(columns: TableViewColumn[], state: Pick<TableState, 'filters'>, t: (key: string) => string): Array<{ key: string; label: string; text: string }> {
    return columns.flatMap(({ key, label, filter }) => {
        const value = filterText(state.filters?.[key]);
        if (!filter || value === null || blank(value)) return [];

        return [{ key, label, text: filterChoices(filter, t).find((choice) => choice.value === value)?.label ?? value }];
    });
}

const askedOf = ({ state, pagination }: TableResponse): TableAsked => ({
    search: state.search ?? '',
    // PHP sends an empty map as {}, an app might as [].
    filters: { ...(state.filters as TableAsked['filters']) },
    sort: state.sort || null,
    direction: state.direction === 'desc' ? 'desc' : 'asc',
    page: pagination.page,
    perPage: pagination.perPage,
});

/** The same rows asked for, whatever the order of the filters; not the size of a page, which the server may cap. */
const question = ({ perPage: _, filters, search, ...rest }: TableAsked) => tableQuery({ ...rest, search: search.trim(), filters: Object.fromEntries(Object.entries(filters).filter(([, value]) => !blank(value)).sort(([a], [b]) => (a < b ? -1 : 1))) });

export type TableModel = ReturnType<typeof tableModel>;

/**
 * What the table holds between two answers of the server, and what it asks: the Livewire
 * table's own moves. `options` gives the props as they are now, `draw` draws the component again.
 */
export function tableModel(options: () => TableModelOptions, draw: () => void) {
    const first = options();
    let given = first.data;
    let data = first.data ?? null;
    let asked: TableAsked = data
        ? askedOf(data)
        : { search: '', sort: null, direction: 'asc', page: 1, ...stripped(first.defaultRequest), filters: { ...(stripped(first.defaultRequest).filters as TableAsked['filters'] | undefined) }, ...(first.perPage !== undefined ? { perPage: first.perPage } : {}) };
    /** Asked of the app, not answered yet. */
    let pending: string | null = null;

    let search = asked.search;
    let searching: ReturnType<typeof setTimeout> | undefined;
    /** What the filters' fields hold, ahead of what was asked. */
    const typed = new Map<string, string | null>();
    const typing = new Map<string, ReturnType<typeof setTimeout>>();

    let ticked = first.selected ?? first.defaultSelected ?? [];
    let all = false;
    /** The keys as they were when `all` was set: other ones given by the app end it. */
    let allKeys: string[] = [];
    /** With `all`: every row shown since, which are ticked too. */
    let seen = new Set<string>();

    const shown = new Map<string, boolean>();
    let widths: Record<string, number> = {};

    let alive = false;
    let fetching: AbortController | null = null;
    let fetchedBy: string | null = null;
    let waits = 0;
    const running = new Map<string, number>();

    const keys = () => options().selected ?? ticked;
    const every = () => all && same(keys(), allKeys);
    const pageKeys = () => (data?.rows ?? []).map((row) => row.key);
    const total = () => data?.pagination.total ?? 0;
    const redraw = () => {
        if (alive) draw();
    };

    function select(next: string[], whole = false) {
        if (!whole && !all && same(next, keys())) return;
        ticked = next;
        all = whole;
        allKeys = next;
        if (!whole) seen = new Set();
        options().onSelectedChange?.(next, { all: whole });
        redraw();
    }

    /** The ticked keys, every row seen when all of them were. */
    const known = () => (every() ? union(keys(), seen, pageKeys()) : keys());

    /** What the fields show follows the answer, but for what is being typed. */
    function follow(answer: TableAsked) {
        asked = answer;
        if (searching === undefined && search.trim() !== answer.search) search = answer.search;
        for (const [key, value] of typed) {
            const answered = filterText(answer.filters[key]);
            if (!typing.has(key) && !(value === answered || (blank(value) && blank(answered)))) typed.delete(key);
        }
    }

    function accept(next: TableResponse) {
        data = next;
        if (every()) for (const key of pageKeys()) seen.add(key);
    }

    function fail(error: unknown) {
        const { onError } = options();
        if (onError) onError(error);
        else console.error(error);
    }

    const run = (name: string | null, by: 1 | -1) => {
        if (!name) return;
        const count = (running.get(name) ?? 0) + by;
        if (count > 0) running.set(name, count);
        else running.delete(name);
    };

    /** Holds the table loading until `work` is done; false when it failed. */
    async function wait(work: PromiseLike<unknown>, name: string | null): Promise<boolean> {
        waits++;
        run(name, 1);
        redraw();
        try {
            await work;
            return true;
        } catch (error) {
            if (alive) fail(error);
            return false;
        } finally {
            waits--;
            run(name, -1);
            redraw();
        }
    }

    function stopFetch() {
        fetching?.abort();
        run(fetchedBy, -1);
        fetching = null;
        fetchedBy = null;
    }

    async function fetchRows(load: NonNullable<TableModelOptions['load']>, name: string | null) {
        stopFetch();
        const own = new AbortController();
        fetching = own;
        fetchedBy = name;
        run(name, 1);
        redraw();
        try {
            const answer = await load(request(asked), { signal: own.signal });
            // Another one was asked for since, or the table is gone.
            if (fetching !== own) return;
            stopWaiting();
            accept(answer);
            follow(askedOf(answer));
        } catch (error) {
            if (fetching !== own) return;
            stopWaiting();
            // The rows are still those of before: so are their sort and page. The fields keep what was typed.
            if (data) asked = { ...askedOf(data), search: asked.search, filters: asked.filters };
            fail(error);
        }
        redraw();
    }

    function stopWaiting() {
        run(fetchedBy, -1);
        fetching = null;
        fetchedBy = null;
    }

    function send(next: TableAsked, name: string | null = null) {
        const { load, onRequest } = options();
        if (!load && !onRequest) return;
        asked = next;
        if (load) {
            void fetchRows(load, name);
            return;
        }
        pending = question(next);
        let answer: unknown;
        try {
            answer = onRequest!(request(next));
        } catch (error) {
            fail(error);
            return;
        }
        if (thenable(answer)) {
            void wait(answer, name).then((done) => {
                if (done || pending !== question(next)) return;
                pending = null;
                if (data) asked = { ...askedOf(data), search: asked.search, filters: asked.filters };
            });
        } else redraw();
    }

    function stopTyping() {
        clearTimeout(searching);
        searching = undefined;
        for (const timer of typing.values()) clearTimeout(timer);
        typing.clear();
    }

    function askSearch() {
        searching = undefined;
        if (search.trim() === asked.search.trim()) return;
        leaveAll();
        send({ ...asked, search: search.trim(), page: 1 });
    }

    function askFilter(key: string) {
        typing.delete(key);
        const value = typed.get(key) ?? null;
        const filters = { ...asked.filters };
        if (blank(value)) delete filters[key];
        else filters[key] = value!;
        if (question({ ...asked, filters }) === question(asked)) {
            redraw();
            return;
        }
        leaveAll();
        send({ ...asked, filters, page: 1 });
    }

    /** "Every row" was of the search and filters it was said for: with others, the rows seen stay ticked. */
    function leaveAll() {
        if (every()) select(known());
    }

    function refresh() {
        select([]);
        send({ ...asked, page: 1 });
    }

    const model = {
        // ---- Read
        get data() {
            return data;
        },
        /** The state of the rows drawn, not of what was last asked. */
        get state(): TableState {
            return data?.state ?? NO_STATE;
        },
        get search() {
            return search;
        },
        /** Whether anything can be asked for: without `load` or `onRequest`, the rows are shown as they are. */
        get asks() {
            const { load, onRequest } = options();
            return !!(load || onRequest);
        },
        get loading() {
            return !!options().loading || fetching !== null || waits > 0;
        },
        runs: (name: string) => running.has(name),
        filter: (key: string): string | null => (typed.has(key) ? typed.get(key)! : filterText(asked.filters[key])),
        get count() {
            return every() ? total() : keys().length;
        },
        get all() {
            return every();
        },
        get total() {
            return total();
        },
        isTicked: (key: string) => every() || keys().includes(key),
        /** One lookup for all the rows of a page. */
        ticks(): (key: string) => boolean {
            if (every()) return () => true;
            const set = new Set(keys());
            return (key) => set.has(key);
        },
        get pageTicked() {
            const page = pageKeys();
            const has = model.ticks();
            return page.length > 0 && page.every(has);
        },
        get widths() {
            return widths;
        },
        isShown: (column: TableViewColumn) => shown.get(column.key) ?? column.visible,
        /** Table::visibleColumns(): all of them while a search or a filter holds. */
        columns(columns: TableViewColumn[]): TableViewColumn[] {
            const state = model.state;
            return isNarrowed(state) ? columns : columns.filter(model.isShown);
        },

        // ---- Asked of the server
        type(text: string) {
            search = text;
            clearTimeout(searching);
            searching = setTimeout(askSearch, SEARCH_DELAY);
            redraw();
        },
        clearSearch() {
            search = '';
            clearTimeout(searching);
            askSearch();
            redraw();
        },
        setFilter(key: string, value: string | null, delay = 0) {
            typed.set(key, value);
            clearTimeout(typing.get(key));
            if (delay) {
                typing.set(key, setTimeout(() => askFilter(key), delay));
                redraw();
            } else askFilter(key);
        },
        /** Table::clearFilters(): the filters, the search, the page and what is ticked. */
        clear() {
            stopTyping();
            typed.clear();
            search = '';
            select([]);
            send({ ...asked, search: '', filters: {}, page: 1 }, 'clear');
        },
        sort(key: string) {
            send({ ...asked, ...nextSort(asked, key), page: 1 });
        },
        goTo(page: number, name: string | null = null) {
            if (model.loading) return;
            send({ ...asked, page }, name);
        },
        setPerPage(perPage: number) {
            if (perPage === asked.perPage) return;
            send({ ...asked, perPage, page: 1 });
        },
        /** The first page again, with nothing ticked: Table::refreshTable(). */
        refresh,
        /** The same page again. */
        reload() {
            send(asked);
        },

        // ---- Ticked
        tick(key: string, on: boolean) {
            const now = known();
            select(on ? union(now, [key]) : now.filter((other) => other !== key));
        },
        /** Table::updatedSelectPage(): this page's rows and no other, or all but this page's. */
        tickPage(on: boolean) {
            const page = pageKeys();
            select(on ? page : known().filter((key) => !page.includes(key)));
        },
        tickAll() {
            seen = new Set(pageKeys());
            select(union(keys(), pageKeys()), true);
        },
        untickAll() {
            select([]);
        },

        // ---- Columns
        showColumn(key: string, on: boolean) {
            shown.set(key, on);
            redraw();
        },
        resize(key: string, width: number) {
            // Table::resizeColumn() keeps 50px.
            widths = { ...widths, [key]: Math.max(50, width) };
            redraw();
        },

        // ---- The app's actions
        async bulk(key: string) {
            const { onBulkAction } = options();
            if (!model.count || !onBulkAction) return;
            let answer: unknown;
            try {
                answer = onBulkAction(key, { keys: [...known()], all: every(), state: model.state });
            } catch (error) {
                fail(error);
                return;
            }
            if (thenable(answer) && !(await wait(answer, 'bulk'))) return;
            if (alive) refresh();
        },
        /** An editable cell's new value: true once the app took it. */
        async update(row: string, column: string, value: string | boolean): Promise<boolean> {
            return model.act(null, () => options().onUpdate?.(row, column, value));
        },
        /** Something of the app's the table waits for; with `load`, the page is then asked for again, as Livewire draws it again. */
        async act(name: string | null, work: () => unknown): Promise<boolean> {
            let answer: unknown;
            try {
                answer = work();
            } catch (error) {
                fail(error);
                return false;
            }
            if (!thenable(answer)) return true;
            if (!(await wait(answer, name))) return false;
            if (alive && options().load) send(asked);

            return true;
        },

        // ---- Its life
        /** The app's `data`, when it is another one. */
        take(next: TableResponse | undefined) {
            if (next === given) return;
            given = next;
            if (!next) return;
            const answer = askedOf(next);
            accept(next);
            // An answer to something asked before: its rows, not its fields.
            if (pending !== null && pending !== question(answer)) return;
            pending = null;
            follow(answer);
        },
        start() {
            alive = true;
            if (!data && options().load) send(asked);
        },
        stop() {
            alive = false;
            stopTyping();
            stopFetch();
        },
    };

    return model;
}

const stripped = (request: TableRequest = {}): TableRequest => Object.fromEntries(Object.entries(request).filter(([, value]) => value !== undefined && value !== null));

/** A copy for the app, with what is blank left out of the filters. */
const request = ({ filters, ...rest }: TableAsked): TableRequest => ({ ...rest, filters: { ...filters } });

// ---- A column's width ---------------------------------------------------------------------

/** What the view gives a column: as resized, as set, else 150px when it can be resized. */
export function columnWidth(column: TableViewColumn, widths: Record<string, number>): number | null {
    return (Object.prototype.hasOwnProperty.call(widths, column.key) ? widths[column.key] : (column.width ?? (column.resizable ? 150 : null))) || null;
}

/** The view's own style on a header and on its cells. */
export const widthStyle = (width: number | null) => (width ? { width: `${width}px`, minWidth: `${width}px` } : undefined);

/**
 * The drag of a column's edge: the header and the cells under it (of this table alone) follow
 * the pointer. `ended` once it is let go, and `done` with the width it is left at when it moved.
 * Returns what ends it early.
 */
export function dragColumn(handle: HTMLElement, startX: number, min: number, done: (width: number) => void, ended: () => void): () => void {
    const th = handle.parentElement as HTMLTableCellElement;
    const head = th.parentElement as HTMLTableRowElement;
    const index = [...head.children].indexOf(th);
    const cells = [...(th.closest('table')?.children ?? [])].filter((part) => part.tagName === 'TBODY').flatMap((body) => [...body.children]).filter((row) => row.children.length === head.children.length).map((row) => row.children[index] as HTMLElement);
    const { body } = handle.ownerDocument;
    const before = { cursor: body.style.cursor, userSelect: body.style.userSelect };
    const startWidth = th.offsetWidth;
    let moved = false;

    const write = (width: number) => {
        for (const cell of [th, ...cells]) {
            cell.style.width = `${width}px`;
            cell.style.minWidth = `${width}px`;
        }
    };
    const move = (event: PointerEvent) => {
        moved = true;
        write(Math.max(min, startWidth + event.clientX - startX));
    };
    const stop = () => {
        body.style.cursor = before.cursor;
        body.style.userSelect = before.userSelect;
        handle.ownerDocument.removeEventListener('pointermove', move);
        handle.ownerDocument.removeEventListener('pointerup', end);
        handle.ownerDocument.removeEventListener('pointercancel', end);
    };
    const end = () => {
        stop();
        ended();
        if (!moved) return;
        const width = Math.max(50, Math.round(th.offsetWidth));
        write(width);
        done(width);
    };

    body.style.cursor = 'col-resize';
    body.style.userSelect = 'none';
    handle.ownerDocument.addEventListener('pointermove', move);
    handle.ownerDocument.addEventListener('pointerup', end);
    handle.ownerDocument.addEventListener('pointercancel', end);

    return stop;
}

// ---- What both components work out for their parts ------------------------------------------

/** Whether an action shows, or can be used, for a row: a value, or a function of it. */
export const holds = <Args extends unknown[]>(value: boolean | ((...args: Args) => boolean) | undefined, ...args: Args): boolean => (typeof value === 'function' ? value(...args) : (value ?? true));

/** An action's address or tooltip for a row. */
export const forRow = <Value>(value: Value | ((row: TableRow) => Value), row: TableRow): Value => (typeof value === 'function' ? (value as (row: TableRow) => Value)(row) : value);

/** What is asked before an action: its text is the title, and a red action asks in red. */
export function confirmation(confirm: string | TableConfirm, variant: string | undefined): TableConfirm & { type: NonNullable<TableConfirm['type']> } {
    const asked = typeof confirm === 'string' ? { title: confirm } : confirm;

    return { ...asked, type: asked.type ?? (variant?.startsWith('danger') ? 'danger' : 'warning') };
}

/** The same question in the browser's own words, where the app has no DialogProvider. */
export const askBrowser = ({ title, message }: TableConfirm) => window.confirm([title, message].filter(Boolean).join('\n\n'));

/** Enter and Space do on a header or a cell what a click does: a table can be used from the keyboard. */
export function onEnterOrSpace(event: Pick<KeyboardEvent, 'key' | 'preventDefault' | 'target' | 'currentTarget'>, run: () => void): void {
    if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    run();
}

/** Two lists of the same things: the rows are drawn again only when their columns change. */
export const sameList = <Item>(a: readonly Item[], b: readonly Item[]) => a.length === b.length && a.every((item, i) => item === b[i]);
