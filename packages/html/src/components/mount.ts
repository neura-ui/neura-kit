/**
 * Draws the components a page asks for by their classes, in the place of the elements that
 * ask. The author's own elements inside them stay the same elements, with their listeners:
 * they are moved, not copied. A component inside another one gets what its parent provides
 * (a modal's header closes its modal), however deep it is.
 */

import {
    createApp,
    createTextVNode,
    defineComponent,
    Fragment,
    getCurrentInstance,
    h,
    normalizeClass,
    normalizeStyle,
    onBeforeUnmount,
    onMounted,
    onUpdated,
    render,
    shallowReactive,
    type AppContext,
    type Component,
    type ComponentInternalInstance,
    type VNode,
} from 'vue';
import { createNeuraKit, type NeuraKitOptions } from '../../../vue/src/provider';
import { ToastKey, type ToastApi } from '../../../vue/src/toast';
import { ADAPT, eventName, type Adapted } from './adapt';
import { nameOf, outermost } from './names';
import { camel, dataOf, icon, iconsIn, read, takes, type Read } from './read';
import { REGISTRY, type Entry, type Module } from './registry';

type Values = Record<string, unknown>;
type Provided = ComponentInternalInstance & { provides: object };

const modules = new Map<string, Module>();
const handles = new WeakMap<Node, Handle>();
const byId = new Map<string, Handle>();
/** Those that could not be drawn: once is enough to say it. */
const refused = new WeakSet<Node>();
/** Those written in a closed modal or a hidden tab, by their id: a script may ask for one before it is drawn. */
const waiting = new Map<string, HTMLElement>();
/** The fields inside a component that keep the browser's own `input` and `change` for it. */
const quieted = new WeakSet<Element>();
/** Whose content an author's element is. */
const owners = new WeakMap<Node, Handle>();

let mark: PropertyKey | undefined;
/**
 * What Vue writes on an event it hears, to leave alone one older than a listener. The name is its
 * own and can change (3.5.49 did): it is read from an event Vue has just heard.
 */
function heardMark(): PropertyKey {
    if (mark !== undefined) return mark;
    const box = document.createElement('div');
    render(h('i', { onSaid: () => {} }), box);
    const said = new CustomEvent('said');
    const own = new Set(Reflect.ownKeys(said));
    box.firstChild!.dispatchEvent(said);
    render(null, box);

    return (mark = Reflect.ownKeys(said).find((key) => !own.has(key)) ?? '_vts');
}

// ---- What every component gets ----------------------------------------------------------

let context: AppContext | null = null;
let roots = 0;

/** The page's language and toasts, as a Vue app's plugins give them. */
function shared(): AppContext {
    if (context) return context;
    const { locale, messages } = window.NeuraKitPreloadedTranslations ?? { locale: 'en', messages: undefined };
    const app = createApp({ render: () => null });
    app.use(createNeuraKit({ locale, messages, config: (window as { NeuraKitConfig?: NeuraKitOptions['config'] }).NeuraKitConfig }));
    const show = (type: 'success' | 'error' | 'warning' | 'info') => (content: string) => window.NeuraKit!.toast(content)[type]();
    app.provide(ToastKey, { success: show('success'), error: show('error'), warning: show('warning'), info: show('info') } as unknown as ToastApi);
    context = app._context;

    return context;
}

/** One context per place a component is drawn: the ids Vue makes must not meet. */
function contextFor(failed: (error: unknown) => void, parent?: ComponentInternalInstance): AppContext {
    const base = shared();

    return {
        ...base,
        config: { ...base.config, idPrefix: `nk${++roots}`, errorHandler: failed },
        provides: parent ? (parent as Provided).provides : base.provides,
    } as AppContext;
}

// ---- The author's elements --------------------------------------------------------------

const holders = new WeakMap<Element, ComponentInternalInstance>();

