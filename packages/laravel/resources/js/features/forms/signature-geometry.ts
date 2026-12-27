/**
 * The signature pad's ink, as its script draws and exports it: a stroke's points smoothed,
 * pressed and outlined into a filled path in the pad's 600 by 260 space, and the signature as
 * an SVG or a PNG. Pure: no Alpine, no page. Moved out of signature-pad.ts so the React and
 * Vue packages draw with this same code.
 */

export const EASE = 'cubic-bezier(0.22, 1, 0.36, 1)';
export const SVG_NS = 'http://www.w3.org/2000/svg';
export const PAD_WIDTH = 600;
export const PAD_HEIGHT = 260;
export const HISTORY_LIMIT = 60;
export const REPLAY_BUDGET = 3200;

export const INKS = ['black', 'blue', 'violet'] as const;
export const NIBS = ['fine', 'medium', 'bold'] as const;

export type Ink = (typeof INKS)[number];
export type Nib = (typeof NIBS)[number];

export interface Point {
    x: number;
    y: number;
    t: number;
    p: number;
}

export interface Stroke {
    color: Ink;
    width: Nib;
    points: Point[];
}

export interface Box {
    x: number;
    y: number;
    w: number;
    h: number;
}

export interface SignaturePadConfig {
    signer?: string;
    hint?: string;
    ink?: string;
    nib?: string;
    fileName?: string;
    label?: string;
    disabled?: boolean;
    wireProperty?: string | null;
    /** wire:model.live: each change sends a request. Not said (a view published before it): it does too. */
    wireLive?: boolean;
}

/** The pad's words, under their keys in resources/lang (`signature` and the name). */
export const SIGNATURE_WORDS = {
    label: 'Signature pad',
    hint: 'Sign here',
    ink: 'Ink color',
    black: 'Black',
    blue: 'Blue',
    violet: 'Violet',
    nib: 'Nib width',
    fine: 'Fine',
    medium: 'Medium',
    bold: 'Bold',
    undo: 'Undo',
    redo: 'Redo',
    clear: 'Clear',
    replay: 'Replay',
    saveAs: 'Save as',
    note: 'Press Control or Command Z to undo, add Shift to redo, and Delete to clear.',
    stroke: '{count} stroke',
    strokes: '{count} strokes',
    inkPicked: '{color} ink',
    nibPicked: '{width} nib',
    added: 'Stroke added',
    undone: 'Undone',
    redone: 'Redone',
    cleared: 'Signature cleared',
    replaying: 'Replaying',
    replayFinished: 'Replay finished',
    replayStopped: 'Replay stopped',
    nothing: 'Nothing to export',
    svgSaved: 'SVG saved',
    pngSaved: 'PNG saved',
    pngFailed: 'Could not save PNG',
} as const;

export type SignatureWord = keyof typeof SIGNATURE_WORDS;
export type SignatureSay = (word: SignatureWord, params?: Record<string, string>) => string;

/** The pad's words as `t` has them, else in English. */
export function signatureSay(t?: (key: string, params: Record<string, string>, otherwise: string) => string): SignatureSay {
    return (word, params = {}) => {
        const english = SIGNATURE_WORDS[word] as string;
        const said = t?.(`signature${word[0].toUpperCase()}${word.slice(1)}`, params, english) ?? english;

        return Object.entries(params).reduce((text, [name, value]) => text.split(`{${name}}`).join(value), said);
    };
}

export const NIB_SIZE: Record<Nib, number> = {
    fine: 3.4,
    medium: 6.4,
    bold: 10.4,
};

export const PRINT: Record<Ink, string> = {
    black: '#111111',
    blue: '#1d4ed8',
    violet: '#5b21b6',
};

export function isInk(value: string | undefined): value is Ink {
    return INKS.includes(value as Ink);
}

export function isNib(value: string | undefined): value is Nib {
    return NIBS.includes(value as Nib);
}

export function num(value: number): string {
    return (Math.round(value * 10) / 10).toString();
}

export function clone<T>(value: T): T {
    return JSON.parse(JSON.stringify(value)) as T;
}

export function safeName(name: string): string {
    const clean = name.replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '');
    return clean || 'signature';
}

export function streamline(points: Point[]): Point[] {
    if (points.length < 3) return points.map((point) => ({ ...point }));
    const out: Point[] = [{ ...points[0] }];
    let prev = { ...points[0] };
    for (let i = 1; i < points.length; i++) {
        const point = points[i];
        prev = {
            x: prev.x + (point.x - prev.x) * 0.45,
            y: prev.y + (point.y - prev.y) * 0.45,
            t: point.t,
            p: point.p,
        };
        out.push(prev);
    }
    return out;
}

