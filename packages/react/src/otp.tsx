import {
    Children,
    Fragment,
    createContext,
    isValidElement,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ClipboardEvent,
    type HTMLAttributes,
    type InputHTMLAttributes,
    type KeyboardEvent,
    type ReactElement,
    type ReactNode,
} from 'react';
import { useNeuraKit } from './provider';
import { Separator, type SeparatorProps } from './layout';
import { OTP_ERROR_CLASS, OTP_GROUP_CLASS, OTP_ROOT_CLASS, OTP_SEPARATOR_CLASS, otpBoxLabel, otpChars, otpCode, otpGo, otpInputClass, otpOpenBoxes, otpPattern, otpRowClass, otpSelect, otpStep } from '../../shared/src/otp';
import { phpTruthy } from '../../shared/src/utils';
import { cx, filled } from './utils';

/**
 * <neura::otp> in React: a one-time code, a box per character. Same markup and classes as
 * packages/laravel/resources/views/neura/otp; a typed character moves on to the next box, Backspace goes
 * back, a paste fills the boxes from the one pasted in, the arrows move between the boxes
 * open to the focus, as the Alpine one does. A box opens once the code reaches it.
 *
 * `onChange` gets the code; pass `value` to control it, or `defaultValue`. With `name`, a
 * hidden input holds the whole code for a form (the view names every box, which sends one
 * character). Give your own boxes and separators as children: <OtpInput /> and <OtpSeparator />.
 */
export interface OtpProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'> {
    name?: string;
    /** The number of boxes, without children (4). */
    length?: number;
    /** The boxes' type: text, password, number. */
    type?: string;
    /** A character a box takes, as a regular expression (`[0-9]`). */
    allowedPattern?: string;
    autoFocus?: boolean;
    invalid?: boolean;
    /** A message under the boxes. */
    error?: ReactNode;
    value?: string | null;
    defaultValue?: string | null;
    onChange?: (code: string) => void;
    children?: ReactNode;
}

interface OtpBox {
    value: string;
    open: boolean;
    label: string;
    type: string;
    invalid: boolean;
    ref: (el: HTMLInputElement | null) => void;
    onInput: (text: string) => void;
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
    onPaste: (event: ClipboardEvent<HTMLInputElement>) => void;
    onFocus: (el: HTMLInputElement) => void;
}

const OtpContext = createContext<((index: number) => OtpBox) | null>(null);
const OtpIndex = createContext(-1);

/** Children as a flat list: the boxes are the row's own children, fragments opened. */
function flat(children: ReactNode): ReactNode[] {
    const out: ReactNode[] = [];
    Children.forEach(children, (child) => {
        if (isValidElement(child) && child.type === Fragment) out.push(...flat((child.props as { children?: ReactNode }).children));
        else out.push(child);
    });
    return out;
}

