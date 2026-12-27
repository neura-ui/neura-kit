import {
    cloneElement,
    createContext,
    forwardRef,
    isValidElement,
    useCallback,
    useContext,
    useId,
    useMemo,
    useRef,
    useState,
    type HTMLAttributes,
    type KeyboardEvent,
    type MutableRefObject,
    type ReactElement,
    type ReactNode,
} from 'react';
import {
    CHECKBOX_CARD_DESCRIPTION,
    CHECKBOX_CARD_ICON_BOX,
    CHECKBOX_CARD_ICON_BOX_ON,
    CHECKBOX_CARD_LABEL,
    CHECKBOX_CARD_TEXT,
    CHECKBOX_DEFAULT_CLASS,
    CHECKBOX_DESCRIPTION_CLASS,
    CHECKBOX_ROW_CLASS,
    CHECK_MICRO_PATH,
    CHECK_MINI_PATH,
    MINUS_MICRO_PATH,
    MINUS_MINI_PATH,
    PILL_CHECK_PATH,
    RADIO_CARD_ICON_BOX,
    RADIO_ERROR_CLASS,
    RADIO_GROUP_CLASS,
    RADIO_PILL_CHECK,
    RADIO_TEXT,
    RADIO_TITLE,
    RADIO_TITLE_ROW,
    SWITCH_DESCRIPTION_CLASS,
    SWITCH_LABEL_CLASS,
    checkboxCardClass,
    checkboxGroupClass,
    checkboxIconClass,
    checkboxIconMini,
    checkboxIndicatorClass,
    checkboxLabelClass,
    checkboxPillClass,
    checkboxPillIconClass,
    checkboxState,
    radioArrow,
    radioDescriptionClass,
    radioGroupLabelClass,
    radioIndicatorClass,
    radioItemClass,
    radioItemId,
    radioLabelClass,
    radioListClass,
    radioParts,
    stagedClass,
    switchModel,
    toggledValues,
    type CheckboxLook,
} from '../../shared/src/choice';
import { withIcon } from './icon';
import { usePresence } from './presence';
import { useNeuraKit } from './provider';
import { cx, filled, safeId } from './utils';

/**
 * <neura::checkbox> (with <neura::checkbox.group>), <neura::radio.group> (with
 * <neura::radio.item>) and <neura::switch> in React. Each holds its state as the Alpine
 * component does, controlled (`checked`, `value`) or not (`defaultChecked`, `defaultValue`),
 * and `onChange` gets the new state, as the Slider's does. The props and the attributes go
 * where the views put them: on the root.
 */


/** A shown-or-hidden icon with the check's x-transition:enter, kept in the page as x-show keeps it. */
function Shown({ shown, className, motion = true, children }: { shown: boolean; className: string; motion?: boolean; children: (props: { ref: MutableRefObject<SVGSVGElement | null>; className: string; style?: { display: 'none' } }) => ReactElement }) {
    const ref = useRef<SVGSVGElement | null>(null);
    const { stage } = usePresence(shown, ref);

    return children({ ref, className: motion ? stagedClass(className, stage) : className, style: stage === 'hidden' ? { display: 'none' } : undefined });
}

/** The check or the dash, micro up to md and mini from lg, as <neura::icon> draws them. */
function Mark({ kind, shown, size }: { kind: 'check' | 'minus'; shown: boolean; size?: string }) {
    const mini = checkboxIconMini(size);
    const box = mini ? 20 : 16;
    const d = kind === 'check' ? (mini ? CHECK_MINI_PATH : CHECK_MICRO_PATH) : mini ? MINUS_MINI_PATH : MINUS_MICRO_PATH;
    const even = kind === 'check' || mini;

    return (
        <Shown shown={shown} className={checkboxIconClass(size)}>
            {({ ref, className, style }) => (
                <svg ref={ref} data-slot="icon" className={className} style={style} fill="currentColor" xmlns="http://www.w3.org/2000/svg" width={box} height={box} viewBox={`0 0 ${box} ${box}`} aria-hidden="true">
                    <path {...(even ? { fillRule: 'evenodd' as const, clipRule: 'evenodd' as const } : {})} d={d} />
                </svg>
            )}
        </Shown>
    );
}

