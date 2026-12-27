import { forwardRef, useId, useReducer, useRef, useState, type CSSProperties, type HTMLAttributes } from 'react';
import { anchor } from '../../shared/src/anchor';
import { alpineTransitionStyle } from '../../shared/src/presence';
import {
    TAGS_BOX_CLASS,
    TAGS_CLEAR_CLASS,
    TAGS_CLEAR_ICON_CLASS,
    TAGS_COUNTER_CLASS,
    TAGS_DRAGGED,
    TAGS_ERROR_CLASS,
    TAGS_HEAD_CLASS,
    TAGS_LIST_BOX_CLASS,
    TAGS_LIST_CLASS,
    TAGS_REMOVE_CLASS,
    TAGS_SUGGESTION_CHOSEN,
    TAGS_SUGGESTION_CLASS,
    TAGS_TEXT_CLASS,
    createTagsInput,
    tagsFieldName,
    tagsInputSettings,
    type TagsInputEngine,
    type TagsInputProps as TagsInputSettingsProps,
} from '../../shared/src/tags-input';
import { cx } from '../../shared/src/utils';
import { OutlineIcon } from './icons';
import { usePresence } from './presence';
import { useNeuraKit } from './provider';
import { useIsomorphicLayoutEffect } from './utils';

/** A bare x-transition's styles, display none while it is out of the page. */
const shownStyle = (presence: { mounted: boolean; stage: Parameters<typeof alpineTransitionStyle>[0] }) =>
    (presence.mounted ? alpineTransitionStyle(presence.stage) : { ...alpineTransitionStyle(presence.stage), display: 'none' }) as CSSProperties | undefined;

/**
 * <neura::tags-input> in React, drawn as its Blade view draws it and run as its inline Alpine
 * runs it (shared/src/tags-input.ts): a field that makes a tag of what is typed (Enter, a
 * split key, the blur, a paste), its rules and their messages, its suggestions, and the tags
 * to remove, clear and drag about. `onChange` hears each change of the tags. Its props reach
 * its inner box, where the view puts its attributes.
 */
export interface TagsInputProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'>, Omit<TagsInputSettingsProps, 'name'> {
    /** The tags, as x-model or wire:model gives them (one value is one tag); its changes reach the field. */
    value?: string[] | string | null;
    /** The tags to start with, without `value`. */
    defaultValue?: string[] | string | null;
    /** A change made in the field: the tags, sorted if they are. */
    onChange?: (tags: string[]) => void;
    /** What a form sends: `name[]`, once for each tag (none while disabled). */
    name?: string | null;
}

