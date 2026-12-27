import { defineComponent, h, ref, useId, watch, type PropType } from 'vue';
import { componentDefault, roundedClass } from '@neura-kit/tokens';
import { TREE_PATHS, treeFileIcon, treeLabel, treeMachine, treeSize, treeVariant, type TreeItem, type TreeMoveDetail, type TreeSelectDetail } from '../../shared/src/tree';
import { useNeuraKit } from './provider';
import { cx } from './utils';

/**
 * <neura::tree> in Vue, drawn as its Blade view draws it and run as its Alpine script runs it
 * (shared/src/tree.ts): folders to open, rows to select, rows to drag before, after or into a
 * folder.
 */

const SVG = { class: 'w-full h-full', fill: 'none', stroke: 'currentColor', viewBox: '0 0 24 24' };
const LINE = { 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
const HIDDEN = { display: 'none' };

export const Tree = defineComponent({
    name: 'NeuraTree',
    inheritAttrs: false,
    props: {
        /** The rows: `id`, `type` ('folder', 'file' or 'document'), `name` or `label`, `icon` ('image', 'code'), `iconClass`, `badge`, `children`. */
        items: { type: Array as PropType<TreeItem[]>, default: () => [] },
        variant: { type: String, default: 'default' },
        size: { type: String, default: 'md' },
        /** A row clicked is selected. */
        selectable: { type: Boolean, default: false },
        /** Control (or Command) and a click add a row to the selection, or take it out. */
        multiSelect: { type: Boolean, default: false },
        showIcons: { type: Boolean, default: true },
        /** Every folder open at first. */
        expandAll: { type: Boolean, default: false },
        /** The folders only. */
        onlyFolders: { type: Boolean, default: false },
        /** The selection changed; also sent as a `tree:select` event from the row, as the Blade view does. */
        onSelect: { type: Function as PropType<(detail: TreeSelectDetail) => void>, default: undefined },
        /** A row dropped, with the items as they are now; also sent as a `tree:move` event from the row. */
        onMove: { type: Function as PropType<(detail: TreeMoveDetail) => void>, default: undefined },
    },
    setup(props, { attrs }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const id = `tree-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
        const machine = treeMachine(
            { items: props.items, selectable: props.selectable, multiSelect: props.multiSelect, expandAll: props.expandAll, onlyFolders: props.onlyFolders },
            {
                emit(name, detail, from) {
                    from?.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true, cancelable: true }));
                    if (name === 'tree:select') props.onSelect?.(detail as TreeSelectDetail);
                    else props.onMove?.(detail as TreeMoveDetail);
                },
            },
            () => version.value++,
        );
        // New items only when they are new: the same list given again keeps the tree as it is.
        let given = JSON.stringify(props.items);
        watch(
            () => props.items,
            (items) => {
                const text = JSON.stringify(items);
                if (text === given) return;
                given = text;
                machine.setItems(items);
            },
            { deep: true },
        );

        return () => {
            void version.value;
            Object.assign(machine, { selectable: props.selectable, multiSelect: props.multiSelect, onlyFolders: props.onlyFolders });
            const rounded = roundedClass(componentDefault('tree', 'rounded', kit.value.config) as never, kit.value.config);
            const sizes = treeSize(props.size);
            const look = treeVariant(props.variant, rounded);
            const drag = machine.drag;
            return h(
                'div',
                { 'data-nk-tree': '', id, ...attrs, class: cx('w-full select-none', attrs.class as string), role: 'tree', 'aria-label': kit.value.t('fileTree', undefined, 'File tree') },
                machine.rows().map((item) => {
                    const folder = item.type === 'folder';
                    const open = machine.isExpanded(item.id);
                    const selected = machine.isSelected(item.id);
                    const branch = folder && machine.hasChildren(item);
                    const file = treeFileIcon(item);
                    const at = (position: string) => drag.dropTarget === item.id && drag.dropPosition === position;
                    return h(
                        'div',
                        {
                            key: item.id,
                            class: cx(`relative ${sizes.padding} ${sizes.gap} ${look.item} flex items-center group cursor-pointer`, selected && look.selected, drag.dragging && drag.draggedId === item.id && 'opacity-40'),
                            style: { paddingLeft: `${(item.level ?? 0) * sizes.indent + 8}px` },
                            onClick: (event: MouseEvent) => machine.select(item, event, event.currentTarget as Element),
                            draggable: 'true',
                            onDragstart: (event: DragEvent) => machine.dragStart(event, item),
                            onDragend: () => machine.dragEnd(),
                            onDragover: (event: DragEvent) => machine.dragOver(event, item),
                            onDragleave: (event: DragEvent) => machine.dragLeave(event),
                            onDrop: (event: DragEvent) => machine.drop(event, item, event.currentTarget as Element),
                            role: 'treeitem',
                            'aria-level': (item.level ?? 0) + 1,
                            // A file's is empty, as Alpine binds the view's `undefined`.
                            'aria-expanded': folder ? String(open) : '',
                            'aria-selected': String(selected),
                        },
                        [
                            h('div', { class: 'absolute -top-px left-0 right-0 h-0.5 bg-primary-500 rounded-full', style: at('before') ? undefined : HIDDEN }),
                            h(
                                'button',
                                {
                                    class: cx(`${sizes.icon} ${look.chevron} shrink-0 flex items-center justify-center rounded transition-all duration-fast ease-standard`, open && 'rotate-90'),
                                    style: branch ? undefined : HIDDEN,
                                    onClick: (event: MouseEvent) => {
                                        event.stopPropagation();
                                        machine.toggle(item.id);
                                    },
                                    type: 'button',
                                    'aria-label': open ? 'Collapse' : 'Expand',
                                },
                                [h('svg', SVG, [h('path', { ...LINE, 'stroke-width': '2.5', d: TREE_PATHS.chevron })])],
                            ),
                            h('div', { class: `${sizes.icon} shrink-0`, style: branch ? HIDDEN : undefined }),
                            props.showIcons
                                ? h(
                                      'div',
                                      { class: cx(`${sizes.icon} shrink-0 text-fg-muted`, item.iconClass) },
                                      folder
                                          ? [
                                                h('svg', SVG, [
                                                    h('path', { style: open ? HIDDEN : undefined, ...LINE, 'stroke-width': '2', d: TREE_PATHS.folder }),
                                                    h('path', { style: open ? undefined : HIDDEN, ...LINE, 'stroke-width': '2', d: TREE_PATHS.folderOpen }),
                                                ]),
                                            ]
                                          : file
                                            ? [h('svg', SVG, [h('path', { ...LINE, 'stroke-width': '2', d: file })])]
                                            : [],
                                  )
                                : null,
                            h('span', { class: cx(`${sizes.text} truncate font-medium text-fg-secondary`, selected && 'text-fg') }, treeLabel(item)),
                            item.badge ? h('span', { class: 'ml-auto text-xs px-1.5 py-0.5 rounded-md bg-surface-inset text-fg-secondary font-medium' }, String(item.badge)) : null,
                            h('div', { class: `ml-auto opacity-0 group-hover:opacity-100 ${sizes.icon} text-neutral-400 cursor-grab active:cursor-grabbing transition-opacity` }, [
                                h('svg', SVG, [h('path', { ...LINE, 'stroke-width': '2', d: TREE_PATHS.handle })]),
                            ]),
                            h('div', { class: 'absolute -bottom-px left-0 right-0 h-0.5 bg-primary-500 rounded-full', style: at('after') ? undefined : HIDDEN }),
                            h('div', { class: `absolute inset-0 bg-primary-500/10 border-2 border-primary-500 border-dashed ${rounded} pointer-events-none`, style: at('inside') ? undefined : HIDDEN }),
                        ],
                    );
                }),
            );
        };
    },
});