/** Writes on an element what a component asks of its slot's content: a class, a data-slot, a listener. */
function dress(element: HTMLElement, before: Values, now: Values): void {
    for (const key of new Set([...Object.keys(before), ...Object.keys(now)])) {
        const old = before[key];
        const next = now[key];
        if (old === next) continue;

        if (key === 'class') {
            const names = (value: unknown) => normalizeClass(value).split(' ').filter(Boolean);
            element.classList.remove(...names(old));
            element.classList.add(...names(next));
        } else if (key === 'style') {
            const style = normalizeStyle(next as never);
            if (typeof style === 'string') element.style.cssText += `;${style}`;
            else for (const [name, value] of Object.entries(style ?? {})) name.startsWith('--') ? element.style.setProperty(name, String(value)) : ((element.style as unknown as Values)[name] = value ?? '');
        } else if (/^on[A-Z]/.test(key)) {
            const type = key.slice(2).toLowerCase();
            for (const fn of [old].flat()) if (typeof fn === 'function') element.removeEventListener(type, fn as EventListener);
            for (const fn of [next].flat()) if (typeof fn === 'function') element.addEventListener(type, fn as EventListener);
        } else if (next === undefined || next === null || next === false) element.removeAttribute(key);
        else element.setAttribute(key, next === true ? '' : String(next));
    }
}

/**
 * An element the author wrote, in a component's slot. Vue draws a stand-in, which the element
 * replaces as soon as it is in the page; taken away and drawn again, it is the same element.
 */
const Kept = defineComponent({
    name: 'NeuraKept',
    inheritAttrs: false,
    props: { node: { type: Object, required: true }, owner: { type: Object, required: true } },
    setup(props, { attrs }) {
        const self = getCurrentInstance()!;
        let element = props.node as HTMLElement;
        let worn: Values = {};

        const place = () => {
            const spot = self.subTree.el as HTMLElement;

            if (spot !== element) {
                // Drawn in two places at once: the second one gets a copy.
                if (holders.has(element)) element = element.cloneNode(true) as HTMLElement;
                holders.set(element, self);
                owners.set(element, props.owner as Handle);
                spot.replaceWith(element);
                self.subTree.el = element;
                // Every component that is nothing but this element believes it is its own.
                for (let at: ComponentInternalInstance | null = self; at; at = at.parent && at.parent.subTree === at.vnode ? at.parent : null) at.vnode.el = element;
                mountIn(element, self);
            }
            const now = { ...attrs };
            dress(element, worn, now);
            worn = now;
        };
        onMounted(place);
        onUpdated(place);
        onBeforeUnmount(() => {
            dress(element, worn, {});
            worn = {};
            holders.delete(element);
        });

        return () => (void Object.keys(attrs), h('i', { hidden: '' }));
    },
});

/** Nodes as a slot wants them: components as such, the author's elements kept, the text as a browser reads it. */
function drawn(nodes: Iterable<Node>, owner: Handle): VNode[] {
    const list = Array.from(nodes).filter((node) => node instanceof Element || (node instanceof Text && node.data !== ''));

    return list.flatMap((node, index): VNode[] => {
        if (node instanceof Element) {
            if (nameOf(node)) return [handleOf(node as HTMLElement).vnode(index)];

            return [h(Kept, { key: index, node, owner })];
        }
        const text = (node as Text).data.replace(/\s+/g, ' ');
        const edge = index === 0 || index === list.length - 1;
        if (text === ' ' && (edge || (node as Text).data.includes('\n'))) return [];

        return [createTextVNode(index === 0 ? text.trimStart() : index === list.length - 1 ? text.trimEnd() : text)];
    });
}

const blank = (nodes: Node[]) => nodes.every((node) => !(node instanceof Element) && !(node.textContent ?? '').trim());

/** What a page listens to on a button, a link or an item. */
const NATIVE = ['click', 'dblclick', 'keydown', 'keyup', 'focusin', 'focusout', 'pointerdown', 'pointerup', 'mouseenter', 'mouseleave'];

/** An event's own values (its key, its place, its modifiers), to make another like it. */
function describe(event: Event): Values {
    const values: Values = {};
    for (const key in event) if (typeof (event as unknown as Values)[key] !== 'function') values[key] = (event as unknown as Values)[key];

    return values;
}

