/**
 * What an element says of its component: its options, from its classes and attributes, by the
 * types the component declares. `data-min-date="2026-01-01"` and, where HTML has the word,
 * `min="2026-01-01"` are the same option; the attributes no option takes stay on the element.
 */

import { h, type FunctionalComponent } from 'vue';
import type { Entry } from './registry';
import { OFF } from './names';

type Values = Record<string, unknown>;
type Type = { name: string };

interface Declared {
    props?: Record<string, { type?: Type | Type[] | null } | Type | Type[] | null>;
}

export interface Read {
    /** The component's options. */
    props: Values;
    /** What goes to its root: id, style, aria-*, onclick, and the classes that are not the component's. */
    attrs: Values;
    /** `data-on-card-move="save"`: the events the page answers with a function of its own, by its name or not at all. */
    asked: Map<string, ((...args: unknown[]) => unknown) | null>;
}

const SIZES = new Set(['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl']);
const PLACE = /^((top|bottom|left|right)(-(start|end|center))?|(top|bottom)-(left|right))$/;
const ORIENTATIONS = new Set(['horizontal', 'vertical', 'columns', 'landscape', 'portrait']);
const COLORS = new Set(
    'primary secondary success danger warning info neutral slate gray zinc stone red orange amber yellow lime green emerald teal cyan sky blue indigo violet purple fuchsia pink rose'.split(' '),
);

export const camel = (name: string) => name.replace(/-+([a-z0-9])/g, (_, letter: string) => letter.toUpperCase());
export const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase());

/** The types a component declares for an option, by name; null when it has no such option. */
function typesOf(component: Declared, name: string): string[] | null {
    const declared = component.props?.[name];
    if (!component.props || !(name in component.props)) return null;
    const type = declared && typeof declared === 'object' && 'type' in declared ? declared.type : (declared as Type | Type[] | null);

    return (Array.isArray(type) ? type : type ? [type] : []).map((one) => one.name);
}

export const takes = (component: unknown, name: string) => typesOf(component as Declared, name) !== null;

// ---- Icons ------------------------------------------------------------------------------

const drawings = new Map<string, { attrs: Values; html: string } | null>();

