import {
    Suspense,
    createContext,
    createElement,
    useContext,
    useMemo,
    useReducer,
    useRef,
    useState,
    useSyncExternalStore,
    type ComponentType,
    type HTMLAttributes,
    type ReactNode,
} from 'react';
import {
    NativeWindow,
    WINDOW_EDGES,
    WINDOW_MOTION,
    createWindowManager,
    windowBodyClass,
    windowClass,
    windowFooterClass,
    windowSettings,
    type FloatingWindowAttributes,
    type FloatingWindowOptions,
    type OpenWindows,
    type WindowEntry,
    type WindowManager,
    type WindowPlacement,
} from '../../shared/src/floating-window';
import { Button } from './button';
import { slottedIcon } from './icon';
import { ArrowsMiniIcon, XMarkIcon } from './icons';
import { Layer } from './modal';
import { transitionClasses, usePresence } from './presence';
import { useNeuraKit } from './provider';
import { cx, filled, useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::floating-window> in React: a window over the page, which stays usable behind it. It is
 * moved by its bar and resized by its edges, and several can be open.
 *
 *     <FloatingWindow open={open} onClose={() => setOpen(false)} title="Notes">…</FloatingWindow>
 *
 * And opened from code, from anywhere (<neura::floating-window-manager>):
 *
 *     <FloatingWindowManagerProvider components={{ note: NoteWindow }}><App /></FloatingWindowManagerProvider>
 *     const windows = useFloatingWindowManager();
 *     windows.open('note', { id: 12 }, { width: 420, placement: 'bottom-left' });
 */

export type { FloatingWindowAttributes, FloatingWindowOptions, WindowPlacement };

type AnyComponent = ComponentType<any>;

const FloatingWindowContext = createContext<{ close(): void } | null>(null);

/** In a window's content: `close()`, for the window it is in. */
export function useFloatingWindow(): { close(): void } {
    const context = useContext(FloatingWindowContext);
    if (!context) throw new Error('useFloatingWindow() needs a floating window around it.');

    return context;
}

const HIDDEN = { display: 'none' };

interface SurfaceProps extends HTMLAttributes<HTMLDivElement> {
    open: boolean;
    options: FloatingWindowOptions;
    onClose: () => void;
    onFront?: () => void;
    /** It has left the page. */
    onGone?: () => void;
    /** Asked for again: it comes to the front. */
    asked?: number;
    /** Closed, what it holds stays on the page, hidden. */
    kept?: boolean;
    /** Open when the page comes: the focus stays where it is. */
    quiet?: boolean;
}

/** The window itself: its element, with the engine that runs it. */
function Surface({ open, options, onClose, onFront, onGone, asked = 0, kept = false, quiet = false, className, style, children, ...rest }: SurfaceProps) {
    const { config } = useNeuraKit();
    const ref = useRef<HTMLDivElement>(null);
    // One opened from code comes in; one written on the page and open is there.
    const presence = usePresence(open, ref, !quiet);
    const { mounted } = presence;
    const engine = useRef<NativeWindow | null>(null);
    const latest = useRef({ onClose, onFront });
    latest.current = { onClose, onFront };
    const settings = windowSettings(options, config);
    const said = JSON.stringify(settings);
    const there = mounted || kept;

    useIsomorphicLayoutEffect(() => {
        if (!there) return;
        const own = new NativeWindow(ref.current!, settings, (event) => {
            if (event === 'close') latest.current.onClose();
            else if (event === 'front') latest.current.onFront?.();
        });
        engine.current = own;

        return () => {
            engine.current = null;
            own.destroy();
        };
    }, [there]);
    useIsomorphicLayoutEffect(() => engine.current?.setOptions(settings), [said]);

    const first = useRef(true);
    useIsomorphicLayoutEffect(() => {
        if (open && mounted) engine.current?.open({ focus: !(quiet && first.current) });
        else if (!open) engine.current?.close();
        first.current = false;
    }, [open, mounted, there, asked]);
    // Its effects undone and run again (StrictMode, a hidden <Activity>): it is the page's coming once more.
    useIsomorphicLayoutEffect(() => () => void (first.current = true), []);

    const left = !open && presence.stage === 'hidden';
    useIsomorphicLayoutEffect(() => {
        if (left) onGone?.();
    }, [left]);

    const context = useMemo(() => ({ close: () => latest.current.onClose() }), []);
    if (!there) return null;

    return (
        <div
            role="dialog"
            aria-modal="false"
            tabIndex={-1}
            data-slot="floating-window"
            {...rest}
            ref={ref}
            className={cx(windowClass(config), transitionClasses(presence.stage, WINDOW_MOTION), className)}
            style={mounted ? style : { ...style, ...HIDDEN }}
        >
            <FloatingWindowContext.Provider value={context}>
                <div className="nk-window-frame">{children}</div>
            </FloatingWindowContext.Provider>
            {settings.resizable ? WINDOW_EDGES.map((edge) => <span key={edge} className="nk-window-edge" data-window-edge={edge} aria-hidden="true" />) : null}
        </div>
    );
}

export interface FloatingWindowProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'draggable'>, FloatingWindowOptions {
    open: boolean;
    /** Asked to close: its button or Escape. */
    onClose?: () => void;
    /** With one, the window draws its bar, its body and its footer; without, its children are the parts. */
    title?: ReactNode;
    icon?: ReactNode;
    /** Buttons in the bar, before the window's own. */
    actions?: ReactNode;
    footer?: ReactNode;
    /** The close button (true). */
    closeable?: boolean;
    /** Around the content (true). */
    padding?: boolean;
    /** Render in place instead of into document.body. */
    inline?: boolean;
}

export function FloatingWindow({
    open,
    onClose,
    title,
    icon,
    actions,
    footer,
    closeable = true,
    padding = true,
    inline,
    width,
    height,
    minWidth,
    minHeight,
    placement,
    draggable,
    resizable,
    expandable,
    closeOnEscape,
    children,
    ...rest
}: FloatingWindowProps) {
    return (
        <Layer inline={inline}>
            <Surface {...rest} open={open} onClose={() => onClose?.()} options={{ width, height, minWidth, minHeight, placement, draggable, resizable, expandable, closeOnEscape }} quiet>
                {title !== undefined && title !== null ? (
                    <>
                        <FloatingWindowHeader title={title} icon={icon} actions={actions} expandable={expandable !== false} closeable={closeable} />
                        <FloatingWindowBody padding={padding}>{children}</FloatingWindowBody>
                        {filled(footer) ? <FloatingWindowFooter>{footer}</FloatingWindowFooter> : null}
                    </>
                ) : (
                    children
                )}
            </Surface>
        </Layer>
    );
}

export interface FloatingWindowHeaderProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
    /** What names the window; the children come after it, or are the title without it. */
    title?: ReactNode;
    icon?: ReactNode;
    actions?: ReactNode;
    /** The button that fills the screen with the window (true). */
    expandable?: boolean;
    /** The close button (true): it closes the window the header is in. */
    closeable?: boolean;
}