/** `oninput="…"` was set before our own listeners: it is heard after them, as the page's others. */
function last(element: HTMLElement, type: 'input' | 'change'): void {
    const inline = element[`on${type}`];
    element[`on${type}`] = null;
    element[`on${type}`] = inline;
}

// ---- A component on the page ------------------------------------------------------------

export class Handle {
    /** The element on the page now; the author's own until the component is drawn. */
    el: Element;
    private readonly component: Component;
    private readonly entry: Entry;
    private readonly attrs: Values;
    private readonly asked: Read['asked'];
    private readonly slots: Record<string, () => VNode[]> = {};
    private readonly state = shallowReactive<{ props: Values }>({ props: {} });
    private now: unknown;
    /** What it was written with: a form set back gives it again. */
    private readonly first: unknown;
    private opened = false;
    /** Drawn, with what it chooses by itself (the first tab) chosen. */
    private settled = false;
    private node: VNode | null = null;
    private named = false;

    constructor(readonly host: HTMLElement, readonly name: string) {
        this.el = host;
        this.entry = REGISTRY[name];
        const module = modules.get(name)!;
        this.component = module[this.entry.name];
        const { props, attrs, asked } = read(host, name, this.component, this.entry);
        this.attrs = attrs;
        this.asked = asked;
        handles.set(host, this);
        if (host.id) byId.set(host.id, this);
        for (const inner of host.querySelectorAll<HTMLElement>('[id][class]')) if (nameOf(inner)) waiting.set(inner.id, inner);

        const children = (nodes: Iterable<Node>) => drawn(nodes, this);
        const adapted: Adapted | null = ADAPT[name]?.(host, module, children, props) ?? null;
        Object.assign(props, { ...adapted?.props, ...props });
        // Dates and numbers in the page's language, as the strings are.
        if (takes(this.component, 'locale')) props.locale ??= document.documentElement.lang || 'en';
        this.fill(props, children, adapted);
        if (this.entry.names && takes(this.component, 'icons')) props.icons ??= iconsIn(props);
        this.listen(props);
        this.now = props.modelValue ?? props.defaultValue ?? props.checked ?? props.defaultChecked;
        this.first = this.now;
        this.opened = props.open === true;
        this.state.props = props;
    }

    /** The slots, and the options written as data, from the element's children. */
    private fill(props: Values, children: (nodes: Iterable<Node>) => VNode[], adapted: Adapted | null): void {
        const rest: Node[] = [];
        const named: Record<string, Node[]> = {};
        // The element is the content: `<button class="btn-primary tooltip">`.
        const wraps = this.entry.wraps && !/^(span|div)$/.test(this.host.localName);

        if (wraps) {
            const inner = this.host;
            inner.className = normalizeClass(this.attrs.class);
            for (const { name } of Array.from(inner.attributes)) if (!(name in this.attrs)) inner.removeAttribute(name);
            for (const name of Object.keys(this.attrs)) delete this.attrs[name];
            this.slots.default = () => [h(Kept, { node: inner, owner: this })];

            return;
        }

        if (!/^(select|textarea)$/.test(this.host.localName)) {
            for (const child of Array.from(this.host.childNodes)) {
                const slot = child instanceof Element ? child.getAttribute('slot') : null;

                if (child instanceof HTMLScriptElement && child.type === 'application/json') {
                    const named = camel(slot ?? this.entry.data ?? 'value');
                    const into = named === 'value' && !takes(this.component, 'value') ? 'defaultValue' : named;
                    const held = dataOf(child, this.entry);
                    if (held !== undefined) props[into] = held;
                } else if (slot) (named[slot] ??= []).push(...(child instanceof HTMLTemplateElement ? Array.from(child.content.childNodes) : [child]));
                else rest.push(child);
            }
        }

        // `<a class="dropdown-item"><i class="icon-pencil"></i> Edit</a>`: the drawing is its icon.
        const first = rest.find((node) => node instanceof Element || !blank([node]));
        const mark = first instanceof HTMLElement && first.localName === 'i' && takes(this.component, 'icon') && !('icon' in props) && /^icon-([\w-]+)$/.exec(first.className);
        if (mark) {
            props.icon = icon(mark[1], this.entry.mini);
            rest.splice(rest.indexOf(first!), 1);
        }

        const says = this.entry.says;
        const words = rest.filter((node) => node instanceof Text);
        if (says && !(says in props) && !blank(words)) {
            props[says] = words.map((node) => node.textContent).join(' ').replace(/\s+/g, ' ').trim();
            for (const word of words) rest.splice(rest.indexOf(word), 1);
        }

        const trigger = this.entry.trigger;
        if (trigger && !named[trigger] && !(trigger in props)) {
            const first = rest.find((node): node is Element => node instanceof Element);
            if (first && !nameOf(first)) named[trigger] = rest.splice(rest.indexOf(first), 1);
        }

        for (const [slot, nodes] of Object.entries(named)) {
            for (const node of nodes) if (node instanceof Element) node.removeAttribute('slot');
            this.slots[slot] = this.slots[camel(slot)] = () => children(nodes);
        }
        if (adapted?.content) this.slots.default = adapted.content;
        else if (!blank(rest)) this.slots.default = () => children(rest);
    }

