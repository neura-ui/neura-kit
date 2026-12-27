import { forwardRef, useReducer, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { anchor } from '../../shared/src/anchor';
import { menuClass } from '../../shared/src/presence';
import {
    TIME_COLUMNS_HEAD_CLASS,
    TIME_COLUMNS_ICON_CLASS,
    TIME_COLUMNS_LABEL_CLASS,
    TIME_COLUMNS_LISTS_CLASS,
    TIME_COLUMNS_ROOT_CLASS,
    TIME_COLUMNS_SHOWN_CLASS,
    TIME_PICKER_FIELD_BOX_CLASS,
    TIME_PICKER_PANEL_CLASS,
    TIME_PICKER_ROOT_CLASS,
    TIME_PICKER_ROWS_CLASS,
    TIME_PICKER_ROW_CLASS,
    createTimeColumns,
    createTimePicker,
    timeColumnsSettings,
    timeOptionClass,
    timePickerEmpty,
    timePickerSettings,
    type TimeBounds,
    type TimeColumnsEngine,
    type TimeKind,
    type TimeOption,
    type TimePickerEngine,
    type TimePickerSettingsProps,
    type TimePickerValue,
    type TimeRow,
} from '../../shared/src/time-picker';
import { cx } from '../../shared/src/utils';
import { Button } from './button';
import { OutlineIcon, PlusMiniIcon, XMarkIcon } from './icons';
import { Input } from './input';
import { useMenuPresence } from './presence';
import { useNeuraKit } from './provider';
import { mergeRefs, useIsomorphicLayoutEffect } from './utils';

export type { TimeBounds, TimePickerValue, TimeSlot } from '../../shared/src/time-picker';

const HIDDEN: CSSProperties = { display: 'none' };
const json = (value: unknown) => JSON.stringify(value);

/**
 * <neura::time-picker.columns> in React, drawn as its Blade view draws it and run as its
 * inline Alpine runs it (shared/src/time-picker.ts): an hour list, a minute list and, on a
 * 12-hour clock, AM / PM, that pick a 24-hour HH:mm, kept inside `bounds`. The lists are
 * drawn once mounted, in the browser's own words for the time, as Alpine draws them.
 */
export interface TimePickerColumnsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'onSelect' | 'defaultValue'> {
    /** The time, HH:mm (x-model); its changes from outside bring the selection into view. */
    value?: string | null;
    /** The time to start with, without `value`. */
    defaultValue?: string | null;
    /** A pick that changes the time. */
    onChange?: (time: string) => void;
    /** Every pick, the same time again included: the view's `time-selected`, also sent from the root. */
    onSelect?: (time: string) => void;
    /** The earliest and latest HH:mm. */
    bounds?: TimeBounds | null;
    disabled?: boolean;
    /** 12 or 24; the locale's without it. */
    hourCycle?: number | string | null;
    /** 1, 5, 10, 15 or 30 (5 otherwise). */
    minuteStep?: number | string | null;
    locale?: string;
    /** Written over the lists, in place of the clock. */
    label?: string | null;
    size?: 'sm' | 'md' | 'lg' | (string & {}) | null;
}

export const TimePickerColumns = forwardRef<HTMLDivElement, TimePickerColumnsProps & { contained?: boolean }>(function TimePickerColumns(
    { value, defaultValue, onChange, onSelect, bounds = null, disabled = false, hourCycle = null, minuteStep = 5, locale = 'en', label = null, size = null, contained = false, className, ...rest },
    ref,
) {
    const { config, t } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const look = timeColumnsSettings({ hourCycle, minuteStep, locale, label, size }, config, t);
    const now = useRef({ look, bounds, disabled });
    now.current = { look, bounds, disabled };
    const handlers = useRef({ onChange, onSelect });
    handlers.current = { onChange, onSelect };
    const live = useRef(false);
    const [ready, setReady] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const [engine] = useState<TimeColumnsEngine>(() =>
        createTimeColumns(
            {
                root: () => root.current,
                render: () => live.current && redraw(),
                selected(time) {
                    if (!contained) root.current?.dispatchEvent(new CustomEvent('time-selected', { detail: { time }, bubbles: true, composed: true, cancelable: true }));
                    handlers.current.onSelect?.(time);
                },
                changed: (time) => handlers.current.onChange?.(time),
            },
            {
                cycle: () => now.current.look.cycle,
                step: () => now.current.look.step,
                locale: () => now.current.look.locale,
                bounds: () => now.current.bounds,
                disabled: () => now.current.disabled,
            },
            (value !== undefined ? value : defaultValue) ?? '',
        ),
    );

    useIsomorphicLayoutEffect(() => {
        live.current = true;
        engine.attach();
        setReady(true);

        return () => {
            live.current = false;
            engine.destroy();
        };
    }, []);

    // Another clock or language, once drawn.
    const clock = useRef([look.cycle, look.locale]);
    useIsomorphicLayoutEffect(() => {
        if (clock.current[0] === look.cycle && clock.current[1] === look.locale) return;
        clock.current = [look.cycle, look.locale];
        engine.refresh();
    }, [look.cycle, look.locale]);

    // The app's time (or the picker's row), when it changes.
    useIsomorphicLayoutEffect(() => {
        if (value !== undefined) engine.setTime(value ?? '');
    }, [value]);

    // A $nextTick asked for, once drawn.
    useIsomorphicLayoutEffect(() => engine.rendered());

    const model = ready ? engine.model() : null;
    const list = (kind: TimeKind, labelText: string, options: TimeOption[] | null) => (
        <div role="listbox" aria-label={labelText} className={look.column} onKeyDown={(event: ReactKeyboardEvent<HTMLDivElement>) => engine.keydown(event.nativeEvent, kind, event.currentTarget)}>
            {(options ?? []).map((option) => (
                <button
                    key={option.value}
                    type="button"
                    role="option"
                    className={timeOptionClass(look.option, look.selected, option)}
                    aria-selected={option.selected ? 'true' : 'false'}
                    disabled={disabled || option.disabled}
                    tabIndex={option.tabindex}
                    onClick={() => engine.pick(kind, option.value)}
                >
                    {option.label}
                </button>
            ))}
        </div>
    );

    return (
        <div {...rest} ref={mergeRefs(ref, root)} className={cx(TIME_COLUMNS_ROOT_CLASS, className)} role="group" aria-label={look.labels.time} data-slot="time-columns">
            {/* Lines up with the calendar's month caption */}
            <div className={TIME_COLUMNS_HEAD_CLASS}>
                {look.label !== null ? <span className={TIME_COLUMNS_LABEL_CLASS}>{look.label}</span> : <OutlineIcon name="clock" className={TIME_COLUMNS_ICON_CLASS} data-slot="icon" />}
                <span className={TIME_COLUMNS_SHOWN_CLASS}>{model ? model.shown || '--:--' : ''}</span>
            </div>

            {/* A 0px basis: the columns fill the calendar's height without adding to it */}
            <div className={TIME_COLUMNS_LISTS_CLASS}>
                {list('hour', look.labels.hour, model?.hours ?? null)}
                {list('minute', look.labels.minute, model?.minutes ?? null)}
                {ready && engine.state.cycle === 12 ? list('period', look.labels.period, model?.periods ?? null) : null}
            </div>
        </div>
    );
});

/**
 * <neura::time-picker> in React, drawn as its Blade view draws it and run as its inline Alpine
 * runs it (shared/src/time-picker.ts): a time, a From – To range (`range`), or several of
 * either (`multiple`), each a read-only field that opens the time columns under it. Times are
 * 24-hour HH:mm whatever the clock shown; `onChange` hears the value each time a pick changes
 * it. The rows are drawn once mounted, in the browser's own words for the time, as Alpine
 * draws them.
 */
export interface TimePickerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue' | 'placeholder'>, TimePickerSettingsProps {
    /** '09:00'; { start, end }; ['08:00', '20:00']; [{ start, end }, …] (x-model or wire:model). */
    value?: TimePickerValue;
    /** The value to start with, without `value`. */
    defaultValue?: TimePickerValue;
    /** A pick that changes the value. */
    onChange?: (value: TimePickerValue) => void;
}

