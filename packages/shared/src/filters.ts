import { componentDefault, filtersSize, filtersVariant, input as inputTokens, roundedClass, roundedSidesLogical, roundedToken, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { filledValue, phpFloatText, phpOn, phpTitle, phpTruthy } from './utils';

/**
 * <neura::filters>, for the component packages: what the view (packages/laravel/resources/views/neura/filters)
 * works out in PHP, and its inline Alpine component, step for step, outside Alpine. A bar of
 * filters: each a chip (a field, an operator, its values), an Add button whose menu lists the
 * fields and then a field's options, and Clear all.
 *
 * Where the components part from the view, on purpose:
 * - the focus never falls to the page: the menu's search has it at each step (the view's
 *   second one, the options', is named by a ref every field repeats, so it is never reached),
 *   and what opened a menu, or the filter beside a removed one, gets it back;
 * - Escape is stopped when it shuts a menu, so a modal around the bar stays open;
 * - typing in a chip is kept under a model (the view's x-effect puts the model's old text back
 *   between its two input listeners);
 * - with one filter a field (`allowMultiple` off), the last field's menu stays until it is
 *   shut: several of its boxes can be ticked;
 * - new fields, words and rules reach the bar (the view reads them once);
 * - the ids it makes are the same on the server and in the page (the view's are random).
 */

/** A filter as the app holds it: the shape x-model and wire:model give and take. */
export interface FiltersFilter {
    id: string | number;
    field: string;
    operator: string;
    values: unknown[];
}

/** A filter as the app may give it: an id, an operator and its values are filled in. */
export interface FiltersInput {
    id?: string | number | null;
    field: string;
    operator?: string | null;
    values?: unknown;
}

export interface FiltersOption {
    value: unknown;
    label: unknown;
    /** A CSS color: a dot beside the label. */
    color?: string | null;
    /** An icon beside the label, when it has no color. */
    icon?: unknown;
}

/** A field as the app gives it; `key` alone will do. */
export interface FiltersField {
    key: string;
    label?: string | null;
    type?: 'select' | 'multiselect' | 'text' | 'number' | 'tags' | (string & {}) | null;
    icon?: unknown;
    placeholder?: string | null;
    searchable?: boolean | null;
    options?: FiltersOption[] | null;
    operators?: string[] | null;
    defaultOperator?: string | null;
}

export interface FiltersFieldConfig {
    key: string;
    label: string;
    type: string;
    icon: unknown;
    placeholder: string | null;
    searchable: boolean;
    options: Array<{ value: unknown; label: string; color: string | null; icon: unknown }>;
    operators: string[];
    defaultOperator: string;
    hasSwatch: boolean;
    /** What a chip measures its value by: every label it may show. */
    measures: string[];
}

const OPERATOR_KEYS: Record<string, string> = {
    is: 'is', is_not: 'isNot', is_any_of: 'isAnyOf', is_not_any_of: 'isNotAnyOf', includes_all: 'includesAll', excludes_all: 'excludesAll',
    contains: 'contains', not_contains: 'notContains', starts_with: 'startsWith', ends_with: 'endsWith',
    at_least: 'atLeast', at_most: 'atMost', empty: 'isEmpty', not_empty: 'isNotEmpty',
};

const OPERATOR_SETS: Record<string, string[]> = {
    select: ['is', 'is_not', 'empty', 'not_empty'],
    multiselect: ['is_any_of', 'is_not_any_of', 'includes_all', 'excludes_all', 'empty', 'not_empty'],
    text: ['contains', 'not_contains', 'starts_with', 'ends_with', 'is', 'empty', 'not_empty'],
    number: ['is', 'is_not', 'at_least', 'at_most', 'empty', 'not_empty'],
    tags: ['is_any_of', 'is_not_any_of', 'empty', 'not_empty'],
};

const DEFAULT_OPERATORS: Record<string, string> = { select: 'is', multiselect: 'is_any_of', text: 'contains', number: 'is', tags: 'is_any_of' };

const TYPED = ['text', 'number'];

/** `table[key]`, an own entry only. */
const at = <T>(table: Record<string, T>, key: string): T | undefined => (Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined);

/** An array, or a PHP array's values. */
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : value && typeof value === 'object' ? Object.values(value) : []);

