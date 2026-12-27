import { forwardRef, useId, useReducer, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent } from 'react';
import { NUMBER_FIELD_ICONS, numberFieldId, numberFieldMachine, numberFieldSettings } from '../../shared/src/number-field';
import { cx, filledValue } from '../../shared/src/utils';
import { useNeuraKit } from './provider';
import { useFormReset, useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::number-field> in React, drawn as its Blade view draws it and run as its Alpine
 * script runs it (shared/src/number-field.ts): steppers that repeat while held, the arrows,
 * Page Up and Down, Home and End, a typed number kept to its limits, rolling digits, and the
 * label to scrub sideways.
 */

export interface NumberFieldProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue' | 'prefix'> {
    label?: string;
    /** The value, as x-model gives it: the app's changes reach the field, kept to its limits. */
    value?: number | null;
    /** The value to start with, without `value`. */
    defaultValue?: number | string;
    /** The user changed the value. */
    onChange?: (value: number) => void;
    min?: number | string;
    max?: number | string | null;
    step?: number | string;
    /** Shift with an arrow, Page Up and Down: ten steps by default. */
    largeStep?: number | string | null;
    prefix?: string;
    suffix?: string;
    /** The suffix for 1 and -1, with `suffixMany` for the rest. */
    suffixOne?: string;
    suffixMany?: string;
    description?: string | null;
    /** Drag the label sideways to change the value. */
    scrub?: boolean;
    /** "Min 1", "Max 5" beside the label at a limit. */
    limitHint?: boolean | string;
    decimals?: number | string | null;
    /** The hidden input's name. */
    name?: string;
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | (string & {});
    variant?: string;
    color?: string;
    rounded?: string;
    shadow?: string;
    disabled?: boolean;
}

const ICON = { 'data-slot': 'icon', stroke: 'currentColor', xmlns: 'http://www.w3.org/2000/svg', width: '24', height: '24', viewBox: '0 0 24 24', fill: 'none' } as const;

