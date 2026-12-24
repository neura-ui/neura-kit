import { phpFloat } from './utils';

/**
 * <neura::activity-rings>, for the component packages: what the view
 * (packages/laravel/resources/views/neura/activity-rings) works out in PHP, and its Alpine script
 * (packages/laravel/resources/js/features/data/activity-rings.ts), step for step, outside Alpine.
 *
 * The rings are drawn as the script draws them, into the svg's `<g data-rings>`, one line per
 * tick: the same lines, the same numbers. Nothing of what the script writes is drawn before
 * the widget is in the page (the legend, the days, the figures), as the view's server markup
 * has none of it: the numbers are written in the browser's own way (Intl.NumberFormat).
 *
 * Where the components part from the view, on purpose: a goal pointed at dims the other rings,
 * not only the other goals of the legend (the view's rings dim only while they move); new
 * `metrics` and `days` reach the rings (setData()), where the view takes them once. `day`,
 * `focused` and `label` are where it starts, as in the view.
 */

const SVG = 'http://www.w3.org/2000/svg';
const CX = 110;
const THICK = 11;
const GAP = 8;

export interface RingMetric {
    id: string;
    label: string;
    unit: string;
    goal: number;
    color: string | null;
}

export interface RingDay {
    id: string;
    label: string;
    short: string;
    values: Record<string, unknown>;
}

export interface RingPhrases {
    ofGoals: string;
    amount: string;
    spoken: string;
    week: string;
}

/** The kit's strings for the rings. */
export const ringPhrases = (t: (key: string) => string): RingPhrases => ({
    ofGoals: t('activityRingsOfGoals'),
    amount: t('activityRingsAmount'),
    spoken: t('activityRingsSpoken'),
    week: t('activityRingsWeek'),
});

const field = (item: unknown, key: string): unknown => (item !== null && typeof item === 'object' ? (item as Record<string, unknown>)[key] : undefined);

/** (string) $value. */
const phpString = (value: unknown): string => {
    if (value === null || value === undefined || value === false) return '';
    if (value === true) return '1';
    return String(value);
};

/** (array) $value. */
const phpArray = (value: unknown): Record<string, unknown> => {
    if (value === null || value === undefined) return {};
    if (typeof value === 'object') return value as Record<string, unknown>;
    return { 0: value };
};

const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : value && typeof value === 'object' ? Object.values(value) : []);

/** The view's metrics: the first four, those with an id. */
export const ringMetrics = (metrics: unknown): RingMetric[] =>
    listOf(metrics)
        .slice(0, 4)
        .map((metric) => {
            const color = field(metric, 'color');
            return {
                id: phpString(field(metric, 'id') ?? ''),
                label: phpString(field(metric, 'label') ?? ''),
                unit: phpString(field(metric, 'unit') ?? ''),
                goal: phpFloat(field(metric, 'goal') ?? 0),
                color: color !== undefined && color !== null && color !== '' ? phpString(color) : null,
            };
        })
        .filter((metric) => metric.id !== '');

/** The view's days: those with an id. */
export const ringDays = (days: unknown): RingDay[] =>
    listOf(days)
        .map((day) => ({
            id: phpString(field(day, 'id') ?? ''),
            label: phpString(field(day, 'label') ?? ''),
            short: phpString(field(day, 'short') ?? ''),
            values: phpArray(field(day, 'values') ?? []),
        }))
        .filter((day) => day.id !== '');

function radii(count: number): number[] {
    const outer = 98;
    return Array.from({ length: count }, (_, index) => outer - index * (THICK + GAP));
}

function tickCount(radius: number): number {
    return Math.max(40, Math.round(radius * 0.74));
}

function line(document: Document, radius: number, index: number, count: number, length: number): SVGLineElement {
    const angle = (index / count) * Math.PI * 2 - Math.PI / 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const half = length / 2;
    const node = document.createElementNS(SVG, 'line');
    node.setAttribute('x1', String(CX + (radius - half) * cos));
    node.setAttribute('y1', String(CX + (radius - half) * sin));
    node.setAttribute('x2', String(CX + (radius + half) * cos));
    node.setAttribute('y2', String(CX + (radius + half) * sin));
    node.setAttribute('stroke-linecap', 'round');
    return node;
}

interface RingLayer {
    group: SVGGElement;
    main: SVGLineElement[];
    extra: SVGLineElement[];
}

export interface RingsHost {
    /** The svg's `<g data-rings>`, once in the page. */
    face(): Element | null;
    /** The day shown's button is focused, after the drawing. */
    root(): Element | null;
    emit(name: 'activity-rings-day' | 'activity-rings-focus', detail: Record<string, unknown>): void;
    reduced(): boolean;
}

export interface RingsConfig {
    metrics: RingMetric[];
    days: RingDay[];
    day?: unknown;
    focused?: unknown;
    label?: string;
    phrases: RingPhrases;
}

