/**
 * <neura::orb> for the packages: the canvas orb (orb/index.blade.php, its script
 * packages/laravel/resources/js/features/media/orb.ts) and the CSS orb (orb/css.blade.php, its geometry
 * packages/laravel/src/Support/OrbCssGeometry.php), as the views and the script work them out.
 *
 * The canvas orb's six geometries are the kit's own module (orb-modes.ts), not a copy; what the
 * Alpine component wires around them (the 80px stage, the pixel ratio, the speed, the frames,
 * reduced motion) is here, step for step. The CSS orb's nodes are OrbCssGeometry ported line
 * for line, its numbers written as PHP writes them: a float echoed as PHP echoes it
 * (phpFloatText), number_format() as PHP formats it; PHP's integer arithmetic kept where it
 * shows (a zero delay is 0, not -0; the square's corners).
 */
import { componentDefault, orb as orbTokens, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { MODES } from '../../laravel/resources/js/features/media/orb-modes';
import { phpFloatText, phpInt, phpNumberFormat } from './utils';

export { MODES as ORB_MODES };


/** filter_var($value, FILTER_VALIDATE_BOOLEAN). */
const validateBoolean = (value: unknown) => {
    if (value === true) return true;
    if (typeof value === 'number') return value === 1;
    return typeof value === 'string' && ['1', 'true', 'on', 'yes'].includes(value.trim().toLowerCase());
};

/** PHP's `$a ?: $b`. */
const or = <T>(value: unknown, fallback: T): T | unknown => (value === null || value === undefined || value === false || value === '' || value === 0 || value === '0' || (Array.isArray(value) && !value.length) ? fallback : value);

/** A value as PHP interpolates it in a string ("{$size}px"). */
export function phpText(value: unknown): string {
    if (value === null || value === undefined || value === false) return '';
    if (value === true) return '1';
    if (typeof value === 'number') return Number.isInteger(value) ? String(value) : phpFloatText(value);
    return String(value);
}

/* ------------------------------------------------------------------ the canvas orb */

/** PackResolver::orbColor(). */
export function orbColorClass(color: unknown, config: NeuraKitStyleConfig = {}): string {
    const name = String(or(color, or(componentDefault('orb', 'color', config), 'foreground')));
    const colors = orbTokens.color as Record<string, string>;

    return Object.prototype.hasOwnProperty.call(colors, name) ? colors[name] : (colors.foreground ?? 'text-fg');
}

/** PackResolver::orbMode(): the canvas geometry a state draws. */
export function orbMode(state: unknown, config: NeuraKitStyleConfig = {}): string {
    const name = String(or(state, or(componentDefault('orb', 'state', config), 'searching')));
    const states = orbTokens.state as Record<string, string>;

    return Object.prototype.hasOwnProperty.call(states, name) ? states[name] : 'globe';
}

export interface OrbProps {
    state?: unknown;
    variant?: unknown;
    size?: unknown;
    speed?: unknown;
    color?: unknown;
    label?: unknown;
    pill?: unknown;
}

export interface CanvasOrbSettings {
    engine: 'canvas';
    /** data-state */
    state: string;
    /** What x-data hands the script. */
    mode: string;
    speed: number;
    colorClass: string;
    /** The style the view writes. */
    style: string;
}

export interface CssOrbSettings {
    engine: 'css';
    variant: string;
    family: OrbFamily;
    nodes: OrbNode[];
    size: number;
    /** --orb-k, as PHP writes $orbSize / STAGE. */
    scale: string;
    text: string;
    colorClass: string;
    pill: boolean;
}

/** orb/index.blade.php: which orb the props draw, and what the view works out for it. */
export function orbSettings(props: OrbProps, config: NeuraKitStyleConfig = {}): CanvasOrbSettings | CssOrbSettings {
    const cssVariant = normalizeOrbVariant(props.variant);
    if (cssVariant) return cssOrbSettings({ ...props, variant: cssVariant }, config);

    const state = String(or(props.state, or(componentDefault('orb', 'state', config), 'searching')));
    const size = or(props.size, or(componentDefault('orb', 'size', config), 64));
    const speed = props.speed !== null && props.speed !== undefined ? props.speed : or(componentDefault('orb', 'speed', config), 1);

    return {
        engine: 'canvas',
        state,
        mode: orbMode(state, config),
        speed: phpFloatValue(speed),
        colorClass: orbColorClass(props.color, config),
        style: `width: ${phpText(size)}px; height: ${phpText(size)}px;`,
    };
}

/** (float) $value, as x-data reads `{{ (float) $orbSpeed }}` back. */
function phpFloatValue(value: unknown): number {
    if (typeof value === 'number') return value;
    if (typeof value === 'boolean') return value ? 1 : 0;
    if (typeof value === 'string') {
        const lead = /^\s*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?/.exec(value);
        return lead ? Number(lead[0]) : 0;
    }
    return 0;
}

export interface OrbCanvasOptions {
    mode?: string;
    speed?: number;
}

/**
 * The Alpine component's init(), step for step: the canvas sized for an 80px stage at the
 * screen's pixel ratio (2 at most), the state's geometry painted at once, then each frame,
 * its dots in the canvas's CSS colour read anew every frame; under reduced motion one still
 * frame (t = 0.6), painted again when its ink changes (Blade's is not). Returns what
 * destroy() does.
 */
export function startOrbCanvas(canvas: HTMLCanvasElement, config: OrbCanvasOptions): () => void {
    let raf = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const L = 80;
    canvas.width = L * dpr;
    canvas.height = L * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => undefined;
    ctx.scale(dpr, dpr);

    const mode = MODES[config.mode || 'globe'] || MODES.globe;
    const speed = config.speed || 1;
    const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now();

    const readInk = (): string => getComputedStyle(canvas).color || getComputedStyle(document.documentElement).color || '#737373';

    let painted = '';
    const paint = (t: number): void => {
        ctx.clearRect(0, 0, L, L);
        painted = readInk();
        mode(ctx, L, t, painted);
    };

    const frame = (now: number): void => {
        paint(Math.max(0, ((now - start) / 1000) * speed));
        raf = requestAnimationFrame(frame);
    };

    if (!reduce) {
        paint(0);
        raf = requestAnimationFrame(frame);

        return () => {
            if (raf) cancelAnimationFrame(raf);
        };
    }

    // Motion reduced: one still frame. Blade's script never paints it again, so a theme turned
    // after it (or turned as it starts: the kit's CSS gives every change 0.01 ms of transition
    // then, so the ink read in that frame is the old one) leaves the dots in the old ink, dark
    // on a dark page (reported). Here the frame is painted again after the page's classes or
    // the orb's own change, when its ink is no longer the one it was painted in: read two
    // frames on, once the browser has drawn the change (the first look at it starts its
    // 0.01 ms of transition, and so still reads the old ink).
    paint(0.6);
    const check = () => {
        raf ||= requestAnimationFrame(() => {
            raf = requestAnimationFrame(() => {
                raf = 0;
                if (readInk() !== painted) paint(0.6);
            });
        });
    };
    const watcher = typeof MutationObserver === 'undefined' ? null : new MutationObserver(check);
    watcher?.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] });
    watcher?.observe(canvas, { attributes: true, attributeFilter: ['class', 'style'] });
    check();

    return () => {
        watcher?.disconnect();
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
    };
}