    /** Every event of the component, sent from its element. */
    private listen(props: Values): void {
        const component = this.component as { emits?: string[] | Values; props?: Values };
        const emits = Array.isArray(component.emits) ? component.emits : Object.keys(component.emits ?? {});
        const heard = (key: string, name: string, then?: (value: unknown) => void) => {
            const given = props[key] as ((...args: unknown[]) => unknown) | undefined;
            props[key] = (...args: unknown[]) => {
                then?.(args[0]);

                return this.send(name, args.length > 1 ? args : args[0], given ? given(...args) : this.tell(name, ...args));
            };
        };

        for (const emit of emits) {
            // Said by turn(), however it was closed.
            if (emit === 'close' && emits.includes('update:open')) continue;
            const key = 'on' + emit[0].toUpperCase() + camel(emit.slice(1));
            if (emit === 'update:modelValue') {
                heard('onUpdate:modelValue', 'input', (value) => this.hold(value));
                // One that has no `change` of its own changes each time its value does.
                if (!emits.includes('change')) {
                    const input = props['onUpdate:modelValue'] as (value: unknown) => unknown;
                    props['onUpdate:modelValue'] = (value: unknown) => (input(value), this.send('change', value, this.tell('change', value)));
                }
            } else if (emit === 'update:open') {
                props['onUpdate:open'] = (open: boolean) => this.turn(open);
            } else if (emit.startsWith('update:')) heard(`onUpdate:${emit.slice(7)}`, eventName(emit.slice(7)) + '-change');
            else heard(key, eventName(emit));
        }
        for (const key of Object.keys(component.props ?? {})) {
            // It says what `change` says already, with the value.
            if (key === 'onChange' && emits.includes('update:modelValue')) continue;
            // Some components change with these (a card with an onCardClick is a button): only when asked.
            if (!/^on[A-Z]/.test(key) || !(this.entry.tells?.includes(key) || typeof props[key] === 'function' || this.asked.has(eventName(key)))) continue;
            heard(key, eventName(key));
        }
    }

    private hold(value: unknown): void {
        this.now = value;
        if ('modelValue' in this.state.props) this.set({ modelValue: value });
    }

    private turn(open: boolean): void {
        if (open === this.opened) return;
        this.opened = open;
        this.set({ open });
        const name = open ? 'open' : 'close';
        this.send(name, undefined, this.tell(name));
    }

    /** Choosing its first tab is not a change of the visitor's. */
    private early(name: string): boolean {
        return !this.settled && /^(input|change)$/.test(name);
    }

    /** `data-on-change="save"`: calls the function the page named for an event. */
    private tell(name: string, ...args: unknown[]): unknown {
        return this.early(name) ? undefined : this.asked.get(name)?.(...args);
    }

