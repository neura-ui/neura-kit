import { linkField, linkFields, unlinkFields } from '../../shared/field-labels';

/**
 * <neura::field>: its <neura::label> names its control (shared/field-labels.ts). On load, around
 * each Livewire render, which takes off what the server did not write, and as a field drawn
 * since then takes the focus.
 */
if (typeof document !== 'undefined') {
    const all = () => linkFields();

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', all, { once: true });
    else all();
    // Alpine draws some of the controls.
    document.addEventListener('alpine:initialized', all, { once: true });
    document.addEventListener('livewire:navigated', all);
    document.addEventListener(
        'focusin',
        ({ target }) => {
            const field = target instanceof Element ? target.closest('[data-slot="field"]') : null;
            if (field) linkField(field);
        },
        true,
    );

    const follow = () => {
        const hook = window.Livewire?.hook;
        if (!hook) return;
        const fields = (el: Element) => el.closest('[data-slot="field"]') ?? el;
        hook('morph', ({ el }: { el: Element }) => unlinkFields(fields(el)));
        hook('morphed', ({ el }: { el: Element }) => linkFields(fields(el)));
        // Livewire 4 renders an island on its own.
        hook('island.morph', ({ startNode }: { startNode: Node }) => unlinkFields(fields(startNode.parentElement!)));
        hook('island.morphed', ({ startNode }: { startNode: Node }) => linkFields(fields(startNode.parentElement!)));
    };
    if (window.Livewire?.hook) follow();
    else document.addEventListener('livewire:init', follow, { once: true });
}

export {};
