import { forwardRef, useReducer, useRef, useState, type HTMLAttributes, type ReactNode } from 'react';
import { componentDefault, roundedClass } from '@neura-kit/tokens';
import { anchor } from '../../shared/src/anchor';
import {
    AUTOCOMPLETE_CHECK_CLASS,
    AUTOCOMPLETE_CLEAR_CLASS,
    AUTOCOMPLETE_EMPTY_CLASS,
    AUTOCOMPLETE_EMPTY_ICON_CLASS,
    AUTOCOMPLETE_EMPTY_ICON_PATH,
    AUTOCOMPLETE_EMPTY_TEXT_CLASS,
    AUTOCOMPLETE_EMPTY_TITLE_CLASS,
    AUTOCOMPLETE_ITEM_CLASS,
    AUTOCOMPLETE_LIST_CLASS,
    AUTOCOMPLETE_OPTION_ROW,
    autocompleteOptionClass,
    autocompleteSettings,
    createAutocomplete,
    readAutocompleteOptions,
    type AutocompleteEngine,
} from '../../shared/src/autocomplete';
import { cx } from '../../shared/src/utils';
import { Popup } from './floating';
import { OutlineIcon } from './icons';
import { Input } from './input';
import { useNeuraKit } from './provider';
import { mergeRefs, useIsomorphicLayoutEffect } from './utils';

const HIDDEN = { display: 'none' } as const;

/**
 * <neura::autocomplete> in React, drawn as its Blade view draws it and run as its inline
 * Alpine runs it (shared/src/autocomplete.ts): a field to type in and the options of its
 * children, <AutocompleteOption>s, filtered as it is typed (after `debounce` ms, from
 * `minChars` letters), walked with the arrows and picked with Enter or the mouse. What it
 * holds is the value picked: `onChange` hears each pick and clear, and with a `name` a hidden
 * input holds it. Its props reach its root, as the view's attributes do.
 */
export interface AutocompleteProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'> {
    /** The value, as x-model or wire:model gives it; its changes reach the field. */
    value?: string | number | null;
    /** The value to start with, without `value`. */
    defaultValue?: string | number | null;
    /** A pick (its value) or a clear (null). */
    onChange?: (value: string | null) => void;
    name?: string | null;
    /** Taken, not drawn (as the view). */
    label?: ReactNode;
    placeholder?: string | null;
    /** The field's own clear button (the autocomplete draws its own in any case, as the view). */
    clearable?: boolean | null;
    disabled?: boolean;
    invalid?: boolean;
    leftIcon?: ReactNode;
    rightIcon?: ReactNode;
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | (string & {});
    /** The letters to type before the list opens; 1 by default. */
    minChars?: number;
    /** How long typing waits before the list follows, in ms; 300 by default. */
    debounce?: number;
    /** Its options: <AutocompleteOption>s. */
    children?: ReactNode;
}

