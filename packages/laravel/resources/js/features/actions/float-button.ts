import { onAlpineInit } from '../../runtime/alpine';
import { BackToTop, type BackToTopOptions, FloatMenu, type FloatMenuOptions } from './float-menu';

/**
 * `<neura::float-button.menu>` and `<neura::float-button.back-to-top>` given to Alpine: what they
 * do is in float-menu.ts.
 *
 * What it keeps is named after it. Its button may be in a tooltip, and its actions are written by the
 * page: Alpine looks for a name from the inside out, and `open` is the tooltip's, or the page's.
 */

export { scrollerOf, stepTo } from './float-menu';

if (typeof window !== 'undefined') {
    onAlpineInit(() => {
        window.Alpine.data('neuraFloatMenu', (options: FloatMenuOptions = {}) => {
            let menu: FloatMenu | null = null;

            return {
                fabOpen: false,

                init(): void {
                    menu = new FloatMenu(
                        {
                            root: () => this.$root as HTMLElement,
                            trigger: () => this.$refs.trigger as HTMLElement,
                            list: () => this.$refs.list as HTMLElement,
                            isOpen: () => this.fabOpen,
                            turn: (open) => { this.fabOpen = open; },
                            next: (run) => this.$nextTick(run),
                        },
                        options,
                    );
                    menu.start();
                },
                destroy(): void {
                    menu?.stop();
                },

                fabPress: (event: MouseEvent) => menu?.press(event),
                fabDown: (event: PointerEvent) => menu?.down(event),
                fabEnter: (event: PointerEvent) => menu?.enter(event),
                fabLeave: (event: PointerEvent) => menu?.leave(event),
                fabPicked: (event: MouseEvent) => menu?.picked(event),
                fabKey: (event: KeyboardEvent) => menu?.key(event),
            };
        });

        window.Alpine.data('neuraBackToTop', (options: BackToTopOptions = {}) => {
            let way: BackToTop | null = null;

            return {
                shown: false,
                /** How far down the page is, from 0 to 1. */
                progress: 0,

                init(): void {
                    way = new BackToTop(
                        {
                            root: () => this.$root as HTMLElement,
                            turn: (shown, progress) => {
                                this.shown = shown;
                                this.progress = progress;
                            },
                        },
                        options,
                    );
                    way.start();
                },
                destroy(): void {
                    way?.stop();
                },
                top: (event: MouseEvent) => way?.top(event),
            };
        });
    });
}
