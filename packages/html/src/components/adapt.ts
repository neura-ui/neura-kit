/**
 * The components HTML has a shorter word for: the browser's own <select>, a list for a tree or
 * a to-do list, pictures for a gallery, one element per tab. Each reads the elements the
 * author wrote into what the component takes.
 */

import { h, type Component, type VNode } from 'vue';
import { tableQuery, type TableRequest } from '../../../shared/src/table';
import { camel, icon } from './read';

type Values = Record<string, unknown>;

export interface Adapted {
    props?: Values;
    /** The default slot, in place of the element's own children. */
    content?: () => VNode[];
}

type Children = (nodes: Iterable<Node>) => VNode[];

const text = (node: Node | null | undefined) => (node?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** The text an element has of its own, without its lists and parts. */
function ownText(element: Element): string {
    const copy = element.cloneNode(true) as Element;
    copy.querySelectorAll('ul, ol, script').forEach((child) => child.remove());

    return text(copy);
}

/** data-* as an object: numbers, true and false, JSON. */
function data(element: HTMLElement): Values {
    const read = (value: string): unknown => {
        if (value === '' || value === 'true') return true;
        if (value === 'false') return false;
        if (/^\s*[[{]/.test(value)) return JSON.parse(value);

        return /^-?\d+(\.\d+)?$/.test(value) ? Number(value) : value;
    };

    return Object.fromEntries(Object.entries(element.dataset).map(([key, value]) => [key, read(value ?? '')]));
}

function select(host: HTMLElement, module: Record<string, Component>): Adapted | null {
    if (!(host instanceof HTMLSelectElement)) return null;
    const options = Array.from(host.options);
    const hint = options.find((option) => option.value === '');
    // As written, unless a script, or the browser on the way back to the page, has chosen since. A list that has nothing written shows its first option.
    const written = options.filter((option) => option.defaultSelected);
    const shown = host.multiple ? written : [written.at(-1) ?? options.find((option) => !option.disabled)];
    const changed = options.some((option) => option.selected !== shown.includes(option));
    const chosen = (changed ? options.filter((option) => option.selected) : written).filter((option) => option.value !== '').map((option) => option.value);
    const props: Values = {};

    if (hint && !host.dataset.placeholder) props.placeholder = text(hint);
    if (host.multiple) props.multiple = true;
    if (chosen.length) props.defaultValue = host.multiple || host.classList.contains('select-multiple') ? chosen : chosen[0];

    return {
        props,
        content: () =>
            options
                .filter((option) => option !== hint)
                .map((option) =>
                    h(module.SelectOption, {
                        key: option.value,
                        value: option.value,
                        label: option.label || text(option),
                        icon: option.dataset.icon ? icon(option.dataset.icon) : undefined,
                        prefix: option.dataset.prefix,
                        suffix: option.dataset.suffix,
                    }),
                ),
    };
}

/** `<div class="tab" title="Account">…</div>`, one per tab: the list and its triggers are drawn from them. */
function tabs(host: HTMLElement, module: Record<string, Component>, children: Children, props: Values): Adapted | null {
    const panels = Array.from(host.children).filter((child): child is HTMLElement => child.classList.contains('tab'));
    if (!panels.length) return null;
    // Read once: what a panel holds leaves it to be drawn.
    const read = panels.map((panel, index) => {
        const title = panel.querySelector(':scope > [slot="title"]');

        return {
            value: panel.dataset.value ?? (panel.id || `tab-${index + 1}`),
            title: title ? [title] : null,
            text: panel.title || panel.dataset.title || '',
            class: Array.from(panel.classList).filter((name) => name !== 'tab').join(' ') || undefined,
            nodes: Array.from(panel.childNodes).filter((node) => node !== title),
        };
    });
    const open = panels.findIndex((panel) => panel.hasAttribute('open'));

    return {
        props: open >= 0 ? { defaultTab: read[open].value } : {},
        content: () => [
            h(module.TabsList, { variant: props.variant }, () =>
                read.map(({ value, title, text }, index) => h(module.TabsTrigger, { key: index, value, variant: props.variant }, () => (title ? children(title) : [text]))),
            ),
            ...read.map(({ value, nodes, class: names }, index) => h(module.TabsContent, { key: `panel-${index}`, value, class: names }, () => children(nodes))),
        ],
    };
}

function kanban(host: HTMLElement): Adapted | null {
    const columns = Array.from(host.querySelectorAll<HTMLElement>('.kanban-column'));
    if (!columns.length) return null;

    return {
        props: {
            defaultValue: columns.map((column) => ({
                ...(column.title ? { title: column.title } : {}),
                ...data(column),
                cards: Array.from(column.querySelectorAll<HTMLElement>('.kanban-card')).map((card) => ({
                    ...(card.id ? { id: card.id } : {}),
                    ...(card.title ? { title: card.title, description: text(card) || undefined } : { title: text(card) }),
                    ...data(card),
                })),
            })),
        },
        content: () => [],
    };
}

/** `<ul class="tree"><li>src<ul><li>index.js</li></ul></li></ul>`: what has a list in it is a folder. */
function tree(host: HTMLElement): Adapted | null {
    const list = /^(ul|ol)$/.test(host.localName) ? host : host.querySelector<HTMLElement>(':scope > ul, :scope > ol');
    if (!list) return null;
    const items = (from: Element, path: string): Values[] =>
        Array.from(from.children)
            .filter((child): child is HTMLElement => child.localName === 'li')
            .map((item) => {
                const inside = item.querySelector(':scope > ul, :scope > ol');
                const name = ownText(item);
                const id = item.id || path + name;

                return { id, type: inside ? 'folder' : 'file', name, ...data(item), ...(inside ? { children: items(inside, id + '/') } : {}) };
            });

    return { props: { items: items(list, '') }, content: () => [] };
}

function todo(host: HTMLElement): Adapted | null {
    const items = Array.from(host.querySelectorAll('li'));

    return items.length ? { props: { items: items.map(text) }, content: () => [] } : null;
}

function gallery(host: HTMLElement): Adapted | null {
    const images = Array.from(host.querySelectorAll('img'));

    return images.length ? { props: { images: images.map((image) => ({ src: image.getAttribute('src') ?? '', alt: image.alt, ...data(image) })) }, content: () => [] } : null;
}

/** `data-src="/api/people"`: the table asks this address for its rows, what is searched and sorted in the query. */
function table(host: HTMLElement): Adapted | null {
    const { src } = host.dataset;
    if (!src) return null;
    const load = async (request: TableRequest, { signal }: { signal?: AbortSignal } = {}) => {
        const query = tableQuery(request);
        const response = await fetch(query ? src + (src.includes('?') ? '&' : '?') + query : src, { signal, headers: { Accept: 'application/json' } });
        if (!response.ok) throw new Error(`${src} answered ${response.status}`);

        return response.json();
    };

    return { props: { load } };
}

export const ADAPT: Record<string, (host: HTMLElement, module: Record<string, Component>, children: Children, props: Values) => Adapted | null> = {
    'select-menu': select,
    'select-searchable': select,
    'select-multiple': select,
    'select-clearable': select,
    tabs,
    kanban,
    tree,
    'todo-list': todo,
    'image-gallery': gallery,
    'data-table': table,
};

/** The event a function prop or an emit is sent as: `onCardMove` and `cardMove` are `card-move`. */
export const eventName = (name: string) => {
    const bare = camel(name.replace(/^on(?=[A-Z])/, '').replace(/:/g, '-'));

    return (bare[0].toLowerCase() + bare.slice(1)).replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase());
};