export const Autocomplete = forwardRef<HTMLDivElement, AutocompleteProps>(function Autocomplete(
    { value, defaultValue, onChange, name, label, placeholder, clearable, disabled, invalid, leftIcon, rightIcon, size, minChars, debounce, id, className, children, ...rest },
    ref,
) {
    const { config, t } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const settings = autocompleteSettings({ name, label, placeholder, clearable, disabled, invalid, size, minChars, debounce, id }, (key) => t(key));
    const now = useRef(settings);
    now.current = settings;
    const handlers = useRef({ onChange });
    handlers.current = { onChange };
    const live = useRef(false);
    const root = useRef<HTMLDivElement>(null);
    const box = useRef<HTMLDivElement>(null);
    const field = useRef<HTMLInputElement>(null);
    const popup = useRef<HTMLDivElement>(null);
    const controlled = value !== undefined;
    const [engine] = useState<AutocompleteEngine>(() =>
        createAutocomplete(
            {
                root: () => root.current,
                field: () => field.current,
                options: () => readAutocompleteOptions(root.current),
                render: () => live.current && redraw(),
                changed: (picked) => handlers.current.onChange?.(picked),
            },
            { minChars: () => now.current.minChars, debounce: () => now.current.debounce, disabled: () => now.current.disabled },
        ),
    );

    useIsomorphicLayoutEffect(() => {
        live.current = true;
        engine.attach(controlled ? value : defaultValue);

        return () => {
            live.current = false;
            engine.destroy();
        };
    }, []);

    // Its options, after each render: the list follows them.
    useIsomorphicLayoutEffect(() => engine.reload());

    // The app's value, when it changes.
    const given = useRef(value);
    useIsomorphicLayoutEffect(() => {
        if (given.current === value) return;
        given.current = value;
        if (controlled) engine.setValue(value);
    }, [value]);

    // x-anchor.offset.6: the list under the field.
    useIsomorphicLayoutEffect(() => (box.current && popup.current ? anchor(box.current, popup.current, { placement: 'bottom', offset: 6 }) : undefined), []);

    const state = engine.state;
    const optionRounded = roundedClass(componentDefault('popup', 'rounded', config) as string | null, config);

    return (
        <div {...rest} id={id} ref={mergeRefs(ref, root)} className={cx(settings.rootClass, className)}>
            {settings.name !== null ? <input type="hidden" name={settings.name} value={state.selectedValue ?? ''} /> : null}

            <div ref={box} className="relative">
                <Input
                    ref={field}
                    invalid={settings.invalid}
                    placeholder={settings.placeholder ?? ''}
                    size={settings.size}
                    leftIcon={leftIcon}
                    rightIcon={rightIcon}
                    clearable={settings.fieldClearable}
                    disabled={settings.disabled}
                    name="search"
                    // What the view writes on the field as attributes of its own.
                    {...{ inputid: settings.inputId, displayname: settings.displayName }}
                    autoComplete="off"
                    value={state.search}
                    onChange={(event) => engine.input(event.currentTarget.value)}
                    onKeyDown={(event) => engine.keydown(event)}
                    onFocus={() => engine.focus()}
                    onBlur={() => engine.blur()}
                />
                {settings.ownClear ? (
                    <button
                        type="button"
                        className={AUTOCOMPLETE_CLEAR_CLASS}
                        style={!settings.disabled && (state.selectedValue || state.search.length > 0) ? undefined : HIDDEN}
                        onClick={(event) => {
                            event.stopPropagation();
                            engine.clear();
                        }}
                    >
                        <OutlineIcon name="x-mark" className="size-4" data-slot="icon" />
                    </button>
                ) : null}
            </div>

            <div>{children}</div>

            <Popup ref={popup} open={state.open} className="w-full!" onKeyDown={(event) => event.key === 'Escape' && engine.escape()}>
                {state.filtered.length > 0 ? (
                    <ul role="listbox" className={AUTOCOMPLETE_LIST_CLASS}>
                        {state.filtered.map((option, index) => (
                            <li
                                key={index}
                                data-option-index={index}
                                data-value={option.value}
                                data-label={option.label}
                                className={autocompleteOptionClass(optionRounded, state.activeIndex === index)}
                                role="option"
                                aria-selected={state.activeIndex === index}
                                onClick={() => engine.select(option)}
                                onMouseEnter={() => engine.hover(index)}
                            >
                                <div className={AUTOCOMPLETE_OPTION_ROW}>
                                    <span className="truncate flex-1">{option.label}</span>
                                    <OutlineIcon name="check" className={AUTOCOMPLETE_CHECK_CLASS} data-slot="icon" style={state.selectedValue === option.value ? undefined : HIDDEN} />
                                </div>
                            </li>
                        ))}
                    </ul>
                ) : null}
                {state.filtered.length === 0 && state.search.length >= settings.minChars ? (
                    <div className={AUTOCOMPLETE_EMPTY_CLASS}>
                        <svg className={AUTOCOMPLETE_EMPTY_ICON_CLASS} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                            <path strokeLinecap="round" strokeLinejoin="round" d={AUTOCOMPLETE_EMPTY_ICON_PATH} />
                        </svg>
                        <p className={AUTOCOMPLETE_EMPTY_TITLE_CLASS}>{t('noResultsFound')}</p>
                        <p className={AUTOCOMPLETE_EMPTY_TEXT_CLASS}>{t('tryAdjustingSearchTerms')}</p>
                    </div>
                ) : null}
            </Popup>
        </div>
    );
});

export interface AutocompleteOptionProps {
    value: string | number;
    /** What the list shows; the value without it. */
    label?: string | null;
}

/** <neura::autocomplete.option>: an option, held in a hidden item where the autocomplete reads it. */
export function AutocompleteOption({ value, label }: AutocompleteOptionProps) {
    const text = label ?? String(value);
    return (
        <li data-slot="option" data-value={String(value)} data-label={text} className={AUTOCOMPLETE_ITEM_CLASS}>
            {text}
        </li>
    );
}
