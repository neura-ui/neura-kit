import { forwardRef, useId, useReducer, useRef, useState, type CSSProperties, type HTMLAttributes } from 'react';
import {
    createMentionInput,
    mentionActiveDescendant,
    mentionInitials,
    mentionInputId,
    mentionInputSettings,
    mentionMeta,
    mentionOptionId,
    serializeMentions,
    type Mention,
    type MentionChannel,
    type MentionInputEngine,
    type MentionPerson,
    type MentionSubmit,
} from '../../shared/src/mention-input';
import { menuClass } from '../../shared/src/presence';
import { cx } from '../../shared/src/utils';
import { useMenuPresence, type Presence } from './presence';
import { useNeuraKit } from './provider';
import { mergeRefs, useFormReset, useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::mention-input> in React, drawn as its Blade view draws it and run as its Alpine
 * script runs it (shared/src/mention-input.ts): an autosizing textarea where @people and
 * #channels are single tokens, with suggestions at the caret, the arrows, Enter and Tab to
 * choose, Escape to dismiss, Backspace and the arrows over a whole token. Sends `mention-add`
 * and `mention-submit` from its root, as the view does.
 */
export interface MentionInputProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue' | 'onSubmit'> {
    label?: string | null;
    placeholder?: string;
    people?: MentionPerson[] | string;
    channels?: MentionChannel[] | string;
    /** The text, as x-model gives it: the app's changes reach the field, with the mentions they still read. */
    value?: string | null;
    /** The text to start with, without `value`. */
    defaultValue?: string;
    /** The mentions in the text: those to start with, and the app's when they change. */
    mentions?: Mention[] | string;
    /** The user changed the text: typed, chose a mention, sent it. With the mentions it holds. */
    onChange?: (text: string, mentions: Mention[]) => void;
    /** A person or channel chosen (`mention-add`). */
    onMentionAdd?: (mention: Mention) => void;
    /** Enter pressed with `submitOnEnter` (`mention-submit`): the text, then empty. The view's Livewire `method`. */
    onSubmit?: (submit: MentionSubmit) => void;
    /** The textarea's name; `{name}_mentions` holds the text with <@id> and <#id>. */
    name?: string;
    id?: string;
    minRows?: number | string;
    maxRows?: number | string;
    maxSuggestions?: number | string;
    placement?: 'auto' | 'top' | 'bottom';
    submitOnEnter?: boolean;
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | (string & {});
    variant?: string;
    color?: string;
    rounded?: string;
    shadow?: string;
    disabled?: boolean;
    ariaLabel?: string | null;
}

const HIDDEN: CSSProperties = { display: 'none' };

/** Runs what the engine asked to run once React has drawn (Alpine's $nextTick). */
function useDrawn() {
    const queue = useRef<Array<() => void>>([]);
    useIsomorphicLayoutEffect(() => {
        const run = queue.current.splice(0);
        for (const fn of run) fn();
    });

    return (fn: () => void) => {
        queue.current.push(fn);
    };
}