export const TagsInput = forwardRef<HTMLDivElement, TagsInputProps>(function TagsInput(props, ref) {
    const {
        value, defaultValue, onChange, name, disabled, invalid, placeholder, suffix, maxTags, minTagLength, maxTagLength, allowDuplicates, allowedChars, blockedWords, splitKeys,
        createOnBlur, createOnPaste, trimWhitespace, tagColor, tagVariant, showCounter, showClearAll, emptyMessage, maxTagsMessage, duplicateMessage, invalidMessage, ariaLabel,
        suggestions: suggestionList, allowCustom, sortTags, sortDirection, size, rounded, shadow, className, ...rest
    } = props;
    const { config, t } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const settings = tagsInputSettings(
        { disabled, invalid, placeholder, suffix, maxTags, minTagLength, maxTagLength, allowDuplicates, allowedChars, blockedWords, splitKeys, createOnBlur, createOnPaste, trimWhitespace, tagColor, tagVariant, showCounter, showClearAll, emptyMessage, maxTagsMessage, duplicateMessage, invalidMessage, ariaLabel, suggestions: suggestionList, allowCustom, sortTags, sortDirection, size, rounded, shadow },
        config,
        (key) => t(key),
    );
    const now = useRef(settings);
    now.current = settings;
    const handlers = useRef({ onChange });
    handlers.current = { onChange };
    const live = useRef(false);
    const field = useRef<HTMLInputElement>(null);
    const suggestions = useRef<HTMLDivElement>(null);
    const message = useRef<HTMLDivElement>(null);
    const controlled = value !== undefined;
    const fieldId = `tags-input-${useId().replace(/[^\w-]/g, '')}`;
    const [engine] = useState<TagsInputEngine>(() =>
        createTagsInput({ render: () => live.current && redraw(), changed: (tags) => handlers.current.onChange?.(tags) }, () => now.current.rules, controlled ? value : defaultValue),
    );

    useIsomorphicLayoutEffect(() => {
        live.current = true;
        engine.attach();

        return () => {
            live.current = false;
            engine.destroy();
        };
    }, []);

    // The app's tags, when they change.
    const given = useRef(value);
    useIsomorphicLayoutEffect(() => {
        if (given.current === value) return;
        given.current = value;
        if (controlled) engine.setValue(value);
    }, [value]);

    // x-anchor.bottom-start: the suggestions under the field.
    useIsomorphicLayoutEffect(() => (field.current && suggestions.current ? anchor(field.current, suggestions.current, { placement: 'bottom-start' }) : undefined), []);

    const state = engine.state;
    const listed = usePresence(state.showSuggestions, suggestions, false, true, true);
    const told = usePresence(state.error !== '', message, false, true, true);
    const count = state.tags.length;

    return (
        <div className="contents">
            <div {...rest} ref={ref} className={cx(TAGS_BOX_CLASS, className)}>
                {settings.showHead ? (
                    <div className={TAGS_HEAD_CLASS}>
                        {settings.showCounter ? (
                            <span className={TAGS_COUNTER_CLASS}>
                                <span>{count}</span>
                                {` ${settings.counterMax !== null ? `/ ${settings.counterMax} ` : ''}${settings.counterWord}`}
                            </span>
                        ) : null}
                        {settings.showClearAll ? (
                            <button type="button" className={TAGS_CLEAR_CLASS} disabled={count === 0} aria-label={t('clearAll', {}, 'Clear all')} onClick={() => engine.clearAll()}>
                                <OutlineIcon name="trash" className={TAGS_CLEAR_ICON_CLASS} data-slot="icon" />
                            </button>
                        ) : null}
                    </div>
                ) : null}

                <input
                    ref={field}
                    type="text"
                    className={settings.field}
                    placeholder={settings.placeholder ?? undefined}
                    disabled={engine.hasMaxTags() || settings.disabled}
                    value={state.newTag}
                    id={fieldId}
                    role="textbox"
                    aria-label={settings.ariaLabel ?? undefined}
                    aria-describedby={state.error ? `${fieldId}-error` : ''}
                    onFocus={() => engine.focus()}
                    onBlur={() => engine.blur()}
                    onPaste={() => engine.paste()}
                    onChange={(event) => {
                        event.stopPropagation();
                        engine.input(event.currentTarget.value);
                    }}
                    onKeyDown={(event) => engine.keydown(event)}
                />

                <div ref={suggestions} className={settings.suggestionsBox} style={shownStyle(listed)}>
                    {state.filtered.map((suggestion, index) => (
                        <div
                            key={index}
                            tabIndex={0}
                            className={cx(TAGS_SUGGESTION_CLASS, state.selected === index && TAGS_SUGGESTION_CHOSEN)}
                            // The field keeps the focus: a press here does not blur it (Blade's
                            // blur would make a tag of what was typed first).
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={(event) => {
                                event.stopPropagation();
                                engine.take(suggestion);
                            }}
                            onKeyDown={(event) => event.key === 'Enter' && engine.take(suggestion)}
                        >
                            {suggestion}
                        </div>
                    ))}
                </div>

                <div className={TAGS_LIST_BOX_CLASS}>
                    {count ? (
                        <div className={TAGS_LIST_CLASS}>
                            {state.tags.map((tag, index) => (
                                <div
                                    key={`${tag}-${index}`}
                                    className={cx(settings.tag, state.dragIndex === index && TAGS_DRAGGED)}
                                    draggable="true"
                                    onDragStart={() => engine.dragStart(index)}
                                    onDragOver={(event) => event.preventDefault()}
                                    onDrop={() => engine.drop(index)}
                                    onDragEnd={() => engine.dragEnd()}
                                >
                                    {/* The space the partial leaves between the text and its button: drawn. */}
                                    <span className={TAGS_TEXT_CLASS}>{tag}</span>{' '}
                                    <button type="button" className={TAGS_REMOVE_CLASS} onClick={() => engine.remove(index)}>
                                        ×
                                    </button>
                                    {name ? <input type="hidden" name={tagsFieldName(name)} value={tag} disabled={settings.disabled} /> : null}
                                </div>
                            ))}
                        </div>
                    ) : null}
                </div>

                <div ref={message} className={TAGS_ERROR_CLASS} id={`${fieldId}-error`} style={shownStyle(told)}>
                    <span>{state.error}</span>
                </div>
            </div>
        </div>
    );
});
