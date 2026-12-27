import {
    Suspense,
    createContext,
    createElement,
    useContext,
    useId,
    useMemo,
    useReducer,
    useRef,
    useState,
    useSyncExternalStore,
    type ComponentType,
    type Context,
    type HTMLAttributes,
    type ReactNode,
} from 'react';
import {
    MODAL_MANAGER_BACKDROP_CLASS,
    MODAL_MANAGER_CENTRE_CLASS,
    MODAL_MANAGER_CLASS,
    MODAL_MANAGER_DIALOG_CLASS,
    MODAL_MANAGER_FADE,
    MODAL_MANAGER_LOADING_CLASS,
    MODAL_MANAGER_STEP,
    MODAL_MANAGER_ZOOM,
    SIDEOVER_FADE,
    SIDEOVER_HEADER_CLASS,
    SIDEOVER_HOLD,
    SIDEOVER_MANAGER_BACKDROP_CLASS,
    SIDEOVER_MANAGER_CLASS,
    SIDEOVER_SLIDE,
    createOverlayManager,
    modalManagerLoaderClass,
    modalManagerPanel,
    overlayDefaults,
    sideoverBodyClass,
    sideoverFooterClass,
    sideoverManagerPanel,
    type CloseOptions,
    type ModalAttributes,
    type OpenOverlays,
    type OverlayAttributes,
    type OverlayEntry,
    type OverlayKind,
    type OverlayManager,
    type SideoverAttributes,
} from '../../shared/src/overlay-manager';
import { xShow } from '../../shared/src/presence';
import { Button } from './button';
import { XMarkIcon } from './icons';
import { ModalContext } from './modal';
import { transitionClasses, usePresence } from './presence';
import { useNeuraKit } from './provider';
import { Spinner } from './spinner';
import { cx, useIsomorphicLayoutEffect, safeId } from './utils';

/**
 * <neura::modal-manager> and <neura::sideover-manager> in React, with <neura::sideover>'s
 * header, body and footer: modals and sideovers opened from code, one over another.
 *
 *     <ModalManagerProvider components={{ invoice: InvoiceModal }}><App /></ModalManagerProvider>
 *     const modals = useModalManager();
 *     modals.open('invoice', { id: 12 }, { maxWidth: '2xl' });
 *
 * Same markup, classes and motion as packages/laravel/resources/views/neura/{modal-manager,sideover-manager};
 * what Livewire holds on the server is held here (shared/src/overlay-manager.ts). The manager
 * draws its markup in place, after its children. A lazy() component is waited for, behind the
 * modal manager's spinner.
 */

export type { CloseOptions, ModalAttributes, SideoverAttributes };

type AnyComponent = ComponentType<any>;

interface ManagerApi<A> extends OpenOverlays {
    /**
     * Opens a component, or the name it is registered under, over what is open; returns its id.
     * The same one with the same props comes back to the front, as it was first opened.
     */
    open<P extends object = Record<string, unknown>>(component: ComponentType<P> | string, props?: P, attributes?: A): string;
    /** Closes the one in front and goes back to the one before it. */
    close(options?: CloseOptions): void;
    /** Closes the one in front whatever its `destroyOnClose`. */
    goBack(): void;
}

export type ModalManagerApi = ManagerApi<ModalAttributes>;
export type SideoverManagerApi = ManagerApi<SideoverAttributes>;

export interface ManagerProviderProps {
    /** The components open() finds by name. */
    components?: Record<string, AnyComponent>;
    children?: ReactNode;
}

type Engine<A extends OverlayAttributes> = OverlayManager<AnyComponent, A>;

const ModalManagerContext = createContext<Engine<ModalAttributes> | null>(null);
const SideoverManagerContext = createContext<Engine<SideoverAttributes> | null>(null);
const SideoverContext = createContext<{ close(): void } | null>(null);

function useManager<A extends OverlayAttributes>(context: Context<Engine<A> | null>, missing: string): ManagerApi<A> {
    const engine = useContext(context);
    if (!engine) throw new Error(missing);
    const opened = useSyncExternalStore(engine.subscribe, engine.opened, engine.opened);

    return useMemo(() => ({ ...engine.api, ...opened }) as ManagerApi<A>, [engine, opened]);
}

/** Opens and closes the modals of the <ModalManagerProvider> above, and says what is open. */
export const useModalManager = (): ModalManagerApi => useManager(ModalManagerContext, 'useModalManager() needs a <ModalManagerProvider> above it.');

/** Opens and closes the sideovers of the <SideoverManagerProvider> above, and says what is open. */
export const useSideoverManager = (): SideoverManagerApi => useManager(SideoverManagerContext, 'useSideoverManager() needs a <SideoverManagerProvider> above it.');

const HIDDEN = { display: 'none' };
const hidden = (shown: boolean) => (shown ? undefined : HIDDEN);

