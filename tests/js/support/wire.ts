import { Alpine } from './alpine-dom.ts';

/** `$wire` as Livewire gives it to a script: a value Alpine can watch, and `set`, whose third argument asks for a request at once (its own default). */
export function stubWire() {
    let values: Record<string, unknown> | null = null;
    const sent: Array<[value: unknown, live: boolean]> = [];
    Alpine.magic('wire', () =>
        values && {
            get: (name: string) => values![name],
            set: (name: string, value: unknown, live = true) => {
                values![name] = value;
                sent.push([structuredClone(Alpine.raw(value)), live]);
            },
        }
    );

    return {
        sent,
        /** The page's Livewire component, or none. */
        give(next: Record<string, unknown> | null) {
            values = next && Alpine.reactive(next);
            sent.length = 0;
        },
        value: (name: string) => values?.[name],
    };
}

/** A Blade case whose x-data also names the property, as the view writes it for wire:model (`wireLive` undefined: a view published before it). */
export function wired(html: string, wireLive?: boolean, onLeave = false): string {
    const host = document.createElement('div');
    host.innerHTML = html.trim();
    const root = host.firstElementChild!;
    const [, name, json] = /^(\w+)\((.*)\)$/s.exec(root.getAttribute('x-data')!)!;
    root.setAttribute('x-data', `${name}(${JSON.stringify({ ...JSON.parse(json), wireProperty: 'held', wireLive })})`);
    if (onLeave) root.setAttribute('x-on:focusout', '$root.contains($event.relatedTarget) || $nextTick(() => pushWire(true))');
    return host.innerHTML;
}
