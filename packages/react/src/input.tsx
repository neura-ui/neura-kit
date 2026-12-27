import { forwardRef, useCallback, useEffect, useRef, useState, type CSSProperties, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react';
import {
    COPIED_ICON_CLASS,
    COPY_ICON_CLASS,
    INPUT_ACTIONS_CLASS,
    INPUT_GRID_CLASS,
    INPUT_LEFT_ICON_CLASS,
    INPUT_OPTION_CLASS,
    INPUT_RIGHT_ICON_CLASS,
    REVEALED_ICON_CLASS,
    REVEAL_ICON_CLASS,
    clearField,
    copyField,
    fitTextarea,
    followTextarea,
    inputModel,
    textareaClass,
} from '../../shared/src/field';
import { withIcon } from './icon';
import { naturalIconSize } from '../../shared/src/utils';
import { OutlineIcon } from './icons';
import { useNeuraKit } from './provider';
import { cx, filled, mergeRefs, useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::input> and <neura::textarea> in React. The class goes on the wrapper, everything
 * else (value, onChange, the ref) on the native field, as the view puts its attributes on
 * the <input>: a controlled or an uncontrolled field, as with a plain <input>.
 */

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix' | 'size'> {
    /** A box before the field: text or any content. */
    prefix?: ReactNode;
    /** A box after the field. */
    suffix?: ReactNode;
    /** An icon in the box before the field, when there is no `prefix`. */
    prefixIcon?: ReactNode;
    suffixIcon?: ReactNode;
    /** An icon inside the field, on the left. */
    leftIcon?: ReactNode;
    /** An icon inside the field, on the right, after the buttons. */
    rightIcon?: ReactNode;
    /** A button that empties the field. */
    clearable?: boolean;
    /** A button that copies the value; it dispatches `clipboard:copied` or `clipboard:error`. */
    copyable?: boolean;
    /** A button that shows and hides a password. */
    revealable?: boolean;
    /** Drawn as an error (Blade reads it from the request's errors). */
    invalid?: boolean;
    /** xs, sm, md, lg or xl. */
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | (string & {});
    rounded?: string;
    shadow?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
    { prefix, suffix, prefixIcon, suffixIcon, leftIcon, rightIcon, clearable, copyable, revealable, invalid, size, rounded, shadow, type = 'text', className, ...rest },
    ref,
) {
    const { config, t } = useNeuraKit();
    const [revealed, setRevealed] = useState(false);
    const left = filled(leftIcon) ? withIcon(leftIcon, INPUT_LEFT_ICON_CLASS, 'left-icon') : null;
    const right = filled(rightIcon) ? withIcon(rightIcon, INPUT_RIGHT_ICON_CLASS, 'input-option', naturalIconSize('outline')) : null;
    const icons = [clearable, copyable, revealable, right !== null].filter(Boolean).length;
    const model = inputModel({ size, rounded, shadow, invalid, icons, leftIcon: left !== null, type, clearable }, config);
    const grid = { '--icon-count': icons, '--icon-width': '2rem', gridTemplateColumns: model.columns } as CSSProperties;
    const box = (content: ReactNode, icon: ReactNode, slot: string) =>
        filled(content) || filled(icon) ? (
            <div className={model.extra} data-slot={slot}>
                {filled(content) ? content : withIcon(icon, '', 'icon', naturalIconSize('outline'))}
            </div>
        ) : null;

    return (
        <div className={cx(model.wrapper, className)}>
            {box(prefix, prefixIcon, 'input-prefix')}
            <div className={INPUT_GRID_CLASS} style={grid}>
                {left}
                <input
                    {...rest}
                    ref={ref}
                    className={model.control}
                    type={revealable && revealed ? 'text' : type}
                    data-slot="control"
                    data-control-id="input"
                    // The view writes `invalid`; aria-invalid tells a screen reader too.
                    {...(invalid ? { invalid: '', 'aria-invalid': rest['aria-invalid'] ?? 'true' } : {})}
                />
                <div className={INPUT_ACTIONS_CLASS} data-slot="input-actions">
                    {copyable ? <CopyOption /> : null}
                    {clearable ? (
                        <button data-slot="input-option" type="button" className={INPUT_OPTION_CLASS} aria-label={t('clear', undefined, 'Clear')} onClick={(event) => clearField(event.currentTarget)}>
                            <OutlineIcon name="x-mark" data-slot="icon" />
                        </button>
                    ) : null}
                    {revealable ? <RevealOption revealed={revealed} toggle={() => setRevealed((now) => !now)} /> : null}
                    {right}
                </div>
            </div>
            {box(suffix, suffixIcon, 'input-suffix')}
        </div>
    );
});