/* ------------------------------------------------------------------ the CSS orb */

export const ORB_STAGE = 28;
export const ORB_DEFAULT_SIZE = 20;
const LATTICE = ['S1', 'S2', 'S3', 'S4', 'S5'];
const LENS = ['B1', 'B2', 'B3', 'B4', 'B5'];
const RING = ['C1', 'C2', 'C3', 'C4', 'C5'];
const HELIX = ['G1', 'G2', 'G3', 'G4', 'G5'];
const MORPH = ['M1', 'M2', 'M3', 'M4', 'M5'];

export const ORB_TASKS: Record<string, string> = {
    S1: 'Thinking',
    S2: 'Processing',
    S3: 'Working',
    S4: 'Searching',
    S5: 'Finalizing',
    B1: 'Thinking',
    B2: 'Searching',
    B3: 'Generating',
    B4: 'Solving',
    B5: 'Routing',
    C1: 'Loading',
    C2: 'Listening',
    C3: 'Streaming',
    C4: 'Analyzing',
    C5: 'Compiling',
    G1: 'Processing',
    G2: 'Sequencing',
    G3: 'Uploading',
    G4: 'Syncing',
    G5: 'Idling',
    M1: 'Shaping',
    M2: 'Expanding',
    M3: 'Unfolding',
    M4: 'Transforming',
    M5: 'Dispersing',
};

