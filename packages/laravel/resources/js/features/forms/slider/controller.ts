import { constrain, format, fromPosition, fromSlot, normalize, snap, toPosition, toSlot } from './model';
import type { Scale } from './model';

/**
 * Slider behaviour without a page: every step the Alpine slider takes, as pure functions
 * of the thumbs' values (`ends`). The Alpine adapter (./index.ts) keeps `ends`, `last` and
 * the bound value as its own reactive state and hands them in; a React or Vue adapter keeps
 * them in its own state the same way. Nothing here touches the DOM, Alpine or Livewire.
 *
 * Re-exported by @neura-kit/core as `slider`.
 */

export interface SliderOptions {
    value?: unknown;
    min?: number;
    max?: number;
    step?: number;
    steps?: number[] | null;
    range?: boolean;
    minGap?: number;
    /** Write the value on every move, not only on release. */
    live?: boolean;
    disabled?: boolean;
    locale?: string;
    decimals?: number | null;
    prefix?: string;
    suffix?: string;
}

export interface Slider {
    readonly scale: Scale;
    readonly range: boolean;
    readonly live: boolean;
    readonly disabled: boolean;
    /** The thumbs for a bound value: one number, or two for a range. */
    read(value: unknown): number[];
    /** The value to write: a number, or [low, high] for a range. */
    output(ends: number[]): number | number[];
    /** Move one thumb, held back by the other one and the gap. */
    move(ends: number[], index: number, value: number): number[];
    /** The value a native range input's position stands for. */
    fromSlot(slot: number): number;
    /** What the native range input holds: the value, or its index in `steps`. */
    slot(ends: number[], index: number): number;
    /** Where a thumb sits along the track, 0 to 1. */
    position(ends: number[], index: number): number;
    text(ends: number[], index: number): string;
    valueText(ends: number[]): string;
    /** Fill and thumb positions for the slider body. */
    vars(ends: number[]): Record<string, string>;
    at(ends: number[], index: number): Record<string, string>;
    /** Whether a thumb sits on top: the last moved, or the one that can still move when they meet. */
    top(ends: number[], last: number, index: number): boolean;
    /** Whether a point of the track (a tick, a bar, a mark) lies inside the selection. */
    within(ends: number[], position: number): boolean;
    /** A typed value, snapped; null when the text is empty or not a number. */
    typed(text: string): number | null;
    /**
     * The value under a pointer: `x` and the track's `left` and `width` in the same units,
     * `thumb` the thumb's size (a thumb's centre stops half a thumb from each end).
     */
    valueAt(x: number, left: number, width: number, thumb: number): number;
    /** The thumb a press on the track takes: the nearer one in a range. */
    thumbFor(ends: number[], value: number): number;
}

export function createSlider(options: SliderOptions = {}): Slider {
    const steps = Array.isArray(options.steps) && options.steps.length ? options.steps.map(Number) : null;
    const scale: Scale = {
        min: steps ? steps[0] : Number(options.min ?? 0),
        max: steps ? steps[steps.length - 1] : Number(options.max ?? 100),
        step: Number(options.step) > 0 ? Number(options.step) : 1,
        steps,
    };
    const range = !!options.range;
    const gap = Math.max(0, Number(options.minGap ?? 0));
    const formatting = {
        locale: options.locale,
        decimals: options.decimals ?? null,
        prefix: options.prefix ?? '',
        suffix: options.suffix ?? '',
    };
    const decimals = formatting.decimals ?? Math.max(
        ...(steps ?? [scale.min, scale.step]).map((v) => (String(v).split('.')[1] ?? '').length),
    );

    const position = (ends: number[], index: number) => toPosition(ends[index] ?? scale.min, scale);
    const text = (ends: number[], index: number) => format(ends[index] ?? scale.min, { ...formatting, decimals });

    return {
        scale,
        range,
        live: !!options.live,
        disabled: !!options.disabled,

        read: (value) => normalize(value, scale, range),

        output: (ends) => (range ? [ends[0], ends[1]] : ends[0]),

        move(ends, index, value) {
            const next = ends.slice();
            next[index] = value;
            return range ? constrain(next, index, gap, scale) : next;
        },

        fromSlot: (slot) => fromSlot(slot, scale),

        slot: (ends, index) => toSlot(ends[index] ?? scale.min, scale),

        position,

        text,

        valueText: (ends) => (range ? `${text(ends, 0)} – ${text(ends, 1)}` : text(ends, 0)),

        vars: (ends) => ({
            '--nk-slider-from': String(range ? position(ends, 0) : 0),
            '--nk-slider-to': String(range ? position(ends, 1) : position(ends, 0)),
        }),

        at: (ends, index) => ({ '--nk-slider-at': String(position(ends, index)) }),

        top(ends, last, index) {
            if (!range) return true;
            const [a, b] = [position(ends, 0), position(ends, 1)];
            const thumb = b - a < 0.02 ? (a > 0.5 ? 0 : 1) : last;
            return thumb === index;
        },

        within(ends, at) {
            const from = range ? position(ends, 0) : 0;
            const to = range ? position(ends, 1) : position(ends, 0);
            return at >= from - 1e-9 && at <= to + 1e-9;
        },

        typed(input) {
            if (input === '') return null;
            const value = Number(String(input).replace(',', '.').replace(/\s/g, ''));
            return Number.isFinite(value) ? snap(value, scale) : null;
        },

        valueAt(x, left, width, thumb) {
            const span = Math.max(1, width - thumb);
            return fromPosition((x - left - thumb / 2) / span, scale);
        },

        thumbFor(ends, value) {
            if (!range) return 0;
            if (value >= ends[1]) return 1;
            if (value > ends[0]) return Math.abs(value - ends[0]) <= Math.abs(ends[1] - value) ? 0 : 1;
            return 0;
        },
    };
}

/**
 * Remembers the last value written or received, so a commit with nothing new stays quiet
 * and a value coming back from the model is not read twice.
 */
export interface Writer {
    /** Note a value as already written (the bound value at start). */
    seen(value: unknown): void;
    /** True, and noted, when `value` differs from the last one. */
    take(value: unknown): boolean;
}

export function createWriter(): Writer {
    let last = '';

    return {
        seen(value) {
            last = JSON.stringify(value);
        },
        take(value) {
            const text = JSON.stringify(value);
            if (text === last) return false;
            last = text;
            return true;
        },
    };
}
