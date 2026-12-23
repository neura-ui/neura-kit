import { createContext, forwardRef, useContext, type FieldsetHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react';
import { LABEL_CLASS, LABEL_REQUIRED_CLASS, fieldClass, fieldsetClass, legendClass } from '../../shared/src/classes';
import { useNeuraKit } from './provider';
import { cx } from './utils';

/**
 * <neura::field>, <neura::label> and <neura::fieldset> in React. A Label inside a required
 * Field shows the asterisk, as Blade's label reads `required` from its field (@aware).
 */

const FieldContext = createContext<{ required: boolean }>({ required: false });

export interface FieldProps extends HTMLAttributes<HTMLDivElement> {
    /** Its Label shows an asterisk. */
    required?: boolean;
    /** Dims the label. */
    disabled?: boolean;
}

export const Field = forwardRef<HTMLDivElement, FieldProps>(function Field({ required = false, disabled = false, className, ...rest }, ref) {
    return (
        <FieldContext.Provider value={{ required }}>
            <div {...rest} ref={ref} className={cx(fieldClass(disabled), className)} data-slot="field" />
        </FieldContext.Provider>
    );
});

export interface LabelProps extends HTMLAttributes<HTMLDivElement> {
    /** The label when there are no children. */
    text?: ReactNode;
}

export const Label = forwardRef<HTMLDivElement, LabelProps>(function Label({ text, className, children, ...rest }, ref) {
    const { required } = useContext(FieldContext);
    const empty = children === undefined || children === null || children === false || children === '';

    return (
        <div {...rest} ref={ref} className={cx(LABEL_CLASS, className)} data-slot="label">
            {empty ? text : children}
            {/* The space Blade's view writes before the asterisk: it shows, as a gap. */}
            {required ? ' ' : null}
            {required ? (
                <span className={LABEL_REQUIRED_CLASS} aria-hidden="true">
                    *
                </span>
            ) : null}
        </div>
    );
});

export interface FieldsetProps extends FieldsetHTMLAttributes<HTMLFieldSetElement> {
    /** Drawn as the <legend>. */
    label?: ReactNode;
    /** The legend is kept for screen readers only. */
    labelHidden?: boolean;
}

export const Fieldset = forwardRef<HTMLFieldSetElement, FieldsetProps>(function Fieldset({ label, labelHidden = false, className, children, ...rest }, ref) {
    const { config } = useNeuraKit();
    const filled = label !== undefined && label !== null && label !== false && !(typeof label === 'string' && label.trim() === '');

    return (
        <fieldset {...rest} ref={ref} className={cx(fieldsetClass(config), className)}>
            {filled ? <legend className={legendClass(labelHidden)}>{label}</legend> : null}
            {children}
        </fieldset>
    );
});