export const MentionInput = forwardRef<HTMLDivElement, MentionInputProps>(function MentionInput(
    { label = null, placeholder, people, channels, value, defaultValue, mentions, onChange, onMentionAdd, onSubmit, name, id, minRows = 1, maxRows = 8, maxSuggestions = 6, placement = 'auto', submitOnEnter = false, size, variant, color, rounded, shadow, disabled = false, ariaLabel = null, className, style, ...rest },
    ref,
) {
    const { config } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const drawn = useDrawn();
    // Alpine's $nextTick, held while the panel's transition starts (see useMenuPresence).
    const holding = useRef<Presence['held'] | null>(null);
    const live = useRef(false);
    const root = useRef<HTMLDivElement>(null);
    const shell = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLTextAreaElement>(null);
    const mirror = useRef<HTMLDivElement>(null);
    const probe = useRef<HTMLDivElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    const list = useRef<HTMLDivElement>(null);
    const glide = useRef<HTMLDivElement>(null);
    const handlers = useRef({ onChange, onMentionAdd, onSubmit });
    handlers.current = { onChange, onMentionAdd, onSubmit };
    const generated = mentionInputId(useId());
    const fieldId = id || generated;
    const { 'aria-label': restLabel, 'aria-describedby': describedBy, ...others } = rest as typeof rest & { 'aria-label'?: string; 'aria-describedby'?: string };
    const settings = mentionInputSettings(
        { label, placeholder, people, channels, value: value ?? defaultValue ?? '', mentions, name, minRows, maxRows, maxSuggestions, placement, submitOnEnter, size, variant, color, rounded, shadow, disabled, ariaLabel: ariaLabel || restLabel },
        fieldId,
        config,
    );
    const [first] = useState(() => settings.engine.text);
    const [engine] = useState<MentionInputEngine>(() =>
        createMentionInput(settings.engine, {
            root: () => root.current,
            shell: () => shell.current,
            input: () => input.current,
            mirror: () => mirror.current,
            probe: () => probe.current,
            panel: () => panel.current,
            list: () => list.current,
            glide: () => glide.current,
            emit(event, detail) {
                root.current?.dispatchEvent(new CustomEvent(event, { detail, bubbles: true, composed: true, cancelable: true }));
                if (event === 'mention-add') handlers.current.onMentionAdd?.(detail as Mention);
                else handlers.current.onSubmit?.(detail as MentionSubmit);
            },
            changed: (text, now) => handlers.current.onChange?.(text, now),
            notify: () => live.current && redraw(),
            // Alpine's $nextTick: held while the panel's transition starts, else a task later.
            afterDraw: (fn) => drawn(() => holding.current?.(fn) || void setTimeout(() => live.current && fn())),
        }),
    );

    useIsomorphicLayoutEffect(() => {
        live.current = true;
        engine.attach();
        redraw();
        return () => {
            live.current = false;
            engine.destroy();
        };
    }, []);

    // New lists and settings reach the field as they are: its text, caret and open panel kept.
    const { text: _text, mentions: _mentions, ...shape } = settings.engine;
    const shapeKey = JSON.stringify(shape);
    const shaped = useRef(shapeKey);
    useIsomorphicLayoutEffect(() => {
        if (shaped.current === shapeKey) return;
        shaped.current = shapeKey;
        engine.configure(shape);
    }, [shapeKey]);

    useFormReset(input, () => engine.back(value === undefined ? { text: defaultValue ?? '', mentions } : undefined));

    // The app's text, then its mentions: the text first, as they come together.
    const given = useRef(value);
    useIsomorphicLayoutEffect(() => {
        if (given.current === value) return;
        given.current = value;
        if (value !== undefined) engine.receive(value);
    }, [value]);
    const mentionsKey = JSON.stringify(mentions ?? null);
    const givenMentions = useRef(mentionsKey);
    useIsomorphicLayoutEffect(() => {
        if (givenMentions.current === mentionsKey) return;
        givenMentions.current = mentionsKey;
        engine.setMentions(mentions);
    }, [mentionsKey]);

    const state = engine.state;
    // x-show with x-transition: the panel shows a frame after its "from" classes, its $nextTick
    // (where the engine places it) once its "to" classes are on, and the popup motion then.
    const { mounted, stage, held } = useMenuPresence(state.open, panel);
    holding.current = held;
    const kind = state.kind;
    const heading = kind === 'channel' ? 'Channels' : 'People';
    const rootStyle = { ...settings.toneStyle, ...style } as CSSProperties;

    return (
        <div
            {...others}
            ref={mergeRefs(ref, root)}
            className={cx('nk-mention', className)}
            style={Object.keys(rootStyle).length ? rootStyle : undefined}
            data-size={settings.size}
            data-variant={settings.variant}
            data-color={settings.color}
            data-rounded={settings.roundedToken}
            data-disabled={state.disabled ? '' : undefined}
        >
            {settings.label !== null ? (
                <label className="nk-mention-label" htmlFor={fieldId}>
                    {settings.label}
                </label>
            ) : null}

            <div ref={shell} className={cx('nk-mention-shell', settings.roundedClass, settings.shadowClass)}>
                <div className="nk-mention-field">
                    <div ref={mirror} className="nk-mention-mirror" aria-hidden="true" />
                    <textarea
                        ref={input}
                        id={fieldId}
                        className="nk-mention-input"
                        rows={settings.minRows}
                        placeholder={settings.placeholder}
                        role="combobox"
                        aria-autocomplete="list"
                        aria-haspopup="listbox"
                        aria-label={settings.ariaLabel ?? undefined}
                        aria-describedby={describedBy || undefined}
                        aria-expanded={state.open ? 'true' : 'false'}
                        aria-controls={state.open ? state.listId : undefined}
                        aria-activedescendant={mentionActiveDescendant(state) ?? undefined}
                        disabled={settings.engine.disabled}
                        name={settings.name ?? undefined}
                        defaultValue={first}
                    />
                    <div ref={probe} className="nk-mention-probe" />
                </div>

                <div
                    ref={panel}
                    className={menuClass(cx('nk-mention-panel nk-menu-motion', settings.roundedClass, settings.shadowClass), stage)}
                    style={mounted ? undefined : HIDDEN}
                    data-side="bottom"
                    data-align="start"
                >
                    <div className="nk-mention-panel-label">{heading}</div>
                    <div ref={list} className="nk-mention-list" role="listbox" id={state.listId} aria-label={heading}>
                        <div ref={glide} className="nk-mention-glide" style={state.suggestions.length ? undefined : HIDDEN} />
                        {state.suggestions.map((item, index) => {
                            const meta = mentionMeta(item);
                            return (
                                <button
                                    key={index}
                                    type="button"
                                    className="nk-mention-option"
                                    role="option"
                                    id={mentionOptionId(state.listId, index)}
                                    data-index={index}
                                    data-kind={kind}
                                    aria-selected={index === state.active ? 'true' : 'false'}
                                    onPointerDown={(event) => {
                                        event.preventDefault();
                                        engine.choose(item);
                                    }}
                                    onPointerMove={() => engine.hover(index)}
                                >
                                    <span className="nk-mention-avatar" aria-hidden="true">
                                        {'avatar' in item && item.avatar ? <img src={item.avatar} alt="" /> : kind === 'channel' ? <span>#</span> : <span>{mentionInitials(item.name)}</span>}
                                    </span>
                                    <span className="nk-mention-copy">
                                        <span className="nk-mention-name">{item.name}</span>
                                        <span className="nk-mention-meta" style={meta ? undefined : HIDDEN}>
                                            {meta}
                                        </span>
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                    <p className="nk-mention-empty" style={state.suggestions.length === 0 ? undefined : HIDDEN}>
                        No matches
                    </p>
                </div>
            </div>

            {settings.name !== null ? <input type="hidden" name={`${settings.name}_mentions`} value={serializeMentions(state.text, state.mentions)} /> : null}

            <span className="nk-mention-live" aria-live="polite">
                {state.live}
            </span>
        </div>
    );
});