/** (string) $value, as {{ }} writes it. */
const phpText = (value: unknown): string => {
    if (value === null || value === undefined || value === false) return '';
    if (value === true) return '1';
    return typeof value === 'number' ? phpFloatText(value) : String(value);
};

const record = (raw: unknown): Record<string, unknown> => (raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {});

/** The micro icons the view draws through <neura::icon variant="micro"> (Heroicons, 16×16, filled). */
export const FILTERS_ICONS = {
    check: 'M12.416 3.37592C12.7607 3.60568 12.8538 4.07134 12.624 4.41598L7.62404 11.916C7.4994 12.1029 7.2975 12.2242 7.0739 12.2463C6.8503 12.2684 6.62855 12.1892 6.46967 12.0303L3.46967 9.03029C3.17678 8.73739 3.17678 8.26252 3.46967 7.96963C3.76256 7.67673 4.23744 7.67673 4.53033 7.96963L6.88343 10.3227L11.376 3.58393C11.6057 3.23929 12.0714 3.14616 12.416 3.37592Z',
    'x-mark': 'M5.28033 4.21967C4.98744 3.92678 4.51256 3.92678 4.21967 4.21967C3.92678 4.51256 3.92678 4.98744 4.21967 5.28033L6.93934 8L4.21967 10.7197C3.92678 11.0126 3.92678 11.4874 4.21967 11.7803C4.51256 12.0732 4.98744 12.0732 5.28033 11.7803L8 9.06066L10.7197 11.7803C11.0126 12.0732 11.4874 12.0732 11.7803 11.7803C12.0732 11.4874 12.0732 11.0126 11.7803 10.7197L9.06066 8L11.7803 5.28033C12.0732 4.98744 12.0732 4.51256 11.7803 4.21967C11.4874 3.92678 11.0126 3.92678 10.7197 4.21967L8 6.93934L5.28033 4.21967Z',
    'chevron-left': 'M9.78033 4.21967C10.0732 4.51256 10.0732 4.98744 9.78033 5.28033L7.06066 8L9.78033 10.7197C10.0732 11.0126 10.0732 11.4874 9.78033 11.7803C9.48744 12.0732 9.01256 12.0732 8.71967 11.7803L5.46967 8.53033C5.17678 8.23744 5.17678 7.76256 5.46967 7.46967L8.71967 4.21967C9.01256 3.92678 9.48744 3.92678 9.78033 4.21967Z',
    'chevron-right': 'M6.21967 4.21967C6.51256 3.92678 6.98744 3.92678 7.28033 4.21967L10.5303 7.46967C10.8232 7.76256 10.8232 8.23744 10.5303 8.53033L7.28033 11.7803C6.98744 12.0732 6.51256 12.0732 6.21967 11.7803C5.92678 11.4874 5.92678 11.0126 6.21967 10.7197L8.93934 8L6.21967 5.28033C5.92678 4.98744 5.92678 4.51256 6.21967 4.21967Z',
} as const;

export type FiltersIcon = keyof typeof FILTERS_ICONS;
/** The two the view fills by the even-odd rule. */
export const FILTERS_EVENODD: readonly string[] = ['check', 'chevron-left', 'chevron-right'];

/** The variant <neura::button> draws its icon in, by its size (Packs\Button\IconSize). */
export type FunnelVariant = 'micro' | 'mini' | 'outline';
const BUTTON_ICONS: Record<string, FunnelVariant> = { xs: 'micro', sm: 'mini', md: 'mini', lg: 'mini', xl: 'outline' };

export interface FiltersProps {
    fields?: unknown;
    label?: unknown;
    showSearch?: unknown;
    allowMultiple?: unknown;
    showClear?: unknown;
    disabled?: unknown;
    size?: string | null;
    variant?: string | null;
    color?: string | null;
    rounded?: string | null;
    shadow?: string | null;
}