    /**
     * Sends an event from the component's element, and from the one the author wrote: a
     * listener added before the script ran is on that one. `event.waitUntil(promise)` makes
     * the component wait, for the ones that do (an action button stays pending).
     */
    private send(name: string, detail: unknown, result?: unknown): unknown {
        if (this.early(name)) return result;
        const waits: unknown[] = [];
        const event = (bubbles: boolean) => Object.assign(new CustomEvent(name, { bubbles, detail }), { waitUntil: (promise: unknown) => void waits.push(promise) });
        if (this.el !== this.host && !this.entry.sends?.includes(name)) {
            // The component does not hear what it says itself, its own <input> being the one it says it from:
            // Vue leaves alone an event older than its listeners. The components around it hear it.
            const { el } = this;
            const heard = heardMark();
            const said = Object.assign(event(true), { [heard]: -1 });
            const out = () => void Object.assign(said, { [heard]: 0 });
            el.addEventListener(name, out);
            (this.field ?? el).dispatchEvent(said);
            el.removeEventListener(name, out);
        }
        this.host.dispatchEvent(event(false));

        return waits.length ? Promise.all([result, ...waits]).then(([first]) => first) : result;
    }

    vnode(key?: string | number): VNode {
        const { component, attrs, slots } = this;
        const seen = (vnode: VNode) => this.see(vnode);
        // Taken away with what it is in, it comes back with what it held: a new component begins with its props.
        const keep = () => void (this.now !== undefined && takes(component, 'modelValue') && (this.state.props.modelValue = this.now));
        this.node = h(component as never, { key, ...attrs, ...this.state.props, onVnodeMounted: seen, onVnodeUpdated: seen, onVnodeBeforeUnmount: keep }, slots);

        return this.node;
    }

    /** The element with the id, when it is inside: a number field gives it to its <input>. */
    private get field(): HTMLElement | null {
        const { id } = this.host;

        return id && this.el.id !== id ? this.el.querySelector(`#${CSS.escape(id)}`) : null;
    }

    /** The page listens on that field: it hears the component's events there, with their value, not the browser's too. */
    private quiet(): void {
        const field = takes(this.component, 'modelValue') && this.el !== this.host ? this.field : null;
        if (!field || quieted.has(field) || owners.has(field)) return;
        quieted.add(field);
        for (const type of ['input', 'change'] as const) {
            field.addEventListener(type, (event) => event instanceof CustomEvent || event.stopImmediatePropagation());
            last(field, type);
        }
    }

    /** The component is drawn: its element is the one with the id, the value and the events. */
    private see(vnode: VNode): void {
        this.node = vnode;
        if (!this.settled) setTimeout(() => (this.settled = true));
        const element = vnode.el as Node | null;
        if (element === this.el) this.quiet();
        // A closed modal draws nothing where it is: its events go to the author's element.
        if (!(element instanceof Element) || element === this.el) return;
        this.el = element;
        handles.set(element, this);
        // A signature pad keeps its id for its parts: the page looks for the one it wrote.
        const { id } = this.host;
        if (id && !element.id && !element.querySelector(`#${CSS.escape(id)}`)) element.id = id;
        // `onclick="…"` is on the element drawn: once is enough.
        for (const name of Object.keys(this.attrs)) if (/^on/.test(name)) this.host.removeAttribute(name);

        // A select gives it to its button: the page asks that one for the value.
        const field = id && element.id !== id ? element.querySelector(`button#${CSS.escape(id)}`) : null;
        for (const target of [this.host, element, field]) {
            if (target && takes(this.component, 'modelValue') && !(target === element && /^(input|textarea|select|button)$/.test(element.localName))) Object.defineProperty(target, 'value', { configurable: true, get: () => this.value, set: (value) => (this.value = value) });
        }
        if (!this.host.isConnected) for (const type of NATIVE) element.addEventListener(type, (event) => this.pass(event));
        if (this.host instanceof HTMLAnchorElement && !(element instanceof HTMLAnchorElement)) element.removeAttribute('href');
        // The fields inside a component change as it works: only its own events leave it.
        if (takes(this.component, 'modelValue')) {
            for (const type of ['input', 'change'] as const) {
                element.addEventListener(type, (event) => {
                    if (event instanceof CustomEvent || !(event.target instanceof Node) || event.target === element) return;
                    for (let at: Node | null = event.target; at && at !== element; at = at.parentNode) if (owners.has(at)) return;
                    // The page listens on this same element: stopping the climb alone would let it hear them.
                    event.stopImmediatePropagation();
                });
                // The boxes of a group say theirs themselves: the group says its own, once for a choice.
                const part = /^(.+)-group$/.exec(this.name)?.[1];
                if (part) {
                    element.addEventListener(type, (event) => {
                        if (event.target !== element && event instanceof CustomEvent && handles.get(event.target as Node)?.name === `${part}-item`) event.stopImmediatePropagation();
                    });
                }
                last(element as HTMLElement, type);
            }
        }
        this.quiet();
    }

