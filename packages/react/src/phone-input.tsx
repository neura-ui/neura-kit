import { forwardRef, useReducer, useRef, useState, type InputHTMLAttributes } from 'react';
import {
    PHONE_CHEVRON_CLASS,
    PHONE_DIAL_CLASS,
    PHONE_EMPTY_CLASS,
    PHONE_FLAG_CLASS,
    PHONE_FOCUSED_CLASS,
    PHONE_LIST_CLASS,
    PHONE_MESSAGE_CLASS,
    PHONE_MESSAGE_MOTION,
    PHONE_OPTION_CLASS,
    PHONE_OPTION_DIAL_CLASS,
    PHONE_OPTION_FLAG_CLASS,
    PHONE_OPTION_NAME_CLASS,
    PHONE_RULE_CLASS,
    PHONE_SEARCH_ROW_CLASS,
    PHONE_SELECTED_CLASS,
    PHONE_VALID_CLASS,
    PHONE_WRONG_CLASS,
    createPhoneInput,
    listenOutside,
    phoneInputSettings,
    type PhoneCountry,
    type PhoneInputEngine,
} from '../../shared/src/phone-input';
import { menuClass, transitionClasses, xShow } from '../../shared/src/presence';
import { cx } from '../../shared/src/utils';
import { useMenuPresence, usePresence, type Presence } from './presence';
import { useNeuraKit } from './provider';
import { useFormReset, useIsomorphicLayoutEffect } from './utils';

const HIDDEN = { display: 'none' } as const;

/**
 * <neura::phone-input> in React, drawn as its Blade view draws it and run as its Alpine script
 * runs it (shared/src/phone-input.ts): a country picker (flag and dial code, a searchable
 * list with the preferred countries first) beside a number field that formats the number as
 * it is typed and checks it on blur. What it holds is the full number (+33612345678):
 * `onChange` hears it change, and with a `name` a hidden input holds it. Its other props go
 * to the number field, as the view's attributes do; `className` to its root.
 */
export interface PhoneInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'defaultValue' | 'size' | 'disabled' | 'placeholder'> {
    /** The full number, as wire:model gives it; its changes reach the field. */
    value?: string | null;
    /** The number to start with, without `value`. */
    defaultValue?: string | null;
    /** The full number changed ('' without a number). */
    onChange?: (full: string) => void;
    name?: string;
    placeholder?: string | null;
    defaultCountry?: string | null;
    preferredCountries?: string[];
    onlyCountries?: string[] | null;
    excludeCountries?: string[] | null;
    showFlags?: boolean;
    showDialCode?: boolean;
    searchable?: boolean;
    searchPlaceholder?: string | null;
    disabled?: boolean;
    invalid?: boolean;
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | (string & {});
    rounded?: string;
    shadow?: string;
    autoFormat?: boolean;
    validateOnBlur?: boolean;
}

function useDrawn() {
    const queue = useRef<Array<() => void>>([]);
    useIsomorphicLayoutEffect(() => {
        for (const fn of queue.current.splice(0)) fn();
    });

    return (fn: () => void) => {
        queue.current.push(fn);
    };
}