export type OrbFamily = 'lattice' | 'lens' | 'ring' | 'helix' | 'morph';

/** OrbCssGeometry::normalize(): a known variant in capitals, else null. */
export function normalizeOrbVariant(variant: unknown): string | null {
    if (variant === null || variant === undefined || variant === '' || variant === false) return null;
    const v = phpText(variant).toUpperCase();

    return Object.prototype.hasOwnProperty.call(ORB_TASKS, v) ? v : null;
}

export function orbFamily(variant: string): OrbFamily {
    const v = variant.toUpperCase();
    if (LATTICE.includes(v)) return 'lattice';
    if (LENS.includes(v)) return 'lens';
    if (RING.includes(v)) return 'ring';
    if (HELIX.includes(v)) return 'helix';
    if (MORPH.includes(v)) return 'morph';
    return 'lattice';
}

export const orbTask = (variant: string) => ORB_TASKS[variant.toUpperCase()] ?? 'Thinking';

export interface LatticeCell { key: string; left: number; top: number; delay: string; ax: string; ay: string; bx: string; by: string; still: boolean; mid: boolean }
export interface RingDot { key: number; rx: string; ry: string; delay: string }
export interface HelixDot { key: number; style: string }
export interface MorphDot { key: number; m1: string; m2: string; m3: string; m4: string; delay: string | null; depth: string | null }
export type OrbNode = LatticeCell | RingDot | HelixDot | MorphDot;

/** OrbCssGeometry::nodes(), each number already written as the view writes it. */
export function orbNodes(variant: string): OrbNode[] {
    const v = variant.toUpperCase();
    switch (orbFamily(v)) {
        case 'lattice': return latticeCells(v);
        case 'ring': return ringDots(v);
        case 'helix': return globeDots(v);
        case 'morph': return morphDots(v);
        default: return [];
    }
}

/** PHP's unary minus of a value that is an integer zero when it is zero: 0, not -0. */
const negate = (value: number) => (value === 0 ? 0 : -value);

function latticeCells(v: string): LatticeCell[] {
    const n = 3;
    const pitch = 6;
    // (3 - 1) / 2 is the integer 1 in PHP, and so are dx and dy: `$dx === 0.0` never holds.
    const mid = (n - 1) / 2;
    const ring: Array<[number, number]> = [];
    for (let x = 0; x < n; x++) ring.push([x, 0]);
    for (let y = 1; y < n; y++) ring.push([n - 1, y]);
    for (let x = n - 2; x >= 0; x--) ring.push([x, n - 1]);
    for (let y = n - 2; y >= 1; y--) ring.push([0, y]);
    const ringIndex = new Map<string, number>();
    ring.forEach(([rx, ry], i) => ringIndex.set(`${rx},${ry}`, i));

    const swirl = 1.05;
    const spread = 1.6;
    const swirlFn = (x: number, y: number, angle: number): [number, number] => {
        const dx = x - mid;
        const dy = y - mid;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        return [((dx * cos - dy * sin) * spread - dx) * pitch, ((dx * sin + dy * cos) * spread - dy) * pitch];
    };

    const cells: LatticeCell[] = [];
    for (let y = 0; y < n; y++) {
        for (let x = 0; x < n; x++) {
            const dx = x - mid;
            const dy = y - mid;
            const key = `${x},${y}`;
            const index = ringIndex.get(key);
            const count = ring.length;
            let delay: number;
            switch (v) {
                case 'S1': delay = Math.hypot(dx, dy) * 700 - 0; break;
                case 'S2': delay = ((x + y) / (2 * (n - 1))) * 1500; break;
                case 'S3': delay = index !== undefined ? negate((((count - index) % count) / count) * 1700) : 0; break;
                case 'S4': delay = (x / (n - 1)) * 1100; break;
                case 'S5': delay = index !== undefined ? negate((((index * 3) % count) / count) * 1700) : 0; break;
                default: delay = 0;
            }
            const [ax, ay] = swirlFn(x, y, -swirl);
            const [bx, by] = swirlFn(x, y, swirl);
            cells.push({
                key,
                left: x * pitch,
                top: y * pitch,
                delay: phpFloatText(delay),
                ax: phpFloatText(ax),
                ay: phpFloatText(ay),
                bx: phpFloatText(bx),
                by: phpFloatText(by),
                still: (v === 'S3' || v === 'S5') && index === undefined,
                mid: x === Math.trunc(mid) && y === Math.trunc(mid),
            });
        }
    }

    return cells;
}