export const NumberField = forwardRef<HTMLDivElement, NumberFieldProps>(function NumberField(
    { label = 'Amount', value, defaultValue, onChange, min = 0, max = null, step = 1, largeStep = null, prefix = '', suffix = '', suffixOne = '', suffixMany = '', description = null, scrub = false, limitHint = true, decimals = null, name, id, size, variant, color, rounded, shadow, disabled = false, className, style, ...rest },
    ref,
) {
    const { config, t } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const live = useRef(false);
    const reels = useRef<HTMLSpanElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const figure = useRef<HTMLSpanElement>(null);
    const dec = useRef<HTMLButtonElement>(null);
    const inc = useRef<HTMLButtonElement>(null);
    const handlers = useRef({ onChange });
    handlers.current = { onChange };
    const generated = numberFieldId(useId());
    const fieldId = id || generated;
    const settings = numberFieldSettings(
        { label, value: value ?? defaultValue ?? 0, min, max, step, largeStep, prefix, suffix, suffixOne, suffixMany, description, scrub, limitHint, decimals, size, variant, color, rounded, shadow, disabled },
        config,
    );
    const [machine] = useState(() =>
        numberFieldMachine(
            settings.machine,
            {
                reels: () => reels.current,
                input: () => input.current,
                figure: () => figure.current,
                button: (direction) => (direction < 0 ? dec.current : inc.current),
                changed: (next) => handlers.current.onChange?.(next),
            },
            () => live.current && redraw(),
        ),
    );
    // New limits, steps and words reach the field; its value is its own, or the app's.
    machine.configure(settings.machine);
    useIsomorphicLayoutEffect(() => {
        live.current = true;
        machine.start();
        return () => {
            live.current = false;
            machine.stop();
        };
    }, []);
    useFormReset(input, () => machine.back(value ?? defaultValue ?? 0));
    const given = useRef(value);
    useIsomorphicLayoutEffect(() => {
        if (given.current === value) return;
        given.current = value;
        machine.receive(value);
    }, [value]);

    const m = machine;
    const ready = m.ready;
    const hintId = `${fieldId}-hint`;
    const descriptionId = filledValue(description) ? `${fieldId}-desc` : null;
    const rootStyle = { ...settings.toneStyle, ...style } as CSSProperties;
    const stepKey = (direction: number) => (event: KeyboardEvent) => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        event.preventDefault();
        m.stepBy(direction, m.step);
    };
    const icon = (d: string) => (
        <svg {...ICON}>
            <path d={d} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );

    return (
        <div
            {...rest}
            ref={ref}
            className={cx('nk-num', className, ready && 'is-ready')}
            style={Object.keys(rootStyle).length ? rootStyle : undefined}
            data-size={settings.size}
            data-variant={settings.variant}
            data-color={settings.color}
            data-rounded={settings.roundedToken}
            data-editing={m.editing ? '' : undefined}
            data-invalid={m.invalid ? '' : undefined}
            data-disabled={m.disabled ? '' : undefined}
            onKeyDown={(event) => m.onKey(event)}
        >
            <div className="nk-num-label-row">
                <label className={cx('nk-num-label', m.scrub && 'nk-num-scrub')} htmlFor={fieldId} onPointerDown={(event) => m.scrubStart(event)}>
                    {settings.label}
                </label>
                <span className="nk-num-hint" id={hintId} hidden={m.hint === ''}>
                    {m.hint}
                </span>
            </div>

            <div className={cx('nk-num-shell', settings.roundedClass, settings.shadowClass)}>
                <button
                    ref={dec}
                    type="button"
                    className="nk-num-step"
                    aria-label={t('numberDecrease', { label: settings.label }, 'Decrease {label}')}
                    disabled={m.disabled}
                    aria-disabled={m.atMin() ? 'true' : 'false'}
                    onPointerDown={(event) => m.hold(event, -1)}
                    onPointerUp={() => m.release()}
                    onPointerCancel={() => m.release()}
                    onKeyDown={stepKey(-1)}
                >
                    {icon(NUMBER_FIELD_ICONS.minus)}
                </button>

                <div className="nk-num-value">
                    {settings.prefix !== '' ? <span className="nk-num-affix">{settings.prefix}</span> : null}
                    <span ref={figure} className={cx('nk-num-figure', m.warning && 'is-warning')}>
                        <span className="nk-num-sizer">{ready ? m.figureText() : settings.initialNumber}</span>
                        <span ref={reels} className="nk-num-reels" aria-hidden="true" />
                        <input
                            ref={input}
                            id={fieldId}
                            className="nk-num-input"
                            type="text"
                            inputMode="decimal"
                            autoComplete="off"
                            spellCheck="false"
                            size={1}
                            role="spinbutton"
                            defaultValue={settings.initialNumber}
                            aria-valuenow={m.value}
                            aria-valuemin={m.min}
                            aria-valuemax={m.max === null ? undefined : m.max}
                            aria-valuetext={m.valueText()}
                            aria-invalid={m.invalid ? 'true' : 'false'}
                            aria-describedby={m.describedBy(hintId, descriptionId)}
                            disabled={m.disabled}
                            onInput={(event) => m.onInput(event.currentTarget.value)}
                            onFocus={() => m.onFocus()}
                            onBlur={() => m.commitDraft()}
                        />
                    </span>
                    {settings.hasSuffix ? <span className="nk-num-affix">{ready ? m.suffixLabel() : settings.initialSuffix}</span> : null}
                </div>

                <button
                    ref={inc}
                    type="button"
                    className="nk-num-step"
                    aria-label={t('numberIncrease', { label: settings.label }, 'Increase {label}')}
                    disabled={m.disabled}
                    aria-disabled={m.atMax() ? 'true' : 'false'}
                    onPointerDown={(event) => m.hold(event, 1)}
                    onPointerUp={() => m.release()}
                    onPointerCancel={() => m.release()}
                    onKeyDown={stepKey(1)}
                >
                    {icon(NUMBER_FIELD_ICONS.plus)}
                </button>
            </div>

            {descriptionId ? (
                <p className="nk-num-description" id={descriptionId}>
                    {String(description)}
                </p>
            ) : null}

            {name ? <input type="hidden" name={name} value={ready ? String(m.value) : settings.initialNumber} /> : null}

            <span className="nk-num-live" aria-live="polite">
                {m.live}
            </span>
        </div>
    );
});
