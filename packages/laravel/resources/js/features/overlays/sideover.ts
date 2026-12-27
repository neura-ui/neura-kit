import { onAlpineInit } from '../../runtime/alpine';
import { afterShown, isFront, titleId, titleText } from '../../shared/dialogs';
import { holdScroll } from '../../shared/page-hold';
export {};

const isBrowser =
    typeof window !== 'undefined' &&
    typeof document !== 'undefined';

if (!isBrowser) {
} else {
    type LivewireComponent = {
        call(method: string, ...args: unknown[]): void;
        on?(event: string, callback: (...args: any[]) => void): void;
    };

    type SideoverAttrs = Record<string, unknown>;

    type SideoverActivatePayload =
        | { id: string; sideoverAttributes?: SideoverAttrs }
        | { detail?: { id?: string; sideoverAttributes?: SideoverAttrs } }
        | string;

    type UiOpenDetail = { component?: string; attrs?: SideoverAttrs } | undefined;
    type UiCloseDetail = { force?: boolean; skipPreviousSideovers?: number; destroySkipped?: boolean } | undefined;

    type PushSide = 'left' | 'right';

    const NK_SIDEOVER_BOOT = ((window as any).__NK_SIDEOVER_BOOT__ ??= { booted: false });

    const SideoverManagerCache = {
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

            const el =
                this.element ??
                (this.element = document.querySelector<HTMLElement>('[x-data*="sideoverManager"]'));

            if (!el) return null;

            const wireId = this.wireId ?? (this.wireId = el.getAttribute('wire:id'));
            if (!wireId) return null;

            const lw = (window as any).Livewire;
            if (!lw?.find) return null;

            this.instance = lw.find(wireId) as LivewireComponent | null;
            return this.instance;
        },
    };

    const UI_OPEN_EVENT = 'nk-sideover-ui-open';
    const UI_CLOSE_EVENT = 'nk-sideover-ui-close';

    type Margin = 'marginLeft' | 'marginRight';

    // The page pushed aside: the margins it had itself, given back once it has slid back
    const PUSH_MS = 350;
    const _pushed = new Map<Margin, string>();
    let _pushedEl: HTMLElement | null = null;
    let _unpushing: number | null = null;

    function getLayoutEl(): HTMLElement | null {
        return document.querySelector<HTMLElement>('[data-slot="layout"]')
            ?? document.querySelector<HTMLElement>('[data-slot="main"]')
            ?? document.querySelector<HTMLElement>('main');
    }

    function restoreLayout() {
        clearTimeout(_unpushing!);
        for (const [name, before] of _pushed) _pushedEl!.style[name] = before;
        _pushed.clear();
        _pushedEl = null;
    }

    function pushLayout(width: string, side: PushSide) {
        const layout = getLayoutEl();
        if (_pushedEl && _pushedEl !== layout) restoreLayout();
        if (!layout) return;

        clearTimeout(_unpushing!);
        _pushedEl = layout;
        for (const name of _pushed.keys()) layout.style[name] = '0px';

        const name: Margin = side === 'left' ? 'marginLeft' : 'marginRight';
        if (!_pushed.has(name)) _pushed.set(name, layout.style[name]);
        layout.style[name] = width;
    }

    function unpushLayout() {
        if (!_pushedEl) return;

        for (const name of _pushed.keys()) _pushedEl.style[name] = '0px';
        clearTimeout(_unpushing!);
        _unpushing = window.setTimeout(restoreLayout, PUSH_MS);
    }

    /** What a panel does to the page: null for one that opens over it. */
    function getPush(id: string): { width: string; side: PushSide } | null {
        const panel = document.querySelector<HTMLElement>(`[data-sideover-id="${id}"]`);
        if (panel?.dataset.sideoverMode === 'over') return null;
        return {
            width: panel?.dataset.sideoverPushWidth ?? '24rem',
            side: (panel?.dataset.sideoverSide as PushSide) ?? 'right',
        };
    }

    if (!(window as any).NeuraKitSideover) {
        (window as any).NeuraKitSideover = {
            open(
                component: string,
                args: Record<string, unknown> = {},
                attrs: Record<string, unknown> = {}
            ) {
                window.dispatchEvent(new CustomEvent<UiOpenDetail>(UI_OPEN_EVENT, { detail: { component, attrs } }));
                SideoverManagerCache.get()?.call('openSideover', component, args, attrs);
            },

            openUi(component: string, attrs: Record<string, unknown> = {}) {
                window.dispatchEvent(new CustomEvent<UiOpenDetail>(UI_OPEN_EVENT, { detail: { component, attrs } }));
            },

            close(force = false, skip = 0, destroy = false) {
                window.dispatchEvent(
                    new CustomEvent<UiCloseDetail>(UI_CLOSE_EVENT, {
                        detail: { force, skipPreviousSideovers: skip, destroySkipped: destroy },
                    })
                );
                SideoverManagerCache.get()?.call('closeSideover', force, skip, destroy);
            },

            goBack() {
                this.close(true, 0, false);
            },
        };
    }

    if (!NK_SIDEOVER_BOOT.booted) {
        NK_SIDEOVER_BOOT.booted = true;

        document.addEventListener('livewire:navigated', () => {
            SideoverManagerCache.invalidate();
            unpushLayout();
        }, { passive: true });

        // The server destroys a closed sideover, and the manager's next render removes its panel
        // while it may still be sliding out. Such a panel is kept until its slide has ended.
        const PANEL_LEAVE_MS = 300;
        const leavingPanels = new Map<HTMLElement, number>();
        const keepSlidingPanels = () => {
            (window as any).Livewire?.hook?.('morph.removing', ({ el, skip }: { el: Element; skip: () => void }) => {
                if (!(el instanceof HTMLElement) || !el.dataset.sideoverId || !el.classList.contains('nk-sideover-leave')) return;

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

        /** The panel of a sideover opened again stays, and with `alone` the others that were leaving go at once. */
        const settleLeavingPanels = (id: string, alone: boolean) => {
            for (const [el, timer] of [...leavingPanels]) {
                const again = el.dataset.sideoverId === id;
                if (!again && !alone) continue;

                clearTimeout(timer);
                leavingPanels.delete(el);
                if (!again) el.remove();
            }
        };

        if ((window as any).Livewire?.hook) {
            keepSlidingPanels();
        } else {
            document.addEventListener('livewire:init', keepSlidingPanels, { once: true });
        }

        // A view published before closes itself on "sideover-close" too, all of it: by then this has answered it
        let answered = false;

        window.addEventListener(
            'sideover-close',
            (e: Event) => {
                const d = (e as CustomEvent)?.detail ?? {};
                (window as any).NeuraKitSideover?.close(
                    Boolean(d.force),
                    Number(d.skipPreviousSideovers ?? 0),
                    Boolean(d.destroySkipped)
                );
                answered = true;
                queueMicrotask(() => (answered = false));
            },
            { passive: true }
        );

        onAlpineInit(() => {
            (window as any).Alpine.data('sideoverManager', () => ({
                show: false,
                activeComponent: null as string | null,
                showActiveComponent: false,
                named: 0, // read again once the title is there: its id is bound after the panel shows
                isLoading: false,
                // Which way the stack moves, for the panels' slide: null outside the stack
                stackDirection: null as 'forward' | 'back' | null,

                // Those under the active one, bottom first, and where the focus was in each when it was covered
                _sideoverStack: [] as Array<{ id: string; attrs: SideoverAttrs | null; focus: HTMLElement | null }>,
                _attrs: null as { id: string; attrs: SideoverAttrs } | null,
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
                _holdPage: (_on: boolean) => {},
                _forget: () => {},

                // Keep this above the panels' leave transition (--nk-duration-standard, 240ms)
                _teardownDelayMs: 260,
                _loadingDelayMs: 150,

                init() {
                    const root = this.$root as HTMLElement;

                    // The page's scroll, held once for the whole stack: held by each panel's trap, it is
                    // given back as one takes over from another. The panels of a view published before still
                    // do (`x-trap.noscroll`): what they leave is put right once they have run.
                    let release: (() => void) | null = null;
                    let left = { overflow: '', paddingRight: '' };
                    this._holdPage = (on: boolean) => {
                        const page = document.documentElement;
                        if (on !== !!release) {
                            if (on) release = holdScroll(root);
                            else {
                                release!();
                                release = null;
                            }
                            const { overflow, paddingRight } = page.style;
                            left = { overflow, paddingRight };
                        }
                        if (root.querySelector('[x-trap\\.noscroll]')) {
                            queueMicrotask(() => Object.assign(page.style, left));
                        }
                    };

                    const name = () => afterShown(() => this.named++);
                    ['show', 'showActiveComponent', 'activeComponent'].forEach((key) => this.$watch(key, name));

                    this.$watch('show', (open: boolean) => {
                        if (open) {
                            // Opened again before the focus was back: where it was going is where it was
                            this._prevFocus = this._returning ?? (document.activeElement as HTMLElement);
                            this._returning = null;
                        } else {
                            clearTimeout(this._loadingTimeout!);
                            this.isLoading = false;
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
                        this.$nextTick(() => {
                            requestAnimationFrame(() => this.focusSideover());
                        });
                    };

                    const pushFor = (id: string) => {
                        this.$nextTick(() => {
                            if (!this.show || this.activeComponent !== id) return;
                            // One that opens over the page leaves it as the one under it has it
                            const under = this._sideoverStack.map((one: { id: string }) => one.id).reverse();
                            for (const one of [id, ...under]) {
                                const push = getPush(one);
                                if (push) return pushLayout(push.width, push.side);
                            }
                            unpushLayout();
                        });
                    };

                    const goBackTo = (under: number) => {
                        const previous = this._sideoverStack[under];
                        this._sideoverStack = this._sideoverStack.slice(0, under);

                        // Switch at once: the current panel slides out and reveals the previous one
                        this.stackDirection = 'back';
                        this.activeComponent = previous.id;
                        this._attrs = previous.attrs ? { id: previous.id, attrs: previous.attrs } : null;
                        this._holdPage(true);
                        pushFor(previous.id);
                        this.$nextTick(() => {
                            if (!previous.focus) {
                                this.focusSideover();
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
                    const activate = (payload: SideoverActivatePayload, opened: boolean) => {
                        const id =
                            (payload as any)?.detail?.id ??
                            (payload as any)?.id ??
                            (typeof payload === 'string' ? payload : null);

                        if (!id) return;

                        const attrs =
                            (payload as any)?.detail?.sideoverAttributes ??
                            (payload as any)?.sideoverAttributes ??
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
                                    if (lastFocus?.closest(`[data-sideover-id="${this.activeComponent}"]`)) lastFocus.focus();
                                });
                                return;
                            }

                            const under = this._sideoverStack.findIndex((one: { id: string }) => one.id === id);
                            if (under >= 0) {
                                goBackTo(under);
                            } else if (!hasPanel(current)) {
                                // The page kept one the server has closed
                                this._sideoverStack = [{ id, attrs, focus: null }];
                                goBackTo(0);
                            }
                            return;
                        }

                        clearTimeout(this._cleanupTimeout!);
                        clearTimeout(this._loadingTimeout!);
                        this._asked = false;

                        const over = current !== null && current !== id;
                        if (over) {
                            // It slides in over the one there is, which keeps its focus for later
                            this._sideoverStack = [
                                ...this._sideoverStack.filter((one: { id: string }) => one.id !== id),
                                { id: current, attrs: this._attrs?.attrs ?? null, focus: document.activeElement as HTMLElement },
                            ];
                            this.stackDirection = 'forward';
                        } else if (!current) {
                            // First panel: it slides in from its edge
                            this.stackDirection = null;
                        }

                        settleLeavingPanels(id, this._closing);
                        this._closing = false;
                        this.activeComponent = id;
                        this._attrs = attrs ? { id, attrs } : null;
                        this.isLoading = false;
                        if (current !== id) pushFor(id);

                        if (over) {
                            this.showActiveComponent = true;
                            this._holdPage(true);
                            focusLater();
                            return;
                        }

                        // The first shows a frame later than the manager
                        requestAnimationFrame(() => {
                            if (!this.show) return;
                            this.showActiveComponent = true;
                            this._holdPage(true);
                            focusLater();
                        });
                    };

                    const hasPanel = (id: string) =>
                        [...root.querySelectorAll<HTMLElement>(`[data-sideover-id="${id}"]`)].some((el) => !leavingPanels.has(el));

                    const uiOpen = () => {
                        clearTimeout(this._cleanupTimeout!);
                        clearTimeout(this._loadingTimeout!);
                        // Still leaving: Alpine cancels a leave with an enter, which the manager itself has not
                        if (!this.show) (root as any)._x_transitioning?.cancel();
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

                        // Go back to the one before it, or before those skipped, or close completely
                        const skipped = Math.max(0, Number(e?.detail?.skipPreviousSideovers) || 0);
                        const under = this._sideoverStack.length - 1 - skipped;
                        if (under >= 0) goBackTo(under);
                        else this.setShow(false);
                    };

                    window.addEventListener(UI_OPEN_EVENT, uiAsked, { passive: true });
                    window.addEventListener(UI_CLOSE_EVENT, uiClose as any, { passive: true });
                    this._forget = () => {
                        window.removeEventListener(UI_OPEN_EVENT, uiAsked);
                        window.removeEventListener(UI_CLOSE_EVENT, uiClose as any);
                    };

                    // The server names the sideover in front, then says `openSideover` when it was opened. The
                    // first is set before Alpine starts its panel; one over another waits until it has, without
                    // which it would not slide in.
                    const named: Array<{ payload: SideoverActivatePayload; opened: boolean }> = [];
                    const settle = () => {
                        for (const { payload, opened } of named.splice(0)) activate(payload, opened);
                    };
                    this.$wire?.on('activeSideoverComponentChanged', (payload: SideoverActivatePayload) => {
                        named.push({ payload, opened: false });
                        queueMicrotask(settle);
                    });
                    this.$wire?.on('openSideover', () => {
                        const last = named[named.length - 1];
                        if (last) last.opened = true;
                        uiOpen();
                        if (this._closing || !this.activeComponent) settle();
                    });

                    root.addEventListener('closeSideover', (e) => {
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
                    this._holdPage(false);
                    restoreLayout();
                },

                setShow(value: boolean) {
                    if (!value && answered) return;

                    const id = ++this._cleanupId;
                    this.show = value;

                    if (!value) {
                        // The last panel slides back out to its edge, whatever the stack did before
                        this.stackDirection = null;
                        this.showActiveComponent = false;
                        this.isLoading = false;
                        this._asked = false;
                        this._closing = this.activeComponent !== null;
                        clearTimeout(this._loadingTimeout!);
                        this._sideoverStack = [];
                        this._holdPage(false);
                        unpushLayout();

                        clearTimeout(this._cleanupTimeout!);
                        this._cleanupTimeout = window.setTimeout(() => {
                            if (this._cleanupId === id) {
                                this._closing = false;
                                this.activeComponent = null;
                                this._attrs = null;
                            }
                        }, this._teardownDelayMs);
                    }
                },

                focusSideover() {
                    const id = this.activeComponent;
                    if (!id || !this.show) return;

                    const root =
                        (this.$refs?.[id] as HTMLElement | undefined) ??
                        (this.$el as HTMLElement | null)?.querySelector<HTMLElement>(`[data-sideover-id="${id}"]`);

                    if (!root) return;

                    const focusable = root.querySelector<HTMLElement>(
                        'button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])'
                    );

                    focusable?.focus();
                },

                getAttrs(): SideoverAttrs | null {
                    return this._attrs?.attrs ?? null;
                },

                closeSideoverOnClickAway() {
                    if (this.getAttrs()?.closeOnClickAway) {
                        (window as any).NeuraKitSideover?.close();
                    }
                },

                // The panel `id`, whose title names it: null until it shows
                _named(id: string): HTMLElement | null {
                    void this.named;
                    return this.show && this.showActiveComponent && this.activeComponent === id ? ((this.$refs?.[id] as HTMLElement | undefined) ?? null) : null;
                },

                titleId(id: string): string | null {
                    return titleId(this._named(id));
                },

                titleText(id: string): string | null {
                    return titleText(this._named(id));
                },

                closeSideoverOnEscape() {
                    // A dialog opened over it takes Escape for itself
                    if (!isFront(this.activeComponent ? (this.$refs?.[this.activeComponent] as HTMLElement | undefined) : null)) return;

                    const a: any = this.getAttrs();
                    if (a?.closeOnEscape) {
                        (window as any).NeuraKitSideover?.close(Boolean(a.closeOnEscapeIsForceful));
                    }
                },
            }));
        });
    }
}