/** The engine, and the children with it above them. */
function useEngine<A extends OverlayAttributes>(kind: OverlayKind, components: ManagerProviderProps['components']) {
    const { config } = useNeuraKit();
    const latest = useRef({ components, config });
    latest.current = { components, config };
    const redraw = useRef(() => {});
    const [engine] = useState<Engine<A>>(() =>
        createOverlayManager<AnyComponent, A>({
            kind,
            find: (name) => {
                const known = latest.current.components ?? {};
                return Object.prototype.hasOwnProperty.call(known, name) ? known[name] : undefined;
            },
            defaults: () => overlayDefaults(kind, latest.current.config),
            notify: () => redraw.current(),
        }),
    );

    return { engine, redraw };
}

/** The manager's root: it takes the engine to the page, and says when it has drawn. */
function useHost<A extends OverlayAttributes>(engine: Engine<A>, redraw: { current: () => void }) {
    const root = useRef<HTMLDivElement>(null);
    const draw = useReducer((n: number) => n + 1, 0)[1];
    useIsomorphicLayoutEffect(() => {
        redraw.current = draw;
        engine.attach(root.current);
        return () => {
            redraw.current = () => {};
            engine.destroy();
        };
    }, [engine]);
    useIsomorphicLayoutEffect(() => engine.drawn());

    return root;
}

/** Tells the engine its entry's component is on the page: in the same Suspense boundary, so once it has loaded. */
function Ready({ onReady }: { onReady(): void }) {
    useIsomorphicLayoutEffect(onReady, []);

    return null;
}

/** One panel's presence and its component. */
function usePanel<A extends OverlayAttributes>(engine: Engine<A>, entry: OverlayEntry<AnyComponent, A>, shown: boolean) {
    const ref = useRef<HTMLDivElement>(null);
    const presence = usePresence(shown, ref, false, true, true);
    const latest = useRef(presence);
    latest.current = presence;
    useIsomorphicLayoutEffect(() => {
        engine.panel(entry.key, { el: ref.current!, held: (fn) => latest.current.held(fn) });
        return () => engine.panel(entry.key, null);
    }, [engine, entry.key]);
    const left = entry.leaving && presence.stage === 'hidden';
    useIsomorphicLayoutEffect(() => {
        if (left) engine.gone(entry.key);
    }, [left]);
    const context = useMemo(() => ({ close: () => engine.closeFrom(entry.key) }), [engine, entry.key]);
    const content = useMemo(
        () => (
            <Suspense fallback={null}>
                {createElement(entry.component, entry.props)}
                <Ready onReady={() => engine.ready(entry.key)} />
            </Suspense>
        ),
        [engine, entry.component, entry.props, entry.key],
    );

    return { ref, presence, context, content };
}

/** `stacked`: it moves against another one; the first is simply there, and the dialog zooms. */
function ModalPanel({ engine, entry, shown, stacked }: { engine: Engine<ModalAttributes>; entry: OverlayEntry<AnyComponent, ModalAttributes>; shown: boolean; stacked: boolean }) {
    const { config } = useNeuraKit();
    const { ref, presence, context, content } = usePanel(engine, entry, shown);
    const look = modalManagerPanel(config, entry.attributes);

    return (
        <div
            ref={ref}
            data-modal-id={entry.id}
            className={cx(look.class, stacked ? transitionClasses(presence.stage, MODAL_MANAGER_STEP) : '')}
            style={{ ...look.style, ...hidden(presence.mounted) }}
            onClick={(event) => event.stopPropagation()}
        >
            <ModalContext.Provider value={context}>{content}</ModalContext.Provider>
        </div>
    );
}

function ModalManagerHost({ engine, redraw }: { engine: Engine<ModalAttributes>; redraw: { current: () => void } }) {
    const { config } = useNeuraKit();
    const root = useHost(engine, redraw);
    const dialog = useRef<HTMLDivElement>(null);
    const loader = useRef<HTMLDivElement>(null);
    const view = engine.view();
    const fade = usePresence(view.show, root, false, true, true);
    const zoom = usePresence(view.content, dialog, false, true, true);

    useIsomorphicLayoutEffect(() => {
        engine.dialog(dialog.current);
        return () => engine.dialog(null);
    }, [engine]);

    // x-show with no transition on the spinner.
    const spun = useRef(false);
    useIsomorphicLayoutEffect(() => {
        if (spun.current === view.loading) return;
        spun.current = view.loading;
        xShow(loader.current, view.loading);
    }, [view.loading]);

    return (
        <div ref={root} className={cx(MODAL_MANAGER_CLASS, transitionClasses(fade.stage, MODAL_MANAGER_FADE))} style={hidden(fade.mounted)}>
            <div className={MODAL_MANAGER_BACKDROP_CLASS} onClick={engine.clickAway} aria-hidden="true" />
            <div className={MODAL_MANAGER_CENTRE_CLASS}>
                <div ref={loader} className={MODAL_MANAGER_LOADING_CLASS} style={HIDDEN}>
                    <div className={modalManagerLoaderClass(config)}>
                        <Spinner variant="ring" size="md" color="current" data-slot="loading-indicator" />
                    </div>
                </div>
                <div
                    ref={dialog}
                    onClick={engine.clickAway}
                    className={cx(MODAL_MANAGER_DIALOG_CLASS, transitionClasses(zoom.stage, MODAL_MANAGER_ZOOM))}
                    style={hidden(zoom.mounted)}
                    data-stack={view.direction ?? undefined}
                    role="dialog"
                    aria-modal="true"
                    tabIndex={-1}
                >
                    {view.entries.map((entry) => (
                        <ModalPanel key={entry.key} engine={engine} entry={entry} shown={engine.isActive(entry)} stacked={view.direction !== null} />
                    ))}
                </div>
            </div>
        </div>
    );
}