export function Otp({
    name,
    length = 4,
    type = 'text',
    allowedPattern = '[0-9]',
    autoFocus = false,
    invalid = false,
    error,
    value,
    defaultValue = null,
    onChange,
    children,
    className,
    ...rest
}: OtpProps) {
    const { config, t } = useNeuraKit();
    const items = flat(children);
    const given = items.some((child) => child !== null && child !== undefined && child !== false && child !== '');
    const count = given ? items.filter((child) => isValidElement(child) && child.type === OtpInput).length : Math.max(0, Math.trunc(Number(length)) || 0);
    const pattern = useMemo(() => otpPattern(allowedPattern), [allowedPattern]);

    // What the Alpine one keeps: each box's character, and the boxes open to the focus.
    const controlled = value !== undefined && value !== null;
    const [values, setValues] = useState(() => {
        const chars = otpChars(controlled ? value : defaultValue, count);
        return Array.from({ length: count }, (_, index) => chars[index] ?? '');
    });
    const [open, setOpen] = useState(() => otpOpenBoxes(otpChars(controlled ? value : defaultValue, count), count));
    const latest = useRef({ values, open });
    latest.current = { values, open };
    const boxes = useRef<Array<HTMLInputElement | null>>([]);
    const handler = useRef(onChange);
    handler.current = onChange;
    const code = useRef(otpCode(values));

    // A new length, or a code given from outside, fills the boxes again.
    const outside = controlled ? String(value) : null;
    useEffect(() => {
        const current = latest.current;
        if (current.values.length === count && (outside === null || outside === otpCode(current.values))) return;
        const chars = outside === null ? current.values.slice(0, count) : otpChars(outside, count);
        const next = Array.from({ length: count }, (_, index) => chars[index] ?? '');
        code.current = otpCode(next);
        setValues(next);
        // As when first drawn: the boxes filled, and the one after them.
        setOpen(otpOpenBoxes(chars.filter(Boolean), count));
    }, [count, outside]);

    const write = (nextValues: string[], nextOpen: boolean[]) => {
        latest.current = { values: nextValues, open: nextOpen };
        setValues(nextValues);
        setOpen(nextOpen);
        const joined = otpCode(nextValues);
        if (joined === code.current) return;
        code.current = joined;
        handler.current?.(joined);
    };
    // Characters put in the boxes from `index` on, then the focus in the one after them.
    const spread = (index: number, chars: string[], nextValues = [...latest.current.values]) => {
        const nextOpen = [...latest.current.open];
        const after = index + chars.length;
        chars.slice(0, count - index).forEach((char, offset) => {
            nextOpen[index + offset] = true;
            nextValues[index + offset] = char;
        });
        if (after < count) nextOpen[after] = true;
        write(nextValues, nextOpen);
        if (after < count) otpGo(boxes.current[after]);
    };

    const typed = (index: number, text: string) => {
        const nextValues = [...latest.current.values];
        nextValues[index] = '';
        // The whole code in one box: maxLength does not hold a script, such as a password manager's.
        if (text.length > 1) spread(index, pattern.pasted(text), nextValues);
        else if (pattern.typed(text)) spread(index, [text], nextValues);
        else write(nextValues, [...latest.current.open]);
    };

    const box = (index: number): OtpBox => ({
        value: values[index] ?? '',
        open: !!open[index],
        label: otpBoxLabel(t, index, count),
        type,
        invalid,
        ref: (el) => {
            boxes.current[index] = el;
        },
        onInput: (text) => typed(index, text),
        onKeyDown(event) {
            const key = event.key;
            if (key === 'Enter') {
                typed(index, event.currentTarget.value);
            } else if (key === 'Backspace') {
                event.preventDefault();
                const nextValues = [...latest.current.values];
                const nextOpen = [...latest.current.open];
                nextValues[index] = '';
                // The first box stays open; the one before may be shut, when it was erased first.
                if (index !== 0) {
                    nextOpen[index] = false;
                    nextOpen[index - 1] = true;
                }
                write(nextValues, nextOpen);
                if (index > 0) otpGo(boxes.current[index - 1]);
            } else if (key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowLeft' || key === 'ArrowDown') {
                const to = otpStep(latest.current.open, index, key === 'ArrowRight' || key === 'ArrowUp' ? 1 : -1);
                if (to !== null) setTimeout(() => boxes.current[to]?.focus());
            }
        },
        onPaste(event) {
            event.preventDefault();
            spread(index, pattern.pasted(event.clipboardData.getData('text')));
        },
        onFocus(el) {
            otpSelect(el);
        },
    });

    // `autoFocus`: the box after the code, once drawn.
    useEffect(() => {
        if (!autoFocus) return;
        boxes.current[otpCode(latest.current.values).length]?.focus();
    }, []);

    let at = 0;
    const row = given
        ? items.map((child, key) => (isValidElement(child) && child.type === OtpInput ? <OtpIndex.Provider key={(child as ReactElement).key ?? key} value={at++}>{child}</OtpIndex.Provider> : child))
        : Array.from({ length: count }, (_, index) => <OtpIndex.Provider key={index} value={index}><OtpInput /></OtpIndex.Provider>);

    return (
        <div className={OTP_ROOT_CLASS}>
            <div {...rest} role="group" aria-label={t('oneTimePasswordInput')} className={cx(OTP_GROUP_CLASS, className)}>
                <OtpContext.Provider value={box}>
                    <div className={otpRowClass(config)}>{row}</div>
                </OtpContext.Provider>
                {(typeof error === 'string' ? phpTruthy(error) : filled(error)) && <p className={OTP_ERROR_CLASS}>{error}</p>}
                {name && <input type="hidden" name={name} value={otpCode(values)} />}
            </div>
        </div>
    );
}

export interface OtpInputProps extends InputHTMLAttributes<HTMLInputElement> {}

/** <neura::otp.input>: one box of an <Otp>, its character and its place set by the row. */
export function OtpInput({ className, ...rest }: OtpInputProps) {
    const { config } = useNeuraKit();
    const boxOf = useContext(OtpContext);
    const index = useContext(OtpIndex);
    const box = boxOf && index >= 0 ? boxOf(index) : null;
    const shared = { maxLength: 1, required: true, 'data-slot': 'otp-input', autoComplete: 'one-time-code' };

    if (!box) return <input type="text" {...shared} {...rest} className={cx(otpInputClass(false, config), className)} />;

    return (
        <input
            ref={box.ref}
            type={box.type}
            {...shared}
            {...rest}
            data-order={index}
            aria-label={box.label}
            disabled={!box.open}
            value={box.value}
            // Not onChange, which React keeps to itself when the digit typed is the one already there.
            onInput={(event) => {
                rest.onInput?.(event);
                box.onInput(event.currentTarget.value);
            }}
            onKeyDown={box.onKeyDown}
            onPaste={box.onPaste}
            onFocus={(event) => box.onFocus(event.currentTarget)}
            // A click on the box that has the focus already: its digit is there to be replaced.
            onClick={(event) => {
                rest.onClick?.(event);
                box.onFocus(event.currentTarget);
            }}
            className={cx(otpInputClass(box.invalid, config), className)}
        />
    );
}

/** <neura::otp.separator>: a short line between two groups of boxes. */
export function OtpSeparator({ className, ...rest }: SeparatorProps) {
    return <Separator {...rest} className={cx(OTP_SEPARATOR_CLASS, className)} />;
}
