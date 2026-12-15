import {
    Fragment,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
    type CSSProperties,
    type HTMLAttributes,
    type PointerEvent as ReactPointerEvent,
    type ReactNode,
} from 'react';
import { slider as core } from '@neura-kit/core';
import { componentDefault, cssColor, radiusValue, roundedClass, sliderSize } from '@neura-kit/tokens';
import { useNeuraKit } from './provider';
import { cx, trimChars } from './utils';

/**
 * <neura::slider> in React: a value, or a range, on a linear scale or a list of `steps`.
 * Same markup and classes as resources/views/neura/slider/index.blade.php; the behaviour
 * is the core's slider controller, the one the Alpine slider runs on.
 *
 * `onChange` gets the value when a thumb is released or stepped with the keyboard, or on
 * every move with `live`: a number, or [low, high] with `range`. Pass `value` to control
 * it, or `defaultValue`.
 */

export type SliderValue = number | number[];

export interface SliderProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'> {
    /** A form field name: one hidden input, or name[0] and name[1] for a range. */
    name?: string;
    value?: SliderValue | null;
    defaultValue?: SliderValue | null;
    onChange?: (value: SliderValue) => void;
    min?: number;
    max?: number;
    step?: number;
    /** Allowed values, spaced evenly (0.1, 0.25, 0.5, 1, 2, 5); wins over min, max and step. */
    steps?: number[] | null;
    range?: boolean;
    minGap?: number;
    /** true: a mark on every step; a list: labelled marks; { value: label }: own labels. */
    marks?: boolean | number[] | Record<string, string> | null;
    bubble?: 'always' | 'active' | 'none';
    /** Number fields beside the label (not with `steps`). */
    input?: boolean;
    prefix?: string;
    suffix?: string;
    decimals?: number | null;
    /** Bars behind the track: an audience, a price distribution. */
    histogram?: number[] | null;
    label?: string;
    description?: ReactNode;
    showValue?: boolean;
    live?: boolean;
    disabled?: boolean;
    /** Shows the slider as invalid, as a validation error does in Blade. */
    invalid?: boolean;
    /** The provider's locale by default. */
    locale?: string;
    size?: string;
    rounded?: string;
    color?: string;
}

/** PHP's precision of a number: the decimals sprintf('%.10F') leaves. */
const decimalsOf = (value: number) => (value.toFixed(10).replace(/0+$/, '').split('.')[1] ?? '').length;
const round = (value: number, digits: number) => Math.round(value * 10 ** digits) / 10 ** digits;

