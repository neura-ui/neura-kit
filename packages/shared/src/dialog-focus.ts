import { titleId, titleText } from '../../laravel/resources/js/shared/dialogs';
import { menuTrigger } from '../../laravel/resources/js/shared/menu-trigger';
import { xTrap } from './trap';

export { isFront } from '../../laravel/resources/js/shared/dialogs';

/**
 * What <neura::modal>, <neura::dialog> and <neura::dialog-manager> do with the focus and with
 * their name, for the component packages: the focus goes into the one in front and stays there
 * (x-trap), Escape is for that one only (isFront), and a screen reader is told what it is.
 */

/**
 * Holds the focus in an open dialog. What it gives back is where the focus was: `opener`, read
 * before the dialog was drawn, since an autofocused field in it takes the focus as it is.
 * An app that has moved the focus itself meanwhile keeps it; the dialog under this one, whose
 * hold comes back first and puts it on its own first field, does not.
 */
export function holdDialog(panel: HTMLElement, opener: Element | null): () => void {
    const trap = xTrap(panel, { noreturn: true });
    trap.set(true);

    return () => {
        trap.destroy();
        // Once the key or the click that shut it is over, or it would press the opener too.
        setTimeout(() => {
            const now = document.activeElement;
            const under = opener?.closest('[aria-modal="true"]');
            if (now && now !== document.body && !panel.contains(now) && !under?.contains(now)) return;
            (opener as HTMLElement | null)?.focus?.();
        });
    };
}

/**
 * A menu drawn in the body by a button of an open dialog: outside what the dialog holds, it
 * holds the focus itself while it is open, once it shows. Elsewhere, nothing.
 */
export function holdMenu(panel: HTMLElement | null, button: Element | null): () => void {
    if (!panel || !button?.closest('[aria-modal="true"]')) return () => {};
    const trap = xTrap(panel, { noreturn: true });
    let frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => trap.set(true))));

    return () => {
        cancelAnimationFrame(frame);
        trap.destroy();
        // The hold took it back from the button Escape gave it to.
        if (panel.contains(document.activeElement)) menuTrigger(button as HTMLElement).focus();
    };
}

/** Where the focus is, as a dialog is about to open. */
export const focused = (): Element | null => (typeof document === 'undefined' ? null : document.activeElement);

/** Names a dialog by its header's title, or its first heading, unless the app has named it (`given`). */
export function nameDialog(panel: HTMLElement | null, given: Record<string, unknown>): void {
    if (!panel || given['aria-label'] || given['aria-labelledby']) return;

    for (const [name, value] of [['aria-labelledby', titleId(panel)], ['aria-label', titleText(panel)]] as const) {
        if (value === panel.getAttribute(name)) continue;
        if (value) panel.setAttribute(name, value);
        else panel.removeAttribute(name);
    }
}

/** A question asked from a modal, which hides the rest of the page from screen readers: not this. */
export function reveal(el: Element | null): void {
    for (let up = el; up; up = up.parentElement) up.removeAttribute('aria-hidden');
}