/** The bar: what moves the window, with a pointer, or with the arrows when it has the focus. */
export function FloatingWindowHeader({ title, icon, actions, expandable = true, closeable = true, className, children, ...rest }: FloatingWindowHeaderProps) {
    const { t } = useNeuraKit();
    const titled = title !== undefined && title !== null;

    return (
        <div {...rest} className={cx('nk-window-bar', className)} data-window-bar="" role="group" tabIndex={0} aria-label={t('windowBar', {}, 'Window: the arrows move it, with Shift they resize it')}>
            {filled(icon) ? <span className="nk-window-icon">{slottedIcon(icon)}</span> : null}
            <div className="nk-window-title">
                <span className="nk-window-name" data-window-title="">
                    {titled ? title : children}
                </span>
                {titled ? children : null}
            </div>
            {filled(actions) ? (
                <>
                    <div className="nk-window-actions">{actions}</div>
                    {expandable || closeable ? <span className="nk-window-divider" aria-hidden="true" /> : null}
                </>
            ) : null}
            {expandable ? (
                <>
                    <Button icon={<ArrowsMiniIcon to="out" />} variant="ghost" size="sm" data-window-expand="on" aria-label={t('windowExpand', {}, 'Fill the screen')} />
                    <Button icon={<ArrowsMiniIcon to="in" />} variant="ghost" size="sm" data-window-expand="off" aria-label={t('windowRestore', {}, 'Back to its size')} />
                </>
            ) : null}
            {closeable ? <Button icon={<XMarkIcon />} variant="ghost" size="sm" data-window-close="" aria-label={t('close', {}, 'Close')} /> : null}
        </div>
    );
}

