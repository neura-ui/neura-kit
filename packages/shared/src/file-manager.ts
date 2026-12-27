import { componentDefault, cssColor, fileManager as pack, fileManagerSize, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { byGroup, groupsPresent } from '../../laravel/resources/js/features/forms/file-manager/filters';
import { dropPosition } from '../../laravel/resources/js/features/forms/file-manager/drag';
import { boxFrom, hits, type Box } from '../../laravel/resources/js/features/forms/file-manager/lasso';
import { decorate as decorateNode, formatSize, ICONS, type FileManagerEntry, type FileManagerNode } from '../../laravel/resources/js/features/forms/file-manager/model';
import { glide, watchDrag, type DragWatch } from '../../laravel/resources/js/features/forms/file-manager/motion';
import { nameError, stemRange, type NameError } from '../../laravel/resources/js/features/forms/file-manager/names';
import { allFolderIds, folderRows, type TreeRow } from '../../laravel/resources/js/features/forms/file-manager/tree';
import { applyUploadEvent, queueFiles, uploadSummary, type Upload } from '../../laravel/resources/js/features/forms/file-manager/uploads';
import { alpineHost, copyPlain, type AlpineHostPage } from './files-host';
import { OUTLINE_PATHS, type OutlineIconName } from './icons';
import type { Stage } from './presence';
import { cx, phpInt, phpOn } from './utils';

/**
 * <neura::file-manager> (packages/laravel/resources/views/neura/file-manager, sixteen views): what they work out
 * in PHP, their classes, and the script (packages/laravel/resources/js/features/forms/file-manager.ts) run
 * outside Alpine (files-host.ts), its members and their order kept, so the two read side by
 * side (tests/js/parity/file-engines.test.ts holds them to each other). What an entry is, its
 * filters, the tree, names, the lasso, the drag and the uploads' list come from the script's own modules.
 *
 * As in Blade, the component changes its own tree (a rename, a move, a star) and tells the app,
 * which waits for nothing: what it told reaches a prop where Blade sends `file-manager:*`. A
 * new `items` list (another content) takes the tree's place.
 *
 * `upload` sends the files where a Blade page listens to `file-manager:upload` and answers with
 * window events: one call per file, two at once, its signal aborted when the file is cancelled
 * or the component goes, called again by Retry. The window events stay heard, by id.
 */

export type { FileManagerEntry, FileManagerNode, TreeRow, Upload };
export type FileManagerSort = 'name' | 'size' | 'modified' | 'kind' | 'manual';
export type FileManagerDropPosition = 'before' | 'after' | 'inside';

const INTERNAL_DRAG_MIME = 'application/x-nk-file-manager';

/** How long something dragged rests on a closed folder before it opens, in ms. */
const SPRING_MS = 800;

/**
 * Nothing dragged. `from`: the folder it left. `crumb`: the folder of the path under it (null: the top);
 * `up`: by the "up" button. */
const NO_DRAG = {
    active: false,
    ids: [] as string[],
    from: [] as string[],
    target: null as string | null,
    position: null as FileManagerDropPosition | null,
    crumb: undefined as string | null | undefined,
    up: false,
    here: false,
    spring: undefined as string | null | undefined,
};

/** How long a finger rests on a file before selecting by touch starts, in ms. */
const LONG_PRESS_MS = 500;

/** What the app sends back about an upload. */
const UPLOAD_EVENTS = ['file-manager:progress', 'file-manager:uploaded', 'file-manager:failed'];

/** The most text the viewer reads from a file. */
const PREVIEW_TEXT_LIMIT = 512 * 1024;

/** The id of a folder row being named, before the app creates it. */
const NEW_ID = '__new__';

/** Chip labels per group, with their translation keys. */
const GROUP_LABELS: Record<string, [string, string]> = {
    folder: ['fmGroupFolder', 'Folders'],
    image: ['fmGroupImage', 'Images'],
    document: ['fmGroupDocument', 'Documents'],
    video: ['fmGroupVideo', 'Videos'],
    audio: ['fmGroupAudio', 'Audio'],
    archive: ['fmGroupArchive', 'Archives'],
    code: ['fmGroupCode', 'Code'],
};

/** Narrowest card in the grid for each size step, in px. */
const THUMB_WIDTHS = [120, 150, 180, 220, 280];

/** Breadcrumb entries kept visible before the trail collapses behind an ellipsis. */
const TRAIL_VISIBLE = 3;

export interface FileManagerShortcut {
    id: string | number;
    label?: string;
}

/** Decides what a search keeps: `query` is trimmed and in lower case; `manager`, the component as Blade's Alpine page has it. */
export type FileManagerMatcher = (entry: FileManagerEntry, query: string, manager: any) => boolean;

export interface FileManagerProps {
    view?: 'list' | 'grid' | (string & {}) | null;
    sort?: FileManagerSort;
    direction?: 'asc' | 'desc';
    sortable?: boolean;
    selectable?: boolean;
    multiple?: boolean;
    searchable?: boolean;
    searchMode?: 'local' | 'remote';
    searchScope?: 'folder' | 'all';
    /** In ms, before a remote search is told. */
    searchDelay?: number | string;
    searchPlaceholder?: string | null;
    scopeToggle?: boolean;
    details?: boolean;
    uploadable?: boolean;
    creatable?: boolean;
    downloadable?: boolean;
    deletable?: boolean;
    renamable?: boolean;
    loading?: boolean;
    rootLabel?: string | null;
    height?: string | null;
    size?: string | null;
    rounded?: string | null;
    shadow?: string | null;
    color?: string | null;
    thumbSize?: number | string;
    filters?: boolean;
    sidebar?: boolean;
    inlineCreate?: boolean;
    preview?: boolean;
    uploadPicker?: boolean;
    starrable?: boolean;
    shortcuts?: FileManagerShortcut[];
}

const HOVER_ACTION =
    'inline-flex size-7 items-center justify-center rounded-lg bg-surface/95 text-fg shadow-sm ring-1 ring-edge transition-opacity opacity-0 group-hover/entry:opacity-100 focus-visible:opacity-100 group-data-[selected]/entry:opacity-100';
const PREVIEW_CONTROL = 'inline-flex size-9 items-center justify-center rounded-lg text-neutral-200 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-white/70';
const BAR_BUTTON = 'inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-ui font-medium transition-colors hover:bg-surface/10';

/** The view's @props and @php: its classes, words and switches. */
export function fileManagerSettings(props: FileManagerProps, config: NeuraKitStyleConfig = {}, t: (key: string) => string = (key) => key, locale?: string) {
    const read = (name: string) => componentDefault('file-manager', name, config) as string | null;
    const on = (value: boolean | undefined) => value ?? true;
    const sizes = fileManagerSize(props.size, config);
    const colors = pack.color;
    const view = props.view || read('view') || 'list';
    const selectable = phpOn(on(props.selectable));
    const multiple = selectable && phpOn(on(props.multiple));
    const sortable = on(props.sortable);
    const starrable = props.starrable ?? false;
    const height = props.height || null;
    const shortcuts = (props.shortcuts ?? []).map((shortcut) => ({ id: String(shortcut.id), label: String(shortcut.label ?? shortcut.id) }));
    const menuItem = `flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 ${sizes.meta}`;
    const sorted = 'transition-colors hover:text-fg aria-[sort=ascending]:text-fg aria-[sort=descending]:text-fg';
    const meta = `shrink-0 truncate ${sizes.meta} text-fg-muted`;

    return {
        view,
        selectable,
        multiple,
        sortable,
        starrable,
        height,
        details: phpOn(on(props.details)),
        searchable: on(props.searchable),
        scopeToggle: on(props.scopeToggle),
        uploadable: on(props.uploadable),
        creatable: on(props.creatable),
        downloadable: on(props.downloadable),
        deletable: on(props.deletable),
        renamable: on(props.renamable),
        filters: on(props.filters),
        sidebar: props.sidebar ?? false,
        inlineCreate: on(props.inlineCreate),
        preview: on(props.preview),
        uploadPicker: on(props.uploadPicker),
        shortcuts,
        searchLabel: props.searchPlaceholder ?? t('search'),
        /** The accent everything state-driven is painted with; the type badges keep their own hues. */
        accent: cssColor(String(props.color || read('color') || 'primary')),
        sizes,
        words: Object.fromEntries(WORDS.map((key) => [key, t(key)])) as Record<(typeof WORDS)[number], string>,
        root: cx(
            'nk-file-manager relative',
            'flex w-full flex-col overflow-hidden border transition-shadow duration-fast ease-standard',
            roundedClass(props.rounded || read('rounded'), config),
            shadowClass(props.shadow || read('shadow'), config),
            colors.shell,
            colors.dropping,
        ),
        bar: cx('flex shrink-0 items-center border-b', sizes.toolbar, colors.bar),
        action: cx('inline-flex shrink-0 items-center justify-center rounded-lg transition-colors', sizes.action, colors.action),
        toggle: cx('inline-flex items-center justify-center rounded-md transition-colors', sizes.action, colors.toggle.base),
        toggled: colors.toggle.active,
        crumb: `${sizes.crumb} truncate rounded-md px-1.5 py-1 font-medium transition-colors`,
        searchField: `h-8 w-36 rounded-lg border border-edge bg-surface pl-7 pr-7 ${sizes.meta} text-fg outline-none transition-colors placeholder:text-fg-muted focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 lg:w-52`,
        scope: `h-7 rounded-md px-2 ${sizes.meta} font-medium transition-colors`,
        sortItem: `flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 ${sizes.meta} text-fg-secondary transition-colors hover:bg-hover hover:text-fg`,
        create: `inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 ${sizes.meta} font-medium text-fg-secondary transition-colors hover:bg-hover hover:text-fg`,
        upload: `inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--nk-fm-accent)] px-2.5 ${sizes.meta} font-medium text-white transition-[filter] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--nk-fm-accent)]`,
        chip: `nk-fm-chip ${sizes.chip}`,
        body: cx('@container/list relative min-w-0 flex-1 overflow-y-auto outline-none', !height && sizes.body),
        loadingRow: `nk-fm-row flex items-center ${sizes.row}`,
        loadingMark: `${sizes.mark} shrink-0 rounded-lg bg-hover`,
        head: `nk-fm-head sticky top-0 z-10 border-b ${colors.head}`,
        headRow: `flex items-center ${sizes.headHeight} ${sizes.head} ${sizes.meta} text-fg-muted`,
        columns: {
            name: `flex min-w-0 flex-1 items-center gap-1 text-start ${sorted}`,
            kind: `hidden w-28 shrink-0 items-center gap-1 text-start ${sorted} @[36rem]/list:flex`,
            size: `hidden w-20 shrink-0 items-center justify-end gap-1 text-end ${sorted} @[30rem]/list:flex`,
            modified: `hidden w-36 shrink-0 items-center ps-4 gap-1 text-start ${sorted} @[44rem]/list:flex`,
        },
        /** The row's last cell, and the head's above it. */
        actionsWidth: `${starrable ? 'w-24' : 'w-16'} shrink-0`,
        section: `mb-2 px-1 ${sizes.meta} font-semibold uppercase tracking-wide text-fg-muted`,
        emptyTitle: `${sizes.label} font-medium text-fg`,
        emptyText: `${sizes.meta} text-fg-muted`,
        status: `flex shrink-0 items-center justify-between gap-3 border-t px-2.5 py-1.5 ${sizes.meta} ${colors.status}`,
        menuItem: `${menuItem} text-fg-secondary transition-colors hover:bg-hover hover:text-fg`,
        menuDanger: `${menuItem} text-danger-600 transition-colors hover:bg-danger-50 dark:text-danger-400 dark:hover:bg-danger-950/40`,
        menuKey: `ms-auto ${sizes.meta} opacity-60`,
        // row.blade.php
        row: {
            root: cx(
                'nk-fm-row group/entry flex w-full cursor-default items-center outline-none',
                sizes.row,
                colors.entry.base,
                colors.entry.selected,
                colors.entry.focused,
                sortable && `${colors.drop.inside} ${colors.drop.dragging} cursor-grab active:cursor-grabbing`,
            ),
            mark: `nk-fm-mark ${sizes.mark}`,
            name: `min-w-0 truncate text-start ${sizes.label} ${colors.name}`,
            place: `mt-0.5 flex min-w-0 items-center gap-1 truncate text-start ${sizes.meta} text-fg-muted transition-colors hover:text-fg`,
            kind: `hidden w-28 ${meta} @[36rem]/list:block`,
            size: `hidden w-20 shrink-0 truncate text-end tabular-nums ${sizes.meta} text-fg-muted @[30rem]/list:block`,
            modified: `hidden w-36 shrink-0 truncate ps-4 ${sizes.meta} text-fg-muted @[44rem]/list:block`,
            actions: `nk-fm-row-actions flex ${starrable ? 'w-24' : 'w-16'} shrink-0 items-center justify-end gap-0.5`,
            action: cx(
                'inline-flex shrink-0 items-center justify-center rounded-md transition-colors',
                'opacity-0 group-hover/entry:opacity-100 focus-visible:opacity-100 group-data-[selected]/entry:opacity-100',
                sizes.action,
                colors.action,
            ),
        },
        // folder-card.blade.php, tile.blade.php
        card: {
            name: `block w-full truncate ${sizes.label} font-medium ${colors.name}`,
            meta: `block truncate ${sizes.meta} text-fg-muted`,
        },
        // details.blade.php
        panel: {
            root: `hidden shrink-0 flex-col border-s border-edge bg-surface-raised/40 lg:flex ${sizes.panel}`,
            head: `flex shrink-0 box-content items-center justify-between border-b border-edge ps-4 pe-2 ${sizes.headHeight}`,
            title: `${sizes.meta} font-medium text-fg`,
            none: `${sizes.meta} py-8 text-center text-fg-muted`,
            name: `break-words ${sizes.label} font-semibold text-fg`,
            kind: `${sizes.meta} text-fg-muted`,
            term: `${sizes.meta} shrink-0 text-fg-muted`,
            value: `${sizes.meta} min-w-0 text-end text-fg`,
            path: `${sizes.meta} min-w-0 break-words text-end text-fg`,
            action: `inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-edge bg-surface px-2 py-2 ${sizes.meta} font-medium text-fg-secondary transition-colors hover:bg-hover hover:text-fg`,
        },
        sidebarClass: `nk-fm-sidebar flex shrink-0 flex-col gap-0.5 overflow-y-auto border-e border-edge bg-surface-raised/50 p-2 ${sizes.sidebar}`,
        /** What the engine starts from, and follows when a prop changes. */
        engine: {
            view: view as 'list' | 'grid',
            thumbSize: Math.max(1, Math.min(5, phpInt(props.thumbSize ?? 3))),
            filters: on(props.filters),
            sidebar: props.sidebar ?? false,
            inlineCreate: on(props.inlineCreate),
            preview: on(props.preview),
            uploadPicker: on(props.uploadPicker),
            starrable,
            shortcuts,
            sort: props.sort ?? 'name',
            direction: props.direction ?? 'asc',
            sortable,
            selectable,
            multiple,
            searchable: on(props.searchable),
            searchMode: props.searchMode ?? 'local',
            searchScope: props.searchScope ?? 'folder',
            searchDelay: phpInt(props.searchDelay ?? 300),
            details: phpOn(on(props.details)),
            downloadable: on(props.downloadable),
            deletable: on(props.deletable),
            renamable: on(props.renamable),
            loading: props.loading ?? false,
            rootLabel: props.rootLabel ?? t('home'),
            locale: locale?.replace(/_/g, '-'),
        },
    };
}

export type FileManagerSettings = ReturnType<typeof fileManagerSettings>;
export type FileManagerEngineOptions = FileManagerSettings['engine'] & { items: FileManagerNode[]; path: string[]; searchMatcher: FileManagerMatcher | null };

/** The words the views write, by their translation key. */
const WORDS = [
    'clearSelection', 'selected', 'download', 'move', 'delete', 'openSidebar', 'goUp', 'path', 'clearSearch', 'searchScope', 'inThisFolder', 'everywhere',
    'sortBy', 'name', 'size', 'modified', 'type', 'manualOrder', 'view', 'listView', 'gridView', 'thumbnailSize', 'details', 'newFolder', 'upload', 'filterByType', 'fmGroupAll',
    'files', 'selectAll', 'folders', 'filesTitle', 'noResultsFound', 'emptyFolder', 'tryDifferentSearch', 'dropFilesHere', 'loading', 'filtered', 'dropToUpload',
    'open', 'preview', 'keySpace', 'addToFavorites', 'removeFromFavorites', 'copy', 'cut', 'rename', 'paste', 'add', 'moveTo', 'selectionActions', 'foldersTree', 'home',
    'collapse', 'expand', 'uploads', 'close', 'waiting', 'cancelled', 'uploaded', 'failed', 'cancelUpload', 'retry', 'closePreview', 'previous', 'next', 'zoomOut',
    'zoomIn', 'fit', 'noPreview', 'renameHint', 'moreActions', 'revealInFolder', 'selectItemForDetails',
] as const;

/** The columns the sort menu lists, and their words. */
export const FILE_MANAGER_SORTS = [['name', 'name'], ['size', 'size'], ['modified', 'modified'], ['kind', 'type']] as const;

/** The widths of the names, in the placeholder shown while loading. */
export const FILE_MANAGER_LOADING = [70, 45, 60, 38, 55, 48];

/** The kinds' icons, drawn once as symbols the entries point at. */
export const FILE_MANAGER_SYMBOLS = ([...new Set(Object.values(ICONS))] as OutlineIconName[]).map((name) => ({ name, paths: ([] as string[]).concat(OUTLINE_PATHS[name]) }));

/** A shape of a drawing: its tag and its attributes, `class` among them. */
export type Shape = [tag: 'rect' | 'path' | 'circle', attributes: Record<string, string | number>];

const line = (x: number, y: number, width: number, ink = 'nk-fm-ink'): Shape => ['rect', { x, y, width, height: 3, rx: 1.5, class: ink }];
const PARAGRAPH = [line(12, 24, 26, 'nk-fm-hue'), line(12, 34, 48), line(12, 42, 44), line(12, 50, 48), line(12, 58, 30)];
const SHEETS: Record<string, Shape[]> = {
    // For the list, too small for lines: the type goes on it.
    blank: [],
    pdf: PARAGRAPH,
    doc: PARAGRAPH,
    text: [line(12, 24, 48), line(12, 32, 40), line(12, 40, 46), line(12, 48, 48), line(12, 56, 24)],
    file: [line(12, 24, 48), line(12, 32, 40), line(12, 40, 46)],
    sheet: [
        ['rect', { x: 12, y: 24, width: 48, height: 8, rx: 2, class: 'nk-fm-hue' }],
        ...[36, 45, 54].flatMap((y) => [12, 29, 46].map((x): Shape => ['rect', { x, y, width: 14, height: 6, rx: 1.5, class: 'nk-fm-ink' }])),
    ],
    code: [
        line(12, 24, 14, 'nk-fm-hue'), line(29, 24, 20), line(18, 32, 10), line(31, 32, 22, 'nk-fm-hue'), line(18, 40, 26),
        line(24, 48, 12, 'nk-fm-hue'), line(39, 48, 16), line(12, 56, 10),
    ],
    audio: [8, 16, 26, 14, 32, 20, 10, 24, 12, 6].map((height, i): Shape => ['rect', { x: 12 + i * 5, y: 44 - height / 2, width: 3, height, rx: 1.5, class: 'nk-fm-hue' }]),
    video: [
        ['rect', { x: 12, y: 26, width: 48, height: 32, rx: 5, class: 'nk-fm-wash' }],
        ['path', { d: 'M32 34.5v15l12-7.5Z', class: 'nk-fm-hue' }],
    ],
    image: [
        ['rect', { x: 12, y: 24, width: 48, height: 36, rx: 5, class: 'nk-fm-wash' }],
        ['circle', { cx: 23, cy: 34, r: 4, class: 'nk-fm-hue' }],
        ['path', { d: 'M14 58l14-14 8 8 7-7 15 13Z', class: 'nk-fm-hue' }],
    ],
    archive: [
        ...[0, 1, 2, 3, 4, 5, 6].map((i): Shape => ['rect', { x: i % 2 ? 36 : 31, y: 8 + i * 6, width: 5, height: 4, rx: 1, class: 'nk-fm-hue' }]),
        ['rect', { x: 29.5, y: 51, width: 13, height: 14, rx: 3, class: 'nk-fm-hue' }],
        ['rect', { x: 34, y: 57, width: 4, height: 4.5, rx: 1, class: 'nk-fm-paper' }],
    ],
};

/** The grid's drawings (sheets.blade.php), once each: a sheet of paper per kind of file, and the back of a folder. */
export const FILE_MANAGER_DRAWINGS: Array<{ name: string; viewBox: string; shapes: Shape[] }> = [
    ...Object.entries(SHEETS).map(([kind, shapes]) => ({
        name: `sheet-${kind}`,
        viewBox: '0 0 72 88',
        shapes: [
            ['path', { d: 'M8 .5h41.5l22 22V80a7.5 7.5 0 0 1-7.5 7.5H8A7.5 7.5 0 0 1 .5 80V8A7.5 7.5 0 0 1 8 .5Z', class: 'nk-fm-paper nk-fm-rule' }] as Shape,
            ...shapes,
            ['path', { d: 'M49.5.5l22 22H56a6.5 6.5 0 0 1-6.5-6.5Z', class: 'nk-fm-fold nk-fm-rule' }] as Shape,
        ],
    })),
    {
        name: 'folder-back',
        viewBox: '0 0 112 84',
        shapes: [['path', { d: 'M0 9a9 9 0 0 1 9-9h25.5a9 9 0 0 1 6.4 2.6l5.200 5.200a9 9 0 0 0 6.4 2.6H103a9 9 0 0 1 9 9V75a9 9 0 0 1-9 9H9a9 9 0 0 1-9-9Z' }]],
    },
];

// The classes no prop changes, as the views write them.
export const FILE_MANAGER = {
    glyph5: 'size-5',
    glyph4: 'size-4',
    glyph35: 'size-3.5',
    touchBar: 'bg-[var(--nk-fm-accent-soft)]',
    touchAction: 'size-11',
    touchDanger: 'size-11 text-danger-600',
    touchCount: 'min-w-0 flex-1 truncate text-sm font-semibold text-[var(--nk-fm-accent-ink)]',
    narrowOnly: '@[40rem]/fm:hidden',
    up: 'opacity-40 pointer-events-none',
    trail: 'flex min-w-0 flex-1 items-center overflow-x-auto',
    trailList: 'flex items-center gap-0.5',
    crumb: 'flex shrink-0 items-center gap-0.5',
    crumbSeparator: 'size-3.5 shrink-0 text-fg-disabled',
    crumbCurrent: 'text-fg',
    crumbOther: 'text-fg-muted hover:bg-hover hover:text-fg',
    tools: 'flex shrink-0 items-center gap-1',
    searchToggle: '@[32rem]/fm:hidden',
    search: 'relative hidden items-center @[32rem]/fm:flex',
    searchOpen: 'nk-fm-search-open',
    searchLabel: 'relative flex items-center',
    searchIcon: 'pointer-events-none absolute left-2 size-3.5 text-fg-muted',
    searchBusy: 'absolute left-2 text-fg-muted',
    searchClear: 'absolute right-1.5 inline-flex size-5 items-center justify-center rounded text-fg-muted transition-colors hover:text-fg',
    scopes: 'ms-1 flex h-8 items-center gap-0.5 rounded-lg bg-hover p-0.5',
    scopeOn: 'bg-surface text-fg shadow-xs ring-1 ring-edge',
    scopeOff: 'text-fg-muted hover:text-fg',
    sortMenu: 'nk-menu-motion absolute end-0 z-30 mt-1 w-44 overflow-hidden rounded-xl border border-edge bg-surface p-1 shadow-lg',
    sortMark: 'flex size-3.5 shrink-0 items-center justify-center text-fg-muted',
    line: 'my-1 h-px bg-edge/70',
    views: 'flex items-center gap-0.5 rounded-lg bg-hover p-0.5',
    thumbs: 'hidden h-8 shrink-0 items-center gap-1.5 rounded-lg bg-hover px-2 @[48rem]/fm:flex',
    thumbsSmall: 'size-3 text-fg-muted',
    thumbsRange: 'w-20 accent-[var(--nk-fm-accent)]',
    thumbsLarge: 'size-4 text-fg-muted',
    detailsOn: 'bg-active text-fg',
    wideOnly: 'hidden @[54rem]/fm:inline',
    filters: 'flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-edge px-3 py-2',
    main: 'relative flex min-h-0 flex-1',
    /** The files, and the selection's bar over them. */
    files: '@container/files relative flex min-w-0 flex-1',
    bodySelected: 'pb-16',
    loadingCheck: 'nk-fm-check w-6 shrink-0',
    loadingName: 'h-3 flex-1 rounded bg-hover',
    loadingSize: 'hidden h-3 w-16 shrink-0 rounded bg-hover @[30rem]/list:block',
    loadingDate: 'hidden h-3 w-28 shrink-0 rounded bg-hover @[44rem]/list:block',
    checkCell: 'nk-fm-check flex w-6 shrink-0 items-center',
    checkAll: 'size-3.5 rounded border-edge accent-[var(--nk-fm-accent)]',
    check: 'size-3.5 rounded border-edge accent-[var(--nk-fm-accent)] transition-opacity',
    checkOnCard: 'absolute start-1.5 top-1.5 z-10 size-4 rounded border-edge accent-[var(--nk-fm-accent)] transition-opacity',
    checkOff: 'opacity-0 group-hover/entry:opacity-100 focus:opacity-100',
    small: 'size-3',
    grids: 'flex flex-col gap-4 p-3',
    empty: 'flex flex-col items-center justify-center gap-2 px-6 py-16 text-center',
    emptyMark: 'flex size-12 items-center justify-center rounded-2xl bg-hover text-fg-muted ring-1 ring-edge',
    glyph6: 'size-6',
    filtered: 'hidden sm:inline',
    dropIcon: 'size-4 shrink-0',
    dropWord: 'shrink-0',
    dropPlace: 'min-w-0 truncate opacity-70',
    menu: 'nk-menu-motion absolute z-50 w-52 overflow-hidden rounded-xl border border-edge bg-surface p-1 shadow-lg',
    menuReady: 'nk-menu-to',
    menuWaiting: 'nk-menu-from invisible',
    // row, mark, card, thumb, name-field
    rowName: 'flex min-w-0 flex-1 items-center',
    rowText: 'flex min-w-0 flex-1 flex-col justify-center',
    rowUnder: 'truncate text-mini text-fg-muted @[30rem]/list:hidden',
    placeIcon: 'size-3 shrink-0',
    starred: '!opacity-100 text-amber-500',
    hoverAction: HOVER_ACTION,
    cardActions: 'absolute end-1.5 top-1.5 z-10 flex gap-1',
    play: 'absolute inset-0 flex items-center justify-center',
    playDisc: 'flex size-10 items-center justify-center rounded-full bg-white/90 text-neutral-900 shadow',
    playIcon: 'ms-0.5 size-4',
    duration: 'absolute bottom-1.5 end-1.5 rounded-md bg-black/70 px-1.5 py-0.5 text-mini font-medium tabular-nums text-white',
    // carried
    carriedMark: 'nk-fm-mark size-8',
    carriedName: 'min-w-0 truncate',
    field: 'flex min-w-0 flex-1 flex-col gap-0.5',
    fieldInput: 'h-7 w-full min-w-0 rounded-md border-2 border-[var(--nk-fm-accent)] bg-surface px-1.5 text-sm text-fg outline-none',
    fieldError: 'truncate text-mini text-danger-600 dark:text-danger-400',
    // selection-bar, move-picker
    barCount: 'me-1 whitespace-nowrap ps-2 text-ui font-medium',
    barSize: 'font-normal opacity-70',
    barButton: BAR_BUTTON,
    barDanger: `${BAR_BUTTON} text-red-300 hover:text-red-200 dark:text-red-600 dark:hover:text-red-700`,
    barText: 'hidden @[36rem]/files:inline',
    barLine: 'mx-0.5 h-5 w-px bg-surface/20',
    barClose: 'inline-flex size-8 items-center justify-center rounded-lg text-surface/70 transition-colors hover:bg-surface/10 hover:text-surface',
    picker: 'absolute bottom-full inset-x-0 z-40 mx-auto mb-2 flex max-h-72 w-60 flex-col overflow-hidden rounded-xl border border-edge bg-surface text-fg shadow-xl',
    pickerTitle: 'border-b border-edge px-3 py-2 text-mini font-semibold uppercase tracking-wide text-fg-muted',
    pickerList: 'flex flex-col gap-px overflow-y-auto p-1',
    pickerHome: 'nk-fm-tree-row w-full',
    pickerRow: 'nk-fm-tree-row w-full disabled:opacity-40',
    pickerIcon: 'mx-0.5 size-4 shrink-0',
    treeMark: 'nk-fm-mark size-5',
    truncate: 'truncate',
    // sidebar
    sideIcon: 'size-4 shrink-0',
    sideTitle: 'mx-2.5 mb-1 mt-5 text-mini font-semibold uppercase tracking-wide text-fg-muted',
    tree: 'flex flex-col gap-px',
    treeToggle: 'inline-flex size-5 shrink-0 items-center justify-center rounded text-fg-muted hover:text-fg',
    treeArrow: 'inline-flex transition-transform',
    treeName: 'flex min-w-0 flex-1 items-center gap-2 text-start',
    // details
    panelClose: 'inline-flex size-6 items-center justify-center rounded-md text-fg-muted transition-colors hover:bg-active hover:text-fg',
    panelBody: 'min-h-0 flex-1 overflow-y-auto p-3',
    panelEntry: 'flex flex-col gap-4',
    panelNames: 'flex flex-col gap-0.5 px-1',
    panelLines: 'divide-y divide-edge border-y border-edge px-1',
    panelLine: 'flex items-baseline justify-between gap-4 py-2',
    // fab
    fabMenu: 'absolute bottom-full end-0 mb-2 flex w-48 flex-col rounded-xl border border-edge bg-surface p-1 shadow-lg',
    fabItem: 'flex h-11 items-center gap-2.5 rounded-lg px-3 text-sm hover:bg-hover',
    // uploads
    uploadsHead: 'flex h-10 items-center gap-1 border-b border-edge bg-surface-raised ps-3.5 pe-1.5',
    uploadsTitle: 'flex-1 truncate text-ui font-semibold',
    uploadsAction: 'inline-flex size-7 items-center justify-center rounded-md text-fg-muted hover:bg-hover hover:text-fg',
    uploadsClose: 'inline-flex size-7 items-center justify-center rounded-md text-fg-muted hover:bg-hover hover:text-fg disabled:opacity-40',
    uploadsList: 'flex max-h-56 flex-col gap-3 overflow-y-auto px-3.5 py-3',
    uploadLine: 'flex items-center gap-2 text-ui',
    uploadName: 'min-w-0 flex-1 truncate',
    uploadNameFailed: 'text-danger-600 dark:text-danger-400',
    uploadWord: 'shrink-0 text-xs text-fg-muted',
    uploadPercent: 'shrink-0 text-xs tabular-nums text-fg-secondary',
    uploadDone: 'shrink-0 text-success-600 dark:text-success-400',
    uploadFailed: 'shrink-0 text-xs text-danger-600 dark:text-danger-400',
    uploadCancel: 'inline-flex size-6 shrink-0 items-center justify-center rounded-md text-fg-muted hover:bg-hover hover:text-fg',
    uploadRetry: 'h-6 shrink-0 rounded-md border border-edge px-2 text-xs font-medium hover:bg-hover',
    uploadTrack: 'h-1.5 overflow-hidden rounded-full bg-hover',
    uploadBar: 'h-full rounded-full bg-[var(--nk-fm-accent)] transition-[width] duration-300',
    // preview
    look: 'nk-fm-preview absolute inset-0 z-50 flex flex-col overflow-hidden rounded-[inherit] bg-neutral-950 text-neutral-100',
    lookInside: 'flex min-h-0 flex-1 flex-col',
    lookHead: 'flex shrink-0 items-center gap-3 border-b border-white/10 py-2.5 ps-4 pe-2',
    lookBadge: 'nk-fm-badge size-8',
    lookNames: 'flex min-w-0 flex-1 flex-col',
    lookName: 'truncate text-sm font-semibold',
    lookMeta: 'truncate text-xs text-neutral-400',
    lookPlace: 'hidden shrink-0 text-xs tabular-nums text-neutral-400 @[32rem]/fm:inline',
    lookDownload: 'inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/15 px-3 text-xs font-medium text-neutral-100 transition-colors hover:bg-white/10',
    lookDownloadText: 'hidden @[36rem]/fm:inline',
    lookOpen: 'inline-flex h-9 items-center rounded-lg bg-neutral-100 px-3 text-xs font-semibold text-neutral-900 transition-colors hover:bg-white',
    control: PREVIEW_CONTROL,
    lookFile: 'relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-6',
    lookPrevious: `${PREVIEW_CONTROL} absolute start-3 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/10`,
    lookNext: `${PREVIEW_CONTROL} absolute end-3 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/10`,
    lookImage: 'max-h-full max-w-full select-none object-contain shadow-2xl',
    lookImageZoomed: 'cursor-grab active:cursor-grabbing',
    lookThumbnail: 'max-h-full max-w-full object-contain shadow-2xl',
    lookVideo: 'max-h-full max-w-full rounded-md bg-black shadow-2xl',
    lookAudio: 'w-full max-w-md',
    lookPdf: 'size-full rounded-md bg-white shadow-2xl',
    lookText: 'size-full overflow-auto rounded-md bg-neutral-900 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-neutral-200',
    lookNone: 'flex flex-col items-center gap-3 text-center',
    lookNoneBadge: 'nk-fm-badge size-20 rounded-2xl',
    lookNoneIcon: 'size-10',
    lookNoneText: 'text-sm text-neutral-300',
    lookNoneDownload: 'inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-medium hover:bg-white/15',
    zoom: 'absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-0.5 rounded-xl border border-white/10 bg-neutral-950/85 p-1',
    zoomButton: `${PREVIEW_CONTROL} size-8`,
    zoomPercent: 'w-12 text-center text-xs tabular-nums',
    zoomFit: 'h-8 rounded-lg px-2.5 text-xs hover:bg-white/10',
    strip: 'hidden shrink-0 items-center justify-center gap-2 overflow-x-auto border-t border-white/10 px-4 py-2.5 @[32rem]/fm:flex',
    stripItem: 'relative h-12 w-16 shrink-0 overflow-hidden rounded-md transition-opacity',
    stripCurrent: 'opacity-100 ring-2 ring-white',
    stripOther: 'opacity-50 hover:opacity-80',
    stripImage: 'size-full object-cover',
    stripBlank: 'nk-fm-tile flex size-full items-center justify-center',
} as const;

/** x-transition.opacity.duration.120ms on the drop overlay: what Alpine's helper writes at each stage. */
export function dropOverlayStyle(stage: Stage): Record<string, string | number> | undefined {
    const during = { transformOrigin: 'center', transitionDelay: '0s', transitionProperty: 'opacity, transform', transitionDuration: '0.12s', transitionTimingFunction: 'cubic-bezier(0.4, 0.0, 0.2, 1)' };
    if (stage === 'hidden') return { display: 'none' };
    if (stage === 'shown') return undefined;
    const out = stage === 'enter-from' || stage === 'leave-to';
    return { opacity: out ? 0 : 1, transform: 'scale(1)', ...during };
}

/**
 * "Move to" by touch: the folders in the place of the selection's bar, which is hidden then (by
 * the view, and by the stylesheet when narrow), at the foot of the files as the bar is.
 */
export const TOUCH_PICKER_STYLE = { bottom: '0.875rem', marginBottom: '0' } as const;

/** The lasso's box. */
export const lassoStyle = (lasso: Box) => ({ left: `${lasso.left}px`, top: `${lasso.top}px`, width: `${lasso.right - lasso.left}px`, height: `${lasso.bottom - lasso.top}px` });
/** How deep a folder's row is, in the side panel's tree and in "Move to": the stylesheet draws it that far in. */
export const treeDepth = (row: TreeRow) => ({ '--nk-fm-depth': row.depth });
/** Where the side panel is: its first shortcut only at the top, a folder of the tree further down. */
export const atShortcut = (state: FileManagerComponent, id: string) => state.activeShortcut === id && !(state.atHome && state.path.length > 0);
/** Under a name where the list is too narrow for columns. */
export const underName = (entry: FileManagerEntry) => entry.sizeLabel + (entry.modifiedLabel ? ` · ${entry.modifiedLabel}` : '');

/** A menu's size, less the scale it folds and unfolds by (menu-morph.ts). */
function menuSize(el: HTMLElement) {
    const { width, height } = el.getBoundingClientRect();
    const [x = 1, y = x] = (getComputedStyle(el).scale ?? '').split(' ').map(Number).filter((n) => n > 0);
    return { width: width / x, height: height / y };
}

/** The app's side of the engine. */
export interface FileManagerPage {
    /** The provider's words. */
    t(key: string, params?: Record<string, string | number>, otherwise?: string): string;
}

/** The members the script keeps for itself: nothing is drawn from them. */
const QUIET = ['_press', '_pressFired', '_lastPointer', '_lassoJust', '_previewAbort', '_dragDepth', '_lastIndex', '_searchTimer'];

function fileManagerComponent(config: FileManagerEngineOptions, page: FileManagerPage) {
    /** The script's t(): the app's words, or its own. Where a line counts, the count is said even if the line forgot it. */
    const t = (key: string, fallback: string, params?: Record<string, string>): string => {
        const text = page.t(key, params, fallback);
        return key === 'itemsSelected' && params && !text.includes(params.count) ? `${params.count} ${text}` : text;
    };
    const decorate = (node: FileManagerNode, locale?: string): FileManagerEntry => decorateNode(node, locale, Date.now(), { t });
    // The files being sent, kept out of the drawn state, for Retry.
    const uploadFiles = new Map<string, File>();
    let onUploadEvent: ((event: Event) => void) | null = null;
    let watch: DragWatch | null = null;
    let spring = 0;

    const component = {
        // State
        tree: config.items as FileManagerNode[],
        path: [...config.path] as string[],
        view: config.view as 'list' | 'grid',
        thumbSize: Math.max(1, Math.min(5, Math.round(config.thumbSize))),
        kindFilter: null as string | null,
        searchFocus: false,
        sidebar: config.sidebar,
        shortcuts: config.shortcuts as Array<{ id: string; label: string }>,
        sidebarOpen: false,
        expanded: [] as string[],
        activeShortcut: (config.shortcuts[0]?.id ?? null) as string | null,
        /** The tree the side panel draws: the home items, kept while another shortcut shows. */
        treeSource: config.items as FileManagerNode[],
        treeDrop: null as string | null,
        inlineCreate: config.inlineCreate,
        /** The name being typed: a rename, or a new folder (`isNew`). */
        editing: null as null | { id: string; draft: string; error: NameError; isNew: boolean; original: string },
        /** Copied or cut entries waiting for Paste. */
        clipboard: null as null | { mode: 'copy' | 'cut'; ids: string[]; items: FileManagerNode[] },
        movePicker: false,
        /** Selecting by touch (a long press) — the selection's actions then sit on top. */
        touchSelect: false,
        /** The lasso being drawn, in the list's own coordinates. */
        lasso: null as Box | null,
        _lassoJust: false,
        preview: config.preview,
        /** The file shown in the viewer, by id. */
        previewing: null as string | null,
        previewZoom: 1,
        previewPan: { x: 0, y: 0 },
        previewText: null as string | null,
        previewLoading: false,
        previewFailed: false,
        _previewAbort: null as AbortController | null,
        uploadPicker: config.uploadPicker,
        uploads: [] as Upload[],
        uploadsOpen: false,
        uploadsCollapsed: false,
        starrable: config.starrable,
        searchExpanded: false,
        _press: null as null | { timer: number; x: number; y: number },
        _pressFired: false,
        _lastPointer: 'mouse' as string,
        /** A folder created here, shown until the app hands its items back. */
        pendingCreate: null as null | { name: string; tree: FileManagerNode[]; path: string },
        sort: config.sort as FileManagerSort,
        direction: config.direction as 'asc' | 'desc',
        search: '',
        selected: [] as string[],
        focusId: null as string | null,
        detailsOpen: false,
        dropping: false,
        searching: false,
        loading: config.loading,
        announcement: '',
        menu: { open: false, ready: false, x: 0, y: 0, id: null as string | null },
        drag: { ...NO_DRAG },
        /** What the card that follows the pointer shows. */
        carried: null as null | { entry: FileManagerEntry; count: number },
        /** The folder under files that come from the desktop. */
        uploadTarget: null as string | null,

        // Configuration
        sortable: config.sortable,
        filters: config.filters,
        selectable: config.selectable,
        multiple: config.multiple && config.selectable,
        searchable: config.searchable,
        searchMode: config.searchMode,
        searchScope: config.searchScope,
        searchMatcher: config.searchMatcher,
        searchDelay: config.searchDelay,
        details: config.details,
        downloadable: config.downloadable,
        deletable: config.deletable,
        renamable: config.renamable,
        rootLabel: config.rootLabel,
        locale: config.locale,

        _dragDepth: 0,
        _lastIndex: -1,
        _searchTimer: 0 as any,

        init() {
            // Selecting by touch ends with the selection.
            (this as any).$watch('selected', (ids: string[]) => {
                if (ids.length === 0) this.touchSelect = false;
            });

            // The app reports on uploads with window events; an instance only hears its own ids.
            onUploadEvent = (event: Event) => {
                const detail = (event as CustomEvent).detail ?? {};
                const type = event.type === 'file-manager:progress' ? 'progress' : event.type === 'file-manager:uploaded' ? 'uploaded' : 'failed';
                const next = applyUploadEvent(this.uploads, { type, id: String(detail.id ?? ''), progress: detail.progress, message: detail.message });
                if (next === this.uploads) return;
                this.uploads = next;
                const upload = next.find((item) => item.id === String(detail.id));
                if (upload && type === 'uploaded') this.announce(t('uploadedName', '{name} uploaded', { name: upload.name }));
                if (upload && type === 'failed') this.announce(t('failedName', '{name} failed', { name: upload.name }));
            };
            for (const name of UPLOAD_EVENTS) window.addEventListener(name, onUploadEvent);

            // A remote search is the host's job: debounce, then hand over the query.
            (this as any).$watch('search', (value: string) => {
                if (this.searchMode !== 'remote') return;

                clearTimeout(this._searchTimer);
                this.searching = true;

                this._searchTimer = setTimeout(() => {
                    this.searching = false;
                    this.emit('search', {
                        query: value.trim(),
                        scope: this.searchScope,
                        path: [...this.path],
                    });
                }, this.searchDelay);
            });
        },

        /* ---------------------------------------------------------------- */
        /* Naming in place                                                   */
        /* ---------------------------------------------------------------- */

        /** The new folder's row: while it is named, then until the app's items come back. */
        get draftFolder(): FileManagerNode | null {
            if (this.isGlobalSearch) return null;
            if (this.editing?.isNew) return { id: NEW_ID, name: this.editing.draft || ' ', type: 'folder', children: [] };
            const pending = this.pendingCreate;
            if (pending && pending.tree === this.tree && pending.path === this.path.join('/')) {
                return { id: NEW_ID, name: pending.name, type: 'folder', children: [] };
            }

            return null;
        },

        isEditing(id: string): boolean {
            return this.editing?.id === id;
        },

        /** Turn an entry's name into a field, its stem selected. */
        startRename(entry: FileManagerEntry) {
            if (!this.renamable || entry.id === NEW_ID) return;

            this.closeMenu();
            this.editing = { id: entry.id, draft: entry.name, error: null, isNew: false, original: entry.name };
            this.focusNameField(stemRange(entry.name));
        },

        /** A new folder row at the top, its name selected, ready to type over. */
        startCreate() {
            this.closeMenu();
            // A type filter could hide the new folder: back to everything.
            this.kindFilter = null;

            const base = t('newFolderName', 'New folder');
            const taken = this.currentNodes.map((node) => node.name.toLowerCase());
            let name = base;
            for (let n = 2; taken.includes(name.toLowerCase()); n++) name = `${base} ${n}`;

            this.clearSelection();
            this.editing = { id: NEW_ID, draft: name, error: null, isNew: true, original: '' };
            this.focusNameField([0, name.length]);
        },

        focusNameField(range: [number, number]) {
            (this as any).$nextTick(() => {
                const input = (this as any).$root?.querySelector?.(`[data-entry="${CSS.escape(this.editing?.id ?? '')}"] [data-fm-name-input]`) as HTMLInputElement | null;
                input?.focus();
                input?.setSelectionRange(range[0], range[1]);
                input?.closest('[data-entry]')?.scrollIntoView({ block: 'nearest' });
            });
        },

        nameErrorText(): string {
            const error = this.editing?.error;
            if (error === 'empty') return t('nameEmpty', 'Type a name');
            if (error === 'slash') return t('nameSlash', 'A name cannot hold / or \\');
            if (error === 'taken') return t('nameTaken', 'Something here already has this name');

            return '';
        },

        /** Enter: check the name, then rename or create — or say what is wrong and stay. */
        commitName() {
            const editing = this.editing;
            if (!editing) return;

            const name = editing.draft.trim();
            const siblings = this.currentNodes.filter((node) => String(node.id) !== editing.id).map((node) => node.name);
            const error = nameError(name, siblings, editing.isNew ? undefined : editing.original);
            if (error) {
                this.editing = { ...editing, error };
                return;
            }

            this.editing = null;

            if (editing.isNew) {
                this.pendingCreate = { name, tree: this.tree, path: this.path.join('/') };
                this.emit('new-folder', { path: [...this.path], name });
                this.announce(t('folderCreated', '{name} created', { name }));
                return;
            }

            if (name === editing.original) return;

            const node = this.findNode(this.tree, editing.id);
            if (!node) return;
            const before = this.raw(decorate(node, this.locale));
            node.name = name;
            this.tree = [...this.tree];
            if (this.pendingCreate) this.pendingCreate = { ...this.pendingCreate, tree: this.tree };
            this.emit('rename', { items: [before], name, path: [...this.path] });
            this.announce(t('renamedTo', 'Renamed to {name}', { name }));
        },

        cancelName() {
            this.editing = null;
        },

        /** Is the side panel showing the home items (first shortcut, or no shortcuts)? */
        get atHome(): boolean {
            return this.activeShortcut === null || this.activeShortcut === this.shortcuts[0]?.id;
        },

        /** Rows of the side panel's folder tree. */
        get treeRows(): TreeRow[] {
            return folderRows(this.atHome ? this.tree : this.treeSource, new Set(this.expanded));
        },

        isOpenFolder(row: TreeRow): boolean {
            return this.atHome && row.path.join('/') === this.path.join('/');
        },

        toggleFolder(id: string) {
            this.expanded = this.expanded.includes(id)
                ? this.expanded.filter((other) => other !== id)
                : [...this.expanded, id];
        },

        /** Open a folder from the tree: back to the home items first if a shortcut was showing. */
        openFolder(path: string[]) {
            if (!this.atHome) this.pickShortcut(this.shortcuts[0].id);
            this.path = [...path];
            this.sidebarOpen = false;
            this.afterNavigate();
        },

        pickShortcut(id: string) {
            this.sidebarOpen = false;
            if (this.activeShortcut === id && this.path.length === 0) return;

            // Leaving home: keep its tree for the panel while the app shows other items.
            if (this.atHome) this.treeSource = this.tree;
            this.activeShortcut = id;
            this.path = [];
            this.emit('shortcut', { id });
            this.afterNavigate();
        },

        onTreeDragOver(event: DragEvent, row: TreeRow) {
            if (!this.drag.active || !this.atHome) return;
            if (this.drag.ids.some((id) => id === row.id || this.isSelfOrDescendant(id, row.id))) return;
            event.preventDefault();
            if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
            this.treeDrop = row.id;
            this.aim({ target: null, position: null, crumb: undefined, here: false });
        },

        onTreeDrop(event: DragEvent, row: TreeRow) {
            event.preventDefault();
            const ids = this.drag.active ? [...this.drag.ids] : [];
            this.settle(event.currentTarget as HTMLElement);
            this.treeDrop = null;
            if (ids.length) this.glide(() => this.moveInto(ids, row.id));
        },

        /**
         * Move entries of the open folder into any folder of the tree (null: the top).
         * Never into themselves or one of their own folders.
         */
        moveInto(ids: string[], folderId: string | null) {
            if (folderId !== null && ids.some((id) => id === folderId || this.isSelfOrDescendant(id, folderId))) return;
            if (folderId !== null && !this.findNode(this.tree, folderId)) return;

            // Taken from wherever they are in the tree; those already in the target stay put.
            const moving: FileManagerNode[] = [];
            const strip = (nodes: FileManagerNode[], parent: string | null): FileManagerNode[] =>
                nodes.filter((node) => {
                    if (parent !== folderId && ids.includes(String(node.id))) {
                        moving.push(node);
                        return false;
                    }
                    if (Array.isArray(node.children)) node.children = strip(node.children, String(node.id));
                    return true;
                });

            const next = strip(this.tree, null);
            if (moving.length === 0) return;

            const target = folderId === null ? null : this.findNode(next, folderId);
            if (target) target.children = [...(target.children ?? []), ...moving];
            this.tree = target ? [...next] : [...next, ...moving];

            this.announce(t('itemsMoved', '{count} moved', { count: String(moving.length) }));
            this.emit('move', {
                items: moving,
                target: target ? this.raw(decorate(target, this.locale)) : null,
                position: 'inside',
                path: [...this.path],
            });
            this.selected = [];
            this.emitSelection();
        },

        /* ---------------------------------------------------------------- */
        /* Move to, copy, cut, paste                                          */
        /* ---------------------------------------------------------------- */

        /** Every folder, unfolded, for the "Move to" list. */
        get moveRows(): TreeRow[] {
            return folderRows(this.tree, new Set(allFolderIds(this.tree)));
        },

        canMoveTo(folderId: string): boolean {
            if (folderId === (this.path[this.path.length - 1] ?? null)) return false;

            return !this.selected.some((id) => id === folderId || this.isSelfOrDescendant(id, folderId));
        },

        moveTo(folderId: string | null) {
            this.movePicker = false;
            this.moveInto([...this.selected], folderId);
        },

        copySelection() {
            if (this.selected.length === 0) return;
            this.clipboard = { mode: 'copy', ids: [...this.selected], items: this.selectedEntries.map((entry) => this.raw(entry)) };
            this.announce(t('itemsCopied', '{count} copied', { count: String(this.selected.length) }));
        },

        cutSelection() {
            if (this.selected.length === 0) return;
            this.clipboard = { mode: 'cut', ids: [...this.selected], items: this.selectedEntries.map((entry) => this.raw(entry)) };
            this.announce(t('itemsCut', '{count} cut — paste them in another folder', { count: String(this.selected.length) }));
        },

        isCut(id: string): boolean {
            return this.clipboard?.mode === 'cut' && this.clipboard.ids.includes(id);
        },

        /** Into the open folder: a copy is the app's to make; a cut moves at once. */
        paste() {
            const clipboard = this.clipboard;
            if (!clipboard) return;

            const folderId = this.path[this.path.length - 1] ?? null;
            if (clipboard.mode === 'cut') {
                this.clipboard = null;
                this.moveInto(clipboard.ids, folderId);
                return;
            }

            const folder = folderId === null ? null : this.findNode(this.tree, folderId);
            this.emit('copy', {
                items: clipboard.items,
                target: folder ? this.raw(decorate(folder, this.locale)) : null,
                path: [...this.path],
            });
        },

        /* ---------------------------------------------------------------- */
        /* Stars and touch                                                    */
        /* ---------------------------------------------------------------- */

        toggleStar(entry: FileManagerEntry) {
            if (!this.starrable) return;
            const node = this.findNode(this.tree, entry.id);
            if (!node) return;

            node.starred = !node.starred;
            this.tree = [...this.tree];
            this.emit('star', { item: this.raw(decorate(node, this.locale)), starred: node.starred });
            this.announce(node.starred ? t('addedToFavorites', 'Added to favourites') : t('removedFromFavorites', 'Removed from favourites'));
        },

        /**
         * A finger held on a file (half a second, without moving) starts selecting by touch:
         * then each tap ticks or unticks. Scrolling or moving cancels it.
         */
        onPressStart(event: PointerEvent, entry: FileManagerEntry) {
            this._lastPointer = event.pointerType;
            if (event.pointerType !== 'touch' || !this.selectable || entry.id === NEW_ID) return;

            const target = event.currentTarget as HTMLElement;
            const cancel = () => {
                if (this._press) window.clearTimeout(this._press.timer);
                this._press = null;
                target.removeEventListener('pointermove', move);
                target.removeEventListener('pointerup', cancel);
                target.removeEventListener('pointercancel', cancel);
            };
            const move = (moveEvent: PointerEvent) => {
                if (this._press && Math.hypot(moveEvent.clientX - this._press.x, moveEvent.clientY - this._press.y) > 8) cancel();
            };

            this._press = {
                x: event.clientX,
                y: event.clientY,
                timer: window.setTimeout(() => {
                    cancel();
                    this._pressFired = true;
                    this.touchSelect = true;
                    if (!this.isSelected(entry.id)) this.selected = this.multiple ? [...this.selected, entry.id] : [entry.id];
                    this.focusId = entry.id;
                    this.emitSelection();
                    navigator.vibrate?.(10);
                }, LONG_PRESS_MS),
            };
            target.addEventListener('pointermove', move);
            target.addEventListener('pointerup', cancel);
            target.addEventListener('pointercancel', cancel);
        },

        /* ---------------------------------------------------------------- */
        /* Uploads                                                            */
        /* ---------------------------------------------------------------- */

        pickFiles() {
            ((this as any).$refs.filePicker as HTMLInputElement | undefined)?.click();
        },

        /** Files picked or dropped: listed in the panel, handed to the app with their ids. */
        startUploads(files: File[], into: string | null = null) {
            if (files.length === 0) return;

            const queued = queueFiles(files, () => `fm-${Math.random().toString(36).slice(2, 10)}`);
            queued.forEach((upload, index) => uploadFiles.set(upload.id, files[index]));
            this.uploads = [...this.uploads.filter((upload) => upload.status !== 'cancelled'), ...queued];
            this.uploadsOpen = true;
            this.uploadsCollapsed = false;

            this.announce(t('filesAdded', '{count} file(s) added', { count: String(files.length) }));
            this.emit('upload', {
                files,
                path: into ? [...this.path, into] : [...this.path],
                uploads: queued.map((upload) => ({ id: upload.id, name: upload.name, size: upload.size, file: uploadFiles.get(upload.id) })),
            });
        },

        cancelUpload(id: string) {
            this.uploads = applyUploadEvent(this.uploads, { type: 'cancel', id });
            this.emit('upload-cancel', { id });
        },

        retryUpload(id: string) {
            const next = applyUploadEvent(this.uploads, { type: 'retry', id });
            if (next === this.uploads) return;
            this.uploads = next;
            this.emit('upload-retry', { id, file: uploadFiles.get(id) ?? null });
        },

        get uploadSummaryNow(): { active: number; done: number; failed: number } {
            return uploadSummary(this.uploads);
        },

        get uploadTitle(): string {
            const summary = this.uploadSummaryNow;
            return summary.active > 0
                ? t('uploadingCount', 'Uploading {count} files', { count: String(summary.active) })
                : t('uploadedCount', '{count} files uploaded', { count: String(summary.done) });
        },

        /** Only once nothing is still going. */
        closeUploads() {
            if (this.uploadSummaryNow.active > 0) return;
            for (const upload of this.uploads) uploadFiles.delete(upload.id);
            this.uploads = [];
            this.uploadsOpen = false;
        },

        /* ---------------------------------------------------------------- */
        /* Quick look                                                         */
        /* ---------------------------------------------------------------- */

        /** The files the viewer steps through: the list's files, in its order. */
        get previewList(): FileManagerEntry[] {
            return this.entries.filter((entry) => !entry.isFolder && entry.id !== NEW_ID);
        },

        get previewEntry(): FileManagerEntry | null {
            return this.previewing ? this.previewList.find((entry) => entry.id === this.previewing) ?? null : null;
        },

        /** How the viewer shows the file. */
        get previewMode(): 'image' | 'thumbnail' | 'video' | 'audio' | 'pdf' | 'text' | 'loading' | 'none' {
            const entry = this.previewEntry;
            if (!entry || this.previewFailed) return 'none';
            if (entry.kind === 'image') return entry.url ? 'image' : entry.thumbnail ? 'thumbnail' : 'none';
            if (!entry.url) return entry.thumbnail ? 'thumbnail' : 'none';
            if (entry.kind === 'video') return 'video';
            if (entry.kind === 'audio') return 'audio';
            if (entry.kind === 'pdf') return 'pdf';
            if (entry.kind === 'text' || entry.kind === 'code') return this.previewLoading ? 'loading' : this.previewText !== null ? 'text' : 'none';

            return 'none';
        },

        previewIndex(): number {
            return this.previewList.findIndex((entry) => entry.id === this.previewing);
        },

        previewPosition(): string {
            return t('positionOf', '{index} of {total}', { index: String(this.previewIndex() + 1), total: String(this.previewList.length) });
        },

        previewMeta(): string {
            const entry = this.previewEntry;
            if (!entry) return '';
            const size = entry.width && entry.height ? `${entry.width} × ${entry.height}` : null;

            return [entry.typeLabel, entry.sizeLabel, size, entry.modifiedLabel].filter(Boolean).join(' · ');
        },

        openPreview(entry: FileManagerEntry) {
            if (entry.isFolder || entry.id === NEW_ID) return;

            const opening = this.previewing === null;
            this.previewing = entry.id;
            this.previewZoom = 1;
            this.previewPan = { x: 0, y: 0 };
            this.previewFailed = false;
            this.previewText = null;
            this.focusId = entry.id;
            this.loadPreviewText(entry);
            this.emit('preview', { item: this.raw(entry), path: [...this.path] });

            if (opening) (this as any).$nextTick(() => ((this as any).$refs.preview as HTMLElement | undefined)?.focus());
        },

        closePreview() {
            const id = this.previewing;
            this._previewAbort?.abort();
            this.previewing = null;
            this.previewText = null;

            // Focus goes back to the list, on the file it came from (the list carries the focus;
            // its rows are marked by `focusId`).
            if (id) this.focusId = id;
            (this as any).$nextTick(() => {
                const root = (this as any).$root as HTMLElement;
                root.querySelector<HTMLElement>('[role="listbox"]')?.focus({ preventScroll: true });
            });
        },

        previewStep(delta: 1 | -1) {
            const next = this.previewList[this.previewIndex() + delta];
            if (next) this.openPreview(next);
        },

        /** Text and code are read, at most 512 KB of them. */
        async loadPreviewText(entry: FileManagerEntry) {
            this._previewAbort?.abort();
            if (!(entry.kind === 'text' || entry.kind === 'code') || !entry.url) return;

            const abort = new AbortController();
            this._previewAbort = abort;
            this.previewLoading = true;

            try {
                const response = await fetch(entry.url, { signal: abort.signal, credentials: 'same-origin' });
                if (!response.ok || !response.body) throw new Error(String(response.status));

                const reader = response.body.getReader();
                const decoder = new TextDecoder();
                let text = '';
                let bytes = 0;
                let cut = false;
                for (;;) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    bytes += value.length;
                    text += decoder.decode(value, { stream: true });
                    if (bytes >= PREVIEW_TEXT_LIMIT) {
                        cut = true;
                        await reader.cancel();
                        break;
                    }
                }
                if (this.previewing !== entry.id) return;
                this.previewText = cut ? `${text.slice(0, PREVIEW_TEXT_LIMIT)}\n…` : text;
            } catch {
                if (this.previewing === entry.id && !abort.signal.aborted) this.previewFailed = true;
            } finally {
                if (this._previewAbort === abort) this.previewLoading = false;
            }
        },

        zoomPreview(direction: 1 | -1) {
            this.previewZoom = Math.min(5, Math.max(1, Math.round(this.previewZoom * (direction === 1 ? 1.25 : 0.8) * 100) / 100));
            if (this.previewZoom === 1) this.previewPan = { x: 0, y: 0 };
        },

        fitPreview() {
            this.previewZoom = 1;
            this.previewPan = { x: 0, y: 0 };
        },

        onPreviewWheel(event: WheelEvent) {
            if (this.previewMode !== 'image' || !(event.ctrlKey || event.metaKey)) return;
            event.preventDefault();
            this.zoomPreview(event.deltaY < 0 ? 1 : -1);
        },

        /** Drag a zoomed picture around. */
        startPreviewPan(event: PointerEvent) {
            if (this.previewZoom <= 1) return;
            event.preventDefault();
            const target = event.currentTarget as HTMLElement;
            const start = { x: event.clientX - this.previewPan.x, y: event.clientY - this.previewPan.y };
            const move = (moveEvent: PointerEvent) => {
                this.previewPan = { x: moveEvent.clientX - start.x, y: moveEvent.clientY - start.y };
            };
            const end = () => {
                target.removeEventListener('pointermove', move);
                target.removeEventListener('pointerup', end);
                target.removeEventListener('pointercancel', end);
            };
            target.setPointerCapture?.(event.pointerId);
            target.addEventListener('pointermove', move);
            target.addEventListener('pointerup', end);
            target.addEventListener('pointercancel', end);
        },

        /** Keys in the viewer: arrows step, Escape or Space close, + and − zoom, Tab stays inside. */
        onPreviewKey(event: KeyboardEvent) {
            const dialog = event.currentTarget as HTMLElement;
            const onButton = (event.target as HTMLElement)?.closest?.('button, video, audio');

            if (event.key === 'Escape' || (event.key === ' ' && !onButton)) {
                event.preventDefault();
                this.closePreview();
            } else if (event.key === 'ArrowRight' && !onButton) {
                event.preventDefault();
                this.previewStep(1);
            } else if (event.key === 'ArrowLeft' && !onButton) {
                event.preventDefault();
                this.previewStep(-1);
            } else if ((event.key === '+' || event.key === '=') && this.previewMode === 'image') {
                this.zoomPreview(1);
            } else if (event.key === '-' && this.previewMode === 'image') {
                this.zoomPreview(-1);
            } else if (event.key === 'Tab') {
                const focusable = Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled]), [href], video, audio, iframe, [tabindex]:not([tabindex="-1"])'))
                    .filter((element) => element.offsetParent !== null);
                if (focusable.length === 0) return event.preventDefault();
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            }
        },

        /* ---------------------------------------------------------------- */
        /* Lasso                                                              */
        /* ---------------------------------------------------------------- */

        /**
         * A mouse drag from an empty spot of the list draws a box; what it touches is
         * selected (Ctrl/⌘ adds to the selection). Never by touch, so fingers scroll.
         */
        startLasso(event: PointerEvent) {
            if (event.pointerType !== 'mouse' || event.button !== 0 || !this.multiple) return;
            const target = event.target as HTMLElement;
            if (target.closest('[data-entry], button, input, a, label, [data-fm-selection-bar]')) return;

            const list = event.currentTarget as HTMLElement;
            const origin = list.getBoundingClientRect();
            const at = (x: number, y: number) => ({ x: x - origin.left + list.scrollLeft, y: y - origin.top + list.scrollTop });

            // Measured once, at the start: every entry's box in the list's own coordinates.
            const boxes = Array.from(list.querySelectorAll<HTMLElement>('[data-entry]'))
                .filter((element) => element.offsetParent !== null && element.dataset.entry !== NEW_ID)
                .map((element) => {
                    const rect = element.getBoundingClientRect();
                    const corner = at(rect.left, rect.top);
                    return { id: element.dataset.entry!, left: corner.x, top: corner.y, right: corner.x + rect.width, bottom: corner.y + rect.height };
                });

            const start = at(event.clientX, event.clientY);
            const before = event.ctrlKey || event.metaKey ? [...this.selected] : [];
            let moved = false;

            const move = (moveEvent: PointerEvent) => {
                const now = at(moveEvent.clientX, moveEvent.clientY);
                if (!moved && Math.hypot(now.x - start.x, now.y - start.y) < 4) return;
                moved = true;
                this.lasso = boxFrom(start, now);
                this.selected = [...new Set([...before, ...hits(this.lasso, boxes)])];
            };
            const end = () => {
                list.removeEventListener('pointermove', move);
                list.removeEventListener('pointerup', end);
                list.removeEventListener('pointercancel', end);
                this.lasso = null;
                if (moved) {
                    this._lassoJust = true;
                    this.emitSelection();
                }
            };

            list.setPointerCapture?.(event.pointerId);
            list.addEventListener('pointermove', move);
            list.addEventListener('pointerup', end);
            list.addEventListener('pointercancel', end);
        },

        /** A click on an empty spot clears the selection — not the click ending a lasso. */
        onBodyClick() {
            if (this._lassoJust) {
                this._lassoJust = false;
                return;
            }
            this.clearSelection();
        },

        destroy() {
            if (onUploadEvent) for (const name of UPLOAD_EVENTS) window.removeEventListener(name, onUploadEvent);
            clearTimeout(this._searchTimer);
            clearTimeout(spring);
            watch?.end();
        },

        /* ---------------------------------------------------------------- */
        /* Derived state                                                     */
        /* ---------------------------------------------------------------- */

        /** Folder nodes matching the current path, from the root down. */
        get trail(): Array<{ id: string | null; name: string }> {
            const shortcut = this.atHome ? null : this.shortcuts.find((item) => item.id === this.activeShortcut);
            const crumbs: Array<{ id: string | null; name: string }> = [
                { id: null, name: shortcut?.label ?? this.rootLabel },
            ];

            let level = this.tree;

            for (const id of this.path) {
                const folder = level.find((node) => String(node.id) === id);
                if (!folder) break;

                crumbs.push({ id: String(folder.id), name: folder.name });
                level = folder.children ?? [];
            }

            return crumbs;
        },

        /**
         * Breadcrumb as displayed: a deep path collapses its middle behind an
         * ellipsis so the toolbar never pushes the actions off screen.
         */
        get visibleTrail(): Array<{ id: string | null; name: string; ellipsis?: boolean }> {
            const trail = this.trail;
            if (trail.length <= TRAIL_VISIBLE + 1) return trail;

            return [
                trail[0],
                { id: trail[trail.length - TRAIL_VISIBLE - 1].id, name: '…', ellipsis: true },
                ...trail.slice(-TRAIL_VISIBLE),
            ];
        },

        /** Raw nodes of the folder currently open. */
        get currentNodes(): FileManagerNode[] {
            let level = this.tree;

            for (const id of this.path) {
                const folder = level.find((node) => String(node.id) === id);
                if (!folder) return [];
                level = folder.children ?? [];
            }

            return level;
        },

        /** The query, normalised once for every matcher call. */
        get query(): string {
            return this.search.trim().toLowerCase();
        },

        /**
         * Does an entry match the current query?
         *
         * `searchMatcher` names a global function `(entry, query, manager) => boolean`,
         * so an app can search on tags, owners, full text… without forking the
         * component. Falls back to a name match.
         */
        matches(entry: FileManagerEntry, query: string): boolean {
            if (!query) return true;

            const custom = this.resolveMatcher();
            if (custom) return !!custom(entry, query, this);

            return entry.name.toLowerCase().includes(query);
        },

        /**
         * Resolve `searchMatcher` to a function. Accepts a bare global name
         * (`"searchFiles"`) or a dotted path (`"App.search.files"`) so an app can
         * namespace its helpers instead of polluting `window`.
         */
        resolveMatcher(): ((entry: FileManagerEntry, query: string, manager: any) => boolean) | null {
            if (typeof this.searchMatcher === 'function') return this.searchMatcher as any;
            if (!this.searchMatcher) return null;

            const found = String(this.searchMatcher)
                .split('.')
                .reduce<any>((scope, key) => (scope == null ? undefined : scope[key]), window as any);

            return typeof found === 'function' ? found : null;
        },

        /** Every node of the tree, each carrying the folder path that holds it. */
        _flatten(nodes: FileManagerNode[], trail: Array<{ id: string; name: string }>, out: FileManagerEntry[]) {
            for (const node of nodes) {
                const entry = decorate(node, this.locale);
                entry.pathIds = trail.map((crumb) => crumb.id);
                entry.pathNames = trail.map((crumb) => crumb.name);
                out.push(entry);

                if (Array.isArray(node.children) && node.children.length > 0) {
                    this._flatten(node.children, [...trail, { id: String(node.id), name: node.name }], out);
                }
            }
        },

        /** True when the query is being answered from the whole tree. */
        get isGlobalSearch(): boolean {
            return this.searchScope === 'all' && this.query.length > 0 && this.searchMode !== 'remote';
        },

        /** The entries the body shows: searched, sorted, then kept to the picked type. */
        get entries(): FileManagerEntry[] {
            return byGroup(this.baseEntries, this.kindFilter);
        },

        /** Chips offered: the groups present, when there are at least two. */
        get filterGroups(): string[] {
            if (!this.filters) return [];
            const groups = groupsPresent(this.baseEntries);

            return groups.length > 1 ? groups : [];
        },

        groupLabel(group: string): string {
            const [key, fallback] = GROUP_LABELS[group] ?? ['fmGroupDocument', group];

            return t(key, fallback);
        },

        /** The kind whose hue a group's chip shows. */
        groupKind(group: string): string {
            return group === 'document' ? 'doc' : group;
        },

        setKindFilter(group: string | null) {
            if (this.kindFilter === group) return;

            this.kindFilter = group;
            this.clearSelection();
            this.emit('filter', { kind: group });
        },

        /** Decorated, searched and sorted entries, before the type filter. */
        get baseEntries(): FileManagerEntry[] {
            const query = this.query;
            let list: FileManagerEntry[];

            if (this.isGlobalSearch) {
                const all: FileManagerEntry[] = [];
                this._flatten(this.tree, [], all);
                list = all.filter((entry) => this.matches(entry, query));
            } else {
                list = this.currentNodes.map((node) => decorate(node, this.locale));
                const draft = this.draftFolder;
                if (draft) list = [decorate(draft, this.locale), ...list];

                // In remote mode the host already returned the matching items.
                if (this.searchMode !== 'remote') {
                    list = list.filter((entry) => this.matches(entry, query));
                }
            }

            const factor = this.direction === 'desc' ? -1 : 1;

            // Manual order mirrors the underlying tree siblings — used after a drag reorder.
            if (this.sort === 'manual') {
                return list;
            }

            return list.sort((a, b) => {
                // A folder being named stays on top until it exists.
                if (a.id === NEW_ID || b.id === NEW_ID) return a.id === NEW_ID ? -1 : 1;

                // Folders always lead, whatever the sort is.
                if (a.isFolder !== b.isFolder) return a.isFolder ? -1 : 1;

                let comparison = 0;
                if (this.sort === 'size') comparison = (a.size ?? 0) - (b.size ?? 0);
                else if (this.sort === 'modified') comparison = a.modifiedAt - b.modifiedAt;
                else if (this.sort === 'kind') comparison = a.kind.localeCompare(b.kind);

                if (comparison === 0) {
                    comparison = a.name.localeCompare(b.name, this.locale || undefined, { numeric: true, sensitivity: 'base' });
                    return comparison * (this.sort === 'name' ? factor : 1);
                }

                return comparison * factor;
            });
        },

        /** Drag is available when enabled and the list is not a filtered/global search. */
        get canSortEntries(): boolean {
            return this.sortable && !this.isFiltered && this.searchMode !== 'remote';
        },

        dropHint(entryId: string): FileManagerDropPosition | null {
            if (this.uploadTarget === entryId) return 'inside';
            if (!this.drag.active || this.drag.target !== entryId) return null;

            return this.drag.position;
        },

        isDragged(entryId: string): boolean {
            return this.drag.active && this.drag.ids.includes(entryId);
        },

        /** Folders as the grid lays them out: their own section, first. */
        get folderEntries(): FileManagerEntry[] {
            return this.entries.filter((entry) => entry.isFolder);
        },

        get fileEntries(): FileManagerEntry[] {
            return this.entries.filter((entry) => !entry.isFolder);
        },

        /** Narrowest card for the current size step, in px. */
        get thumbWidth(): number {
            return THUMB_WIDTHS[this.thumbSize - 1] ?? THUMB_WIDTHS[2];
        },

        setThumbSize(size: number) {
            const next = Math.max(1, Math.min(5, Math.round(Number(size) || 3)));
            this.thumbSize = next;
            this.emit('thumb-size', { size: next });
        },

        get isEmpty(): boolean {
            return this.entries.length === 0;
        },

        get isFiltered(): boolean {
            return this.search.trim().length > 0;
        },

        get selectedEntries(): FileManagerEntry[] {
            return this.entries.filter((entry) => this.selected.includes(entry.id));
        },

        get selectionSize(): string {
            const total = this.selectedEntries.reduce((sum, entry) => sum + (entry.size ?? 0), 0);

            return formatSize(total);
        },

        get allSelected(): boolean {
            return this.entries.length > 0 && this.selected.length === this.entries.length;
        },

        get someSelected(): boolean {
            return this.selected.length > 0 && !this.allSelected;
        },

        get focused(): FileManagerEntry | null {
            return this.entries.find((entry) => entry.id === this.focusId) ?? null;
        },

        /** Item shown in the details panel: the focused one, or the lone selection. */
        get detailed(): FileManagerEntry | null {
            if (this.focused) return this.focused;
            if (this.selectedEntries.length === 1) return this.selectedEntries[0];

            return null;
        },

        get summary(): string {
            const folders = this.entries.filter((entry) => entry.isFolder).length;
            const files = this.entries.length - folders;
            const bytes = this.entries.reduce((sum, entry) => sum + (entry.isFolder ? 0 : entry.size ?? 0), 0);

            return [
                folders ? (folders === 1 ? t('folderCount', '{count} folder', { count: '1' }) : t('foldersCount', '{count} folders', { count: String(folders) })) : null,
                files === 1 ? t('fileCount', '{count} file', { count: '1' }) : t('filesCount', '{count} files', { count: String(files) }),
                bytes ? formatSize(bytes) : null,
            ].filter(Boolean).join(' · ');
        },

        icon(entry: FileManagerEntry): string {
            return ICONS[entry.kind] ?? ICONS.file;
        },

        /** Arrow reflecting the active sort, so the header states the direction. */
        sortIcon(column: string): 'asc' | 'desc' | null {
            if (this.sort !== column) return null;

            return this.direction === 'asc' ? 'asc' : 'desc';
        },

        /* ---------------------------------------------------------------- */
        /* Context menu                                                      */
        /* ---------------------------------------------------------------- */

        get menuEntry(): FileManagerEntry | null {
            return this.entries.find((entry) => entry.id === this.menu.id) ?? null;
        },

        /** Right click acts on the clicked row, keeping an existing multi-selection. */
        openMenu(event: MouseEvent, entry?: FileManagerEntry) {
            event.preventDefault();

            if (entry) {
                if (!this.isSelected(entry.id)) this.select(entry);
                else this.focusId = entry.id;
            }

            // `$el` is the element the expression is bound to — the row when the menu
            // is opened from a row — so resolve the component root from the event.
            const root = this.rootElement(event);
            const bounds = root.getBoundingClientRect();

            // Anchor on the cursor, but stay invisible until measured.
            this.menu = {
                open: true,
                ready: false,
                x: event.clientX - bounds.left,
                y: event.clientY - bounds.top,
                id: entry?.id ?? null,
            };

            // Flip (never clamp) so the menu stays attached to the pointer instead of
            // sliding across the component and over the toolbar. The measurement waits
            // a frame: right after $nextTick the `x-if` branches are still swapping and
            // the menu reports a taller, transient box.
            (this as any).$nextTick(() => {
                requestAnimationFrame(() => {
                    const el = root.querySelector('[data-slot="file-manager-menu"]') as HTMLElement | null;
                    if (!el) {
                        this.menu = { ...this.menu, ready: true };
                        return;
                    }

                    const menu = menuSize(el);
                    const gutter = 8;
                    let { x, y } = this.menu;

                    if (x + menu.width > bounds.width - gutter) x = Math.max(gutter, x - menu.width);
                    if (y + menu.height > bounds.height - gutter) y = Math.max(gutter, y - menu.height);

                    this.menu = { ...this.menu, x, y, ready: true };
                });
            });
        },

        /** The menu of an entry, opened under one of its buttons ("…" on a row or a card). */
        openMenuAt(entry: FileManagerEntry, anchor: HTMLElement) {
            const box = anchor.getBoundingClientRect();
            const event = { preventDefault() {}, clientX: box.left, clientY: box.bottom + 4, target: anchor };

            this.openMenu(event as unknown as MouseEvent, entry);
        },

        /** The component root, whichever element the caller was bound to. */
        rootElement(event?: Event): HTMLElement {
            const fromEvent = (event?.target as HTMLElement | undefined)?.closest?.('[data-nk-file-manager]');

            return (fromEvent as HTMLElement) ?? ((this as any).$el as HTMLElement).closest('[data-nk-file-manager]') ?? (this as any).$el;
        },

        closeMenu() {
            if (this.menu.open) this.menu = { ...this.menu, open: false, ready: false };
        },

        runMenu(name: string) {
            const entry = this.menuEntry;
            this.closeMenu();

            if (name === 'open' && entry) {
                this.open(entry);
                return;
            }

            if (name === 'preview' && entry) {
                this.open(entry);
                return;
            }

            if (name === 'rename' && entry && this.selected.length <= 1) {
                this.startRename(entry);
                return;
            }

            this.action(name, this.selected.length > 1 ? undefined : entry ?? undefined);
        },

        /* ---------------------------------------------------------------- */
        /* Navigation                                                        */
        /* ---------------------------------------------------------------- */

        open(entry: FileManagerEntry) {
            if (entry.id === NEW_ID) return;

            // A whole-tree result lives somewhere else: move there first.
            if (entry.pathIds && entry.pathIds.join('/') !== this.path.join('/')) {
                this.path = [...entry.pathIds];
            }

            if (entry.isFolder) {
                this.enter(entry.id);
                return;
            }

            if (this.preview) {
                this.openPreview(entry);
                return;
            }

            this.emit('open', { item: this.raw(entry), path: [...this.path] });
        },

        /** Jump to the folder holding a whole-tree result, keeping it selected. */
        reveal(entry: FileManagerEntry) {
            if (!entry.pathIds) return;

            this.path = [...entry.pathIds];
            this.search = '';
            this.selected = [entry.id];
            this.focusId = entry.id;
            this.emitSelection();
        },

        setScope(scope: 'folder' | 'all') {
            if (this.searchScope === scope) return;

            this.searchScope = scope;
            this.clearSelection();
            this.emit('search-scope', { scope, query: this.query });
        },

        enter(id: string) {
            this.path = [...this.path, id];
            this.afterNavigate();
        },

        goTo(id: string | null) {
            if (id === null) {
                this.path = [];
            } else {
                const index = this.path.indexOf(id);
                this.path = index === -1 ? this.path : this.path.slice(0, index + 1);
            }

            this.afterNavigate();
        },

        goUp() {
            if (this.path.length === 0) return;

            this.path = this.path.slice(0, -1);
            this.afterNavigate();
        },

        afterNavigate() {
            this.closeMenu();
            this.clearSelection();
            this.search = '';
            this.kindFilter = null;
            // The open folder's parents unfold in the side panel.
            const parents = this.path.slice(0, -1).filter((id) => !this.expanded.includes(id));
            if (parents.length) this.expanded = [...this.expanded, ...parents];
            this.focusId = null;
            this._lastIndex = -1;

            const current = this.trail[this.trail.length - 1];
            this.announce(t('openedFolder', 'Opened {name}', { name: current?.name ?? this.rootLabel }));
            this.emit('navigate', { path: [...this.path], folder: current?.id ?? null });
        },

        /* ---------------------------------------------------------------- */
        /* Selection                                                         */
        /* ---------------------------------------------------------------- */

        isSelected(id: string): boolean {
            return this.selected.includes(id);
        },

        select(entry: FileManagerEntry, event?: MouseEvent | KeyboardEvent) {
            if (entry.id === NEW_ID) return;
            // The tap that ends a long press has already selected.
            if (this._pressFired) {
                this._pressFired = false;
                return;
            }
            // By touch: a tap ticks while selecting, and opens otherwise.
            if (event instanceof MouseEvent && this._lastPointer === 'touch') {
                if (this.touchSelect) return this.toggle(entry);
                return this.open(entry);
            }
            this.focusId = entry.id;

            if (!this.selectable) {
                this.emit('select', { items: [] });
                return;
            }

            const index = this.entries.findIndex((candidate) => candidate.id === entry.id);
            const additive = !!(event && (event.metaKey || event.ctrlKey));
            const ranged = !!(event && event.shiftKey);

            if (this.multiple && ranged && this._lastIndex !== -1) {
                const [from, to] = this._lastIndex < index ? [this._lastIndex, index] : [index, this._lastIndex];
                this.selected = this.entries.slice(from, to + 1).map((candidate) => candidate.id);
            } else if (this.multiple && additive) {
                this.selected = this.isSelected(entry.id)
                    ? this.selected.filter((id) => id !== entry.id)
                    : [...this.selected, entry.id];
                this._lastIndex = index;
            } else {
                this.selected = [entry.id];
                this._lastIndex = index;
            }

            this.emitSelection();
        },

        toggle(entry: FileManagerEntry) {
            if (!this.selectable) return;

            this.selected = this.isSelected(entry.id)
                ? this.selected.filter((id) => id !== entry.id)
                : (this.multiple ? [...this.selected, entry.id] : [entry.id]);

            this.focusId = entry.id;
            this._lastIndex = this.entries.findIndex((candidate) => candidate.id === entry.id);
            this.emitSelection();
        },

        toggleAll() {
            if (!this.multiple) return;

            this.selected = this.allSelected ? [] : this.entries.map((entry) => entry.id);
            this.emitSelection();
        },

        clearSelection() {
            if (this.selected.length === 0) return;

            this.selected = [];
            this.emitSelection();
        },

        emitSelection() {
            this.announce(this.selected.length
                ? t('itemsSelected', '{count} selected', { count: String(this.selected.length) })
                : t('selectionCleared', 'Selection cleared'));

            this.emit('select', { items: this.selectedEntries.map((entry) => this.raw(entry)) });
        },

        /* ---------------------------------------------------------------- */
        /* Keyboard                                                          */
        /* ---------------------------------------------------------------- */

        onKeydown(event: KeyboardEvent) {
            // The grid shows folders, then files, each in its own section: keys follow that order.
            const grid = this.view === 'grid';
            const entries = grid ? [...this.folderEntries, ...this.fileEntries] : this.entries;
            if (entries.length === 0) return;

            const current = entries.findIndex((entry) => entry.id === this.focusId);
            const folders = this.folderEntries.length;

            const move = (delta: number) => {
                event.preventDefault();
                const next = current === -1
                    ? 0
                    : Math.min(entries.length - 1, Math.max(0, current + delta));
                this.focusEntry(entries[next], event.shiftKey);
            };

            /** Up or down a row of the section the focus is in; past its edge, into the other one. */
            const vertical = (direction: 1 | -1) => {
                if (!grid) return move(direction);
                event.preventDefault();
                if (current === -1) return this.focusEntry(entries[0], event.shiftKey);
                const inFolders = current < folders;
                const start = inFolders ? 0 : folders;
                const end = inFolders ? folders : entries.length;
                const target = current + direction * this.columnCount(inFolders ? 'folderGrid' : 'grid');
                const next = target >= start && target < end
                    ? target
                    : direction === 1
                        ? (inFolders && entries.length > folders ? folders : end - 1)
                        : (!inFolders && folders > 0 ? folders - 1 : start);
                this.focusEntry(entries[next], event.shiftKey);
            };

            if ((event.ctrlKey || event.metaKey) && !event.altKey) {
                const letter = event.key.toLowerCase();
                if (letter === 'c' && this.selected.length) {
                    event.preventDefault();
                    return this.copySelection();
                }
                if (letter === 'x' && this.selected.length) {
                    event.preventDefault();
                    return this.cutSelection();
                }
                if (letter === 'v' && this.clipboard) {
                    event.preventDefault();
                    return this.paste();
                }
            }

            switch (event.key) {
                case 'ArrowDown': return vertical(1);
                case 'ArrowUp': return vertical(-1);
                case 'ArrowRight': if (this.view === 'grid') return move(1); break;
                case 'ArrowLeft': if (this.view === 'grid') return move(-1); break;
                case 'Home': return move(-entries.length);
                case 'End': return move(entries.length);
                case 'Enter':
                    if (this.focused) {
                        event.preventDefault();
                        this.open(this.focused);
                    }
                    return;
                case 'Backspace':
                    event.preventDefault();
                    this.goUp();
                    return;
                case ' ':
                    if (this.focused) {
                        event.preventDefault();
                        // Quick look on a file (Finder, Drive); Ctrl/⌘+Space, or a folder, ticks it.
                        if (this.preview && !this.focused.isFolder && !(event.ctrlKey || event.metaKey)) this.openPreview(this.focused);
                        else this.toggle(this.focused);
                    }
                    return;
                case 'Escape':
                    if (this.menu.open) {
                        this.closeMenu();
                        return;
                    }
                    if (this.clipboard?.mode === 'cut') this.clipboard = null;
                    this.clearSelection();
                    return;
                case 'a':
                    if (event.metaKey || event.ctrlKey) {
                        event.preventDefault();
                        this.selected = entries.map((entry) => entry.id);
                        this.emitSelection();
                    }
                    return;
                case 'Delete':
                    if (this.selected.length > 0) {
                        event.preventDefault();
                        this.action('delete');
                    }
                    return;
                case 'F2':
                    if (this.focused && this.selected.length <= 1) {
                        event.preventDefault();
                        this.startRename(this.focused);
                    }
                    return;
            }
        },

        columnCount(ref: 'grid' | 'folderGrid' = 'grid'): number {
            const grid = (this as any).$refs?.[ref] as HTMLElement | undefined;
            if (!grid) return 1;

            const styles = getComputedStyle(grid).gridTemplateColumns;

            return Math.max(1, styles.split(' ').filter(Boolean).length);
        },

        focusEntry(entry: FileManagerEntry, extend = false) {
            if (!entry) return;

            this.focusId = entry.id;

            if (this.selectable) {
                if (extend && this.multiple) {
                    if (!this.isSelected(entry.id)) this.selected = [...this.selected, entry.id];
                } else {
                    this.selected = [entry.id];
                    this._lastIndex = this.entries.findIndex((candidate) => candidate.id === entry.id);
                }
                this.emitSelection();
            }

            (this as any).$nextTick(() => {
                const node = this.rootElement().querySelector(`[data-entry="${CSS.escape(entry.id)}"]`) as HTMLElement | null;
                node?.scrollIntoView({ block: 'nearest' });
            });
        },

        /* ---------------------------------------------------------------- */
        /* Sorting & view                                                    */
        /* ---------------------------------------------------------------- */

        sortBy(column: FileManagerSort) {
            if (this.sort === column) {
                if (column === 'manual') return;
                this.direction = this.direction === 'asc' ? 'desc' : 'asc';
            } else {
                this.sort = column;
                this.direction = 'asc';
            }

            this.emit('sort', { sort: this.sort, direction: this.direction });
        },

        setView(view: 'list' | 'grid') {
            if (this.view === view) return;

            this.view = view;
            this.emit('view', { view });
        },

        /* ---------------------------------------------------------------- */
        /* Drag & drop (reorder + move into folder)                          */
        /* ---------------------------------------------------------------- */

        onItemDragStart(event: DragEvent, entry: FileManagerEntry) {
            if (!this.canSortEntries) {
                event.preventDefault();
                return;
            }

            const ids = this.isSelected(entry.id) && this.selected.length > 1
                ? [...this.selected]
                : [entry.id];

            this.drag = { ...NO_DRAG, active: true, ids, from: [...this.path] };
            this.carried = { entry, count: ids.length };
            this.focusId = entry.id;

            if (event.dataTransfer) {
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData(INTERNAL_DRAG_MIME, ids.join(','));
                event.dataTransfer.setData('text/plain', ids.join(','));
            }

            const refs = (this as any).$refs;
            watch?.end();
            watch = watchDrag(event, refs?.carried, () => refs?.list, () => this.onItemDragEnd());
        },

        /** Given up, or over without a drop: back to the folder it started from. */
        onItemDragEnd() {
            if (!this.drag.active) return;

            const { from } = this.drag;
            const away = from.join('/') !== this.path.join('/');
            this.settle();
            if (away) {
                this.path = [...from];
                this.afterNavigate();
            }
        },

        /** Lets go of what is dragged; the card that followed the pointer goes into `target`. */
        settle(target: Element | null = null) {
            clearTimeout(spring);
            watch?.end(target);
            watch = null;
            this.treeDrop = null;
            this.drag = { ...NO_DRAG };
        },

        /** Changes what is under the pointer, only when it does: a drag speaks many times a second. */
        aim(place: Partial<typeof NO_DRAG>) {
            const drag = this.drag as Record<string, unknown>;
            if (Object.entries(place).some(([key, value]) => drag[key] !== value)) this.drag = { ...this.drag, ...place };
            if (!this.drag.here && this.drag.crumb === undefined && this.drag.position !== 'inside') this.rest(undefined);
        },

        /** Rested on a folder long enough, it opens, and the drag goes on inside. */
        rest(id: string | null | undefined, open?: () => void) {
            if (this.drag.spring === id) return;
            clearTimeout(spring);
            this.drag = { ...this.drag, spring: id };
            if (id === undefined || !open) return;

            spring = window.setTimeout(() => {
                if (!this.drag.active || this.drag.spring !== id) return;
                open();
                this.drag = { ...this.drag, target: null, position: null, crumb: undefined, spring: undefined };
            }, SPRING_MS);
        },

        /** The folder what is dragged comes from; null at the top. */
        get dragHome(): string | null {
            return this.drag.from[this.drag.from.length - 1] ?? null;
        },

        /** Where it would go, in words, on the card that follows the pointer. */
        get dropLabel(): string {
            const { active, target, position, crumb, here } = this.drag;
            if (!active) return '';

            let name: string | undefined;
            if (this.treeDrop) name = this.findNode(this.tree, this.treeDrop)?.name;
            else if (target && position === 'inside') name = this.findNode(this.tree, target)?.name;
            else if (crumb !== undefined) name = crumb === null ? this.rootLabel ?? '' : this.findNode(this.tree, crumb)?.name;
            else if (here || (target && this.dragHome !== this.openId)) name = this.trail[this.trail.length - 1]?.name;

            return name ? `${t('moveTo', 'Move to')} ${name}` : '';
        },

        /** The folder the files of the desktop go to. */
        get uploadLabel(): string {
            return (this.uploadTarget && this.findNode(this.tree, this.uploadTarget)?.name) || (this.trail[this.trail.length - 1]?.name ?? '');
        },

        /** The open folder's id; null at the top. */
        get openId(): string | null {
            return this.path[this.path.length - 1] ?? null;
        },

        onItemDragOver(event: DragEvent, entry: FileManagerEntry) {
            if (!this.drag.active) {
                // Files of the desktop go in the folder under them, or in the open one.
                if (this.dropping) this.uploadTarget = entry.isFolder && entry.id !== NEW_ID ? entry.id : null;
                return;
            }
            if (this.drag.ids.includes(entry.id) || entry.id === NEW_ID) return;

            event.preventDefault();

            const target = event.currentTarget as HTMLElement;
            const rect = target.getBoundingClientRect();
            const across = (event.clientX - rect.left) / Math.max(rect.width, 1);
            const folders = this.drag.ids.filter((id) => {
                const node = this.findNode(this.tree, id);
                return !!node && (node.type === 'folder' || Array.isArray(node.children));
            }).length;

            const position = dropPosition({
                view: this.view,
                isFolder: entry.isFolder,
                // Never nest a folder inside itself or one of its descendants.
                nestable: !this.drag.ids.some((id) => this.isSelfOrDescendant(id, entry.id)),
                dragged: folders === 0 ? 'files' : folders === this.drag.ids.length ? 'folders' : 'both',
                x: getComputedStyle(target).direction === 'rtl' ? 1 - across : across,
                y: (event.clientY - rect.top) / Math.max(rect.height, 1),
            });

            if (event.dataTransfer) event.dataTransfer.dropEffect = position ? 'move' : 'none';
            this.treeDrop = null;
            if (!position) {
                // Not beside this one; the open folder may still take what comes from another.
                this.aim({ target: null, position: null, crumb: undefined });
                return;
            }

            event.stopPropagation();
            this.aim({ target: entry.id, position, crumb: undefined, here: false });
            if (position === 'inside') this.rest(entry.id, () => this.open(entry));
        },

        onItemDragLeave(event: DragEvent, entry: FileManagerEntry) {
            const target = event.currentTarget as HTMLElement;
            if (target.contains(event.relatedTarget as Node)) return;
            if (this.uploadTarget === entry.id) this.uploadTarget = null;
            if (this.drag.target === entry.id) this.aim({ target: null, position: null });
        },

        onItemDrop(event: DragEvent, entry: FileManagerEntry) {
            event.preventDefault();
            event.stopPropagation();

            if (!this.drag.active || this.drag.ids.includes(entry.id)) return this.onItemDragEnd();
            if (!this.drag.position) return this.onListDrop(event);

            const ids = [...this.drag.ids];
            const position = this.drag.position;
            const targetId = entry.id;

            this.settle(position === 'inside' ? (event.currentTarget as HTMLElement) : null);
            this.glide(() => {
                // Carried here from another folder: it moves in first, then takes its place.
                const local = this.currentNodes.some((node) => ids.includes(String(node.id)));
                if (!local) this.moveInto(ids, position === 'inside' ? targetId : this.openId);
                if (local || position !== 'inside') this.applyMove(ids, targetId, position);
            });
        },

        /** Over the open folder, beside its entries: what comes from another folder may stay here. */
        onListDragOver(event: DragEvent) {
            if (!this.drag.active || this.dragHome === this.openId || !this.atHome) return;
            if (this.drag.ids.some((id) => this.path.includes(id))) return;

            event.preventDefault();
            if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
            this.aim({ target: null, position: null, crumb: undefined, here: true });
        },

        onListDragLeave(event: DragEvent) {
            if (this.drag.here && !(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node)) this.aim({ here: false });
        },

        onListDrop(event: DragEvent) {
            if (!this.drag.active) return;

            event.preventDefault();
            event.stopPropagation();
            const ids = [...this.drag.ids];
            const here = this.drag.here;
            if (!here) return this.onItemDragEnd();
            this.settle();
            this.glide(() => this.moveInto(ids, this.openId));
        },

        /** A folder of the path takes what is dropped on it, and opens when it is rested on. */
        onCrumbDragOver(event: DragEvent, id: string | null, up = false) {
            if (!this.drag.active) return;

            event.preventDefault();
            const open = id === this.openId;
            if (open && this.dragHome === id) return;
            if (event.dataTransfer) event.dataTransfer.dropEffect = this.dragHome === id ? 'none' : 'move';
            this.aim({ target: null, position: null, here: false, crumb: id, up });
            if (!open) this.rest(id ?? '', () => this.goTo(id));
        },

        onCrumbDragLeave(id: string | null) {
            if (this.drag.crumb === id) this.aim({ crumb: undefined });
        },

        onCrumbDrop(event: DragEvent, id: string | null) {
            if (!this.drag.active) return;

            event.preventDefault();
            event.stopPropagation();
            const ids = [...this.drag.ids];
            if (this.dragHome === id) return this.onItemDragEnd();
            this.settle(event.currentTarget as HTMLElement);
            this.glide(() => this.moveInto(ids, id));
        },

        /** Changes the entries, and slides those that stay to their new places. */
        glide(change: () => void) {
            const self = this as any;
            glide(self.$refs?.list, change, (after) => (self.$nextTick ? self.$nextTick(after) : after()));
        },

        /**
         * Move `ids` relative to `targetId` inside the open folder (or into it).
         * Switches to manual sort on sibling reorder so the new order sticks.
         */
        applyMove(ids: string[], targetId: string, position: FileManagerDropPosition) {
            // Put in an order by hand from the one on the screen, not from the one the app gave.
            const shown = this.entries.map((entry) => entry.id);
            const place = (node: FileManagerNode) => {
                const index = shown.indexOf(String(node.id));
                return index === -1 ? shown.length : index;
            };
            const siblings = this.sort === 'manual' || position === 'inside' ? this.currentNodes : [...this.currentNodes].sort((a, b) => place(a) - place(b));
            const moving = ids
                .map((id) => siblings.find((node) => String(node.id) === id))
                .filter(Boolean) as FileManagerNode[];

            if (moving.length === 0) return;

            // Guard: cannot move a folder into itself / descendant (cross-folder path).
            if (position === 'inside' && ids.some((id) => this.isSelfOrDescendant(id, targetId))) {
                return;
            }

            const movingIds = new Set(moving.map((node) => String(node.id)));
            const remainder = siblings.filter((node) => !movingIds.has(String(node.id)));
            const targetIndex = remainder.findIndex((node) => String(node.id) === targetId);
            const target = siblings.find((node) => String(node.id) === targetId);

            if (position === 'inside' && target && (target.type === 'folder' || Array.isArray(target.children))) {
                // Detach from current folder, then append inside the target.
                this.replaceCurrentNodes(remainder);
                if (!target.children) target.children = [];
                target.children = [...target.children, ...moving];
                this.tree = [...this.tree];

                this.announce(t('itemsMoved', '{count} moved', { count: String(moving.length) }));
                this.emit('move', {
                    items: moving,
                    target: this.raw(decorate(target, this.locale)),
                    position: 'inside',
                    path: [...this.path],
                });
                this.selected = moving.map((node) => String(node.id));
                this.emitSelection();
                return;
            }

            if (targetIndex === -1) return;

            const insertAt = position === 'after' ? targetIndex + 1 : targetIndex;
            const next = [
                ...remainder.slice(0, insertAt),
                ...moving,
                ...remainder.slice(insertAt),
            ];

            this.replaceCurrentNodes(next);

            if (this.sort !== 'manual') {
                this.sort = 'manual';
                this.emit('sort', { sort: this.sort, direction: this.direction });
            }

            this.announce(t('itemsReordered', '{count} reordered', { count: String(moving.length) }));
            this.emit('reorder', {
                items: moving,
                order: next.map((node) => String(node.id)),
                target: target ? this.raw(decorate(target, this.locale)) : null,
                position,
                path: [...this.path],
            });
            this.selected = moving.map((node) => String(node.id));
            this.emitSelection();
        },

        /** Write the open folder's children list back into the tree. */
        replaceCurrentNodes(nodes: FileManagerNode[]) {
            if (this.path.length === 0) {
                this.tree = nodes;
                return;
            }

            let level = this.tree;
            for (let i = 0; i < this.path.length; i++) {
                const folder = level.find((node) => String(node.id) === this.path[i]);
                if (!folder) return;

                if (i === this.path.length - 1) {
                    folder.children = nodes;
                    // Bump the root array so Alpine re-evaluates nested getters.
                    this.tree = [...this.tree];
                    return;
                }

                level = folder.children ?? [];
            }
        },

        /** True when `candidateId` is `folderId` or lives under it. */
        isSelfOrDescendant(folderId: string, candidateId: string): boolean {
            if (folderId === candidateId) return true;

            const folder = this.findNode(this.tree, folderId);
            if (!folder?.children) return false;

            const stack = [...folder.children];
            while (stack.length) {
                const node = stack.pop()!;
                if (String(node.id) === candidateId) return true;
                if (node.children?.length) stack.push(...node.children);
            }

            return false;
        },

        findNode(nodes: FileManagerNode[], id: string): FileManagerNode | null {
            for (const node of nodes) {
                if (String(node.id) === id) return node;
                if (node.children?.length) {
                    const found = this.findNode(node.children, id);
                    if (found) return found;
                }
            }

            return null;
        },

        /* ---------------------------------------------------------------- */
        /* Actions & drop target                                             */
        /* ---------------------------------------------------------------- */

        raw(entry: FileManagerEntry): FileManagerNode {
            const {
                isFolder, kind, extension, sizeLabel, modifiedLabel, modifiedAt, count, peek, pathIds, pathNames, ...node
            } = entry;

            return node as FileManagerNode;
        },

        action(name: string, entry?: FileManagerEntry) {
            const items = entry
                ? [this.raw(entry)]
                : this.selectedEntries.map((selected) => this.raw(selected));

            this.emit(name, { items, path: [...this.path] });
        },

        handleDragEnter(event: DragEvent) {
            // Internal sortable drags must not open the upload overlay.
            if (this.drag.active) return;
            if (event.dataTransfer?.types?.includes(INTERNAL_DRAG_MIME)) return;
            if (!Array.prototype.includes.call(event.dataTransfer?.types ?? [], 'Files')) return;

            this._dragDepth++;
            this.dropping = true;
        },

        handleDragLeave() {
            this._dragDepth = Math.max(0, this._dragDepth - 1);
            if (this._dragDepth > 0) return;
            this.dropping = false;
            this.uploadTarget = null;
        },

        handleDrop(event: DragEvent) {
            const into = this.uploadTarget;
            this._dragDepth = 0;
            this.dropping = false;
            this.uploadTarget = null;

            if (this.drag.active || event.dataTransfer?.types?.includes(INTERNAL_DRAG_MIME)) {
                return;
            }

            const files = Array.from(event.dataTransfer?.files ?? []);
            if (files.length === 0) return;

            this.startUploads(files, into);
        },

        emit(name: string, detail: Record<string, unknown>) {
            (this as any).$dispatch?.(`file-manager:${name}`, detail);
        },

        announce(message: string) {
            this.announcement = message;
        },
    };

    return {
        component,
        /** What the app reports of an upload, from its own `upload`: heard as the window's events are. */
        report: (type: string, detail: Record<string, unknown>) => onUploadEvent?.({ type, detail } as unknown as Event),
    };
}