/** The copy button: "Copied!" for two seconds after a copy. */
function CopyOption() {
    const { t } = useNeuraKit();
    const [copied, setCopied] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const alive = useRef(true);
    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
            clearTimeout(timer.current);
        };
    }, []);
    const label = copied ? t('copied', undefined, 'Copied!') : t('copyToClipboard', undefined, 'Copy to clipboard');

    return (
        <button
            data-slot="input-option"
            type="button"
            className={INPUT_OPTION_CLASS}
            data-slot-copied={copied ? 'true' : undefined}
            aria-label={label}
            title={label}
            onClick={(event) => {
                void copyField(event.currentTarget).then((done) => {
                    if (!done || !alive.current) return;
                    setCopied(true);
                    clearTimeout(timer.current);
                    timer.current = setTimeout(() => setCopied(false), 2000);
                });
            }}
        >
            <OutlineIcon name="clipboard-document-check" className={COPIED_ICON_CLASS} data-slot="icon" aria-hidden="true" />
            <OutlineIcon name="clipboard-document" className={COPY_ICON_CLASS} data-slot="icon" aria-hidden="true" />
        </button>
    );
}

/** The reveal button: the field's type follows it. */
function RevealOption({ revealed, toggle }: { revealed: boolean; toggle: () => void }) {
    const { t } = useNeuraKit();
    const label = revealed ? t('hidePassword', undefined, 'Hide password') : t('showPassword', undefined, 'Show password');

    return (
        <button data-slot="input-option" type="button" className={INPUT_OPTION_CLASS} data-slot-revealed={revealed ? 'true' : undefined} aria-label={label} title={label} onClick={toggle}>
            <OutlineIcon name="eye-slash" className={REVEALED_ICON_CLASS} data-slot="icon" aria-hidden="true" />
            <OutlineIcon name="eye" className={REVEAL_ICON_CLASS} data-slot="icon" aria-hidden="true" />
        </button>
    );
}

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
    /** none, both, horizontal or vertical. */
    resize?: 'none' | 'both' | 'horizontal' | 'vertical' | (string & {});
    invalid?: boolean;
}

/** A textarea as tall as its text: fitted once it shows, as it is typed in, on a window resize, and when its value is set. */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ resize, invalid, rows = 3, className, onInput, onKeyDown, ...rest }, ref) {
    const { config } = useNeuraKit();
    const own = useRef<HTMLTextAreaElement | null>(null);
    const fit = useCallback(() => {
        if (own.current) fitTextarea(own.current, rows);
    }, [rows]);
    useEffect(() => (own.current ? followTextarea(own.current, fit) : undefined), [fit]);
    // A value set from code, which Blade's never fits (only typing does).
    const shown = useRef(rest.value);
    useIsomorphicLayoutEffect(() => {
        if (Object.is(shown.current, rest.value)) return;
        shown.current = rest.value;
        fit();
    }, [rest.value]);

    return (
        <textarea
            {...rest}
            ref={mergeRefs(own, ref)}
            className={cx(textareaClass({ invalid, resize }, config), className)}
            rows={rows}
            // The view writes data-slot twice on an invalid textarea: the page keeps the first.
            data-slot={invalid ? 'invalid' : 'textarea'}
            {...(invalid ? { 'aria-invalid': rest['aria-invalid'] ?? 'true' } : {})}
            onInput={(event) => {
                onInput?.(event);
                fit();
                // A controlled textarea whose parent refuses the change: React puts the kept
                // value back once the event is over, so fit again then.
                if (rest.value !== undefined) queueMicrotask(fit);
            }}
            onKeyDown={(event) => {
                onKeyDown?.(event);
                fit();
            }}
        />
    );
});