    /** A click on the component, told to the element the author wrote: their listener may be on it. */
    private pass(event: Event): void {
        const again = new (event.constructor as typeof Event)(event.type, { ...describe(event), bubbles: false, cancelable: true });
        const stop = () => Event.prototype.preventDefault.call(again);
        // Told, not done again: the element written is out of the page, but its link would still be
        // followed. That is wanted when the component is a button: a link in a context menu.
        if (event.defaultPrevented || !(this.host instanceof HTMLAnchorElement) || this.el instanceof HTMLAnchorElement) stop();
        Object.defineProperties(again, {
            defaultPrevented: { get: () => event.defaultPrevented },
            preventDefault: { value: () => (stop(), event.preventDefault()) },
        });
        this.host.dispatchEvent(again);
    }

    // ---- For the page's scripts ---------------------------------------------------------

    /** What the component holds: a date, the choices, the columns. */
    get value(): unknown {
        return this.now;
    }

    set value(value: unknown) {
        this.now = value;
        this.set({ modelValue: value });
    }

    /**
     * Its form is set back. The browser does it to the fields the component is made of, unknown to it:
     * they are given back what they had, then the component the value it was written with.
     */
    reset(): (() => void) | null {
        if (!takes(this.component, 'modelValue')) return null;
        const { el, now } = this;
        const own = [el, ...el.querySelectorAll('input, textarea, select')].filter((field): field is HTMLInputElement => {
            for (let at: Node | null = field; at && at !== el; at = at.parentNode) if (owners.has(at) || (at !== field && handles.has(at))) return false;

            return /^(input|textarea|select)$/.test(field.localName);
        });
        const held = own.map(({ value, checked }) => ({ value, checked }));

        return () => {
            own.forEach((field, index) => {
                if (field.type !== 'file' && field.value !== held[index].value) field.value = held[index].value;
                if (field.checked !== held[index].checked) field.checked = held[index].checked;
            });
            this.value = this.first ?? (Array.isArray(now) ? [] : typeof now === 'string' ? '' : typeof now === 'boolean' ? false : null);
        };
    }

    get isOpen(): boolean {
        return this.opened;
    }

    open(): void {
        // Open already, a window comes to the front of the others.
        const el = this.opened && this.host.id ? document.getElementById(this.host.id) : null;
        if (el?.matches('.nk-window')) el.focus({ preventScroll: true });
        this.turn(true);
    }

    close(): void {
        this.turn(false);
    }

    toggle(): void {
        this.turn(!this.opened);
    }

    /** Changes options: `set({ minDate: '2026-01-01' })`. */
    set(options: Values): void {
        this.state.props = { ...this.state.props, ...options };
    }

    on(name: string, listener: (event: CustomEvent) => void): () => void {
        this.host.addEventListener(name, listener as EventListener);

        return () => this.host.removeEventListener(name, listener as EventListener);
    }

    /** The component's own methods: a chart's update(), an editor's focus(). */
    get methods(): Values {
        return (this.node?.component?.exposed ?? {}) as Values;
    }