function ringDots(v: string): RingDot[] {
    const n = 8;
    const r = 8;
    const dur = ({ C1: 1600, C2: 2000, C3: 1800, C4: 1600, C5: 2200 } as Record<string, number>)[v] ?? 1600;

    const dots: RingDot[] = [];
    for (let i = 0; i < n; i++) {
        const angle = (i / n) * Math.PI * 2 - Math.PI / 2;
        let delay: number;
        switch (v) {
            case 'C1':
            case 'C2':
            case 'C3': delay = negate(((n - 1 - i) / n) * dur); break;
            case 'C4': delay = i % 2 === 0 ? 0 : -(dur / 2); break;
            case 'C5': delay = negate((((i * 3) % n) / n) * dur); break;
            default: delay = negate((i / n) * dur);
        }
        dots.push({ key: i, rx: phpFloatText(Math.cos(angle) * r), ry: phpFloatText(Math.sin(angle) * r), delay: phpFloatText(delay) });
    }

    return dots;
}

function globeDots(v: string): HelixDot[] {
    const globeR = 8.5;
    const tilt = (14 * Math.PI) / 180;
    const steps = 8;
    const rings = [
        { lat: 52, count: 8 },
        { lat: 26, count: 8 },
        { lat: 0, count: 8 },
        { lat: -26, count: 8 },
        { lat: -52, count: 8 },
    ];

    const project = (x: number, y: number, z: number, spin: number) => {
        const cs = Math.cos(spin);
        const ss = Math.sin(spin);
        const x1 = x * cs - z * ss;
        const z1 = x * ss + z * cs;
        const ct = Math.cos(tilt);
        const st = Math.sin(tilt);

        return { x: x1, y: y * ct - z1 * st, z: y * st + z1 * ct };
    };

    const opacity = (z: number) => {
        const t = Math.max(0, Math.min(1, (z / globeR + 0.15) / 1.15));

        return 0.12 + 0.88 * t * t;
    };

    const ringDir = (ring: number) => (ring % 2 === 0 ? -1 : 1);
    const ringHalf = Math.PI;
    const ringArc = 3;

    const g3Moves: Array<{ ring: number; angle: number }> = [];
    for (let pass = 0; pass < 2; pass++) {
        for (let r = 0; r < rings.length; r++) g3Moves.push({ ring: r, angle: ringDir(r) * ringHalf });
    }
    const g4Moves = [2, 1, 3, 0, 4, 2, 1, 3, 0, 4].map((ring) => ({ ring, angle: ringDir(ring) * ringHalf }));

    const ringTurnPoses = (x0: number, y0: number, z0: number, ringIndex: number, moves: Array<{ ring: number; angle: number }>) => {
        let x = x0;
        let y = y0;
        let z = z0;
        const poses: Array<[number, number, number]> = [[x, y, z]];
        for (const move of moves) {
            const xS = x;
            const yS = y;
            const zS = z;
            for (let s = 1; s <= ringArc; s++) {
                if (ringIndex === move.ring) {
                    const a = move.angle * (s / ringArc);
                    const c = Math.cos(a);
                    const sn = Math.sin(a);
                    x = xS * c - zS * sn;
                    y = yS;
                    z = xS * sn + zS * c;
                }
                poses.push([x, y, z]);
            }
        }

        return poses;
    };

    const g5Slow = 0.4;
    const g5Burst = (Math.PI * 2 - g5Slow * 4) / 4;
    const g5Poses = [{ s: 1.0, spin: 0.0 }];
    let spin = 0.0;
    for (const step of [
        { s: 1.0, kind: 'slow' },
        { s: 0.9, kind: 'burst' },
        { s: 0.9, kind: 'slow' },
        { s: 0.8, kind: 'burst' },
        { s: 0.8, kind: 'slow' },
        { s: 0.9, kind: 'burst' },
        { s: 0.9, kind: 'slow' },
        { s: 1.0, kind: 'burst' },
    ]) {
        spin += step.kind === 'slow' ? g5Slow : g5Burst;
        g5Poses.push({ s: step.s, spin });
    }

    const write = (style: string[], k: number, p: { x: number; y: number; z: number }) => {
        style.push(`--g${k}x: ${phpNumberFormat(p.x, 2)}px`, `--g${k}y: ${phpNumberFormat(-p.y, 2)}px`, `--g${k}o: ${phpNumberFormat(opacity(p.z), 3)}`);
    };

    const dots: HelixDot[] = [];
    let idx = 0;
    rings.forEach((ring, ringIndex) => {
        const latRad = (ring.lat * Math.PI) / 180;
        const y0 = Math.sin(latRad) * globeR;
        const ringR = Math.cos(latRad) * globeR;
        for (let j = 0; j < ring.count; j++) {
            const lon = (j / ring.count) * Math.PI * 2;
            const x0 = Math.cos(lon) * ringR;
            const z0 = Math.sin(lon) * ringR;
            const style: string[] = [];

            if (v === 'G5') {
                g5Poses.forEach((pose, k) => {
                    const sc = pose.s;
                    write(style, k, project(x0 * sc, y0 * sc, z0 * sc, pose.spin));
                });
            } else if (v === 'G3' || v === 'G4') {
                ringTurnPoses(x0, y0, z0, ringIndex, v === 'G3' ? g3Moves : g4Moves).forEach((pos, k) => write(style, k, project(pos[0], pos[1], pos[2], 0)));
            } else {
                const dir = v === 'G2' && ringIndex % 2 === 1 ? -1 : 1;
                for (let k = 0; k < steps; k++) {
                    const phase = k / steps;
                    write(style, k, project(x0, y0, z0, dir * phase * Math.PI * 2));
                }
            }

            // @foreach ($dot['style'] as $prop => $value){{ $prop }}: {{ $value }};@endforeach
            dots.push({ key: idx, style: style.map((rule) => `${rule};`).join('') });
            idx++;
        }
    });

    return dots;
}

