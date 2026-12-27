import { componentDefault, roundedClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { phpFloat, phpInt, phpTruthy, prefersReducedMotion } from './utils';

/**
 * <neura::date-reel>, for the component packages: what the view (packages/laravel/resources/views/neura/date-reel)
 * works out in PHP, and its Alpine script (packages/laravel/resources/js/features/forms/date-reel.ts), step for
 * step, outside Alpine. A phone-style wheel: each column a short cylinder that a flick keeps
 * spinning until a spring lands it on an entry. The value is a local YYYY-MM-DDTHH:mm string.
 *
 * The script builds the reels itself, in the stage the view leaves empty, and paints them by
 * their style each frame: so does this engine, in the stage the components draw, which the
 * server leaves empty as Blade does. The summary and the quick picks are written once mounted,
 * as Alpine writes them.
 *
 * As the view does: with no `today`, today is the browser's; the app's value (`value`, the
 * view's x-model or wire:model) turns the reels once mounted and each time it changes, and is
 * not sent back, even where the reels hold it only as near as they can (its step, its limits);
 * a quick pick is sent once, when every reel is in place; quick picks with the same label are
 * each drawn; an entry that went past a reel's end is
 * written again when it comes back; a spin the tab or the page hides lands where it was going,
 * and that is the value. `receive()` is the view's watch on `iso`.
 *
 * Where the components part from the view, on purpose:
 * - new settings (mode, limits, step, quick picks, words) reach the reels, which keep their value
 *   and their focus (the view reads them once);
 * - a value is YYYY-MM-DD with HH:mm or not, or H:mm alone (today's), as wall-clock digits:
 *   what PHP's date_create() reads beyond that ("tomorrow 10:00", "1830") is the server's.
 */

const SLOTS = 11;
const HALF = 5;
const ANGLE = 0.42;

export type DateReelMode = 'datetime' | 'date' | 'time';
type ReelId = 'day' | 'month' | 'date' | 'year' | 'hour' | 'minute' | 'period';

export interface DateReelParts {
    y: number;
    m: number;
    d: number;
    h: number;
    min: number;
}

export interface DateReelPhrases {
    today: string;
    tomorrow: string;
    yesterday: string;
    inDays: string;
    daysAgo: string;
    at: string;
    thisEvening: string;
    schedule: string;
    scheduling: string;
    scheduled: string;
    day: string;
    month: string;
    date: string;
    year: string;
    hour: string;
    minute: string;
    period: string;
    presets: string;
    label: string;
}

export interface DateReelPreset {
    label: string;
    value: string;
}

/** What the view hands its script. */
export interface DateReelConfig {
    mode?: DateReelMode;
    value?: DateReelParts | null;
    today?: DateReelParts | null;
    min?: DateReelParts | null;
    max?: DateReelParts | null;
    minuteStep?: number;
    hourCycle?: 12 | 24;
    presets?: DateReelPreset[] | false | null;
    title?: string;
    confirm?: boolean;
    intro?: boolean;
    speed?: number;
    paused?: boolean;
    label?: string;
    locale?: string;
    phrases?: Partial<DateReelPhrases>;
}

export interface DateReelProps {
    mode?: string;
    value?: string | null;
    today?: string | null;
    min?: string | null;
    max?: string | null;
    minuteStep?: number | string;
    hourCycle?: number | string;
    presets?: Array<{ label?: unknown; value?: unknown }> | false | null;
    title?: string | number | null;
    confirm?: unknown;
    intro?: unknown;
    speed?: unknown;
    paused?: unknown;
    label?: string | null;
}

/** The kit's strings for the reel. */
export const dateReelPhrases = (t: (key: string) => string): DateReelPhrases => ({
    today: t('dateReelToday'),
    tomorrow: t('dateReelTomorrow'),
    yesterday: t('dateReelYesterday'),
    inDays: t('dateReelInDays'),
    daysAgo: t('dateReelDaysAgo'),
    at: t('dateReelAt'),
    thisEvening: t('dateReelThisEvening'),
    schedule: t('dateReelSchedule'),
    scheduling: t('dateReelScheduling'),
    scheduled: t('dateReelScheduled'),
    day: t('dateReelDay'),
    month: t('dateReelMonth'),
    date: t('dateReelDate'),
    year: t('dateReelYear'),
    hour: t('dateReelHour'),
    minute: t('dateReelMinute'),
    period: t('dateReelPeriod'),
    presets: t('dateReelPresets'),
    label: t('dateReelLabel'),
});

const pad = (value: number): string => String(value).padStart(2, '0');

const WALL = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?(?:Z|[+-]\d{2}:?\d{2})?$/i;

const CLOCK = /^\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/i;

/**
 * The view's $parts(): a date as its digits, or null. date_create() reads far more than this;
 * the components take YYYY-MM-DD with H:mm (and seconds) or not, and read it as date_create()
 * does: a zone is left aside (the wall clock is kept), and a day or a month past its end, or
 * at 0, rolls over (30 February is 1 March, 24:30 the next day's 0:30).
 */
export function dateReelParts(raw: unknown): DateReelParts | null {
    if (raw === null || raw === undefined || raw === '') return null;
    const text = String(raw).trim();
    // A time alone is today's, as date_create() reads it: the browser's day, where PHP takes the server's.
    const clock = CLOCK.exec(text);
    if (clock) {
        const day = localToday();
        return dateReelParts(`${day.y}-${day.m + 1}-${day.d} ${text}`);
    }
    const match = WALL.exec(text);
    if (!match) return null;
    const [y, mo, d, h = 0, min = 0, s = 0] = match.slice(1, 7).map((part) => (part === undefined ? undefined : Number(part))) as number[];
    if (mo > 12 || d > 31 || h > 24 || min > 59 || s > 60) return null;
    const date = new Date(0);
    date.setUTCFullYear(y, mo - 1, d);
    date.setUTCHours(h, min, s, 0);
    return { y: date.getUTCFullYear(), m: date.getUTCMonth(), d: date.getUTCDate(), h: date.getUTCHours(), min: date.getUTCMinutes() };
}

/** What the reels are built from: the settings but the value and the words around them. */
export function dateReelShape(config: DateReelConfig): string {
    const { value: _value, title: _title, confirm: _confirm, presets: _presets, label: _label, ...shape } = config;
    return JSON.stringify(shape);
}

/** The words around the reels, which reach them with no new build. */
export const dateReelWords = (config: DateReelConfig): string =>
    JSON.stringify({ title: config.title, confirm: config.confirm, presets: config.presets, label: config.label });

/** The reel that has the focus in a stage, by name, to give it back once built again. */
export function dateReelFocused(stage: HTMLElement | null): string | undefined {
    const active = stage?.ownerDocument.activeElement;
    return active instanceof HTMLElement && stage!.contains(active) ? active.closest<HTMLElement>('[data-reel]')?.dataset.reel : undefined;
}

/** The value written as the script writes it. */
export const dateReelIso = (parts: DateReelParts): string => `${parts.y}-${pad(parts.m + 1)}-${pad(parts.d)}T${pad(parts.h)}:${pad(parts.min)}`;

/** filter_var($value, FILTER_VALIDATE_BOOLEAN). */
function phpBool(value: unknown): boolean {
    if (value === true) return true;
    if (value === false || value === null || value === undefined) return false;
    return ['1', 'true', 'on', 'yes'].includes(String(value).trim().toLowerCase());
}

/** The browser's date, as `today` when none is given. */
export function localToday(): DateReelParts {
    const now = new Date();
    return { y: now.getFullYear(), m: now.getMonth(), d: now.getDate(), h: 0, min: 0 };
}

/** What the view works out in PHP: its script's config, and its classes. */
export function dateReelSettings(props: DateReelProps, phrases: DateReelPhrases, locale: string, config: NeuraKitStyleConfig = {}) {
    const mode: DateReelMode = props.mode === 'date' || props.mode === 'time' ? props.mode : 'datetime';
    const cycle: 12 | 24 = phpInt(props.hourCycle ?? 12) === 24 ? 24 : 12;
    const given = phpInt(props.minuteStep ?? 5);
    const step = [1, 5, 10, 15, 30].includes(given) ? given : 5;

    let presets: DateReelPreset[] | false | null = null;
    if (props.presets === false) presets = false;
    else if (Array.isArray(props.presets)) {
        presets = props.presets
            .map((preset) => {
                const when = dateReelParts(preset?.value ?? null);
                if (!when || !phpTruthy(preset?.label)) return null;
                // sprintf('%04d-…'): the year in four digits, where the script writes it as it is.
                return { label: String(preset.label), value: `${String(when.y).padStart(4, '0')}${dateReelIso(when).slice(String(when.y).length)}` };
            })
            .filter((preset): preset is DateReelPreset => preset !== null);
    }

    const engine: DateReelConfig = {
        mode,
        value: dateReelParts(props.value),
        today: dateReelParts(props.today),
        min: dateReelParts(props.min),
        max: dateReelParts(props.max),
        minuteStep: step,
        hourCycle: cycle,
        presets,
        title: phpTruthy(props.title) ? String(props.title) : '',
        confirm: phpTruthy(props.confirm),
        intro: phpBool(props.intro ?? true),
        speed: phpFloat(props.speed ?? 1),
        paused: phpTruthy(props.paused),
        label: phpTruthy(props.label) ? String(props.label) : phrases.label,
        locale: locale.replace(/_/g, '-'),
        phrases,
    };

    return {
        engine,
        roundedClass: roundedClass(componentDefault('date-reel', 'rounded', config) as never, config),
    };
}

function stamp(parts: DateReelParts): number {
    return Date.UTC(parts.y, parts.m, parts.d, parts.h, parts.min);
}

function fromStamp(ms: number, hours: number, minutes: number): DateReelParts {
    const date = new Date(ms);
    return { y: date.getUTCFullYear(), m: date.getUTCMonth(), d: date.getUTCDate(), h: hours, min: minutes };
}

function shiftDays(parts: DateReelParts, days: number): DateReelParts {
    return fromStamp(Date.UTC(parts.y, parts.m, parts.d + days), parts.h, parts.min);
}

function dayNumber(parts: DateReelParts): number {
    return Math.floor(Date.UTC(parts.y, parts.m, parts.d) / 86400000);
}

function daysInMonth(year: number, month: number): number {
    return new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
}

function clamp(value: number, min: number, max: number): number {
    return Math.min(max, Math.max(min, value));
}

const DEFAULT_PHRASES: DateReelPhrases = {
    today: 'Today',
    tomorrow: 'Tomorrow',
    yesterday: 'Yesterday',
    inDays: 'In {count} days',
    daysAgo: '{count} days ago',
    at: 'at',
    thisEvening: 'This evening',
    schedule: 'Schedule',
    scheduling: 'Scheduling',
    scheduled: 'Scheduled',
    day: 'Day',
    month: 'Month',
    date: 'Date',
    year: 'Year',
    hour: 'Hour',
    minute: 'Minute',
    period: 'AM or PM',
    presets: 'Quick picks',
    label: 'Date and time',
};

/** What the view's x-data holds and binds. */
export interface DateReelState {
    summary: string;
    announcement: string;
    iso: string;
    live: string;
    phase: 'idle' | 'pending' | 'success';
    dragging: boolean;
    presets: DateReelPreset[];
    showConfirm: boolean;
    title: string;
    phrases: DateReelPhrases;
}

/** The state before the script runs: what the server draws. */
export const dateReelRest = (config: DateReelConfig): DateReelState => ({
    summary: '',
    announcement: '',
    iso: '',
    live: '',
    phase: 'idle',
    dragging: false,
    presets: [],
    showConfirm: config.confirm === true,
    title: config.title || '',
    phrases: { ...DEFAULT_PHRASES, ...config.phrases },
});

/** Where the engine draws and whom it tells. */
export interface DateReelHost {
    root(): HTMLElement | null;
    stage(): HTMLElement | null;
    input(): HTMLInputElement | null;
    /** The view's $dispatch, from the root. */
    emit(name: 'date-reel-change' | 'date-reel-confirm', detail: { value: string }): void;
    /** The model's set: the value the user picked. */
    changed(value: string): void;
    /** The state changed: draw again. */
    notify(): void;
}

interface Reel {
    id: ReelId;
    name: string;
    el: HTMLElement;
    nodes: HTMLElement[];
    lens: HTMLElement[];
    pos: number;
    vel: number;
    target: number;
    min: number;
    max: number;
    dragging: boolean;
    pointerY: number;
    stamp: number;
    moved: number;
    shown: number;
    introAt: number;
    buffer: string;
    typedAt: number;
}

/** The view's createEngine(), its state in `state`, told to the host as it changes. */
export function createDateReel(config: DateReelConfig, host: DateReelHost) {
    const mode: DateReelMode = config.mode === 'date' || config.mode === 'time' ? config.mode : 'datetime';
    const hourCycle = config.hourCycle === 24 ? 24 : 12;
    const step = [1, 5, 10, 15, 30].includes(Number(config.minuteStep)) ? Number(config.minuteStep) : 5;
    const locale = config.locale || undefined;
    const intro = config.intro !== false;
    const paused = config.paused === true;
    const speed = Math.max(0.35, Number(config.speed) || 1);
    const phrases = { ...DEFAULT_PHRASES, ...config.phrases };
    const today: DateReelParts = config.today || fromStamp(Date.UTC(2026, 9, 5), 0, 0);
    let min = config.min || (mode === 'date' ? shiftDays({ ...today, y: today.y - 100 }, 0) : shiftDays(today, -30));
    let max = config.max || (mode === 'date' ? shiftDays({ ...today, y: today.y + 10 }, 0) : shiftDays(today, 365));
    let minYear = min.y;
    let maxYear = max.y;

    const state = dateReelRest(config);
    const api = new Proxy(state, {
        set(target, key, next) {
            if ((target as unknown as Record<string | symbol, unknown>)[key] === next) return true;
            (target as unknown as Record<string | symbol, unknown>)[key] = next;
            host.notify();
            return true;
        },
    });
    let reels: Reel[] = [];
    let raf = 0;
    let last = 0;
    let committed = '';
    let introduced = false;
    let destroyed = false;
    let observer: IntersectionObserver | null = null;
    let inView = true;
    // A value from the app, until the reels rest on it: theirs, not the user's, so not sent.
    let quiet = false;
    // The quick pick under way, and its reels still to place: its value is said once, when the
    // last reel is placed and every reel rests, not reel by reel.
    let pick = 0;
    let placing = 0;
    const reduced = prefersReducedMotion();
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (fn: () => void, ms: number) => {
        const timer = setTimeout(() => {
            timers.delete(timer);
            fn();
        }, ms);
        timers.add(timer);
    };

    const periodNames = (() => {
        const format = (hour: number) =>
            new Intl.DateTimeFormat(locale, {
                hour: 'numeric',
                hourCycle: 'h12',
                timeZone: 'UTC',
            })
                .formatToParts(new Date(Date.UTC(2026, 0, 1, hour)))
                .find((part) => part.type === 'dayPeriod')?.value || (hour < 12 ? 'AM' : 'PM');
        return [format(1), format(13)];
    })();

    function weekdayName(parts: DateReelParts): string {
        return new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(parts.y, parts.m, parts.d)));
    }

    function nextMonday(): DateReelParts {
        const weekday = new Date(Date.UTC(today.y, today.m, today.d)).getUTCDay();
        const delta = (1 - weekday + 7) % 7;
        return { ...shiftDays(today, delta), h: 9, min: 0 };
    }

    function defaultPresets(): DateReelPreset[] {
        if (mode !== 'datetime') return [];
        return [
            { label: phrases.thisEvening, value: dateReelIso({ ...today, h: 18, min: 0 }) },
            { label: phrases.tomorrow, value: dateReelIso({ ...shiftDays(today, 1), h: 9, min: 0 }) },
            { label: weekdayName(nextMonday()), value: dateReelIso(nextMonday()) },
        ];
    }

    function initialParts(): DateReelParts {
        const given = config.value;
        if (given) return { ...given };
        if (mode === 'date') return { ...today, h: 0, min: 0 };
        if (mode === 'time') return { ...today, h: 9, min: 30 };
        return { ...shiftDays(today, 1), h: 9, min: 0 };
    }

    function rowHeight(): number {
        const stage = host.stage();
        if (!stage) return 36;
        const raw = parseFloat(getComputedStyle(stage).getPropertyValue('--reel-row'));
        return Number.isFinite(raw) && raw > 8 ? raw : 36;
    }

    function reelBy(id: ReelId): Reel | undefined {
        return reels.find((reel) => reel.id === id);
    }

    function hourFrom(index: number, period: number): number {
        if (hourCycle === 24) return index;
        const face = index % 12;
        if (period === 1) return face === 0 ? 12 : face + 12;
        return face === 0 ? 0 : face;
    }

    function indexFor(id: ReelId, parts: DateReelParts): number {
        if (id === 'day') return dayNumber(parts) - dayNumber(min);
        if (id === 'month') return parts.m;
        if (id === 'date') return parts.d - 1;
        if (id === 'year') return parts.y - minYear;
        if (id === 'hour') return hourCycle === 24 ? parts.h : parts.h % 12;
        if (id === 'minute') return clamp(Math.round(parts.min / step), 0, Math.floor(59 / step));
        return parts.h >= 12 ? 1 : 0;
    }

    function limits(id: ReelId): [number, number] {
        if (id === 'day') return [0, Math.max(0, dayNumber(max) - dayNumber(min))];
        if (id === 'month') return [0, 11];
        if (id === 'date') return [0, 30];
        if (id === 'year') return [0, Math.max(0, maxYear - minYear)];
        if (id === 'hour') return [0, hourCycle === 24 ? 23 : 11];
        if (id === 'minute') return [0, Math.floor(59 / step)];
        return [0, 1];
    }

    /** A value from the app past the reels' ends, which are not the app's own limits: they go as far as it. */
    function reach(parts: DateReelParts) {
        if (mode === 'time') return;
        if (!config.min && dayNumber(parts) < dayNumber(min)) min = { ...parts };
        else if (!config.max && dayNumber(parts) > dayNumber(max)) max = { ...parts };
        else return;
        minYear = min.y;
        maxYear = max.y;
        for (const reel of reels) {
            [reel.min, reel.max] = limits(reel.id);
            reel.el.setAttribute('aria-valuemin', String(reel.min));
            reel.el.setAttribute('aria-valuemax', String(reel.max));
        }
    }

    function entryLabel(id: ReelId, index: number): string {
        if (id === 'day') {
            const parts = shiftDays(min, index);
            const delta = dayNumber(parts) - dayNumber(today);
            if (delta === 0) return phrases.today;
            if (delta === 1) return phrases.tomorrow;
            if (delta === -1) return phrases.yesterday;
            return new Intl.DateTimeFormat(locale, { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(parts.y, parts.m, parts.d)));
        }
        if (id === 'month') {
            return new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, index, 1)));
        }
        if (id === 'date') return String(index + 1);
        if (id === 'year') return String(minYear + index);
        if (id === 'hour') {
            if (hourCycle === 24) return pad(index);
            return String(index === 0 ? 12 : index);
        }
        if (id === 'minute') return pad(index * step);
        return periodNames[index] || '';
    }

    function isDim(id: ReelId, index: number): boolean {
        if (id !== 'date' || mode !== 'date') return false;
        const year = reelBy('year');
        const month = reelBy('month');
        if (!year || !month) return false;
        return index + 1 > daysInMonth(minYear + Math.round(year.pos), Math.round(month.pos));
    }

    function read(): DateReelParts {
        if (mode === 'date') {
            const year = Math.round(reelBy('year')?.pos || 0);
            const month = Math.round(reelBy('month')?.pos || 0);
            const dim = daysInMonth(minYear + year, month);
            const day = Math.min(dim, Math.round(reelBy('date')?.pos || 0) + 1);
            return { y: minYear + year, m: month, d: day, h: 0, min: 0 };
        }
        if (mode === 'time') {
            const period = Math.round(reelBy('period')?.pos || 0);
            const hour = hourFrom(Math.round(reelBy('hour')?.pos || 0), period);
            const minute = Math.round(reelBy('minute')?.pos || 0) * step;
            return { ...today, h: hour, min: minute };
        }
        const parts = shiftDays(min, Math.round(reelBy('day')?.pos || 0));
        const period = Math.round(reelBy('period')?.pos || 0);
        parts.h = hourFrom(Math.round(reelBy('hour')?.pos || 0), period);
        parts.min = Math.round(reelBy('minute')?.pos || 0) * step;
        return parts;
    }

    function relativeDay(parts: DateReelParts): string {
        const delta = dayNumber(parts) - dayNumber(today);
        if (delta === 0) return phrases.today;
        if (delta === 1) return phrases.tomorrow;
        if (delta === -1) return phrases.yesterday;
        if (delta > 1 && delta <= 14) return phrases.inDays.replace('{count}', String(delta));
        if (delta < -1 && delta >= -14) return phrases.daysAgo.replace('{count}', String(Math.abs(delta)));
        return new Intl.DateTimeFormat(locale, { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(parts.y, parts.m, parts.d)));
    }

    function formatTime(parts: DateReelParts): string {
        return new Intl.DateTimeFormat(locale, {
            hour: 'numeric',
            minute: '2-digit',
            hourCycle: hourCycle === 24 ? 'h23' : 'h12',
            timeZone: 'UTC',
        }).format(new Date(Date.UTC(2026, 0, 1, parts.h, parts.min)));
    }

    function format(parts: DateReelParts): string {
        if (mode === 'time') return formatTime(parts);
        if (mode === 'date') {
            return new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(parts.y, parts.m, parts.d)));
        }
        return `${relativeDay(parts)} ${phrases.at} ${formatTime(parts)}`;
    }

    function pageStep(id: ReelId): number {
        if (id === 'day' || id === 'date') return 7;
        if (id === 'hour') return hourCycle === 24 ? 6 : 3;
        if (id === 'minute') return Math.max(1, Math.round(15 / step));
        if (id === 'year') return 10;
        if (id === 'month') return 3;
        return 1;
    }

    function place(reel: Reel, index: number, animate: boolean) {
        const next = clamp(index, reel.min, reel.max);
        reel.target = next;
        if (!animate || reduced || paused) {
            reel.pos = next;
            reel.vel = 0;
            paint();
            settle();
            return;
        }
        kick();
    }

    function paintReel(reel: Reel) {
        const row = rowHeight();
        const radius = row / ANGLE;
        const nearest = Math.round(reel.pos);
        for (let slot = 0; slot < SLOTS; slot += 1) {
            const index = nearest + (slot - HALF);
            const node = reel.nodes[slot];
            if (!node) continue;
            if (index < reel.min || index > reel.max) {
                node.textContent = '';
                // Forgotten, so the entry is written again when the reel brings it back.
                delete node.dataset.label;
                node.style.opacity = '0';
                continue;
            }
            const offset = index - reel.pos;
            const angle = offset * ANGLE;
            const y = Math.sin(angle) * radius;
            const fade = Math.max(0, Math.cos(angle));
            const scale = Math.max(0.04, fade);
            const label = entryLabel(reel.id, index);
            if (node.dataset.label !== label) {
                node.textContent = label;
                node.dataset.label = label;
            }
            node.style.transform = `translateY(${y.toFixed(2)}px) scale(${(0.9 + fade * 0.1).toFixed(3)}, ${scale.toFixed(3)})`;
            let opacity = Math.pow(fade, 1.2);
            if (Math.abs(offset) < 0.62) opacity = 0;
            if (isDim(reel.id, index)) opacity *= 0.35;
            node.style.opacity = opacity.toFixed(3);
        }
        const base = Math.floor(reel.pos);
        const frac = reel.pos - base;
        [base, base + 1].forEach((index, copy) => {
            const node = reel.lens[copy];
            if (!node) return;
            const inside = index >= reel.min && index <= reel.max;
            const label = inside ? entryLabel(reel.id, index) : '';
            if (node.dataset.label !== label) {
                node.textContent = label;
                node.dataset.label = label;
            }
            const shift = copy === 0 ? -frac * row : (1 - frac) * row;
            node.style.transform = `translateY(${shift.toFixed(2)}px)`;
            node.classList.toggle('is-dim', inside && isDim(reel.id, index));
        });
        if (reel.shown !== nearest) {
            reel.shown = nearest;
            reel.el.setAttribute('aria-valuenow', String(nearest));
            reel.el.setAttribute('aria-valuetext', entryLabel(reel.id, nearest));
        }
    }

    function publishLive() {
        const parts = read();
        const iso = dateReelIso(parts);
        const summary = format(parts);
        if (api.live !== iso) api.live = iso;
        if (api.summary !== summary) api.summary = summary;
    }

    function paint() {
        reels.forEach(paintReel);
        publishLive();
    }

    function atRest(): boolean {
        return reels.every((reel) => !reel.dragging && Math.abs(reel.pos - reel.target) < 0.0015 && Math.abs(reel.vel) < 0.02);
    }

    function reconcile(): boolean {
        let changed = false;
        if (mode === 'date') {
            const year = reelBy('year');
            const month = reelBy('month');
            const date = reelBy('date');
            if (year && month && date && !date.dragging) {
                const dim = daysInMonth(minYear + Math.round(year.pos), Math.round(month.pos));
                if (Math.round(date.pos) > dim - 1) {
                    date.target = dim - 1;
                    changed = true;
                }
            }
        }
        const parts = read();
        const time = stamp(parts);
        let next = parts;
        if (mode !== 'time' && time < stamp({ ...min, h: 0, min: 0 })) next = { ...min, h: parts.h, min: parts.min };
        if (mode !== 'time' && time > stamp({ ...max, h: 23, min: 59 })) next = { ...max, h: parts.h, min: parts.min };
        if (dateReelIso(next) !== dateReelIso(parts)) {
            reels.forEach((reel) => {
                const index = indexFor(reel.id, next);
                if (reel.target !== index) {
                    reel.target = index;
                    changed = true;
                }
            });
        }
        return changed;
    }

    function settle() {
        if (placing > 0 || !atRest()) return;
        if (reconcile()) {
            kick();
            return;
        }
        const parts = read();
        const iso = dateReelIso(parts);
        if (iso === committed) {
            quiet = false;
            return;
        }
        committed = iso;
        api.iso = iso;
        api.live = iso;
        api.summary = format(parts);
        const input = host.input();
        if (input) input.value = iso;
        if (quiet) {
            // The app's value, where the reels could take it (its step, its limits): drawn, not sent.
            quiet = false;
            return;
        }
        host.emit('date-reel-change', { value: iso });
        api.announcement = api.summary;
        host.changed(iso);
    }

    function frame(now: number) {
        const dt = Math.min(0.032, (now - last) / 1000 || 0.016);
        last = now;
        let moving = false;
        const omega = 14 * speed;
        reels.forEach((reel) => {
            if (reel.introAt) {
                moving = true;
                if (now >= reel.introAt) {
                    const room = reel.max - reel.target;
                    reel.pos = room > 0 ? reel.target + Math.min(4, room) : reel.target;
                    reel.vel = 0;
                    reel.introAt = 0;
                }
            }
            if (reel.dragging) {
                moving = true;
                return;
            }
            const distance = reel.pos - reel.target;
            if (Math.abs(distance) < 0.0015 && Math.abs(reel.vel) < 0.02) {
                reel.pos = reel.target;
                reel.vel = 0;
                return;
            }
            const accel = -omega * omega * distance - 2 * omega * reel.vel;
            reel.vel += accel * dt;
            reel.pos += reel.vel * dt;
            moving = true;
        });
        paint();
        if (moving && inView && !document.hidden) raf = requestAnimationFrame(frame);
        else {
            raf = 0;
            settle();
        }
    }

    function kick() {
        if (destroyed || !inView || document.hidden) return;
        if (raf) return;
        last = 0;
        raf = requestAnimationFrame(frame);
    }

    function mountReel(id: ReelId, parts: DateReelParts): Reel {
        const [minIndex, maxIndex] = limits(id);
        const index = clamp(indexFor(id, parts), minIndex, maxIndex);
        const el = document.createElement('div');
        el.className = 'nk-reel';
        el.dataset.reel = id;
        el.tabIndex = 0;
        el.setAttribute('role', 'spinbutton');
        el.setAttribute('aria-label', phrases[id]);
        el.setAttribute('aria-valuemin', String(minIndex));
        el.setAttribute('aria-valuemax', String(maxIndex));
        const drum = document.createElement('div');
        drum.className = 'nk-reel-drum';
        drum.setAttribute('aria-hidden', 'true');
        const nodes = Array.from({ length: SLOTS }, () => {
            const item = document.createElement('div');
            item.className = 'nk-reel-item';
            drum.appendChild(item);
            return item;
        });
        const clip = document.createElement('div');
        clip.className = 'nk-reel-clip';
        clip.setAttribute('aria-hidden', 'true');
        const lens = [0, 1].map(() => {
            const item = document.createElement('div');
            item.className = 'nk-reel-lens-text';
            clip.appendChild(item);
            return item;
        });
        el.append(drum, clip);
        const reel: Reel = {
            id,
            name: phrases[id],
            el,
            nodes,
            lens,
            pos: index,
            vel: 0,
            target: index,
            min: minIndex,
            max: maxIndex,
            dragging: false,
            pointerY: 0,
            stamp: 0,
            moved: 0,
            shown: -1,
            introAt: 0,
            buffer: '',
            typedAt: 0,
        };
        el.addEventListener('pointerdown', (event) => onDown(reel, event));
        el.addEventListener('pointermove', (event) => onMove(reel, event));
        el.addEventListener('pointerup', (event) => onUp(reel, event));
        el.addEventListener('pointercancel', (event) => onUp(reel, event));
        el.addEventListener('keydown', (event) => onKey(reel, event));
        el.addEventListener('wheel', (event) => onWheel(reel, event), { passive: false });
        return reel;
    }

    function onDown(reel: Reel, event: PointerEvent) {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        quiet = false;
        reel.dragging = true;
        reel.pointerY = event.clientY;
        reel.stamp = event.timeStamp;
        reel.moved = 0;
        reel.vel = 0;
        api.dragging = true;
        reel.el.focus();
        try {
            reel.el.setPointerCapture(event.pointerId);
        } catch {
            /* synthetic pointers */
        }
    }

    function onMove(reel: Reel, event: PointerEvent) {
        if (!reel.dragging) return;
        const dy = event.clientY - reel.pointerY;
        const dt = Math.max(16, event.timeStamp - reel.stamp);
        reel.pointerY = event.clientY;
        reel.stamp = event.timeStamp;
        reel.moved += Math.abs(dy);
        let next = reel.pos - dy / rowHeight();
        if (next < reel.min) {
            next = reel.pos < reel.min && next > reel.pos ? Math.min(reel.min, next) : reel.min + (next - reel.min) * 0.28;
        } else if (next > reel.max) {
            next = reel.pos > reel.max && next < reel.pos ? Math.max(reel.max, next) : reel.max + (next - reel.max) * 0.28;
        }
        reel.vel = (next - reel.pos) / (dt / 1000);
        reel.pos = next;
        paint();
    }

    function onUp(reel: Reel, event: PointerEvent) {
        if (!reel.dragging) return;
        quiet = false;
        reel.dragging = false;
        api.dragging = reels.some((item) => item.dragging);
        if (reel.moved < 4) {
            const rect = reel.el.getBoundingClientRect();
            const rows = (event.clientY - rect.top - rect.height / 2) / rowHeight();
            reel.target = clamp(Math.round(reel.pos + rows), reel.min, reel.max);
            reel.vel = 0;
        } else if (reduced || paused) {
            reel.target = clamp(Math.round(reel.pos), reel.min, reel.max);
            reel.pos = reel.target;
            reel.vel = 0;
        } else {
            reel.target = clamp(Math.round(reel.pos + reel.vel * 0.16), reel.min, reel.max);
        }
        kick();
    }

    function onWheel(reel: Reel, event: WheelEvent) {
        event.preventDefault();
        const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
        const dir = Math.sign(delta);
        if (!dir) return;
        quiet = false;
        reel.target = clamp(Math.round(reel.target) + dir, reel.min, reel.max);
        if (reduced || paused) {
            reel.pos = reel.target;
            reel.vel = 0;
            paint();
            settle();
            return;
        }
        kick();
    }

    function onKey(reel: Reel, event: KeyboardEvent) {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            event.preventDefault();
            const index = reels.indexOf(reel) + (event.key === 'ArrowRight' ? 1 : -1);
            reels[index]?.el.focus();
            return;
        }
        if (event.key === 'Home' || event.key === 'End') {
            event.preventDefault();
            quiet = false;
            place(reel, event.key === 'Home' ? reel.min : reel.max, true);
            return;
        }
        if (event.key === 'PageUp' || event.key === 'PageDown') {
            event.preventDefault();
            quiet = false;
            const dir = event.key === 'PageDown' ? 1 : -1;
            place(reel, Math.round(reel.target) + dir * pageStep(reel.id), true);
            return;
        }
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault();
            quiet = false;
            place(reel, Math.round(reel.target) + (event.key === 'ArrowDown' ? 1 : -1), true);
            return;
        }
        if (event.key.length === 1 && /[0-9a-z]/i.test(event.key)) {
            event.preventDefault();
            const now = performance.now();
            if (now - reel.typedAt > 700) reel.buffer = '';
            reel.buffer += event.key.toLowerCase();
            reel.typedAt = now;
            for (let index = reel.min; index <= reel.max; index += 1) {
                const label = entryLabel(reel.id, index).toLowerCase();
                if (label.startsWith(reel.buffer) || label.replace(/\D/g, '').startsWith(reel.buffer)) {
                    quiet = false;
                    place(reel, index, true);
                    return;
                }
            }
        }
    }

    function playIntro() {
        if (introduced) return;
        introduced = true;
        if (!intro || reduced || paused) return;
        const start = performance.now();
        reels.forEach((reel, index) => {
            reel.introAt = start + index * 90;
        });
        kick();
    }

    function columns(): ReelId[] {
        if (mode === 'date') return ['month', 'date', 'year'];
        if (mode === 'time') return hourCycle === 24 ? ['hour', 'minute'] : ['hour', 'minute', 'period'];
        return hourCycle === 24 ? ['day', 'hour', 'minute'] : ['day', 'hour', 'minute', 'period'];
    }

    function park() {
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        reels.forEach((reel) => {
            reel.pos = reel.target;
            reel.vel = 0;
            reel.introAt = 0;
        });
        paint();
        // Where the reels stop is the value: said now, not at the next gesture.
        settle();
    }

    function onVisible() {
        if (document.hidden) {
            park();
            return;
        }
        if (inView && !atRest()) kick();
    }

    function partsOf(value: string): DateReelParts | null {
        const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
        if (!match) return null;
        return { y: Number(match[1]), m: Number(match[2]) - 1, d: Number(match[3]), h: Number(match[4]), min: Number(match[5]) };
    }

    return {
        state,

        /** Whether the reels have played their entrance (once in view). */
        get introduced() {
            return introduced;
        },

        /** init() and its $nextTick: the reels built in the stage, the observer started. */
        attach() {
            const parts = initialParts();
            api.presets = config.presets === false ? [] : config.presets || defaultPresets();
            api.showConfirm = config.confirm === true;
            api.title = config.title || '';
            api.phrases = phrases;
            api.summary = format(parts);
            api.iso = dateReelIso(parts);
            api.live = api.iso;
            committed = api.iso;
            // The value given, as near as the reels can hold it (its step, its limits): drawn, not sent.
            quiet = true;
            const root = host.stage();
            if (!root) return;
            reach(parts);
            reels = columns().map((id) => mountReel(id, parts));
            const lens = document.createElement('div');
            lens.className = 'nk-reel-lens';
            lens.setAttribute('aria-hidden', 'true');
            root.append(lens, ...reels.map((reel) => reel.el));
            root.setAttribute('role', 'group');
            root.setAttribute('aria-label', config.label || phrases.label);
            paint();
            const input = host.input();
            if (input) input.value = committed;
            // A value the reels hold only as near as they can: that one in the form, unsaid.
            settle();
            observer = new IntersectionObserver((entries) => {
                inView = entries.some((entry) => entry.isIntersecting);
                if (!inView) {
                    park();
                    return;
                }
                playIntro();
                if (!atRest()) kick();
            });
            const watched = host.root();
            if (watched) observer.observe(watched);
            document.addEventListener('visibilitychange', onVisible);
        },

        /**
         * New words around the reels (the title, the confirm button, the quick picks, the reels'
         * name): drawn, the reels left as they are, their focus and their spin kept.
         */
        configure(next: Pick<DateReelConfig, 'title' | 'confirm' | 'presets' | 'label'>) {
            const presets = next.presets === false ? [] : next.presets || defaultPresets();
            if (JSON.stringify(presets) !== JSON.stringify(api.presets)) api.presets = presets;
            api.showConfirm = next.confirm === true;
            api.title = next.title || '';
            host.stage()?.setAttribute('aria-label', next.label || phrases.label);
        },

        /** destroy(), and the stage left empty for the next engine (a remount, new settings). */
        destroy() {
            destroyed = true;
            if (raf) cancelAnimationFrame(raf);
            raf = 0;
            for (const timer of timers) clearTimeout(timer);
            timers.clear();
            observer?.disconnect();
            document.removeEventListener('visibilitychange', onVisible);
            const root = host.stage();
            if (root) root.replaceChildren();
        },

        /** A quick pick: each reel spins to it, one after the other. */
        spinTo(value: string) {
            const parts = partsOf(value);
            if (!parts) return;
            quiet = false;
            const mine = ++pick;
            placing = reels.length;
            reels.forEach((reel, index) => {
                later(
                    () => {
                        // A later pick, or the app's value, has taken over.
                        if (destroyed || mine !== pick) return;
                        placing -= 1;
                        place(reel, indexFor(reel.id, parts), true);
                    },
                    reduced || paused ? 0 : index * 45,
                );
            });
        },

        /** A value from the app: the reels go to it at once, and the app does not hear it back. */
        receive(value: unknown) {
            const parts = typeof value === 'string' ? dateReelParts(value) : null;
            if (!parts || dateReelIso(parts) === committed) return;
            // The app's value wins over a quick pick under way.
            pick += 1;
            placing = 0;
            committed = dateReelIso(parts);
            api.iso = committed;
            const input = host.input();
            if (input) input.value = committed;
            if (!reels.length) return;
            quiet = true;
            reach(parts);
            reels.forEach((reel) => {
                const index = clamp(indexFor(reel.id, parts), reel.min, reel.max);
                reel.target = index;
                reel.pos = index;
                reel.vel = 0;
            });
            paint();
            settle();
        },

        /** The value the reels hold now (the view's liveIso()). */
        liveIso: () => api.live,

        /** The confirm button: pending, then done, then back. */
        confirm() {
            if (api.phase !== 'idle') return;
            api.phase = 'pending';
            host.emit('date-reel-confirm', { value: api.iso });
            later(() => {
                if (destroyed) return;
                api.phase = 'success';
                api.announcement = phrases.scheduled;
                later(() => {
                    if (!destroyed) api.phase = 'idle';
                }, 900);
            }, 700);
        },

        matches: (value: string) => api.live === value,

        confirmText(): string {
            if (api.phase === 'pending') return api.phrases.scheduling;
            if (api.phase === 'success') return api.phrases.scheduled;
            return api.phrases.schedule;
        },
    };
}

export type DateReelEngine = ReturnType<typeof createDateReel>;