    get canOpen(): boolean {
        return takes(this.component, 'open');
    }

    /** The element written is itself again, for the component to be drawn from it: with its class, that a tooltip took from its button. */
    rest(): HTMLElement {
        const { host } = this;
        this.el = host;
        this.node = null;
        this.settled = false;
        this.named = nameOf(host) === null;
        if (this.named) host.classList.add(this.name);

        return host;
    }

    wake(): void {
        if (this.named) this.host.classList.remove(this.name);
        this.named = false;
        if (this.host.id) byId.set(this.host.id, this);
    }
}

function handleOf(host: HTMLElement): Handle {
    return handles.get(host) ?? new Handle(host, nameOf(host)!);
}

/** Draws a handle and follows what changes in it. */
const Root = defineComponent({
    name: 'NeuraRoot',
    props: { handle: { type: Object, required: true } },
    setup: (props) => () => (props.handle as Handle).vnode(),
});

const drawnRoots = new Map<Handle, { container: object; element: () => Node | null; nodes: () => Node[] }>();

/** The nodes a component drew side by side, in order: one, or several when it has no element around them. */
function side(vnode: VNode): Node[] {
    if (vnode.component) return side(vnode.component.subTree);
    const inside = vnode.type === Fragment && Array.isArray(vnode.children) ? vnode.children.flatMap((child) => side(child as VNode)) : [];

    return [vnode.el as Node | null, ...inside, vnode.anchor as Node | null].filter((node): node is Node => node !== null);
}

/** Draws one component where its element is. */
function mountOne(host: HTMLElement, parent?: ComponentInternalInstance): void {
    const known = handles.get(host);
    if (!host.parentNode || refused.has(host) || (known && (known.el !== known.host || drawnRoots.has(known)))) return;
    const spot = document.createComment('');
    host.replaceWith(spot);
    const written = `<${host.localName} class="${host.className}">`;
    known?.wake();
    let drawn = false;
    let failure: unknown = null;
    const failed = (error: unknown) => {
        console.error(`[neura-kit] ${written}`, error);
        if (!drawn) failure ??= error;
    };
    try {
        drawAt(host, spot, contextFor(failed, parent));
    } catch (error) {
        failed(error);
    }
    drawn = true;
    // One that cannot be drawn is left as it was written, and the others are drawn.
    if (failure) {
        refused.add(host);
        letGo(handles.get(host));
        spot.parentNode!.insertBefore(host, spot);
    }
    spot.remove();
}

function drawAt(host: HTMLElement, spot: Comment, appContext: AppContext): void {
    const handle = handleOf(host);
    const vnode = h(Root, { handle });
    vnode.appContext = appContext;
    // Vue puts what it draws in a container: here, before the spot, among the page's own elements.
    const container = { insertBefore: (node: Node, before: Node | null) => (before?.parentNode ?? spot.parentNode)!.insertBefore(node, before ?? spot) };
    drawnRoots.set(handle, { container, element: () => vnode.el as Node | null, nodes: () => side(vnode) });
    render(vnode, container as unknown as HTMLElement);
}

function letGo(handle: Handle | undefined): void {
    const root = handle && drawnRoots.get(handle);
    if (!root) return;
    drawnRoots.delete(handle);
    // A page that empties an element detaches its children one by one: Vue goes from the first node to the last by their side.
    const nodes = root.nodes();
    if (nodes.length > 1 && !nodes[0].parentNode) document.createDocumentFragment().append(...nodes);
    render(null, root.container as unknown as HTMLElement);
    if (byId.get(handle.host.id) === handle) byId.delete(handle.host.id);
}

function mountIn(root: ParentNode, parent?: ComponentInternalInstance): void {
    for (const element of outermost(root)) mountOne(element as HTMLElement, parent);
}