export interface FloatingWindowBodyProps extends HTMLAttributes<HTMLDivElement> {
    padding?: boolean;
}

export function FloatingWindowBody({ padding = true, className, ...rest }: FloatingWindowBodyProps) {
    return <div {...rest} className={cx(windowBodyClass(padding), className)} />;
}

export interface FloatingWindowFooterProps extends HTMLAttributes<HTMLDivElement> {
    align?: 'left' | 'center' | 'right' | 'between';
}

export function FloatingWindowFooter({ align = 'right', className, ...rest }: FloatingWindowFooterProps) {
    return <div {...rest} className={cx(windowFooterClass(align), className)} />;
}

/* ------------------------------------------------------------------ opened from code */

type Engine = WindowManager<AnyComponent>;

const ManagerContext = createContext<Engine | null>(null);

export interface FloatingWindowManagerApi extends OpenWindows {
    /**
     * Opens a component, or the name it is registered under, in a window; returns its id.
     * The same one with the same props comes to the front as it is; closed and kept, it takes these attributes.
     */
    open<P extends object = Record<string, unknown>>(component: ComponentType<P> | string, props?: P, attributes?: FloatingWindowAttributes): string;
    /** Closes the window of that id; the one in front without it. */
    close(id?: string): void;
    closeAll(): void;
}

/** Opens and closes the windows of the <FloatingWindowManagerProvider> above, and says what is open. */
export function useFloatingWindowManager(): FloatingWindowManagerApi {
    const engine = useContext(ManagerContext);
    if (!engine) throw new Error('useFloatingWindowManager() needs a <FloatingWindowManagerProvider> above it.');
    const opened = useSyncExternalStore(engine.subscribe, engine.opened, engine.opened);

    return useMemo(() => ({ ...engine.api, ...opened }) as FloatingWindowManagerApi, [engine, opened]);
}

function ManagedWindow({ engine, entry }: { engine: Engine; entry: WindowEntry<AnyComponent> }) {
    const content = useMemo(() => <Suspense fallback={null}>{createElement(entry.component, entry.props)}</Suspense>, [entry.component, entry.props]);

    return (
        <Surface
            open={entry.open}
            options={entry.attributes}
            asked={entry.asked}
            kept={entry.attributes.destroyOnClose === false}
            onClose={() => engine.api.close(entry.id)}
            onFront={() => engine.front(entry.id)}
            onGone={() => engine.gone(entry.key)}
            data-window-id={entry.id}
        >
            {content}
        </Surface>
    );
}

function ManagerHost({ engine, redraw }: { engine: Engine; redraw: { current: () => void } }) {
    const draw = useReducer((n: number) => n + 1, 0)[1];
    useIsomorphicLayoutEffect(() => {
        redraw.current = draw;
        // Opened before the manager was on the page (a child's own mount).
        if (engine.entries().length) draw();

        return () => {
            redraw.current = () => {};
        };
    }, [engine]);

    return (
        <div className="contents" data-floating-window-manager="">
            {engine.entries().map((entry) => (
                <ManagedWindow key={entry.key} engine={engine} entry={entry} />
            ))}
        </div>
    );
}

export interface FloatingWindowManagerProviderProps {
    /** The components open() finds by name. */
    components?: Record<string, AnyComponent>;
    children?: ReactNode;
}

/** The windows opened from code: useFloatingWindowManager() below it opens them. */
export function FloatingWindowManagerProvider({ components, children }: FloatingWindowManagerProviderProps) {
    const latest = useRef(components);
    latest.current = components;
    const redraw = useRef(() => {});
    const [engine] = useState<Engine>(() =>
        createWindowManager<AnyComponent>({
            find: (name) => (latest.current && Object.prototype.hasOwnProperty.call(latest.current, name) ? latest.current[name] : undefined),
            notify: () => redraw.current(),
        }),
    );

    return (
        <ManagerContext.Provider value={engine}>
            {children}
            <ManagerHost engine={engine} redraw={redraw} />
        </ManagerContext.Provider>
    );
}