/** What the view works out in PHP: its fields, its words and its classes. `buttonSize`, the button's own default. */
export function filtersSettings(props: FiltersProps, t: (key: string) => string, config: NeuraKitStyleConfig = {}, buttonSize?: unknown) {
    const given = <K extends keyof FiltersProps>(name: K, fallback: unknown) => (props[name] === undefined ? fallback : props[name]);
    const token = (name: string) => componentDefault('filters', name, config);
    const disabled = phpOn(given('disabled', false));

    const operatorLabels = Object.fromEntries(Object.entries(OPERATOR_KEYS).map(([operator, key]) => [operator, t(key)]));
    const select = t('select');
    const selected = t('selectedCount');

    const fields = list(props.fields).map((raw): FiltersFieldConfig => {
        const entry = record(raw);
        const key = phpText(entry.key);
        const type = phpText(entry.type ?? 'select');
        const operators = list(entry.operators ?? at(OPERATOR_SETS, type) ?? OPERATOR_SETS.select).map(phpText);
        const preferred = at(DEFAULT_OPERATORS, type) ?? 'is';
        const options = list(entry.options).map((option) => {
            const one = record(option);
            return { value: one.value, label: phpText(one.label), color: (one.color as string | null | undefined) ?? null, icon: one.icon ?? null };
        });
        return {
            key,
            label: phpText(entry.label ?? phpTitle(key)),
            type,
            icon: entry.icon ?? null,
            placeholder: entry.placeholder === undefined || entry.placeholder === null ? null : phpText(entry.placeholder),
            searchable: phpTruthy(entry.searchable ?? true),
            options,
            operators,
            // A field that narrows its operators starts on the first of them, unless its type's default is among them.
            defaultOperator: phpText(entry.defaultOperator ?? (operators.includes(preferred) ? preferred : (operators[0] ?? 'is'))),
            hasSwatch: options.some((option) => filledValue(option.color)),
            measures: TYPED.includes(type) ? [] : [...options.map((option) => option.label), select, ...(type === 'multiselect' ? [`${options.length} ${selected}`] : [])],
        };
    });

    const size = filtersSize(given('size', token('size')) as string | null);
    const variant = filtersVariant(phpTruthy(props.variant) ? props.variant : (token('variant') as string | null), config);
    const corners = given('rounded', token('rounded')) as string | null;
    const rounded = roundedClass(corners, config);
    const [start, end] = roundedSidesLogical(corners, config);
    const shadow = shadowClass(variant.shadow ?? (given('shadow', token('shadow')) as string | null), config);
    const radius = roundedToken(corners, config);
    const color = phpTruthy(props.color) ? props.color : (token('color') as string | null);
    const drawnSize = given('size', token('size')) as string | null;
    const checkbox = inputTokens.color.checkbox;

    const segment = `flex h-full items-center whitespace-nowrap ${size.segment}`;
    const panel = `nk-menu-motion absolute start-0 top-full z-50 mt-1 min-w-44 border border-edge backdrop-blur-xl ring-1 ring-black/[0.03] dark:ring-white/[0.04] p-1 ${variant.panel} ${rounded} ${shadow}`;
    // Menu items round one step tighter than their panel, like dropdown and select.
    const item = 'flex w-full cursor-pointer items-center gap-2 px-2.5 py-1.5 text-start text-ui leading-snug text-fg transition-colors duration-fast ease-standard hover:bg-hover rounded-[calc(var(--nk-filter-round)-0.25rem)]';

    return {
        disabled,
        showClear: phpOn(given('showClear', true)),
        label: (props.label ?? t('filter')) as unknown,
        clearLabel: t('clearAll'),
        radius: radius === 'none' ? '0px' : radius === 'full' ? '9999px' : `var(--radius-${radius})`,
        /** The two buttons' props: the view hands its own on, whatever they are. */
        button: {
            color: color !== null && color !== undefined && color !== 'default' ? color : undefined,
            size: drawnSize ?? undefined,
            rounded: corners ?? undefined,
        },
        funnel: at(BUTTON_ICONS, String(drawnSize ?? buttonSize ?? 'md')) ?? ('mini' as FunnelVariant),
        words: { search: `${t('search')}...`, fields: `${t('filter')}...`, none: t('noResultsFound'), addValue: t('addValue') },
        classes: {
            root: `flex flex-wrap items-center gap-2${disabled ? ' opacity-50' : ''}`,
            chip: `inline-flex ${size.chip} items-stretch divide-x divide-edge ${rounded} ${variant.chip} ${shadow}`,
            field: `${segment} ${start} text-fg-secondary`,
            fieldIcon: `${size.icon} text-fg-muted`,
            operator: `${segment} cursor-pointer text-fg-muted transition-colors duration-fast ease-standard hover:bg-hover hover:text-fg`,
            input: `${segment} ${size.input} bg-transparent text-fg placeholder:text-fg-muted focus:outline-none`,
            dash: `${segment} ${size.input} text-fg-muted`,
            value: `${segment} cursor-pointer text-fg transition-colors duration-fast ease-standard hover:bg-hover disabled:cursor-default disabled:hover:bg-transparent`,
            measure: `col-start-1 row-start-1 inline-flex items-center whitespace-nowrap ${size.gap}`,
            remove: `flex cursor-pointer items-center ${end} ${size.remove} text-fg-muted transition-colors duration-fast ease-standard hover:bg-hover hover:text-fg`,
            removeIcon: size.icon,
            panel,
            valuePanel: `${panel} w-52`,
            menu: `${panel} w-56`,
            item,
            operatorItem: `${item} justify-between`,
            tag: `${item} cursor-default justify-between hover:bg-transparent`,
            search: 'mb-1 w-full border-0 border-b border-separator bg-transparent px-2 py-1.5 text-sm text-fg placeholder:text-fg-muted focus:outline-none',
            checkbox: `flex size-4 shrink-0 items-center justify-center border transition-colors duration-fast ease-standard ${roundedClass(componentDefault('checkbox', 'rounded', config) as string | null, config)} ${checkbox.border} ${checkbox.checked}`,
        },
        machine: {
            fields,
            operatorLabels,
            allowMultiple: phpOn(given('allowMultiple', true)),
            showSearch: phpOn(given('showSearch', true)),
            disabled,
            select,
            selected,
        } as FiltersMachineConfig,
    };
}

