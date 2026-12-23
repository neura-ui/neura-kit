import { forwardRef, useReducer, useRef, useState, type ChangeEvent, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react';
import { COMPOSER_ACTIONS, COMPOSER_END, COMPOSER_FOOTER, COMPOSER_HEADER, COMPOSER_HINT, COMPOSER_TOOLBAR, composerHintStyle, composerSettings, createComposer, type ComposerEngine } from '../../shared/src/composer';
import { cx } from '../../shared/src/utils';
import { usePresence } from './presence';
import { useNeuraKit } from './provider';
import { mergeRefs, useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::composer> in React, drawn as its Blade view draws it and run as its inline Alpine
 * runs (shared/src/composer.ts): a textarea as tall as its text up to `maxRows` lines, Enter
 * to send (Shift+Enter for a new line), with a header, tools, a submit button or actions
 * around it. The props it does not name go on its root, as the view's attributes do.
 */
export interface ComposerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue' | 'placeholder' | 'id' | 'autoFocus'> {
    placeholder?: string | null;
    /** The textarea's name, for a form. */
    name?: string;
    /** The textarea's id, which its label names. */
    id?: string;
    /** Its height at rest, in lines (1). */
    rows?: number | string;
    /** The most lines it grows to before it scrolls (8). */
    maxRows?: number | string;
    /** The tools and the submit button beside the text, not under it. */
    inline?: boolean | string;
    /** The view's `autofocus`: the textarea takes the focus once drawn. "false" is on, as in Blade. */
    autoFocus?: boolean | string;
    disabled?: boolean | string;
    /** Enter sends (true): "false", "no" and any word but "true", "on", "yes" or "1" turn it off, as in Blade. */
    submitOnEnter?: boolean | string;
    header?: ReactNode;
    tools?: ReactNode;
    submit?: ReactNode;
    /** In place of `tools` and `submit`: the toolbar's content as it is. */
    actions?: ReactNode;
    value?: string;
    defaultValue?: string;
    onChange?: (event: ChangeEvent<HTMLTextAreaElement>) => void;
    /** Enter pressed on a text that is not blank: its text. The view's `composer-submit` event goes out too. */
    onComposerSubmit?: (text: string) => void;
}

const given = (node: ReactNode) => node !== undefined && node !== null && node !== false;

/** Alpine's $nextTick, as the signature pad takes it: once React has drawn, a task later. */
function useDrawn() {
    const queue = useRef<Array<() => void>>([]);
    useIsomorphicLayoutEffect(() => {
        for (const fn of queue.current.splice(0)) fn();
    });

    return (fn: () => void) => {
        queue.current.push(fn);
    };
}

export const Composer = forwardRef<HTMLDivElement, ComposerProps>(function Composer(
    { placeholder, name, id, rows, maxRows, inline, autoFocus, disabled, submitOnEnter, header, tools, submit, actions, value, defaultValue, onChange, onComposerSubmit, className, ...rest },
    ref,
) {
    const { config } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const drawn = useDrawn();
    const live = useRef(false);
    const root = useRef<HTMLDivElement>(null);
    const field = useRef<HTMLTextAreaElement>(null);
    const hint = useRef<HTMLParagraphElement>(null);
    const handlers = useRef({ onComposerSubmit });
    handlers.current = { onComposerSubmit };
    const slots = { header: given(header), tools: given(tools), submit: given(submit), actions: given(actions) };
    const settings = composerSettings({ placeholder, name, id, rows, maxRows, inline, autofocus: autoFocus, disabled, submitOnEnter }, slots, config);
    const [engine] = useState<ComposerEngine>(() =>
        createComposer(settings.engine, {
            textarea: () => field.current,
            submit: () => handlers.current.onComposerSubmit?.(field.current?.value ?? ''),
            notify: () => live.current && redraw(),
            afterDraw: (fn) => drawn(() => void setTimeout(fn)),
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

    const shapeKey = JSON.stringify(settings.engine);
    const shaped = useRef(shapeKey);
    useIsomorphicLayoutEffect(() => {
        if (shaped.current === shapeKey) return;
        shaped.current = shapeKey;
        engine.configure(settings.engine);
    }, [shapeKey]);

    // A value set from code: fitted and read as typing does (Blade's x-model leaves the
    // height and the hint as they were until the next key).
    const shown = useRef(value);
    useIsomorphicLayoutEffect(() => {
        if (Object.is(shown.current, value)) return;
        shown.current = value;
        engine.resize();
    }, [value]);

    // What React leaves out of the page: a `rows` that is not a positive number (Blade writes
    // it as given; the browser takes it as no rows) and `autofocus` (React focuses instead).
    // React drops a `rows` for which isNaN() holds or that is below 1.
    const validRows = !Number.isNaN(Number(settings.rows)) && !(Number(settings.rows) < 1);
    useIsomorphicLayoutEffect(() => {
        const el = field.current;
        if (!el) return;
        if (!validRows && el.getAttribute('rows') !== settings.rows) el.setAttribute('rows', settings.rows);
        if (settings.autofocus !== el.hasAttribute('autofocus')) el.toggleAttribute('autofocus', settings.autofocus);
    });

    const presence = usePresence(!engine.state.empty, hint, false, true, true);
    const hintStyle = (presence.mounted ? composerHintStyle(presence.stage) : { ...composerHintStyle(presence.stage), display: 'none' }) as CSSProperties | undefined;

    const toolsSlot = <div data-slot="composer-tools" className={settings.toolClass}>{tools}</div>;
    const submitSlot = <div data-slot="composer-submit" className={settings.submitClass}>{submit}</div>;

    return (
        <div {...rest} ref={mergeRefs(ref, root)} className={cx(settings.rootClass, className)} data-slot="composer" data-nk-composer="">
            {slots.header ? (
                <div data-slot="composer-header" className={COMPOSER_HEADER}>
                    {header}
                </div>
            ) : null}
            <div data-slot="composer-body" className={settings.bodyClass}>
                <div className={settings.fieldClass}>
                    <label className="sr-only" htmlFor={settings.id ?? undefined}>
                        {settings.placeholder}
                    </label>
                    <textarea
                        ref={field}
                        id={settings.id ?? undefined}
                        data-slot="composer-input"
                        name={settings.name ?? undefined}
                        rows={validRows ? (settings.rows as unknown as number) : undefined}
                        placeholder={settings.placeholder}
                        autoFocus={settings.autofocus || undefined}
                        disabled={settings.disabled || undefined}
                        className={settings.textareaClass}
                        style={{ minHeight: settings.minHeight }}
                        value={value}
                        defaultValue={defaultValue}
                        onChange={onChange}
                        onInput={(event) => {
                            engine.resize();
                            // An app that keeps its value refuses the key: React puts the value
                            // back once the event is over, so the height and the hint are read again.
                            const el = event.currentTarget;
                            const seen = el.value;
                            queueMicrotask(() => el.value !== seen && engine.resize());
                        }}
                        onKeyDown={(event) => engine.onKeydown(event.nativeEvent)}
                    />
                </div>
                {settings.inline && settings.toolbar ? (
                    <div data-slot="composer-toolbar" className={COMPOSER_TOOLBAR}>
                        {settings.structured ? (
                            <>
                                {slots.tools ? toolsSlot : null}
                                {slots.submit ? submitSlot : null}
                            </>
                        ) : (
                            actions
                        )}
                    </div>
                ) : null}
            </div>
            {!settings.inline && settings.toolbar ? (
                <div data-slot="composer-footer" className={COMPOSER_FOOTER}>
                    {settings.structured ? (
                        <>
                            {toolsSlot}
                            <div className={COMPOSER_END}>
                                {settings.engine.submitOnEnter ? (
                                    <p ref={hint} className={COMPOSER_HINT} style={hintStyle}>
                                        <span className="text-fg-muted">↵</span> send · <span className="text-fg-muted">⇧↵</span> line
                                    </p>
                                ) : null}
                                {slots.submit ? submitSlot : null}
                            </div>
                        </>
                    ) : (
                        <div data-slot="composer-actions" className={COMPOSER_ACTIONS}>
                            {actions}
                        </div>
                    )}
                </div>
            ) : null}
        </div>
    );
});
