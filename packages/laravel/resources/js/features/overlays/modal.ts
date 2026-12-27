import { onAlpineInit } from '../../runtime/alpine';
import { afterShown, isFront, titleId, titleText } from '../../shared/dialogs';
import { holdInert, holdStyle } from '../../shared/page-hold';
export {}; // top-level ONLY

/* -------------------------------------------------------------------------- */
/* Environment guard                                                          */
/* -------------------------------------------------------------------------- */
const isBrowser =
    typeof window !== 'undefined' &&
    typeof document !== 'undefined';

if (!isBrowser) {
    // SSR / Node: do nothing
} else {
    /* ------------------------------------------------------------------------ */
    /* Types                                                                    */
    /* ------------------------------------------------------------------------ */
    type LivewireComponent = {
        call(method: string, ...args: unknown[]): void;
        on?(event: string, callback: (...args: any[]) => void): void;
    };

    type ModalAttrs = Record<string, unknown>;

    type ModalActivatePayload =
        | { id: string; modalAttributes?: ModalAttrs }
        | { detail?: { id?: string; modalAttributes?: ModalAttrs } }
        | string;

    type UiOpenDetail = { component?: string; attrs?: ModalAttrs } | undefined;
    type UiCloseDetail = { force?: boolean; skipPreviousModals?: number; destroySkipped?: boolean } | undefined;

    /* ------------------------------------------------------------------------ */
    /* Boot guard                                                                */
    /* ------------------------------------------------------------------------ */
    const NK_BOOT = ((window as any).__NK_MODAL_BOOT__ ??= { booted: false });

    /* ------------------------------------------------------------------------ */
    /* ModalManager cache (fast path)                                            */
    /* ------------------------------------------------------------------------ */
    const ModalManagerCache = {
        element: null as HTMLElement | null,
        wireId: null as string | null,
        instance: null as LivewireComponent | null,

        invalidate() {
            this.element = null;
            this.wireId = null;
            this.instance = null;
        },

        get(): LivewireComponent | null {
            if (this.instance) return this.instance;

            // Find the modal manager root once
            const el =
                this.element ??
                (this.element = document.querySelector<HTMLElement>('[x-data*="modalManager"]'));

            if (!el) return null;

            const wireId = this.wireId ?? (this.wireId = el.getAttribute('wire:id'));
            if (!wireId) return null;

            const lw = (window as any).Livewire;
            if (!lw?.find) return null;

            this.instance = lw.find(wireId) as LivewireComponent | null;
            return this.instance;
        },
    };

    /* ------------------------------------------------------------------------ */
    /* Global UI events (instant open/close, no network)                         */
    /* ------------------------------------------------------------------------ */
    const UI_OPEN_EVENT = 'nk-modal-ui-open';
    const UI_CLOSE_EVENT = 'nk-modal-ui-close';

    /* ------------------------------------------------------------------------ */
    /* Global API (stable surface)                                               */
    /* ------------------------------------------------------------------------ */
    if (!(window as any).NeuraKitModal) {
        (window as any).NeuraKitModal = {
            /**
             * Open modal - primarily used for JS-initiated opens.
             * For PHP-initiated opens via ModalCall, the dispatch happens server-side.
             * 
             * This method:
             * 1) Opens UI immediately (no round-trip)
             * 2) Syncs Livewire state via call (for JS-only usage)
             */
            open(
                component: string,
                args: Record<string, unknown> = {},
                attrs: Record<string, unknown> = {}
            ) {
                // Instant UI open with loading state
                window.dispatchEvent(new CustomEvent<UiOpenDetail>(UI_OPEN_EVENT, { detail: { component, attrs } }));

                // Livewire sync
                ModalManagerCache.get()?.call('openModal', component, args, attrs);
            },

            /**
             * Open UI only (no Livewire call) - used when PHP handles the dispatch.
             */
            openUi(component: string, attrs: Record<string, unknown> = {}) {
                window.dispatchEvent(new CustomEvent<UiOpenDetail>(UI_OPEN_EVENT, { detail: { component, attrs } }));
            },

            /**
             * Close modal:
             * 1) Close UI immediately (no round-trip)
             * 2) Sync Livewire state
             */
            close(force = false, skip = 0, destroy = false) {
                // Instant UI close
                window.dispatchEvent(
                    new CustomEvent<UiCloseDetail>(UI_CLOSE_EVENT, {
                        detail: { force, skipPreviousModals: skip, destroySkipped: destroy },
                    })
                );

                // Livewire sync
                ModalManagerCache.get()?.call('closeModal', force, skip, destroy);
            },

            /**
             * Go back to the previous modal in the stack.
             * Destroys the current modal and shows the previous one.
             */
            goBack() {
                this.close(true, 0, false);
            },
        };
    }

    /* ------------------------------------------------------------------------ */
    /* Boot-once listeners                                                       */
    /* ------------------------------------------------------------------------ */
    if (!NK_BOOT.booted) {
        NK_BOOT.booted = true;

        // Livewire navigation can replace DOM: invalidate cached wire:id/element
        document.addEventListener('livewire:navigated', () => ModalManagerCache.invalidate(), { passive: true });

        // The server destroys a closed modal, and the manager's next render removes its panel
        // while it may still be animating: sliding out of the stack, or zooming out with the
        // whole dialog on the last close. Such a panel is kept until its animation has ended.
        const PANEL_LEAVE_MS = 300;
        const leavingPanels = new Map<HTMLElement, number>();
        const keepAnimatingPanels = () => {
            (window as any).Livewire?.hook?.('morph.removing', ({ el, skip }: { el: Element; skip: () => void }) => {
                if (!(el instanceof HTMLElement) || !el.dataset.modalId) return;

                const leaving =
                    el.classList.contains('nk-modal-step-leave') ||
                    el.parentElement?.classList.contains('nk-modal-zoom-leave');

                if (!leaving) return;

                skip();
                if (leavingPanels.has(el)) return;
                leavingPanels.set(
                    el,
                    window.setTimeout(() => {
                        leavingPanels.delete(el);
                        el.remove();
                    }, PANEL_LEAVE_MS)
                );
            });
        };

        /** The panel of a modal opened again stays, and with `alone` the others that were leaving go at once. */
        const settleLeavingPanels = (id: string, alone: boolean) => {
            for (const [el, timer] of [...leavingPanels]) {
                const again = el.dataset.modalId === id;
                if (!again && !alone) continue;

                clearTimeout(timer);
                leavingPanels.delete(el);
                if (!again) el.remove();
            }
        };

        if ((window as any).Livewire?.hook) {
            keepAnimatingPanels();
        } else {
            document.addEventListener('livewire:init', keepAnimatingPanels, { once: true });
        }

        // A view published before closes itself on "modal-close" too, all of it: by then this has answered it
        let answered = false;

        // If you dispatch "modal-close" from anywhere, keep it supported
        window.addEventListener(
            'modal-close',
            (e: Event) => {
                const d = (e as CustomEvent)?.detail ?? {};
                (window as any).NeuraKitModal?.close(
                    Boolean(d.force),
                    Number(d.skipPreviousModals ?? 0),
                    Boolean(d.destroySkipped)
                );
                answered = true;
                queueMicrotask(() => (answered = false));
            },
            { passive: true }
        );

        /* ---------------------------------------------------------------------- */
        /* Alpine modal manager with stack support                                  */
        /* ---------------------------------------------------------------------- */
        onAlpineInit(() => {
            (window as any).Alpine.data('modalManager', () => ({
                show: false,
                activeComponent: null as string | null,
                showActiveComponent: false,
                named: 0, // read again once the title is there: its id is bound after the panel shows
                isLoading: false,
                // Which way the stack moves, for the panels' slide: null outside the stack
                stackDirection: null as 'forward' | 'back' | null,

                // Those under the active one, bottom first, and where the focus was in each when it was covered
                _modalStack: [] as Array<{ id: string; attrs: ModalAttrs | null; focus: HTMLElement | null }>,
                _attrs: null as { id: string; attrs: ModalAttrs } | null,
                _cleanupId: 0,
                _cleanupTimeout: null as number | null,
                _loadingTimeout: null as number | null,
                _prevFocus: null as HTMLElement | null,
                // The same, on its way back
                _returning: null as HTMLElement | null,
                // Opened on this page, the server has not answered yet
                _asked: false,
                // The last one has closed and is still leaving the page
                _closing: false,
                _forget: () => {},

                // Keep this above the overlay's leave transition (--nk-duration-standard, 240ms)
                _teardownDelayMs: 260,
                _loadingDelayMs: 150,

                init() {
                    const root = this.$root as HTMLElement;

                    // The page under it: its scroll and its content held, then given back as they were
                    let undoPage = () => {};
                    const holdPage = () => {
                        const main = document.querySelector<HTMLElement>('[data-slot="main"], main, [data-slot="layout"]');
                        // A manager drawn inside it stays usable
                        const holds = [holdStyle(document.body, 'overflow', 'hidden', root)];
                        if (main && !main.contains(root)) holds.push(holdInert(main, root));

                        undoPage = () => {
                            undoPage = () => {};
                            holds.forEach((one) => one.release());
                        };
                    };

                    const name = () => afterShown(() => this.named++);
                    ['show', 'showActiveComponent', 'activeComponent'].forEach((key) => this.$watch(key, name));

                    this.$watch('show', (open: boolean) => {
                        if (open) {
                            // Opened again before the focus was back: where it was going is where it was
                            this._prevFocus = this._returning ?? (document.activeElement as HTMLElement);
                            this._returning = null;
                            undoPage();
                            holdPage();
                        } else {
                            undoPage();

                            // Clear loading state
                            clearTimeout(this._loadingTimeout!);
                            this.isLoading = false;

                            // Restore focus on next frame
                            const prev = this._prevFocus;
                            this._returning = prev;
                            this._prevFocus = null;
                            requestAnimationFrame(() => {
                                if (this._returning !== prev) return;
                                this._returning = null;
                                prev?.focus?.();
                            });
                        }
                    });

                    const focusLater = () => {
                        // Focus after Livewire/Alpine rendered
                        this.$nextTick(() => {
                            requestAnimationFrame(() => this.focusModal());
                        });
                    };

                    const goBackTo = (under: number) => {
                        const previous = this._modalStack[under];
                        this._modalStack = this._modalStack.slice(0, under);

                        // Switch at once: the current panel slides out while the previous slides back in
                        this.stackDirection = 'back';
                        this.activeComponent = previous.id;
                        this._attrs = previous.attrs ? { id: previous.id, attrs: previous.attrs } : null;

                        // Restore focus to previous modal
                        this.$nextTick(() => {
                            if (!previous.focus) {
                                this.focusModal();
                                return;
                            }
                            requestAnimationFrame(() => {
                                if (this.show && this.activeComponent === previous.id) previous.focus?.focus?.();
                            });
                        });
                    };

                    let lastFocus: HTMLElement | null = null;
                    root.addEventListener('focusin', (e) => (lastFocus = e.target as HTMLElement));

                    /** The server names the one in front: `opened`, or gone back to once those over it have closed. */
                    const activate = (payload: ModalActivatePayload, opened: boolean) => {
                        const id =
                            (payload as any)?.detail?.id ??
                            (payload as any)?.id ??
                            (typeof payload === 'string' ? payload : null);

                        if (!id) return;

                        const attrs =
                            (payload as any)?.detail?.modalAttributes ??
                            (payload as any)?.modalAttributes ??
                            null;

                        const current = this._closing ? null : this.activeComponent;

                        if (!opened) {
                            // The page has closed them all since
                            if (!this.show || !current) return;

                            // The page went back to it when it was asked to: the focus is where it left it, but
                            // for a panel Livewire has just moved into the closed one's place, which lost it
                            if (current === id) {
                                this._attrs = attrs ? { id, attrs } : null;
                                // A frame on: until then the server's `x-cloak` is back on the manager
                                requestAnimationFrame(() => {
                                    if (!this.show || document.activeElement !== document.body) return;
                                    if (lastFocus?.closest(`[data-modal-id="${this.activeComponent}"]`)) lastFocus.focus();
                                });
                                return;
                            }

                            const under = this._modalStack.findIndex((one: { id: string }) => one.id === id);
                            if (under >= 0) {
                                goBackTo(under);
                            } else if (!hasPanel(current)) {
                                // The page kept one the server has closed
                                this._modalStack = [{ id, attrs, focus: null }];
                                goBackTo(0);
                            }
                            return;
                        }

                        clearTimeout(this._cleanupTimeout!);
                        clearTimeout(this._loadingTimeout!);
                        this._asked = false;

                        if (current && current !== id) {
                            // It slides in over the one there is, which keeps its focus for later
                            this._modalStack = [
                                ...this._modalStack.filter((one: { id: string }) => one.id !== id),
                                { id: current, attrs: this._attrs?.attrs ?? null, focus: document.activeElement as HTMLElement },
                            ];
                            this.stackDirection = 'forward';
                        } else if (!current) {
                            // First modal: it zooms in
                            this.stackDirection = null;
                        }

                        settleLeavingPanels(id, this._closing);
                        this._closing = false;
                        this.activeComponent = id;
                        this._attrs = attrs ? { id, attrs } : null;
                        this.showActiveComponent = true;
                        this.isLoading = false;
                        focusLater();
                    };

                    const hasPanel = (id: string) =>
                        [...root.querySelectorAll<HTMLElement>(`[data-modal-id="${id}"]`)].some((el) => !leavingPanels.has(el));

                    const uiOpen = () => {
                        clearTimeout(this._cleanupTimeout!);
                        clearTimeout(this._loadingTimeout!);

                        this.show = true;

                        this._loadingTimeout = window.setTimeout(() => {
                            if (this.show && !this.showActiveComponent) {
                                this.isLoading = true;
                            }
                        }, this._loadingDelayMs);
                    };

                    const uiAsked = () => {
                        this._asked = true;
                        uiOpen();
                    };

                    const uiClose = (e?: CustomEvent<UiCloseDetail>) => {
                        if (!this.show) return;

                        // Go back to the modal before it, or before those skipped, or close completely
                        const skipped = Math.max(0, Number(e?.detail?.skipPreviousModals) || 0);
                        const under = this._modalStack.length - 1 - skipped;
                        if (under >= 0) goBackTo(under);
                        else this.setShow(false);
                    };

                    // Instant UI open/close (no network)
                    window.addEventListener(UI_OPEN_EVENT, uiAsked, { passive: true });
                    window.addEventListener(UI_CLOSE_EVENT, uiClose as any, { passive: true });
                    this._forget = () => {
                        window.removeEventListener(UI_OPEN_EVENT, uiAsked);
                        window.removeEventListener(UI_CLOSE_EVENT, uiClose as any);
                        undoPage();
                    };

                    // Livewire-driven events (sync + stack). The server names the modal in front, then says
                    // `openModal` when it was opened. The first shows with the dialog, set before Alpine starts
                    // its panel; one over another waits until it has, without which it would not slide in.
                    const named: Array<{ payload: ModalActivatePayload; opened: boolean }> = [];
                    const settle = () => {
                        for (const { payload, opened } of named.splice(0)) activate(payload, opened);
                    };
                    this.$wire?.on('activeModalComponentChanged', (payload: ModalActivatePayload) => {
                        named.push({ payload, opened: false });
                        queueMicrotask(settle);
                    });
                    this.$wire?.on('openModal', () => {
                        const last = named[named.length - 1];
                        if (last) last.opened = true;
                        uiOpen();
                        if (this._closing || !this.activeComponent) settle();
                    });

                    root.addEventListener('closeModal', (e) => {
                        // From a component in it: a request to close
                        if (e.target !== root) {
                            uiClose(e as CustomEvent<UiCloseDetail>);
                            return;
                        }

                        // From the server: nothing is open there. When another was asked for since, that is no
                        // news, and the server, which hears its own event on the window, would close that one
                        settle();
                        if (this._asked && !this.showActiveComponent) e.stopPropagation();
                        else if (this.show) this.setShow(false);
                    });
                },

                destroy() {
                    this._forget();
                },

                setShow(value: boolean) {
                    if (!value && answered) return;

                    const id = ++this._cleanupId;
                    this.show = value;

                    if (!value) {
                        this.showActiveComponent = false;
                        this.isLoading = false;
                        this._asked = false;
                        this._closing = this.activeComponent !== null;
                        clearTimeout(this._loadingTimeout!);

                        // Clear the stack when completely closing
                        this._modalStack = [];

                        // Delay teardown to allow exit transitions
                        clearTimeout(this._cleanupTimeout!);
                        this._cleanupTimeout = window.setTimeout(() => {
                            if (this._cleanupId === id) {
                                this._closing = false;
                                this.activeComponent = null;
                                this._attrs = null;
                                this.stackDirection = null;
                            }
                        }, this._teardownDelayMs);
                    }
                },

                focusModal() {
                    const id = this.activeComponent;
                    if (!id || !this.show) return;

                    const root =
                        (this.$refs?.[id] as HTMLElement | undefined) ??
                        (this.$el as HTMLElement | null)?.querySelector<HTMLElement>(`[data-modal-id="${id}"]`);

                    if (!root) return;

                    const focusable = root.querySelector<HTMLElement>(
                        'button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])'
                    );

                    focusable?.focus();
                },

                getAttrs(): ModalAttrs | null {
                    return this._attrs?.attrs ?? null;
                },

                closeModalOnClickAway() {
                    if (this.getAttrs()?.closeOnClickAway) {
                        (window as any).NeuraKitModal?.close();
                    }
                },

                // The panel drawn, whose title names the modal: null until one shows
                _named(): HTMLElement | null {
                    void this.named;
                    const id = this.activeComponent;

                    // Not $refs: read from the dialog before a component is in it, Alpine keeps it empty.
                    return this.show && this.showActiveComponent && id ? (this.$root as HTMLElement).querySelector(`[data-modal-id="${id}"]`) : null;
                },

                titleId(): string | null {
                    return titleId(this._named());
                },

                titleText(): string | null {
                    return titleText(this._named());
                },

                closeModalOnEscape() {
                    // A dialog opened over it takes Escape for itself
                    if (!isFront((this.$root as HTMLElement).querySelector('[aria-modal="true"]'))) return;

                    const a: any = this.getAttrs();
                    if (a?.closeOnEscape) {
                        (window as any).NeuraKitModal?.close(Boolean(a.closeOnEscapeIsForceful));
                    }
                },
            }));
        });
    }
}
