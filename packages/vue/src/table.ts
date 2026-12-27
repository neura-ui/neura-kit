import { Fragment, computed, defineComponent, getCurrentInstance, h, nextTick, onBeforeUnmount, onMounted, ref, watch, type PropType, type Slot, type SlotsType, type VNode, type VNodeChild } from 'vue';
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
    type TableModel,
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
import { iconNode, type Icon } from './icon';
import { ChevronMiniIcon, MicroIcon, OutlineIcon } from './icons';
import { Input } from './input';
import { Dropdown, DropdownItem } from './menus';
import { useNeuraKit } from './provider';
import { Select, SelectOption } from './select';
import { isBlank } from './utils';

/**
 * The Livewire table (packages/laravel/resources/views/neura/table, packages/laravel/src/Components/Atoms/Table.php) in Vue,
 * drawn from the JSON of TableData: its search, filters, sort, pages, columns and ticked rows
 * (`v-model:selected`), row actions, bulk actions and cells edited in place. The rows are the
 * server's: the table asks for them (`load`, or `@request` when the app fetches) and never
 * sorts nor filters them.
 */

export type TableAction = TableRowActionBase<Icon>;
export type TableBulkAction = TableBulkActionBase<Icon>;
export type TableToolbarAction = TableToolbarActionBase<Icon>;
export type TableEmpty = TableEmptyBase;
/** What a badge's icon name stands for: `{ check: CheckIcon }`, or a function. */
export type TableIcons = Record<string, Icon> | ((name: string) => Icon | null | undefined);

type Cells = Record<string, Slot>;
/** A function prop: as a listener too, `@request="…"` gives `onRequest`. */
const listener = <Fn>() => ({ type: Function as PropType<Fn>, default: undefined });
const look = { type: Object as PropType<TableLookClasses>, required: true as const };
const model = { type: Object as PropType<TableModel>, required: true as const };
const text = { type: String, default: undefined };

