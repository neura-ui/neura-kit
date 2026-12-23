/**
 * <neura::tree>, for the component packages: what the view (packages/laravel/resources/views/neura/tree)
 * works out in PHP, and its Alpine script (packages/laravel/resources/js/features/data/tree.ts), step for step,
 * outside Alpine. The strings are the view's own, in English ("File tree", "Collapse",
 * "Expand"), as it writes them.
 *
 * Where the components part from the view, on purpose:
 * - a code file and a plain file have their icons (the view nests an `x-if` in an `x-if`, which
 *   Alpine draws only for the first: the image icon);
 * - a folder is not dropped into one of its own branches (the view takes it out of the tree,
 *   then finds no place to put it back: the folder and what it holds are gone);
 * - with `onlyFolders`, a folder moved keeps its files (the view moves the copy it shows, which
 *   holds its folders only);
 * - the app hears a drop once, from `onMove` and the `tree:move` event (the view, given a
 *   `wireModel`, sends the items to Livewire three times: its `init()` runs twice, each one
 *   watching the items, besides the call the drop makes);
 * - an `id` given is the tree's (the view writes its random one first, so a given one is lost);
 * - new `items` reach the tree (the view takes them once).
 */

export interface TreeItem {
    id: string;
    type: string;
    name?: string;
    label?: string;
    icon?: string;
    iconClass?: string;
    badge?: string | number;
    children?: TreeItem[];
    level?: number;
    [key: string]: unknown;
}

export type TreeDropPosition = 'before' | 'after' | 'inside';

export interface TreeSelectDetail {
    selected: string[];
    item: TreeItem;
}

export interface TreeMoveDetail {
    item: TreeItem;
    target: TreeItem;
    position: TreeDropPosition | null;
    items: TreeItem[];
}

/** The view's sizes; any other is md. */
export function treeSize(size: unknown) {
    switch (size) {
        case 'sm':
            return { text: 'text-xs', icon: 'size-3.5', padding: 'px-1.5 py-0.5', gap: 'gap-1.5', indent: 12 };
        case 'lg':
            return { text: 'text-base', icon: 'size-5', padding: 'px-2.5 py-1.5', gap: 'gap-2.5', indent: 20 };
        default:
            return { text: 'text-sm', icon: 'size-4', padding: 'px-2 py-1', gap: 'gap-2', indent: 16 };
    }
}

/** The view's variants; any other is default. */
export function treeVariant(variant: unknown, rounded: string) {
    switch (variant) {
        case 'ghost':
            return { item: 'hover:bg-hover transition-colors', selected: 'bg-active text-fg font-medium', chevron: 'text-fg-disabled hover:text-fg-secondary' };
        case 'bordered':
            return {
                item: 'hover:bg-hover border-l-2 border-transparent hover:border-edge-hover transition-all',
                selected: 'bg-active !border-neutral-900 dark:!border-neutral-100 text-fg',
                chevron: 'text-fg-disabled hover:text-fg-secondary',
            };
        default:
            return { item: `hover:bg-hover ${rounded} transition-colors`, selected: 'bg-active text-fg', chevron: 'text-fg-disabled hover:text-fg-secondary' };
    }
}

export const TREE_PATHS = {
    chevron: 'M9 5l7 7-7 7',
    folder: 'M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z',
    folderOpen: 'M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z',
    image: 'M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z',
    code: 'M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4',
    file: 'M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z',
    handle: 'M4 8h16M4 16h16',
} as const;

/** A file's icon: image, code, or a plain file; none for a folder or another type. */
export function treeFileIcon(item: TreeItem): string | null {
    if (item.type !== 'file' && item.type !== 'document') return null;
    if (item.icon === 'image') return TREE_PATHS.image;
    if (item.icon === 'code') return TREE_PATHS.code;
    return TREE_PATHS.file;
}

/** x-text="item.label || item.name": nothing written for no name. */
export function treeLabel(item: TreeItem): string {
    const text = item.label || item.name;
    return text === undefined || text === null ? '' : String(text);
}

const clone = <T>(value: T): T => (value === undefined ? value : JSON.parse(JSON.stringify(value)));

export interface TreeHost {
    emit(name: 'tree:select' | 'tree:move', detail: TreeSelectDetail | TreeMoveDetail, from: Element | null): void;
}

export interface TreeConfig {
    items?: TreeItem[];
    selectable?: boolean;
    multiSelect?: boolean;
    expandAll?: boolean;
    onlyFolders?: boolean;
}

interface DragLike {
    currentTarget: EventTarget | null;
    clientY: number;
    relatedTarget?: EventTarget | null;
    dataTransfer?: DataTransfer | null;
    preventDefault(): void;
}