export type FiltersSettings = ReturnType<typeof filtersSettings>;

/** The classes the view writes the same whatever its props. */
export const FILTERS_CLASSES = {
    grid: 'inline-grid justify-items-start',
    ghost: 'col-start-1 row-start-1 inline-grid justify-items-start invisible',
    cell: 'col-start-1 row-start-1 whitespace-nowrap',
    list: 'max-h-64 overflow-y-auto',
    dot: 'size-2 shrink-0 rounded-full',
    tagRemove: 'flex shrink-0 cursor-pointer items-center rounded p-0.5 text-fg-muted transition-colors duration-fast ease-standard hover:bg-hover hover:text-fg',
    check: 'size-3.5 shrink-0 text-fg',
    tick: 'size-2.5 text-white',
    optionIcon: 'size-3.5 shrink-0 text-fg-muted',
    more: 'size-3.5 text-fg-muted',
    none: 'px-2 py-1.5 text-sm text-fg-muted',
    head: 'mb-1 flex items-center gap-1 border-b border-separator pb-1.5',
    back: 'flex cursor-pointer items-center rounded p-1 text-fg-muted transition-colors duration-fast ease-standard hover:bg-hover hover:text-fg',
    title: 'text-sm font-medium text-fg',
} as const;

export interface FiltersMachineConfig {
    fields: FiltersFieldConfig[];
    operatorLabels: Record<string, string>;
    allowMultiple: boolean;
    showSearch: boolean;
    disabled: boolean;
    select: string;
    selected: string;
}

/** Where the bar meets the page. */
export interface FiltersHost {
    root(): HTMLElement | null;
    /** The Add button's menu. */
    menu(): HTMLElement | null;
    /** A chip's menu, by its key (`op:` or `val:` and the filter's id). */
    panel(key: string): HTMLElement | null;
    render(): void;
    /** Once drawn; `hold`: as Alpine's $nextTick, once the menu's motion has started too. */
    after(fn: () => void, hold?: boolean): void;
    /** The view's `filters-changed` event, from the root. */
    emit(filters: FiltersFilter[]): void;
    /** The app's onChange or v-model. */
    changed(filters: FiltersFilter[]): void;
}

