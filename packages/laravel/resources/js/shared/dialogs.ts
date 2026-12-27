/**
 * What the dialogs share: which one is in front, what names them, and how a menu drawn outside
 * a modal keeps the focus the modal holds (x-trap).
 */

/** Whether `el` is in a modal: its focus is held there. */
export function inModal(el: Element | null | undefined): boolean {
    return !!el?.closest('[aria-modal="true"]');
}

/** Whether the dialog in front is `panel`: Escape is for that one, not for those under it. */
export function isFront(panel: Element | null | undefined): boolean {
    const inside = document.activeElement?.closest('[aria-modal="true"]');

    return !inside || inside === panel;
}

/** Once what x-show opens is on the page: before that it cannot take the focus. */
export function afterShown(run: () => void): void {
    requestAnimationFrame(() => requestAnimationFrame(run));
}

/** x-trap comes on 15 ms after it is asked to, and gives the focus to the first item. */
export const TRAP_DELAY = 30;

const TITLE = '[data-dialog-title]';

/** The id of a dialog's title, its header's: what aria-labelledby reads. */
export function titleId(panel: Element | null | undefined): string | null {
    return panel?.querySelector(TITLE)?.id || null;
}

/** The first heading of a dialog without a header, for its aria-label. */
export function titleText(panel: Element | null | undefined): string | null {
    if (!panel || panel.querySelector(TITLE)) return null;

    return panel.querySelector('h1, h2, h3, h4')?.textContent?.trim().replace(/\s+/g, ' ') || null;
}
