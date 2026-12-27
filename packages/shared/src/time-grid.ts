import { componentDefault, cssColor, roundedClass, timeGridSize, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { createNeuraTimeGrid, type Column, type Level, type TimeGridConfig } from '../../laravel/resources/js/features/forms/time-grid/grid';
import { hourCycleProp, resolveHourCycle } from './time-picker';
import { cx, phpInt, phpOn } from './utils';
import { localeFirstDay } from './week';

/**
 * <neura::time-grid> (packages/laravel/resources/views/neura/time-grid/index.blade.php) for the packages.
 *
 * The strokes, the keys and the painting of the cells are the kit's own script
 * (packages/laravel/resources/js/features/forms/time-grid/grid.ts), not a copy: createTimeGrid() runs it outside
 * Alpine and gives it the little it takes from it ($el, $watch, $dispatch, a value, a brush and a
 * status whose writes are told). What the view and Support\TimeGrid\Layout work out in PHP is in
 * timeGridSettings(). The cells are drawn once, empty; the script owns their state from there.
 */

export type TimeGridWeekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

/** A stretch of a column, 'HH:MM' to 'HH:MM', '24:00' for the end of the day. */
export interface TimeGridSlot {
    start: string;
    end: string;
    /** Its level's key, with more than one level. */
    level?: string;
}
/** A stretch in `format="ranges"`: its weekday, or the key of its column in a free list. */
export interface TimeGridRange extends TimeGridSlot {
    day?: string;
    column?: string;
}
/** The value of `format="days"`: a list of stretches per column. */
export type TimeGridDays = Record<string, TimeGridSlot[]>;
export type TimeGridValue = TimeGridRange[] | TimeGridDays;

export interface TimeGridLevel {
    label?: string;
    /** A design-system colour (warning), a palette shade or any CSS colour. */
    color?: string;
}

/** The view's @props, but its name and its value. */
export interface TimeGridSettingsProps {
    /** The columns: weekdays (the whole week by default), or a list of your own, as keys or as key => label. */
    days?: readonly (string | number)[] | Record<string, string> | null;
    /** The weekday drawn first; the locale's by default. */
    firstDay?: TimeGridWeekday | null;
    /** The first and last hour: 8, '08:00'; the whole day by default. */
    start?: number | string | null;
    end?: number | string | null;
    /** A cell's minutes: 15, 30 or 60. */
    step?: number | string;
    /** The hours across (`rows`) or down (`columns`); `auto` turns them down past 24 cells. */
    orientation?: 'auto' | 'rows' | 'columns';
    /** A drag fills a rectangle, or paints the cells it crosses. */
    selection?: 'rectangle' | 'paint';
    /** The brushes: key => label, or key => { label, color }. */
    levels?: Record<string, string | TimeGridLevel> | readonly (string | TimeGridLevel)[] | null;
    /** `true` locks the grid with its value in view; stretches, in either format, block those only. */
    disabled?: boolean | TimeGridValue | null;
    /** 12 or 24; the locale's by default. */
    hourCycle?: 12 | 24 | number | string | null;
    /** For the days, their order and the clock: `en` by default, as in the view. */
    locale?: string;
    /** The value's shape: a list of ranges, or a list per column. */
    format?: 'ranges' | 'days';
    /** The button that clears the grid. */
    clearable?: boolean;
    /** sm, md or lg. */
    size?: string;
    rounded?: string;
    /** The first level's colour: a design-system colour, a palette shade or any CSS colour. */
    color?: string;
}

type Translate = (key: string, params?: Readonly<Record<string, string | number>>, otherwise?: string) => string;

const WEEK: readonly string[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const FROM_SUNDAY = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const STEPS = [15, 30, 60];
/** Past this many cells per column, an automatic grid runs its hours downwards. */
const ROW_LIMIT = 24;
/** One brush by default; further levels without a colour take these in turn. */
const FALLBACK_COLORS = ['warning', 'success', 'danger', 'sky'];
/** Hours running down the grid shrink with the step, so a day of quarter hours stays readable. */
const SCALES: Record<number, number> = { 60: 1, 30: 0.65, 15: 0.45 };

/** The view's class strings that take no prop. */
export const TIME_GRID_CLASSES = {
    root: 'nk-time-grid w-full',
    body: 'flex flex-col gap-2',
    toolbar: 'flex flex-wrap items-center gap-2',
    levels: 'flex flex-wrap gap-1.5',
    level: 'nk-time-grid-chip',
    swatch: 'nk-time-grid-swatch',
    status: 'min-h-4 grow text-xs text-fg-muted',
    row: 'contents',
    corner: 'nk-time-grid-corner',
    head: 'nk-time-grid-head',
    headAcross: 'nk-time-grid-head justify-center',
};

/** The bin <neura::button icon="trash" size="sm"> draws. */
export const TIME_GRID_CLEAR_ICON =
    'M8.75 1C7.23122 1 6 2.23122 6 3.75V4.1927C5.20472 4.26972 4.41602 4.36947 3.63458 4.49129C3.22531 4.5551 2.94525 4.9386 3.00906 5.34787C3.07286 5.75714 3.45637 6.0372 3.86564 5.97339L4.01355 5.95062L4.85504 16.4693C4.96938 17.8985 6.16254 19 7.59629 19H12.4035C13.8372 19 15.0304 17.8985 15.1447 16.4693L15.9862 5.95055L16.1346 5.97339C16.5438 6.0372 16.9274 5.75714 16.9912 5.34787C17.055 4.9386 16.7749 4.5551 16.3656 4.49129C15.5841 4.36946 14.7954 4.2697 14 4.19268V3.75C14 2.23122 12.7688 1 11.25 1H8.75ZM10.0001 4C10.8395 4 11.673 4.02523 12.5 4.07499V3.75C12.5 3.05964 11.9404 2.5 11.25 2.5H8.75C8.05964 2.5 7.5 3.05964 7.5 3.75V4.075C8.32707 4.02524 9.16068 4 10.0001 4ZM8.57948 7.72002C8.56292 7.30614 8.21398 6.98404 7.8001 7.0006C7.38622 7.01716 7.06412 7.36609 7.08068 7.77998L7.38069 15.28C7.39725 15.6939 7.74619 16.016 8.16007 15.9994C8.57395 15.9828 8.89605 15.6339 8.87949 15.22L8.57948 7.72002ZM12.9195 7.77998C12.936 7.36609 12.614 7.01715 12.2001 7.0006C11.7862 6.98404 11.4372 7.30614 11.4207 7.72002L11.1207 15.22C11.1041 15.6339 11.4262 15.9828 11.8401 15.9994C12.254 16.016 12.6029 15.6939 12.6195 15.28L12.9195 7.77998Z';

/** Layout::minutes(): minutes from midnight out of 8, '08:00' or '08:00:00'; 24:00 is the end of the day. */
function minutesOf(time: number | string | null | undefined, fallback: number): number {
    const text = String(time ?? '');
    const clock = /^(\d{1,2}):(\d{2})/.exec(text.trim());
    const minutes = typeof time === 'number' ? Math.trunc(time) * 60 : /^\d+$/.test(text) ? Number(text) * 60 : clock ? Number(clock[1]) * 60 + Number(clock[2]) : fallback;

    return Math.max(0, Math.min(1440, minutes));
}

const pad = (value: number) => String(value).padStart(2, '0');

/** Layout::hourLabel(): '09' or '9a' over a narrow column, '09:00' or '9 AM' everywhere else. */
export function timeGridHour(minutes: number, cycle: 12 | 24, compact = false): string {
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (cycle === 24) return compact ? pad(hours) : `${pad(hours)}:${pad(rest)}`;

    const clock = `${hours % 12 || 12}${rest ? `:${pad(rest)}` : ''}`;
    const morning = hours % 24 < 12;

    return compact ? `${clock}${morning ? 'a' : 'p'}` : `${clock} ${morning ? 'AM' : 'PM'}`;
}

/** Layout::columns(): weekdays when every key is one, a free list of columns otherwise. */
function columnsOf(days: TimeGridSettingsProps['days'], firstDay: unknown, locale: string): [Column[], boolean] {
    const given = days ?? WEEK;
    const isList = Array.isArray(given);
    const entries = (isList ? given.map((day) => [day, day]) : Object.entries(given)).map(([key, label]) => [String(key), String(label)]);
    if (entries.some(([key]) => !WEEK.includes(key))) return [entries.map(([key, label]) => ({ key, label, name: label })), false];

    const offset = WEEK.indexOf(WEEK.includes(firstDay as string) ? (firstDay as string) : FROM_SUNDAY[localeFirstDay(locale)]);
    const named = new Map(entries as [string, string][]);
    const names = (weekday: 'short' | 'long') => new Intl.DateTimeFormat(locale, { weekday, timeZone: 'UTC' });
    const [short, long] = [names('short'), names('long')];

    return [
        [...WEEK.slice(offset), ...WEEK.slice(0, offset)].filter((key) => named.has(key)).map((key) => {
            if (!isList) return { key, label: named.get(key) as string, name: named.get(key) as string };
            // 2024-01-01 was a Monday.
            const date = new Date(Date.UTC(2024, 0, 1 + WEEK.indexOf(key)));

            return { key, label: short.format(date), name: long.format(date) };
        }),
        true,
    ];
}

/** What the view works out in PHP. `key` changes with what the script reads, once, when it starts. */
export function timeGridSettings(props: TimeGridSettingsProps & { readonly?: boolean; name?: string }, config: NeuraKitStyleConfig, t: Translate) {
    const locale = (props.locale ?? 'en').replace(/_/g, '-');
    const readonly = phpOn(props.readonly);
    const locked = props.disabled === true;

    const step = STEPS.includes(phpInt(props.step ?? 60)) ? phpInt(props.step ?? 60) : 60;
    let start = minutesOf(props.start, 0);
    start = Math.min(start - (start % step), 1440 - step);
    let end = minutesOf(props.end, 1440);
    end = Math.min(end % step ? end + step - (end % step) : end, 1440);
    if (end <= start) end = start + step;
    const slots = Array.from({ length: (end - start) / step }, (_, index) => start + index * step);
    const [columns, weekdays] = columnsOf(props.days, props.firstDay, locale);
    const orientation = props.orientation === 'rows' || props.orientation === 'columns' ? props.orientation : slots.length > ROW_LIMIT ? 'columns' : 'rows';
    const byRows = orientation === 'rows';
    const cycle = resolveHourCycle(locale, hourCycleProp(props.hourCycle));

    const sizes = timeGridSize(props.size, config);
    const color = props.color ?? componentDefault('time-grid', 'color', config) ?? 'primary';
    const given = Object.entries(props.levels ?? {});
    const levels: Level[] = (given.length ? given : [['on', t('timeGridSelected')] as const]).map(([key, level], index) => {
        const { label, color: named } = typeof level === 'object' && level !== null ? level : { label: level, color: undefined };

        return {
            key,
            label: String(label ?? key),
            color: cssColor(String(named ?? (index === 0 ? color : FALLBACK_COLORS[(index - 1) % FALLBACK_COLORS.length]))),
        };
    });

    const phrases = { add: t('timeGridAdd'), erase: t('timeGridErase'), clear: t('timeGridClear'), level: t('timeGridLevel') };
    const script: TimeGridConfig = {
        columns,
        keyName: weekdays ? 'day' : 'column',
        slots,
        step,
        start,
        end,
        orientation,
        selection: props.selection === 'paint' ? 'paint' : 'rectangle',
        levels,
        disabled: locked ? true : typeof props.disabled === 'object' && props.disabled !== null ? props.disabled : [],
        readonly,
        format: props.format === 'days' ? 'days' : 'ranges',
        hourCycle: cycle,
        name: props.name || null,
        phrases,
    };

    const hour = (minutes: number, compact = false) => timeGridHour(minutes, cycle, compact);
    const clearable = phpOn(props.clearable ?? true);

    return {
        script,
        key: JSON.stringify(script),
        columns,
        levels,
        words: { ...phrases, grid: t('timeGridLabel') },
        byRows,
        orientation,
        readonly,
        locked,
        clearable,
        showToolbar: !readonly && !locked && (levels.length > 1 || clearable),
        style: {
            '--nk-tg-cell': sizes.cell,
            '--nk-tg-scale': String(byRows ? 1 : SCALES[step]),
            ...Object.fromEntries(levels.map((level, index) => [`--nk-tg-level-${index}`, level.color])),
        } as Record<string, string>,
        frame: cx('nk-time-grid-frame overflow-x-auto border border-edge bg-surface-raised p-2', roundedClass(props.rounded ?? componentDefault('time-grid', 'rounded', config), config)),
        grid: cx('nk-time-grid-cells grid', sizes.gap, sizes.label),
        template: byRows
            ? `minmax(2.75rem, max-content) repeat(${slots.length}, minmax(var(--nk-tg-cell), 1fr))`
            : `minmax(3.5rem, max-content) repeat(${columns.length}, minmax(2.5rem, 1fr))`,
        /** Each hour's heading: across a grid of many cells, one hour in two. */
        hours: slots.map((minutes) => ({
            title: hour(minutes),
            text: minutes % 60 !== 0 || (byRows && slots.length > 24 && (minutes / 60) % 2 !== 0) ? '' : hour(minutes, byRows),
        })),
        cellLabel: (column: number, slot: number) => `${columns[column].name}, ${hour(slots[slot])} – ${hour(slots[slot] + step)}`,
    };
}
export type TimeGridSettings = ReturnType<typeof timeGridSettings>;

/** The hidden inputs of a plain form post, one set per range, whatever the format: the script's own `fields`. */
export function timeGridFields(settings: TimeGridSettings, value: unknown): Array<{ name: string; value: string }> {
    return settings.script.name ? createNeuraTimeGrid({ ...settings.script, value }).fields : [];
}

export interface TimeGridHost {
    /** The value, the brush or the line under it changed. */
    render(): void;
    /** A stroke, a key, a heading or the button changed the slots. */
    changed(value: TimeGridValue): void;
}

/** The script outside Alpine: started on a drawn grid, stopped with it, and started again on another layout with the value kept. */
export function createTimeGrid(host: TimeGridHost, initial: unknown, firstBrush: string) {
    const state = { value: (initial ?? []) as unknown, brush: firstBrush, status: '' };
    let script: ReturnType<typeof createNeuraTimeGrid> | null = null;
    let watchers: Array<(value: unknown) => void> = [];
    // As text: the app may change the very list it was given.
    let text = JSON.stringify(state.value);

    /** The value written; whether it says something else. */
    const hold = (value: unknown): boolean => {
        const before = text;
        state.value = value;
        text = JSON.stringify(value);

        return text !== before;
    };
    /** The brush or the status, written by the script. */
    const say = (key: 'brush' | 'status', next: string) => {
        if (state[key] === next) return;
        state[key] = next;
        host.render();
    };

    return {
        state,
        attach(root: HTMLElement, settings: TimeGridSettings) {
            const own = createNeuraTimeGrid({ ...settings.script, value: state.value });
            const again = state.brush !== own.brush || state.status !== '';
            state.brush = own.brush;
            state.status = '';
            Object.defineProperties(own, {
                // As x-model is told: a stroke that changes nothing says nothing.
                value: {
                    get: () => state.value,
                    set(next: unknown) {
                        if (!hold(next)) return;
                        host.render();
                        host.changed(next as TimeGridValue);
                    },
                },
                brush: { get: () => state.brush, set: (next: string) => say('brush', next) },
                status: { get: () => state.status, set: (next: string) => say('status', next) },
                $el: { value: root },
                $watch: { value: (_: 'value', changed: (value: unknown) => void) => watchers.push(changed) },
                // time-grid-change: `changed` says it.
                $dispatch: { value: () => {} },
            });
            script = own;
            script.init();
            if (again) host.render();
        },
        detach() {
            script?.destroy();
            script = null;
            watchers = [];
        },
        /** The app's value: painted unless it is what the grid holds. */
        give(value: unknown) {
            const other = hold(value ?? []);
            watchers.forEach((changed) => changed(state.value));
            if (other) host.render();
        },
        clear: () => script?.clear(),
        setBrush: (key: string) => script?.setBrush(key),
    };
}
export type TimeGridEngine = ReturnType<typeof createTimeGrid>;
