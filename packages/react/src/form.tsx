import { createContext, forwardRef, useContext, useEffect, useRef, type FieldsetHTMLAttributes, type HTMLAttributes, type ReactNode, type Ref } from 'react';
import { linkField } from '../../laravel/resources/js/shared/field-labels';
import { LABEL_CLASS, LABEL_FOR_CLASS, LABEL_REQUIRED_CLASS, fieldClass, fieldsetClass, legendClass } from '../../shared/src/classes';
import { useNeuraKit } from './provider';
import { cx, mergeRefs } from './utils';

/**
 * <neura::field>, <neura::label> and <neura::fieldset> in React. A Label inside a required
 * Field shows the asterisk, as Blade's label reads `required` from its field (@aware), and
 * names the control beside it for a screen reader (field-labels.ts).
 */

const FieldContext = createContext<{ required: boolean }>({ required: false });

export interface FieldProps extends HTMLAttributes<HTMLDivElement> {
    /** Its Label shows an asterisk. */
    required?: boolean;
    /** Dims the label. */
    disabled?: boolean;
}

export const Field = forwardRef<HTMLDivElement, FieldProps>(function Field({ required = false, disabled = false, className, onFocusCapture, ...rest }, ref) {
    const own = useRef<HTMLDivElement>(null);
    const link = () => own.current && linkField(own.current);
    useEffect(() => void link());

    return (
        <FieldContext.Provider value={{ required }}>
            <div
                {...rest}
                ref={mergeRefs(ref, own)}
                className={cx(fieldClass(disabled), className)}
                data-slot="field"
                // A control drawn since the field was.
                onFocusCapture={(event) => {
                    link();
                    onFocusCapture?.(event);
                }}
            />
        </FieldContext.Provider>
    );
});

export interface LabelProps extends HTMLAttributes<HTMLElement> {
    /** The label when there are no children. */
    text?: ReactNode;
    /** The id of its field: it is then a real <label>, a click on it goes to the field. */
    htmlFor?: string;
}

export const Label = forwardRef<HTMLElement, LabelProps>(function Label({ text, className, children, ...rest }, ref) {
    const { required } = useContext(FieldContext);
    const Tag = (rest.htmlFor === undefined ? 'div' : 'label') as 'label';
    const empty = children === undefined || children === null || children === false || children === '';

    return (
        <Tag {...rest} ref={ref as Ref<HTMLLabelElement>} className={cx(LABEL_CLASS, Tag === 'label' && LABEL_FOR_CLASS, className)} data-slot="label">
            {empty ? text : children}
            {/* The space Blade's view writes before the asterisk: it shows, as a gap. */}
            {required ? ' ' : null}
            {required ? (
                <span className={LABEL_REQUIRED_CLASS} aria-hidden="true">
                    *
                </span>
            ) : null}
        </Tag>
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
