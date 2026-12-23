import {
    createContext,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    type HTMLAttributes,
    type ReactNode,
} from 'react';
import { toast as core } from '@neura-kit/core';
import { toastCardClass } from '../../shared/src/classes';
import { useNeuraKit } from './provider';
import { createToastView, POSITIONS, TOAST_CLOSE_PATH, TOAST_PATHS, type ToastPosition, type ToastView } from '../../shared/src/toast-view';
import { showServerToasts, type ServerToast } from '../../shared/src/server-toasts';
import { cx, useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::toast> in React: a provider that renders the stack, and useToast() to add to it.
 *
 *     <ToastProvider position="bottom-right"><App /></ToastProvider>
 *     const toast = useToast(); toast.success('Saved');
 *
 * The queue, countdown, layout and swipe rule are the core's (createToastStack), shared with
 * the Alpine stack; the page side (shared/src/toast-view.ts) follows the Alpine adapter.
 * React renders the cards, with the markup and classes of
 * packages/laravel/resources/views/neura/toast/item.blade.php; the view moves them.
 */

export type ToastType = core.ToastType;
export type { ToastPosition };

export interface ToastApi {
    /** Adds a toast in front and returns its id, or null when there is nothing to show. */
    show(content: string, type?: ToastType, duration?: number): number | null;
    success(content: string, duration?: number): number | null;
    error(content: string, duration?: number): number | null;
    warning(content: string, duration?: number): number | null;
    info(content: string, duration?: number): number | null;
    /** The whole input: `showProgress: false` hides the timer bar; `duration: 0` stays. */
    add(input: core.ToastInput): number | null;
    /** Closes a toast, with its leave animation. */
    dismiss(id: number): void;
    /** Shows the toasts the server queued (the `neuraKit.toasts` page prop), each once. */
    fromServer(toasts: ServerToast[] | null | undefined): void;
}

export const ToastContext = createContext<ToastApi | null>(null);

/** Adds toasts to the nearest <ToastProvider>. */
export function useToast(): ToastApi {
    const api = useContext(ToastContext);
    if (!api) throw new Error('useToast() needs a <ToastProvider> above it.');

    return api;
}

/**
 * Shows the toasts a Laravel controller queued, once each, under a <ToastProvider>. With
 * Inertia: useServerToasts(usePage().props.neuraKit?.toasts) in the layout.
 */
export function useServerToasts(toasts: ServerToast[] | null | undefined): void {
    const api = useToast();
    useEffect(() => api.fromServer(toasts), [api, toasts]);
}

/** useServerToasts() as an element, for a layout that renders the page props. */
export function ServerToasts({ toasts }: { toasts: ServerToast[] | null | undefined }): null {
    useServerToasts(toasts);

    return null;
}

const NONE: core.Toast[] = [];

function ToastCard({ toast, view, className }: { toast: core.Toast; view: ToastView; className: string }) {
    const { t } = useNeuraKit();
    const ref = useRef<HTMLElement>(null);
    const label = t(toast.type === 'info' ? 'information' : toast.type, {}, toast.type);

    useIsomorphicLayoutEffect(() => {
        const el = ref.current;
        if (!el) return;
        view.mount(el);

        return () => {
            view.unmount(el);
            view.removed();
        };
    }, [view]);

    return (
        <article
            ref={ref}
            className={className}
            data-toast=""
            tabIndex={-1}
            data-id={toast.id}
            data-type={toast.type}
            onPointerDown={(event) => view.down(event.nativeEvent, toast.id, event.currentTarget)}
            onPointerMove={(event) => view.movePointer(event.nativeEvent, event.currentTarget)}
            onPointerUp={(event) => view.up(event.nativeEvent, event.currentTarget)}
            onPointerCancel={(event) => view.up(event.nativeEvent, event.currentTarget)}
        >
            <span className="sr-only">{`${label}: `}</span>
            <span className="nk-toast-icon" aria-hidden="true">
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth="1.6" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d={TOAST_PATHS[toast.type]} />
                </svg>
            </span>
            <p className="nk-toast-copy">{toast.content}</p>
            <button
                type="button"
                className="nk-toast-close"
                onClick={(event) => {
                    event.stopPropagation();
                    view.dismiss(toast.id);
                }}
                aria-label={t('closeNotification', { type: label.toLowerCase() }, 'Dismiss')}
            >
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor">
                    <path
                        fillRule="evenodd"
                        d={TOAST_CLOSE_PATH}
                        clipRule="evenodd"
                    />
                </svg>
            </button>
            {toast.showProgress !== false && toast.duration > 0 ? (
                <div className="nk-toast-timer" aria-hidden="true">
                    <span />
                </div>
            ) : null}
        </article>
    );
}

export interface ToastProviderProps extends HTMLAttributes<HTMLDivElement> {
    position?: ToastPosition;
    /** At most this many toasts; the oldest leaves when a new one comes. */
    maxToasts?: number;
    children?: ReactNode;
}

export function ToastProvider({ position = 'bottom-right', maxToasts = 5, className, children, ...rest }: ToastProviderProps) {
    const { config, t } = useNeuraKit();
    const place = POSITIONS.includes(position) ? position : 'bottom-right';
    const fromBottom = place.startsWith('bottom');
    const max = Math.max(1, Math.trunc(Number(maxToasts)) || 1);

    // One stack and one view for the provider's life; a new position or cap starts afresh.
    const [stack, setStack] = useState(() => core.createToastStack({ max, now: () => performance.now() }));
    const [shape, setShape] = useState({ max, fromBottom });
    if (shape.max !== max || shape.fromBottom !== fromBottom) {
        setShape({ max, fromBottom });
        setStack(core.createToastStack({ max, now: () => performance.now() }));
    }
    const view = useMemo(() => createToastView(stack, shape), [stack, shape]);

    const toasts = useSyncExternalStore(stack.subscribe, stack.list, () => NONE);
    const root = useRef<HTMLDivElement>(null);
    const pile = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (root.current && pile.current) view.attach(root.current, pile.current);
        return view.start();
    }, [view]);

    const api = useMemo<ToastApi>(() => {
        const add = (input: core.ToastInput) => stack.add(input)?.id ?? null;
        const show = (content: string, type: ToastType = 'info', duration: number = core.DEFAULT_DURATION) => add({ content, type, duration });

        return {
            add,
            show,
            success: (content, duration) => show(content, 'success', duration),
            error: (content, duration) => show(content, 'error', duration),
            warning: (content, duration) => show(content, 'warning', duration),
            info: (content, duration) => show(content, 'info', duration),
            dismiss: (id) => view.dismiss(id),
            fromServer: (toasts) => showServerToasts(toasts, (input) => add(input as core.ToastInput)),
        };
    }, [stack, view]);

    const cardClass = toastCardClass(config);

    return (
        <ToastContext.Provider value={api}>
            {children}
            <div
                {...rest}
                ref={root}
                className={cx('nk-toast', className)}
                data-position={place}
                data-edge={fromBottom ? 'bottom' : 'top'}
                role="region"
                aria-label={t('notifications', {}, 'Notifications')}
                aria-live="polite"
                aria-relevant="additions text"
                onKeyDown={(event) => view.onKey(event.nativeEvent)}
            >
                <div
                    className="nk-toast-pile"
                    ref={pile}
                    onMouseEnter={() => view.expand(true)}
                    onMouseLeave={() => view.expand(false)}
                    onFocus={() => view.expand(true)}
                    onBlur={(event) => view.onFocusOut(event.relatedTarget)}
                >
                    {toasts.map((toast) => (
                        <ToastCard key={toast.id} toast={toast} view={view} className={cardClass} />
                    ))}
                </div>
            </div>
        </ToastContext.Provider>
    );
}
