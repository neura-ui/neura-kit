import { forwardRef, useEffect, useRef, useState, type CSSProperties, type HTMLAttributes } from 'react';
import {
    ORB_CANVAS,
    ORB_CSS,
    ORB_FAMILY_CLASS,
    ORB_NODE_CLASS,
    cssStyle,
    orbNodeStyle,
    orbSettings,
    startOrbCanvas,
    type CanvasOrbSettings,
    type CssOrbSettings,
} from '../../shared/src/orb';
import { PRELOADER_GLYPH, PRELOADER_LEAVE, PRELOADER_TEXT, createPreloader, preloaderSettings } from '../../shared/src/preloader';
import { transitionClasses } from '../../shared/src/presence';
import { Brand } from './blocks';
import { usePresence } from './presence';
import { useNeuraKit } from './provider';
import { Spinner } from './spinner';
import { Text } from './typography';
import { cx, mergeRefs } from './utils';

export interface OrbProps extends Omit<HTMLAttributes<HTMLElement>, 'color'> {
    /** The canvas orb's state: working, searching (the default), solving, listening, composing or shaping. */
    state?: string | null;
    /** A CSS orb (S1–S5, B1–B5, C1–C5, G1–G5, M1–M5) in place of the canvas. */
    variant?: string | null;
    /** In px: 64 for the canvas, 20 for the CSS orb. */
    size?: number | string | null;
    /** The canvas orb's speed (1). */
    speed?: number | string | null;
    /** foreground (the default), muted, primary, secondary, success, warning, danger, info, white, black or current. */
    color?: string | null;
    /** The CSS orb's name ("Thinking…" for S1, and so on). */
    label?: string | number | null;
    /** The CSS orb with its label beside it. */
    pill?: boolean;
}

/**
 * <neura::orb> in React: an animated "thinking" orb. With no `variant`, dots drawn on a canvas
 * in one of six geometries (the kit's own, orb-modes.ts), in the text colour; with a variant,
 * the CSS orb, its nodes placed as OrbCssGeometry places them.
 */
export const Orb = forwardRef<HTMLElement, OrbProps>(function Orb({ state, variant, size, speed, color, label, pill, ...rest }, ref) {
    const { config } = useNeuraKit();
    const settings = orbSettings({ state, variant, size, speed, color, label, pill }, config);

    return settings.engine === 'css' ? <CssOrb {...rest} ref={ref} settings={settings} /> : <CanvasOrb {...rest} ref={ref} settings={settings} />;
});

interface CanvasOrbProps extends HTMLAttributes<HTMLElement> {
    settings: CanvasOrbSettings;
}

const CanvasOrb = forwardRef<HTMLElement, CanvasOrbProps>(function CanvasOrb({ settings, className, style, ...rest }, ref) {
    const canvas = useRef<HTMLCanvasElement | null>(null);
    const { mode, speed } = settings;

    // init() and destroy(): drawn from the first frame on, its frames stopped when it goes.
    useEffect(() => {
        if (!canvas.current) return;

        return startOrbCanvas(canvas.current, { mode, speed });
    }, [mode, speed]);

    // The view writes its own attributes first: those win over the page's, the class and style merged.
    return (
        <canvas
            aria-hidden="true"
            {...(rest as HTMLAttributes<HTMLCanvasElement>)}
            ref={mergeRefs(ref as never, canvas)}
            data-slot="orb"
            data-engine="canvas"
            data-nk-orb=""
            data-state={settings.state}
            className={cx(ORB_CANVAS, settings.colorClass, className)}
            style={{ ...cssStyle(settings.style), ...style }}
        />
    );
});

interface CssOrbProps extends HTMLAttributes<HTMLElement> {
    settings: CssOrbSettings;
}

const CssOrb = forwardRef<HTMLElement, CssOrbProps>(function CssOrb({ settings, className, ...rest }, ref) {
    const { family, nodes, variant, size, scale, pill, text } = settings;
    const glyph: CSSProperties = { width: `${size}px`, height: `${size}px`, ['--orb-k' as never]: scale };

    return (
        <span data-slot="orb" data-engine="css" data-variant={variant} data-pill={pill ? '' : undefined} {...rest} ref={ref as never} className={cx(ORB_CSS, settings.colorClass, className)}>
            <span className="nk-orb-glyph" {...(pill ? { 'aria-hidden': 'true' as const } : { role: 'img', 'aria-label': text })} style={glyph}>
                {family === 'lens' ? (
                    <span className="nk-orb-lens" data-variant={variant}>
                        <span className="nk-orb-shape nk-orb-shape-a" />
                        <span className="nk-orb-shape nk-orb-shape-b" />
                        <span className="nk-orb-shape nk-orb-shape-c" />
                        {variant === 'B1' ? <span className="nk-orb-shape nk-orb-shape-d" /> : null}
                    </span>
                ) : (
                    <span className={ORB_FAMILY_CLASS[family]} data-variant={variant}>
                        {nodes.map((node) => (
                            <span
                                key={String(node.key)}
                                className={ORB_NODE_CLASS[family]}
                                data-still={'still' in node && node.still ? '' : undefined}
                                data-mid={'mid' in node && node.mid ? '' : undefined}
                                style={cssStyle(orbNodeStyle(family, node))}
                            />
                        ))}
                    </span>
                )}
            </span>
            {pill ? <span className="nk-orb-pill-label">{text}</span> : null}
        </span>
    );
});

