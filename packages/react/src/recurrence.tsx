import { forwardRef, useId, useReducer, useRef, useState, version, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import { createRecurrence, recurrenceIds, recurrenceSettings, type RecurrenceEngine, type RecurrenceSettingsProps } from '../../shared/src/recurrence';
import { cx } from '../../shared/src/utils';
import { DatePicker } from './date-picker';
import { useNeuraKit } from './provider';
import { TimePicker, type TimePickerProps } from './time-picker';
import { useIsomorphicLayoutEffect } from './utils';

const HIDDEN: CSSProperties = { display: 'none' };
/** What x-show writes. */
const shown = (on: boolean) => (on ? undefined : HIDDEN);
/** `inert`, which React 18 knows as any attribute and React 19 as a boolean one. */
const INERT = { inert: Number.parseInt(version, 10) >= 19 ? true : '' } as HTMLAttributes<HTMLDivElement>;

/**
 * <neura::recurrence> in React, drawn as its Blade view draws it and run as its Alpine script
 * runs it (shared/src/recurrence.ts): a repetition, daily to yearly, with its days, its time and
 * its end, set with buttons and menus or written in plain words, its sentence and its next dates
 * beside it. The value is one RRULE string without DTSTART ("FREQ=WEEKLY;BYDAY=MO,TH;BYHOUR=9;
 * BYMINUTE=0"), '' for none with `optional`; `onChange` hears it each time it changes, the
 * default rule an empty value takes included. The dates and sentences are drawn once mounted, in
 * the browser's own day and words, as Alpine draws them.
 */
export interface RecurrenceProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'>, RecurrenceSettingsProps {
    /** An RRULE, with or without its `RRULE:` prefix (x-model or wire:model). */
    value?: string | null;
    /** The value to start with, without `value`. */
    defaultValue?: string | null;
    /** The rule, each time the editor changes it. */
    onChange?: (value: string) => void;
}

interface PressProps {
    pressed: boolean;
    className: string;
    /** The classes it takes once pressed. */
    selected?: string;
    onPress: () => void;
    label?: string;
    children: ReactNode;
}

function Press({ pressed, className, selected, onPress, label, children }: PressProps) {
    return (
        <button type="button" className={cx(className, pressed && selected)} aria-label={label} aria-pressed={pressed} onClick={onPress}>
            {children}
        </button>
    );
}

function Stepper({ className, words, value, least, step }: { className: string; words: { fewer: string; more: string }; value: number | null; least: boolean; step: (delta: number) => void }) {
    return (
        <div className={className}>
            <button type="button" aria-label={words.fewer} onClick={() => step(-1)} disabled={least}>
                −
            </button>
            <span aria-live="polite">{value}</span>
            <button type="button" aria-label={words.more} onClick={() => step(1)}>
                +
            </button>
        </div>
    );
}

function Menu({ className, label, value, onPick, options }: { className: string; label: string; value: number | undefined; onPick: (value: number) => void; options: Array<[number, string]> }) {
    return (
        <select className={className} aria-label={label} value={value} onChange={(event) => onPick(Number(event.target.value))}>
            {options.map(([option, text]) => (
                <option key={option} value={option}>
                    {text}
                </option>
            ))}
        </select>
    );
}

const DAYS = /*#__PURE__*/ Array.from({ length: 31 }, (_, index) => [index + 1, String(index + 1)] as [number, string]);

