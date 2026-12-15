import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    type CSSProperties,
    type HTMLAttributes,
    type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { componentDefault, roundedClass, shadowClass } from '@neura-kit/tokens';
import { Button } from './button';
import { XMarkIcon } from './icons';
import { FADE, RISE, transitionClasses, usePresence } from './presence';
import { useNeuraKit } from './provider';
import { cx } from './utils';

/**
 * <neura::modal> (with its header, body and footer) and <neura::dialog> in React: same
 * markup, classes and transitions as resources/views/neura/{modal,dialog}. Controlled:
 * the app holds `open` and closes on `onClose`. useModal() holds it for you.
 *
 * Rendered into document.body (pass `inline` to keep it in place), with role="dialog"
 * and aria-modal, which the Blade views do not set. Like them, no focus trap.
 */

const WIDTHS: Record<string, string> = {
    xs: 'max-w-xs',
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
    '4xl': 'max-w-4xl',
    '5xl': 'max-w-5xl',
    '6xl': 'max-w-6xl',
    '7xl': 'max-w-7xl',
    full: 'max-w-full',
};

const own = <T,>(table: Record<string, T>, key: string | undefined | null): T | undefined =>
    key !== undefined && key !== null && Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined;

const subscribeNothing = () => () => {};

/**
 * Renders into document.body (nothing on the server or while hydrating), or in place.
 * True on the first client render, so an opening modal is on the page in its "from" state
 * before its transition starts.
 */
function Layer({ inline, children }: { inline?: boolean; children: ReactNode }) {
    const client = useSyncExternalStore(subscribeNothing, () => true, () => false);

    if (inline) return <>{children}</>;
    if (!client) return null;

    return createPortal(children, document.body);
}

/** Escape anywhere on the page, while `active`. */
function useEscape(active: boolean, handler: () => void) {
    const latest = useRef(handler);
    latest.current = handler;

    useEffect(() => {
        if (!active) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') latest.current();
        };
        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [active]);
}

interface ModalContextValue {
    close(): void;
}

const ModalContext = createContext<ModalContextValue | null>(null);

export interface ModalProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
    open: boolean;
    /** Asked to close: the backdrop, Escape or the header's close button. */
    onClose?: () => void;
    /** xs to 7xl or full; md by default. */
    size?: string;
    /** A size name, or any CSS length ("42rem"); wins over `size`. */
    maxWidth?: string;
    /** Ignores every request to close: the app closes it by setting `open`. */
    persistent?: boolean;
    closeOnBackdrop?: boolean;
    closeOnEscape?: boolean;
    /** Render in place instead of into document.body. */
    inline?: boolean;
    children?: ReactNode;
}

export function Modal({
    open,
    onClose,
    size = 'md',
    maxWidth,
    persistent = false,
    closeOnBackdrop = true,
    closeOnEscape = true,
    inline,
    className,
    style,
    children,
    ...rest
}: ModalProps) {
    const { config } = useNeuraKit();
    const root = useRef<HTMLDivElement>(null);
    const presence = usePresence(open, root);

    const close = useCallback(() => {
        if (persistent) return;
        onClose?.();
    }, [persistent, onClose]);
    const context = useMemo(() => ({ close }), [close]);

    useEscape(open && closeOnEscape && !persistent, close);

    let widthClass: string;
    let custom: CSSProperties | undefined;
    if (maxWidth) {
        widthClass = own(WIDTHS, maxWidth) ?? '';
        custom = own(WIDTHS, maxWidth) ? undefined : { maxWidth };
    } else {
        widthClass = own(WIDTHS, size) ?? 'max-w-md';
    }

    if (!presence.mounted) return null;

    const panel = cx(
        'relative bg-surface-raised backdrop-blur-xl w-full',
        widthClass,
        'border border-edge',
        roundedClass(componentDefault('modal', 'rounded', config), config),
        shadowClass(componentDefault('modal', 'shadow', config), config),
        transitionClasses(presence.stage, RISE),
        className,
    );

    return (
        <Layer inline={inline}>
            <ModalContext.Provider value={context}>
                <div
                    ref={root}
                    className={cx('fixed inset-0 overflow-y-auto', transitionClasses(presence.stage, FADE))}
                    style={{ zIndex: 100 }}
                    data-slot="modal"
                >
                    <div className="fixed inset-0 bg-surface-overlay" onClick={closeOnBackdrop ? close : undefined} />
                    <div className="flex min-h-full items-center justify-center p-4">
                        <div
                            {...rest}
                            role="dialog"
                            aria-modal="true"
                            className={panel}
                            style={{ ...custom, ...style }}
                            onClick={(event) => event.stopPropagation()}
                        >
                            {children}
                        </div>
                    </div>
                </div>
            </ModalContext.Provider>
        </Layer>
    );
}

