import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    type CSSProperties,
    type HTMLAttributes,
    type ReactNode,
    type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { dialogPanelClass, modalFooterClass, modalPanel } from '../../shared/src/classes';
import { focused, holdDialog, isFront, nameDialog } from '../../shared/src/dialog-focus';
import { Button } from './button';
import { XMarkIcon } from './icons';
import { FADE, RISE, transitionClasses, usePresence } from './presence';
import { useNeuraKit } from './provider';
import { cx, safeId } from './utils';

/**
 * <neura::modal> (with its header, body and footer) and <neura::dialog> in React: same
 * markup, classes and transitions as packages/laravel/resources/views/neura/{modal,dialog}. Controlled:
 * the app holds `open` and closes on `onClose`. useModal() holds it for you.
 *
 * Rendered into document.body (pass `inline` to keep it in place), with role="dialog"
 * and aria-modal. As in the Blade views, the focus goes into the one in front and stays in,
 * Escape is for that one, and its header's title names it.
 */

const subscribeNothing = () => () => {};

/**
 * Renders into document.body (nothing on the server or while hydrating), or in place.
 * True on the first client render, so an opening modal is on the page in its "from" state
 * before its transition starts.
 */
export function Layer({ inline, children }: { inline?: boolean; children: ReactNode }) {
    const client = useSyncExternalStore(subscribeNothing, () => true, () => false);

    if (inline) return <>{children}</>;
    if (!client) return null;

    return createPortal(children, document.body);
}

/** Escape anywhere on the page, while `active` and with no other dialog in front. */
function useEscape(active: boolean, panel: RefObject<HTMLElement | null>, handler: () => void) {
    const latest = useRef(handler);
    latest.current = handler;

    useEffect(() => {
        if (!active) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && isFront(panel.current)) latest.current();
        };
        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [active, panel]);
}

/** The focus held in `panel` while it is open and on the page, then given back where it was. */
export function useHeldFocus(open: boolean, drawn: boolean, panel: RefObject<HTMLElement | null>) {
    const opener = useRef<Element | null>(null);
    const was = useRef(false);
    if (open !== was.current) {
        was.current = open;
        if (open) opener.current = focused();
    }

    useEffect(() => {
        if (open && drawn && panel.current) return holdDialog(panel.current, opener.current);
    }, [open, drawn, panel]);
}

/** What a header closes: the modal it is in. The modal manager gives its panels one, too. */
export interface ModalContextValue {
    close(): void;
}

export const ModalContext = createContext<ModalContextValue | null>(null);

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
    const panelEl = useRef<HTMLDivElement>(null);
    const presence = usePresence(open, root);

    const close = useCallback(() => {
        if (persistent) return;
        onClose?.();
    }, [persistent, onClose]);
    const context = useMemo(() => ({ close }), [close]);

    useEscape(open && closeOnEscape && !persistent, panelEl, close);
    useHeldFocus(open, presence.mounted, panelEl);
    // Every time it is drawn: its header may come, go or change.
    useEffect(() => nameDialog(panelEl.current, rest));

    const look = modalPanel(config, size, maxWidth);
    const custom: CSSProperties | undefined = look.maxWidth ? { maxWidth: look.maxWidth } : undefined;

    if (!presence.mounted) return null;

    const panel = cx(look.class, transitionClasses(presence.stage, RISE), className);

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
                            ref={panelEl}
                            role="dialog"
                            aria-modal="true"
                            tabIndex={-1}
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
    const id = 'nk-dialog-title-' + safeId(useId());

    return (
        <div {...rest} className={cx('flex items-center justify-between gap-4 px-6 py-2 border-b border-edge', className)}>
            <div id={id} className="flex-1 min-w-0" data-dialog-title="">
                {children}
            </div>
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

export interface ModalFooterProps extends HTMLAttributes<HTMLDivElement> {
    align?: 'left' | 'center' | 'right' | 'between';
}

export function ModalFooter({ align = 'right', className, ...rest }: ModalFooterProps) {
    return <div {...rest} className={cx(modalFooterClass(align), className)} />;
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
    const panelEl = useRef<HTMLDivElement>(null);
    const presence = usePresence(open, root);
    const close = () => onClose?.();
    const id = 'nk-dialog-' + safeId(useId());
    const given = rest['aria-label'] || rest['aria-labelledby'];

    useEscape(open, panelEl, close);
    useHeldFocus(open, presence.mounted, panelEl);
    useEffect(() => {
        if (!title) nameDialog(panelEl.current, rest);
    });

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
                        aria-labelledby={title && !given ? `${id}-title` : undefined}
                        aria-describedby={description ? `${id}-description` : undefined}
                        {...rest}
                        ref={panelEl}
                        role="dialog"
                        aria-modal="true"
                        tabIndex={-1}
                        className={cx(dialogPanelClass(config), transitionClasses(presence.stage, RISE), className)}
                        onClick={(event) => event.stopPropagation()}
                    >
                        {title ? (
                            <h3 id={`${id}-title`} className="text-lg font-heading font-semibold text-fg mb-2">
                                {title}
                            </h3>
                        ) : null}
                        {description ? (
                            <p id={`${id}-description`} className="text-sm text-fg-secondary mb-6">
                                {description}
                            </p>
                        ) : null}
                        {children}
                    </div>
                </div>
            </div>
        </Layer>
    );
}
