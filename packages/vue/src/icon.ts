import { cloneVNode, h, isVNode, mergeProps, normalizeClass, type Component, type FunctionalComponent, type VNode } from 'vue';
import { isBlank, visible } from './utils';

/** An icon prop: a component, a vnode or text. */
export type Icon = Component | VNode | string;

type Mark = Record<string, unknown>;

const classes = (value: unknown) => normalizeClass(value).split(' ').filter(Boolean);

/** Whether a function wrote the marks it was given on what it draws (Lucide's do): a second time would double its classes. */
function handedOn(props: Mark | null, mark: Mark): boolean {
    const drawn = classes(props?.class);

    return Object.entries(mark).every(([name, value]) => (name === 'class' ? classes(value).every((one) => drawn.includes(one)) : props?.[name] === value));
}

/** What a function draws, with every mark written on it. */
const Drawn: FunctionalComponent<{ icon: FunctionalComponent; mark: Mark }> = ({ icon, mark }, { slots }) => {
    const node = icon(mark, { attrs: mark, slots, emit: () => undefined }) as VNode;

    return isVNode(node) && !handedOn(node.props, mark) ? cloneVNode(node, mark) : node;
};
Drawn.props = ['icon', 'mark'];

/** A function that declares no props (Heroicons' icons): Vue hands it a class, a style and listeners, nothing else. */
const bare = (type: unknown): type is FunctionalComponent => typeof type === 'function' && !(type as FunctionalComponent).props;

/**
 * An icon with its marks. The styles place some icons by their data-slot (a field's
 * `left-icon`), which a function without props would lose: it is written on what it draws.
 */
export function markIcon(icon: Component | VNode, mark: Mark): VNode {
    if (!isVNode(icon)) return bare(icon) ? h(Drawn, { icon, mark }) : h(icon, mark);
    if (!bare(icon.type)) return cloneVNode(icon, mark);

    const { key, ...props } = icon.props ?? {};

    return h(Drawn as Component, { key, icon: icon.type, mark: mergeProps(props, mark) }, icon.children as never);
}

/** Whether an icon says its own size, or is an element that is no icon. */
function hasSize(icon: Component | VNode): boolean {
    if (!isVNode(icon)) return false;
    const { width, height, size } = icon.props ?? {};

    return (width ?? height ?? size) !== undefined || (typeof icon.type === 'string' && icon.type !== 'svg');
}

/** An icon with this width and height, unless it says its own. */
export function sizedIcon(icon: Icon, natural: number): Icon {
    if (typeof icon === 'string' || hasSize(icon)) return icon;
    const size = { width: natural, height: natural };

    return isVNode(icon) ? cloneVNode(icon, size) : h(icon, size);
}

/**
 * An icon from any set, marked as Blade marks <neura::icon> inside a component: its classes
 * (the size Blade gives it) and its data-slot. A slot's single element or a vnode gets them
 * itself; text or several nodes are wrapped in a <span>. Null when there is none. `natural`
 * is for the places where those classes hold no size: the width and height of an icon that
 * says nothing of its own (naturalIconSize).
 */
export function iconNode(prop: Icon | undefined | null, nodes: VNode[] | undefined, iconClass: string, name: string, natural?: number): VNode | null {
    const mark = { class: iconClass, 'data-slot': name };
    const sized = (icon: Component | VNode): Mark => (natural === undefined || hasSize(icon) ? mark : { ...mark, width: natural, height: natural });
    if (nodes && !isBlank(nodes)) {
        const shown = visible(nodes);
        if (shown.length === 1 && typeof shown[0].type !== 'symbol') return markIcon(shown[0], sized(shown[0]));
        return h('span', mark, nodes);
    }
    if (prop === null || prop === undefined || prop === '') return null;
    if (typeof prop === 'string') return h('span', mark, prop);

    return markIcon(prop, sized(prop));
}

/** An icon of the app's, marked as <neura::icon> marks one: its data-slot, no class of its own. */
export function slottedIcon(icon: Icon | undefined | null, nodes?: VNode[]): VNode | null {
    if (nodes && !isBlank(nodes)) return nodes.length === 1 && typeof nodes[0].type !== 'symbol' ? markIcon(nodes[0], { 'data-slot': 'icon' }) : h('span', { 'data-slot': 'icon' }, nodes);
    if (icon === undefined || icon === null || icon === '') return null;
    if (typeof icon === 'string') return h('span', { 'data-slot': 'icon' }, icon);

    return markIcon(icon, { 'data-slot': 'icon' });
}
