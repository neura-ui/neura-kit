import { onAlpineInit } from '../../runtime/alpine';
import { afterShown, inModal } from '../../shared/dialogs';
import { enterMenu, followTrigger, menuControls, menuTrigger, pressItem } from '../../shared/menu-trigger';

/**
 * <neura::dropdown>: a click, Enter or Space on its button toggles the menu; the arrows go into
 * it; Escape or a click outside closes it, the focus back on the button; the focus going
 * elsewhere on the page closes it and stays there.
 */
if (typeof window !== 'undefined') {
    onAlpineInit(() => {
        window.Alpine.data('neuraDropdown', (portal = false) => ({
            open: false,
            disabled: false,
            /** In a modal, whose focus is held, a panel drawn in the body holds it itself while it is open. */
            held: false,
            /** Without a control in it, the element around is the button. */
            _around: true,
            _follow: null as ReturnType<typeof followTrigger> | null,

            init(): void {
                this.$watch('disabled', (disabled: boolean) => {
                    if (disabled) this.close();
                    this._follow?.update();
                });
                this.$watch('open', (open: boolean) => {
                    this._follow?.update();
                    this.held = false;
                    if (open && portal && inModal(this.$refs.button)) afterShown(() => (this.held = this.open));
                });
                const button = (this.$el as HTMLElement).querySelector<HTMLElement>('[x-ref="button"]');
                if (!button) return;

                let panel: string | undefined;
                this._follow = followTrigger(button, () => {
                    this._around = menuControls(button).length === 0;

                    return { open: this.open, disabled: this.disabled, panel };
                });
                // The panel has its id once Alpine has been through it.
                this.$nextTick(() => {
                    panel = this.$refs.panel?.id;
                    this._follow?.update();
                });
            },

            destroy(): void {
                this._follow?.stop();
            },

            toggle(): void {
                if (!this.disabled) this.open = !this.open;
            },

            close(focusAfter?: HTMLElement | null): void {
                if (!this.open) return;

                this.open = false;
                if (focusAfter) menuTrigger(focusAfter).focus();
            },

            isOpen(): boolean {
                return this.open;
            },

            handleFocusInOut(event: FocusEvent): void {
                if (this.disabled || !this.open) return;

                const { panel, button } = this.$refs;
                if (!panel || !button) return;

                const inside = (el: Node | null) => panel.contains(el) || button.contains(el);
                if (inside(event.target as Node | null)) return;
                if (document.activeElement && !inside(document.activeElement)) this.close();
            },

            /** The arrows on the button. */
            _enter(event: KeyboardEvent): void {
                if (!this.disabled) enterMenu(event, this.$refs.button, () => this.$refs.panel, () => (this.open = true));
            },

            _press(event: KeyboardEvent): void {
                pressItem(event);
            },
        }));
    });
}

export {};
