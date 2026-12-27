import { Comment, Fragment, onBeforeUnmount, onMounted, Text, type Ref, type VNode } from 'vue';
import { onFormReset } from '../../laravel/resources/js/shared/form-reset';

export { canUseDOM, cx, own, prefersReducedMotion, trimChars } from '../../shared/src/utils';

/** Its form set back: `fn` puts in the field what is posted for it. */
export function useFormReset(field: Ref<Element | null>, fn: () => void): void {
    let off = () => {};
    onMounted(() => (off = onFormReset(() => field.value, fn)));
    onBeforeUnmount(() => off());
}

/** Nothing to show: no nodes, or only comments (a false v-if) and blank text. */
export function isBlank(nodes: VNode[] | undefined): boolean {
    return (nodes ?? []).every((node) => {
        if (node.type === Comment) return true;
        if (node.type === Text) return String(node.children ?? '').trim() === '';
        if (node.type === Fragment) return isBlank(node.children as VNode[]);
        return false;
    });
}

/** The nodes that are not comments or blank text. */
export function visible(nodes: VNode[] | undefined): VNode[] {
    return (nodes ?? []).flatMap((node) => {
        if (node.type === Fragment) return visible(node.children as VNode[]);
        return isBlank([node]) ? [] : [node];
    });
}

/** A slot's nodes when it renders something, else the prop of the same name. */
export function orProp<T>(nodes: VNode[] | undefined, prop: T): VNode[] | T {
    return nodes && !isBlank(nodes) ? nodes : prop;
}

/** A useId() as an id without the characters a selector would need to escape. */
export const safeId = (id: string) => id.replace(/[^a-zA-Z0-9_]/g, '');