export function Slider({
    name,
    value,
    defaultValue = null,
    onChange,
    min: minProp = 0,
    max: maxProp = 100,
    step: stepProp = 1,
    steps: stepsProp = null,
    range = false,
    minGap = 0,
    marks = null,
    bubble: bubbleProp = 'active',
    input: inputProp = false,
    prefix = '',
    suffix = '',
    decimals = null,
    histogram = null,
    label,
    description,
    showValue = true,
    live = false,
    disabled = false,
    invalid = false,
    locale: localeProp,
    size,
    rounded,
    color,
    className,
    style,
    ...rest
}: SliderProps) {
    const { config, locale: contextLocale, t } = useNeuraKit();
    const locale = localeProp || contextLocale;
    const bubble = bubbleProp === 'always' || bubbleProp === 'none' ? bubbleProp : 'active';

    // What the Blade view works out in PHP before Alpine starts.
    const steps = Array.isArray(stepsProp) && stepsProp.length ? stepsProp.map(Number).sort((a, b) => a - b) : null;
    const min = steps ? steps[0] : Number(minProp);
    const max = steps ? steps[steps.length - 1] : Math.max(Number(maxProp), min);
    const step = Number(stepProp) > 0 ? Number(stepProp) : 1;
    const input = !!inputProp && !steps;
    const precision = decimals !== null && decimals !== undefined
        ? Math.max(0, Math.trunc(Number(decimals)))
        : Math.max(...(steps ?? [min, step]).map(decimalsOf));
    const format = (v: number) => core.format(v, { locale, decimals: precision, prefix, suffix });

    const options = { min, max, step, steps, range, minGap: Number(minGap), live, disabled, locale, decimals: precision, prefix, suffix };
    const key = JSON.stringify(options);
    const slider = useMemo(() => core.createSlider(options), [key]);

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

    const markList: Array<{ value: number; label: string | null; at: number }> = [];
    if (marks === true) {
        const values = steps ?? ((max - min) / step <= 40
            ? Array.from({ length: Math.floor((max - min) / step + 1e-9) + 1 }, (_, i) => min + i * step)
            : []);
        for (const v of values) markList.push({ value: v, label: values.length <= 12 ? format(v) : null, at: 0 });
    } else if (Array.isArray(marks)) {
        for (const mark of marks) markList.push({ value: Number(mark), label: format(Number(mark)), at: 0 });
    } else if (marks && typeof marks === 'object') {
        for (const [at, text] of Object.entries(marks)) markList.push({ value: Number(at), label: String(text), at: 0 });
    }
    for (const mark of markList) mark.at = round(positionOf(mark.value), 6);
    const labelled = markList.filter((mark) => mark.label !== null);

    const bars: Array<{ height: number; at: number }> = [];
    if (Array.isArray(histogram) && histogram.length) {
        const tallest = Math.max(...histogram.map(Number)) || 1;
        histogram.forEach((bar, i) => {
            bars.push({ height: round((Math.max(0, Number(bar)) / tallest) * 100, 2), at: round((i + 0.5) / histogram.length, 6) });
        });
    }

    const thumbs = range ? [0, 1] : [0];
    const thumbLabels: Array<string | null> = range ? [t('sliderMinimum', {}, 'Minimum'), t('sliderMaximum', {}, 'Maximum')] : [null];
    const sizes = sliderSize(size ?? componentDefault('slider', 'size', config), config);
    const radius = radiusValue(rounded ?? componentDefault('slider', 'rounded', config), config);
    const fieldRounded = roundedClass(componentDefault('input', 'rounded', config), config);
    const tone = cssColor(String(color ?? componentDefault('slider', 'color', config) ?? '') || 'primary');
    const slotMin = steps ? 0 : min;
    const slotMax = steps ? steps.length - 1 : max;
    const slotStep = steps ? 1 : step;

    // The state the Alpine slider keeps: the thumbs' values, the one on top, the one held.
    const controlled = value !== undefined;
    const [ends, setEnds] = useState(() => slider.read(controlled ? value : defaultValue));
    const [last, setLast] = useState(1);
    const [active, setActive] = useState(-1);
    const latest = useRef(ends);
    latest.current = ends;
    const writer = useMemo(() => {
        const w = core.createWriter();
        w.seen(controlled ? value : defaultValue);
        return w;
    }, []);
    const handler = useRef(onChange);
    handler.current = onChange;

    // A new scale reads the thumbs again; a new bound value moves them.
    const first = useRef(true);
    useEffect(() => {
        if (first.current) {
            first.current = false;
            return;
        }
        setEnds(slider.read(slider.output(latest.current)));
    }, [slider]);
    const valueKey = JSON.stringify(value);
    useEffect(() => {
        if (!controlled || !writer.take(value)) return;
        setEnds(slider.read(value));
    }, [valueKey]);

    const show = (next: number[]) => {
        latest.current = next;
        setEnds(next);
    };
    const set = (index: number, v: number) => {
        const next = slider.move(latest.current, index, v);
        show(next);
        setLast(index);
        return next;
    };
    const commit = (next = latest.current) => {
        const out = slider.output(next);
        if (!writer.take(out)) return;
        handler.current?.(out);
    };

    const body = useRef<HTMLDivElement>(null);
    const drag = useRef<{ pointer: number; thumb: number } | null>(null);
    const valueAt = (track: HTMLElement, clientX: number) => {
        const rect = track.getBoundingClientRect();
        return slider.valueAt(clientX, rect.left, rect.width, track.clientHeight);
    };

    // The native `change` events: a thumb let go, a number typed. React's onChange is `input`.
    const commitRef = useRef(commit);
    commitRef.current = commit;
    const fieldRef = useRef<(index: number, el: HTMLInputElement) => void>(() => {});
    fieldRef.current = (index, el) => {
        const typed = slider.typed(el.value);
        if (typed !== null) commit(set(index, typed));
        el.value = String(latest.current[index]);
    };
    useEffect(() => {
        const root = body.current;
        if (!root) return;
        const onChangeEvent = (event: Event) => {
            const target = event.target as HTMLInputElement;
            if (target.type === 'range') commitRef.current();
            else if (fields.current.includes(target)) fieldRef.current(fields.current.indexOf(target), target);
        };
        root.addEventListener('change', onChangeEvent);

        return () => root.removeEventListener('change', onChangeEvent);
    }, []);

    // The number fields show the thumbs' values, as x-bind:value does.
    const fields = useRef<Array<HTMLInputElement | null>>([]);
    useEffect(() => {
        fields.current.forEach((field, index) => {
            if (field) field.value = String(ends[index]);
        });
    }, [ends]);

    const id = useId();
    const thumbId = (index: number) => `${id}-${index}`;
    const describedBy = description ? `${id}-description` : undefined;

    const onTrackDown = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (slider.disabled || event.button !== 0) return;
        if ((event.target as HTMLElement).closest('input')) return;
        const track = event.currentTarget;
        const at = valueAt(track, event.clientX);
        const thumb = slider.thumbFor(latest.current, at);
        event.preventDefault();
        drag.current = { pointer: event.pointerId, thumb };
        track.setPointerCapture?.(event.pointerId);
        setActive(thumb);
        const next = set(thumb, at);
        track.querySelectorAll<HTMLInputElement>('input[type="range"]')[thumb]?.focus({ preventScroll: true });
        if (slider.live) commit(next);
    };
    const onTrackMove = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (!drag.current || event.pointerId !== drag.current.pointer) return;
        const next = set(drag.current.thumb, valueAt(event.currentTarget, event.clientX));
        if (slider.live) commit(next);
    };
    const onTrackUp = (event: ReactPointerEvent<HTMLDivElement>) => {
        if (!drag.current || event.pointerId !== drag.current.pointer) return;
        drag.current = null;
        commit();
    };

    const rootStyle = {
        '--nk-slider-track': sizes.track,
        '--nk-slider-thumb': sizes.thumb,
        '--nk-slider-radius': radius,
        '--nk-slider-tone': tone,
        ...style,
    } as CSSProperties;
    const flag = (on: boolean) => (on ? '' : undefined);

    return (
        <div
            {...rest}
            className={cx('nk-slider', sizes.text, className)}
            style={rootStyle}
            data-slot="slider"
            data-bubble={bubble}
            data-range={flag(range)}
            data-disabled={flag(disabled)}
            data-invalid={flag(invalid)}
        >
            <div ref={body} className="nk-slider-body" style={slider.vars(ends) as CSSProperties}>
                {label || input ? (
                    <div className="nk-slider-header">
                        {label ? (
                            <label className="nk-slider-label" htmlFor={thumbId(0)}>
                                {label}
                            </label>
                        ) : null}
                        {input ? (
                            <div className="nk-slider-fields">
                                {thumbs.map((thumb) => (
                                    <FieldSlot key={thumb} first={thumb === 0}>
                                        <span className={cx('nk-slider-field', sizes.field, fieldRounded)}>
                                            {prefix !== '' ? (
                                                <span className="nk-slider-affix" aria-hidden="true">
                                                    {prefix.trim()}
                                                </span>
                                            ) : null}
                                            <input
                                                ref={(el) => {
                                                    fields.current[thumb] = el;
                                                }}
                                                type="text"
                                                inputMode="decimal"
                                                autoComplete="off"
                                                className="nk-slider-number"
                                                aria-label={`${label ?? ''} ${thumbLabels[thumb] ?? ''}`.trim() || t('sliderValue', {}, 'Value')}
                                                defaultValue={String(ends[thumb])}
                                                onKeyDown={(event) => {
                                                    if (event.key !== 'Enter') return;
                                                    event.preventDefault();
                                                    fieldRef.current(thumb, event.currentTarget);
                                                }}
                                                disabled={disabled}
                                            />
                                            {suffix !== '' ? (
                                                <span className="nk-slider-affix" aria-hidden="true">
                                                    {suffix.trim()}
                                                </span>
                                            ) : null}
                                        </span>
                                    </FieldSlot>
                                ))}
                            </div>
                        ) : showValue ? (
                            <output className="nk-slider-output" htmlFor={thumbId(0)}>
                                {slider.valueText(ends)}
                            </output>
                        ) : null}
                    </div>
                ) : null}

                {bars.length ? (
                    <div className="nk-slider-histogram" aria-hidden="true">
                        {bars.map((bar, index) => (
                            <span key={index} style={{ height: `${bar.height}%` }} data-on={flag(slider.within(ends, bar.at))} />
                        ))}
                    </div>
                ) : null}

                <div
                    className="nk-slider-track"
                    onPointerDown={onTrackDown}
                    onPointerMove={onTrackMove}
                    onPointerUp={onTrackUp}
                    onPointerCancel={onTrackUp}
                    onLostPointerCapture={onTrackUp}
                >
                    <span className="nk-slider-rail" aria-hidden="true" />
                    <span className="nk-slider-fill" aria-hidden="true" />

                    {markList.map((mark, index) => (
                        <span
                            key={`tick-${index}`}
                            className="nk-slider-tick"
                            aria-hidden="true"
                            style={{ '--nk-slider-at': String(mark.at) } as CSSProperties}
                            data-on={flag(slider.within(ends, mark.at))}
                        />
                    ))}

                    {thumbs.map((thumb) => (
                        <Fragment key={thumb}>
                            {bubble !== 'none' ? (
                                <span
                                    className="nk-slider-bubble"
                                    aria-hidden="true"
                                    style={slider.at(ends, thumb) as CSSProperties}
                                    data-active={flag(active === thumb)}
                                >
                                    {slider.text(ends, thumb)}
                                </span>
                            ) : null}
                            <input
                                type="range"
                                className="nk-slider-input"
                                id={thumbId(thumb)}
                                min={slotMin}
                                max={slotMax}
                                step={slotStep}
                                value={slider.slot(ends, thumb)}
                                aria-valuetext={slider.text(ends, thumb)}
                                data-top={flag(slider.top(ends, last, thumb))}
                                aria-label={
                                    thumbLabels[thumb] !== null
                                        ? trimChars(`${label ?? ''} – ${thumbLabels[thumb]}`, ' –')
                                        : !label
                                          ? t('sliderValue', {}, 'Value')
                                          : undefined
                                }
                                aria-describedby={describedBy}
                                onChange={(event) => {
                                    const next = set(thumb, slider.fromSlot(Number(event.currentTarget.value)));
                                    if (slider.live) commit(next);
                                }}
                                onFocus={() => setActive(thumb)}
                                onBlur={() => setActive(-1)}
                                disabled={disabled}
                            />
                        </Fragment>
                    ))}
                </div>

                {labelled.length ? (
                    <div className="nk-slider-marks" aria-hidden="true">
                        {labelled.map((mark, index) => (
                            <span
                                key={index}
                                style={{ '--nk-slider-at': String(mark.at) } as CSSProperties}
                                data-edge={mark.at <= 0 ? 'start' : mark.at >= 1 ? 'end' : undefined}
                                data-on={flag(slider.within(ends, mark.at))}
                            >
                                {mark.label}
                            </span>
                        ))}
                    </div>
                ) : null}

                {description ? (
                    <p className="nk-slider-description" id={`${id}-description`}>
                        {description}
                    </p>
                ) : null}

                {name
                    ? thumbs.map((thumb) => (
                          <input key={`field-${thumb}`} type="hidden" name={range ? `${name}[${thumb}]` : name} value={ends[thumb]} />
                      ))
                    : null}
            </div>
        </div>
    );
}

/** The dash between the two number fields, before the second one. */
function FieldSlot({ first, children }: { first: boolean; children: ReactNode }) {
    return (
        <>
            {first ? null : (
                <span className="nk-slider-dash" aria-hidden="true">
                    –
                </span>
            )}
            {children}
        </>
    );
}
