import { forwardRef, useReducer, useRef, useState, type CSSProperties, type HTMLAttributes } from 'react';
import { anchor } from '../../shared/src/anchor';
import {
    DATE_PICKER_PANEL_CLASS,
    DATE_PICKER_ROOT_CLASS,
    createDatePicker,
    datePickerEmpty,
    datePickerSettings,
    type DatePickerEngine,
    type DatePickerSettingsProps,
    type DatePickerValue,
} from '../../shared/src/date-picker';
import { menuClass } from '../../shared/src/presence';
import { cx } from '../../shared/src/utils';
import { Calendar } from './calendar';
import { OutlineIcon } from './icons';
import { Input } from './input';
import { useMenuPresence } from './presence';
import { useNeuraKit } from './provider';
import { TimePickerColumns } from './time-picker';
import { mergeRefs, useIsomorphicLayoutEffect } from './utils';

export type { DatePickerValue } from '../../shared/src/date-picker';

const HIDDEN: CSSProperties = { display: 'none' };
const json = (value: unknown) => JSON.stringify(value);

/**
 * <neura::date-picker> in React, drawn as its Blade view draws it and run as its inline Alpine
 * runs it (shared/src/date-picker.ts): a read-only field that opens the calendar under it, for
 * one day, several (`multiple`) or a range (`range`), with the hours and minutes beside it with
 * `time`. Days are local YYYY-MM-DD strings, a day and its time one YYYY-MM-DDTHH:mm; `onChange`
 * hears the value each time a pick changes it. The field says it once mounted, in the browser's
 * own words, as Alpine writes it.
 */
export interface DatePickerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue' | 'placeholder'>, DatePickerSettingsProps {
    /** '2026-03-04', '2026-03-04T14:30' with `time`; { start, end } with `range`; ['2026-03-04', …] with `multiple` (x-model or wire:model). */
    value?: DatePickerValue;
    /** The value to start with, without `value`. */
    defaultValue?: DatePickerValue;
    /** A pick that changes the value. */
    onChange?: (value: DatePickerValue) => void;
}

export const DatePicker = forwardRef<HTMLDivElement, DatePickerProps>(function DatePicker(
    {
        value, defaultValue, onChange, className,
        name, placeholder, minDate, maxDate, disabled, disabledDates, locale, firstDayOfWeek, multiple, range, time, hourCycle, minuteStep, defaultTime, natural, naturalPlaceholder, invalid,
        ...rest
    },
    ref,
) {
    const { config, t } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const settings = datePickerSettings(
        { name, placeholder, minDate, maxDate, disabled, disabledDates, locale, firstDayOfWeek, multiple, range, time, hourCycle, minuteStep, defaultTime, natural, naturalPlaceholder, invalid },
        config,
        t,
    );
    const now = useRef(settings);
    now.current = settings;
    const handlers = useRef({ onChange });
    handlers.current = { onChange };
    const live = useRef(false);
    const [ready, setReady] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    const field = useRef<HTMLInputElement>(null);
    const tasks = useRef<Array<() => void>>([]);
    const [engine] = useState<DatePickerEngine>(() => {
        const given = value !== undefined ? value : defaultValue;

        return createDatePicker(
            {
                root: () => root.current,
                panel: () => panel.current,
                field: () => field.current,
                render: () => live.current && redraw(),
                later: (task) => void tasks.current.push(task),
                changed: (next) => handlers.current.onChange?.(next),
            },
            () => now.current,
            given === undefined ? datePickerEmpty(settings) : given,
        );
    });
    const { mounted, stage } = useMenuPresence(engine.state.open, panel);

    useIsomorphicLayoutEffect(() => {
        live.current = true;
        engine.attach();
        setReady(true);

        return () => {
            live.current = false;
            tasks.current = [];
            engine.destroy();
        };
    }, []);

    // What waits for everything to be drawn: the calendar's effects have run, it is in here.
    useIsomorphicLayoutEffect(() => {
        for (const task of tasks.current.splice(0)) task();
    });

    // x-anchor.bottom-start.offset.8="$el.previousElementSibling": below the field, or above.
    useIsomorphicLayoutEffect(() => {
        const box = panel.current?.previousElementSibling;

        return box && panel.current ? anchor(box, panel.current, { placement: 'bottom-start', offset: 8 }) : undefined;
    }, []);

    // The app's value, when it changes: compared by what it holds, so a literal written in the
    // render is not a change.
    const given = useRef(json(value));
    useIsomorphicLayoutEffect(() => {
        const next = json(value);
        if (given.current === next) return;
        given.current = next;
        if (value !== undefined) engine.setValue(value);
    }, [value]);

    const { state } = engine;

    return (
        <div
            {...rest}
            ref={mergeRefs(ref, root)}
            className={cx(DATE_PICKER_ROOT_CLASS, className)}
            onKeyDown={(event) => {
                rest.onKeyDown?.(event);
                if (event.key === 'Escape') engine.escape();
            }}
        >
            {settings.time && settings.name !== null ? <input type="hidden" name={settings.name} value={(state.value as string | null) ?? ''} /> : null}

            <Input
                ref={field}
                name=""
                readOnly
                value={ready ? engine.display() : ''}
                onClick={engine.toggle}
                onKeyDown={engine.fieldKey}
                placeholder={settings.placeholder}
                disabled={settings.disabled}
                rightIcon={<OutlineIcon name="calendar" />}
                className="cursor-pointer"
                invalid={settings.invalid}
            />

            <div ref={panel} className={menuClass(DATE_PICKER_PANEL_CLASS, stage)} data-side="bottom" data-align="start" style={mounted ? undefined : HIDDEN}>
                {settings.time ? (
                    <Calendar
                        {...settings.calendar}
                        value={state.date}
                        disabled={settings.disabled}
                        naturalTime
                        onSelect={engine.picked}
                        onTimeSelect={engine.timed}
                        aside={
                            <TimePickerColumns
                                value={state.time}
                                onSelect={engine.timed}
                                bounds={engine.timeBounds()}
                                disabled={settings.disabled}
                                hourCycle={settings.cycle}
                                minuteStep={settings.minuteStep}
                                locale={settings.locale}
                            />
                        }
                    />
                ) : (
                    <Calendar
                        {...settings.calendar}
                        name={settings.name}
                        value={state.value}
                        disabled={settings.disabled}
                        multiple={settings.multiple}
                        range={settings.range}
                        onChange={engine.hold}
                        onSelect={engine.picked}
                    />
                )}
            </div>
        </div>
    );
});
