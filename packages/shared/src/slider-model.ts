import { slider as core } from '@neura-kit/core';
import { componentDefault, cssColor, radiusValue, roundedClass, sliderSize, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { trimChars } from './utils';

/**
 * What packages/laravel/resources/views/neura/slider/index.blade.php works out in PHP before Alpine starts,
 * for the component packages: the scale, the marks, the histogram, the look and the labels.
 * The behaviour is the core's slider controller (core.createSlider), fed `options`.
 */

export interface SliderScaleInput {
    min?: number;
    max?: number;
    step?: number;
    steps?: number[] | null;
    range?: boolean;
    minGap?: number;
    marks?: boolean | number[] | Record<string, string> | null;
    input?: boolean;
    prefix?: string;
    suffix?: string;
    decimals?: number | null;
    histogram?: number[] | null;
    live?: boolean;
    disabled?: boolean;
    locale: string;
}

export interface SliderMark {
    value: number;
    label: string | null;
    /** Where it sits on the track, 0 to 1. */
    at: number;
}

/** PHP's precision of a number: the decimals sprintf('%.10F') leaves. */
const decimalsOf = (value: number) => (value.toFixed(10).replace(/0+$/, '').split('.')[1] ?? '').length;
const round = (value: number, digits: number) => Math.round(value * 10 ** digits) / 10 ** digits;

export function sliderScale(input: SliderScaleInput) {
    const prefix = input.prefix ?? '';
    const suffix = input.suffix ?? '';
    const range = !!input.range;
    const steps = Array.isArray(input.steps) && input.steps.length ? input.steps.map(Number).sort((a, b) => a - b) : null;
    const min = steps ? steps[0] : Number(input.min ?? 0);
    const max = steps ? steps[steps.length - 1] : Math.max(Number(input.max ?? 100), min);
    const step = Number(input.step ?? 1) > 0 ? Number(input.step ?? 1) : 1;
    const withFields = !!input.input && !steps;
    const precision = input.decimals !== null && input.decimals !== undefined
        ? Math.max(0, Math.trunc(Number(input.decimals)))
        : Math.max(...(steps ?? [min, step]).map(decimalsOf));
    const format = (v: number) => core.format(v, { locale: input.locale, decimals: precision, prefix, suffix });

    const options = {
        min,
        max,
        step,
        steps,
        range,
        minGap: Number(input.minGap ?? 0),
        live: !!input.live,
        disabled: !!input.disabled,
        locale: input.locale,
        decimals: precision,
        prefix,
        suffix,
    };

    const positionOf = (v: number) => {
        if (steps) {
            let best = steps[0];
            for (const s of steps) {
                const d = Math.abs(s - v);
                const bd = Math.abs(best - v);
                if (d < bd || (d === bd && s < best)) best = s;
            }
            return steps.length < 2 ? 0 : steps.indexOf(best) / (steps.length - 1);
        }
        return max === min ? 0 : (Math.min(Math.max(v, min), max) - min) / (max - min);
    };

    const marks: SliderMark[] = [];
    const given = input.marks;
    if (given === true) {
        const values = steps ?? ((max - min) / step <= 40
            ? Array.from({ length: Math.floor((max - min) / step + 1e-9) + 1 }, (_, i) => min + i * step)
            : []);
        for (const v of values) marks.push({ value: v, label: values.length <= 12 ? format(v) : null, at: 0 });
    } else if (Array.isArray(given)) {
        for (const mark of given) marks.push({ value: Number(mark), label: format(Number(mark)), at: 0 });
    } else if (given && typeof given === 'object') {
        for (const [at, text] of Object.entries(given)) marks.push({ value: Number(at), label: String(text), at: 0 });
    }
    for (const mark of marks) mark.at = round(positionOf(mark.value), 6);

    const bars: Array<{ height: number; at: number }> = [];
    const histogram = input.histogram;
    if (Array.isArray(histogram) && histogram.length) {
        const tallest = Math.max(...histogram.map(Number)) || 1;
        histogram.forEach((bar, i) => {
            bars.push({ height: round((Math.max(0, Number(bar)) / tallest) * 100, 2), at: round((i + 0.5) / histogram.length, 6) });
        });
    }

    return {
        steps,
        min,
        max,
        step,
        range,
        /** Number fields beside the label: asked for, and not with `steps`. */
        input: withFields,
        precision,
        format,
        options,
        /** Changes when the controller must be made again. */
        key: JSON.stringify(options),
        positionOf,
        marks,
        labelled: marks.filter((mark) => mark.label !== null),
        bars,
        thumbs: range ? [0, 1] : [0],
        /** The range inputs hold indexes when `steps` is given. */
        slotMin: steps ? 0 : min,
        slotMax: steps ? steps.length - 1 : max,
        slotStep: steps ? 1 : step,
    };
}

export type SliderScale = ReturnType<typeof sliderScale>;

/** The size, corners and colour, from the props or the config, as the Blade view resolves them. */
export function sliderLook(props: { size?: string; rounded?: string; color?: string }, config: NeuraKitStyleConfig) {
    const sizes = sliderSize(props.size ?? componentDefault('slider', 'size', config), config);

    return {
        text: sizes.text,
        field: sizes.field,
        fieldRounded: roundedClass(componentDefault('input', 'rounded', config), config),
        vars: {
            '--nk-slider-track': sizes.track,
            '--nk-slider-thumb': sizes.thumb,
            '--nk-slider-radius': radiusValue(props.rounded ?? componentDefault('slider', 'rounded', config), config),
            '--nk-slider-tone': cssColor(String(props.color ?? componentDefault('slider', 'color', config) ?? '') || 'primary'),
        } as Record<string, string>,
    };
}

type Translate = (key: string, replace?: Record<string, string | number>, fallback?: string) => string;

/** The accessible names: each thumb's (undefined where the label names it) and each number field's. */
export function sliderLabels(range: boolean, label: string | undefined, t: Translate) {
    const ends: Array<string | null> = range ? [t('sliderMinimum', {}, 'Minimum'), t('sliderMaximum', {}, 'Maximum')] : [null];

    return {
        thumb: (index: number): string | undefined => {
            const end = ends[index];
            if (end !== null && end !== undefined) return trimChars(`${label ?? ''} – ${end}`, ' –');
            return label ? undefined : t('sliderValue', {}, 'Value');
        },
        field: (index: number): string => `${label ?? ''} ${ends[index] ?? ''}`.trim() || t('sliderValue', {}, 'Value'),
    };
}