/** The modals opened from code: useModalManager() below it opens them. */
export function ModalManagerProvider({ components, children }: ManagerProviderProps) {
    const { engine, redraw } = useEngine<ModalAttributes>('modal', components);

    return (
        <ModalManagerContext.Provider value={engine}>
            {children}
            <ModalManagerHost engine={engine} redraw={redraw} />
        </ModalManagerContext.Provider>
    );
}

function SideoverPanel({ engine, entry, shown }: { engine: Engine<SideoverAttributes>; entry: OverlayEntry<AnyComponent, SideoverAttributes>; shown: boolean }) {
    const { config } = useNeuraKit();
    const { ref, presence, context, content } = usePanel(engine, entry, shown);
    const look = sideoverManagerPanel(config, entry.attributes);

    return (
        <div
            ref={ref}
            data-sideover-id={entry.id}
            data-sideover-push-width={look.push}
            data-sideover-side={look.side}
            data-sideover-mode={look.mode}
            className={cx(look.class, transitionClasses(presence.stage, SIDEOVER_SLIDE))}
            style={{ ...look.style, ...hidden(presence.mounted) }}
            role="dialog"
            aria-modal="true"
            tabIndex={-1}
            onClick={(event) => event.stopPropagation()}
        >
            <SideoverContext.Provider value={context}>{content}</SideoverContext.Provider>
        </div>
    );
}

function SideoverManagerHost({ engine, redraw }: { engine: Engine<SideoverAttributes>; redraw: { current: () => void } }) {
    const root = useHost(engine, redraw);
    const backdrop = useRef<HTMLDivElement>(null);
    const view = engine.view();
    const hold = usePresence(view.show, root, false, true, true);
    const fade = usePresence(view.backdrop, backdrop, false, true, true);

    return (
        <div ref={root} className={cx(SIDEOVER_MANAGER_CLASS, transitionClasses(hold.stage, SIDEOVER_HOLD))} style={hidden(hold.mounted)} data-stack={view.direction ?? undefined}>
            <div ref={backdrop} className={cx(SIDEOVER_MANAGER_BACKDROP_CLASS, transitionClasses(fade.stage, SIDEOVER_FADE))} style={hidden(fade.mounted)} onClick={engine.clickAway} />
            {view.entries.map((entry) => (
                <SideoverPanel key={entry.key} engine={engine} entry={entry} shown={view.content && engine.isActive(entry)} />
            ))}
        </div>
    );
}

/** The sideovers opened from code: useSideoverManager() below it opens them. */
export function SideoverManagerProvider({ components, children }: ManagerProviderProps) {
    const { engine, redraw } = useEngine<SideoverAttributes>('sideover', components);

    return (
        <SideoverManagerContext.Provider value={engine}>
            {children}
            <SideoverManagerHost engine={engine} redraw={redraw} />
        </SideoverManagerContext.Provider>
    );
}

export interface SideoverHeaderProps extends HTMLAttributes<HTMLDivElement> {
    /** Shows the close button (true): it closes the sideover the header is in. */
    closeable?: boolean;
}

export function SideoverHeader({ closeable = true, className, children, ...rest }: SideoverHeaderProps) {
    const sideover = useContext(SideoverContext);
    const { t } = useNeuraKit();
    const id = 'nk-dialog-title-' + safeId(useId());

    return (
        <div {...rest} className={cx(SIDEOVER_HEADER_CLASS, className)}>
            <div id={id} className="flex-1 min-w-0" data-dialog-title="">
                {children}
            </div>
            {closeable ? <Button icon={<XMarkIcon />} variant="ghost" size="sm" aria-label={t('close', {}, 'Close')} className="rounded-full -m-1" onClick={() => sideover?.close()} /> : null}
        </div>
    );
}

export interface SideoverBodyProps extends HTMLAttributes<HTMLDivElement> {
    padding?: boolean;
}

export function SideoverBody({ padding = true, className, ...rest }: SideoverBodyProps) {
    return <div {...rest} className={cx(sideoverBodyClass(padding), className)} />;
}

export interface SideoverFooterProps extends HTMLAttributes<HTMLDivElement> {
    align?: 'left' | 'center' | 'right' | 'between';
}

export function SideoverFooter({ align = 'right', className, ...rest }: SideoverFooterProps) {
    return <div {...rest} className={cx(sideoverFooterClass(align), className)} />;
}