/** The pills' tick (inline in the views, 24×24, stroked). */
function Tick({ shown, className }: { shown: boolean; className: string }) {
    return (
        <Shown shown={shown} className={className}>
            {({ ref, className: staged, style }) => (
                <svg ref={ref} className={staged} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5" style={style}>
                    <path strokeLinecap="round" strokeLinejoin="round" d={PILL_CHECK_PATH} />
                </svg>
            )}
        </Shown>
    );
}

/** Space and Enter toggle the focused control, as the views' x-on:keydown does. */
const keys = (toggle: () => void) => (event: KeyboardEvent) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    toggle();
};

/** What a control reads: aria-checked, data-checked or data-indeterminate, aria-invalid. */
const controlState = (on: boolean, mixed: boolean, invalid: boolean) => ({ ...checkboxState(on, mixed), ...(invalid ? { 'aria-invalid': 'true' as const } : {}) });

// ---- Checkbox ---------------------------------------------------------------------------

interface CheckboxGroupContext {
    values: string[];
    toggle: (value: string, checked: boolean) => void;
    variant?: string;
    size?: string;
    disabled?: boolean;
    invalid?: boolean;
    indicator?: boolean;
}

const GroupContext = createContext<CheckboxGroupContext | null>(null);

type Size = 'xs' | 'sm' | 'md' | 'lg' | 'xl' | (string & {});
type CheckboxVariant = 'default' | 'pills' | 'cards' | (string & {});

export interface CheckboxProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultChecked'> {
    /** The hidden checkbox's name: a form sends `value` (or "on") while it is ticked. */
    name?: string;
    value?: string;
    /** Its text; `children` stand for it when there is none. */
    label?: ReactNode;
    description?: ReactNode;
    checked?: boolean;
    defaultChecked?: boolean;
    /** The new state, on a click, Space or Enter. */
    onChange?: (checked: boolean) => void;
    /** Drawn as a dash until it is toggled, and again whenever this changes. */
    indeterminate?: boolean;
    disabled?: boolean;
    invalid?: boolean;
    /** xs, sm, md, lg or xl. */
    size?: Size;
    variant?: CheckboxVariant;
    /** A card's icon. */
    icon?: ReactNode;
    /** A card's box on the right; on by default. */
    indicator?: boolean;
    /** The box's name for screen readers, where there is no text (a table's rows). */
    controlLabel?: string;
}

interface IndicatorProps {
    look: Required<Pick<CheckboxLook, 'disabled' | 'invalid'>> & CheckboxLook;
    on: boolean;
    mixed: boolean;
    className: string;
    onKeyDown?: (event: KeyboardEvent) => void;
    labelledBy?: string;
    label?: string;
    /** Drawn in a card, which is the checkbox itself. */
    drawn?: boolean;
}

function Indicator({ look, on, mixed, className, onKeyDown, labelledBy, label, drawn = false }: IndicatorProps) {
    const { config } = useNeuraKit();
    // The view writes type="button" and disabled on this <div>.
    const extra = {
        ...(drawn ? { 'aria-hidden': 'true' } : { type: 'button', role: 'checkbox', tabIndex: look.disabled ? -1 : 0, ...(look.disabled ? { 'aria-disabled': 'true' } : {}) }),
        ...(look.disabled ? { disabled: true } : {}),
    } as Record<string, unknown>;
    const { 'aria-checked': checked, 'aria-invalid': invalid, ...state } = controlState(on, mixed, look.invalid);

    return (
        <div
            {...(drawn ? {} : { 'aria-checked': checked, 'aria-invalid': invalid })}
            {...state}
            {...extra}
            aria-labelledby={labelledBy}
            aria-label={label}
            data-slot="checkbox-indicator"
            className={cx(checkboxIndicatorClass(look, config), className)}
            onKeyDown={look.disabled ? undefined : onKeyDown}
        >
            <Mark kind="check" shown={on && !mixed} size={look.size} />
            <Mark kind="minus" shown={mixed} size={look.size} />
        </div>
    );
}

