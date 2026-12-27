import { forwardRef, memo, useMemo, useReducer, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import {
    TIME_GRID_CLASSES as at,
    TIME_GRID_CLEAR_ICON,
    createTimeGrid,
    timeGridFields,
    timeGridSettings,
    type TimeGridSettings,
    type TimeGridSettingsProps,
    type TimeGridValue,
} from '../../shared/src/time-grid';
import { cx } from '../../shared/src/utils';
import { Button } from './button';
import { useNeuraKit } from './provider';
import { mergeRefs, useIsomorphicLayoutEffect } from './utils';

export interface TimeGridProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue' | 'color'>, TimeGridSettingsProps {
    /** A form field name: hidden inputs hold the ranges, `slots[0][day]`, `slots[0][start]`… */
    name?: string;
    /** `[{ day: 'mon', start: '09:00', end: '12:00' }]`, or `{ mon: [{ start, end }] }`: either is read. */
    value?: TimeGridValue | null;
    defaultValue?: TimeGridValue | null;
    /** The slots after a stroke, a key, a heading or the clear button, in `format`'s shape. */
    onChange?: (value: TimeGridValue) => void;
    /** The value in view, nothing to press. */
    readOnly?: boolean;
    /** Shows the grid as invalid, as a validation error does in Blade. */
    invalid?: boolean;
}

/** The headings and the cells, drawn once: their state, their fill and the one in the tab order are the script's. */
const Cells = memo(function Cells({ settings }: { settings: TimeGridSettings }) {
    const { columns, hours, byRows, cellLabel } = settings;
    const cell = (ci: number, si: number) => (
        <div key={`${ci}.${si}`} role="gridcell" data-ci={ci} data-si={si} data-state="free" tabIndex={ci === 0 && si === 0 ? 0 : -1} aria-selected="false" aria-label={cellLabel(ci, si)} />
    );
    const day = (ci: number, role: string, className: string) => (
        <div key={ci} role={role} data-tg-column={ci} className={className} title={columns[ci].name}>
            {columns[ci].label}
        </div>
    );
    const hour = (si: number, role: string, className: string) => (
        <div key={si} role={role} data-tg-slot={si} className={className} title={hours[si].title}>
            {hours[si].text}
        </div>
    );
    const row = (key: string | number, children: ReactNode) => (
        <div key={key} role="row" className={at.row}>
            {children}
        </div>
    );
    const corner = <div key="corner" role="columnheader" className={at.corner} />;

    return byRows ? (
        <>
            {row('head', [corner, ...hours.map((_, si) => hour(si, 'columnheader', at.headAcross))])}
            {columns.map((_, ci) => row(ci, [day(ci, 'rowheader', at.head), hours.map((__, si) => cell(ci, si))]))}
        </>
    ) : (
        <>
            {row('head', [corner, ...columns.map((_, ci) => day(ci, 'columnheader', at.headAcross))])}
            {hours.map((_, si) => row(si, [hour(si, 'rowheader', at.head), columns.map((__, ci) => cell(ci, si))]))}
        </>
    );
});

/**
 * <neura::time-grid> in React: a week, or any list of columns, of time cells to fill by dragging,
 * with the keys (arrows, Shift and arrows, Space), a heading or a long press. Same markup and
 * classes as packages/laravel/resources/views/neura/time-grid/index.blade.php, and the same script runs it
 * (shared/src/time-grid.ts).
 *
 * `onChange` gets the slots, in the shape of `format`. Pass `value` to control them, or
 * `defaultValue`: a value is read when it changes. The server draws the cells empty, as Blade's
 * does; the slots are painted once mounted. Another layout (days, hours, step, levels…) starts
 * the grid again with its slots kept.
 */
export const TimeGrid = forwardRef<HTMLDivElement, TimeGridProps>(function TimeGrid(
    {
        name, value, defaultValue, onChange, readOnly, invalid,
        days, firstDay, start, end, step, orientation, selection, levels, disabled, hourCycle, locale, format, clearable, size, rounded, color,
        className, style, 'aria-label': label, 'aria-labelledby': labelledBy, ...rest
    },
    ref,
) {
    const kit = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const fresh = timeGridSettings(
        { name, readonly: readOnly, days, firstDay, start, end, step, orientation, selection, levels, disabled, hourCycle, locale, format, clearable, size, rounded, color },
        kit.config,
        kit.t,
    );
    // The script reads its settings once, when it starts: it starts again when they change.
    const settings = useMemo(() => fresh, [fresh.key]);
    const change = useRef(onChange);
    change.current = onChange;
    const root = useRef<HTMLDivElement>(null);
    const [grid] = useState(() => createTimeGrid({ render: redraw, changed: (next) => change.current?.(next) }, value !== undefined ? value : defaultValue, settings.levels[0].key));

    // The app's value, when it changes.
    const given = useRef(value);
    useIsomorphicLayoutEffect(() => {
        if (given.current === value) return;
        given.current = value;
        if (value !== undefined) grid.give(value);
    }, [value]);

    useIsomorphicLayoutEffect(() => {
        grid.attach(root.current as HTMLDivElement, settings);

        return grid.detach;
    }, [settings]);

    const { brush, status } = grid.state;
    const { words } = settings;

    return (
        <div {...rest} ref={mergeRefs(ref, root)} className={cx(at.root, className)} style={{ ...fresh.style, ...style } as CSSProperties} data-slot="time-grid" data-invalid={invalid ? '' : undefined}>
            <div className={at.body}>
                {fresh.showToolbar ? (
                    <div data-tg-toolbar="" className={at.toolbar}>
                        {settings.levels.length > 1 ? (
                            <div role="group" aria-label={words.level} className={at.levels}>
                                {settings.levels.map((level, index) => (
                                    <button key={level.key} type="button" data-tg-level={level.key} aria-pressed={brush === level.key} className={at.level} onClick={() => grid.setBrush(level.key)}>
                                        <span className={at.swatch} style={{ background: `var(--nk-tg-level-${index})` }} /> {level.label}
                                    </button>
                                ))}
                            </div>
                        ) : null}

                        <p data-tg-status="" aria-live="polite" className={at.status}>
                            {status}
                        </p>

                        {fresh.clearable ? (
                            <Button
                                variant="ghost"
                                size="sm"
                                icon={
                                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20" fill="currentColor">
                                        <path fillRule="evenodd" clipRule="evenodd" d={TIME_GRID_CLEAR_ICON} />
                                    </svg>
                                }
                                data-tg-clear="data-tg-clear"
                                onClick={() => grid.clear()}
                            >
                                {words.clear}
                            </Button>
                        ) : null}
                    </div>
                ) : null}

                <div className={fresh.frame}>
                    <div
                        key={settings.key}
                        role="grid"
                        aria-label={labelledBy ? undefined : label || words.grid}
                        aria-labelledby={labelledBy}
                        aria-multiselectable="true"
                        aria-readonly={settings.readonly ? 'true' : undefined}
                        aria-disabled={settings.locked ? 'true' : undefined}
                        data-tg-grid=""
                        data-orientation={settings.orientation}
                        className={fresh.grid}
                        style={{ gridTemplateColumns: settings.template }}
                    >
                        <Cells settings={settings} />
                    </div>
                </div>

                {timeGridFields(settings, grid.state.value).map((field) => (
                    <input key={field.name} type="hidden" name={field.name} value={field.value} />
                ))}
            </div>
        </div>
    );
});