export function withPressure(points: Point[]): Point[] {
    const next = points.map((point, index) => {
        if (point.p > 0 && point.p < 0.99) return { ...point };
        const prev = points[Math.max(0, index - 1)];
        const after = points[Math.min(points.length - 1, index + 1)];
        const dist = Math.hypot(after.x - prev.x, after.y - prev.y);
        const dt = Math.max(8, after.t - prev.t);
        const speed = dist / dt;
        return { ...point, p: Math.max(0.16, Math.min(1, 1.18 - speed * 1.05)) };
    });
    for (let i = 1; i < next.length; i++) {
        next[i].p = next[i - 1].p * 0.42 + next[i].p * 0.58;
    }
    return next;
}

export function outline(points: Point[], size: number): Point[] {
    const smoothed = withPressure(streamline(points));
    const left: Point[] = [];
    const right: Point[] = [];
    for (let i = 0; i < smoothed.length; i++) {
        const prev = smoothed[Math.max(0, i - 1)];
        const after = smoothed[Math.min(smoothed.length - 1, i + 1)];
        let dx = after.x - prev.x;
        let dy = after.y - prev.y;
        const len = Math.hypot(dx, dy) || 1;
        dx /= len;
        dy /= len;
        const t = i / Math.max(1, smoothed.length - 1);
        const taper = 0.2 + 0.8 * Math.min(Math.min(1, t / 0.07), Math.min(1, (1 - t) / 0.14));
        const radius = (size / 2) * (0.32 + 0.68 * smoothed[i].p) * taper;
        left.push({ x: smoothed[i].x - dy * radius, y: smoothed[i].y + dx * radius, t: 0, p: 0 });
        right.push({ x: smoothed[i].x + dy * radius, y: smoothed[i].y - dx * radius, t: 0, p: 0 });
    }
    return left.concat(right.reverse());
}

export function strokePath(points: Point[], size: number): string {
    if (!points.length) return '';
    if (points.length < 2) {
        const point = points[0];
        const radius = size * 0.34;
        return `M ${num(point.x - radius)} ${num(point.y)} A ${num(radius)} ${num(radius)} 0 1 0 ${num(point.x + radius)} ${num(point.y)} A ${num(radius)} ${num(radius)} 0 1 0 ${num(point.x - radius)} ${num(point.y)} Z`;
    }
    const shape = outline(points, size);
    if (shape.length < 2) return '';
    let d = `M ${num(shape[0].x)} ${num(shape[0].y)}`;
    for (let i = 1; i < shape.length - 1; i++) {
        const mx = (shape[i].x + shape[i + 1].x) / 2;
        const my = (shape[i].y + shape[i + 1].y) / 2;
        d += ` Q ${num(shape[i].x)} ${num(shape[i].y)} ${num(mx)} ${num(my)}`;
    }
    const last = shape[shape.length - 1];
    d += ` L ${num(last.x)} ${num(last.y)} Z`;
    return d;
}

export function inkBounds(strokes: Stroke[]): Box {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const stroke of strokes) {
        const pad = NIB_SIZE[stroke.width] / 2 + 10;
        for (const point of stroke.points) {
            minX = Math.min(minX, point.x - pad);
            minY = Math.min(minY, point.y - pad);
            maxX = Math.max(maxX, point.x + pad);
            maxY = Math.max(maxY, point.y + pad);
        }
    }
    if (!Number.isFinite(minX)) {
        return { x: 0, y: 0, w: PAD_WIDTH, h: PAD_HEIGHT };
    }
    return {
        x: minX,
        y: minY,
        w: Math.max(1, maxX - minX),
        h: Math.max(1, maxY - minY),
    };
}

export function signatureToSvg(strokes: Stroke[]): string {
    if (!strokes.length) return '';
    const box = inkBounds(strokes);
    const paths = strokes
        .map((stroke) => `<path fill="${PRINT[stroke.color]}" d="${strokePath(stroke.points, NIB_SIZE[stroke.width])}"/>`)
        .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${num(box.x)} ${num(box.y)} ${num(box.w)} ${num(box.h)}" width="${num(box.w)}" height="${num(box.h)}">${paths}</svg>`;
}

export function signatureToPng(strokes: Stroke[], scale = 3): Promise<Blob> {
    const svg = signatureToSvg(strokes);
    if (!svg) return Promise.reject(new Error('empty'));
    const box = inkBounds(strokes);
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
        const image = new Image();
        image.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(box.w * scale));
            canvas.height = Math.max(1, Math.round(box.h * scale));
            const context = canvas.getContext('2d');
            if (!context) {
                URL.revokeObjectURL(url);
                reject(new Error('canvas'));
                return;
            }
            context.scale(scale, scale);
            context.drawImage(image, 0, 0, box.w, box.h);
            URL.revokeObjectURL(url);
            canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('blob'))), 'image/png');
        };
        image.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('svg'));
        };
        image.src = url;
    });
}