/** The drawing icons.css has for a name, as an <svg>: the components size and place an <svg>. `mini` is the filled one of 20 pixels. */
function drawing(name: string, mini: boolean) {
    const kept = `${name}${mini ? ' icon-mini' : ''}`;
    if (drawings.has(kept)) return drawings.get(kept)!;
    const probe = document.createElement('i');
    probe.className = `icon-${kept}`;
    probe.style.position = 'absolute';
    document.body.append(probe);
    const style = getComputedStyle(probe);
    const source = /url\((['"]?)data:image\/svg\+xml[^,]*,(.*)\1\)/s.exec(style.maskImage || style.getPropertyValue('-webkit-mask-image') || '')?.[2];
    probe.remove();
    if (!source) return null;

    const svg = new DOMParser().parseFromString(decodeURIComponent(source.replace(/\\(["'()])/g, '$1')), 'image/svg+xml').documentElement;
    // A mask is painted black: here the drawing takes the colour of the text.
    const html = svg.innerHTML.replace(/(stroke|fill)=(["'])(?!none)[^"']*\2/g, '$1="currentColor"').replace(/ xmlns="[^"]*"/g, '');
    const attrs: Values = {};
    for (const { name: key, value } of Array.from(svg.attributes)) attrs[key] = /^(stroke|fill)$/.test(key) && value !== 'none' ? 'currentColor' : value;
    attrs.fill ??= 'currentColor';
    drawings.set(kept, { attrs, html });

    return drawings.get(kept)!;
}

const icons = new Map<string, FunctionalComponent>();

/** An icon by its name in icons.css: "trash". */
export function icon(name: string, mini = false): FunctionalComponent {
    const kept = `${name}${mini ? ' icon-mini' : ''}`;
    if (!icons.has(kept)) {
        const draw: FunctionalComponent = (_, { attrs }) => {
            const found = drawing(name, mini);

            return found ? h('svg', { 'aria-hidden': 'true', ...found.attrs, ...attrs, innerHTML: found.html }) : h('i', { 'aria-hidden': 'true', ...attrs, class: [`icon-${kept}`, attrs.class] });
        };
        // In a value sent to a server, it is its name again.
        icons.set(kept, Object.assign(draw, { toJSON: () => name }));
    }

    return icons.get(kept)!;
}

// ---- Values -----------------------------------------------------------------------------

const isIcon = (value: unknown): value is string => typeof value === 'string' && /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(value);

/** How a component has its icons: as names, for one that draws them itself, or as the filled drawing. */
type Drawn = Pick<Entry, 'names' | 'mini'>;

/** The icons data names, `{"label": "Delete", "icon": "trash"}`. */
function json(text: string, drawn: Drawn = {}): unknown {
    try {
        return JSON.parse(text, (key, value) => (!drawn.names && /^icon$|Icon$/.test(key) && isIcon(value) ? icon(value, drawn.mini) : value));
    } catch (error) {
        console.error(`[neura-kit] This is not JSON: ${text.trim().slice(0, 80)}`, error);

        return undefined;
    }
}

const isJson = (text: string) => /^\s*[[{]/.test(text);
const isNumber = (text: string) => text.trim() !== '' && Number.isFinite(Number(text));

/** "a, b" as a list; a list of numbers when they all are. */
function list(text: string, numbers = true): unknown[] {
    const words = text.split(',').map((word) => word.trim()).filter(Boolean);

    return numbers && words.every(isNumber) ? words.map(Number) : words;
}

/** What `const save = …` made in a script of the page, which window does not have. */
function declared(path: string): unknown {
    if (!/^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)*$/.test(path)) return undefined;
    try {
        return new Function(`return ${path}`)();
    } catch {
        return undefined;
    }
}

/** A function of the page by its name: `data-upload="uploads.send"`. Looked up when it is called. */
export function named(path: string, element: Element) {
    return (...args: unknown[]) => {
        const steps = path.split('.');
        const last = steps.pop()!;
        const owner = steps.reduce<unknown>((at, step) => (at as Values | undefined)?.[step], window) as Values | undefined;
        const fn = owner?.[last] ?? declared(path);
        if (typeof fn !== 'function') throw new Error(`[neura-kit] There is no function ${path}() on this page, named by <${element.localName} class="${element.className}">`);

        return fn.apply(owner, args);
    };
}

/** An attribute's text as the option's type wants it. */
function coerce(text: string, name: string, types: string[], element: Element, drawn: Drawn = {}): unknown {
    const has = (type: string) => types.includes(type);
    if (!types.length) return isJson(text) ? json(text, drawn) : text.includes(',') ? list(text) : text;

    if (has('Boolean')) {
        if (text === '' || text === 'true' || (text === name.toLowerCase() && !has('String'))) return true;
        if (text === 'false') return false;
        if (types.length === 1) return true;
    }
    if (has('Function') && has('Object') && has('String')) return text ? icon(text, drawn.mini) : undefined;
    if (has('Function') && !(has('Array') && isJson(text))) return text ? named(text, element) : undefined;
    if ((has('Array') || has('Object')) && isJson(text)) return json(text, drawn);
    // `data-columns="3"`: a number, unless writing it as one would change it.
    if (has('Number') && has('String') && name !== 'value' && String(Number(text)) === text) return Number(text);
    if (has('Array') && text.includes(',')) return list(text);
    if (has('String')) return text;
    if (has('Number') && isNumber(text)) return Number(text);
    if (has('Array')) return list(text);

    return text;
}

// ---- Options ----------------------------------------------------------------------------

/** What HTML calls it, for the components that call it otherwise. */
const SAID: Record<string, string[]> = {
    min: ['min', 'minDate'],
    max: ['max', 'maxDate'],
    checked: ['checked', 'defaultChecked'],
    selected: ['checked', 'expanded', 'active'],
    maxlength: ['length'],
    'aria-invalid': ['invalid'],
    'aria-label': ['ariaLabel'],
    autofocus: ['autofocus'],
    readonly: ['readonly'],
};

/** A value several dates or times make: "a/b" for a range, "a,b" for a choice of several. */
function several(value: string, props: Values, types: string[]): unknown {
    if (isJson(value)) return json(value);
    // What was written, "007" as well as "7", unless the component counts with it.
    const counts = types[0] === 'Number';
    if (types.includes('Object') || types.includes('Array')) {
        if (props.range && value.includes('/')) {
            const [start, end] = value.split('/');

            return types.includes('Object') ? { start, end } : [Number(start), Number(end)];
        }
        if (types.includes('Number') && !props.range && !props.multiple && isNumber(value)) return Number(value);
        if (props.multiple || !types.includes('String')) return list(value, counts);
    }

    if (counts && isNumber(value)) return Number(value);

    return types.includes('String') ? value : coerce(value, 'value', types, document.body);
}

/** The option a class names after the component's: `tabs-pills`, `slider-lg`, `calendar-range`. */
function option(rest: string, component: Declared, entry: Entry): Values | null {
    const has = (name: string) => takes(component, name);

    if (SIZES.has(rest) && has('size')) return { size: rest };
    if (ORIENTATIONS.has(rest) && has('orientation')) return { orientation: rest };
    if (PLACE.test(rest) && has('position')) return { position: rest };
    if (typesOf(component, camel(rest))?.includes('Boolean')) return { [camel(rest)]: true };
    if (COLORS.has(rest) && has('color')) return { color: rest };
    if (entry.option && has(entry.option)) return { [entry.option]: rest };

    return has('variant') ? { variant: rest } : null;
}

/** What a script has put in a field before it is drawn, or the browser on the way back to the page. Null when it is as it was written. */
function given(element: Element): string | boolean | null {
    if (element instanceof HTMLTextAreaElement) return element.value === element.defaultValue ? null : element.value;
    if (!(element instanceof HTMLInputElement) || element.type === 'file') return null;
    if (/^(checkbox|radio)$/.test(element.type)) return element.checked === element.defaultChecked ? null : element.checked;
    // The browser has its own reading of what is written: a range has a value without any, a date field none of two dates.
    const same = document.createElement('input');
    for (const { name, value } of Array.from(element.attributes)) if (/^(type|min|max|step|value|multiple)$/.test(name)) same.setAttribute(name, value);

    return element.value === same.value ? null : element.value;
}

export function read(element: Element, name: string, component: unknown, entry: Entry): Read {
    const props: Values = { ...entry.props };
    const attrs: Values = {};
    const asked: Read['asked'] = new Map();
    const declared = component as Declared;
    const field = /^(input|select|textarea)$/.test(element.localName);
    const kept: string[] = [];
    // `select-searchable` is an option of `select`, which is also the class CSS alone draws.
    const base = entry.base ?? name;

    for (const token of element.className.split(/\s+/)) {
        if (!token || token === name || token === base) continue;
        const given = token.startsWith(base + '-') ? option(token.slice(base.length + 1), declared, entry) : null;
        if (given) Object.assign(props, given);
        else kept.push(token);
    }

    let value: string | null = null;

    for (const { name: raw, value: text } of Array.from(element.attributes)) {
        if (raw === 'class' || raw === 'slot' || raw === OFF) continue;
        const own = raw.startsWith('data-') ? raw.slice(5) : raw;

        // An option's value is an option like another; a field's is what it holds.
        if (own === 'value' && !takes(component, 'value')) {
            value = text;
            continue;
        }
        if (raw.startsWith('data-on-')) {
            asked.set(raw.slice(8), text ? named(text, element) : null);
            continue;
        }
        // The kind of field or of button the element was says nothing of the component, but for a text or a code, hidden as a password.
        if (raw === 'type' && !entry.wraps && (element.localName === 'button' || (field && !/^(Input|Otp)$/.test(entry.name)))) continue;

        const wanted = [camel(own), ...(SAID[own] ?? [])].find((one) => takes(component, one));
        if (wanted) {
            const given = coerce(own === 'aria-invalid' && text === 'false' ? 'false' : text, wanted, typesOf(declared, wanted)!, element, entry);
            if (given !== undefined) props[wanted] = given;
        } else attrs[raw] = text;
    }

    if (value === null && element.localName === 'textarea') value = element.textContent || null;
    const since = given(element);
    if (typeof since === 'boolean') Object.assign(props, { [SAID.checked.find((one) => takes(component, one)) ?? 'checked']: since });
    else if (since !== null) value = since;
    if (value !== null) {
        const into = takes(component, 'defaultValue') ? 'defaultValue' : takes(component, 'modelValue') ? 'modelValue' : (entry.data ?? 'value');
        props[into] = entry.lists && !isJson(value) ? list(value, false) : several(value, props, typesOf(declared, into) ?? ['String']);
    }
    // `picker.value = '2026-01-01'` on an element that is no field, before it is drawn.
    if (!field && Object.hasOwn(element, 'value') && takes(component, 'modelValue')) props[takes(component, 'defaultValue') ? 'defaultValue' : 'modelValue'] = (element as unknown as Values).value;
    if (kept.length) attrs.class = kept.join(' ');

    return { props, attrs, asked };
}

/** The data a `<script type="application/json">` holds. */
export const dataOf = (script: Element, entry: Entry) => json(script.textContent ?? '', entry);

/** The icons some data names, each by its name: a diagram looks them up. */
export function iconsIn(data: unknown, found: Record<string, FunctionalComponent> = {}): Record<string, FunctionalComponent> {
    if (data && typeof data === 'object') {
        for (const [key, value] of Object.entries(data)) {
            if (key === 'icon' && isIcon(value)) found[value] = icon(value);
            else iconsIn(value, found);
        }
    }

    return found;
}
