import { forwardRef, useReducer, useRef, useState, type HTMLAttributes } from 'react';
import { componentDefault, roundedClass } from '@neura-kit/tokens';
import { ringDays, ringMetrics, ringPhrases, ringsMachine, type RingDay, type RingMetric } from '../../shared/src/rings';
import { cx, prefersReducedMotion } from '../../shared/src/utils';
import { useNeuraKit } from './provider';
import { mergeRefs, useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::activity-rings> in React, drawn as its Blade view draws it and run as its Alpine
 * script runs it (shared/src/rings.ts): the legend, the days and the figures once in the page.
 */

export interface ActivityRingsDayDetail {
    day: string;
}

export interface ActivityRingsFocusDetail {
    metric: string | null;
}

export interface ActivityRingsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
    /** Up to four goals: `id`, `label`, `unit`, `goal`, `color` (a colour name, or any CSS colour). */
    metrics?: Array<Partial<RingMetric> & { id: string }>;
    /** The days: `id`, `label`, `short` and `values` (by goal id). */
    days?: Array<Partial<RingDay> & { id: string }>;
    /** The day shown first; the last by default. Read once, as the view reads it. */
    day?: string | null;
    /** The goal shown first, the others dimmed. Read once. */
    focused?: string | null;
    /** The svg's name, before its goals. Read once. */
    label?: string;
    /** A day chosen; also sent as an `activity-rings-day` event, as the Blade view does. */
    onDayChange?: (detail: ActivityRingsDayDetail) => void;
    /** A goal focused or let go; also sent as an `activity-rings-focus` event. */
    onFocusChange?: (detail: ActivityRingsFocusDetail) => void;
}

export const ActivityRings = forwardRef<HTMLDivElement, ActivityRingsProps>(function ActivityRings(
    { metrics = [], days = [], day = null, focused = null, label = 'Activity', onDayChange, onFocusChange, className, ...rest },
    ref,
) {
    const { t, config } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const live = useRef(false);
    const root = useRef<HTMLDivElement>(null);
    const face = useRef<SVGGElement>(null);
    const handlers = useRef({ onDayChange, onFocusChange });
    handlers.current = { onDayChange, onFocusChange };
    const [ready, setReady] = useState(false);
    const [machine] = useState(() =>
        ringsMachine(
            { metrics: ringMetrics(metrics), days: ringDays(days), day, focused, label: String(label ?? ''), phrases: ringPhrases(t) },
            {
                face: () => face.current,
                root: () => root.current,
                reduced: prefersReducedMotion,
                emit(name, detail) {
                    root.current?.dispatchEvent(new CustomEvent(name, { detail, bubbles: true }));
                    if (name === 'activity-rings-day') handlers.current.onDayChange?.(detail as never);
                    else handlers.current.onFocusChange?.(detail as never);
                },
            },
            () => live.current && redraw(),
        ),
    );
    useIsomorphicLayoutEffect(() => {
        live.current = true;
        setReady(true);
        return () => {
            live.current = false;
            machine.stop();
        };
    }, []);
    // The script's init(), once the legend and the days are drawn.
    useIsomorphicLayoutEffect(() => {
        if (ready) machine.start();
    }, [ready]);
    useIsomorphicLayoutEffect(() => machine.drawn());
    // New goals or days, only when they are new: the same ones drawn again change nothing.
    const given = useRef(JSON.stringify([metrics, days]));
    useIsomorphicLayoutEffect(() => {
        const text = JSON.stringify([metrics, days]);
        if (given.current === text) return;
        given.current = text;
        machine.setData(ringMetrics(metrics), ringDays(days));
    }, [metrics, days]);
    const rounded = roundedClass(componentDefault('activity-rings', 'rounded', config) as never, config);

    return (
        <div {...rest} ref={mergeRefs(ref, root)} className={cx('nk-rings', className)}>
            <div className="nk-rings-body">
                <div className="nk-rings-stage">
                    <svg className="nk-rings-svg" viewBox="0 0 220 220" role="img" aria-label={ready ? machine.settledLabel() : undefined}>
                        <g data-rings="" ref={face} />
                    </svg>
                    <div className="nk-rings-center" aria-hidden="true">
                        <p className="nk-rings-score">{ready ? `${machine.centerPercent()}%` : null}</p>
                        <p className="nk-rings-of">{ready ? machine.phrases.ofGoals : null}</p>
                    </div>
                </div>

                <div className="nk-rings-legend">
                    {ready
                        ? machine.metrics.map((metric, index) => (
                              <button
                                  key={metric.id}
                                  type="button"
                                  className={cx('nk-rings-row', rounded, machine.isDim(metric.id) && 'is-dim')}
                                  aria-pressed={machine.focusedId === metric.id ? 'true' : 'false'}
                                  aria-label={machine.spoken(metric, index)}
                                  onClick={() => machine.toggleFocus(metric.id)}
                                  onMouseEnter={() => machine.hover(metric.id)}
                                  onMouseLeave={() => machine.hover(null)}
                              >
                                  <span className="nk-rings-swatch" style={{ background: machine.colorOf(metric, index) }} />
                                  <span className="nk-rings-name">{metric.label}</span>
                                  <span className="nk-rings-pct">{`${machine.percentOf(index)}%`}</span>
                                  <span className="nk-rings-meta">{machine.amountLabel(metric, index)}</span>
                              </button>
                          ))
                        : null}
                </div>
            </div>

            <div className="nk-rings-week" role="radiogroup" aria-label={t('activityRingsWeek')} onKeyDown={(event) => machine.onWeekKey(event)}>
                {ready
                    ? machine.days.map((item) => (
                          <button
                              key={item.id}
                              type="button"
                              className={cx('nk-rings-day', rounded)}
                              role="radio"
                              data-day=""
                              aria-checked={item.id === machine.dayId ? 'true' : 'false'}
                              tabIndex={item.id === machine.dayId ? 0 : -1}
                              aria-label={item.label}
                              onClick={() => machine.selectDay(item.id)}
                          >
                              <span>{item.short}</span>
                          </button>
                      ))
                    : null}
            </div>

            <p className="nk-rings-caption">{ready ? machine.caption() : null}</p>
            <p className="nk-rings-status" role="status">
                {machine.announcement}
            </p>
        </div>
    );
});
