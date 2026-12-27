/**
 * A form set back (its reset button, form.reset()): the browser puts the text it knows of in a
 * field, not in what is posted for it. `fn` runs once it has, and Alpine after it, to make them the
 * same again. Listened to on the page: the field may join its form later. Gives what stops it.
 */
export function onFormReset(field: () => Element | null | undefined, fn: () => void): () => void {
    let live = true;
    const back = (event: Event) => {
        const form = field()?.closest('form');
        if (!form || event.target !== form || event.defaultPrevented) return;
        setTimeout(() => setTimeout(() => live && fn()));
    };
    document.addEventListener('reset', back);

    return () => {
        live = false;
        document.removeEventListener('reset', back);
    };
}