export const TimePicker = forwardRef<HTMLDivElement, TimePickerProps>(function TimePicker(
    { value, defaultValue, onChange, name, placeholder, disabled, locale, hourCycle, minuteStep, min, max, range, multiple, addLabel, size, rounded, shadow, invalid, className, ...rest },
    ref,
) {
    const { config, t } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const settings = timePickerSettings({ name, placeholder, disabled, locale, hourCycle, minuteStep, min, max, range, multiple, addLabel, size, rounded, shadow, invalid }, config, t);
    const now = useRef({ settings, min, max });
    now.current = { settings, min, max };
    const handlers = useRef({ onChange });
    handlers.current = { onChange };
    const live = useRef(false);
    const [ready, setReady] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const controlled = value !== undefined;
    const [engine] = useState<TimePickerEngine>(() => {
        const given = controlled ? value : defaultValue;
        return createTimePicker(
            {
                render: () => live.current && redraw(),
                changed: (next) => handlers.current.onChange?.(next),
                root: () => root.current,
            },
            {
                range: () => now.current.settings.range,
                multiple: () => now.current.settings.multiple,
                locked: () => now.current.settings.disabled,
                locale: () => now.current.settings.locale,
                cycle: () => now.current.settings.cycle,
                min: () => now.current.min,
                max: () => now.current.max,
            },
            given === undefined ? timePickerEmpty(settings.range, settings.multiple) : given,
        );
    });

    useIsomorphicLayoutEffect(() => {
        live.current = true;
        engine.attach();
        setReady(true);

        return () => {
            live.current = false;
            engine.destroy();
        };
    }, []);

    // The app's value, when it changes: as the view's $watch. Compared by what it holds, so a
    // literal written in the render is not a change.
    const given = useRef(json(value));
    useIsomorphicLayoutEffect(() => {
        const next = json(value);
        if (given.current === next) return;
        given.current = next;
        if (controlled) engine.setValue(value);
    }, [value]);

    const state = engine.state;
    const first = state.rows[0];

    return (
        <div {...rest} ref={mergeRefs(ref, root)} className={cx(TIME_PICKER_ROOT_CLASS, className)} data-slot="time-picker"
            onKeyDown={(event) => {
                rest.onKeyDown?.(event);
                if (event.key === 'Escape') engine.escape();
            }}
        >
            {settings.name !== null ? (
                settings.multiple ? (
                    ready ? (
                        engine.posted().map((row, index) => (
                            <div key={row.id} hidden>
                                {settings.range ? (
                                    <>
                                        <input type="hidden" name={`${settings.name}[${index}][start]`} value={row.start} />
                                        <input type="hidden" name={`${settings.name}[${index}][end]`} value={row.end} />
                                    </>
                                ) : (
                                    <input type="hidden" name={`${settings.name}[]`} value={row.start} />
                                )}
                            </div>
                        ))
                    ) : null
                ) : settings.range ? (
                    <>
                        <input type="hidden" name={`${settings.name}[start]`} value={first?.start ?? ''} />
                        <input type="hidden" name={`${settings.name}[end]`} value={first?.end ?? ''} />
                    </>
                ) : (
                    <input type="hidden" name={settings.name} value={first?.start ?? ''} />
                )
            ) : null}

            <div className={TIME_PICKER_ROWS_CLASS}>
                {ready ? state.rows.map((row) => <TimePickerRow key={row.id} engine={engine} row={row} open={state.editing === row.id} settings={settings} />) : null}

                {settings.multiple ? (
                    <div>
                        <Button type="button" variant="ghost" size="sm" icon={<PlusMiniIcon />} onClick={() => engine.add()} disabled={settings.disabled}>
                            {settings.addLabel}
                        </Button>
                    </div>
                ) : null}
            </div>
        </div>
    );
});