export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(function PhoneInput(
    { value, defaultValue, onChange, name, placeholder, defaultCountry, preferredCountries, onlyCountries, excludeCountries, showFlags, showDialCode, searchable, searchPlaceholder, disabled, invalid, size, rounded, shadow, autoFormat, validateOnBlur, className, ...rest },
    ref,
) {
    const { config, t } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const drawn = useDrawn();
    const settings = phoneInputSettings({ name, placeholder, defaultCountry, preferredCountries, onlyCountries, excludeCountries, showFlags, showDialCode, searchable, searchPlaceholder, disabled, invalid, size, rounded, shadow, autoFormat, validateOnBlur }, config);
    const now = useRef(settings.engine);
    now.current = settings.engine;
    const handlers = useRef({ onChange });
    handlers.current = { onChange };
    // Alpine's $nextTick, held while the list's transition starts (see useMenuPresence).
    const holding = useRef<Presence['held'] | null>(null);
    const live = useRef(false);
    const root = useRef<HTMLDivElement>(null);
    const tel = useRef<HTMLInputElement | null>(null);
    const search = useRef<HTMLInputElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    const message = useRef<HTMLDivElement>(null);
    const empty = useRef<HTMLDivElement>(null);
    const controlled = value !== undefined;
    const [engine] = useState<PhoneInputEngine>(() =>
        createPhoneInput(
            {
                tel: () => tel.current,
                searchField: () => search.current,
                render: () => live.current && redraw(),
                afterDraw: (fn) => drawn(() => holding.current?.(fn) || fn()),
                changed: (full) => handlers.current.onChange?.(full),
            },
            () => now.current,
            controlled ? value : defaultValue,
        ),
    );
    const [first] = useState(() => engine.state.nationalNumber);

    useIsomorphicLayoutEffect(() => {
        live.current = true;
        engine.attach();
        const off = listenOutside(() => root.current, () => engine.close());

        return () => {
            live.current = false;
            off();
            engine.destroy();
        };
    }, []);

    useFormReset(tel, () => engine.back(controlled ? undefined : (defaultValue ?? null)));

    // The countries offered, again when the lists change.
    const lists = JSON.stringify([settings.engine.onlyCountries, settings.engine.excludeCountries]);
    const offered = useRef(lists);
    useIsomorphicLayoutEffect(() => {
        if (offered.current === lists) return;
        offered.current = lists;
        engine.refresh();
    }, [lists]);

    // The app's number, when it changes: as the view's $watch on $wire.
    const given = useRef(value);
    useIsomorphicLayoutEffect(() => {
        if (given.current === value) return;
        given.current = value;
        if (controlled) engine.setValue(value);
    }, [value]);

    const state = engine.state;
    const country = state.country;
    const { mounted, stage, held } = useMenuPresence(state.open, panel);
    holding.current = held;
    const shown = !!state.validationMessage && state.touched;
    const note = usePresence(shown, message, false, false, true);
    const preferred = engine.preferred;
    const filtered = engine.filtered;
    const searching = engine.searching;

    // "No countries found": an x-show with no transition, Alpine's way once drawn.
    const none = filtered.length === 0;
    const [noneAtFirst] = useState(none);
    const noneShown = useRef(noneAtFirst);
    useIsomorphicLayoutEffect(() => {
        if (noneShown.current === none) return;
        noneShown.current = none;
        xShow(empty.current, none);
    }, [none]);

    const option = (item: PhoneCountry, key: string, index: number) => (
        <button
            key={key}
            type="button"
            className={cx(PHONE_OPTION_CLASS, state.focusedIndex === index && PHONE_FOCUSED_CLASS, country?.code === item.code && PHONE_SELECTED_CLASS)}
            onClick={() => engine.select(item)}
            onMouseEnter={() => engine.hover(index)}
        >
            <span className={PHONE_OPTION_FLAG_CLASS}>{item.flag}</span>
            <span className={PHONE_OPTION_NAME_CLASS}>{item.name}</span>
            <span className={PHONE_OPTION_DIAL_CLASS}>{`+${item.dialCode}`}</span>
        </button>
    );

    return (
        <div ref={root} className={cx('relative', className)} data-nk-phone-input="">
            {settings.name !== null ? <input type="hidden" name={settings.name} value={engine.fullNumber} /> : null}

            <div className={settings.frame}>
                {/* The country list grows out of this button, not out of the whole field */}
                <button type="button" className={settings.trigger} disabled={settings.engine.disabled} data-menu-trigger="" onClick={() => engine.toggle()}>
                    {settings.showFlags ? <span className={PHONE_FLAG_CLASS}>{country?.flag ?? '🏳️'}</span> : null}
                    {settings.showDialCode ? <span className={PHONE_DIAL_CLASS}>{country ? `+${country.dialCode}` : ''}</span> : null}
                    <svg className={cx(PHONE_CHEVRON_CLASS, state.open && 'rotate-180')} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                    </svg>
                </button>

                <input
                    {...rest}
                    ref={(el) => {
                        tel.current = el;
                        if (typeof ref === 'function') ref(el);
                        else if (ref) ref.current = el;
                    }}
                    type="tel"
                    disabled={settings.engine.disabled}
                    placeholder={settings.placeholder ?? (country?.example || '')}
                    inputMode="tel"
                    autoComplete="tel"
                    className={settings.control}
                    defaultValue={first}
                    onInput={(event) => {
                        engine.input(event.currentTarget.value, (event.nativeEvent as InputEvent).inputType === 'deleteContentForward');
                        rest.onInput?.(event);
                    }}
                    onBlur={(event) => {
                        engine.blur();
                        rest.onBlur?.(event);
                    }}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') event.preventDefault();
                        rest.onKeyDown?.(event);
                    }}
                />
            </div>

            <div ref={message} className={cx(PHONE_MESSAGE_CLASS, state.isValid ? PHONE_VALID_CLASS : PHONE_WRONG_CLASS, transitionClasses(note.stage, PHONE_MESSAGE_MOTION))} style={note.mounted ? undefined : HIDDEN}>
                <span>{state.validationMessage}</span>
            </div>

            <div ref={panel} className={menuClass(settings.panel, stage)} data-side="bottom" data-align="start" style={mounted ? undefined : HIDDEN}>
                {settings.searchable ? (
                    <div className={PHONE_SEARCH_ROW_CLASS}>
                        <input
                            ref={search}
                            type="text"
                            value={state.search}
                            className={settings.search}
                            placeholder={settings.searchPlaceholder ?? t('Search countries...')}
                            onChange={(event) => engine.search(event.currentTarget.value)}
                            onKeyDown={(event) => {
                                if (event.key === 'Escape') engine.close();
                                else if (event.key === 'ArrowDown') {
                                    event.preventDefault();
                                    engine.next();
                                } else if (event.key === 'ArrowUp') {
                                    event.preventDefault();
                                    engine.previous();
                                } else if (event.key === 'Enter') {
                                    event.preventDefault();
                                    engine.selectFocused();
                                }
                            }}
                        />
                    </div>
                ) : null}

                <div className={PHONE_LIST_CLASS}>
                    {preferred.length > 0 && !searching ? (
                        <div>
                            {preferred.map((item) => option(item, `pref-${item.code}`, engine.indexOf(item.code)))}
                            <div className={PHONE_RULE_CLASS} />
                        </div>
                    ) : null}
                    {filtered.map((item, index) => option(item, item.code, index + (searching ? 0 : preferred.length)))}
                    <div ref={empty} className={PHONE_EMPTY_CLASS} style={noneAtFirst ? undefined : HIDDEN}>
                        {t('No countries found')}
                    </div>
                </div>
            </div>
        </div>
    );
});