/** Asks before an action: the kit's dialog where the app has one, else the browser's. */
function useConfirm(): (action: TableActionBase<Icon>) => Promise<boolean> {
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

/** A press that asks, runs and shows itself running until it is done. */
function useAct(of: () => TableModel) {
    const ask = useConfirm();
    const busy = ref(false);
    let on = false;
    const press = (action: TableActionBase<Icon>, run: () => unknown) => {
        if (on) return;
        on = true;
        void ask(action)
            .then((yes) =>
                yes
                    ? of().act(null, () => {
                          const answer = run();
                          if (typeof (answer as PromiseLike<unknown> | null)?.then === 'function') busy.value = true;

                          return answer;
                      })
                    : false,
            )
            .finally(() => {
                on = false;
                busy.value = false;
            });
    };

    return { busy, press };
}

const outline = (name: InstanceType<typeof OutlineIcon>['$props']['name'], className: string) => h(OutlineIcon, { name, class: className, 'data-slot': 'icon' });
const pencil = () => h(MicroIcon, { name: 'pencil-square', class: TABLE_CLASSES.pencil, 'data-slot': 'icon' });

export const Table = defineComponent({
    name: 'NeuraTable',
    props: {
        /** What TableData answered. With `load` alone, the table asks for it itself. */
        data: { type: Object as PropType<TableResponse>, default: undefined },
        /** `@request`: the app fetches; called with each request, a new `data` answers it. A promise holds the table loading. */
        onRequest: listener<(request: TableRequest) => unknown>(),
        /** The table fetches: it holds the request, and drops an answer that comes after another request. */
        load: listener<(request: TableRequest, context: { signal: AbortSignal }) => Promise<TableResponse>>(),
        /** With `load` and no `data`: what is asked for first. */
        defaultRequest: { type: Object as PropType<TableRequest>, default: undefined },
        /** Shows the table loading, for an app that fetches. */
        loading: { type: Boolean, default: false },
        /** `@error`: a request, an action or an update that failed; the rows stay as they were. */
        onError: listener<(error: unknown) => void>(),
        /** Rows a page; the server's own number when not given. */
        perPage: { type: Number, default: undefined },
        /** The ticked rows' keys (`v-model:selected`). */
        selected: { type: Array as PropType<string[]>, default: undefined },
        defaultSelected: { type: Array as PropType<string[]>, default: undefined },
        /** Each row's actions, in a column of their own. */
        actions: { type: Array as PropType<TableAction[]>, default: undefined },
        /** That column: its key (`actions`: a column of the data with this key gives its place), its label and width. */
        actionsColumn: { type: Object as PropType<{ key?: string; label?: string; width?: number }>, default: undefined },
        /** What can be done to the ticked rows: gives each row its box. */
        bulkActions: { type: Array as PropType<TableBulkAction[]>, default: undefined },
        /** `@bulk-action`: one was picked. Once done, nothing is ticked and the first page is asked for. */
        onBulkAction: listener<(key: string, rows: TableBulkRows) => unknown>(),
        /** Buttons at the end of the toolbar; anything else there in the `toolbar` slot. */
        toolbarActions: { type: Array as PropType<TableToolbarAction[]>, default: undefined },
        /** What the JSON does not say of a column, by its key: `editable`, `resizable`, a badge's `dot`, an image's size. */
        columnOptions: { type: Object as PropType<Record<string, TableColumnOptions>>, default: undefined },
        /** `@update`: a cell was edited; its new value, saved by the app. */
        onUpdate: listener<(rowKey: string, column: string, value: string | boolean) => unknown>(),
        /** The icons badges name. */
        icons: { type: [Object, Function] as PropType<TableIcons>, default: undefined },
        /** What a table without rows says: a title, a message and an action, or a text; the `empty` slot for anything else. */
        empty: { type: [Object, String] as PropType<TableEmpty | string>, default: undefined },
        variant: text,
        rounded: text,
        shadow: text,
        density: text,
        bordered: { type: Boolean, default: true },
        hoverable: { type: Boolean, default: true },
        fullHeight: { type: Boolean, default: false },
    },
    emits: {
        /** `all`: every row of the search and filters, of which `keys` holds those seen. */
        'update:selected': (_keys: string[], _info: { all: boolean }) => true,
    },
    /** `cell-<key>` draws a column's cells. */
    slots: Object as SlotsType<{ [cell: `cell-${string}`]: { cell: TableCell | undefined; row: TableRow; column: TableColumn }; empty: Record<string, never>; toolbar: Record<string, never> }>,
    setup(props, { slots, emit }) {
        const kit = useNeuraKit();
        const instance = getCurrentInstance();
        const version = ref(0);
        const own = tableModel(
            () => ({
                data: props.data,
                load: props.load,
                onRequest: props.onRequest,
                onError: props.onError,
                loading: props.loading,
                perPage: props.perPage,
                defaultRequest: props.defaultRequest,
                selected: props.selected,
                defaultSelected: props.defaultSelected,
                onSelectedChange: (keys, info) => emit('update:selected', keys, info),
                onBulkAction: props.onBulkAction,
                onUpdate: props.onUpdate,
            }),
            () => version.value++,
        );
        watch(
            () => props.data,
            (next) => {
                own.take(next);
                version.value++;
            },
        );
        watch(
            () => props.perPage,
            (next) => next !== undefined && own.setPerPage(next),
        );
        // Livewire's table answers this event (#[On('table-refresh')]).
        const again = () => own.refresh();
        onMounted(() => {
            own.start();
            window.addEventListener('table-refresh', again);
        });
        onBeforeUnmount(() => {
            own.stop();
            window.removeEventListener('table-refresh', again);
        });

        const classes = computed(() => tableLook({ variant: props.variant, rounded: props.rounded, shadow: props.shadow, density: props.density, bordered: props.bordered, hoverable: props.hoverable, fullHeight: props.fullHeight }, kit.value.config));
        /** The columns are made again when what they say changes, not with each answer. */
        const said = computed(() => {
            void version.value;

            return JSON.stringify([own.data?.columns ?? [], props.columnOptions ?? {}, props.actionsColumn ?? {}, !!props.actions?.length, !!props.onUpdate]);
        });
        const every = computed(() => {
            const [columns, options, place, acts, updates] = JSON.parse(said.value) as [TableColumn[], Record<string, TableColumnOptions>, { key?: string; label?: string; width?: number }, boolean, boolean];
            const made = viewColumns(columns, options, acts ? { key: place.key ?? 'actions', label: place.label ?? 'Actions', width: place.width } : null);

            return updates ? made : made.map((column) => (column.editor ? { ...column, editor: null } : column));
        });
        let drawn: TableViewColumn[] = [];
        let cells: Cells = {};

        return () => {
            void version.value;
            const { t } = kit.value;
            const { data } = own;
            const all = every.value;
            const now = own.columns(all);
            if (!sameList(drawn, now)) drawn = now;
            const columns = drawn;
            const given = Object.fromEntries(Object.entries(slots as Record<string, Slot | undefined>).filter(([name, slot]) => slot && name.startsWith('cell-')).map(([name, slot]) => [name.slice('cell-'.length), slot!]));
            const names = Object.keys(given);
            if (names.length !== Object.keys(cells).length || names.some((name) => cells[name] !== given[name])) cells = given;

            const bulk = (props.bulkActions ?? []).filter((action) => holds(action.visible));
            const hasBulk = !!props.bulkActions?.length;
            const ticking = hasBulk || props.selected !== undefined || props.defaultSelected !== undefined || !!instance?.vnode.props?.['onUpdate:selected'];
            const isTicked = own.ticks();
            const { count, total } = own;
            const rows = data?.rows ?? [];

            const nothing = () => {
                const nodes = slots.empty?.({});
                const narrowed = isNarrowed(own.state);
                const inner = nodes && !isBlank(nodes) ? nodes : typeof props.empty === 'object' ? emptyState(props.empty) : (props.empty ?? t('noResultsFound'));

                return h('tr', [
                    h('td', { colspan: columns.length + (ticking ? 1 : 0) }, [
                        h('div', { class: 'nk-table-empty' }, [
                            h('div', { class: 'nk-table-empty-mark' }, [outline(narrowed ? 'magnifying-glass' : 'inbox', 'size-5')]),
                            h('div', { class: 'nk-table-empty-text' }, inner),
                            own.asks && narrowed ? h(Button, { variant: 'outline', size: 'sm', class: TABLE_CLASSES.emptyClear, loading: own.runs('clear'), onClick: own.clear }, () => t('clearFilters')) : null,
                        ]),
                    ]),
                ]);
            };

            // What changes without a prop changing is told by `version`: these parts read the model.
            return h('div', { class: classes.value.wrapper }, [
                h(
                    Toolbar,
                    { model: own, version: version.value, loading: own.loading, all, look: classes.value, actions: props.toolbarActions ?? [] },
                    slots.toolbar ? { default: () => slots.toolbar?.({}) } : undefined,
                ),
                h('div', { class: classes.value.scroll }, [
                    h('table', { class: classes.value.table, 'aria-busy': own.loading ? 'true' : undefined }, [
                        h(Head, { model: own, version: version.value, columns, look: classes.value, box: ticking && total > 0 }),
                        h('tbody', [
                            ...rows.map((row) => h(Row, { key: row.key, row, columns, widths: own.widths, look: classes.value, model: own, box: ticking, ticked: ticking && isTicked(row.key), actions: props.actions, cells, icons: props.icons })),
                            data && rows.length === 0 ? nothing() : null,
                        ]),
                    ]),
                ]),
                total > 0 ? h('div', { class: classes.value.footer }, [h(Foot, { model: own, version: version.value, pagination: data!.pagination })]) : null,
                ticking && count > 0 && (bulk.length > 0 || !hasBulk) ? h(BulkBar, { model: own, version: version.value, actions: bulk, count, total }) : null,
            ]);
        };
    },
});

/** EmptyState::render(). */
function emptyState({ title, message, description, action }: TableEmpty): VNode {
    return h('div', { class: TABLE_CLASSES.emptyBox }, [
        title ? h('h3', { class: TABLE_CLASSES.emptyTitle }, title) : null,
        h('p', { class: TABLE_CLASSES.emptyText }, message ?? description ?? 'No results found.'),
        action?.label && action.onClick ? h(Button, { onClick: () => void action.onClick!() }, () => action.label) : action?.label && action.href ? h(Button, { href: safeUrl(action.href) }, () => action.label) : null,
    ]);
}

// ---- The toolbar (parts/toolbar.blade.php) --------------------------------------------------

const Toolbar = defineComponent({
    name: 'NeuraTableToolbar',
    props: {
        model,
        version: { type: Number, required: true },
        loading: { type: Boolean, required: true },
        all: { type: Array as PropType<TableViewColumn[]>, required: true },
        look,
        actions: { type: Array as PropType<TableToolbarAction[]>, required: true },
    },
    setup(props, { slots }) {
        const kit = useNeuraKit();
        const field = ref<HTMLInputElement | null>(null);

        return () => {
            const { model: own, all } = props;
            const { t } = kit.value;
            const searched = own.asks && all.some((column) => column.searchable);
            const filtered = own.asks ? all.filter((column) => column.filter) : [];
            const active = own.asks ? activeFilters(own.state) : 0;

            return h('div', { class: props.look.toolbar }, [
                searched
                    ? h('label', { class: 'nk-table-search' }, [
                          outline('magnifying-glass', TABLE_CLASSES.searchIcon),
                          h('input', { ref: field, type: 'text', placeholder: `${t('search')}...`, 'aria-label': t('search'), value: own.search, onInput: (event: Event) => own.type((event.target as HTMLInputElement).value) }),
                          own.search !== ''
                              ? h(
                                    'button',
                                    {
                                        type: 'button',
                                        class: TABLE_CLASSES.searchClear,
                                        'aria-label': t('clearSearch'),
                                        onClick: () => {
                                            own.clearSearch();
                                            field.value?.focus();
                                        },
                                    },
                                    [outline('x-mark', 'size-3.5')],
                                )
                              : null,
                      ])
                    : null,
                h('div', { class: 'nk-table-tools' }, [
                    filtered.length
                        ? h(
                              Dropdown,
                              { position: 'bottom-end', menuProps: { class: TABLE_CLASSES.filterMenu } },
                              {
                                  button: () =>
                                      h('button', { type: 'button', class: 'nk-table-tool', 'aria-label': t('filters') }, [
                                          outline('funnel', 'size-4'),
                                          h('span', { class: 'nk-table-tool-word' }, t('filters')),
                                          active > 0 ? h('span', { class: 'nk-table-filtercount' }, active) : null,
                                      ]),
                                  default: () =>
                                      h('div', { class: TABLE_CLASSES.filterList }, [
                                          ...filtered.map((column) => h('div', { key: column.key, class: TABLE_CLASSES.filterItem }, [h('span', { class: 'nk-table-filterlabel' }, column.label), filterField(own, column, t)])),
                                          active > 0 ? h(Button, { variant: 'ghost', size: 'sm', class: TABLE_CLASSES.wide, loading: own.runs('clear'), onClick: own.clear }, () => t('clearFilters')) : null,
                                      ]),
                              },
                          )
                        : null,
                    all.length > 1
                        ? h(
                              Dropdown,
                              { position: 'bottom-end' },
                              {
                                  button: () => h('button', { type: 'button', class: 'nk-table-tool', 'aria-label': t('columns') }, [outline('view-columns', 'size-4'), h('span', { class: 'nk-table-tool-word' }, t('columns'))]),
                                  default: () =>
                                      all.map((column) =>
                                          h(DropdownItem, { key: column.key, class: TABLE_CLASSES.columnItem, role: 'none', tabindex: undefined }, () => h(Checkbox, { size: 'sm', label: column.label, modelValue: own.isShown(column), 'onUpdate:modelValue': (on: boolean) => own.showColumn(column.key, on) })),
                                      ),
                              },
                          )
                        : null,
                    ...props.actions.map((action) => (holds(action.visible) ? h(ToolbarButton, { key: actionKey(action), action, model: own }) : null)),
                    slots.default?.(),
                ]),
                // What is filtered, each with its own way out.
                active > 0
                    ? h('div', { class: 'nk-table-chips' }, [
                          ...filterChips(filtered, own.state, t).map((chip) =>
                              h('span', { key: chip.key, class: 'nk-table-filterchip' }, [
                                  h('span', { class: 'nk-table-filterchip-name' }, chip.label),
                                  h('span', { class: 'truncate' }, chip.text),
                                  h('button', { type: 'button', 'aria-label': t('removeFilter', { name: chip.label }), onClick: () => own.setFilter(chip.key, null) }, [h(MicroIcon, { name: 'x-mark', class: 'size-3', 'data-slot': 'icon' })]),
                              ]),
                          ),
                          h('button', { key: 'clear', type: 'button', class: 'nk-table-clear', onClick: own.clear }, t('clearFilters')),
                      ])
                    : null,
                h(Progress, { on: props.loading }),
            ]);
        };
    },
});

/** The line that runs along the head of the table while an answer takes its time. */
const Progress = defineComponent({
    name: 'NeuraTableProgress',
    props: { on: { type: Boolean, required: true } },
    setup(props) {
        const late = ref(false);
        let timer: ReturnType<typeof setTimeout> | undefined;
        const follow = (on: boolean) => {
            clearTimeout(timer);
            late.value = false;
            if (on) timer = setTimeout(() => (late.value = true), LOADING_DELAY);
        };
        onMounted(() => follow(props.on));
        watch(() => props.on, follow);
        onBeforeUnmount(() => clearTimeout(timer));

        return () => h('span', { class: 'nk-table-progress', style: { display: late.value ? 'inline-block' : 'none' }, 'aria-hidden': 'true' });
    },
});

/**
 * parts/bulk-banner.blade.php: the rows ticked, and what can be done with them, over the foot of
 * the table, and of the window while the table goes on under it.
 */
const BulkBar = defineComponent({
    name: 'NeuraTableBulkBar',
    props: {
        model,
        version: { type: Number, required: true },
        actions: { type: Array as PropType<TableBulkAction[]>, required: true },
        count: { type: Number, required: true },
        total: { type: Number, required: true },
    },
    setup(props) {
        const kit = useNeuraKit();
        const ask = useConfirm();
        const run = (action: TableBulkAction) => void ask(action).then((yes) => (yes ? props.model.bulk(actionKey(action)) : undefined));

        return () => {
            const { model: own, count, total } = props;
            const { t } = kit.value;
            const { shown, menu } = splitBulk(props.actions);

            return h('div', { class: 'nk-table-bar-place' }, [
                h('div', { class: 'nk-table-bar', role: 'toolbar', 'aria-label': t('bulkActions') }, [
                    h('span', { class: 'nk-table-bar-count', role: 'status' }, own.all ? t('allRowsSelected', { count: total }) : `${count} ${count === 1 ? t('rowSelected') : t('rowsSelected')}`),
                    !own.all && count < total && own.pageTicked ? h('button', { type: 'button', class: 'nk-table-clear', onClick: own.tickAll }, t('selectAllRows', { count: total })) : null,
                    props.actions.length ? h('span', { class: 'nk-table-bar-rule' }) : null,
                    ...shown.map((action) =>
                        h('button', { key: actionKey(action), type: 'button', class: 'nk-table-bar-action', 'data-tone': bulkTone(action.variant), disabled: own.runs('bulk'), onClick: () => run(action) }, [iconNode(action.icon, undefined, 'size-4', 'icon'), h('span', action.label)]),
                    ),
                    menu.length
                        ? h(
                              Dropdown,
                              { position: 'top-end' },
                              {
                                  button: () => h('button', { type: 'button', class: 'nk-table-iconbtn', 'aria-label': t('bulkActions') }, [outline('ellipsis-horizontal', 'size-4')]),
                                  default: () => menu.map((action) => h(DropdownItem, { key: actionKey(action), variant: bulkTone(action.variant) === 'danger' ? 'danger' : 'soft', icon: action.icon, onClick: () => run(action) }, () => action.label)),
                              },
                          )
                        : null,
                    h('button', { type: 'button', class: 'nk-table-iconbtn', 'aria-label': t('deselectAll'), onClick: own.untickAll }, [outline('x-mark', 'size-4')]),
                ]),
            ]);
        };
    },
});

/** One filter's field (parts/filter-input.blade.php). */
function filterField(own: TableModel, column: TableViewColumn, t: (key: string) => string): VNode | null {
    const { type } = column.filter!;
    const name = `filters.${column.key}`;
    const value = own.filter(column.key);

    if (type === 'select' || type === 'boolean') {
        const choices = filterChoices(column.filter!, t);
        if (choices.length === 0) return null;

        return h(
            Select,
            { name, placeholder: `${t('select')} ${column.label}`, clearable: true, size: 'md', modelValue: value, 'onUpdate:modelValue': (next: unknown) => own.setFilter(column.key, next === null || next === undefined ? null : String(next)) },
            () => [h(SelectOption, { key: '', value: '' }, () => t('all')), ...choices.map((choice) => h(SelectOption, { key: choice.value, value: choice.value }, () => choice.label))],
        );
    }

    return h(Input, { type: type === 'date' ? 'date' : 'text', name, placeholder: `${t('filter')} ${column.label}`, size: 'md', modelValue: value ?? '', 'onUpdate:modelValue': (next: string) => own.setFilter(column.key, next, type === 'date' ? DATE_DELAY : SEARCH_DELAY) });
}

/** parts/action.blade.php. */
const ToolbarButton = defineComponent({
    name: 'NeuraTableButton',
    props: { action: { type: Object as PropType<TableToolbarAction>, required: true }, model },
    setup(props) {
        const { busy, press } = useAct(() => props.model);

        return () => {
            const { action } = props;
            const variant = action.variant ?? 'primary';

            return h(
                Button,
                {
                    variant,
                    size: action.size ?? 'sm',
                    icon: action.icon,
                    iconClasses: toolbarIconClass(variant),
                    href: action.onClick ? undefined : safeUrl(action.href),
                    loading: busy.value,
                    ...(action.onClick ? { onClick: () => press(action, () => action.onClick!()) } : {}),
                },
                () => action.label,
            );
        };
    },
});

// ---- The header (parts/header.blade.php) ----------------------------------------------------

const Head = defineComponent({
    name: 'NeuraTableHead',
    props: { model, version: { type: Number, required: true }, columns: { type: Array as PropType<TableViewColumn[]>, required: true }, look, box: { type: Boolean, required: true } },
    setup(props) {
        const kit = useNeuraKit();
        let drag: (() => void) | null = null;
        /** The click a browser sends once the edge is let go, over the header: no sort. */
        let dragged = false;
        onBeforeUnmount(() => drag?.());

        const grab = (event: PointerEvent, column: TableViewColumn) => {
            if (event.button !== 0) return;
            event.preventDefault();
            event.stopPropagation();
            drag?.();
            dragged = true;
            drag = dragColumn(event.currentTarget as HTMLElement, event.clientX, column.minWidth ?? 50, (width) => props.model.resize(column.key, width), () => {
                drag = null;
                setTimeout(() => (dragged = false));
            });
        };

        return () => {
            const { model: own, columns, look: classes } = props;
            const { state, widths } = own;

            return h('thead', { class: 'sticky top-0 z-10' }, [
                h('tr', { class: 'border-b border-separator' }, [
                    props.box
                        ? h('th', { scope: 'col', class: `${TABLE_CLASSES.headBox} ${classes.head}` }, [h(Checkbox, { size: 'sm', controlLabel: kit.value.t('selectAll'), modelValue: own.pageTicked, 'onUpdate:modelValue': own.tickPage })])
                        : null,
                    ...columns.map((column, index) => {
                        const sortable = column.sortable && own.asks;
                        const on = state.sort === column.key;
                        const down = state.direction === 'desc';
                        const sort = () => {
                            if (!dragged) own.sort(column.key);
                        };

                        return h(
                            'th',
                            {
                                key: column.key,
                                scope: 'col',
                                class: thClass(classes, sortable),
                                style: widthStyle(columnWidth(column, widths)),
                                ...(sortable ? { onClick: sort, onKeydown: (event: KeyboardEvent) => onEnterOrSpace(event, sort), tabindex: 0, 'aria-sort': on ? (down ? 'descending' : 'ascending') : 'none' } : {}),
                            },
                            [
                                h('div', { class: 'flex items-center gap-1' }, [h('span', { class: column.type === 'actions' ? 'sr-only' : undefined }, column.label), sortable ? outline('chevron-up', sortIconClass(on, down)) : null]),
                                column.resizable && index < columns.length - 1 ? h('div', { class: 'nk-table-resize', onPointerdown: (event: PointerEvent) => grab(event, column) }) : null,
                            ],
                        );
                    }),
                ]),
            ]);
        };
    },
});

// ---- The rows (parts/row.blade.php, parts/cell.blade.php) -----------------------------------

const icons = { type: [Object, Function] as PropType<TableIcons>, default: undefined };
const row = { type: Object as PropType<TableRow>, required: true as const };

/** One row. A component of its own, so a tick draws its row and not the page's hundred. */
const Row = defineComponent({
    name: 'NeuraTableRow',
    props: {
        row,
        columns: { type: Array as PropType<TableViewColumn[]>, required: true },
        widths: { type: Object as PropType<Record<string, number>>, required: true },
        look,
        model,
        box: { type: Boolean, required: true },
        ticked: { type: Boolean, required: true },
        actions: { type: Array as PropType<TableAction[]>, default: undefined },
        cells: { type: Object as PropType<Cells>, required: true },
        icons,
    },
    setup(props) {
        const kit = useNeuraKit();

        return () => {
            const { row: item, columns, widths, look: classes, model: own } = props;

            return h('tr', { class: props.ticked ? `${classes.row} is-selected` : classes.row }, [
                props.box
                    ? h('td', { class: TABLE_CLASSES.rowBox }, [
                          h(CheckboxGroup, { modelValue: props.ticked ? [item.key] : [], 'onUpdate:modelValue': (keys: string[]) => own.tick(item.key, keys.length > 0) }, () =>
                              h(Checkbox, { value: item.key, size: 'sm', controlLabel: `${kit.value.t('select')} ${rowName(item, columns)}` }),
                          ),
                      ])
                    : null,
                ...columns.map((column, index) => {
                    const drawnBy = Object.prototype.hasOwnProperty.call(props.cells, column.key) ? props.cells[column.key] : undefined;
                    const cell = item.cells[column.key];
                    const content = (): VNodeChild =>
                        column.type === 'actions'
                            ? h('div', { class: 'nk-table-actions' }, (props.actions ?? []).map((action) => rowAction(item, action, own)))
                            : drawnBy
                              ? h(Fragment, drawnBy({ cell, row: item, column }))
                              : cell
                                ? cellNode(cell, column, props.icons)
                                : null;

                    return h('td', { key: column.key, class: tdClass(classes, column.editor !== null), 'data-lead': index === 0 ? '' : undefined, style: widthStyle(columnWidth(column, widths)) }, [
                        column.editor ? h(EditedCell, { row: item, column, look: classes, model: own }, { default: content }) : content(),
                    ]);
                }),
            ]);
        };
    },
});

/** A cell changed in place: a click, or Enter, opens its field; Enter or leaving it saves, Escape does not. */
const EditedCell = defineComponent({
    name: 'NeuraTableEditedCell',
    props: { row, column: { type: Object as PropType<TableViewColumn>, required: true }, look, model },
    setup(props, { slots }) {
        const draft = ref<string | null>(null);
        const field = ref<HTMLInputElement | null>(null);
        const view = ref<HTMLElement | null>(null);
        let original = '';
        let editing = false;

        const start = () => {
            original = editorDraft(props.row.cells[props.column.key], props.column.editor!.type);
            editing = true;
            draft.value = original;
            void nextTick(() => {
                field.value?.focus();
                field.value?.select?.();
            });
        };
        const leave = (keyboard: boolean) => {
            editing = false;
            draft.value = null;
            if (keyboard) void nextTick(() => view.value?.focus());
        };
        const save = (value: string, keyboard = false) => {
            if (!editing) return;
            leave(keyboard);
            if (value !== original) void props.model.update(props.row.key, props.column.key, value);
        };
        const read = (event: Event) => (event.target as HTMLInputElement).value;

        return () => {
            const { column, look: classes, model: own } = props;
            const { type, options } = column.editor!;
            if (type === 'boolean') {
                const flip = () => void own.update(props.row.key, column.key, !props.row.cells[column.key]?.value);

                return h('div', { class: switchedCellClass(classes), tabindex: 0, onClick: flip, onKeydown: (event: KeyboardEvent) => onEnterOrSpace(event, flip) }, [slots.default?.(), pencil()]);
            }

            const open = draft.value !== null;
            const shared = {
                ref: field,
                class: type === 'textarea' ? 'nk-table-editor resize-none' : 'nk-table-editor',
                'aria-label': column.label,
                value: draft.value ?? '',
                onBlur: () => save(draft.value ?? ''),
                onKeydown: (event: KeyboardEvent) => {
                    if (event.key === 'Escape') {
                        event.preventDefault();
                        event.stopPropagation();
                        leave(true);
                    } else if (event.key === 'Enter' && type !== 'textarea' && type !== 'select') {
                        event.preventDefault();
                        save(draft.value ?? '', true);
                    }
                },
            };
            const typed = { onInput: (event: Event) => (draft.value = read(event)) };

            return h('div', [
                h('div', { ref: view, class: editedCellClass(classes), style: open ? { display: 'none' } : undefined, tabindex: 0, onClick: start, onKeydown: (event: KeyboardEvent) => onEnterOrSpace(event, start) }, [slots.default?.(), pencil()]),
                h('div', { class: TABLE_CLASSES.editor, style: open ? undefined : { display: 'none' } }, [
                    type === 'select'
                        ? h('select', { ...shared, onChange: (event: Event) => save(read(event), true) }, options.map((option) => h('option', { key: option.value, value: option.value }, option.label)))
                        : type === 'textarea'
                          ? h('textarea', { ...shared, ...typed, rows: 2 })
                          : h('input', { ...shared, ...typed, type: type === 'number' || type === 'date' ? type : 'text' }),
                ]),
            ]);
        };
    },
});

/** What a cell shows, by its column's type (table/columns/*.blade.php). */
function cellNode(cell: TableCell, column: TableViewColumn, given: TableIcons | undefined): VNode {
    switch (column.type) {
        case 'date':
            return h('div', { class: 'nk-table-muted' }, cell.text ?? DASH);
        case 'human-diff':
            return h('div', { class: 'nk-table-muted' }, cell.text ?? [h('span', { class: 'nk-table-dash' }, DASH)]);
        case 'boolean':
            return h('div', { class: 'flex items-center' }, [
                h('div', { class: cell.value ? CELL_CLASSES.yes : CELL_CLASSES.no }, [h(MicroIcon, { name: cell.value ? 'check' : 'x-mark', class: cell.value ? CELL_CLASSES.yesIcon : CELL_CLASSES.noIcon, 'data-slot': 'icon' })]),
            ]);
        case 'badge': {
            const { badge, dot } = badgeCell(cell.color);

            return h('div', { class: 'flex items-center' }, [h('span', { class: badge }, [column.options.dot !== false ? h('span', { class: dot }) : null, cell.icon ? badgeIcon(cell.icon, given) : null, cell.text])]);
        }
        case 'status':
            return h('div', { class: 'nk-table-status' }, [h('span', { class: statusDot(cell.color) }), h('span', cell.text ?? undefined)]);
        case 'relation':
            return h('div', { class: CELL_CLASSES.relation }, relationText(cell) ?? [h('span', { class: CELL_CLASSES.noRelation }, DASH)]);
        case 'link':
            return h('div', [h('a', { href: linkOf(cell), target: cell.target ?? '_self', class: CELL_CLASSES.link }, cell.text ?? undefined)]);
        case 'image':
            return imageNode(cell, column.options);
        case 'color':
            return h('div', { class: 'flex items-center gap-2' }, [h('div', { class: CELL_CLASSES.color, style: { backgroundColor: colorOf(cell) } }), h('span', { class: CELL_CLASSES.colorName }, colorOf(cell))]);
        case 'array': {
            const tags = tagsOf(cell);

            return h('div', { class: 'flex flex-wrap gap-1' }, tags.length ? tags.map((tag, index) => h('span', { key: index, class: CELL_CLASSES.tag }, tag)) : [h('span', { class: CELL_CLASSES.noRelation }, DASH)]);
        }
        default:
            return textNode(cell, column);
    }
}

/** The app's icon under the name the server gives, with the view's size. */
function badgeIcon(name: string, given: TableIcons | undefined): VNode | null {
    const icon = typeof given === 'function' ? given(name) : given && Object.prototype.hasOwnProperty.call(given, name) ? given[name] : null;
    const node = iconNode(icon, undefined, 'size-3', 'icon');
    // The view draws it with no slot's name.
    if (node?.props) delete node.props['data-slot'];

    return node;
}

/** columns/column.blade.php. */
function textNode(cell: TableCell, column: TableViewColumn): VNode {
    const { text: words, placeholder, maxWidth } = textCell(cell, column);

    return h('div', { class: alignClass(column.align) }, [
        words === null
            ? placeholder !== null
                ? h('span', { class: 'nk-table-muted' }, placeholder)
                : h('span', { class: 'nk-table-dash' }, DASH)
            : h('div', { class: CELL_CLASSES.value }, [
                  h('span', { class: maxWidth ? 'nk-table-value truncate' : 'nk-table-value', style: maxWidth ? { maxWidth } : undefined, title: maxWidth ? words : undefined }, words),
                  column.copyable ? h(CopyButton, { text: words }) : null,
              ]),
    ]);
}

const CopyButton = defineComponent({
    name: 'NeuraTableCopy',
    props: { text: { type: String, required: true } },
    setup(props) {
        const kit = useNeuraKit();
        const copied = ref(false);
        let timer: ReturnType<typeof setTimeout> | undefined;
        let alive = true;
        onBeforeUnmount(() => {
            alive = false;
            clearTimeout(timer);
        });
        const copy = async (event: MouseEvent) => {
            event.stopPropagation();
            if (!(await copyText(props.text, event.currentTarget as Element)) || !alive) return;
            copied.value = true;
            clearTimeout(timer);
            timer = setTimeout(() => (copied.value = false), COPIED_FOR);
        };

        return () =>
            h('button', { type: 'button', class: CELL_CLASSES.copy, 'aria-label': kit.value.t(copied.value ? 'copied' : 'copyToClipboard'), onClick: copy, onKeydown: (event: KeyboardEvent) => event.stopPropagation() }, [
                copied.value ? outline('check', CELL_CLASSES.copiedIcon) : outline('clipboard-document', CELL_CLASSES.copyIcon),
            ]);
    },
});

/** columns/image.blade.php: a picture, or an avatar with its name. */
function imageNode(cell: TableCell, options: TableColumnOptions): VNode {
    const { src, alt, width, height, className, emptyClass } = imageCell(cell, options);

    if (cell.avatar) {
        return h('div', { class: CELL_CLASSES.avatar }, [h(Avatar, { src, name: alt || undefined, alt, size: 'sm', circle: true, color: 'auto' }), alt.trim() !== '' ? h('span', { class: CELL_CLASSES.avatarName }, alt) : null]);
    }

    return h('div', { class: 'flex items-center' }, [
        src ? h('img', { src, alt, width, height, loading: 'lazy', class: className }) : h('div', { class: emptyClass, style: { width: `${width}px`, height: `${height}px` } }, [outline('photo', 'size-4')]),
    ]);
}

// ---- The row actions (columns/actions.blade.php) --------------------------------------------

function rowAction(item: TableRow, action: TableAction, own: TableModel): VNode | null {
    if (!holds(action.visible, item) || (action.href === undefined && !action.onClick)) return null;
    const key = actionKey(action);
    const tooltip = forRow(action.tooltip, item);
    if (!tooltip) return h(RowAction, { key, row: item, action, model: own });

    return h(Popover, { key, onHover: true, variant: 'tooltip', size: 'xs' }, () => [
        h(PopoverTrigger, null, () => h(RowAction, { row: item, action, model: own })),
        h(PopoverOverlay, { class: 'whitespace-nowrap' }, () => h('div', { class: 'px-2 py-1 text-xs' }, tooltip)),
    ]);
}

const RowAction = defineComponent({
    name: 'NeuraTableAction',
    props: { row, action: { type: Object as PropType<TableAction>, required: true }, model },
    setup(props) {
        const { busy, press } = useAct(() => props.model);

        return () => {
            const { row: item, action } = props;
            const enabled = holds(action.enabled, item);
            if (action.href !== undefined) {
                return h(
                    'a',
                    { href: enabled ? safeUrl(forRow(action.href, item)) : undefined, class: enabled ? CELL_CLASSES.action : `${CELL_CLASSES.action} ${CELL_CLASSES.actionOff}`, 'aria-label': action.label, 'aria-disabled': enabled ? undefined : 'true' },
                    [iconNode(action.icon, undefined, 'size-3.5', 'icon')],
                );
            }

            return h(Button, { variant: action.variant ?? 'ghost', size: action.size ?? 'sm', icon: action.icon, class: 'nk-table-action', 'data-tone': rowActionTone(action.variant), 'aria-label': action.label, disabled: !enabled, loading: busy.value, onClick: () => press(action, () => action.onClick?.(item.key, item)) });
        };
    },
});

// ---- The pages (parts/pagination.blade.php) -------------------------------------------------

const Foot = defineComponent({
    name: 'NeuraTableFoot',
    props: { model, version: { type: Number, required: true }, pagination: { type: Object as PropType<TableResponse['pagination']>, required: true } },
    setup(props) {
        const kit = useNeuraKit();

        return () => {
            const { model: own } = props;
            const { t } = kit.value;
            const { page, lastPage, total, from, to } = props.pagination;
            const pages = hasPages({ page, lastPage });
            const previous = () => own.goTo(page - 1, 'previous');
            const next = () => own.goTo(page + 1, 'next');

            return h('nav', { role: 'navigation', 'aria-label': t('paginationNavigation'), class: 'nk-table-foot' }, [
                h('p', { class: 'nk-table-meta' }, pages ? [h('strong', from ? `${from}–${to}` : 0), ` ${t('of')} `, h('strong', total)] : [h('strong', total), ` ${t(total === 1 ? 'result' : 'results')}`]),
                // Livewire holds a button while its own move is asked for, and the pages' numbers together.
                pages && own.asks
                    ? h('div', { class: TABLE_CLASSES.pages }, [
                          h('button', { type: 'button', disabled: page <= 1 || own.runs('previous'), class: 'nk-table-iconbtn', 'aria-label': t('previousPage'), onClick: previous }, [h(ChevronMiniIcon, { to: 'left', class: TABLE_CLASSES.pageIcon, 'data-slot': 'icon' })]),
                          // Narrow: where one is, without every page.
                          h('span', { class: TABLE_CLASSES.pageNarrow }, `${page} / ${lastPage}`),
                          h(
                              'span',
                              { class: TABLE_CLASSES.pageNumbers },
                              pageWindow(lastPage, page).map((item, index) =>
                                  item === '...'
                                      ? h('span', { key: `gap-${index}`, class: 'nk-table-page is-gap' }, '...')
                                      : item === page
                                        ? h('button', { key: item, type: 'button', disabled: true, class: 'nk-table-page is-current', 'aria-current': 'page' }, item)
                                        : h('button', { key: item, type: 'button', disabled: own.runs('page'), class: 'nk-table-page', onClick: () => own.goTo(item, 'page') }, item),
                              ),
                          ),
                          h('button', { type: 'button', disabled: page >= lastPage || own.runs('next'), class: 'nk-table-iconbtn', 'aria-label': t('nextPage'), onClick: next }, [h(ChevronMiniIcon, { to: 'right', class: TABLE_CLASSES.pageIcon, 'data-slot': 'icon' })]),
                      ])
                    : null,
            ]);
        };
    },
});
