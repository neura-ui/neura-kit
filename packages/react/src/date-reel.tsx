import { forwardRef, useReducer, useRef, type HTMLAttributes } from 'react';
import { createDateReel, dateReelFocused, dateReelParts, dateReelPhrases, dateReelRest, dateReelSettings, dateReelShape, dateReelWords, localToday, type DateReelEngine, type DateReelProps as DateReelSettingsProps, type DateReelPreset } from '../../shared/src/date-reel';
import { cx } from '../../shared/src/utils';
import { useNeuraKit } from './provider';
import { mergeRefs, useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::date-reel> in React, drawn as its Blade view draws it and run as its Alpine script
 * runs it (shared/src/date-reel.ts): a phone-style wheel of days, hours and minutes (or months,
 * dates and years, or the time alone), flicked, dragged, scrolled or stepped with the keys,
 * with quick picks and a confirm button. Sends `date-reel-change` and `date-reel-confirm` from
 * its root, as the view does. The value is a local YYYY-MM-DDTHH:mm string.
 */
export interface DateReelProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange' | 'title'> {
    mode?: 'datetime' | 'date' | 'time';
    /** The value, YYYY-MM-DDTHH:mm (or YYYY-MM-DD), as the app holds it. */
    value?: string | null;
    defaultValue?: string | null;
    /** The value the user picked, once the reels rest. */
    onChange?: (value: string) => void;
    /** The confirm button pressed, with the value. */
    onConfirm?: (value: string) => void;
    /** The day the reels count from ("Today", "Tomorrow"); the browser's by default. */
    today?: string | null;
    min?: string | null;
    max?: string | null;
    minuteStep?: 1 | 5 | 10 | 15 | 30 | number | string;
    hourCycle?: 12 | 24 | '12' | '24';
    /** Quick picks: a label and a value each; false for none; this evening, tomorrow and Monday by default. */
    presets?: Array<{ label: string; value: string }> | false | null;
    title?: string | null;
    confirm?: boolean;
    intro?: boolean;
    speed?: number;
    paused?: boolean;
    label?: string | null;
    /** The language of its dates; the provider's by default. */
    locale?: string;
    /** The hidden input's name. */
    name?: string;
}

const HIDDEN = { display: 'none' } as const;

export const DateReel = forwardRef<HTMLDivElement, DateReelProps>(function DateReel(
    { mode = 'datetime', value, defaultValue, onChange, onConfirm, today = null, min = null, max = null, minuteStep = 5, hourCycle = 12, presets = null, title = null, confirm = false, intro = true, speed = 1, paused = false, label = null, locale, name, className, ...rest },
    ref,
) {
    const { t, config, locale: contextLocale } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const root = useRef<HTMLDivElement>(null);
    const stage = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const engine = useRef<DateReelEngine | null>(null);
    const handlers = useRef({ onChange, onConfirm });
    handlers.current = { onChange, onConfirm };
    const props: DateReelSettingsProps = { mode, value: value ?? defaultValue ?? null, today, min, max, minuteStep, hourCycle, presets, title, confirm, intro, speed, paused, label };
    const settings = dateReelSettings(props, dateReelPhrases(t), locale || contextLocale || 'en', config);
    // The reels are built again when a setting that shapes them changes, keeping their value and
    // their focus; the words around them reach them as they are, and the value alone turns them.
    const signature = dateReelShape(settings.engine);
    const words = dateReelWords(settings.engine);
    const given = useRef(value);
    const live = useRef(false);
    const refocus = useRef<string | undefined>(undefined);

    useIsomorphicLayoutEffect(() => {
        const was = engine.current;
        const keep = was ? was.state.iso : null;
        const next = createDateReel(
            {
                ...settings.engine,
                value: (keep ? dateReelParts(keep) : null) ?? settings.engine.value,
                today: settings.engine.today ?? localToday(),
                // Once played, the entrance is not played again for new settings.
                intro: was?.introduced ? false : settings.engine.intro,
            },
            {
                root: () => root.current,
                stage: () => stage.current,
                input: () => input.current,
                emit(event, detail) {
                    root.current?.dispatchEvent(new CustomEvent(event, { detail, bubbles: true, composed: true, cancelable: true }));
                    if (event === 'date-reel-confirm') handlers.current.onConfirm?.(detail.value);
                },
                changed: (iso) => handlers.current.onChange?.(iso),
                notify: () => live.current && redraw(),
            },
        );
        engine.current = next;
        live.current = true;
        next.attach();
        if (refocus.current) stage.current?.querySelector<HTMLElement>(`[data-reel="${refocus.current}"]`)?.focus();
        refocus.current = undefined;
        redraw();
        return () => {
            live.current = false;
            refocus.current = dateReelFocused(stage.current);
            next.destroy();
        };
    }, [signature]);

    useIsomorphicLayoutEffect(() => {
        engine.current?.configure(settings.engine);
    }, [words]);

    useIsomorphicLayoutEffect(() => {
        if (given.current === value) return;
        given.current = value;
        engine.current?.receive(value);
    }, [value]);

    const m = engine.current;
    const state = m?.state ?? dateReelRest(settings.engine);
    const pressed = (preset: DateReelPreset) => (state.live === preset.value ? 'true' : 'false');
    const confirmText = m ? m.confirmText() : state.phrases.schedule;

    return (
        <div {...rest} ref={mergeRefs(ref, root)} className={cx('nk-date-reel', className, state.dragging && 'is-dragging')}>
            <p className="nk-reel-title" style={state.title ? undefined : HIDDEN}>
                {state.title}
            </p>
            <p className="nk-reel-summary" aria-hidden="true">
                {state.summary}
            </p>

            <div className="nk-reel-stage" ref={stage} />

            <div className="nk-reel-foot" style={state.presets.length || state.showConfirm ? undefined : HIDDEN}>
                <div className="nk-reel-presets" role="group" aria-label={state.phrases.presets} style={state.presets.length ? undefined : HIDDEN}>
                    {state.presets.map((preset, at) => (
                        <button key={at} type="button" className={cx('nk-reel-chip', settings.roundedClass)} onClick={() => m?.spinTo(preset.value)} aria-pressed={pressed(preset)}>
                            {preset.label}
                        </button>
                    ))}
                </div>

                <button
                    type="button"
                    className={cx('nk-reel-confirm', settings.roundedClass)}
                    style={state.showConfirm ? undefined : HIDDEN}
                    onClick={() => m?.confirm()}
                    disabled={state.phase === 'pending'}
                    aria-busy={state.phase === 'pending' ? 'true' : 'false'}
                >
                    <span className="nk-reel-confirm-grid">
                        <span>{confirmText}</span>
                        <span className="nk-reel-sizer" aria-hidden="true">
                            {state.phrases.schedule}
                        </span>
                        <span className="nk-reel-sizer" aria-hidden="true">
                            {state.phrases.scheduling}
                        </span>
                        <span className="nk-reel-sizer" aria-hidden="true">
                            {state.phrases.scheduled}
                        </span>
                    </span>
                </button>
            </div>

            <input type="hidden" ref={input} name={name || undefined} />
            <p className="nk-date-reel-status" role="status">
                {state.announcement}
            </p>
        </div>
    );
});
