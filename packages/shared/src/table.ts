/**
 * The JSON a Laravel route or Inertia prop returns from TableData::make(...)->fromRequest(),
 * and tableQuery(), which writes the query string fromRequest() reads. The kit draws no
 * table in React or Vue yet: this is the contract for one the app draws.
 */

/** The column views TableData takes (TableCell::TYPES); any other is refused on the server. */
export type TableCellType = 'text' | 'date' | 'human-diff' | 'boolean' | 'badge' | 'status' | 'relation' | 'link' | 'image' | 'color' | 'array';

export type TableFilterValue = string | number | boolean;

export interface TableColumn {
    key: string;
    label: string;
    type: TableCellType;
    sortable: boolean;
    searchable: boolean;
    /** Set on a filterable column; options for a select (and yes/no for a boolean). */
    filter: { type: 'text' | 'select' | 'boolean' | 'date' | string; options: Array<{ value: string; label: string }> | null } | null;
    align: 'start' | 'center' | 'end' | string;
    width: number | null;
    minWidth: number | null;
    maxWidth: number | null;
    /** Shown for an empty cell, where Blade shows a dash. */
    placeholder: string | null;
    helpText: string | null;
    copyable: boolean;
    /** Characters before the text is cut, when it is. */
    truncate: number | null;
    visible: boolean;
}

/** A cell: `text` is what the Blade view prints (null where it shows a dash). */
export interface TableCell {
    value: unknown;
    text: string | null;
    /** badge, status: success, danger, blue… as the kit's colour names. */
    color?: string;
    /** badge: an icon name from the column's icons. */
    icon?: string | null;
    /** link: where it goes, and how it opens; linkType is email or phone for those columns. */
    url?: string;
    target?: string;
    linkType?: string | null;
    /** image: the alt text, and whether it is an avatar. */
    alt?: string;
    avatar?: boolean;
}

export interface TableRow {
    key: string;
    cells: Record<string, TableCell>;
}

export interface TableState {
    search: string;
    filters: Record<string, TableFilterValue | TableFilterValue[]>;
    sort: string | null;
    direction: 'asc' | 'desc';
}

export interface TablePagination {
    page: number;
    perPage: number;
    total: number;
    lastPage: number;
    /** 1-based positions of the first and last rows shown; null on an empty page. */
    from: number | null;
    to: number | null;
}

export interface TableResponse {
    columns: TableColumn[];
    rows: TableRow[];
    state: TableState;
    pagination: TablePagination;
}

/** What a client asks TableData for. */
export interface TableRequest {
    search?: string;
    filters?: Record<string, TableFilterValue | TableFilterValue[] | null | undefined>;
    sort?: string | null;
    direction?: 'asc' | 'desc';
    page?: number;
    perPage?: number;
}

/**
 * The query string TableData::fromRequest() reads, written as PHP's http_build_query()
 * writes it (`filters[city]=Paris`, a list as `filters[city][0]=…`). Empty parts are left out.
 */
export function tableQuery(request: TableRequest): string {
    const params = new URLSearchParams();
    if (request.search) params.append('search', request.search);
    for (const [key, value] of Object.entries(request.filters ?? {})) {
        if (Array.isArray(value)) value.forEach((item, i) => params.append(`filters[${key}][${i}]`, scalar(item)));
        else if (value !== null && value !== undefined && value !== '') params.append(`filters[${key}]`, scalar(value));
    }
    if (request.sort) {
        params.append('sort', request.sort);
        params.append('direction', request.direction === 'desc' ? 'desc' : 'asc');
    }
    if (request.page && request.page > 1) params.append('page', String(request.page));
    if (request.perPage) params.append('perPage', String(request.perPage));

    return params.toString();
}

/** The sort after a click on a column header, as the Livewire Table does it: the same column flips, another starts ascending. */
export function nextSort(state: Pick<TableState, 'sort' | 'direction'>, key: string): { sort: string; direction: 'asc' | 'desc' } {
    return { sort: key, direction: state.sort === key && state.direction === 'asc' ? 'desc' : 'asc' };
}

/** As PHP's http_build_query writes a scalar: true is 1, false is 0. */
function scalar(value: TableFilterValue): string {
    return typeof value === 'boolean' ? (value ? '1' : '0') : String(value);
}