export interface PreloaderProps extends HTMLAttributes<HTMLDivElement> {
    /** Under the mark or the indicator: the kit's "Loading…" by default; "" for none. */
    label?: string | number | null;
    /** mark (the default), orb, spinner, or none. */
    indicator?: 'mark' | 'orb' | 'spinner' | (string & {});
    /** The orb's state (working) and size (72). */
    orbState?: string;
    orbSize?: number | string;
    /** The spinner's variant (ring). */
    spinnerVariant?: string;
    /** In the mark: the logo (or one per theme) and the brand's name; beside the orb or spinner, the brand. */
    logo?: string | null;
    logoLight?: string | null;
    logoDark?: string | null;
    brand?: string | null;
    /** Hide once the page is read (true), after `minDuration` ms at least (400). */
    autoHide?: boolean;
    minDuration?: number | string;
    /** The overlay's z-index (100). */
    zIndex?: number | string;
    /** Over the whole page (true), leaving it once hidden; or in its place, hidden but kept. */
    overlay?: boolean;
}

/**
 * <neura::preloader> in React: the page's boot overlay, shown at once and faded out once the
 * page is read, as its Blade view and script do. `window.NeuraKitPreloader.hide()` and
 * `.show()` drive it, as on a Blade page.
 */
export const Preloader = forwardRef<HTMLDivElement, PreloaderProps>(function Preloader(
    { label, indicator, orbState, orbSize, spinnerVariant, logo, logoLight, logoDark, brand, autoHide, minDuration, zIndex, overlay, className, style, children, ...rest },
    ref,
) {
    const { config, t } = useNeuraKit();
    const settings = preloaderSettings({ label, indicator, orbState, orbSize, spinnerVariant, logo, logoLight, logoDark, brand, autoHide, minDuration, zIndex, overlay }, config, t('loading'));
    const text = settings.label;
    const root = useRef<HTMLDivElement | null>(null);
    const [visible, setVisible] = useState(true);
    const [removed, setRemoved] = useState(false);
    // `hold`: x-show's frames, as Alpine plays them here (no enter classes, a fade out): shown
    // again the frame after, and the fade's "to" classes two frames after its first ones.
    const { mounted, stage } = usePresence(visible, root, false, true, true);
    const { autoHide: hides, minDuration: least, overlay: whole } = settings;

    useEffect(() => {
        const machine = createPreloader({ autoHide: hides, minDuration: least, remove: whole }, { el: () => root.current, visible: setVisible, removed: () => setRemoved(true) });
        machine.start();

        return () => machine.stop();
    }, [hides, least, whole]);

    if (removed) return null;

    const own = settings.style ? cssStyle(settings.style) : {};

    return (
        <div
            data-slot="preloader"
            data-nk-preloader=""
            data-indicator={settings.indicator}
            role="status"
            aria-live="polite"
            aria-busy="true"
            {...rest}
            ref={mergeRefs(ref, root)}
            className={cx(settings.shellClass, className, transitionClasses(stage, PRELOADER_LEAVE))}
            style={{ ...own, ...style, ...(mounted ? null : { display: 'none' }) }}
        >
            {settings.indicator === 'mark' ? (
                <div className="nk-preloader-scene">
                    <div className="nk-preloader-stage">
                        <span className="nk-preloader-glow" aria-hidden="true" />
                        <svg className="nk-preloader-orbits" viewBox="0 0 160 160" fill="none" aria-hidden="true">
                            <circle className="nk-preloader-ring" cx="80" cy="80" r="74" />
                            <circle className="nk-preloader-ring nk-preloader-ring--dashed" cx="80" cy="80" r="62" />
                            <circle className="nk-preloader-arc" cx="80" cy="80" r="74" pathLength={100} />
                            <circle className="nk-preloader-arc nk-preloader-arc--reverse" cx="80" cy="80" r="62" pathLength={100} />
                            <g className="nk-preloader-bead">
                                <circle cx="80" cy="6" r="2.35" />
                            </g>
                            <g className="nk-preloader-bead nk-preloader-bead--slow">
                                <circle cx="142" cy="80" r="1.6" />
                            </g>
                        </svg>
                        <div className="nk-preloader-mark">
                            {settings.markLight || settings.markDark ? (
                                <>
                                    {settings.markLight ? <img src={String(settings.markLight)} alt="" className="nk-preloader-logo dark:hidden" width="48" height="49" /> : null}
                                    {settings.markDark ? <img src={String(settings.markDark)} alt="" className="nk-preloader-logo hidden dark:block" width="48" height="49" /> : null}
                                </>
                            ) : (
                                <svg className="nk-preloader-glyph" viewBox="0 0 64 68" fill="none" aria-hidden="true">
                                    {PRELOADER_GLYPH.map((d) => (
                                        <path key={d} pathLength={100} d={d} />
                                    ))}
                                </svg>
                            )}
                        </div>
                    </div>
                    {settings.brand !== null ? <p className="nk-preloader-word">{settings.brand}</p> : null}
                    <span className="nk-preloader-bar" aria-hidden="true">
                        <span />
                    </span>
                    {text !== null ? <p className="nk-preloader-label">{text}</p> : null}
                </div>
            ) : (
                <>
                    {settings.hasBrand ? (
                        <div className="shrink-0">
                            <Brand name={brand ?? undefined} logo={logo ?? undefined} logoLight={logoLight ?? undefined} logoDark={logoDark ?? undefined} className="justify-center" />
                        </div>
                    ) : null}
                    <div className="flex flex-col items-center gap-4">
                        {settings.indicator === 'orb' ? <Orb state={settings.orbState} size={settings.orbSize} color="muted" /> : settings.indicator === 'spinner' ? <Spinner variant={settings.spinnerVariant as never} size="xl" color="primary" /> : null}
                        {text !== null ? (
                            <Text size="sm" className={PRELOADER_TEXT}>
                                {text}
                            </Text>
                        ) : null}
                    </div>
                </>
            )}
            {children}
        </div>
    );
});
