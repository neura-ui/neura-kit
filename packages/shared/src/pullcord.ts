import { themeStore, type ThemeStore } from './theme';

/**
 * The ceiling pull-cord (packages/laravel/resources/js/features/system/pullcord.ts, ported step for step): a
 * Verlet rope of 16 segments hung from the top, its knob at the end. Pulled down past the
 * detent it changes the theme once, mid-pull; let go, it springs back and sways until it
 * sleeps. A click or Enter changes the theme and flicks it up; it drops in as the page shows
 * it, unless `noEntrance`. With motion reduced it only changes the theme.
 */

export interface PullCordConfig {
    /** Hang tension / fall speed. */
    gravity: number;
    /** Higher = snappier retract. */
    damping: number;
    /** Rope stiffness (constraint solver passes). */
    iterations: number;
    /** How deep you can pull past rest. */
    stretchMax: number;
    /** Depth at which the theme changes (mid-pull detent). */
    stretchToggle: number;
    /** Cap release flick velocity. */
    maxVelocity: number;
    /** Idle sleep threshold. */
    sleepVelocity: number;
}

export const PULLCORD_DEFAULTS: PullCordConfig = {
    gravity: 1250,
    damping: 0.94,
    iterations: 20,
    stretchMax: 26,
    stretchToggle: 20,
    maxVelocity: 22,
    sleepVelocity: 0.15,
};

export interface PullCordOptions extends Partial<PullCordConfig> {
    ariaLabel?: string;
    noEntrance?: boolean;
}

const WIDTH = 64;
const CX = WIDTH / 2;
const REST_Y = 176;
const SEGMENTS = 16;
const SEG_LEN = REST_Y / SEGMENTS;

type Node = { x: number; y: number; ox: number; oy: number; fixed: boolean };

/** What the cord draws and reads: the elements the view names with x-ref, and its two bound values. */
export interface PullCordHost {
    root(): HTMLElement | null;
    inner(): HTMLElement | null;
    path(): SVGPathElement | null;
    knobGroup(): SVGGElement | null;
    knob(): HTMLElement | null;
    /** The drop-in's class on the inner box (`dropping`). */
    dropping(on: boolean): void;
    /** aria-pressed: the page is light (`pulled`). */
    pulled(on: boolean): void;
}