function morphDots(v: string): MorphDot[] {
    const n = 8;
    const r = 7.0;
    type Shape = (i: number) => [number, number];

    const circle: Shape = (i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        return [Math.cos(a) * r, Math.sin(a) * r];
    };
    const circleAt = (turn: number): Shape => (i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2 + turn;
        return [Math.cos(a) * r, Math.sin(a) * r];
    };
    const square: Shape = (i) => {
        const h = r * 0.85;
        const corners: Array<[number, number]> = [[-h, -h], [h, -h], [h, h], [-h, h]];
        // PHP's % works on integers: the float is cut first, so the dots sit on the corners.
        const t = Math.trunc((i / n) * 4 + 0.5) % 4;
        const side = Math.trunc(Math.floor(t)) % 4;
        const frac = t - Math.floor(t);
        const from = corners[side];
        const to = corners[(side + 1) % 4];
        return [from[0] + (to[0] - from[0]) * frac, from[1] + (to[1] - from[1]) * frac];
    };
    const diamond: Shape = (i) => {
        const corners: Array<[number, number]> = [[0, -r], [r, 0], [0, r], [-r, 0]];
        const t = (i / n) * 4;
        const side = Math.trunc(Math.floor(t)) % 4;
        const frac = t - Math.floor(t);
        const from = corners[side];
        const to = corners[(side + 1) % 4];
        return [from[0] + (to[0] - from[0]) * frac, from[1] + (to[1] - from[1]) * frac];
    };
    const center: Shape = (i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        return [Math.cos(a) * 1.5, Math.sin(a) * 1.5];
    };
    const scatterA: Shape = (i) => {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2;
        return [-Math.cos(a) * r, Math.sin(a) * r];
    };

    const shapes: Record<string, [Shape, Shape, Shape, Shape]> = {
        M1: [circle, square, diamond, square],
        M2: [center, circle, center, circle],
        M3: [circleAt(0), circleAt(Math.PI / 2), circleAt(Math.PI), circleAt(Math.PI * 1.5)],
        M4: [circle, diamond, circle, diamond],
        M5: [circle, scatterA, circle, scatterA],
    };
    const [s1, s2, s3, s4] = shapes[v] ?? [circle, square, diamond, square];

    const fmt = (xy: [number, number]) => `${phpNumberFormat(xy[0], 1)}px, ${phpNumberFormat(xy[1], 1)}px`;

    const dots: MorphDot[] = [];
    for (let i = 0; i < n; i++) {
        dots.push({
            key: i,
            m1: fmt(s1(i)),
            m2: fmt(s2(i)),
            m3: fmt(s3(i)),
            m4: fmt(s4(i)),
            delay: v === 'M5' ? `${negate(i * 10)}ms` : null,
            depth: v === 'M5' ? phpNumberFormat(Math.abs(Math.cos((i / n) * Math.PI * 2 - Math.PI / 2)), 2) : null,
        });
    }

    return dots;
}

