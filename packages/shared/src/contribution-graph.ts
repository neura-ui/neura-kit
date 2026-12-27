import { phpInt } from './utils';

/**
 * packages/laravel/src/Support/ContributionGraph/ContributionGraphBuilder.php in TypeScript: a GitHub-style
 * calendar from a date => count map, weeks Sunday to Saturday. Dates are days (YYYY-MM-DD,
 * anything after the day is dropped), counted in UTC so no time zone moves a day; Carbon
 * reads more formats ("next monday"), these components only days and Date objects.
 */

export type GraphDate = string | Date;
export type GraphData = Readonly<Record<string, number | string>> | ReadonlyArray<{ date?: GraphDate; count?: number | string }>;
export interface GraphDay { date: string; count: number; level: number; inRange: boolean }
export interface Graph { total: number; from: string; to: string; weeks: GraphDay[][]; monthLabels: string[] }

const DAY = 86_400_000;

/** A day as UTC midnight, from YYYY-MM-DD (and what follows) or a Date (its local day). */
export function graphDay(value: GraphDate): number | null {
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : Date.UTC(value.getFullYear(), value.getMonth(), value.getDate());
    const match = /^\s*(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(value));
    return match ? Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
}

export const dayKey = (time: number) => new Date(time).toISOString().slice(0, 10);

export function normalize(data: GraphData | unknown): Record<string, number> {
    const counts: Record<string, number> = {};
    if (data === null || typeof data !== 'object') return counts;
    const entries: Array<[string | number, unknown]> = Array.isArray(data) ? data.map((value, index) => [index, value]) : Object.entries(data);
    for (const [key, value] of entries) {
        if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
            const row = value as { date?: GraphDate; count?: unknown };
            const day = row.date === undefined || row.date === '' ? null : graphDay(row.date);
            if (day !== null) counts[dayKey(day)] = phpInt(row.count ?? 0);
            continue;
        }
        if (typeof key === 'string' && key !== '') {
            const day = graphDay(key);
            if (day !== null) counts[dayKey(day)] = phpInt(value);
        }
    }
    return counts;
}

export function level(count: number, thresholds: readonly (number | string)[]): number {
    if (count <= 0) return 0;
    let at = 1;
    thresholds.forEach((floor, index) => {
        if (count >= phpInt(floor)) at = index + 1;
    });
    return Math.min(4, Math.max(1, at));
}

/** Carbon's translatedFormat('M') in the kit's locales; Intl for any other. */
export const CARBON_MONTHS: Readonly<Record<string, readonly string[]>> = {
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    fr: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
};
export function monthShort(time: number, locale: string): string {
    const month = new Date(time).getUTCMonth();
    const table = CARBON_MONTHS[locale] ?? CARBON_MONTHS[locale.split(/[-_]/)[0]];
    if (table) return table[month];
    try {
        return new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(time);
    } catch {
        return CARBON_MONTHS.en[month];
    }
}
/** translatedFormat('j M Y'): 5 Jan 2024. */
export const dayLabel = (date: string, locale: string) => {
    const time = graphDay(date) ?? 0;
    const at = new Date(time);
    return `${at.getUTCDate()} ${monthShort(time, locale)} ${at.getUTCFullYear()}`;
};

/** `today` stands for Carbon::today(): the page's day by default, a day you pass for a stable render. */
export function buildGraph(data: GraphData | unknown, { from, to, thresholds = [1, 3, 6, 10], locale = 'en', today = new Date() }: { from?: GraphDate | null; to?: GraphDate | null; thresholds?: readonly (number | string)[]; locale?: string; today?: GraphDate }): Graph {
    const counts = normalize(data);
    const end = (to ? graphDay(to) : null) ?? graphDay(today) ?? 0;
    const start = (from ? graphDay(from) : null) ?? yearBefore(end) + DAY;
    const gridStart = start - new Date(start).getUTCDay() * DAY;
    const gridEnd = end + (6 - new Date(end).getUTCDay()) * DAY;
    const weeks: GraphDay[][] = [];
    let week: GraphDay[] = [];
    let total = 0;
    for (let day = gridStart; day <= gridEnd; day += DAY) {
        const key = dayKey(day);
        const inRange = day >= start && day <= end;
        const count = inRange ? (counts[key] ?? 0) : 0;
        if (inRange) total += count;
        week.push({ date: key, count, level: inRange ? level(count, thresholds) : -1, inRange });
        if (week.length === 7) {
            weeks.push(week);
            week = [];
        }
    }

    return { total, from: dayKey(start), to: dayKey(end), weeks, monthLabels: monthLabels(weeks, locale) };
}

/** Carbon's subYear(): the same day a year before, Feb 29 running over to Mar 1. */
function yearBefore(time: number): number {
    const at = new Date(time);
    return Date.UTC(at.getUTCFullYear() - 1, at.getUTCMonth(), at.getUTCDate());
}

function monthLabels(weeks: GraphDay[][], locale: string): string[] {
    const labels: string[] = [];
    let lastMonth: string | null = null;
    for (const week of weeks) {
        let firstOfMonth: string | null = null;
        let firstInRange: string | null = null;
        for (const day of week) {
            if (!day.inRange) continue;
            firstInRange ??= day.date;
            if (day.date.endsWith('-01')) {
                firstOfMonth = day.date;
                break;
            }
        }
        const anchor = firstOfMonth ?? firstInRange;
        if (anchor === null) {
            labels.push('');
            continue;
        }
        const monthKey = anchor.slice(0, 7);
        if (monthKey === lastMonth) {
            labels.push('');
            continue;
        }
        if (firstOfMonth !== null || lastMonth === null) {
            labels.push(monthShort(graphDay(anchor) ?? 0, locale));
            lastMonth = monthKey;
            continue;
        }
        if (firstInRange !== null && firstInRange.slice(0, 7) !== lastMonth) {
            labels.push(monthShort(graphDay(firstInRange) ?? 0, locale));
            lastMonth = firstInRange.slice(0, 7);
            continue;
        }
        labels.push('');
    }
    return labels;
}