export interface ModalHeaderProps extends HTMLAttributes<HTMLDivElement> {
    /** Shows the close button. */
    closeable?: boolean;
}

export function ModalHeader({ closeable = true, className, children, ...rest }: ModalHeaderProps) {
    const modal = useContext(ModalContext);
    const { t } = useNeuraKit();

    return (
        <div {...rest} className={cx('flex items-center justify-between gap-4 px-6 py-2 border-b border-edge', className)}>
            <div className="flex-1 min-w-0">{children}</div>
            {closeable ? (
                <Button
                    icon={<XMarkIcon />}
                    variant="ghost"
                    size="sm"
                    aria-label={t('close', {}, 'Close')}
                    onClick={(event) => {
                        event.stopPropagation();
                        modal?.close();
                    }}
                />
            ) : null}
        </div>
    );
}

export interface ModalBodyProps extends HTMLAttributes<HTMLDivElement> {
    padding?: boolean;
}

export function ModalBody({ padding = true, className, ...rest }: ModalBodyProps) {
    // Blade's @class writes class="" without padding: so does this.
    return <div {...rest} className={cx(padding && 'px-6 py-2', className)} />;
}

const ALIGN: Record<string, string> = { left: 'justify-start', center: 'justify-center', right: 'justify-end', between: 'justify-between' };

export interface ModalFooterProps extends HTMLAttributes<HTMLDivElement> {
    align?: 'left' | 'center' | 'right' | 'between';
}

export function ModalFooter({ align = 'right', className, ...rest }: ModalFooterProps) {
    return <div {...rest} className={cx('flex items-center gap-3', own(ALIGN, align) ?? 'justify-end', 'px-6 py-2 border-t border-edge', className)} />;
}

export interface UseModal {
    open: boolean;
    show(): void;
    hide(): void;
    toggle(): void;
    /** Spread on <Modal> or <Dialog>: `open` and `onClose`. */
    props: { open: boolean; onClose: () => void };
}

/** The open state of one modal or dialog. */
export function useModal(initial = false): UseModal {
    const [open, setOpen] = useState(initial);
    const show = useCallback(() => setOpen(true), []);
    const hide = useCallback(() => setOpen(false), []);
    const toggle = useCallback(() => setOpen((value) => !value), []);

    return useMemo(() => ({ open, show, hide, toggle, props: { open, onClose: hide } }), [open, show, hide, toggle]);
}

export interface DialogProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
    open: boolean;
    onClose?: () => void;
    title?: ReactNode;
    description?: ReactNode;
    inline?: boolean;
    children?: ReactNode;
}

/** <neura::dialog>: a small panel with a title and a description; Escape and the backdrop close it. */
export function Dialog({ open, onClose, title, description, inline, className, children, ...rest }: DialogProps) {
    const { config } = useNeuraKit();
    const root = useRef<HTMLDivElement>(null);
    const presence = usePresence(open, root);
    const close = () => onClose?.();

    useEscape(open, close);

    if (!presence.mounted) return null;

    return (
        <Layer inline={inline}>
            <div
                ref={root}
                className={cx('fixed inset-0 overflow-y-auto', transitionClasses(presence.stage, FADE))}
                style={{ zIndex: 100 }}
                data-slot="dialog"
            >
                <div className="fixed inset-0 bg-surface-overlay" onClick={close} />
                <div className="flex min-h-full items-center justify-center p-4">
                    <div
                        {...rest}
                        role="dialog"
                        aria-modal="true"
                        className={cx(
                            'relative bg-surface-raised backdrop-blur-xl max-w-md w-full p-6 border border-edge',
                            roundedClass(componentDefault('dialog', 'rounded', config), config),
                            shadowClass(componentDefault('dialog', 'shadow', config), config),
                            transitionClasses(presence.stage, RISE),
                            className,
                        )}
                        onClick={(event) => event.stopPropagation()}
                    >
                        {title ? <h3 className="text-lg font-semibold text-fg mb-2">{title}</h3> : null}
                        {description ? <p className="text-sm text-fg-secondary mb-6">{description}</p> : null}
                        {children}
                    </div>
                </div>
            </div>
        </Layer>
    );
}