export type FileManagerComponent = ReturnType<typeof fileManagerComponent>['component'];

/** The app's own way to send a file. */
export interface FileManagerUploadOptions {
    /** How much is sent, 0 to 100. */
    onProgress(percent: number): void;
    /** Aborted when the file is cancelled or the component unmounts. */
    signal: AbortSignal;
    /** The id the upload has in onUpload, onUploadCancel and onUploadRetry. */
    id: string;
    /** The folder the file goes in, by its folders' ids: the one it was dropped on, else the open one. */
    path: string[];
}
export type FileManagerUpload = (file: File, options: FileManagerUploadOptions) => Promise<unknown> | unknown;

/** How many files `upload` sends at once: the others wait, as the panel says. */
const UPLOADS_AT_ONCE = 2;

/** The files handed to the app's `upload`: sent in turn, cancelled, sent again. */
function sender(send: () => FileManagerUpload | undefined, report: (type: string, detail: Record<string, unknown>) => void) {
    type Sending = { id: string; file: File; path: string[]; abort: AbortController };
    const paths = new Map<string, string[]>();
    let waiting: Sending[] = [];
    const going = new Set<Sending>();

    const next = () => {
        while (going.size < UPLOADS_AT_ONCE && waiting.length) void run(waiting.shift()!);
    };
    const run = async (sending: Sending) => {
        const { id, file, path, abort } = sending;
        going.add(sending);
        const { signal } = abort;
        try {
            await send()!(file, { id, path: [...path], signal, onProgress: (progress) => void (going.has(sending) && !signal.aborted && report('file-manager:progress', { id, progress })) });
            if (!signal.aborted) report('file-manager:uploaded', { id });
        } catch (error) {
            if (!signal.aborted) report('file-manager:failed', { id, message: error instanceof Error ? error.message : typeof error === 'string' ? error : undefined });
        }
        // A cancelled one has left its place already.
        if (going.delete(sending)) next();
    };

    return {
        add(id: string, file: File, path: string[]) {
            paths.set(id, path);
            waiting.push({ id, file, path, abort: new AbortController() });
            next();
        },
        again(id: string, file: File | null) {
            if (file) this.add(id, file, paths.get(id) ?? []);
        },
        cancel(id: string) {
            waiting = waiting.filter((sending) => sending.id !== id);
            for (const sending of going) {
                if (sending.id !== id) continue;
                going.delete(sending);
                sending.abort.abort();
            }
            next();
        },
        stop() {
            waiting = [];
            for (const sending of going) sending.abort.abort();
            going.clear();
        },
    };
}