/** Ids the same on the server and in the page: the instance's seed and a count, hashed (FNV-1a). */
function idMaker(seed: string) {
    let count = 0;
    return (taken: Set<string>) => {
        for (;;) {
            let hash = 0x811c9dc5;
            for (const char of `${seed}:${count++}`) {
                hash ^= char.charCodeAt(0);
                hash = Math.imul(hash, 0x01000193) >>> 0;
            }
            const id = `f${hash.toString(36).padStart(8, '0')}`;
            if (!taken.has(id)) {
                taken.add(id);
                return id;
            }
        }
    };
}

/** Hidden by an x-show, itself or by a parent within the bar. */
function hiddenWithin(el: HTMLElement, root: HTMLElement): boolean {
    for (let node: HTMLElement | null = el; node && node !== root; node = node.parentElement) if (node.style.display === 'none') return true;
    return false;
}

/** A key pressed to compose a character (an accent, a syllable), not to answer. */
export const composing = (event: { isComposing?: boolean; keyCode?: number }) => Boolean(event.isComposing) || event.keyCode === 229;

/** Items with a key each, where the app may repeat one or write two alike (1 and '1'). */
export function filtersKeyed<T>(items: readonly T[], key: (item: T) => string): Array<[string, T]> {
    const seen = new Map<string, number>();
    return items.map((item) => {
        const base = key(item);
        const count = seen.get(base) ?? 0;
        seen.set(base, count + 1);
        return [`${base}#${count}`, item];
    });
}

const FOCUSABLE = 'button, a[href], input, select, textarea, [tabindex]';

/**
 * The view's component: the filters, the menu open (`menu`, `op:id` or `val:id`), the field
 * whose options the Add menu shows, the two searches and the field the arrows are on.
 */
