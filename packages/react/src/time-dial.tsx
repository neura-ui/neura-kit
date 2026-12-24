import { forwardRef, useReducer, useRef, useState, type CSSProperties, type HTMLAttributes } from 'react';
import { TIME_DIAL_MOON, TIME_DIAL_SUN, timeDialMachine, timeDialPhrases, timeDialSettings, type TimeDialCity, type TimeDialDetail } from '../../shared/src/time-dial';
import { cx } from '../../shared/src/utils';
import { useNeuraKit } from './provider';
import { mergeRefs, useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::time-dial> in React, drawn as its Blade view draws it and run as its Alpine script
 * runs it (shared/src/time-dial.ts): a 24 hour face to drag or step with the keys, up to five
 * cities around it, their office hours, and the time that suits most of them. Sends
 * `time-dial-change` and `time-dial-home` from its root, as the view does.
 */

export interface TimeDialProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'> {
    /** Up to five cities: `id`, `name`, `code`, `offset` (minutes from UTC). */
    cities?: Array<Partial<TimeDialCity> & { id: string }>;
    /** UTC minutes from midnight, as x-model gives it: the app's changes reach the dial. */
    value?: number | null;
    /** The value to start with, without `value`. */
    defaultValue?: number | string;
    /** The value changed. */
    onChange?: (value: number) => void;
    /** The home city chosen; also sent as a `time-dial-home` event. */
    onHomeChange?: (detail: TimeDialDetail) => void;
    /** The city whose time the dial shows; the first by default. Read once, as the view reads it. */
    homeId?: string | null;
    min?: number | string | null;
    max?: number | string | null;
    /** The reference day's weekday, 0 for Sunday. */
    weekday?: number | string;
    hourCycle?: 12 | 24 | '12' | '24';
    /** Office hours, in local minutes: [start, end]. */
    workingHours?: [number, number];
    label?: string;
    /** The hidden input's name. */
    name?: string;
}

const pinStyle = (style: string): CSSProperties => Object.fromEntries(style.split(';').filter(Boolean).map((part) => part.split(':'))) as CSSProperties;
const HIDDEN: CSSProperties = { display: 'none' };