export interface FileManagerHost extends FileManagerPage {
    /** The app's `upload`, as it is now. */
    upload(): FileManagerUpload | undefined;
    /** What Blade sends as `file-manager:<name>`. */
    tell(name: string, detail: any): void;
}

/** The getters worth keeping between two changes: every entry decorated, searched and sorted. */
const KEPT = ['baseEntries', 'entries', 'folderEntries', 'fileEntries', 'selectedEntries', 'previewList', 'treeRows', 'moveRows'] as const;

/** One file manager: its state as the drawing reads it, and what the page does to it. */
export function createFileManager(options: Omit<FileManagerEngineOptions, 'path'>, app: FileManagerHost, drawing: Omit<AlpineHostPage, 'dispatch'>) {
    let given = JSON.stringify(options.items);
    let last = options;
    const { component, report } = fileManagerComponent({ ...options, path: [], items: copyPlain(options.items) }, app);

    let version = 0;
    for (const name of KEPT) {
        const { get } = Object.getOwnPropertyDescriptor(component, name)!;
        let at = -1;
        let held: unknown;
        Object.defineProperty(component, name, {
            configurable: true,
            get() {
                if (at !== version) {
                    held = get!.call(this);
                    at = version;
                }
                return held;
            },
        });
    }

    const uploads = sender(app.upload, report);
    const host = alpineHost(
        component,
        {
            ...drawing,
            touched: () => void version++,
            dispatch(event, detail) {
                const name = event.slice('file-manager:'.length);
                if (app.upload()) {
                    if (name === 'upload') for (const { id, file } of detail.uploads) uploads.add(id, file, detail.path);
                    else if (name === 'upload-retry') uploads.again(detail.id, detail.file);
                    else if (name === 'upload-cancel') uploads.cancel(detail.id);
                }
                app.tell(name, detail);
            },
        },
        QUIET,
    );
    const { state } = host;

    return {
        state,
        refs: host.refs,
        ref: host.ref,
        nextTick: drawing.nextTick,
        start: host.start,
        stop() {
            uploads.stop();
            state._previewAbort?.abort();
            if (state._press) clearTimeout(state._press.timer);
            host.stop();
        },
        /** The words or what a search keeps changed: the entries are made anew. */
        reword: () => void version++,
        /** The props, when they change: only those that did, what was chosen since is kept. */
        configure(next: Omit<FileManagerEngineOptions, 'path' | 'items'>) {
            const before = last as Record<string, unknown>;
            last = { ...next, items: [] };
            for (const [name, value] of Object.entries(next)) {
                if (JSON.stringify(before[name]) !== JSON.stringify(value)) (state as unknown as Record<string, unknown>)[name] = value;
            }
        },
        /** The app's list, when its content changes: it takes the tree's place. */
        receive(items: FileManagerNode[]) {
            const text = JSON.stringify(items);
            if (text === given) return;
            given = text;
            state.tree = copyPlain(items);
            // What is gone from the list is neither open, chosen nor in focus any more.
            const there = (id: string) => state.findNode(state.tree, id) !== null;
            const gone = state.path.findIndex((id, at) => state.trail[at + 1]?.id !== id);
            if (gone !== -1) state.path = state.path.slice(0, gone);
            if (!state.selected.every(there)) state.selected = state.selected.filter(there);
            if (state.focusId !== null && !there(state.focusId)) state.focusId = null;
        },
    };
}

export type FileManagerEngine = ReturnType<typeof createFileManager>;