export const Recurrence = forwardRef<HTMLDivElement, RecurrenceProps>(function Recurrence(
    {
        value, defaultValue, onChange, className, style,
        name, start, frequencies, natural, suggestions, time, ends, optional, preview, summary, showRule, maxInterval, hourCycle, locale, disabled, size, rounded, invalid,
        ...rest
    },
    ref,
) {
    const { config, t, locale: language } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const settings = recurrenceSettings(
        { name, start, frequencies, natural, suggestions, time, ends, optional, preview, summary, showRule, maxInterval, hourCycle, locale, disabled, size, rounded, invalid },
        config,
        t,
        language,
    );
    const now = useRef(settings);
    now.current = settings;
    const handlers = useRef({ onChange });
    handlers.current = { onChange };
    const live = useRef(false);
    const [ready, setReady] = useState(false);
    const ids = recurrenceIds(useId());
    const [engine] = useState<RecurrenceEngine>(() =>
        createRecurrence(
            {
                render: () => live.current && redraw(),
                changed: (next) => handlers.current.onChange?.(next),
            },
            () => now.current,
            value !== undefined ? value : (defaultValue ?? ''),
        ),
    );

    useIsomorphicLayoutEffect(() => {
        live.current = true;
        engine.attach();
        setReady(true);

        return () => void (live.current = false);
    }, []);

    // The app's value, when it changes; another start, over which the rule is read again.
    const given = useRef({ value, start: settings.start });
    useIsomorphicLayoutEffect(() => {
        const before = given.current;
        given.current = { value, start: settings.start };
        if (before.start !== settings.start) engine.restart();
        if (before.value !== value && value !== undefined) engine.setValue(value);
    }, [value, settings.start]);

    // The end date held, picked again: no change to the picker, but it chooses the end all the same.
    const end = useRef<HTMLDivElement>(null);
    useIsomorphicLayoutEffect(() => {
        const box = end.current;
        const picked = (event: Event) => engine.setUntil((event as CustomEvent<{ date: string }>).detail.date);
        box?.addEventListener('date-selected', picked);

        return () => box?.removeEventListener('date-selected', picked);
    }, [settings.ends]);

    const { words, classes } = settings;
    const view = engine.view();
    const { rule, active } = view;
    /** Its text once mounted: the server's day and words may not be the browser's. */
    const said = (text: string) => (ready ? text : '');
    const press = (on: boolean) => ready && on;
    const pick = (chosen: number) => (ready ? chosen : undefined);

    return (
        <div
            {...rest}
            ref={ref}
            className={cx(classes.root, className)}
            style={{ '--nk-recurrence-radius': settings.radius, ...style } as CSSProperties}
            data-slot="recurrence"
            data-disabled={settings.disabled ? '' : undefined}
            data-invalid={settings.invalid ? '' : undefined}
        >
            <div className={classes.body} {...(settings.disabled ? INERT : {})}>
                <div className="nk-recurrence-editor">
                    {settings.natural ? (
                        <div className="nk-recurrence-natural">
                            <label className={classes.search}>
                                <svg className="nk-recurrence-search-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M13.5 6.5A5.5 5.5 0 1 0 12 11M13.5 3v3.5H10" />
                                </svg>
                                <span className="sr-only">{words.naturalLabel}</span>
                                <input
                                    type="text"
                                    autoComplete="off"
                                    spellCheck={false}
                                    value={engine.state.text}
                                    onChange={(event) => engine.write(event.target.value)}
                                    onKeyDown={(event) => {
                                        if (event.key === 'Enter') {
                                            event.preventDefault();
                                            engine.applyWords();
                                        } else if (event.key === 'Escape') {
                                            event.stopPropagation();
                                            engine.write('');
                                        }
                                    }}
                                    placeholder={words.naturalPlaceholder}
                                    aria-describedby={ids.hint}
                                />
                            </label>
                            <div className="nk-recurrence-hint" id={ids.hint} aria-live="polite">
                                {settings.suggestions.length > 0 ? (
                                    <div className="nk-recurrence-suggestions" style={shown(!view.typed)}>
                                        {settings.suggestions.map((suggestion, index) => (
                                            <button key={index} type="button" className={classes.chip} onClick={() => engine.suggest(suggestion)}>
                                                {suggestion}
                                            </button>
                                        ))}
                                    </div>
                                ) : null}
                                <div className="nk-recurrence-understood" style={shown(view.typed && view.understood)}>
                                    <button type="button" className={classes.apply} onClick={engine.applyWords}>
                                        {words.apply}
                                    </button>
                                    <span>{view.words}</span>
                                </div>
                                <p className="nk-recurrence-unknown" style={shown(view.typed && !view.understood)}>
                                    {words.unknown}
                                </p>
                            </div>
                        </div>
                    ) : null}

                    <div className="nk-recurrence-row">
                        <span className="nk-recurrence-label" id={ids.repeat}>
                            {words.repeat}
                        </span>
                        <div className={classes.segmented} role="group" aria-labelledby={ids.repeat}>
                            {settings.optional ? (
                                <Press className={classes.control} pressed={press(!active)} onPress={engine.setNone}>
                                    {words.none}
                                </Press>
                            ) : null}
                            {settings.frequencies.map((frequency) => (
                                <Press key={frequency} className={classes.control} pressed={press(active && rule.freq === frequency)} onPress={() => engine.setFrequency(frequency)}>
                                    {words.frequencies[frequency]}
                                </Press>
                            ))}
                        </div>
                    </div>

                    <div className="nk-recurrence-rows" style={shown(active)}>
                        <div className="nk-recurrence-row">
                            <span className="nk-recurrence-label">{said(view.every)}</span>
                            <div className="nk-recurrence-inline">
                                <Stepper className={classes.stepper} words={words} value={pick(rule.interval) ?? null} least={ready && rule.interval <= 1} step={engine.stepInterval} />
                                <span className="nk-recurrence-muted">{said(view.unit)}</span>
                            </div>
                        </div>

                        {settings.frequencies.includes('weekly') ? (
                            <div className="nk-recurrence-row" style={shown(rule.freq === 'weekly')}>
                                <span className="nk-recurrence-label" id={ids.days}>
                                    {words.days}
                                </span>
                                <div className="nk-recurrence-days" role="group" aria-labelledby={ids.days}>
                                    {settings.weekdays.map(({ day, long, short }) => (
                                        <Press key={day} className={classes.day} selected={classes.selected} label={long} pressed={press(rule.days.includes(day))} onPress={() => engine.toggleDay(day)}>
                                            {short}
                                        </Press>
                                    ))}
                                </div>
                            </div>
                        ) : null}

                        {settings.frequencies.includes('monthly') ? (
                            <div className="nk-recurrence-row" style={shown(rule.freq === 'monthly')}>
                                <span className="nk-recurrence-label">{words.monthDay}</span>
                                <div className="nk-recurrence-options">
                                    <div className="nk-recurrence-inline">
                                        <Press className={classes.pill} selected={classes.selected} pressed={press(rule.monthMode === 'day')} onPress={() => engine.setMonthMode('day')}>
                                            {words.onThe}
                                        </Press>
                                        <Menu className={classes.select} label={words.monthDay} value={pick(rule.monthDay)} onPick={engine.setMonthDay} options={[...DAYS, [-1, words.lastDay]]} />
                                    </div>
                                    <div className="nk-recurrence-inline">
                                        <Press className={classes.pill} selected={classes.selected} pressed={press(rule.monthMode === 'nth')} onPress={() => engine.setMonthMode('nth')}>
                                            {words.onThe}
                                        </Press>
                                        <Menu className={classes.select} label={words.rank} value={pick(rule.nth)} onPick={engine.setNth} options={words.ranks} />
                                        <Menu className={classes.select} label={words.weekday} value={pick(rule.nthDay)} onPick={engine.setNthDay} options={settings.weekdays.map(({ day, long }) => [day, long])} />
                                    </div>
                                </div>
                            </div>
                        ) : null}

                        {settings.frequencies.includes('yearly') ? (
                            <div className="nk-recurrence-row" style={shown(rule.freq === 'yearly')}>
                                <span className="nk-recurrence-label">{words.date}</span>
                                <div className="nk-recurrence-inline">
                                    <Menu className={classes.select} label={words.day} value={pick(rule.yearDay)} onPick={engine.setYearDay} options={DAYS} />
                                    <Menu className={classes.select} label={words.month} value={pick(rule.month)} onPick={engine.setMonth} options={settings.months.map((month, index) => [index + 1, month])} />
                                </div>
                            </div>
                        ) : null}

                        {settings.time ? (
                            <div className="nk-recurrence-row">
                                <span className="nk-recurrence-label">{words.time}</span>
                                <div className="nk-recurrence-picker">
                                    <TimePicker
                                        value={rule.time}
                                        onChange={(next) => engine.setTime(next as string | null)}
                                        locale={settings.locale}
                                        hourCycle={settings.hourCycle}
                                        size={settings.picker.size as TimePickerProps['size']}
                                        rounded={settings.picker.rounded as TimePickerProps['rounded']}
                                    />
                                </div>
                            </div>
                        ) : null}

                        {settings.ends ? (
                            <div className="nk-recurrence-row">
                                <span className="nk-recurrence-label" id={ids.ends}>
                                    {words.ends}
                                </span>
                                <div className="nk-recurrence-options" role="group" aria-labelledby={ids.ends}>
                                    <div className="nk-recurrence-inline">
                                        <Press className={classes.pill} selected={classes.selected} pressed={press(rule.end === 'never')} onPress={() => engine.setEnd('never')}>
                                            {words.never}
                                        </Press>
                                    </div>
                                    <div className="nk-recurrence-inline" data-idle={press(rule.end !== 'until') ? 'true' : undefined}>
                                        <Press className={classes.pill} selected={classes.selected} pressed={press(rule.end === 'until')} onPress={() => engine.setEnd('until')}>
                                            {words.on}
                                        </Press>
                                        <div ref={end} className="nk-recurrence-picker nk-recurrence-until">
                                            <DatePicker
                                                value={rule.until}
                                                onChange={(next) => engine.setUntil(next as string | null)}
                                                locale={settings.locale}
                                                firstDayOfWeek={settings.weekStart}
                                                minDate={engine.startDate()}
                                                placeholder={words.untilPlaceholder}
                                            />
                                        </div>
                                    </div>
                                    <div className="nk-recurrence-inline" data-idle={press(rule.end !== 'count') ? 'true' : undefined}>
                                        <Press className={classes.pill} selected={classes.selected} pressed={press(rule.end === 'count')} onPress={() => engine.setEnd('count')}>
                                            {words.after}
                                        </Press>
                                        <Stepper className={classes.stepper} words={words} value={pick(rule.count) ?? null} least={ready && rule.count <= 1} step={engine.stepCount} />
                                        <span className="nk-recurrence-muted">{words.times}</span>
                                    </div>
                                </div>
                            </div>
                        ) : null}
                    </div>
                </div>

                {settings.hasAside ? (
                    <div className="nk-recurrence-aside">
                        {settings.summary ? (
                            <div className="nk-recurrence-block">
                                <span className="nk-recurrence-caption">{words.summary}</span>
                                <p className="nk-recurrence-summary" aria-live="polite">
                                    {said(view.summary)}
                                </p>
                            </div>
                        ) : null}

                        {settings.preview > 0 ? (
                            <div className="nk-recurrence-block" style={shown(active)}>
                                <span className="nk-recurrence-caption">{words.next}</span>
                                <ol className="nk-recurrence-dates">
                                    {(ready ? view.upcoming : []).map((item) => (
                                        <li key={item.key}>
                                            <span className="nk-recurrence-weekday">{item.weekday}</span>
                                            <span className="nk-recurrence-date">{item.date}</span>
                                            <span className="nk-recurrence-time">{item.time}</span>
                                        </li>
                                    ))}
                                </ol>
                                <p className="nk-recurrence-muted" style={shown(ready && view.upcoming.length === 0)}>
                                    {words.noDates}
                                </p>
                            </div>
                        ) : null}

                        {settings.showRule ? (
                            <div className="nk-recurrence-block" style={shown(active)}>
                                <span className="nk-recurrence-caption">{words.rule}</span>
                                <code className="nk-recurrence-code">{said(view.rrule)}</code>
                            </div>
                        ) : null}
                    </div>
                ) : null}

                {settings.name !== null ? <input type="hidden" name={settings.name} value={engine.state.value ?? ''} /> : null}
            </div>
        </div>
    );
});
