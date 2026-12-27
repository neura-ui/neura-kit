/**
 * A field's label names its control for a screen reader: "Email", and not "Edit text". In the
 * markup the two only stand side by side, so they are tied once they are on the page, by the
 * label's id. What the app has named itself (aria-label, aria-labelledby, a <label for>) is
 * left as it is, and so is a label that already has its `for`.
 */

const LABEL = '[data-slot="label"]';
const FIELD = '[data-slot="field"]';
const CONTROL = [
    'input:not([type="hidden"]):not([hidden])',
    'textarea',
    'select',
    'button[data-slot="select-control"]',
    '[role="checkbox"]',
    '[role="switch"]',
    '[role="radiogroup"]',
    '[contenteditable="true"]',
].join();

let made = 0;
/** The ids given: an element finds its own again. */
const given = new WeakMap<Element, string>();
function idOf(el: Element, kind: string): string {
    if (!el.id) {
        if (!given.has(el)) given.set(el, `nk-${kind}-${++made}`);
        el.id = given.get(el) as string;
    }

    return el.id;
}

/** What says itself what it is for, such as the search of a list; Alpine may not have written it yet. */
const hinted = (el: Element) => ['placeholder', ':placeholder', 'x-bind:placeholder'].some((name) => el.getAttribute(name));

/** Whether something names it already: one id that leads nowhere does not. */
function named(control: Element): boolean {
    if (control.getAttribute('aria-label')?.trim()) return true;
    const ids = control.getAttribute('aria-labelledby')?.split(/\s+/).filter(Boolean) ?? [];
    if (ids.some((id) => document.getElementById(id))) return true;

    return ((control as HTMLInputElement).labels?.length ?? 0) > 0;
}

export function linkField(field: Element): void {
    const mine = (el: Element) => el.closest(FIELD) === field;
    const label = [...field.querySelectorAll(LABEL)].find(mine);
    if (!label || label.hasAttribute('for') || !label.textContent?.trim()) return;

    const controls = [...field.querySelectorAll(CONTROL)].filter((control) => mine(control) && !label.contains(control));
    controls.forEach((control, index) => {
        // The next ones too: the two ends of a span.
        if (named(control) || (index > 0 && hinted(control))) return;

        // A button is read by what is written on it, the value chosen: both are said.
        const itself = control.tagName === 'BUTTON' && control.getAttribute('role') === null ? ` ${idOf(control, 'control')}` : '';
        control.setAttribute('aria-labelledby', idOf(label, 'label') + itself);
    });
}

/**
 * Takes the ids given off, for as long as Livewire compares the page with its answer: it knows
 * an element by its id, and would put a new one, without the focus, in the place of one whose
 * id it has not written itself. linkFields() gives them back.
 */
export function unlinkFields(root: ParentNode = document): void {
    root.querySelectorAll('[id^="nk-label-"], [id^="nk-control-"]').forEach((el) => {
        if (el.id === given.get(el)) el.removeAttribute('id');
    });
}

export function linkFields(root: ParentNode = document): void {
    if (root instanceof Element && root.matches(FIELD)) linkField(root);
    root.querySelectorAll(FIELD).forEach(linkField);
}