export function createFilters(config: FiltersMachineConfig, given: unknown, seed: string, host: FiltersHost) {
    const make = idMaker(seed);
    let settings = config;
    let configs = new Map<string, FiltersFieldConfig>();
    // The value as last given or sent: one the app hands back is no news.
    let last = JSON.stringify(given ?? []);
    let session: Record<string, string | number> = {};
    let frame = 0;
    let alive = true;
    const index = () => {
        configs = new Map(settings.fields.map((field) => [field.key, field]));
    };
    index();

    /** What the bar keeps of the app's filters. One without an id takes the id drawn in its place, if it is of the same field. */
    const normalize = (raw: unknown, before: FiltersFilter[] = []): FiltersFilter[] => {
        const entries = list(raw).map(record);
        const held = new Set<string>();
        for (const entry of entries) if ((entry.id ?? null) !== null) held.add(String(entry.id));
        const seen = new Set<string>();
        return entries.map((entry, position) => {
            const field = phpText(entry.field);
            let id = (entry.id ?? null) as string | number | null;
            const drawn = before[position];
            if (id === null && drawn && drawn.field === field && !held.has(String(drawn.id))) id = drawn.id;
            if (id === null || seen.has(String(id))) id = make(held);
            seen.add(String(id));
            held.add(String(id));
            return {
                id,
                field,
                operator: phpText(entry.operator ?? configs.get(field)?.defaultOperator ?? 'is'),
                // (array) ($filter['values'] ?? [])
                values: entry.values === undefined || entry.values === null ? [] : typeof entry.values === 'object' ? [...list(entry.values)] : [entry.values],
            };
        });
    };

    const m = {
        filters: normalize(given),
        open: null as string | null,
        menuField: null as string | null,
        menuSearch: '',
        valueSearch: '',
        highlighted: null as string | null,

        get fields() {
            return settings.fields;
        },
        get isDisabled() {
            return settings.disabled;
        },
        get showSearch() {
            return settings.showSearch;
        },

        /** The settings as last drawn. A menu that cannot stay shuts. */
        configure(next: FiltersMachineConfig) {
            settings = next;
            index();
            if (settings.disabled && m.open !== null) reset();
            if (m.menuField !== null && !configs.get(m.menuField)?.options.length) m.menuField = null;
        },

        /** The app's value: drawn, not sent back. None (null) leaves the bar as it is, as the view does. */
        receive(next: unknown) {
            if (next === null || next === undefined) return;
            const json = JSON.stringify(next);
            if (json === last) return;
            last = json;
            if (json === JSON.stringify(m.filters)) return;
            m.filters = normalize(next, m.filters);
            forget();
            host.render();
        },

        config: (filter: FiltersFilter) => configs.get(filter.field),
        label: (filter: FiltersFilter) => configs.get(filter.field)?.label ?? filter.field,
        operatorLabel: (operator: string) => at(settings.operatorLabels, operator) ?? operator,
        isTyped: (filter: FiltersFilter) => TYPED.includes(configs.get(filter.field)?.type ?? ''),
        showValue: (filter: FiltersFilter) => filter.operator !== 'empty' && filter.operator !== 'not_empty',

        valueLabel(filter: FiltersFilter): string {
            const field = configs.get(filter.field);
            if (field?.type === 'tags') {
                if (!filter.values.length) return settings.select;
                return filter.values.length <= 2 ? filter.values.join(', ') : `${filter.values.length} ${settings.selected}`;
            }
            const chosen = (field?.options ?? []).filter((option) => filter.values.includes(option.value));
            if (!chosen.length) return settings.select;
            return chosen.length === 1 ? chosen[0].label : `${chosen.length} ${settings.selected}`;
        },
        dotColor(filter: FiltersFilter): string | null {
            const chosen = (configs.get(filter.field)?.options ?? []).filter((option) => filter.values.includes(option.value));
            return chosen.length === 1 && phpTruthy(chosen[0].color) ? chosen[0].color : null;
        },

        fieldSelectable(key: string): boolean {
            if (!settings.allowMultiple && m.filters.some((filter) => filter.field === key)) return false;
            return !m.menuSearch || (configs.get(key)?.label ?? '').toLowerCase().includes(m.menuSearch.toLowerCase());
        },
        get visibleKeys(): string[] {
            return settings.fields.filter((field) => m.fieldSelectable(field.key)).map((field) => field.key);
        },
        /** A field is left to filter by: the Add button shows (and while its menu is open). */
        get anySelectable(): boolean {
            return settings.fields.some((field) => settings.allowMultiple || !m.filters.some((filter) => filter.field === field.key));
        },
        get showAdd(): boolean {
            return m.anySelectable || m.open === 'menu';
        },
        optionMatches: (label: string) => !m.valueSearch || label.toLowerCase().includes(m.valueSearch.toLowerCase()),
        menuChecked: (key: string, value: unknown) => Boolean(sessionFilter(key)?.values.includes(value)),

        toggleMenu() {
            if (settings.disabled) return;
            const shut = m.open === 'menu';
            reset();
            if (!shut) {
                m.open = 'menu';
                m.highlighted = m.visibleKeys[0] ?? null;
                if (settings.showSearch) focus(() => step()?.querySelector('input'), true);
            }
            host.render();
        },
        togglePanel(key: string) {
            if (settings.disabled) return;
            const next = m.open === key ? null : key;
            reset();
            m.open = next;
            host.render();
        },
        /** Shuts what is open, as a press outside does. */
        close() {
            if (m.open === null) return;
            reset();
            host.render();
        },
        /** Escape: true when it shut something. The focus goes back to what opened it. */
        escape(): boolean {
            const key = m.open;
            if (key === null) return false;
            const panel = key === 'menu' ? host.menu() : host.panel(key);
            const inside = panel?.contains(panel.ownerDocument.activeElement);
            reset();
            if (inside) focus(() => opener(key));
            host.render();
            return true;
        },

        search(text: string) {
            m.menuSearch = text;
            m.highlighted = m.visibleKeys[0] ?? null;
            host.render();
        },
        searchOptions(text: string) {
            m.valueSearch = text;
            host.render();
        },
        highlight(key: string) {
            if (m.highlighted === key) return;
            m.highlighted = key;
            host.render();
        },
        /** The field search's keys: the arrows go round the fields, Enter takes one. */
        searchKey(event: { key: string; isComposing?: boolean; keyCode?: number; preventDefault(): void }) {
            if (composing(event)) return;
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                const keys = m.visibleKeys;
                if (!keys.length) return;
                const from = m.highlighted === null ? -1 : keys.indexOf(m.highlighted);
                m.highlighted = keys[(from + (event.key === 'ArrowDown' ? 1 : -1) + keys.length) % keys.length] ?? keys[0];
                host.render();
            } else if (event.key === 'Enter') {
                event.preventDefault();
                if (m.highlighted !== null) m.chooseField(m.highlighted);
            }
        },

        chooseField(key: string) {
            const field = configs.get(key);
            if (!field || settings.disabled) return;
            if (field.options.length && (field.type === 'select' || field.type === 'multiselect')) {
                m.menuField = key;
                m.valueSearch = '';
                focus(() => step()?.querySelector<HTMLElement>('input') ?? step()?.querySelector<HTMLElement>('.overflow-y-auto button') ?? step()?.querySelector('button'));
                host.render();
                return;
            }
            const filter = add(key);
            reset();
            if (field.type === 'tags') {
                m.open = `val:${filter.id}`;
                focus(() => tagsField(filter.id), true);
            } else if (TYPED.includes(field.type)) focus(() => chipParts(filter.id)?.input, true);
            else focus(() => chipParts(filter.id)?.value);
            host.render();
        },
        back() {
            const from = m.menuField;
            m.menuField = null;
            m.valueSearch = '';
            focus(() => step()?.querySelector<HTMLElement>('input') ?? step()?.querySelectorAll<HTMLElement>('button')[settings.fields.findIndex((field) => field.key === from)]);
            host.render();
        },
        toggleMenuOption(key: string, value: unknown) {
            const field = configs.get(key);
            if (!field || settings.disabled) return;
            if (field.type !== 'multiselect') {
                const filter = add(key, [value]);
                reset();
                focus(() => (m.anySelectable ? opener('menu') : chipParts(filter.id)?.value));
                host.render();
                return;
            }
            const filter = sessionFilter(key);
            if (filter) {
                filter.values = toggled(filter.values, value);
                send();
            } else session[key] = add(key, [value]).id;
            host.render();
        },

        setOperator(filter: FiltersFilter, operator: string) {
            if (settings.disabled) return;
            const key = m.open;
            filter.operator = operator;
            if (!m.showValue(filter)) filter.values = [];
            m.open = null;
            if (key !== null) focus(() => opener(key));
            send();
            host.render();
        },
        toggleValue(filter: FiltersFilter, value: unknown) {
            if (settings.disabled) return;
            if (configs.get(filter.field)?.type === 'multiselect') filter.values = toggled(filter.values, value);
            else {
                filter.values = [value];
                m.open = null;
                focus(() => chipParts(filter.id)?.value);
            }
            send();
            host.render();
        },
        /** The text or the number typed in a chip; a number written badly is '', as its field reads. */
        type(filter: FiltersFilter, text: string) {
            filter.values[0] = text;
            send();
            host.render();
        },

        /** Free values, typed or pasted: split on commas, semicolons and lines. */
        addTags(filter: FiltersFilter, raw: unknown) {
            const added = String(raw ?? '')
                .split(/[,;\n]/)
                .map((part) => part.trim())
                .filter((part) => part !== '' && !filter.values.includes(part));
            if (!added.length) return;
            filter.values = [...filter.values, ...new Set(added)];
            send();
            host.render();
        },
        removeTag(filter: FiltersFilter, value: unknown) {
            const position = filter.values.indexOf(value);
            filter.values = filter.values.filter((one) => one !== value);
            // Its button goes with it: the next one's takes the focus, else the field.
            focus(() => {
                const field = tagsField(filter.id);
                const buttons = field?.nextElementSibling?.querySelectorAll('button');
                return buttons?.[Math.min(position, buttons.length - 1)] ?? field;
            });
            send();
            host.render();
        },
        tagKey(filter: FiltersFilter, event: { key: string; isComposing?: boolean; keyCode?: number; preventDefault(): void }, field: HTMLInputElement) {
            if (composing(event)) return;
            if (event.key === 'Enter' || event.key === ',' || event.key === ';') {
                event.preventDefault();
                m.addTags(filter, field.value);
                field.value = '';
            } else if (event.key === 'Backspace' && field.value === '' && filter.values.length) {
                const gone = filter.values[filter.values.length - 1];
                filter.values = filter.values.filter((value) => value !== gone);
                send();
                host.render();
            }
        },

        remove(id: string | number) {
            const position = m.filters.findIndex((filter) => filter.id === id);
            if (position < 0 || settings.disabled) return;
            m.filters = m.filters.filter((filter) => filter.id !== id);
            forget();
            const beside = m.filters[Math.min(position, m.filters.length - 1)];
            focus(() => (beside ? chipParts(beside.id)?.remove : opener('menu')));
            send();
            host.render();
        },
        clearAll() {
            if (!m.filters.length || settings.disabled) return;
            m.filters = [];
            reset();
            focus(() => opener('menu'));
            send();
            host.render();
        },

        attach() {
            alive = true;
        },
        destroy() {
            alive = false;
            cancelAnimationFrame(frame);
        },
    };

    function reset() {
        m.open = null;
        m.menuField = null;
        m.menuSearch = '';
        m.valueSearch = '';
        m.highlighted = null;
        session = {};
    }
    /** A menu whose filter is gone is not open any more. */
    function forget() {
        if (m.open !== null && m.open !== 'menu' && !m.filters.some((filter) => m.open === `op:${filter.id}` || m.open === `val:${filter.id}`)) reset();
    }
    function sessionFilter(key: string) {
        const id = at(session, key);
        return id === undefined ? undefined : m.filters.find((filter) => filter.id === id);
    }
    function add(key: string, values: unknown[] = []): FiltersFilter {
        const filter = { id: make(new Set(m.filters.map((one) => String(one.id)))), field: key, operator: configs.get(key)?.defaultOperator ?? 'is', values };
        m.filters = [...m.filters, filter];
        send();
        return filter;
    }
    /** Once a gesture: the event, then the app, each its own copy. Nothing once the bar is taken away. */
    function send() {
        if (!alive) return;
        last = JSON.stringify(m.filters);
        host.emit(JSON.parse(last));
        host.changed(JSON.parse(last));
    }

    /** What the Add menu shows: its fields, or a field's options. */
    function step(): Element | null {
        const menu = host.menu();
        if (!menu) return null;
        if (m.menuField === null) return menu.children[0] ?? null;
        const drills = settings.fields.filter((field) => field.options.length);
        return menu.children[1 + drills.findIndex((field) => field.key === m.menuField)] ?? null;
    }
    /** A chip's parts, found from the field every chip holds, named by its filter's id. */
    function chipParts(id: string | number) {
        for (const input of host.root()?.querySelectorAll<HTMLElement>('[data-filter-input]') ?? []) {
            if (input.getAttribute('data-filter-input') !== String(id)) continue;
            const chip = input.parentElement?.parentElement;
            if (!chip) return null;
            return {
                input,
                operator: chip.children[1]?.querySelector<HTMLElement>('button'),
                value: [...chip.children[2].children].find((el) => el.tagName === 'BUTTON') as HTMLElement | undefined,
                remove: chip.lastElementChild as HTMLElement | null,
            };
        }
        return null;
    }
    function tagsField(id: string | number): HTMLElement | undefined {
        return [...(host.root()?.querySelectorAll<HTMLElement>('[data-filter-tags]') ?? [])].find((el) => el.getAttribute('data-filter-tags') === String(id) && el.parentElement?.style.display !== 'none');
    }
    /** What opens a menu: the Add button (or what the app draws instead), a chip's operator, its value. */
    function opener(key: string): HTMLElement | null | undefined {
        if (key !== 'menu') {
            const parts = chipParts(key.slice(key.indexOf(':') + 1));
            return key.startsWith('op:') ? parts?.operator : parts?.value;
        }
        const before = host.menu()?.previousElementSibling as HTMLElement | null | undefined;
        return before?.matches(FOCUSABLE) ? before : before?.querySelector<HTMLElement>(FOCUSABLE);
    }
    /** The focus, once what takes it is drawn and shown: an x-show shows on the next frame. */
    function focus(find: () => Element | null | undefined, hold = false) {
        const reach = (tries: number) => {
            if (!alive) return;
            const root = host.root();
            const el = find() as HTMLElement | null | undefined;
            if (root && el && !hiddenWithin(el, root)) el.focus();
            else if (tries) frame = requestAnimationFrame(() => reach(tries - 1));
        };
        host.after(() => reach(4), hold);
    }

    return m;
}

const toggled = (values: unknown[], value: unknown) => (values.includes(value) ? values.filter((one) => one !== value) : [...values, value]);

export type FiltersMachine = ReturnType<typeof createFilters>;
