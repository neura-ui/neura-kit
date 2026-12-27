import { onAlpineInit } from '../../runtime/alpine';
import { SidebarEdge, type SidebarEdgeOptions, type SidebarFold } from './sidebar-edge';

/** The handle of `<neura::sidebar resizable>` given to Alpine: what it does is in sidebar-edge.ts. */

export { dragTo, keyTo, SIDEBAR_WIDTH_KEY } from './sidebar-edge';

if (typeof window !== 'undefined') {
    onAlpineInit(() => {
        window.Alpine.data('neuraSidebarResizer', (options: SidebarEdgeOptions) => {
            let edge: SidebarEdge | null = null;

            return {
                sidebarSize: options.width,

                init(): void {
                    edge = new SidebarEdge(
                        {
                            handle: () => this.$root as HTMLElement,
                            layout: (): SidebarFold | null => {
                                const el = (this.$root as HTMLElement).closest('[data-slot=layout]');
                                const layout: any = el ? (window.Alpine as any).$data(el) : null;

                                return layout && { folds: !!layout.folds, folded: !!layout.collapsedSidebar, toggle: () => layout.toggle() };
                            },
                            sized: (width) => { this.sidebarSize = width; },
                        },
                        options,
                    );
                    edge.start();
                },
                destroy(): void {
                    edge?.stop();
                },

                sidebarGrab: (event: PointerEvent) => edge?.grab(event),
                sidebarReset: () => edge?.reset(),
                sidebarKey: (event: KeyboardEvent) => edge?.key(event),
            };
        });
    });
}