/** neuraActivityRings. `notify` asks for a drawing; `start()` is what the script's init() runs after its first drawing. */
export function ringsMachine(config: RingsConfig, host: RingsHost, notify: () => void) {
    const days = config.days;
    let raf = 0;
    let focusDay = false;
    let started = false;
    const m = {
        metrics: config.metrics.slice(0, 4),
        days,
        dayId: (config.day ? String(config.day) : '') || days[days.length - 1]?.id || '',
        focusedId: (config.focused ?? null) as string | null,
        hoverId: null as string | null,
        label: config.label || 'Activity',
        phrases: {
            ofGoals: config.phrases.ofGoals || 'of goals',
            amount: config.phrases.amount || '{value} / {goal} {unit}',
            spoken: config.phrases.spoken || '{label}, {value} of {goal} {unit}, {percent} percent',
            week: config.phrases.week || 'Days',
        },
        shown: [] as number[],
        announcement: '',
        layers: [] as RingLayer[],

        colorOf(metric: RingMetric, index: number): string {
            const color = metric.color || '';
            if (!color) return `var(--ring-${index % 4})`;
            if (/^(#|okl|rgb|hsl|var\()/.test(color)) return color;
            return `var(--color-${color}-500, var(--ring-${index % 4}))`;
        },

        valuesFor(dayId: string): number[] {
            const day = m.days.find((item) => item.id === dayId);
            return m.metrics.map((metric) => Number(day?.values?.[metric.id] ?? 0));
        },

        format(value: number): string {
            return new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(Math.round(value));
        },

        percentOf(index: number): number {
            const goal = m.metrics[index]?.goal || 0;
            if (goal <= 0) return 0;
            return Math.round(((m.shown[index] || 0) / goal) * 100);
        },

        centerPercent(): number {
            if (!m.metrics.length) return 0;
            const total = m.metrics.reduce((sum, metric, index) => {
                const goal = metric.goal || 0;
                if (goal <= 0) return sum;
                return sum + Math.min(1, (m.shown[index] || 0) / goal);
            }, 0);
            return Math.round((total / m.metrics.length) * 100);
        },

        amountLabel(metric: RingMetric, index: number): string {
            return m.phrases.amount
                .replace('{value}', m.format(m.shown[index] || 0))
                .replace('{goal}', m.format(metric.goal || 0))
                .replace('{unit}', metric.unit);
        },

        spoken(metric: RingMetric, index: number): string {
            return m.phrases.spoken
                .replace('{label}', metric.label)
                .replace('{value}', m.format(m.shown[index] || 0))
                .replace('{goal}', m.format(metric.goal || 0))
                .replace('{unit}', metric.unit)
                .replace('{percent}', String(m.percentOf(index)));
        },

        settledLabel(): string {
            const values = m.valuesFor(m.dayId);
            const parts = m.metrics.map((metric, index) => {
                const goal = metric.goal || 0;
                const percent = goal > 0 ? Math.round(((values[index] || 0) / goal) * 100) : 0;
                return `${metric.label} ${percent}%`;
            });
            return `${m.label}. ${parts.join('. ')}`;
        },

        caption(): string {
            return m.metrics.map((metric, index) => `${m.format(m.shown[index] || 0)} ${metric.unit}`).join(' · ');
        },

        isDim(id: string): boolean {
            const active = m.hoverId || m.focusedId;
            return Boolean(active && active !== id);
        },

        build(): void {
            const host_ = host.face();
            if (!host_) return;
            const document = host_.ownerDocument;
            host_.replaceChildren();
            const rings = radii(m.metrics.length);
            m.layers = m.metrics.map((metric, index) => {
                const radius = rings[index];
                const count = tickCount(radius);
                const color = m.colorOf(metric, index);
                const group = document.createElementNS(SVG, 'g');
                group.setAttribute('data-ring', metric.id);
                const main = Array.from({ length: count }, (_, tick) => {
                    const node = line(document, radius, tick, count, THICK * 0.78);
                    node.setAttribute('stroke', color);
                    node.setAttribute('stroke-width', '2.35');
                    group.appendChild(node);
                    return node;
                });
                const extra = Array.from({ length: count }, (_, tick) => {
                    const node = line(document, radius - 9, tick, count, 4.2);
                    node.setAttribute('stroke', color);
                    node.setAttribute('stroke-width', '1.7');
                    node.style.opacity = '0';
                    group.appendChild(node);
                    return node;
                });
                const hit = document.createElementNS(SVG, 'circle');
                hit.setAttribute('cx', String(CX));
                hit.setAttribute('cy', String(CX));
                hit.setAttribute('r', String(radius));
                hit.setAttribute('fill', 'none');
                hit.setAttribute('stroke', 'transparent');
                hit.setAttribute('stroke-width', String(THICK + 6));
                hit.style.pointerEvents = 'stroke';
                hit.style.cursor = 'pointer';
                hit.addEventListener('mouseenter', () => m.hover(metric.id));
                hit.addEventListener('mouseleave', () => {
                    if (m.hoverId === metric.id) m.hover(null);
                });
                hit.addEventListener('click', () => m.toggleFocus(metric.id));
                group.appendChild(hit);
                host_.appendChild(group);
                return { group, main, extra };
            });
            m.paint();
        },

        paint(): void {
            m.metrics.forEach((metric, index) => {
                const layer = m.layers[index];
                if (!layer) return;
                const goal = metric.goal || 0;
                const ratio = goal > 0 ? (m.shown[index] || 0) / goal : 0;
                const lap = Math.min(1, Math.max(0, ratio));
                const overflow = Math.max(0, ratio - 1);
                const lit = lap * layer.main.length;
                layer.main.forEach((node, tick) => {
                    const local = lit - tick;
                    node.style.opacity = local >= 1 ? '1' : local > 0 ? String(0.16 + 0.84 * local) : '0.16';
                });
                const extraLit = overflow * layer.extra.length;
                layer.extra.forEach((node, tick) => {
                    const local = extraLit - tick;
                    node.style.opacity = local >= 1 ? '0.95' : local > 0 ? String(0.95 * local) : '0';
                });
            });
            m.applyDim();
        },

        applyDim(): void {
            const active = m.hoverId || m.focusedId;
            m.layers.forEach((layer, index) => {
                const id = m.metrics[index]?.id;
                layer.group.style.opacity = !active || active === id ? '1' : '0.2';
            });
        },

        animateTo(targets: number[]): void {
            if (raf) cancelAnimationFrame(raf);
            const from = m.metrics.map((_, index) => m.shown[index] || 0);
            if (host.reduced()) {
                m.shown = targets.slice();
                m.paint();
                notify();
                return;
            }
            const started = performance.now();
            const duration = 720;
            const frame = (now: number) => {
                const progress = Math.min(1, (now - started) / duration);
                const eased = 1 - Math.pow(1 - progress, 3);
                m.shown = from.map((value, index) => value + ((targets[index] || 0) - value) * eased);
                m.paint();
                notify();
                raf = progress < 1 ? requestAnimationFrame(frame) : 0;
            };
            raf = requestAnimationFrame(frame);
        },

        /** The script's init(), after its first drawing. */
        start(): void {
            started = true;
            m.build();
            m.animateTo(m.valuesFor(m.dayId));
        },

        /**
         * New goals or days from the app (the view takes its data once): the day shown stays if it
         * is still there, else the last; the rings are drawn again only for new goals, and move to
         * the new values from where they are.
         */
        setData(metrics: RingMetric[], days: RingDay[]): void {
            const before = new Map(m.metrics.map((metric, index) => [metric.id, m.shown[index] || 0]));
            const same = JSON.stringify(metrics.slice(0, 4)) === JSON.stringify(m.metrics);
            m.metrics = metrics.slice(0, 4);
            m.days = days;
            if (!m.days.some((day) => day.id === m.dayId)) m.dayId = m.days[m.days.length - 1]?.id || '';
            m.shown = m.metrics.map((metric) => before.get(metric.id) ?? 0);
            if (!started) return notify();
            if (!same) m.build();
            m.animateTo(m.valuesFor(m.dayId));
            notify();
        },

        selectDay(id: string): void {
            if (!m.days.some((day) => day.id === id) || id === m.dayId) return;
            m.dayId = id;
            m.animateTo(m.valuesFor(id));
            m.announcement = m.settledLabel();
            host.emit('activity-rings-day', { day: id });
            focusDay = true;
            notify();
        },

        /** After a drawing: the day shown focused, once a day was chosen. */
        drawn(): void {
            if (!focusDay) return;
            focusDay = false;
            (host.root()?.querySelector('[data-day][aria-checked="true"]') as HTMLElement | null)?.focus();
        },

        onWeekKey(event: { key: string; preventDefault(): void }): void {
            const order = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
            if (!order.includes(event.key) || !m.days.length) return;
            event.preventDefault();
            let index = m.days.findIndex((day) => day.id === m.dayId);
            if (index < 0) index = 0;
            if (event.key === 'Home') index = 0;
            else if (event.key === 'End') index = m.days.length - 1;
            else if (event.key === 'ArrowRight' || event.key === 'ArrowDown') index = (index + 1) % m.days.length;
            else index = (index - 1 + m.days.length) % m.days.length;
            m.selectDay(m.days[index].id);
        },

        toggleFocus(id: string): void {
            m.focusedId = m.focusedId === id ? null : id;
            m.hoverId = null;
            m.applyDim();
            host.emit('activity-rings-focus', { metric: m.focusedId });
            notify();
        },

        /** A goal pointed at, or none: the others dimmed, the rings too. */
        hover(id: string | null): void {
            m.hoverId = id;
            m.applyDim();
            notify();
        },

        stop(): void {
            if (raf) cancelAnimationFrame(raf);
            raf = 0;
        },
    };

    if (!m.days.some((day) => day.id === m.dayId)) m.dayId = m.days[m.days.length - 1]?.id || '';
    m.shown = m.metrics.map(() => 0);
    return m;
}

export type RingsMachine = ReturnType<typeof ringsMachine>;
