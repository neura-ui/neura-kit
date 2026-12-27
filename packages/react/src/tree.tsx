import { forwardRef, useId, useReducer, useRef, useState, type HTMLAttributes } from 'react';
import { componentDefault, roundedClass } from '@neura-kit/tokens';
import { TREE_PATHS, treeFileIcon, treeLabel, treeMachine, treeSize, treeVariant, type TreeItem, type TreeMoveDetail, type TreeSelectDetail } from '../../shared/src/tree';
import { cx } from '../../shared/src/utils';
import { useNeuraKit } from './provider';
import { useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::tree> in React, drawn as its Blade view draws it and run as its Alpine script runs
 * it (shared/src/tree.ts): folders to open, rows to select, rows to drag before, after or
 * into a folder.
 */

export type { TreeItem, TreeMoveDetail, TreeSelectDetail };

export interface TreeProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onSelect'> {
    /** The rows: `id`, `type` ('folder', 'file' or 'document'), `name` or `label`, `icon` ('image', 'code'), `iconClass`, `badge`, `children`. */
    items?: TreeItem[];
    variant?: 'default' | 'ghost' | 'bordered' | (string & {});
    size?: 'sm' | 'md' | 'lg' | (string & {});
    /** A row clicked is selected. */
    selectable?: boolean;
    /** Control (or Command) and a click add a row to the selection, or take it out. */
    multiSelect?: boolean;
    showIcons?: boolean;
    /** Every folder open at first. */
    expandAll?: boolean;
    /** The folders only. */
    onlyFolders?: boolean;
    /** The selection changed; also sent as a `tree:select` event from the row, as the Blade view does. */
    onSelect?: (detail: TreeSelectDetail) => void;
    /** A row dropped, with the items as they are now; also sent as a `tree:move` event from the row. */
    onMove?: (detail: TreeMoveDetail) => void;
}

