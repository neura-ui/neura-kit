import { onAlpineInit } from '../../runtime/alpine';
import { watchLive, withLive } from '../ai/live';
/**
 * NeuraKit Tree Component
 * 
 * A tree view component with folder/file hierarchy, drag & drop support,
 * and Livewire integration.
 */

interface TreeItem {
    id: string;
    type: 'folder' | 'file' | 'document';
    name?: string;
    label?: string;
    icon?: string;
    iconClass?: string;
    badge?: string;
    children?: TreeItem[];
    level?: number;
}

interface TreeConfig {
    items: TreeItem[];
    selectable: boolean;
    multiSelect: boolean;
    expandAll: boolean;
    onlyFolders: boolean;
    indent: number;
    wireModel: string | null;
    /** wire:model.live: each move sends a request. Not said (a view published before it): it does too. */
    wireLive?: boolean;
}

interface DragState {
    dragging: boolean;
    draggedId: string | null;
    draggedItem: TreeItem | null;
    dropTarget: string | null;
    dropPosition: 'before' | 'after' | 'inside' | null;
}

// Ensure we only register once, and only in browser environment
if (typeof window !== 'undefined') {
    const NK_TREE_BOOT = (window as any).__NK_TREE_BOOT__ ??= { booted: false };

    if (!NK_TREE_BOOT.booted) {
        NK_TREE_BOOT.booted = true;

        onAlpineInit(() => {
            (window as any).Alpine.data('neuraTree', function (this: unknown, given: TreeConfig) {
            // The view's items come in the root's data-live, which a new render rewrites.
            const config = withLive(given, this);
            let unwatch = () => {};

            return {
            items: config.items || [],
            selectable: config.selectable || false,
            multiSelect: config.multiSelect || false,
            expandAll: config.expandAll || false,
            onlyFolders: config.onlyFolders || false,
            indent: config.indent || 16,
            wireModel: config.wireModel || null,
            wireLive: config.wireLive ?? true,
            
            expanded: new Set<string>(),
            selected: new Set<string>(),
            
            dragState: {
                dragging: false,
                draggedId: null,
                draggedItem: null,
                dropTarget: null,
                dropPosition: null,
            } as DragState,

            init() {
                if (this.expandAll) {
                    this.expandAllFolders(this.items);
                }

                // New items keep the folders open and the rows selected, by id.
                unwatch();
                unwatch = watchLive((this as any).$el, { list: 'items', with: () => ({}) }, (next) => {
                    this.items = (next.items as TreeItem[]) || [];
                });
            },

            destroy() {
                unwatch();
            },

            get visibleItems(): TreeItem[] {
                let items = this.onlyFolders 
                    ? this.filterFoldersOnly(this.items) 
                    : this.items;
                return this.flattenTree(items, 0);
            },

            filterFoldersOnly(items: TreeItem[]): TreeItem[] {
                return items
                    .filter(item => item.type === 'folder')
                    .map(item => ({
                        ...item,
                        children: item.children ? this.filterFoldersOnly(item.children) : []
                    }));
            },

            flattenTree(items: TreeItem[], level: number): TreeItem[] {
                let result: TreeItem[] = [];
                for (const item of items) {
                    result.push({ ...item, level });
                    if (item.type === 'folder' && this.isExpanded(item.id) && item.children?.length) {
                        result = result.concat(this.flattenTree(item.children, level + 1));
                    }
                }
                return result;
            },

            expandAllFolders(items: TreeItem[]) {
                items.forEach(item => {
                    if (item.type === 'folder' && item.children && item.children.length > 0) {
                        this.expanded.add(item.id);
                        this.expandAllFolders(item.children);
                    }
                });
            },

            isExpanded(id: string): boolean {
                return this.expanded.has(id);
            },

            toggleExpand(id: string) {
                if (this.expanded.has(id)) {
                    this.expanded.delete(id);
                } else {
                    this.expanded.add(id);
                }
                this.expanded = new Set(this.expanded);
            },

            /** A file's icon; none for a folder or another type. */
            fileIcon(item: TreeItem): 'image' | 'code' | 'file' | null {
                if (item.type !== 'file' && item.type !== 'document') return null;
                return item.icon === 'image' || item.icon === 'code' ? item.icon : 'file';
            },

            hasChildren(item: TreeItem): boolean {
                return item.children !== undefined && item.children.length > 0;
            },

            isSelected(id: string): boolean {
                return this.selected.has(id);
            },

            handleSelect(item: TreeItem, event: MouseEvent) {
                if (!this.selectable) return;

                if (this.multiSelect && (event.ctrlKey || event.metaKey)) {
                    if (this.selected.has(item.id)) {
                        this.selected.delete(item.id);
                    } else {
                        this.selected.add(item.id);
                    }
                } else {
                    this.selected = new Set([item.id]);
                }
                
                (this as any).$dispatch('tree:select', {
                    selected: Array.from(this.selected),
                    item: item
                });
            },

            /** The item dragged holds `id` in one of its branches. */
            draggedHolds(id: string): boolean {
                const dragged = this.dragState.draggedId === null ? null : this.findItemInTree(this.items, this.dragState.draggedId);
                return Boolean(dragged?.children && this.findItemInTree(dragged.children, id));
            },

            // Drag and Drop with visual feedback
            handleDragStart(event: DragEvent, item: TreeItem) {
                this.dragState.dragging = true;
                this.dragState.draggedId = item.id;
                this.dragState.draggedItem = item;
                
                if (event.dataTransfer) {
                    event.dataTransfer.effectAllowed = 'move';
                    event.dataTransfer.setData('text/plain', item.id);
                }
            },

            handleDragEnd(_event: DragEvent) {
                this.dragState.dragging = false;
                this.dragState.draggedId = null;
                this.dragState.draggedItem = null;
                this.dragState.dropTarget = null;
                this.dragState.dropPosition = null;
            },

            handleDragOver(event: DragEvent, item: TreeItem) {
                if (!this.dragState.dragging || this.dragState.draggedId === item.id || this.draggedHolds(item.id)) return;
                
                event.preventDefault();
                if (event.dataTransfer) {
                    event.dataTransfer.dropEffect = 'move';
                }
                
                const target = event.currentTarget as HTMLElement;
                const rect = target.getBoundingClientRect();
                const y = event.clientY - rect.top;
                const height = rect.height;
                
                // Determine drop position
                if (item.type === 'folder') {
                    if (y < height * 0.25) {
                        this.dragState.dropPosition = 'before';
                    } else if (y > height * 0.75) {
                        this.dragState.dropPosition = 'after';
                    } else {
                        this.dragState.dropPosition = 'inside';
                    }
                } else {
                    this.dragState.dropPosition = y < height / 2 ? 'before' : 'after';
                }
                
                this.dragState.dropTarget = item.id;
            },

            handleDragLeave(event: DragEvent) {
                const target = event.currentTarget as HTMLElement;
                // Only clear if leaving the component
                if (!target.contains(event.relatedTarget as Node)) {
                    this.dragState.dropTarget = null;
                    this.dragState.dropPosition = null;
                }
            },

            handleDrop(event: DragEvent, targetItem: TreeItem) {
                event.preventDefault();
                
                const shown = this.dragState.draggedItem;
                if (!shown || this.dragState.draggedId === targetItem.id || this.draggedHolds(targetItem.id)) {
                    return;
                }

                // The item itself, with its files where only its folders are shown.
                const draggedItem: TreeItem = { ...(this.findItemInTree(this.items, shown.id) ?? shown), level: shown.level };
                const position = this.dragState.dropPosition;

                // Remove from old position
                this.removeItemFromTree(this.items, draggedItem.id);

                // Insert at new position
                if (position === 'inside' && targetItem.type === 'folder') {
                    const target = this.findItemInTree(this.items, targetItem.id);
                    if (target) {
                        if (!target.children) target.children = [];
                        target.children.unshift(draggedItem);
                        this.expanded.add(targetItem.id);
                    }
                } else {
                    this.insertItemRelative(this.items, targetItem.id, draggedItem, position);
                }

                // Sync with Livewire if needed
                this.syncToLivewire();

                // Dispatch event
                (this as any).$dispatch('tree:move', {
                    item: draggedItem,
                    target: targetItem,
                    position: position,
                    items: this.items
                });

                // Reset drag state
                this.handleDragEnd(event);
            },

            findItemInTree(items: TreeItem[], id: string): TreeItem | null {
                for (const item of items) {
                    if (item.id === id) return item;
                    if (item.children) {
                        const found = this.findItemInTree(item.children, id);
                        if (found) return found;
                    }
                }
                return null;
            },

            removeItemFromTree(items: TreeItem[], id: string): boolean {
                for (let i = 0; i < items.length; i++) {
                    if (items[i].id === id) {
                        items.splice(i, 1);
                        return true;
                    }
                    const children = items[i].children;
                    if (children && this.removeItemFromTree(children, id)) {
                        return true;
                    }
                }
                return false;
            },

            insertItemRelative(items: TreeItem[], targetId: string, newItem: TreeItem, position: string | null): boolean {
                for (let i = 0; i < items.length; i++) {
                    if (items[i].id === targetId) {
                        const index = position === 'before' ? i : i + 1;
                        items.splice(index, 0, newItem);
                        return true;
                    }
                    const children = items[i].children;
                    if (children && this.insertItemRelative(children, targetId, newItem, position)) {
                        return true;
                    }
                }
                return false;
            },

            syncToLivewire() {
                if (this.wireModel && (this as any).$wire) {
                    (this as any).$wire.set(this.wireModel, JSON.parse(JSON.stringify(this.items)), this.wireLive);
                }
            },
            };
            });
        });
    }
}

export {};