export const Checkbox = forwardRef<HTMLDivElement, CheckboxProps>(function Checkbox(
    { name, value, label, description, checked, defaultChecked = false, onChange, indeterminate = false, disabled, invalid, size, variant, icon, indicator, controlLabel, children, onClick, ...rest },
    ref,
) {
    const group = useContext(GroupContext);
    const look = { size: size ?? group?.size, disabled: disabled ?? group?.disabled ?? false, invalid: invalid ?? group?.invalid ?? false };
    const kind = variant ?? group?.variant ?? 'default';
    const [own, setOwn] = useState(defaultChecked);
    const grouped = group !== null && value !== undefined;
    const on = grouped ? group.values.includes(value) : (checked ?? own);
    // `indeterminate` shows until a toggle, and again each time it changes.
    const [mixed, setMixed] = useState(indeterminate);
    const [given, setGiven] = useState(indeterminate);
    if (given !== indeterminate) {
        setGiven(indeterminate);
        setMixed(indeterminate);
    }
    const ownId = safeId(useId());
    const [labelId, descriptionId] = [`nk-checkbox-${ownId}`, `desc-${ownId}`];
    const text = filled(label) ? label : children;

    const toggle = () => {
        if (look.disabled) return;
        const next = !on;
        setMixed(false);
        if (grouped) group.toggle(value, next);
        else if (checked === undefined) setOwn(next);
        onChange?.(next);
    };
    const onKeyDown = keys(toggle);
    const control = { look, on, mixed };

    let body: ReactNode;
    if (kind === 'pills') {
        body = (
            <span {...controlState(on, mixed, look.invalid)} tabIndex={look.disabled ? -1 : 0} role="checkbox" className={checkboxPillClass(look)} onKeyDown={look.disabled ? undefined : onKeyDown}>
                <Tick shown={on && !mixed} className={checkboxPillIconClass(look.size)} />
                {text}
            </span>
        );
    } else if (kind === 'cards') {
        const describedBy = filled(description) ? descriptionId : undefined;
        body = (
            <div {...controlState(on, mixed, look.invalid)} aria-describedby={describedBy} tabIndex={look.disabled ? -1 : 0} role="checkbox" className={checkboxCardClass(look)} onKeyDown={look.disabled ? undefined : onKeyDown}>
                {filled(icon) && <div className={cx(CHECKBOX_CARD_ICON_BOX, on && !mixed && CHECKBOX_CARD_ICON_BOX_ON)}>{withIcon(icon, 'size-5', 'icon')}</div>}
                <div className={CHECKBOX_CARD_TEXT} style={filled(icon) ? undefined : { gridColumn: 'span 2' }}>
                    {filled(text) ? <span className={CHECKBOX_CARD_LABEL}>{text}</span> : <label className={checkboxLabelClass(look.size)} data-slot="checkbox-label" />}
                    {filled(description) && (
                        <span id={describedBy} className={CHECKBOX_CARD_DESCRIPTION}>
                            {description}
                        </span>
                    )}
                </div>
                {(indicator ?? group?.indicator ?? true) && <Indicator {...control} className="z-10 shrink-0" drawn />}
            </div>
        );
    } else {
        body = (
            <div className={CHECKBOX_DEFAULT_CLASS}>
                <div className={CHECKBOX_ROW_CLASS}>
                    <Indicator {...control} className="col-start-1" onKeyDown={onKeyDown} labelledBy={filled(text) ? labelId : undefined} label={filled(text) ? undefined : controlLabel} />
                    {filled(text) && (
                        <label id={labelId} className={checkboxLabelClass(look.size)} data-slot="checkbox-label">
                            {text}
                        </label>
                    )}
                </div>
                {filled(description) && (
                    <span data-slot="checkbox-description" className={CHECKBOX_DESCRIPTION_CLASS}>
                        {description}
                    </span>
                )}
            </div>
        );
    }

    return (
        <div
            data-slot="checkbox-wrapper"
            {...rest}
            ref={ref}
            onClick={(event) => {
                onClick?.(event);
                toggle();
            }}
        >
            {/* What a form sends: ticked, and not disabled. React 18
                writes value="" for a `value` prop left undefined, so it is passed only when given. */}
            <input type="checkbox" tabIndex={-1} hidden name={name} {...(value !== undefined ? { value } : {})} checked={on} disabled={look.disabled || undefined} onChange={() => {}} />
            {body}
        </div>
    );
});