/** orb/css.blade.php. */
export function cssOrbSettings(props: OrbProps, config: NeuraKitStyleConfig = {}): CssOrbSettings {
    const variant = normalizeOrbVariant(props.variant) ?? 'S1';
    const size = phpInt(or(props.size, ORB_DEFAULT_SIZE));
    const quotient = size / ORB_STAGE;

    return {
        engine: 'css',
        variant,
        family: orbFamily(variant),
        nodes: orbNodes(variant),
        size,
        scale: phpFloatText(quotient),
        text: props.label !== null && props.label !== undefined ? phpText(props.label) : `${orbTask(variant)}…`,
        colorClass: orbColorClass(props.color, config),
        pill: validateBoolean(props.pill),
    };
}

/** The style of a lattice cell, a ring dot or a morph dot, as the view writes it. */
export function orbNodeStyle(family: OrbFamily, node: OrbNode): string {
    switch (family) {
        case 'lattice': {
            const cell = node as LatticeCell;
            return `left: ${cell.left}px; top: ${cell.top}px; animation-delay: ${cell.delay}ms; --orb-ax: ${cell.ax}px; --orb-ay: ${cell.ay}px; --orb-bx: ${cell.bx}px; --orb-by: ${cell.by}px;`;
        }
        case 'ring': {
            const dot = node as RingDot;
            return `--orb-rx: ${dot.rx}px; --orb-ry: ${dot.ry}px; animation-delay: ${dot.delay}ms;`;
        }
        case 'helix':
            return (node as HelixDot).style;
        case 'morph': {
            const dot = node as MorphDot;
            return `--m-1: ${dot.m1}; --m-2: ${dot.m2}; --m-3: ${dot.m3}; --m-4: ${dot.m4};${dot.depth ? ` --m-depth: ${dot.depth};` : ''}${dot.delay ? ` animation-delay: ${dot.delay};` : ''}`;
        }
        default:
            return '';
    }
}

/** The CSS orb's node class, per family. */
export const ORB_NODE_CLASS: Record<OrbFamily, string> = {
    lattice: 'nk-orb-cell',
    ring: 'nk-orb-ring-dot',
    helix: 'nk-orb-helix-dot',
    morph: 'nk-orb-morph-dot',
    lens: '',
};

/** The class of the span that holds the nodes. */
export const ORB_FAMILY_CLASS: Record<OrbFamily, string> = {
    lattice: 'nk-orb-lattice',
    ring: 'nk-orb-ring',
    helix: 'nk-orb-helix',
    morph: 'nk-orb-morph',
    lens: 'nk-orb-lens',
};

export const ORB_CANVAS = 'inline-block align-middle';
export const ORB_CSS = 'nk-orb-css inline-flex';

/** A style the view writes as text, as React takes it: custom properties kept as they are. */
export function cssStyle(text: string): Record<string, string> {
    const out: Record<string, string> = {};
    for (const part of text.split(';')) {
        const at = part.indexOf(':');
        if (at < 0) continue;
        const raw = part.slice(0, at).trim();
        if (!raw) continue;
        const name = raw.startsWith('--') ? raw : raw.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
        out[name] = part.slice(at + 1).trim();
    }
    return out;
}

/** The button's loading orb, as button/index.blade.php reads it (`??`, not `?:`). */
export function buttonOrbSettings(props: { loadingIndicator?: unknown; orbVariant?: unknown; orbColor?: unknown }, config: NeuraKitStyleConfig = {}) {
    const configured = (property: string) => {
        const value = componentDefault('button', property, config);
        return value === '' ? null : value;
    };
    const pick = (value: unknown, property: string, fallback: string) => (value !== null && value !== undefined ? value : (configured(property) ?? fallback));

    return {
        orb: pick(props.loadingIndicator, 'loadingIndicator', 'spinner') === 'orb',
        variant: pick(props.orbVariant, 'orbVariant', 'S3'),
        color: pick(props.orbColor, 'orbColor', 'current'),
    };
}
