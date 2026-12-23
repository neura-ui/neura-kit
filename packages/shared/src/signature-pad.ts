import { componentDefault, radiusValue, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { toneLook } from './look';
import { phpTruthy } from './utils';
import { prefersReducedMotion } from '../../laravel/resources/js/shared/motion-tokens';
import {
    EASE,
    HISTORY_LIMIT,
    INKS,
    NIBS,
    NIB_SIZE,
    PAD_HEIGHT,
    PAD_WIDTH,
    REPLAY_BUDGET,
    SVG_NS,
    clone,
    isInk,
    isNib,
    safeName,
    signatureToPng,
    signatureToSvg,
    strokePath,
    type Ink,
    type Nib,
    type Point,
    type Stroke,
} from '../../laravel/resources/js/features/forms/signature-geometry';

/**
 * <neura::signature-pad> for the packages: what its view (signature-pad/index.blade.php) works
 * out in PHP, and its Alpine script (packages/laravel/resources/js/features/forms/signature-pad.ts) step for step.
 *
 * The ink's maths (a stroke smoothed, pressed and outlined; the SVG and the PNG) is the kit's own
 * module (signature-geometry.ts), not a copy. The engine owns what the script draws by hand: the
 * paths in the ink group, the nib's dot, the glides' boxes, the stage's and the wipe's motion; the
 * frameworks draw the rest from `state`, as Alpine binds it.
 */

export type { Ink, Nib, Point, Stroke };
export { INKS, NIBS, signatureToPng, signatureToSvg, strokePath };

const text = (value: unknown): string => (value === null || value === undefined || value === false ? '' : value === true ? '1' : String(value));

/** The view's random id (nk-sign- and eight hex digits), made from a framework's stable id instead. */
export function signaturePadId(stable: string): string {
    let hash = 0x811c9dc5;
    for (const char of stable) {
        hash ^= char.charCodeAt(0);
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return `nk-sign-${hash.toString(16).padStart(8, '0')}`;
}

export interface SignaturePadProps {
    signer?: unknown;
    hint?: unknown;
    ink?: unknown;
    nib?: unknown;
    fileName?: unknown;
    label?: unknown;
    name?: unknown;
    id?: unknown;
    size?: unknown;
    variant?: unknown;
    color?: unknown;
    rounded?: unknown;
    shadow?: unknown;
    disabled?: unknown;
}

/** What the script is given (the view's $config, less Livewire's property). */
export interface SignaturePadConfig {
    signer: string;
    hint: string;
    ink: Ink;
    nib: Nib;
    fileName: string;
    label: string;
    disabled: boolean;
}

/**
 * What the view works out in PHP. `generated`: the id the view draws at random when it is given
 * none (signaturePadId). A prop left out (undefined or null) is the view's default, as Blade's
 * @props takes a null.
 */
export function signaturePadSettings(props: SignaturePadProps, generated: string, config: NeuraKitStyleConfig = {}) {
    const given = (value: unknown, fallback: unknown) => (value === undefined || value === null ? fallback : value);
    const look = toneLook('signature-pad', props, config);
    const rounded = props.rounded ?? componentDefault('signature-pad', 'rounded', config);
    const style: Record<string, string> = { ...(look.toneStyle ?? {}), '--nk-sign-radius': radiusValue(rounded as never, config) };
    const signer = text(given(props.signer, ''));
    const hintText = text(given(props.hint, 'Sign here'));
    const hint = hintText !== '' ? hintText : 'Sign here';
    const labelText = text(given(props.label, 'Signature pad'));
    const ink = isInk(props.ink as string) ? (props.ink as Ink) : 'black';
    const nib = isNib(props.nib as string) ? (props.nib as Nib) : 'medium';
    const disabled = phpTruthy(given(props.disabled, false));
    const id = given(props.id, null);
    const name = given(props.name, null);

    return {
        size: look.size,
        variant: look.variant,
        color: look.color,
        roundedToken: look.roundedToken,
        roundedClass: look.roundedClass,
        shadowClass: look.shadowClass,
        style,
        signer,
        hint,
        noteId: `${phpTruthy(id) ? text(id) : generated}-note`,
        fieldName: phpTruthy(name) ? text(name) : null,
        disabled,
        engine: {
            signer,
            hint,
            ink,
            nib,
            fileName: text(given(props.fileName, 'signature')),
            label: labelText !== '' ? labelText : 'Signature pad',
            disabled,
        } satisfies SignaturePadConfig,
    };
}

export interface SignaturePadState {
    ink: Ink;
    nib: Nib;
    label: string;
    disabled: boolean;
    strokes: Stroke[];
    history: Stroke[][];
    step: number;
    svgText: string;
    live: string;
    drawing: boolean;
    replaying: boolean;
    wiping: boolean;
}

/** The script's data at init: what the server draws, and what the engine starts from. */
export function signaturePadRest(config: SignaturePadConfig): SignaturePadState {
    return {
        ink: isInk(config.ink) ? config.ink : 'black',
        nib: isNib(config.nib) ? config.nib : 'medium',
        label: config.label || 'Signature pad',
        disabled: !!config.disabled,
        strokes: [],
        history: [[]],
        step: 0,
        svgText: '',
        live: '',
        drawing: false,
        replaying: false,
        wiping: false,
    };
}

/** The view's `signed` (the root's is-signed class). */
export const signaturePadSigned = (state: SignaturePadState) => state.drawing || state.strokes.length > 0;

/** The view's `padLabel`. */
export function signaturePadLabel(state: SignaturePadState): string {
    const count = state.strokes.length;
    return `${state.label}, ${count} ${count === 1 ? 'stroke' : 'strokes'}`;
}

/** The view's swatches and nibs, in its order. */
export const SIGNATURE_INKS: Array<{ value: Ink; label: string }> = [
    { value: 'black', label: 'Black' },
    { value: 'blue', label: 'Blue' },
    { value: 'violet', label: 'Violet' },
];
export const SIGNATURE_NIBS: Array<{ value: Nib; label: string }> = [
    { value: 'fine', label: 'Fine' },
    { value: 'medium', label: 'Medium' },
    { value: 'bold', label: 'Bold' },
];

/** The tools' icons, as the view inlines them: [label, path]. */
export const SIGNATURE_TOOLS = [
    ['Undo', 'M6.2 4.2 3.4 7l2.8 2.8M4 7h5.1a3.1 3.1 0 1 1 0 6.2H7.2'],
    ['Redo', 'M9.8 4.2 12.6 7 9.8 9.8M12 7H6.9a3.1 3.1 0 1 0 0 6.2H8.8'],
    ['Clear', 'M3.5 4.5h9M6.2 4.5V3.2h3.6v1.3M4.6 4.5l.5 8.2h5.8l.5-8.2'],
    ['Replay', 'M13 8.2a5 5 0 1 1-1.4-3.5M13 3.2v3.1H9.9'],
] as const;
export type SignatureTool = 'Undo' | 'Redo' | 'Clear' | 'Replay';

/** Whether a tool is off, as the view binds its `disabled`. */
export function signatureToolOff(state: SignaturePadState, tool: SignatureTool | 'Export'): boolean {
    if (tool === 'Undo') return state.step === 0;
    if (tool === 'Redo') return state.step >= state.history.length - 1;
    if (tool === 'Replay') return state.strokes.length === 0 || state.replaying;
    return state.strokes.length === 0;
}

export const SIGNATURE_NOTE = 'Press Control or Command Z to undo, add Shift to redo, and Delete to clear.';

/** Where the engine draws and whom it tells. */
export interface SignaturePadHost {
    pad(): HTMLElement | null;
    stage(): HTMLElement | null;
    wipe(): HTMLElement | null;
    ink(): SVGGElement | null;
    nib(): SVGCircleElement | null;
    colors(): HTMLElement | null;
    colorGlide(): HTMLElement | null;
    widths(): HTMLElement | null;
    widthGlide(): HTMLElement | null;
    /** The view's $dispatch, from the root. */
    emit(name: 'signature-change', detail: { svg: string; strokes: Stroke[] }): void;
    /** The model's set (x-modelable): the SVG the strokes make. */
    changed(svg: string): void;
    /** The state changed: draw again. */
    notify(): void;
    /** Alpine's $nextTick: once the state is drawn, a task later. */
    afterDraw(fn: () => void): void;
}

/** The view's Alpine component, its data in `state`, told to the host as it changes. */
export function createSignaturePad(initial: SignaturePadConfig, host: SignaturePadHost) {
    const state = signaturePadRest(initial);
    let fileName = safeName(initial.fileName || 'signature');
    let alive = false;
    let pointer = -1;
    let current: Point[] = [];
    let livePath: SVGPathElement | null = null;
    let move: ((event: PointerEvent) => void) | null = null;
    let up: ((event: PointerEvent) => void) | null = null;
    let frameId = 0;
    let glideObserver: ResizeObserver | null = null;

    // Each time the component is taken away, a new life: what an earlier one asked for later (its
    // $nextTick, a wipe or a PNG that ends after it) does nothing.
    let life = 0;
    const notify = () => alive && host.notify();
    const later = (fn: () => void) => {
        const at = life;
        return () => {
            if (alive && at === life) fn();
        };
    };

    function placeGlide(group: HTMLElement | null, glide: HTMLElement | null, animate: boolean) {
        if (!group || !glide) return;
        const active = group.querySelector<HTMLElement>('[aria-checked="true"]');
        if (!active) return;
        const next = {
            transform: `translate(${active.offsetLeft}px, ${active.offsetTop}px)`,
            width: `${active.offsetWidth}px`,
            height: `${active.offsetHeight}px`,
        };
        if (animate && !prefersReducedMotion() && glide.offsetWidth > 0) {
            glide.animate(
                [{ transform: glide.style.transform || next.transform, width: glide.style.width || next.width, height: glide.style.height || next.height }, next],
                { duration: 180, easing: EASE, fill: 'forwards' },
            );
        }
        glide.style.transform = next.transform;
        glide.style.width = next.width;
        glide.style.height = next.height;
    }
    const placeColors = (animate: boolean) => placeGlide(host.colors(), host.colorGlide(), animate);
    const placeWidths = (animate: boolean) => placeGlide(host.widths(), host.widthGlide(), animate);

    // Alpine's $nextTick: every callback asked for before the first runs runs with it, in order, in
    // one task (two picks in a row say the last only), once the state is drawn.
    const ticks: Array<() => void> = [];
    function nextTick(fn: () => void) {
        ticks.push(later(fn));
        host.afterDraw(() => {
            while (ticks.length) ticks.shift()!();
        });
    }

    function say(message: string) {
        state.live = '';
        notify();
        nextTick(() => {
            state.live = message;
            notify();
        });
    }

    function pointFrom(event: PointerEvent): Point {
        const pad = host.pad() as HTMLElement;
        const rect = pad.getBoundingClientRect();
        const pen = event.pointerType === 'pen' && event.pressure > 0 && event.pressure < 1;
        return {
            x: rect.width ? ((event.clientX - rect.left) / rect.width) * PAD_WIDTH : 0,
            y: rect.height ? ((event.clientY - rect.top) / rect.height) * PAD_HEIGHT : 0,
            t: event.timeStamp,
            p: pen ? event.pressure : 0,
        };
    }

    function pushPoint(point: Point) {
        const last = current[current.length - 1];
        if (last && Math.hypot(point.x - last.x, point.y - last.y) < 0.45) return;
        current.push(point);
        livePath?.setAttribute('d', strokePath(current, NIB_SIZE[state.nib]));
    }

    function detachPointer() {
        if (move) window.removeEventListener('pointermove', move);
        if (up) {
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
        }
        move = null;
        up = null;
    }

    function cancelStroke() {
        state.drawing = false;
        current = [];
        livePath?.remove();
        livePath = null;
        detachPointer();
        notify();
    }

    function paint() {
        const ink = host.ink();
        if (!ink) return;
        ink.replaceChildren();
        ink.style.opacity = '';
        for (const stroke of state.strokes) {
            const path = document.createElementNS(SVG_NS, 'path');
            path.setAttribute('data-ink', stroke.color);
            path.setAttribute('d', strokePath(stroke.points, NIB_SIZE[stroke.width]));
            ink.append(path);
        }
    }

    function syncOutput(message: string) {
        state.svgText = signatureToSvg(state.strokes);
        paint();
        say(message);
        host.emit('signature-change', { svg: state.svgText, strokes: clone(state.strokes) });
        host.changed(state.svgText);
        notify();
    }

    function commit(next: Stroke[], message: string) {
        const strokes = clone(next);
        let past = state.history.slice(0, state.step + 1).map((item) => clone(item));
        past.push(strokes);
        if (past.length > HISTORY_LIMIT) past = past.slice(past.length - HISTORY_LIMIT);
        state.history = past;
        state.step = past.length - 1;
        state.strokes = strokes;
        syncOutput(message);
    }

    function finish() {
        if (!state.drawing) return;
        const points = current.slice();
        cancelStroke();
        if (!points.length) return;
        const stroke: Stroke = { color: state.ink, width: state.nib, points };
        commit(state.strokes.concat([stroke]), 'Stroke added');
    }

    function stopReplay(announce: boolean) {
        state.replaying = false;
        if (frameId) cancelAnimationFrame(frameId);
        frameId = 0;
        const nib = host.nib();
        if (nib) nib.style.opacity = '0';
        if (host.ink()) paint();
        if (announce) say('Replay stopped');
        notify();
    }

    const engine = {
        state,

        /** The view's init(): the glides placed once drawn, and kept in place as the swatches' box changes. */
        attach() {
            alive = true;
            nextTick(() => {
                placeColors(false);
                placeWidths(false);
                glideObserver = new ResizeObserver(() => {
                    placeColors(false);
                    placeWidths(false);
                });
                const colors = host.colors();
                if (colors) glideObserver.observe(colors);
            });
        },

        destroy() {
            if (frameId) cancelAnimationFrame(frameId);
            frameId = 0;
            state.replaying = false;
            detachPointer();
            glideObserver?.disconnect();
            glideObserver = null;
            alive = false;
            life += 1;
        },

        /**
         * New props, which the view reads once: the label, the file's name and `disabled` as they
         * are; a new ink or nib is picked as a click picks it, its glide moving, unannounced.
         */
        configure(next: SignaturePadConfig, changed: { ink: boolean; nib: boolean }) {
            state.label = next.label || 'Signature pad';
            state.disabled = !!next.disabled;
            fileName = safeName(next.fileName || 'signature');
            if (changed.ink && isInk(next.ink) && next.ink !== state.ink) {
                state.ink = next.ink;
                nextTick(() => placeColors(true));
            }
            if (changed.nib && isNib(next.nib) && next.nib !== state.nib) {
                state.nib = next.nib;
                nextTick(() => placeWidths(true));
            }
            notify();
        },

        /** A value from the app (x-modelable's outer set): the field's SVG, the ink drawn kept. */
        receive(svg: string | null | undefined) {
            state.svgText = svg ?? '';
            notify();
        },

        setInk(color: Ink) {
            if (state.ink === color) return;
            state.ink = color;
            say(`${color} ink`);
            nextTick(() => placeColors(true));
            notify();
        },

        setNib(nib: Nib) {
            if (state.nib === nib) return;
            state.nib = nib;
            say(`${nib} nib`);
            nextTick(() => placeWidths(true));
            notify();
        },

        start(event: PointerEvent) {
            if (state.disabled || state.wiping || event.button !== 0) return;
            if (state.replaying) stopReplay(false);
            event.preventDefault();
            host.pad()?.focus({ preventScroll: true });
            state.drawing = true;
            pointer = event.pointerId;
            current = [];
            const path = document.createElementNS(SVG_NS, 'path');
            path.setAttribute('data-ink', state.ink);
            host.ink()?.append(path);
            livePath = path;
            const coalesced = event.getCoalescedEvents?.() ?? [];
            pushPoint(pointFrom(event));
            for (const sample of coalesced) pushPoint(pointFrom(sample));
            move = (sample) => {
                if (!state.drawing || sample.pointerId !== pointer) return;
                sample.preventDefault();
                const list = sample.getCoalescedEvents?.() ?? [sample];
                for (const item of list) pushPoint(pointFrom(item));
            };
            up = (sample) => {
                if (sample.pointerId !== pointer) return;
                finish();
            };
            window.addEventListener('pointermove', move, { passive: false });
            window.addEventListener('pointerup', up);
            window.addEventListener('pointercancel', up);
            notify();
        },

        undo() {
            if (state.drawing) cancelStroke();
            if (state.replaying) stopReplay(false);
            if (state.wiping || state.step <= 0) return;
            state.step -= 1;
            state.strokes = clone(state.history[state.step]);
            syncOutput('Undone');
        },

        redo() {
            if (state.drawing) cancelStroke();
            if (state.replaying) stopReplay(false);
            if (state.wiping || state.step >= state.history.length - 1) return;
            state.step += 1;
            state.strokes = clone(state.history[state.step]);
            syncOutput('Redone');
        },

        clear() {
            if (state.disabled || state.wiping) return;
            if (state.drawing) cancelStroke();
            if (state.replaying) stopReplay(false);
            if (!state.strokes.length) return;
            const stage = host.stage() as HTMLElement;
            const wipe = host.wipe() as HTMLElement;
            state.wiping = true;
            notify();
            if (prefersReducedMotion()) {
                stage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }).finished.finally(
                    later(() => {
                        stage.getAnimations().forEach((animation) => animation.cancel());
                        stage.style.opacity = '';
                        state.wiping = false;
                        commit([], 'Signature cleared');
                    }),
                );
                return;
            }
            const motion = { duration: 560, easing: EASE, fill: 'forwards' as FillMode };
            stage.animate([{ clipPath: 'inset(0% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 100%)' }], motion);
            wipe.animate(
                [
                    { left: '-16%', opacity: 0 },
                    { left: '6%', opacity: 1, offset: 0.14 },
                    { left: '108%', opacity: 0 },
                ],
                motion,
            ).finished.finally(
                later(() => {
                    stage.getAnimations().forEach((animation) => animation.cancel());
                    wipe.getAnimations().forEach((animation) => animation.cancel());
                    stage.style.clipPath = '';
                    state.wiping = false;
                    commit([], 'Signature cleared');
                }),
            );
        },

        replay() {
            if (state.disabled || state.wiping || state.replaying || !state.strokes.length) return;
            if (state.drawing) cancelStroke();
            const strokes = clone(state.strokes);
            state.replaying = true;
            say('Replaying');
            const ink = host.ink() as SVGGElement;
            const nib = host.nib() as SVGCircleElement;
            if (prefersReducedMotion()) {
                paint();
                ink.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, fill: 'forwards' }).finished.finally(
                    later(() => {
                        ink.style.opacity = '';
                        state.replaying = false;
                        say('Replay finished');
                        notify();
                    }),
                );
                notify();
                return;
            }
            const gap = 120;
            const pieces = strokes.map((stroke) => {
                const pts = stroke.points;
                const raw = pts.length < 2 ? 180 : Math.min(900, Math.max(180, (pts[pts.length - 1]?.t || 0) - (pts[0]?.t || 0) || 280));
                return { stroke, raw };
            });
            const rawTotal = pieces.reduce((sum, piece) => sum + piece.raw, 0) + gap * Math.max(0, pieces.length - 1);
            const scale = rawTotal > REPLAY_BUDGET ? REPLAY_BUDGET / rawTotal : 1;
            let cursor = 0;
            const schedule = pieces.map((piece, index) => {
                const start = cursor;
                const duration = piece.raw * scale;
                cursor += duration + (index < pieces.length - 1 ? gap * scale : 0);
                return { stroke: piece.stroke, start, duration };
            });
            const total = Math.max(cursor, 1);
            const started = performance.now();
            ink.replaceChildren();
            const frame = (now: number) => {
                if (!state.replaying) return;
                const elapsed = now - started;
                if (elapsed >= total) {
                    state.replaying = false;
                    frameId = 0;
                    nib.style.opacity = '0';
                    paint();
                    say('Replay finished');
                    notify();
                    return;
                }
                ink.replaceChildren();
                let tip: Point | null = null;
                let tipInk: Ink = 'black';
                for (const piece of schedule) {
                    if (elapsed + 0.01 < piece.start) break;
                    const local = piece.duration <= 0 ? 1 : Math.min(1, (elapsed - piece.start) / piece.duration);
                    const count = Math.max(1, Math.ceil(piece.stroke.points.length * local));
                    const partial = piece.stroke.points.slice(0, count);
                    const path = document.createElementNS(SVG_NS, 'path');
                    path.setAttribute('data-ink', piece.stroke.color);
                    path.setAttribute('d', strokePath(partial, NIB_SIZE[piece.stroke.width]));
                    ink.append(path);
                    if (local < 1) {
                        tip = partial[partial.length - 1];
                        tipInk = piece.stroke.color;
                    }
                }
                if (tip) {
                    nib.setAttribute('cx', String(tip.x));
                    nib.setAttribute('cy', String(tip.y));
                    nib.setAttribute('data-ink', tipInk);
                    nib.style.opacity = '1';
                } else {
                    nib.style.opacity = '0';
                }
                frameId = requestAnimationFrame(frame);
            };
            frameId = requestAnimationFrame(frame);
            notify();
        },

        stopReplay,

        save(kind: 'png' | 'svg') {
            if (state.replaying) stopReplay(false);
            const strokes = clone(state.strokes);
            if (!strokes.length) {
                say('Nothing to export');
                return;
            }
            if (kind === 'svg') {
                engine.download(new Blob([signatureToSvg(strokes)], { type: 'image/svg+xml' }), `${fileName}.svg`);
                say('SVG saved');
                return;
            }
            // The file asked for is saved even if the pad is taken away meanwhile; only its words are not said.
            const saved = later(() => say('PNG saved'));
            const failed = later(() => say('Could not save PNG'));
            signatureToPng(strokes)
                .then((blob) => {
                    engine.download(blob, `${fileName}.png`);
                    saved();
                })
                .catch(failed);
        },

        download(blob: Blob, name: string) {
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = name;
            link.click();
            URL.revokeObjectURL(link.href);
        },

        onKey(event: KeyboardEvent) {
            if (state.disabled) return;
            const key = event.key;
            const meta = event.metaKey || event.ctrlKey;
            if (meta && key.toLowerCase() === 'z') {
                event.preventDefault();
                if (event.shiftKey) engine.redo();
                else engine.undo();
                return;
            }
            if (meta && key.toLowerCase() === 'y') {
                event.preventDefault();
                engine.redo();
                return;
            }
            if (key === 'Escape' && state.replaying) {
                event.preventDefault();
                stopReplay(true);
                return;
            }
            if ((key === 'Delete' || key === 'Backspace') && event.target === host.pad()) {
                event.preventDefault();
                engine.clear();
                return;
            }
            const target = event.target as HTMLElement | null;
            const radio = target?.closest?.('[role="radio"]') as HTMLElement | null;
            if (!radio) return;
            if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(key)) return;
            const group = radio.closest('[role="radiogroup"]');
            if (!group) return;
            const radios = [...group.querySelectorAll<HTMLElement>('[role="radio"]')];
            const index = radios.indexOf(radio);
            if (index < 0) return;
            const dir = key === 'ArrowRight' || key === 'ArrowDown' ? 1 : -1;
            const next = radios[(index + dir + radios.length) % radios.length];
            event.preventDefault();
            next.focus();
            next.click();
        },
    };

    return engine;
}

export type SignaturePadEngine = ReturnType<typeof createSignaturePad>;
