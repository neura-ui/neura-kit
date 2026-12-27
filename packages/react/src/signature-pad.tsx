import { forwardRef, useId, useReducer, useRef, useState, type CSSProperties, type HTMLAttributes } from 'react';
import {
    INKS,
    NIBS,
    SIGNATURE_TOOLS,
    createSignaturePad,
    signaturePadId,
    signaturePadLabel,
    signaturePadSettings,
    signatureSay,
    signaturePadSigned,
    signatureToolOff,
    type Ink,
    type Nib,
    type SignaturePadEngine,
    type Stroke,
} from '../../shared/src/signature-pad';
import { cx } from '../../shared/src/utils';
import { useNeuraKit } from './provider';
import { mergeRefs, useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::signature-pad> in React, drawn as its Blade view draws it and run as its Alpine
 * script runs it (shared/src/signature-pad.ts): strokes drawn with the pointer in a 600 by 260
 * space, three inks and three nibs, undo and redo (the last 60 states), a wipe to clear, a
 * replay, and the signature saved as an SVG or a PNG. Sends `signature-change` from its root,
 * as the view does; `onChange` gets the SVG (the view's x-modelable).
 */
export interface SignaturePadProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue' | 'id' | 'color'> {
    /** Printed under the line. */
    signer?: string | null;
    /** Shown in the empty pad. */
    hint?: string | null;
    /** The ink to start with; a new one is picked as a click picks it. */
    ink?: Ink;
    /** The nib to start with; a new one is picked as a click picks it. */
    nib?: Nib;
    /** The saved file's name, without its extension. */
    fileName?: string;
    /** The pad's accessible name, before its stroke count. */
    label?: string | null;
    /** A hidden field of this name holds the SVG. */
    name?: string | null;
    /** Names the note (`{id}-note`), as the view does; not the root. */
    id?: string | null;
    size?: string | null;
    variant?: string | null;
    color?: string | null;
    rounded?: string | null;
    shadow?: string | null;
    disabled?: boolean;
    /** The SVG from the app: the hidden field's value until the next stroke. Nothing is drawn from it. */
    value?: string | null;
    defaultValue?: string | null;
    /** The SVG the strokes make, as they change. */
    onChange?: (svg: string) => void;
    /** The `signature-change` event's detail: the SVG and the strokes. */
    onSignatureChange?: (detail: { svg: string; strokes: Stroke[] }) => void;
}

/** Callbacks for the layout effect after the next commit (what Alpine's $nextTick waits for). */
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

export const SignaturePad = forwardRef<HTMLDivElement, SignaturePadProps>(function SignaturePad(
    { signer, hint, ink, nib, fileName, label, name, id, size, variant, color, rounded, shadow, disabled = false, value, defaultValue, onChange, onSignatureChange, className, style, ...rest },
    ref,
) {
    const { config, t } = useNeuraKit();
    const word = signatureSay(t);
    const said = useRef(word);
    said.current = word;
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const drawn = useDrawn();
    const live = useRef(false);
    const root = useRef<HTMLDivElement>(null);
    const pad = useRef<HTMLDivElement>(null);
    const stage = useRef<HTMLDivElement>(null);
    const wipe = useRef<HTMLDivElement>(null);
    const inkGroup = useRef<SVGGElement>(null);
    const nibDot = useRef<SVGCircleElement>(null);
    const colors = useRef<HTMLDivElement>(null);
    const colorGlide = useRef<HTMLSpanElement>(null);
    const widths = useRef<HTMLDivElement>(null);
    const widthGlide = useRef<HTMLSpanElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const handlers = useRef({ onChange, onSignatureChange });
    handlers.current = { onChange, onSignatureChange };
    const settings = signaturePadSettings({ signer, hint, ink, nib, fileName, label, name, id, size, variant, color, rounded, shadow, disabled }, signaturePadId(useId()), config, word);
    const [engine] = useState<SignaturePadEngine>(() => {
        const made = createSignaturePad(settings.engine, {
            word: (...asked) => said.current(...asked),
            pad: () => pad.current,
            stage: () => stage.current,
            wipe: () => wipe.current,
            ink: () => inkGroup.current,
            nib: () => nibDot.current,
            colors: () => colors.current,
            colorGlide: () => colorGlide.current,
            widths: () => widths.current,
            widthGlide: () => widthGlide.current,
            emit(event, detail) {
                root.current?.dispatchEvent(new CustomEvent(event, { detail, bubbles: true, composed: true, cancelable: true }));
                handlers.current.onSignatureChange?.(detail);
            },
            changed: (svg) => handlers.current.onChange?.(svg),
            notify: () => live.current && redraw(),
            // Alpine's $nextTick: once drawn, a task later.
            afterDraw: (fn) => drawn(() => void setTimeout(fn)),
        });
        made.receive(value ?? defaultValue ?? '');
        return made;
    });

    useIsomorphicLayoutEffect(() => {
        live.current = true;
        engine.attach();
        redraw();
        return () => {
            live.current = false;
            engine.destroy();
        };
    }, []);

    // New props: the engine keeps its strokes and its history (see configure()).
    const given = useRef({ ink: settings.engine.ink, nib: settings.engine.nib });
    const shapeKey = JSON.stringify(settings.engine);
    const shaped = useRef(shapeKey);
    useIsomorphicLayoutEffect(() => {
        if (shaped.current === shapeKey) return;
        shaped.current = shapeKey;
        const changed = { ink: given.current.ink !== settings.engine.ink, nib: given.current.nib !== settings.engine.nib };
        given.current = { ink: settings.engine.ink, nib: settings.engine.nib };
        engine.configure(settings.engine, changed);
    }, [shapeKey]);

    const givenValue = useRef(value);
    useIsomorphicLayoutEffect(() => {
        if (givenValue.current === value) return;
        givenValue.current = value;
        if (value !== undefined) engine.receive(value);
    }, [value]);

    const state = engine.state;
    // The view binds the field's value (x-bind:value): a property, set as it changes.
    useIsomorphicLayoutEffect(() => {
        if (input.current && input.current.value !== state.svgText) input.current.value = state.svgText;
    });

    const off = (tool: Parameters<typeof signatureToolOff>[1]) => signatureToolOff(state, tool);
    const act = { undo: () => engine.undo(), redo: () => engine.redo(), clear: () => engine.clear(), replay: () => engine.replay() };
    const rootStyle = { ...settings.style, ...style } as CSSProperties;

    return (
        <div
            {...rest}
            ref={mergeRefs(ref, root)}
            className={cx('nk-sign', className, signaturePadSigned(state) && 'is-signed')}
            style={rootStyle}
            data-size={settings.size}
            data-variant={settings.variant}
            data-color={settings.color}
            data-rounded={settings.roundedToken}
            data-disabled={state.disabled ? '' : undefined}
            onKeyDown={(event) => {
                rest.onKeyDown?.(event);
                engine.onKey(event.nativeEvent);
            }}
        >
            <div
                ref={pad}
                className={cx('nk-sign-pad', settings.roundedClass, settings.shadowClass)}
                role="img"
                tabIndex={state.disabled ? -1 : 0}
                aria-roledescription="signature pad"
                aria-describedby={settings.noteId}
                aria-label={signaturePadLabel(state, word)}
                onPointerDown={(event) => engine.start(event.nativeEvent)}
            >
                <div className="nk-sign-stage" ref={stage}>
                    <svg className="nk-sign-svg" viewBox="0 0 600 260" aria-hidden="true">
                        <g ref={inkGroup} />
                        <circle className="nk-sign-nib-dot" ref={nibDot} cx="0" cy="0" r="3.4" />
                    </svg>
                </div>
                <div className="nk-sign-base" aria-hidden="true" />
                <div className="nk-sign-wipe" ref={wipe} aria-hidden="true" />
                <span className="nk-sign-hint" aria-hidden="true">
                    <span>{settings.hint}</span>
                </span>
                {settings.signer !== '' ? <span className="nk-sign-signer">{settings.signer}</span> : null}
            </div>

            <div className="nk-sign-tools">
                <div className="nk-sign-radios" role="radiogroup" aria-label={word('ink')} ref={colors}>
                    <span className="nk-sign-glide" ref={colorGlide} aria-hidden="true" />
                    {INKS.map((one) => (
                        <button
                            key={one}
                            type="button"
                            className="nk-sign-swatch"
                            role="radio"
                            aria-label={word(one)}
                            aria-checked={state.ink === one}
                            tabIndex={state.ink === one ? 0 : -1}
                            onClick={() => engine.setInk(one)}
                        >
                            <span className="nk-sign-dot" data-ink={one} />
                        </button>
                    ))}
                </div>

                <div className="nk-sign-radios" role="radiogroup" aria-label={word('nib')} ref={widths}>
                    <span className="nk-sign-glide" ref={widthGlide} aria-hidden="true" />
                    {NIBS.map((one) => (
                        <button
                            key={one}
                            type="button"
                            className="nk-sign-width"
                            role="radio"
                            aria-label={word(one)}
                            aria-checked={state.nib === one}
                            tabIndex={state.nib === one ? 0 : -1}
                            onClick={() => engine.setNib(one)}
                        >
                            <span className="nk-sign-mark" data-nib={one} />
                        </button>
                    ))}
                </div>

                {SIGNATURE_TOOLS.map(([tool, d]) => (
                    <button key={tool} type="button" className="nk-sign-tool" aria-label={word(tool)} title={word(tool)} onClick={act[tool]} disabled={off(tool)}>
                        <svg viewBox="0 0 16 16" aria-hidden="true">
                            <path d={d} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                    </button>
                ))}

                <div className="nk-sign-save">
                    <span className="nk-sign-save-label">{word('saveAs')}</span>
                    <button type="button" className="nk-sign-export" onClick={() => engine.save('png')} disabled={off('export')}>
                        PNG
                    </button>
                    <button type="button" className="nk-sign-export" onClick={() => engine.save('svg')} disabled={off('export')}>
                        SVG
                    </button>
                </div>
            </div>

            <p className="nk-sign-note" id={settings.noteId}>
                {word('note')}
            </p>
            <span className="sr-only" aria-live="polite">
                {state.live}
            </span>
            {settings.fieldName ? <input ref={input} type="hidden" name={settings.fieldName} /> : null}
        </div>
    );
});
