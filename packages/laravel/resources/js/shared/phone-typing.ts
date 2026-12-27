/** What a visitor types or pastes in a phone field, read the same by its two engines: Alpine's, and that of React, Vue and HTML. */

/**
 * The digits of a number written as from abroad, after its + or its 00, whatever is before them: `tel:`,
 * a bracket, the mark a contacts app puts there. Null for one dialled inside its country.
 */
export function fromAbroad(text: string): string | null {
    const number = text.replace(/^[^\d+]+/, '');
    const digits = number.replace(/\D/g, '');
    if (number.startsWith('+')) return digits;

    return digits.length > 2 && digits.startsWith('00') ? digits.substring(2) : null;
}

/** The beginning of a number that says nothing yet: a 0 dialled inside the country, or two before a dial code. */
export const isBeginning = (digits: string) => /^0{1,2}$/.test(digits);

/**
 * A + typed before the number that is there begins its dial code: until it is one (`+`, `+3`), the
 * digits behind it are not to be read as another country's.
 */
export function beginsDialCode(abroad: string | null, there: string, dialCodes: Iterable<string>): boolean {
    if (abroad === null || there.length < 4 || !abroad.endsWith(there)) return false;
    const code = abroad.substring(0, abroad.length - there.length);

    return code.length < 4 && ![...dialCodes].includes(code);
}

/** Where the caret goes in the number once written anew: beside the digit it was beside. `forward`: before the next one, for Delete to take it. */
export function caretIn(text: string, typed: string, caret: number, forward = false): number {
    if (caret >= typed.length) return text.length;
    let after = typed.substring(caret).replace(/\D/g, '').length;
    let at = text.length;
    for (; at > 0 && after > 0; at--) if (/\d/.test(text[at - 1])) after--;
    if (!forward) while (at > 0 && !/[\d+]/.test(text[at - 1])) at--;

    return at;
}

/** Writes a field while the visitor types in it, without the caret going to its end. */
export function writeTyped(field: HTMLInputElement, text: string, forward = false): void {
    if (field.value === text) return;
    const caret = field.selectionStart;
    const typed = field.value;
    field.value = text;
    if (caret === null || (field.getRootNode() as Document | ShadowRoot).activeElement !== field) return;
    const at = caretIn(text, typed, caret, forward);
    field.setSelectionRange(at, at);
}
