import { forwardRef, memo, useReducer, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';
import {
    createEmojiPicker,
    EMOJI_CLASSES,
    EMOJI_COLUMNS,
    EMOJI_RECENT_ICON,
    emojiPickerSettings,
    type EmojiItem,
    type EmojiPickerEngine,
} from '../../shared/src/emoji-picker';
import { composing } from '../../shared/src/filters';
import { menuClass } from '../../shared/src/presence';
import { cx } from '../../shared/src/utils';
import { OutlineIcon } from './icons';
import { useMenuPresence } from './presence';
import { useNeuraKit } from './provider';
import { Shown } from './shown';
import { mergeRefs, useIsomorphicLayoutEffect } from './utils';

const HIDDEN = { display: 'none' } as const;

/**
 * <neura::emoji-picker> in React, drawn as its Blade view draws it and run as its Alpine script
 * runs it (shared/src/emoji-picker.ts): a field with a button that opens the emojis, or the
 * button alone (`variant="button"`), which gives its emojis to the field `for` names. What the
 * field holds is the value: `onChange` hears each change made in it; `onSelect` hears each
 * emoji picked, as the `emoji-select` event (sent too) does.
 */
export interface EmojiPickerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'onSelect' | 'defaultValue'> {
    /** What the field holds; its changes reach it. */
    value?: string | null;
    /** What the field holds to start with, without `value`. */
    defaultValue?: string | null;
    /** A change made in the picker: the text, or the emoji where the button stands alone. */
    onChange?: (value: string) => void;
    /** An emoji picked, wherever it went. */
    onSelect?: (emoji: string) => void;
    /** A hidden input holding the value, for a form. */
    name?: string | null;
    disabled?: boolean;
    label?: ReactNode;
    hint?: ReactNode;
    placeholder?: string | null;
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | (string & {});
    rounded?: string;
    shadow?: string;
    variant?: 'input' | 'button' | (string & {});
    /** Shuts the panel at each pick; on by default. */
    closeOnSelect?: boolean;
    /** The id of an input or a textarea of the page that takes the emojis, at its caret. */
    for?: string | null;
    popupAlign?: 'left' | 'right' | (string & {});
    popupPlacement?: 'bottom' | 'top' | (string & {});
}

export const EmojiPicker = forwardRef<HTMLDivElement, EmojiPickerProps>(function EmojiPicker(
    { value, defaultValue, onChange, onSelect, name, disabled, label, hint, placeholder, size, rounded, shadow, variant, closeOnSelect, for: target, popupAlign, popupPlacement, className, onKeyDown, ...rest },
    ref,
) {
    const { t, config } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const s = emojiPickerSettings({ name, disabled, label, hint, placeholder, size, rounded, shadow, variant, closeOnSelect, popupAlign, popupPlacement }, t, config);
    const c = s.classes;
    const handlers = useRef({ onChange, onSelect });
    handlers.current = { onChange, onSelect };
    const live = useRef(false);
    const queue = useRef<Array<[() => void, boolean]>>([]);
    const root = useRef<HTMLDivElement>(null);
    const field = useRef<HTMLInputElement>(null);
    const hidden = useRef<HTMLInputElement>(null);
    const button = useRef<HTMLButtonElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    const search = useRef<HTMLInputElement>(null);
    const controlled = value !== undefined;
    const options = { disabled: s.disabled, closeOnSelect: s.closeOnSelect, target };
    const [engine] = useState<EmojiPickerEngine>(() =>
        createEmojiPicker(
            {
                root: () => root.current,
                field: () => field.current,
                hidden: () => hidden.current,
                button: () => button.current,
                panel: () => panel.current,
                search: () => search.current,
                render: () => live.current && redraw(),
                after: (fn, hold = false) => {
                    queue.current.push([fn, hold]);
                    if (live.current) redraw();
                },
                changed: (text) => handlers.current.onChange?.(text),
                selected: (emoji) => {
                    root.current?.dispatchEvent(new CustomEvent('emoji-select', { detail: { emoji }, bubbles: true, composed: true, cancelable: true }));
                    handlers.current.onSelect?.(emoji);
                },
            },
            options,
            controlled ? value : defaultValue,
        ),
    );
    engine.configure(options);
    const [first] = useState(() => engine.state.value);

    useIsomorphicLayoutEffect(() => {
        live.current = true;
        engine.attach();

        return () => {
            live.current = false;
            queue.current = [];
            engine.destroy();
        };
    }, []);

    // The app's value, when it changes: not on every render.
    const given = useRef(value);
    useIsomorphicLayoutEffect(() => {
        if (given.current === value) return;
        given.current = value;
        engine.setValue(value);
    }, [value]);

    const state = engine.state;
    const { mounted, stage, held } = useMenuPresence(state.open, panel);
    useIsomorphicLayoutEffect(() => {
        for (const [fn, hold] of queue.current.splice(0)) if (!hold || !held(fn)) fn();
    });
    const stop = (event: { stopPropagation(): void }) => event.stopPropagation();
    const emojis = engine.emojis();
    const category = (id: string) => (state.ready ? cx(EMOJI_CLASSES.category, state.category === id && !state.query ? EMOJI_CLASSES.current : EMOJI_CLASSES.other) : EMOJI_CLASSES.category);

    const opener = (className: string, title?: string) => (
        <button
            ref={button}
            type="button"
            onClick={(event) => {
                stop(event);
                engine.toggle();
            }}
            disabled={s.disabled}
            className={className}
            aria-expanded={state.open}
            aria-label={s.words.pick}
            title={title}
        >
            <OutlineIcon name="face-smile" className={EMOJI_CLASSES.icon} data-slot="icon" />
        </button>
    );

    return (
        <div
            {...rest}
            ref={mergeRefs(ref, root)}
            className={cx(c.root, className)}
            data-nk-emoji-picker=""
            onKeyDown={(event: KeyboardEvent<HTMLDivElement>) => {
                onKeyDown?.(event);
                if (event.key === 'Escape' && !composing(event.nativeEvent) && engine.escape()) event.stopPropagation();
            }}
        >
            {s.name !== null || controlled ? <input ref={hidden} type="hidden" name={s.name ?? undefined} value={state.value} /> : null}

            {s.label ? <label className={EMOJI_CLASSES.label}>{label}</label> : null}

            {s.button ? (
                opener(EMOJI_CLASSES.button, s.words.emoji)
            ) : (
                <div className={c.frame}>
                    <div className={EMOJI_CLASSES.grid} style={{ gridTemplateColumns: EMOJI_COLUMNS }}>
                        <input
                            ref={field}
                            type="text"
                            placeholder={s.placeholder}
                            autoComplete="off"
                            data-slot="control"
                            disabled={s.disabled}
                            className={c.control}
                            defaultValue={first}
                            onInput={(event) => engine.input(event.currentTarget.value)}
                        />
                        <div className={EMOJI_CLASSES.actions} data-slot="input-actions">
                            {opener(EMOJI_CLASSES.fieldButton)}
                        </div>
                    </div>
                </div>
            )}

            {s.hint ? <p className={EMOJI_CLASSES.hint}>{hint}</p> : null}

            <div ref={panel} className={menuClass(c.panel, stage)} data-side="bottom" data-align="start" style={mounted ? undefined : HIDDEN} role="dialog" aria-label={s.words.dialog} onClick={stop}>
                <div className="mb-2">
                    <input ref={search} type="text" placeholder={s.words.search} autoComplete="off" className={c.search} value={state.query} onChange={(event) => engine.search(event.currentTarget.value)} />
                </div>

                <div className={EMOJI_CLASSES.categories}>
                    <Shown as="button" when={!state.ready || state.recent.length > 0} type="button" onClick={() => engine.setCategory('recent')} className={category('recent')} title={s.words.recent}>
                        {EMOJI_RECENT_ICON}
                    </Shown>
                    {state.categories.map((one) => (
                        <button key={one.id} type="button" onClick={() => engine.setCategory(one.id)} className={category(one.id)} title={one.label}>
                            {one.icon}
                        </button>
                    ))}
                </div>

                <div className={EMOJI_CLASSES.list}>
                    <Shown as="div" when={emojis.length === 0} className={EMOJI_CLASSES.none}>
                        {s.words.none}
                    </Shown>
                    <Emojis list={emojis} choose={engine.choose} />
                </div>

                {s.button ? null : (
                    <div className={EMOJI_CLASSES.footer}>
                        <span className={EMOJI_CLASSES.chosen}>{state.value || s.words.empty}</span>
                        <button type="button" className={EMOJI_CLASSES.clear} onClick={() => engine.clear()}>
                            {s.words.clear}
                        </button>
                    </div>
                )}
            </div>
        </div>
    );
});

/** The emojis drawn: again only where they change, not at each letter typed in the field. */
const Emojis = memo(function Emojis({ list, choose }: { list: EmojiItem[]; choose: (emoji: string) => void }) {
    return (
        <div className={EMOJI_CLASSES.emojis}>
            {list.map((item, index) => (
                <button key={`${item.e}-${index}`} type="button" className={EMOJI_CLASSES.emoji} title={item.n} onClick={() => choose(item.e)}>
                    {item.e}
                </button>
            ))}
        </div>
    );
});