type Settings = ReturnType<typeof timePickerSettings>;

/** A row: its field, and the columns under it, placed and shown as x-anchor and x-show do. */
function TimePickerRow({ engine, row, open, settings }: { engine: TimePickerEngine; row: TimeRow; open: boolean; settings: Settings }) {
    const box = useRef<HTMLDivElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    const { mounted, stage } = useMenuPresence(open, panel);

    // x-anchor.bottom-start.offset.8="$el.previousElementSibling": below the field, or above.
    useIsomorphicLayoutEffect(() => (box.current && panel.current ? anchor(box.current, panel.current, { placement: 'bottom-start', offset: 8 }) : undefined), []);

    const columns = (part: 'start' | 'end', label: string | null) => (
        <TimePickerColumns
            contained
            value={part === 'start' ? row.start : row.end}
            bounds={engine.boundsFor(row, part)}
            disabled={settings.disabled}
            onSelect={(time) => (part === 'start' ? engine.pickStart(row, time) : engine.pickEnd(row, time))}
            label={label}
            hourCycle={settings.cycle}
            minuteStep={settings.minuteStep}
            locale={settings.locale}
            size={settings.size}
        />
    );

    return (
        <div className={TIME_PICKER_ROW_CLASS} data-slot="time-picker-row">
            <div ref={box} className={TIME_PICKER_FIELD_BOX_CLASS}>
                <Input
                    name=""
                    readOnly
                    value={engine.describe(row)}
                    onClick={() => engine.open(row)}
                    onKeyDown={(event) => {
                        if (event.key !== 'Enter' && event.key !== 'ArrowDown') return;
                        event.preventDefault();
                        engine.open(row);
                    }}
                    placeholder={settings.placeholder}
                    disabled={settings.disabled}
                    invalid={settings.invalid}
                    size={settings.sizes.field}
                    rounded={settings.rounded ?? undefined}
                    shadow={settings.shadow ?? undefined}
                    rightIcon={<OutlineIcon name="clock" />}
                    className="cursor-pointer"
                />
            </div>

            {/* Right after the field, so the open motion grows out of it */}
            <div ref={panel} className={menuClass(TIME_PICKER_PANEL_CLASS, stage)} data-side="bottom" data-align="start" style={mounted ? undefined : HIDDEN}>
                <div className={settings.box}>
                    <div className={settings.startList}>{columns('start', settings.range ? settings.fromLabel : null)}</div>
                    {settings.range ? <div className={settings.endList}>{columns('end', settings.toLabel)}</div> : null}
                </div>
            </div>

            {settings.multiple ? (
                <Button type="button" variant="ghost" size="sm" icon={<XMarkIcon />} onClick={() => engine.remove(row)} disabled={settings.disabled} aria-label={settings.removeLabel} />
            ) : null}
        </div>
    );
}
