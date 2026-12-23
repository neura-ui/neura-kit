import { componentDefault, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { phpFloatText, phpInt, phpNumberFormat, phpTruthy, phpUpper, prefersReducedMotion } from './utils';

/**
 * <neura::time-dial>, for the component packages: what the view (packages/laravel/resources/views/neura/time-dial)
 * works out in PHP, and its Alpine script (packages/laravel/resources/js/features/forms/time-dial.ts), step for
 * step, outside Alpine. The value is UTC minutes from midnight on the reference day; the face
 * keeps noon at the top, a cursor rides the home city's local time, the other cities theirs.
 *
 * The home city's pin stays hidden under the cursor, as in the view. Where the components
 * part from the view, on purpose: the app hears a value only when it changes (x-model's way;
 * the `time-dial-change` event still goes out as the view sends it), the hidden input holds the
 * value the app gives too, and new cities, limits and hours reach the dial. The weekday is
 * written in the browser's language, so the components draw it once mounted, as Alpine does.
 */

const DAY = 1440;
const STEP = 15;
const CX = 100;
const BAND_IN = 58;
const BAND_OUT = 74;

export interface TimeDialCity {
    id: string;
    name: string;
    code: string;
    offset: number;
}

export interface TimeDialPhrases {
    behind: string;
    ahead: string;
    home: string;
    nextDay: string;
    previousDay: string;
    atWork: string;
}

export interface TimeDialDetail {
    value: number;
    homeId: string;
}

/** The kit's strings for the dial. */
export const timeDialPhrases = (t: (key: string) => string): TimeDialPhrases => ({
    behind: t('timeDialHoursBehind'),
    ahead: t('timeDialHoursAhead'),
    home: t('timeDialHome'),
    nextDay: t('timeDialNextDay'),
    previousDay: t('timeDialPreviousDay'),
    atWork: t('timeDialAtWork'),
});

const field = (item: unknown, key: string): unknown => (item !== null && typeof item === 'object' ? (item as Record<string, unknown>)[key] : undefined);

/** (string) $value. */
const phpString = (value: unknown): string => {
    if (value === null || value === undefined || value === false) return '';
    if (value === true) return '1';
    if (typeof value === 'number' && !Number.isInteger(value)) return phpFloatText(value);
    return String(value);
};

/** The view's cities: the first five, each id, name, code (upper case) and offset (whole minutes), those with no id left out. */
export function timeDialCities(cities: unknown): TimeDialCity[] {
    const list = Array.isArray(cities) ? cities : cities !== null && typeof cities === 'object' ? Object.values(cities) : [];
    return list
        .slice(0, 5)
        .map((city) => ({ id: phpString(field(city, 'id') ?? ''), name: phpString(field(city, 'name') ?? ''), code: phpUpper(phpString(field(city, 'code') ?? '')), offset: phpInt(field(city, 'offset') ?? 0) }))
        .filter((city) => city.id !== '');
}

/** round($value, 2), as Blade writes it. */
const round2 = (value: number) => phpFloatText(Number(phpNumberFormat(value, 2).replace(/,/g, '')));

export interface TimeDialProps {
    cities?: unknown;
    value?: unknown;
    homeId?: unknown;
    min?: unknown;
    max?: unknown;
    weekday?: unknown;
    hourCycle?: unknown;
    workingHours?: unknown;
    label?: unknown;
}

/** The view's @php block: its face and the script's config. */
export function timeDialSettings(props: TimeDialProps, phrases: TimeDialPhrases, config: NeuraKitStyleConfig = {}) {
    const cities = timeDialCities(props.cities ?? []);
    const cycle = phpInt(props.hourCycle ?? 12) === 24 ? 24 : 12;
    const given = props.workingHours ?? [540, 1080];
    const hours = (Array.isArray(given) ? given : given !== null && typeof given === 'object' ? Object.values(given) : [given]).map(phpInt);
    const workingHours: [number, number] = [hours[0] ?? 540, hours[1] ?? 1080];
    const initial = props.value === null || props.value === undefined ? 0 : phpInt(props.value);
    const home = phpTruthy(props.homeId) ? phpString(props.homeId) : (cities[0]?.id ?? null);
    const labels: Array<[number, string]> = cycle === 24 ? [[0, '00'], [6, '06'], [12, '12'], [18, '18']] : [[0, '12 AM'], [6, '6 AM'], [12, 'Noon'], [18, '6 PM']];
    const at = (hour: number, radius: number) => {
        const rad = ((hour - 12) / 24) * 2 * Math.PI - Math.PI / 2;
        return { x: round2(100 + radius * Math.cos(rad)), y: round2(100 + radius * Math.sin(rad)) };
    };
    const ticks = Array.from({ length: 24 }, (_, hour) => {
        const { x, y } = at(hour, 78);
        return { major: hour % 6 === 0, cx: x, cy: y, r: hour % 6 === 0 ? '1.35' : '0.85' };
    });
    const marks = labels.map(([hour, text]) => ({ text, ...at(hour, 93) }));
    const label = phpString(props.label ?? 'Time');

    return {
        cities,
        initial,
        label,
        ticks,
        marks,
        roundedClass: roundedClass(componentDefault('time-dial', 'rounded', config) as never, config),
        shadowClass: shadowClass(componentDefault('time-dial', 'shadow', config) as never, config),
        machine: {
            cities,
            value: initial,
            homeId: home,
            min: props.min === null || props.min === undefined ? null : phpInt(props.min),
            max: props.max === null || props.max === undefined ? null : phpInt(props.max),
            weekday: phpInt(props.weekday ?? 1),
            hourCycle: cycle,
            workingHours,
            label,
            phrases,
        } as TimeDialConfig,
    };
}

export interface TimeDialConfig {
    cities?: TimeDialCity[];
    value?: number | null;
    homeId?: string | null;
    min?: number | null;
    max?: number | null;
    weekday?: number;
    hourCycle?: 12 | 24;
    workingHours?: [number, number];
    label?: string;
    phrases?: Partial<TimeDialPhrases>;
}

function mod(value: number, base: number): number {
    return ((value % base) + base) % base;
}

function pad(value: number): string {
    return String(value).padStart(2, '0');
}

function polar(minutes: number, radius: number): { x: number; y: number } {
    const rad = ((minutes - 720) / DAY) * Math.PI * 2 - Math.PI / 2;
    return { x: CX + radius * Math.cos(rad), y: CX + radius * Math.sin(rad) };
}

function sector(start: number, end: number): string {
    const sweep = mod(end - start, DAY) || DAY;
    if (sweep >= DAY - 1) {
        return `M ${CX} ${CX - BAND_OUT} A ${BAND_OUT} ${BAND_OUT} 0 1 1 ${CX - 0.01} ${CX - BAND_OUT} L ${CX - 0.01} ${CX - BAND_IN} A ${BAND_IN} ${BAND_IN} 0 1 0 ${CX} ${CX - BAND_IN} Z`;
    }
    const large = sweep > DAY / 2 ? 1 : 0;
    const outerStart = polar(start, BAND_OUT);
    const outerEnd = polar(start + sweep, BAND_OUT);
    const innerEnd = polar(start + sweep, BAND_IN);
    const innerStart = polar(start, BAND_IN);
    return `M ${outerStart.x} ${outerStart.y} A ${BAND_OUT} ${BAND_OUT} 0 ${large} 1 ${outerEnd.x} ${outerEnd.y} L ${innerEnd.x} ${innerEnd.y} A ${BAND_IN} ${BAND_IN} 0 ${large} 0 ${innerStart.x} ${innerStart.y} Z`;
}

export interface TimeDialHost {
    dial(): HTMLElement | null;
    /** What the view sends with $dispatch, from the root. */
    emit(name: 'time-dial-change' | 'time-dial-home', detail: TimeDialDetail): void;
    /** The value changed (x-model). */
    changed(value: number): void;
}

type Pointer = { pointerType: string; button: number; pointerId: number; clientX: number; clientY: number; timeStamp: number; preventDefault(): void };

/** neuraTimeDial. `notify` asks for a drawing. */
export function timeDialMachine(config: TimeDialConfig, host: TimeDialHost, notify: () => void) {
    const phrasesOf = (given: Partial<TimeDialPhrases> = {}): TimeDialPhrases => ({
        behind: given.behind || '{hours} h behind',
        ahead: given.ahead || '{hours} h ahead',
        home: given.home || 'Home',
        nextDay: given.nextDay || 'next day',
        previousDay: given.previousDay || 'previous day',
        atWork: given.atWork || '{count} of {total} offices at work',
    });
    let heard = Number(config.value ?? 0);
    const m = {
        cities: (config.cities ?? []).slice(0, 5),
        value: Number(config.value ?? 0),
        raw: Number(config.value ?? 0),
        homeId: config.homeId || config.cities?.[0]?.id || '',
        min: config.min == null ? -Infinity : Number(config.min),
        max: config.max == null ? Infinity : Number(config.max),
        weekday: Number(config.weekday ?? 1),
        hourCycle: config.hourCycle === 24 ? 24 : 12,
        workingHours: config.workingHours ?? ([540, 1080] as [number, number]),
        label: config.label || 'Time',
        phrases: phrasesOf(config.phrases),
        defaultValue: Number(config.value ?? 0),
        defaultHomeId: config.homeId || config.cities?.[0]?.id || '',
        dragging: false,
        announcement: '',
        velocity: 0,
        lastStamp: 0,
        pointerFocus: false,

        /** The script's init(). */
        init(): void {
            if (!m.cities.some((city) => city.id === m.homeId)) m.homeId = m.cities[0]?.id || '';
            m.defaultHomeId = m.homeId;
            m.raw = m.value;
        },

        /** New cities, limits, hours and words (the view reads them once); the value and the home stay. */
        configure(next: TimeDialConfig): void {
            m.cities = (next.cities ?? []).slice(0, 5);
            if (!m.cities.some((city) => city.id === m.homeId)) m.homeId = m.cities[0]?.id || '';
            if (!m.cities.some((city) => city.id === m.defaultHomeId)) m.defaultHomeId = m.homeId;
            m.min = next.min == null ? -Infinity : Number(next.min);
            m.max = next.max == null ? Infinity : Number(next.max);
            m.weekday = Number(next.weekday ?? 1);
            m.hourCycle = next.hourCycle === 24 ? 24 : 12;
            m.workingHours = next.workingHours ?? [540, 1080];
            m.label = next.label || 'Time';
            m.phrases = phrasesOf(next.phrases);
        },

        /** A value from the app (x-modelable): taken as it is, as the view takes it. */
        receive(next: unknown): void {
            const value = Number(next);
            if (next === null || next === undefined || next === '' || Number.isNaN(value) || value === m.value) return;
            heard = value;
            m.value = value;
            if (!m.dragging) m.raw = value;
            notify();
        },

        get home(): TimeDialCity | undefined {
            return m.cities.find((city) => city.id === m.homeId) || m.cities[0];
        },

        get homeLocal(): number {
            return m.value + (m.home?.offset || 0);
        },

        get bandPath(): string {
            const [start, end] = m.workingHours;
            return sector(start, end);
        },

        get homeMinutes(): number {
            return Math.round(mod(m.homeLocal, DAY));
        },

        get valueText(): string {
            const city = m.home;
            if (!city) return '';
            return `${city.name} ${m.formatTime(m.homeLocal)}`;
        },

        localMinutes: (city: TimeDialCity) => m.value + city.offset,

        dayDelta: (city: TimeDialCity) => Math.floor(m.localMinutes(city) / DAY) - Math.floor(m.value / DAY),

        isWorking(city: TimeDialCity): boolean {
            const minute = mod(m.localMinutes(city), DAY);
            const [start, end] = m.workingHours;
            if (start === end) return true;
            if (start < end) return minute >= start && minute < end;
            return minute >= start || minute < end;
        },

        formatTime(total: number): string {
            const minuteOfDay = mod(total, DAY);
            let hour = Math.floor(minuteOfDay / 60);
            const minute = minuteOfDay % 60;
            if (m.hourCycle === 24) return `${pad(hour)}:${pad(minute)}`;
            const period = hour >= 12 ? 'PM' : 'AM';
            hour %= 12;
            if (hour === 0) hour = 12;
            return `${hour}:${pad(minute)} ${period}`;
        },

        weekdayName(city: TimeDialCity): string {
            const day = mod(m.weekday + Math.floor(m.localMinutes(city) / DAY), 7);
            const sunday = Date.UTC(2024, 0, 7);
            return new Intl.DateTimeFormat(undefined, { weekday: 'long', timeZone: 'UTC' }).format(new Date(sunday + day * 86400000));
        },

        offsetLabel(minutes: number): string {
            const sign = minutes < 0 ? '−' : '+';
            const abs = Math.abs(minutes);
            const hour = Math.floor(abs / 60);
            const minute = abs % 60;
            return minute ? `UTC${sign}${hour}:${pad(minute)}` : `UTC${sign}${hour}`;
        },

        hoursLabel(delta: number): string {
            const hours = Math.abs(delta) / 60;
            const text = Number.isInteger(hours) ? String(hours) : String(Math.round(hours * 100) / 100);
            const template = delta < 0 ? m.phrases.behind : m.phrases.ahead;
            return template.replace('{hours}', text);
        },

        cityMeta(city: TimeDialCity): string {
            const home = m.home;
            if (!home || city.id === home.id) return `${m.offsetLabel(city.offset)} · ${m.phrases.home}`;
            return `${m.offsetLabel(city.offset)} · ${m.hoursLabel(city.offset - home.offset)}`;
        },

        dayNote(city: TimeDialCity): string {
            const delta = m.dayDelta(city);
            if (delta > 0) return m.phrases.nextDay;
            if (delta < 0) return m.phrases.previousDay;
            return '';
        },

        poseMinutes: () => (m.dragging ? m.raw : m.value) + (m.home?.offset || 0),

        markStyle(minutes: number, radius: number): string {
            const local = mod(minutes, DAY);
            const rad = ((local - 720) / DAY) * Math.PI * 2 - Math.PI / 2;
            const x = 50 + radius * Math.cos(rad);
            const y = 50 + radius * Math.sin(rad);
            return `left:${x}%;top:${y}%`;
        },

        cityStyle: (city: TimeDialCity) => m.markStyle((m.dragging ? m.raw : m.value) + city.offset, 33),

        cursorStyle: () => m.markStyle(m.poseMinutes(), 37),

        get needleStyle(): string {
            const turn = ((mod(m.poseMinutes(), DAY) - 720) / DAY) * 360;
            return `transform: rotate(${turn}deg)`;
        },

        atWorkCount: () => m.cities.filter((city) => m.isWorking(city)).length,

        atWorkText: () => m.phrases.atWork.replace('{count}', String(m.atWorkCount())).replace('{total}', String(m.cities.length)),

        summaryText(): string {
            return m.cities
                .map((city) => {
                    const note = m.dayNote(city);
                    const time = m.formatTime(m.localMinutes(city));
                    return note ? `${city.name} ${time}, ${note}` : `${city.name} ${time}`;
                })
                .join('. ');
        },

        clamp: (value: number) => Math.min(m.max, Math.max(m.min, value)),

        snap: (value: number) => Math.round(value / STEP) * STEP,

        commit(next: number, speak: boolean): void {
            const value = m.clamp(m.snap(next));
            m.raw = value;
            m.value = value;
            m.publish();
            if (speak) m.announcement = `${m.summaryText()}. ${m.atWorkText()}`;
            notify();
        },

        publish(): void {
            host.emit('time-dial-change', { value: m.value, homeId: m.homeId });
            if (m.value !== heard) {
                heard = m.value;
                host.changed(m.value);
            }
        },

        setHome(id: string): void {
            if (!m.cities.some((city) => city.id === id)) return;
            m.homeId = id;
            m.announcement = `${m.valueText}. ${m.atWorkText()}`;
            host.emit('time-dial-home', { value: m.value, homeId: id });
            notify();
        },

        angleOf(event: Pointer): number {
            const rect = host.dial()!.getBoundingClientRect();
            const x = event.clientX - (rect.left + rect.width / 2);
            const y = event.clientY - (rect.top + rect.height / 2);
            return (Math.atan2(y, x) * 180) / Math.PI;
        },

        minutesAt(event: Pointer): number {
            const fromTop = mod(m.angleOf(event) + 90, 360);
            const local = mod(720 + (fromTop / 360) * DAY, DAY);
            let next = local - (m.home?.offset || 0);
            while (next - m.raw > DAY / 2) next -= DAY;
            while (m.raw - next > DAY / 2) next += DAY;
            return next;
        },

        clearPointerFocus(): void {
            if (!m.pointerFocus) return;
            m.pointerFocus = false;
            notify();
        },

        onPointerDown(event: Pointer): void {
            if (event.pointerType === 'mouse' && event.button !== 0) return;
            event.preventDefault();
            const dial = host.dial();
            if (!dial) return;
            dial.ownerDocument.defaultView?.getSelection()?.removeAllRanges();
            m.pointerFocus = true;
            dial.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
            const rect = dial.getBoundingClientRect();
            const x = event.clientX - (rect.left + rect.width / 2);
            const y = event.clientY - (rect.top + rect.height / 2);
            if (Math.hypot(x, y) < rect.width * 0.28) return notify();
            dial.setPointerCapture?.(event.pointerId);
            m.velocity = 0;
            m.lastStamp = event.timeStamp;
            m.raw = m.value;
            m.dragging = true;
            m.raw = m.minutesAt(event);
            m.value = m.clamp(m.snap(m.raw));
            m.publish();
            notify();
        },

        onPointerMove(event: Pointer): void {
            if (!m.dragging) return;
            const next = m.minutesAt(event);
            const dt = Math.max(16, event.timeStamp - m.lastStamp);
            m.velocity = (next - m.raw) / dt;
            m.lastStamp = event.timeStamp;
            if (next < m.min) m.raw = m.min + (next - m.min) * 0.28;
            else if (next > m.max) m.raw = m.max + (next - m.max) * 0.28;
            else m.raw = next;
            m.value = m.clamp(m.snap(m.raw));
            m.publish();
            notify();
        },

        onPointerUp(): void {
            host.dial()?.ownerDocument.defaultView?.getSelection()?.removeAllRanges();
            if (!m.dragging) return;
            m.dragging = false;
            const coast = prefersReducedMotion() ? 0 : Math.max(-180, Math.min(180, m.velocity * 220));
            m.commit(m.raw + coast, true);
        },

        onKey(event: { key: string; preventDefault(): void }): void {
            const steps: Record<string, number> = { ArrowRight: STEP, ArrowUp: STEP, ArrowLeft: -STEP, ArrowDown: -STEP, PageUp: 60, PageDown: -60 };
            if (event.key === 'Home') {
                event.preventDefault();
                m.commit(m.snap(-(m.home?.offset || 0)), true);
                return;
            }
            if (event.key === 'End') {
                event.preventDefault();
                m.commit(m.snap(DAY - STEP - (m.home?.offset || 0)), true);
                return;
            }
            if (!(event.key in steps)) return;
            event.preventDefault();
            m.commit(m.value + steps[event.key], true);
        },

        findOverlap(): void {
            const start = Number.isFinite(m.min) ? m.snap(m.min) : 0;
            const end = Number.isFinite(m.max) ? m.max : DAY;
            let best = start;
            let bestScore = -1;
            for (let time = start; time < end; time += STEP) {
                const score = m.cities.filter((city) => {
                    const minute = mod(time + city.offset, DAY);
                    const [from, to] = m.workingHours;
                    if (from === to) return true;
                    if (from < to) return minute >= from && minute < to;
                    return minute >= from || minute < to;
                }).length;
                if (score > bestScore) {
                    bestScore = score;
                    best = time;
                }
            }
            m.commit(best, true);
        },

        reset(): void {
            m.homeId = m.defaultHomeId;
            m.commit(m.defaultValue, true);
        },
    };
    m.init();
    return m;
}

export type TimeDialMachine = ReturnType<typeof timeDialMachine>;

/** The view's sun and moon. */
export const TIME_DIAL_SUN = { rays: 'M8 1.6v1.7M8 12.7v1.7M1.6 8h1.7M12.7 8h1.7M3.4 3.4l1.2 1.2M11.4 11.4l1.2 1.2M12.6 3.4l-1.2 1.2M4.6 11.4l-1.2 1.2' } as const;
export const TIME_DIAL_MOON = 'M9.2 2.2a5.1 5.1 0 1 0 4.4 7.6 4.2 4.2 0 1 1-4.4-7.6z';
