import { onAlpineInit } from '../../runtime/alpine';
import { prefersReducedMotion } from '../../shared/motion-tokens';
import {
    EASE,
    HISTORY_LIMIT,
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
    signatureSay,
    signatureToSvg,
    strokePath,
    type Ink,
    type Nib,
    type Point,
    type SignaturePadConfig,
    type Stroke,
} from './signature-geometry';

// The page's words, once they are loaded.
const word = signatureSay((key, params, english) => {
    const said = (window as any).t?.(key, params);

    return said && said !== key ? said : english;
});

/**
 * Signature pad.
 *
 * Ink lives in a 600 by 260 space so a stroke scales with the pad.
 * The live stroke writes its path on each pointer move. History keeps
 * the last 60 states. Clear wipes the ink; replay redraws it.
 */

onAlpineInit(() => {
    window.Alpine.data('neuraSignaturePad', (config: SignaturePadConfig = {}) => ({
        signer: config.signer ?? '',
        hint: config.hint || word('hint'),
        ink: (isInk(config.ink) ? config.ink : 'black') as Ink,
        nib: (isNib(config.nib) ? config.nib : 'medium') as Nib,
        fileName: safeName(config.fileName || 'signature'),
        label: config.label || word('label'),
        disabled: !!config.disabled,
        wireProperty: config.wireProperty ?? null,
        wireLive: config.wireLive ?? true,
        wireUnsent: false,
        strokes: [] as Stroke[],
        history: [[]] as Stroke[][],
        step: 0,
        svgText: '',
        live: '',
        drawing: false,
        replaying: false,
        wiping: false,
        _gone: false,
        _pointer: -1,
        _current: [] as Point[],
        _live: null as SVGPathElement | null,
        _move: null as ((event: PointerEvent) => void) | null,
        _up: null as ((event: PointerEvent) => void) | null,
        _frame: 0,
        _glideObserver: null as ResizeObserver | null,

        get signed(): boolean {
            return this.drawing || this.strokes.length > 0;
        },

        get padLabel(): string {
            const count = this.strokes.length;
            return `${this.label}, ${word(count === 1 ? 'stroke' : 'strokes', { count: String(count) })}`;
        },

        init() {
            this.$nextTick(() => {
                this.placeGlide(this.$refs.colors, this.$refs.colorGlide, false);
                this.placeGlide(this.$refs.widths, this.$refs.widthGlide, false);
                this._glideObserver = new ResizeObserver(() => {
                    this.placeGlide(this.$refs.colors, this.$refs.colorGlide, false);
                    this.placeGlide(this.$refs.widths, this.$refs.widthGlide, false);
                });
                this._glideObserver.observe(this.$refs.colors);
            });
        },

        destroy() {
            this._gone = true;
            if (this._frame) cancelAnimationFrame(this._frame);
            this.replaying = false;
            this.detachPointer();
            this._glideObserver?.disconnect();
        },

        placeGlide(group: HTMLElement | undefined, glide: HTMLElement | undefined, animate: boolean) {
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
        },

        setInk(color: Ink) {
            if (this.ink === color) return;
            this.ink = color;
            this.say(word('inkPicked', { color: word(color).toLowerCase() }));
            this.$nextTick(() => this.placeGlide(this.$refs.colors, this.$refs.colorGlide, true));
        },

        setNib(nib: Nib) {
            if (this.nib === nib) return;
            this.nib = nib;
            this.say(word('nibPicked', { width: word(nib).toLowerCase() }));
            this.$nextTick(() => this.placeGlide(this.$refs.widths, this.$refs.widthGlide, true));
        },

        pointFrom(event: PointerEvent): Point {
            const pad = this.$refs.pad as HTMLElement;
            const rect = pad.getBoundingClientRect();
            const pen = event.pointerType === 'pen' && event.pressure > 0 && event.pressure < 1;
            return {
                x: rect.width ? ((event.clientX - rect.left) / rect.width) * PAD_WIDTH : 0,
                y: rect.height ? ((event.clientY - rect.top) / rect.height) * PAD_HEIGHT : 0,
                t: event.timeStamp,
                p: pen ? event.pressure : 0,
            };
        },

        pushPoint(point: Point) {
            const last = this._current[this._current.length - 1];
            if (last && Math.hypot(point.x - last.x, point.y - last.y) < 0.45) return;
            this._current.push(point);
            this._live?.setAttribute('d', strokePath(this._current, NIB_SIZE[this.nib as Nib]));
        },

        start(event: PointerEvent) {
            if (this.disabled || this.wiping || event.button !== 0) return;
            if (this.replaying) this.stopReplay(false);
            event.preventDefault();
            (this.$refs.pad as HTMLElement).focus({ preventScroll: true });
            this.drawing = true;
            this._pointer = event.pointerId;
            this._current = [];
            const path = document.createElementNS(SVG_NS, 'path');
            path.setAttribute('data-ink', this.ink);
            (this.$refs.ink as SVGGElement).append(path);
            this._live = path;
            const coalesced = event.getCoalescedEvents?.() ?? [];
            this.pushPoint(this.pointFrom(event));
            for (const sample of coalesced) this.pushPoint(this.pointFrom(sample));
            this._move = (sample) => {
                if (!this.drawing || sample.pointerId !== this._pointer) return;
                sample.preventDefault();
                const list = sample.getCoalescedEvents?.() ?? [sample];
                for (const item of list) this.pushPoint(this.pointFrom(item));
            };
            this._up = (sample) => {
                if (sample.pointerId !== this._pointer) return;
                this.finish();
            };
            window.addEventListener('pointermove', this._move, { passive: false });
            window.addEventListener('pointerup', this._up);
            window.addEventListener('pointercancel', this._up);
        },

        finish() {
            if (!this.drawing) return;
            const points = this._current.slice();
            this.cancelStroke();
            if (!points.length) return;
            const stroke: Stroke = { color: this.ink, width: this.nib, points };
            this.commit(this.strokes.concat([stroke]), word('added'));
        },

        cancelStroke() {
            this.drawing = false;
            this._current = [];
            this._live?.remove();
            this._live = null;
            this.detachPointer();
        },

        detachPointer() {
            if (this._move) window.removeEventListener('pointermove', this._move);
            if (this._up) {
                window.removeEventListener('pointerup', this._up);
                window.removeEventListener('pointercancel', this._up);
            }
            this._move = null;
            this._up = null;
        },

        commit(next: Stroke[], message: string) {
            const strokes = clone(next);
            let past = this.history.slice(0, this.step + 1).map((item) => clone(item));
            past.push(strokes);
            if (past.length > HISTORY_LIMIT) past = past.slice(past.length - HISTORY_LIMIT);
            this.history = past;
            this.step = past.length - 1;
            this.strokes = strokes;
            this.syncOutput(message);
        },

        undo() {
            if (this.drawing) this.cancelStroke();
            if (this.replaying) this.stopReplay(false);
            if (this.wiping || this.step <= 0) return;
            this.step -= 1;
            this.strokes = clone(this.history[this.step]);
            this.syncOutput(word('undone'));
        },

        redo() {
            if (this.drawing) this.cancelStroke();
            if (this.replaying) this.stopReplay(false);
            if (this.wiping || this.step >= this.history.length - 1) return;
            this.step += 1;
            this.strokes = clone(this.history[this.step]);
            this.syncOutput(word('redone'));
        },

        clear() {
            if (this.disabled || this.wiping) return;
            if (this.drawing) this.cancelStroke();
            if (this.replaying) this.stopReplay(false);
            if (!this.strokes.length) return;
            const stage = this.$refs.stage as HTMLElement;
            const wipe = this.$refs.wipe as HTMLElement;
            this.wiping = true;
            if (prefersReducedMotion()) {
                stage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }).finished.finally(() => {
                    stage.getAnimations().forEach((animation) => animation.cancel());
                    stage.style.opacity = '';
                    if (this._gone) return;
                    this.wiping = false;
                    this.commit([], word('cleared'));
                });
                return;
            }
            const motion = { duration: 560, easing: EASE, fill: 'forwards' as FillMode };
            stage.animate(
                [{ clipPath: 'inset(0% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 100%)' }],
                motion,
            );
            wipe.animate(
                [
                    { left: '-16%', opacity: 0 },
                    { left: '6%', opacity: 1, offset: 0.14 },
                    { left: '108%', opacity: 0 },
                ],
                motion,
            ).finished.finally(() => {
                stage.getAnimations().forEach((animation) => animation.cancel());
                wipe.getAnimations().forEach((animation) => animation.cancel());
                stage.style.clipPath = '';
                // Taken off the page before the end: the signature is not wiped.
                if (this._gone) return;
                this.wiping = false;
                this.commit([], word('cleared'));
            });
        },

        replay() {
            if (this.disabled || this.wiping || this.replaying || !this.strokes.length) return;
            if (this.drawing) this.cancelStroke();
            const strokes = clone(this.strokes) as Stroke[];
            this.replaying = true;
            this.say(word('replaying'));
            const ink = this.$refs.ink as SVGGElement;
            const nib = this.$refs.nib as SVGCircleElement;
            if (prefersReducedMotion()) {
                this.paint();
                ink.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, fill: 'forwards' }).finished.finally(() => {
                    ink.style.opacity = '';
                    this.replaying = false;
                    this.say(word('replayFinished'));
                });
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
                if (!this.replaying) return;
                const elapsed = now - started;
                if (elapsed >= total) {
                    this.replaying = false;
                    this._frame = 0;
                    nib.style.opacity = '0';
                    this.paint();
                    this.say(word('replayFinished'));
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
                this._frame = requestAnimationFrame(frame);
            };
            this._frame = requestAnimationFrame(frame);
        },

        stopReplay(announce: boolean) {
            this.replaying = false;
            if (this._frame) cancelAnimationFrame(this._frame);
            this._frame = 0;
            const nib = this.$refs.nib as SVGCircleElement | undefined;
            if (nib) nib.style.opacity = '0';
            if (this.$refs.ink) this.paint();
            if (announce) this.say(word('replayStopped'));
        },

        paint() {
            const ink = this.$refs.ink as SVGGElement | undefined;
            if (!ink) return;
            ink.replaceChildren();
            ink.style.opacity = '';
            for (const stroke of this.strokes) {
                const path = document.createElementNS(SVG_NS, 'path');
                path.setAttribute('data-ink', stroke.color);
                path.setAttribute('d', strokePath(stroke.points, NIB_SIZE[stroke.width]));
                ink.append(path);
            }
        },

        syncOutput(message: string) {
            this.svgText = signatureToSvg(this.strokes);
            this.paint();
            this.say(message);
            this.$dispatch('signature-change', { svg: this.svgText, strokes: clone(this.strokes) });
            this.pushWire();
        },

        /** left: the pad is left, what .blur, .change and .lazy wait for. */
        pushWire(left = false) {
            if (!this.wireProperty || !this.$wire || (left && !this.wireUnsent)) return;
            this.wireUnsent = !this.wireLive && !left;
            this.$wire.set(this.wireProperty, this.svgText, !this.wireUnsent);
        },

        say(message: string) {
            this.live = '';
            this.$nextTick(() => {
                this.live = message;
            });
        },

        save(kind: 'png' | 'svg') {
            if (this.replaying) this.stopReplay(false);
            const strokes = clone(this.strokes) as Stroke[];
            if (!strokes.length) {
                this.say(word('nothing'));
                return;
            }
            if (kind === 'svg') {
                this.download(new Blob([signatureToSvg(strokes)], { type: 'image/svg+xml' }), `${this.fileName}.svg`);
                this.say(word('svgSaved'));
                return;
            }
            signatureToPng(strokes)
                .then((blob) => {
                    this.download(blob, `${this.fileName}.png`);
                    this.say(word('pngSaved'));
                })
                .catch(() => this.say(word('pngFailed')));
        },

        download(blob: Blob, name: string) {
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = name;
            link.click();
            URL.revokeObjectURL(link.href);
        },

        onKey(event: KeyboardEvent) {
            if (this.disabled) return;
            const key = event.key;
            const meta = event.metaKey || event.ctrlKey;
            if (meta && key.toLowerCase() === 'z') {
                event.preventDefault();
                if (event.shiftKey) this.redo();
                else this.undo();
                return;
            }
            if (meta && key.toLowerCase() === 'y') {
                event.preventDefault();
                this.redo();
                return;
            }
            if (key === 'Escape' && this.replaying) {
                event.preventDefault();
                this.stopReplay(true);
                return;
            }
            if ((key === 'Delete' || key === 'Backspace') && event.target === this.$refs.pad) {
                event.preventDefault();
                this.clear();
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
    }));
});

// The geometry's exports, from here as before.
export { signatureToPng, signatureToSvg, strokePath } from './signature-geometry';