export interface CheckboxGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'> {
    /** The ticked boxes' values, in the order they were ticked. */
    value?: string[];
    defaultValue?: string[];
    onChange?: (values: string[]) => void;
    /** default, pills or cards, for every box in it. */
    variant?: CheckboxVariant;
    /** The boxes' size, disabled, invalid and indicator, unless a box sets its own. */
    size?: Size;
    disabled?: boolean;
    invalid?: boolean;
    indicator?: boolean;
}

export const CheckboxGroup = forwardRef<HTMLDivElement, CheckboxGroupProps>(function CheckboxGroup(
    { value, defaultValue, onChange, variant, size, disabled, invalid, indicator, className, children, ...rest },
    ref,
) {
    const [own, setOwn] = useState<string[]>(() => defaultValue ?? []);
    const values = value ?? own;
    const latest = useRef(values);
    latest.current = values;
    const handler = useRef(onChange);
    handler.current = onChange;
    const controlled = value !== undefined;
    const toggle = useCallback(
        (item: string, checked: boolean) => {
            const next = toggledValues(latest.current, item, checked);
            latest.current = next;
            if (!controlled) setOwn(next);
            handler.current?.(next);
        },
        [controlled],
    );
    const context = useMemo(() => ({ values, toggle, variant, size, disabled, invalid, indicator }), [values, toggle, variant, size, disabled, invalid, indicator]);

    return (
        <GroupContext.Provider value={context}>
            <div {...rest} ref={ref} className={cx(checkboxGroupClass(variant), className)} data-slot="checkbox-group">
                {children}
            </div>
        </GroupContext.Provider>
    );
});

// ---- Radio ------------------------------------------------------------------------------

interface RadioContext {
    name: string;
    /** What the items' ids end with: the name, or the group's own id. */
    scope: string;
    current: string | null;
    select: (value: string) => void;
    /** The first item marked `checked`, which stands for the value while there is none. */
    first: MutableRefObject<string | undefined>;
    variant: string;
    disabled: boolean;
    indicator: boolean;
}

const RadioGroupContext = createContext<RadioContext | null>(null);

type RadioVariant = 'default' | 'segmented' | 'cards' | 'pills' | (string & {});

export interface RadioGroupProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'> {
    value?: string | null;
    defaultValue?: string | null;
    onChange?: (value: string) => void;
    /** The radios' name, which a form sends. */
    name?: string;
    label?: ReactNode;
    error?: ReactNode;
    direction?: 'vertical' | 'horizontal' | (string & {});
    variant?: RadioVariant;
    disabled?: boolean;
    /** The dot (default, segmented) or the cards' circle; on by default. */
    indicator?: boolean;
    labelClass?: string;
    /** Classes for the list around the items. */
    wrapperClass?: string;
}

