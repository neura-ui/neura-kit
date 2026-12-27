import { useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { useNeuraKit } from './provider';
import { ratingCount, ratingLabels, ratingLook, ratingMax, ratingNumbers, ratingOutOf, ratingRules, serverFill, serverNote } from '../../shared/src/rating';
import { phpOn } from '../../shared/src/utils';
import { cx } from './utils';

/**
 * <neura::rating> in React: a note out of `max` (5), 3 or 3.5 with `half`, 0 for none. Same
 * markup and classes as packages/laravel/resources/views/neura/rating/index.blade.php; the pointer previews,
 * a click sets the note (the same note again clears it, unless `clearable` is false), the
 * arrows, Home, End and the digits move it, as the Alpine rating does.
 *
 * `onChange` gets the new note. Pass `value` to control it, or `defaultValue`. `readOnly`
 * draws any note, 4.3 included, with nothing to press.
 */
export interface RatingProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'> {
    /** A form field name: a hidden input holds the note. */
    name?: string;
    value?: number | null;
    defaultValue?: number | null;
    onChange?: (value: number) => void;
    /** 1 to 10. */
    max?: number;
    readOnly?: boolean;
    half?: boolean;
    clearable?: boolean;
    /** true: Terrible to Excellent; a list: a word per note. */
    labels?: boolean | string[];
    showValue?: boolean;
    /** A count of reviews, written after the stars. */
    count?: number | string | null;
    /** The stars' accessible name (Rating). */
    label?: string;
    /** star, heart or circle. */
    icon?: string;
    disabled?: boolean;
    /** Shows the rating as invalid, as a validation error does in Blade. */
    invalid?: boolean;
    /** The provider's locale by default. */
    locale?: string;
    /** sm, md or lg. */
    size?: string;
    /** A design-system colour (amber), a palette shade or any CSS colour. */
    color?: string;
}

/** Each star: a muted base, and the coloured one cut to the part filled. */
function Star({ path, ...rest }: HTMLAttributes<HTMLSpanElement> & { path: string }) {
    return (
        <span className="nk-rating-star" aria-hidden="true" {...rest}>
            <svg className="nk-rating-base" viewBox="0 0 24 24" fill="currentColor"><path d={path} /></svg>
            <span className="nk-rating-fill"><svg viewBox="0 0 24 24" fill="currentColor"><path d={path} /></svg></span>
        </span>
    );
}

const fillStyle = (fill: string) => ({ '--nk-rating-fill': fill }) as CSSProperties;

export function Rating({
    name,
    value,
    defaultValue = null,
    onChange,
    max: maxProp = 5,
    readOnly = false,
    half: halfProp = false,
    clearable: clearableProp = true,
    labels = undefined,
    showValue: showValueProp = false,
    count = null,
    label,
    icon,
    disabled: disabledProp = false,
    invalid = false,
    locale: localeProp,
    size,
    color,
    className,
    style,
    ...rest
}: RatingProps) {
    const { config, locale: contextLocale, t } = useNeuraKit();
    const locale = localeProp || contextLocale;
    const max = ratingMax(maxProp);
    const half = phpOn(halfProp);
    const showValue = phpOn(showValueProp);
    const disabled = phpOn(disabledProp);
    const look = ratingLook({ size, color, icon }, config);
    const labelList = ratingLabels(labels, t);
    const countText = ratingCount(count, locale, t);
    const rootStyle = { ...cssVariables(look.style), ...style } as CSSProperties;
    const rules = ratingRules({ max, half, clearable: phpOn(clearableProp), disabled, labels: labelList, showValue, locale, outOf: t('ratingOutOf') });

    const controlled = value !== undefined && value !== null;
    const [own, setOwn] = useState(() => rules.clean(defaultValue ?? 0));
    const [hover, setHover] = useState<number | null>(null);
    const note = controlled ? rules.clean(value) : own;
    const latest = useRef(note);
    latest.current = note;

    if (phpOn(readOnly)) {
        const number = serverNote(controlled ? value : defaultValue, max);
        return (
            <div {...rest} className={cx('nk-rating', look.sizes.text, className)} style={rootStyle} data-slot="rating" data-readonly="">
                <span className={cx('nk-rating-stars', look.sizes.gap)} role="img" aria-label={ratingOutOf(number, max, locale, t)}>
                    {Array.from({ length: max }, (_, index) => <Star key={index} path={look.path} style={fillStyle(serverFill(index + 1, number))} />)}
                </span>
                {showValue && <span className="nk-rating-value">{ratingNumbers(locale).show(number)}</span>}
                {countText !== null && <span className="nk-rating-caption">{countText}</span>}
            </div>
        );
    }

    const set = (next: number) => {
        const cleaned = rules.clean(next);
        if (cleaned === rules.clean(latest.current)) return;
        latest.current = cleaned;
        if (!controlled) setOwn(cleaned);
        onChange?.(cleaned);
    };
    const shown = rules.shown(note, hover);
    const caption = rules.caption(shown);

    const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        const next = rules.key(event.key, latest.current);
        if (next === undefined) return;
        event.preventDefault();
        setHover(null);
        set(next);
    };
    const preview = (index: number) => (event: PointerEvent<HTMLSpanElement>) => {
        if (disabled || event.pointerType === 'touch') return;
        setHover(rules.at(index, event.currentTarget, event.clientX));
    };
    const pick = (index: number) => (event: MouseEvent<HTMLSpanElement>) => {
        if (disabled) return;
        set(rules.picked(rules.at(index, event.currentTarget, event.clientX), latest.current));
        setHover(null);
    };

    return (
        <div {...rest} className={cx('nk-rating', look.sizes.text, className)} style={rootStyle} data-slot="rating" data-disabled={disabled ? '' : undefined} data-invalid={invalid ? '' : undefined}>
            <div className="nk-rating-body">
                <div
                    className={cx('nk-rating-stars', look.sizes.gap)}
                    role="slider"
                    tabIndex={disabled ? -1 : 0}
                    aria-label={label || t('ratingTitle')}
                    aria-valuemin={0}
                    aria-valuemax={max}
                    aria-valuenow={note || 0}
                    aria-valuetext={rules.valueText(note)}
                    aria-disabled={disabled ? 'true' : undefined}
                    onKeyDown={onKeyDown}
                    onPointerLeave={() => setHover(null)}
                >
                    {Array.from({ length: max }, (_, index) => (
                        <Star key={index} path={look.path} style={fillStyle(rules.fill(index + 1, shown))} onPointerMove={preview(index + 1)} onClick={pick(index + 1)} />
                    ))}
                </div>
                {(labelList.length > 0 || showValue) && <span className="nk-rating-caption" aria-hidden="true">{caption}</span>}
                {countText !== null && <span className="nk-rating-caption">{countText}</span>}
                {name && <input type="hidden" name={name} value={note || 0} />}
            </div>
        </div>
    );
}

/** The view's custom properties ("--a: 1; --b: 2;") as a style object. */
function cssVariables(text: string): Record<string, string> {
    const out: Record<string, string> = {};
    for (const part of text.split(';')) {
        const at = part.indexOf(':');
        if (at > 0) out[part.slice(0, at).trim()] = part.slice(at + 1).trim();
    }
    return out;
}