export const TimeDial = forwardRef<HTMLDivElement, TimeDialProps>(function TimeDial(
    { cities = [], value, defaultValue, onChange, onHomeChange, homeId = null, min = null, max = null, weekday = 1, hourCycle = 12, workingHours = [540, 1080], label = 'Time', name, className, ...rest },
    ref,
) {
    const { t, config } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const live = useRef(false);
    // The weekday is written in the browser's language: drawn once mounted, as Alpine draws it.
    const [ready, setReady] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const dial = useRef<HTMLDivElement>(null);
    const handlers = useRef({ onChange, onHomeChange });
    handlers.current = { onChange, onHomeChange };
    const settings = timeDialSettings({ cities, value: value ?? defaultValue ?? null, homeId, min, max, weekday, hourCycle, workingHours, label }, timeDialPhrases(t), config);
    const [machine] = useState(() =>
        timeDialMachine(
            settings.machine,
            {
                dial: () => dial.current,
                emit(event, detail) {
                    root.current?.dispatchEvent(new CustomEvent(event, { detail, bubbles: true, composed: true, cancelable: true }));
                    if (event === 'time-dial-home') handlers.current.onHomeChange?.(detail);
                },
                changed: (next) => handlers.current.onChange?.(next),
            },
            () => live.current && redraw(),
        ),
    );
    // New cities, limits, hours and words reach the dial; its value is its own, or the app's.
    machine.configure(settings.machine);
    useIsomorphicLayoutEffect(() => {
        live.current = true;
        setReady(true);
        // x-on:selectstart.prevent, which React has no prop for.
        const stage = dial.current;
        const stop = (event: Event) => event.preventDefault();
        stage?.addEventListener('selectstart', stop);
        return () => {
            live.current = false;
            stage?.removeEventListener('selectstart', stop);
        };
    }, []);
    const given = useRef(value);
    useIsomorphicLayoutEffect(() => {
        if (given.current === value) return;
        given.current = value;
        machine.receive(value);
    }, [value]);

    const m = machine;
    const home = m.home;

    return (
        <div {...rest} ref={mergeRefs(ref, root)} className={cx('nk-time-dial', className, m.dragging && 'is-dragging')}>
            <div className="nk-time-dial-body">
                <div
                    ref={dial}
                    className="nk-dial-stage"
                    role="slider"
                    tabIndex={0}
                    aria-label={settings.label}
                    aria-valuemin={0}
                    aria-valuemax={1439}
                    aria-valuenow={m.homeMinutes}
                    aria-valuetext={m.valueText}
                    data-pointer-focus={m.pointerFocus ? 'true' : undefined}
                    onPointerDown={(event) => m.onPointerDown(event)}
                    onPointerMove={(event) => m.onPointerMove(event)}
                    onPointerUp={() => m.onPointerUp()}
                    onPointerCancel={() => m.onPointerUp()}
                    onKeyDown={(event) => m.onKey(event)}
                    onBlur={() => m.clearPointerFocus()}
                >
                    <span className={cx('nk-dial-disc', settings.shadowClass)} aria-hidden="true" />
                    <svg className="nk-dial-svg" viewBox="0 0 200 200" aria-hidden="true">
                        <g className="nk-dial-ring">
                            <circle className="nk-dial-face" cx="100" cy="100" r="78" />
                            <path className="nk-dial-band" d={m.bandPath} />
                            <circle className="nk-dial-track" cx="100" cy="100" r="78" />
                            {settings.ticks.map((tick, index) => (
                                <circle key={index} className={`nk-dial-tick ${tick.major ? 'is-major' : ''}`} cx={tick.cx} cy={tick.cy} r={tick.r} />
                            ))}
                            {settings.marks.map((mark) => (
                                <text key={mark.text} className="nk-dial-hour" x={mark.x} y={mark.y}>
                                    {mark.text}
                                </text>
                            ))}
                        </g>
                        <circle className="nk-dial-hole" cx="100" cy="100" r="46" />
                        <g className="nk-dial-needle" style={{ transform: m.needleStyle.slice('transform: '.length) }}>
                            <line x1="100" y1="54" x2="100" y2="28" />
                        </g>
                    </svg>

                    <div className="nk-dial-readout" aria-hidden="true">
                        <p className="nk-dial-cityname">{home?.name}</p>
                        <p className="nk-dial-time">{m.formatTime(m.homeLocal)}</p>
                        <p className="nk-dial-day">{ready && home ? m.weekdayName(home) : ''}</p>
                    </div>

                    {m.cities.map((city) => (
                        <span key={city.id} className={cx('nk-dial-pin', m.isWorking(city) && 'is-on')} style={{ ...pinStyle(m.cityStyle(city)), ...(city.id !== m.homeId ? null : HIDDEN) }}>
                            {city.code}
                        </span>
                    ))}
                    <span className="nk-dial-cursor" aria-hidden="true" style={pinStyle(m.cursorStyle())}>
                        <svg viewBox="0 0 16 16" aria-hidden="true" style={home && m.isWorking(home) ? undefined : HIDDEN}>
                            <circle cx="8" cy="8" r="2.1" fill="currentColor" />
                            <g fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
                                <path d={TIME_DIAL_SUN.rays} />
                            </g>
                        </svg>
                        <svg viewBox="0 0 16 16" aria-hidden="true" style={home && !m.isWorking(home) ? undefined : HIDDEN}>
                            <path fill="currentColor" d={TIME_DIAL_MOON} />
                        </svg>
                    </span>
                </div>

                <div className="nk-dial-panel">
                    <ul className="nk-dial-list">
                        {m.cities.map((city) => {
                            const note = m.dayNote(city);
                            const working = m.isWorking(city);
                            return (
                                <li key={city.id}>
                                    <button type="button" className={cx('nk-dial-row', settings.roundedClass)} onClick={() => m.setHome(city.id)} aria-pressed={city.id === m.homeId ? 'true' : 'false'}>
                                        <svg className={cx('nk-dial-sky', working && 'is-on')} viewBox="0 0 16 16" aria-hidden="true" style={working ? undefined : HIDDEN}>
                                            <circle cx="8" cy="8" r="2.1" fill="currentColor" />
                                            <g fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
                                                <path d={TIME_DIAL_SUN.rays} />
                                            </g>
                                        </svg>
                                        <svg className="nk-dial-sky" viewBox="0 0 16 16" aria-hidden="true" style={working ? HIDDEN : undefined}>
                                            <path fill="currentColor" d={TIME_DIAL_MOON} />
                                        </svg>
                                        <span className="nk-dial-copy">
                                            <span className="nk-dial-name">{city.name}</span>
                                            <span className="nk-dial-meta">{m.cityMeta(city)}</span>
                                        </span>
                                        <span className="nk-dial-shift" style={note ? undefined : HIDDEN}>
                                            {note}
                                        </span>
                                        <span className="nk-dial-clock">{m.formatTime(m.localMinutes(city))}</span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>

                    <div className="nk-dial-foot">
                        <p className="nk-dial-count" aria-hidden="true">
                            {m.atWorkText()}
                        </p>
                        <div className="nk-dial-actions">
                            <button type="button" className="nk-dial-action is-primary" onClick={() => m.findOverlap()}>
                                {t('timeDialFindOverlap')}
                            </button>
                            <button type="button" className="nk-dial-action" onClick={() => m.reset()}>
                                {t('reset')}
                            </button>
                        </div>
                    </div>

                    <p className="nk-dial-hint">{t('timeDialHint')}</p>
                </div>
            </div>

            <input type="hidden" name={name || undefined} value={String(m.value)} />
            <p className="nk-time-dial-status" role="status">
                {m.announcement}
            </p>
        </div>
    );
});