export const RadioGroup = forwardRef<HTMLDivElement, RadioGroupProps>(function RadioGroup(
    { value, defaultValue = null, onChange, name = '', label, error, direction = 'vertical', variant = 'default', disabled = false, indicator = true, labelClass, wrapperClass, className, children, ...rest },
    ref,
) {
    const { config } = useNeuraKit();
    const [own, setOwn] = useState<string | null>(defaultValue);
    const first = useRef<string | undefined>(undefined);
    const current = value !== undefined ? value : own;
    const controlled = value !== undefined;
    const handler = useRef(onChange);
    handler.current = onChange;
    const select = useCallback(
        (next: string) => {
            if (!controlled) setOwn(next);
            handler.current?.(next);
        },
        [controlled],
    );
    const id = 'radio-group-' + safeId(useId());
    const context = useMemo(() => ({ name, scope: name || id, current, select, first, variant, disabled, indicator }), [name, id, current, select, variant, disabled, indicator]);

    return (
        <RadioGroupContext.Provider value={context}>
            <div data-slot="group-controller" {...rest} ref={ref} className={cx(RADIO_GROUP_CLASS, className)}>
                {filled(label) && (
                    <label id={`${id}-label`} className={radioGroupLabelClass(labelClass)}>
                        {label}
                    </label>
                )}
                <div role="radiogroup" onKeyDown={(event) => radioArrow(event.nativeEvent, event.currentTarget)} className={radioListClass({ direction, variant, wrapperClass }, config)} aria-labelledby={filled(label) ? `${id}-label` : undefined}>
                    {children}
                </div>
                {filled(error) && <p className={RADIO_ERROR_CLASS}>{error}</p>}
            </div>
        </RadioGroupContext.Provider>
    );
});

const LONE: RadioContext = { name: '', scope: '', current: null, select: () => {}, first: { current: undefined }, variant: 'default', disabled: false, indicator: true };

export interface RadioItemProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
    value: string;
    label: ReactNode;
    /** Chosen while the group has no value; the first such item wins. */
    checked?: boolean;
    disabled?: boolean;
    description?: ReactNode;
    /** Drawn in the segmented and the card items. */
    icon?: ReactNode;
    iconClass?: string;
}

export const RadioItem = forwardRef<HTMLDivElement, RadioItemProps>(function RadioItem({ value, label, checked = false, disabled, description, icon, iconClass = '', className, children, ...rest }, ref) {
    const { config } = useNeuraKit();
    const group = useContext(RadioGroupContext) ?? LONE;
    if (checked && group.current == null && group.first.current === undefined) group.first.current = value;
    const selected = (group.current ?? group.first.current) === value;
    const off = disabled ?? group.disabled;
    const id = radioItemId(value, group.scope);
    const describedBy = filled(description) ? `${id}-desc` : undefined;
    const parts = radioParts(group.variant, group.indicator, filled(icon), filled(description));
    const input = useRef<HTMLInputElement | null>(null);
    const dot = <div className={radioIndicatorClass()} data-slot="radio-item-indicator" aria-hidden="true" />;

    return (
        <div {...rest} ref={ref} className={cx(radioItemClass(group.variant, off, config), className)}>
            <input
                ref={input}
                data-slot="radio-item-control"
                className="peer sr-only"
                name={group.name}
                id={id}
                value={value}
                type="radio"
                checked={selected}
                onChange={() => group.select(value)}
                aria-describedby={describedBy}
                disabled={off || undefined}
            />
            <label
                htmlFor={id}
                className={radioLabelClass(group.variant, group.indicator, config)}
                onClickCapture={(event) => {
                    // Another group with the same values and name holds the same id: its radio
                    // would be the one chosen. Choose this item's (before the label acts: React
                    // hears a click at the root, after the label's own listeners).
                    if (input.current && event.currentTarget.ownerDocument.getElementById(id) !== input.current) {
                        event.preventDefault();
                        input.current.click();
                    }
                }}
            >
                {parts.leadingIndicator && dot}
                {parts.cardIcon && <div className={RADIO_CARD_ICON_BOX}>{withIcon(icon, cx('size-5', iconClass), 'icon')}</div>}
                <div className={RADIO_TEXT}>
                    <div className={RADIO_TITLE_ROW}>
                        {parts.inlineIcon && withIcon(icon, iconClass, 'icon')}
                        <span className={RADIO_TITLE}>{label}</span>
                    </div>
                    {parts.description && (
                        <p data-slot="radio-item-control-description" id={describedBy} className={radioDescriptionClass(group.variant)}>
                            {description}
                        </p>
                    )}
                </div>
                {parts.trailingIndicator && dot}
                {parts.pillCheck && <Tick shown={selected} className={RADIO_PILL_CHECK} />}
            </label>
            {parts.slot && filled(children) && <div className="mt-2">{children}</div>}
        </div>
    );
});