function prefersReducedMotion(): boolean {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function createNodes(): Node[] {
    const nodes: Node[] = [];
    for (let i = 0; i <= SEGMENTS; i++) {
        const y = SEG_LEN * i;
        nodes.push({ x: CX, y, ox: CX, oy: y, fixed: i === 0 });
    }
    return nodes;
}

function pathFromNodes(nodes: Node[]): string {
    let d = `M ${nodes[0].x.toFixed(1)} ${nodes[0].y.toFixed(1)}`;
    for (let i = 1; i < nodes.length - 1; i++) {
        const mx = (nodes[i].x + nodes[i + 1].x) / 2;
        const my = (nodes[i].y + nodes[i + 1].y) / 2;
        d += ` Q ${nodes[i].x.toFixed(1)} ${nodes[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
    }
    const last = nodes.length - 1;
    d += ` L ${nodes[last].x.toFixed(1)} ${nodes[last].y.toFixed(1)}`;
    return d;
}

/**
 * The cord's engine, on the host's elements: `start()` is the view's init() (once they are in
 * the page), `stop()` its destroy(). Only the given settings replace the defaults.
 */
export function createPullCord(options: PullCordOptions, host: PullCordHost, theme: ThemeStore = themeStore()) {
    const given = Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined)) as PullCordOptions;
    const config: PullCordConfig & PullCordOptions = { ...PULLCORD_DEFAULTS, ...given };
    const noEntrance = given.noEntrance ?? false;
    let dropping = !noEntrance;
    const nodes = createNodes();
    let dragging = false;
    let pointerActive = false;
    let fired = false;
    let grab = { x: CX, y: REST_Y };
    let panOrigin = { x: 0, y: 0 };
    let raf = 0;
    let running = false;
    let lastTs = 0;
    let lastDt = 0;
    let entranceTimer = 0;
    const cleanups: Array<() => void> = [];

    const setDropping = (on: boolean) => {
        dropping = on;
        host.dropping(on);
    };

    const render = () => {
        const path = host.path();
        const group = host.knobGroup();
        if (path) path.setAttribute('d', pathFromNodes(nodes));
        if (group) {
            const tip = nodes[nodes.length - 1];
            group.setAttribute('transform', `translate(${(tip.x - CX).toFixed(2)} ${(tip.y - REST_Y).toFixed(2)})`);
        }
    };

    const wake = () => {
        if (running) return;
        running = true;
        lastTs = 0;
        lastDt = 0;
        raf = requestAnimationFrame((ts) => tick(ts));
    };

    const tick = (ts: number) => {
        const cfg = config;
        const tip = nodes.length - 1;

        const dt = lastTs ? Math.min(0.04, Math.max(0.004, (ts - lastTs) / 1000)) : 1 / 60;
        lastTs = ts;

        const damp = (lastDt > 0 ? dt / lastDt : 1) * Math.pow(cfg.damping, dt * 60);
        const gDt = dt * dt;
        lastDt = dt;

        nodes[tip].fixed = dragging;

        for (let i = 1; i < nodes.length; i++) {
            const n = nodes[i];
            if (n.fixed) continue;
            const vx = n.x - n.ox;
            const vy = n.y - n.oy;
            n.ox = n.x;
            n.oy = n.y;
            n.x += vx * damp;
            n.y += vy * damp + cfg.gravity * gDt;
        }

        nodes[0].x = CX;
        nodes[0].y = 0;

        if (dragging) {
            const end = nodes[tip];
            end.ox = end.x;
            end.oy = end.y;
            end.x = grab.x;
            end.y = grab.y;
        }

        for (let iter = 0; iter < cfg.iterations; iter++) {
            for (let i = 0; i < tip; i++) {
                const a = nodes[i];
                const b = nodes[i + 1];
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const dist = Math.hypot(dx, dy) || 1e-4;
                const diff = ((SEG_LEN - dist) / dist) * 0.5;
                const ox = dx * diff;
                const oy = dy * diff;
                if (!a.fixed) {
                    a.x -= ox;
                    a.y -= oy;
                }
                if (!b.fixed) {
                    b.x += ox;
                    b.y += oy;
                }
            }
        }

        render();

        let motion = 0;
        for (let i = 1; i < nodes.length; i++) {
            motion += Math.abs(nodes[i].x - nodes[i].ox) + Math.abs(nodes[i].y - nodes[i].oy);
        }

        if (!dragging && motion < cfg.sleepVelocity * dt * 60) {
            render();
            running = false;
            return;
        }

        raf = requestAnimationFrame((next) => tick(next));
    };

    const syncPulled = () => host.pulled(theme.isResolvedToLight);

    const fire = () => {
        theme.toggle(host.knob() ?? host.root() ?? undefined);
        syncPulled();
    };

    const impulseClick = () => {
        fire();
        if (prefersReducedMotion()) return;
        const tip = nodes[nodes.length - 1];
        tip.oy -= 22;
        wake();
    };

    const onPointerDown = (e: PointerEvent) => {
        if (prefersReducedMotion()) return;
        if (e.button !== 0) return;
        const knob = host.knob();
        if (!knob) return;
        knob.setPointerCapture(e.pointerId);
        dragging = true;
        pointerActive = true;
        fired = false;
        panOrigin = { x: e.clientX, y: e.clientY };
        grab = { x: CX, y: REST_Y };
        wake();
    };

    const onPointerMove = (e: PointerEvent) => {
        if (!dragging) return;
        const ox = e.clientX - panOrigin.x;
        const oy = REST_Y + (e.clientY - panOrigin.y);
        const dist = Math.hypot(ox, oy) || 1e-4;
        const max = REST_Y + config.stretchMax;
        const scale = dist > max ? max / dist : 1;
        grab = { x: CX + ox * scale, y: oy * scale };

        const detent = Math.min(config.stretchToggle, config.stretchMax - 1);
        if (!fired && dist - REST_Y >= detent) {
            fired = true;
            fire();
        }
    };

    const onPointerUp = (e: PointerEvent) => {
        if (!dragging) return;
        dragging = false;
        const tip = nodes[nodes.length - 1];
        const vx = tip.x - tip.ox;
        const vy = tip.y - tip.oy;
        const speed = Math.hypot(vx, vy);
        if (speed > config.maxVelocity) {
            const s = config.maxVelocity / speed;
            tip.ox = tip.x - vx * s;
            tip.oy = tip.y - vy * s;
        }
        wake();
        requestAnimationFrame(() => {
            pointerActive = false;
        });
        try {
            host.knob()?.releasePointerCapture(e.pointerId);
        } catch {
            /* already released */
        }
    };

    const onClick = (e: MouseEvent) => {
        if (pointerActive) return;
        // A click after a drag, or the keyboard's (detail 0 in some browsers): Enter has its own.
        if (e.detail === 0) return;
        impulseClick();
    };

    const onKeyDown = (e: KeyboardEvent) => {
        if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
            e.preventDefault();
            impulseClick();
        }
    };

    const finishEntrance = () => {
        if (!dropping) return;
        setDropping(false);
        if (prefersReducedMotion()) return;
        const tip = nodes[nodes.length - 1];
        tip.oy -= 13;
        tip.ox -= 6;
        wake();
    };

    const listen = <K extends keyof HTMLElementEventMap>(el: HTMLElement | Window, type: K, fn: (event: HTMLElementEventMap[K]) => void) => {
        el.addEventListener(type, fn as EventListener);
        cleanups.push(() => el.removeEventListener(type, fn as EventListener));
    };

    return {
        /** Whether it is dropping in now. */
        get dropping() {
            return dropping;
        },
        /** The view's init(): its first state, its listeners, its entrance. */
        start() {
            syncPulled();
            render();

            const knob = host.knob();
            if (knob) {
                listen(knob, 'pointerdown', onPointerDown);
                listen(knob, 'pointermove', onPointerMove);
                listen(knob, 'pointerup', onPointerUp);
                listen(knob, 'pointercancel', onPointerUp);
                listen(knob, 'click', onClick);
                listen(knob, 'keydown', onKeyDown);
            }

            listen(window, 'theme-changed' as keyof HTMLElementEventMap, syncPulled);

            if (noEntrance || prefersReducedMotion()) {
                setDropping(false);
            } else {
                setDropping(true);
                const inner = host.inner();
                if (inner) {
                    listen(inner, 'animationend', (e: AnimationEvent) => {
                        if (e.animationName === 'nk-pullcord-drop') finishEntrance();
                    });
                }
                entranceTimer = window.setTimeout(() => finishEntrance(), 1700);
            }
        },
        /** The view's destroy(). */
        stop() {
            if (raf) cancelAnimationFrame(raf);
            if (entranceTimer) clearTimeout(entranceTimer);
            for (const cleanup of cleanups.splice(0)) cleanup();
        },
    };
}

export type PullCord = ReturnType<typeof createPullCord>;