/** neuraTree. `notify` asks for a drawing. */
export function treeMachine(config: TreeConfig, host: TreeHost, notify: () => void) {
    const m = {
        items: (clone(config.items) || []) as TreeItem[],
        selectable: Boolean(config.selectable),
        multiSelect: Boolean(config.multiSelect),
        onlyFolders: Boolean(config.onlyFolders),
        expanded: new Set<string>(),
        selected: new Set<string>(),
        drag: {
            dragging: false,
            draggedId: null as string | null,
            draggedItem: null as TreeItem | null,
            dropTarget: null as string | null,
            dropPosition: null as TreeDropPosition | null,
        },

        rows(): TreeItem[] {
            return m.flatten(m.onlyFolders ? m.foldersOnly(m.items) : m.items, 0);
        },

        foldersOnly(items: TreeItem[]): TreeItem[] {
            return items.filter((item) => item.type === 'folder').map((item) => ({ ...item, children: item.children ? m.foldersOnly(item.children) : [] }));
        },

        flatten(items: TreeItem[], level: number): TreeItem[] {
            let result: TreeItem[] = [];
            for (const item of items) {
                result.push({ ...item, level });
                if (item.type === 'folder' && m.isExpanded(item.id) && item.children?.length) result = result.concat(m.flatten(item.children, level + 1));
            }
            return result;
        },

        openAll(items: TreeItem[]): void {
            items.forEach((item) => {
                if (item.type === 'folder' && item.children && item.children.length > 0) {
                    m.expanded.add(item.id);
                    m.openAll(item.children);
                }
            });
        },

        isExpanded: (id: string) => m.expanded.has(id),
        isSelected: (id: string) => m.selected.has(id),
        hasChildren: (item: TreeItem) => item.children !== undefined && item.children !== null && item.children.length > 0,

        toggle(id: string): void {
            if (m.expanded.has(id)) m.expanded.delete(id);
            else m.expanded.add(id);
            notify();
        },

        select(item: TreeItem, event: { ctrlKey?: boolean; metaKey?: boolean }, from: Element | null): void {
            if (!m.selectable) return;
            if (m.multiSelect && (event.ctrlKey || event.metaKey)) {
                if (m.selected.has(item.id)) m.selected.delete(item.id);
                else m.selected.add(item.id);
            } else {
                m.selected = new Set([item.id]);
            }
            notify();
            host.emit('tree:select', { selected: Array.from(m.selected), item }, from);
        },

        find(items: TreeItem[], id: string): TreeItem | null {
            for (const item of items) {
                if (item.id === id) return item;
                if (item.children) {
                    const found = m.find(item.children, id);
                    if (found) return found;
                }
            }
            return null;
        },

        /** The item dragged holds `id` in one of its branches. */
        holds(id: string): boolean {
            const dragged = m.drag.draggedId === null ? null : m.find(m.items, m.drag.draggedId);
            return Boolean(dragged?.children && m.find(dragged.children, id));
        },

        dragStart(event: { dataTransfer?: DataTransfer | null }, item: TreeItem): void {
            m.drag.dragging = true;
            m.drag.draggedId = item.id;
            m.drag.draggedItem = item;
            if (event.dataTransfer) {
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', item.id);
            }
            notify();
        },

        dragEnd(): void {
            m.drag.dragging = false;
            m.drag.draggedId = null;
            m.drag.draggedItem = null;
            m.drag.dropTarget = null;
            m.drag.dropPosition = null;
            notify();
        },

        dragOver(event: DragLike, item: TreeItem): void {
            if (!m.drag.dragging || m.drag.draggedId === item.id || m.holds(item.id)) return;
            event.preventDefault();
            if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
            const rect = (event.currentTarget as Element).getBoundingClientRect();
            const y = event.clientY - rect.top;
            const height = rect.height;
            if (item.type === 'folder') m.drag.dropPosition = y < height * 0.25 ? 'before' : y > height * 0.75 ? 'after' : 'inside';
            else m.drag.dropPosition = y < height / 2 ? 'before' : 'after';
            m.drag.dropTarget = item.id;
            notify();
        },

        dragLeave(event: DragLike): void {
            const target = event.currentTarget as Element;
            if (!target.contains(event.relatedTarget as Node | null)) {
                m.drag.dropTarget = null;
                m.drag.dropPosition = null;
                notify();
            }
        },

        drop(event: DragLike, target: TreeItem, from: Element | null): TreeMoveDetail | null {
            event.preventDefault();
            const shown = m.drag.draggedItem;
            if (!shown || m.drag.draggedId === target.id || m.holds(target.id)) return null;
            // The item itself, with its files where only its folders are shown.
            const dragged = { ...(m.find(m.items, shown.id) ?? shown), level: shown.level };
            const position = m.drag.dropPosition;
            m.remove(m.items, dragged.id);
            if (position === 'inside' && target.type === 'folder') {
                const folder = m.find(m.items, target.id);
                if (folder) {
                    if (!folder.children) folder.children = [];
                    folder.children.unshift(dragged);
                    m.expanded.add(target.id);
                }
            } else {
                m.insert(m.items, target.id, dragged, position);
            }
            const detail = { item: dragged, target, position, items: m.items };
            host.emit('tree:move', detail, from);
            m.dragEnd();
            return detail;
        },

        remove(items: TreeItem[], id: string): boolean {
            for (let i = 0; i < items.length; i++) {
                if (items[i].id === id) {
                    items.splice(i, 1);
                    return true;
                }
                const children = items[i].children;
                if (children && m.remove(children, id)) return true;
            }
            return false;
        },

        insert(items: TreeItem[], targetId: string, item: TreeItem, position: string | null): boolean {
            for (let i = 0; i < items.length; i++) {
                if (items[i].id === targetId) {
                    items.splice(position === 'before' ? i : i + 1, 0, item);
                    return true;
                }
                const children = items[i].children;
                if (children && m.insert(children, targetId, item, position)) return true;
            }
            return false;
        },

        /** New items from the app: the folders open and the rows selected stay, by id. */
        setItems(items: TreeItem[] | undefined): void {
            m.items = (clone(items) || []) as TreeItem[];
            notify();
        },
    };

    if (config.expandAll) m.openAll(m.items);
    return m;
}

export type TreeMachine = ReturnType<typeof treeMachine>;