// ---- Switch -----------------------------------------------------------------------------

export interface SwitchProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultChecked'> {
    checked?: boolean;
    defaultChecked?: boolean;
    onChange?: (checked: boolean) => void;
    /** A hidden input sends "1" or "0" under this name. */
    name?: string;
    label?: ReactNode;
    description?: ReactNode;
    disabled?: boolean;
    /** Where the switch sits beside its label: right (default) or left. */
    align?: 'left' | 'right' | (string & {});
    maxWidth?: string;
    /** sm, md or lg. */
    size?: 'sm' | 'md' | 'lg' | (string & {});
    switchClass?: string;
    thumbClass?: string;
    /** Icons in the thumb, on and off. */
    iconOn?: ReactNode;
    iconOff?: ReactNode;
    onClass?: string;
    offClass?: string;
    thumbOnClass?: string;
    thumbOffClass?: string;
}

/** An icon x-show keeps in the page, hidden. */
function shownIcon(icon: ReactNode, className: string, shown: boolean): ReactNode {
    const node = withIcon(icon, className, 'icon');
    if (shown || !isValidElement(node)) return node;

    return cloneElement(node as ReactElement<{ style?: object }>, { style: { display: 'none' } });
}

export const Switch = forwardRef<HTMLDivElement, SwitchProps>(function Switch(
    { checked, defaultChecked = false, onChange, name, label, description, disabled = false, align, maxWidth, size, switchClass, thumbClass, iconOn, iconOff, onClass, offClass, thumbOnClass, thumbOffClass, className, onClick, 'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledBy, ...rest },
    ref,
) {
    const { config } = useNeuraKit();
    const [own, setOwn] = useState(defaultChecked);
    const on = checked ?? own;
    const generated = 'nk-switch-' + safeId(useId());
    const id = name ?? generated;
    const look = switchModel({ size, align, maxWidth, switchClass, thumbClass, onClass, offClass, thumbOnClass, thumbOffClass }, on, config);
    const toggle = () => {
        if (disabled) return;
        if (checked === undefined) setOwn(!on);
        onChange?.(!on);
    };

    return (
        <div
            {...rest}
            ref={ref}
            className={cx(look.wrapper, className)}
            onClick={(event) => {
                onClick?.(event);
                toggle();
            }}
        >
            <div className={look.row}>
                <button type="button" role="switch" aria-label={ariaLabel} aria-labelledby={ariaLabelledBy ?? (filled(label) && !ariaLabel ? `${id}-label` : undefined)} disabled={disabled} aria-checked={on ? 'true' : 'false'} className={look.track}>
                    <span className={look.thumb}>
                        {filled(iconOn) && shownIcon(iconOn, look.iconOn, on)}
                        {filled(iconOff) && shownIcon(iconOff, look.iconOff, !on)}
                    </span>
                </button>
                {filled(label) && (
                    <label id={`${id}-label`} className={SWITCH_LABEL_CLASS}>
                        {label}
                    </label>
                )}
                {name && <input type="hidden" name={name} value={on ? '1' : '0'} />}
            </div>
            {filled(description) && <p className={SWITCH_DESCRIPTION_CLASS}>{description}</p>}
        </div>
    );
});