/** Loads what the elements under a root need, then draws them. */
export async function mount(root: ParentNode = document): Promise<void> {
    const elements = root instanceof Element && nameOf(root) ? [root, ...root.querySelectorAll('[class]')] : Array.from(root.querySelectorAll('[class]'));
    const names = new Set(elements.map((element) => nameOf(element)).filter((name): name is string => name !== null));
    await Promise.all(
        Array.from(names).map(async (name) => {
            if (!modules.has(name)) modules.set(name, (await REGISTRY[name].load()) as Module);
        }),
    );
    if (root instanceof Element && nameOf(root)) mountOne(root as HTMLElement);
    else mountIn(root);
}

/** The component a page's element was written in, up to the one on the page itself. */
function top(handle: Handle): Handle {
    let found = handle;
    for (let host: Node | null = handle.host; host; host = host.parentNode) found = handles.get(host) ?? found;

    return found;
}

/** The components let go whose element the page may put back, by this element: the one each was written as. */
const gone = new WeakMap<Node, HTMLElement>();
let someGone = false;

/** Lets a component go, the element it was written as in its place: put back, alone or with what it is in, it is drawn again. */
function park(handle: Handle): void {
    const nodes = drawnRoots.get(handle)!.nodes();
    const { el } = handle;
    const place = nodes[0]?.parentNode ? document.createComment('') : null;
    if (place) nodes[0].parentNode!.insertBefore(place, nodes[0]);
    letGo(handle);
    const host = handle.rest();
    if (place) place.replaceWith(host);
    else if (nodes.length === 1 && el !== host) {
        gone.set(el, host);
        someGone = true;
    }
}

/** Takes away the components whose element has left the page. */
export function sweep(): void {
    for (const [handle, { element }] of drawnRoots) {
        const el = element();
        if (el?.isConnected) continue;
        // In a closed modal's content, however deep in the author's own elements: it comes back with it.
        let owner: Handle | undefined;
        for (let at: Node | null = el; at && !owner; at = at.parentNode) owner = owners.get(at);
        if (owner && drawnRoots.has(top(owner)) && top(owner) !== handle) continue;
        park(handle);
    }
}

/** What the page took away and puts back: the components it had are drawn there again. */
export function revive(root: Element): void {
    if (!someGone) return;

    for (const el of [root, ...root.querySelectorAll<HTMLElement>('*')]) {
        const host = gone.get(el);
        if (!host) continue;
        gone.delete(el);
        // The page may hold on to this element, to take it away again: the component goes in it.
        if (/^(div|span)$/.test(el.localName)) {
            for (const name of el.getAttributeNames()) el.removeAttribute(name);
            (el as HTMLElement).style.display = 'contents';
            el.replaceChildren(host);
        } else el.replaceWith(host);
    }
}

/** A form is set back: so are its components, once the browser has done its part. */
export function reset(event: Event): void {
    const form = event.target as Element;
    const back = Array.from(form.querySelectorAll('*'), (element) => handles.get(element)).map((handle, index, all) => (handle && all.indexOf(handle) === index ? handle.reset() : null));
    setTimeout(() => event.defaultPrevented || back.forEach((put) => put?.()));
}

/** The component of an element, of a selector or of an id. */
export function find(target: string | Element): Handle | null {
    if (typeof target !== 'string') return handles.get(target) ?? null;
    const id = /^#?([\w-]+)$/.exec(target)?.[1];
    if (id && byId.has(id)) return byId.get(id)!;
    if (id && waiting.has(id)) return handleOf(waiting.get(id)!);
    const element = id ? document.getElementById(id) : document.querySelector(target);

    return element ? (handles.get(element) ?? null) : null;
}

/** The nearest component above an element that opens and closes. */
export function above(element: Element): Handle | null {
    let owner: Handle | null = null;

    for (let at: Node | null = element; at; at = at.parentNode) {
        owner = owners.get(at) ?? null;
        if (!owner) continue;
        if (owner.canOpen) return owner;
        // A modal's footer: what is above it is where its own element was written.
        for (let host: Node | null = owner.host; host; host = host.parentNode) {
            const higher = handles.get(host) ?? null;
            if (higher && higher !== owner && higher.canOpen) return higher;
        }
    }

    return null;
}