const SVG = { className: 'w-full h-full', fill: 'none', stroke: 'currentColor', viewBox: '0 0 24 24' } as const;
const LINE = { strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const HIDDEN = { display: 'none' } as const;

export const Tree = forwardRef<HTMLDivElement, TreeProps>(function Tree(
    { items = [], variant = 'default', size = 'md', selectable = false, multiSelect = false, showIcons = true, expandAll = false, onlyFolders = false, onSelect, onMove, className, ...rest },
    ref,
) {
    const { config, t } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const live = useRef(false);
    const handlers = useRef({ onSelect, onMove });
    handlers.current = { onSelect, onMove };
    const id = `tree-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
    const [machine] = useState(() =>
        treeMachine(
            { items, selectable, multiSelect, expandAll, onlyFolders },
            {
                emit(name, detail, from) {
                    from?.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true, cancelable: true }));
                    if (name === 'tree:select') handlers.current.onSelect?.(detail as TreeSelectDetail);
                    else handlers.current.onMove?.(detail as TreeMoveDetail);
                },
            },
            () => live.current && redraw(),
        ),
    );
    Object.assign(machine, { selectable: Boolean(selectable), multiSelect: Boolean(multiSelect), onlyFolders: Boolean(onlyFolders) });
    // New items only when they are new: the same list drawn again (a literal, the default) keeps the tree as it is.
    const given = useRef(JSON.stringify(items));
    useIsomorphicLayoutEffect(() => {
        live.current = true;
        return () => {
            live.current = false;
        };
    }, []);
    useIsomorphicLayoutEffect(() => {
        const text = JSON.stringify(items);
        if (given.current === text) return;
        given.current = text;
        machine.setItems(items);
    }, [items]);

    const rounded = roundedClass(componentDefault('tree', 'rounded', config) as never, config);
    const sizes = treeSize(size);
    const look = treeVariant(variant, rounded);
    const drag = machine.drag;

    return (
        <div data-nk-tree="" id={id} {...rest} ref={ref} className={cx('w-full select-none', className)} role="tree" aria-label={t('fileTree', undefined, 'File tree')}>
            {machine.rows().map((item) => {
                const folder = item.type === 'folder';
                const open = machine.isExpanded(item.id);
                const selected = machine.isSelected(item.id);
                const branch = folder && machine.hasChildren(item);
                const file = treeFileIcon(item);
                const at = (position: string) => drag.dropTarget === item.id && drag.dropPosition === position;
                return (
                    <div
                        key={item.id}
                        className={cx(`relative ${sizes.padding} ${sizes.gap} ${look.item} flex items-center group cursor-pointer`, selected && look.selected, drag.dragging && drag.draggedId === item.id && 'opacity-40')}
                        style={{ paddingLeft: `${(item.level ?? 0) * sizes.indent + 8}px` }}
                        onClick={(event) => machine.select(item, event, event.currentTarget)}
                        draggable="true"
                        onDragStart={(event) => machine.dragStart(event, item)}
                        onDragEnd={() => machine.dragEnd()}
                        onDragOver={(event) => machine.dragOver(event, item)}
                        onDragLeave={(event) => machine.dragLeave(event)}
                        onDrop={(event) => machine.drop(event, item, event.currentTarget)}
                        role="treeitem"
                        aria-level={(item.level ?? 0) + 1}
                        // A file's is empty, as Alpine binds the view's `undefined`.
                        aria-expanded={folder ? open : ('' as unknown as boolean)}
                        aria-selected={selected}
                    >
                        <div className="absolute -top-px left-0 right-0 h-0.5 bg-primary-500 rounded-full" style={at('before') ? undefined : HIDDEN} />
                        <button
                            className={cx(`${sizes.icon} ${look.chevron} shrink-0 flex items-center justify-center rounded transition-all duration-fast ease-standard`, open && 'rotate-90')}
                            style={branch ? undefined : HIDDEN}
                            onClick={(event) => {
                                event.stopPropagation();
                                machine.toggle(item.id);
                            }}
                            type="button"
                            aria-label={open ? 'Collapse' : 'Expand'}
                        >
                            <svg {...SVG}>
                                <path {...LINE} strokeWidth="2.5" d={TREE_PATHS.chevron} />
                            </svg>
                        </button>
                        <div className={`${sizes.icon} shrink-0`} style={branch ? HIDDEN : undefined} />

                        {showIcons ? (
                            <div className={cx(`${sizes.icon} shrink-0 text-fg-muted`, item.iconClass)}>
                                {folder ? (
                                    <svg {...SVG}>
                                        <path style={open ? HIDDEN : undefined} {...LINE} strokeWidth="2" d={TREE_PATHS.folder} />
                                        <path style={open ? undefined : HIDDEN} {...LINE} strokeWidth="2" d={TREE_PATHS.folderOpen} />
                                    </svg>
                                ) : file ? (
                                    <svg {...SVG}>
                                        <path {...LINE} strokeWidth="2" d={file} />
                                    </svg>
                                ) : null}
                            </div>
                        ) : null}

                        <span className={cx(`${sizes.text} truncate font-medium text-fg-secondary`, selected && 'text-fg')}>{treeLabel(item)}</span>

                        {item.badge ? <span className="ml-auto text-xs px-1.5 py-0.5 rounded-md bg-surface-inset text-fg-secondary font-medium">{String(item.badge)}</span> : null}

                        <div className={`ml-auto opacity-0 group-hover:opacity-100 ${sizes.icon} text-neutral-400 cursor-grab active:cursor-grabbing transition-opacity`}>
                            <svg {...SVG}>
                                <path {...LINE} strokeWidth="2" d={TREE_PATHS.handle} />
                            </svg>
                        </div>

                        <div className="absolute -bottom-px left-0 right-0 h-0.5 bg-primary-500 rounded-full" style={at('after') ? undefined : HIDDEN} />
                        <div className={`absolute inset-0 bg-primary-500/10 border-2 border-primary-500 border-dashed ${rounded} pointer-events-none`} style={at('inside') ? undefined : HIDDEN} />
                    </div>
                );
            })}
        </div>
    );
});
