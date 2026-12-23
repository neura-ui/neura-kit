import {
    createContext, forwardRef, useContext, useEffect, useId, useRef, useState,
    type CSSProperties, type HTMLAttributes, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode, type RefObject, type SyntheticEvent,
} from 'react';
import {
    FILE_MANAGER as LOOK,
    FILE_MANAGER_LOADING,
    FILE_MANAGER_SORTS,
    FILE_MANAGER_SYMBOLS,
    TOUCH_PICKER_STYLE,
    createFileManager,
    dropOverlayStyle,
    fileManagerSettings,
    lassoStyle,
    treeIndent,
    type FileManagerComponent,
    type FileManagerDropPosition,
    type FileManagerEngine,
    type FileManagerEntry,
    type FileManagerMatcher,
    type FileManagerNode,
    type FileManagerProps as FileManagerSettingsProps,
    type FileManagerSettings,
    type FileManagerShortcut as Shortcut,
    type FileManagerSort,
    type FileManagerUpload,
    type TreeRow,
    type Upload,
} from '../../shared/src/file-manager';
import { STAR_SOLID_PATH } from '../../shared/src/file-icons';
import type { OutlineIconName } from '../../shared/src/icons';
import { menuClass } from '../../shared/src/presence';
import { cx } from '../../shared/src/utils';
import { useDrawing } from './alpine';
import { withIcon } from './icon';
import { OutlineIcon } from './icons';
import { useMenuPresence, usePresence } from './presence';
import { useNeuraKit } from './provider';
import { Spinner } from './spinner';
import { mergeRefs, useIsomorphicLayoutEffect } from './utils';

export interface FileManagerShortcut extends Shortcut {
    /** An icon; a house for the first, a folder for the others. */
    icon?: ReactNode;
}

/** What each event of Blade's `file-manager:*` carries, on the prop of the same name. */
export interface FileManagerEvents {
    /** A file opened (`preview` off, or Open in the viewer). */
    onOpen?: (detail: { item: FileManagerNode; path: string[] }) => void;
    /** A file shown in the viewer. */
    onPreview?: (detail: { item: FileManagerNode; path: string[] }) => void;
    /** Another folder open: `folder`, its id, null at the top. */
    onNavigate?: (detail: { path: string[]; folder: string | null }) => void;
    onSelect?: (detail: { items: FileManagerNode[] }) => void;
    onDownload?: (detail: { items: FileManagerNode[]; path: string[] }) => void;
    /** Asked to delete: the entries stay until `items` comes without them. */
    onDelete?: (detail: { items: FileManagerNode[]; path: string[] }) => void;
    /** Renamed in place: `items` holds the entry as it was. */
    onRename?: (detail: { items: FileManagerNode[]; name: string; path: string[] }) => void;
    /** A folder named (`name`, absent with `inlineCreate` off): shown dimmed until `items` comes with it. */
    onNewFolder?: (detail: { path: string[]; name?: string }) => void;
    /** Entries moved into a folder (`target`, null: the top). */
    onMove?: (detail: { items: FileManagerNode[]; target: FileManagerNode | null; position: 'inside'; path: string[] }) => void;
    /** Entries put in another order: `order`, the open folder's ids. */
    onReorder?: (detail: { items: FileManagerNode[]; order: string[]; target: FileManagerNode | null; position: FileManagerDropPosition; path: string[] }) => void;
    /** Copied entries pasted: the copy is the app's to make. */
    onCopy?: (detail: { items: FileManagerNode[]; target: FileManagerNode | null; path: string[] }) => void;
    onStar?: (detail: { item: FileManagerNode; starred: boolean }) => void;
    /** Files given: each with the id its progress is told by. */
    onUpload?: (detail: { files: File[]; path: string[]; uploads: Array<{ id: string; name: string; size: number; file: File }> }) => void;
    onUploadCancel?: (detail: { id: string }) => void;
    onUploadRetry?: (detail: { id: string; file: File | null }) => void;
    /** Upload clicked, with `uploadPicker` off. */
    onUploadRequest?: (detail: { path: string[] }) => void;
    /** A remote search, `searchDelay` after the last key: put what it finds in `items`. */
    onSearch?: (detail: { query: string; scope: 'folder' | 'all'; path: string[] }) => void;
    onSearchScope?: (detail: { scope: 'folder' | 'all'; query: string }) => void;
    onSort?: (detail: { sort: FileManagerSort; direction: 'asc' | 'desc' }) => void;
    onView?: (detail: { view: 'list' | 'grid' }) => void;
    onFilter?: (detail: { kind: string | null }) => void;
    onShortcut?: (detail: { id: string }) => void;
    onThumbSize?: (detail: { size: number }) => void;
}

/**
 * <neura::file-manager> in React, drawn as its Blade views draw it and run as its Alpine script
 * runs it (shared/src/file-manager.ts): files and folders in a list or a grid, searched, sorted
 * and filtered, chosen by click, keys, box or touch, renamed in place, moved by drag, by the
 * folder list or by cut and paste, looked at over the list, and sent by `upload`. The component
 * changes its own tree and tells the app; a new `items` list takes its place.
 */
export interface FileManagerProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSelect' | 'onCopy' | 'color'>, Omit<FileManagerSettingsProps, 'shortcuts'>, FileManagerEvents {
    /** The files and folders at the top, a folder's in its `children`. */
    items?: FileManagerNode[];
    /** What a search keeps, in the place of a match on the name. */
    searchMatcher?: FileManagerMatcher | null;
    /** The side panel's first buttons; the first is "home". */
    shortcuts?: FileManagerShortcut[];
    /** Sends one file: two at once, `signal` aborted when it is cancelled or the component goes, called again by Retry. */
    upload?: FileManagerUpload;
    /** Buttons of the app's own, in the toolbar. */
    actions?: ReactNode;
    /** Said in the place of "This folder is empty". */
    empty?: ReactNode;
}

const EVENTS: Record<string, keyof FileManagerEvents> = {
    open: 'onOpen', preview: 'onPreview', navigate: 'onNavigate', select: 'onSelect', download: 'onDownload', delete: 'onDelete', rename: 'onRename', 'new-folder': 'onNewFolder', move: 'onMove',
    reorder: 'onReorder', copy: 'onCopy', star: 'onStar', upload: 'onUpload', 'upload-cancel': 'onUploadCancel', 'upload-retry': 'onUploadRetry', 'upload-request': 'onUploadRequest', search: 'onSearch',
    'search-scope': 'onSearchScope', sort: 'onSort', view: 'onView', filter: 'onFilter', shortcut: 'onShortcut', 'thumb-size': 'onThumbSize',
};

const HIDDEN = { display: 'none' } as const;
const hidden = (shown: unknown) => (shown ? undefined : HIDDEN);
const NONE: FileManagerNode[] = [];

/**
 * The browser's event as the script reads it: `currentTarget` the element listened on (React
 * listens at the top of the page), and stopped or prevented for React too.
 */
function at<E extends Event>(event: SyntheticEvent<Element, E>): E {
    const { currentTarget, nativeEvent } = event;
    return new Proxy(nativeEvent, {
        get(target, key) {
            if (key === 'currentTarget') return currentTarget;
            if (key === 'stopPropagation') return () => event.stopPropagation();
            if (key === 'preventDefault') return () => event.preventDefault();
            const value = Reflect.get(target, key, target);
            return typeof value === 'function' ? value.bind(target) : value;
        },
    });
}
const stop = (event: SyntheticEvent) => event.stopPropagation();
/** x-on:click.stop */
const stopped = (run: (event: ReactMouseEvent<HTMLElement>) => void) => (event: ReactMouseEvent<HTMLElement>) => {
    event.stopPropagation();
    run(event);
};

/** x-on:click.outside: a click elsewhere, on a panel that was there when it was made. */
function useOutside(ref: RefObject<HTMLElement | null>, shown: boolean, close: () => void) {
    const now = useRef({ shown, close });
    now.current = { shown, close };
    useEffect(() => {
        let was = false;
        const before = () => void (was = now.current.shown);
        const outside = (event: MouseEvent) => {
            const target = event.target as Node | null;
            if (was && ref.current && target?.isConnected && !ref.current.contains(target)) now.current.close();
        };
        document.addEventListener('click', before, true);
        document.addEventListener('click', outside);
        return () => {
            document.removeEventListener('click', before, true);
            document.removeEventListener('click', outside);
        };
    }, []);
}

interface Manager {
    engine: FileManagerEngine;
    state: FileManagerComponent;
    settings: FileManagerSettings;
    sprite: string;
    /** In the page: the entries are drawn, as Alpine draws them. */
    drawn: boolean;
    newFolder(): void;
    askUpload(): void;
}
const Context = createContext<Manager | null>(null);
const useManager = () => useContext(Context)!;

const Icon = ({ name, className, shown = true }: { name: OutlineIconName; className?: string; shown?: unknown }) => <OutlineIcon name={name} className={className} data-slot="icon" style={hidden(shown)} />;

const StarSolid = ({ className, shown }: { className: string; shown: boolean }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-slot="icon" className={className} style={hidden(shown)}>
        <path fillRule="evenodd" clipRule="evenodd" d={STAR_SOLID_PATH} />
    </svg>
);

/** An entry's icon, by kind: one of the sprite's symbols. */
function KindIcon({ entry, className }: { entry: FileManagerEntry; className: string }) {
    const { state, sprite } = useManager();

    return (
        <svg className={className}>
            <use href={`#${sprite}-${state.icon(entry)}`} />
        </svg>
    );
}

/** sprite.blade.php */
const Sprite = ({ id }: { id: string }) => (
    <svg className="hidden" aria-hidden="true" focusable="false">
        {FILE_MANAGER_SYMBOLS.map(({ name, paths }) => (
            <symbol key={name} id={`${id}-${name}`} viewBox="0 0 24 24" fill="none" stroke="currentColor">
                {paths.map((d) => (
                    <path key={d} d={d} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                ))}
            </symbol>
        ))}
    </svg>
);

/** A box ticked, unticked, or half ticked (a property alone: there is no attribute for it). */
function CheckAll() {
    const { state, settings } = useManager();
    const box = useRef<HTMLInputElement>(null);
    const some = state.someSelected;
    useIsomorphicLayoutEffect(() => {
        if (box.current) box.current.indeterminate = some;
    }, [some]);

    return <input ref={box} type="checkbox" className={LOOK.checkAll} checked={state.allSelected} onChange={() => state.toggleAll()} aria-label={settings.words.selectAll} />;
}

/** What a row, a card and a folder's card share: their state, and what the page does to them. */
function entryProps({ state, settings }: Manager, entry: FileManagerEntry) {
    return {
        'data-entry': entry.id,
        'data-kind': entry.kind,
        'data-selected': state.isSelected(entry.id) || undefined,
        'data-focused': state.focusId === entry.id || undefined,
        'data-dragging': state.isDragged(entry.id) || undefined,
        'data-drop': state.dropHint(entry.id) ?? undefined,
        'data-pending': entry.id === '__new__' || undefined,
        'data-cut': state.isCut(entry.id) || undefined,
        'aria-selected': state.isSelected(entry.id),
        role: 'option',
        ...(settings.sortable
            ? {
                  draggable: (state.canSortEntries && !state.editing) || undefined,
                  onDragStart: (event: React.DragEvent) => state.onItemDragStart(at(event), entry),
                  onDragEnd: () => state.onItemDragEnd(),
                  onDragOver: (event: React.DragEvent) => {
                      event.preventDefault();
                      state.onItemDragOver(at(event), entry);
                  },
                  onDragLeave: (event: React.DragEvent) => state.onItemDragLeave(at(event), entry),
                  // Files from the desktop go on to the file manager's own drop.
                  onDrop: (event: React.DragEvent) => {
                      event.preventDefault();
                      if (state.drag.active) state.onItemDrop(at(event), entry);
                  },
              }
            : {}),
        onPointerDown: (event: React.PointerEvent) => state.onPressStart(at(event), entry),
        onClick: (event: ReactMouseEvent) => state.select(entry, at(event)),
        onDoubleClick: () => state.open(entry),
        onContextMenu: (event: ReactMouseEvent) => {
            event.preventDefault();
            event.stopPropagation();
            state.openMenu(at(event), entry);
        },
    };
}

function EntryCheck({ entry, className }: { entry: FileManagerEntry; className: string }) {
    const { state } = useManager();
    const ticked = state.isSelected(entry.id);

    return <input type="checkbox" className={cx(className, !ticked && LOOK.checkOff)} checked={ticked} onClick={stop} onChange={() => state.toggle(entry)} aria-label={entry.name} />;
}

/** name-field.blade.php */
function NameField({ entry }: { entry: FileManagerEntry }) {
    const { state, settings } = useManager();
    const { editing } = state;
    const mine = state.isEditing(entry.id);

    return (
        <span className={LOOK.field} style={hidden(mine)} onClick={stop} onDoubleClick={stop} onMouseDown={stop}>
            <input
                type="text"
                data-fm-name-input=""
                className={LOOK.fieldInput}
                value={mine ? editing!.draft : ''}
                aria-invalid={editing?.error ? 'true' : 'false'}
                aria-label={settings.words.rename}
                title={settings.words.renameHint}
                onChange={(event) => {
                    if (!state.editing) return;
                    state.editing.draft = event.target.value;
                    state.editing.error = null;
                }}
                onKeyDown={(event) => {
                    event.stopPropagation();
                    if (event.key === 'Enter') {
                        event.preventDefault();
                        state.commitName();
                    } else if (event.key === 'Escape') {
                        event.preventDefault();
                        state.cancelName();
                    }
                }}
                onBlur={() => state.isEditing(entry.id) && state.cancelName()}
            />
            <span className={LOOK.fieldError} style={hidden(editing?.error)} title={state.nameErrorText()}>
                {state.nameErrorText()}
            </span>
        </span>
    );
}

function Star({ entry, className, glyph }: { entry: FileManagerEntry; className: string; glyph: string }) {
    const { state, settings } = useManager();
    const starred = !!entry.starred;

    return (
        <button
            type="button"
            className={cx(className, starred && LOOK.starred)}
            onClick={stopped(() => state.toggleStar(entry))}
            aria-pressed={starred}
            aria-label={`${starred ? settings.words.removeFromFavorites : settings.words.addToFavorites} — ${entry.name}`}
        >
            <StarSolid className={glyph} shown={starred} />
            <Icon name="star" className={glyph} shown={!starred} />
        </button>
    );
}

function More({ entry, className, glyph }: { entry: FileManagerEntry; className: string; glyph: string }) {
    const { state, settings } = useManager();

    return (
        <button
            type="button"
            className={className}
            data-more=""
            onClick={stopped((event) => state.openMenuAt(entry, event.currentTarget))}
            aria-label={`${settings.words.moreActions} — ${entry.name}`}
            title={settings.words.moreActions}
        >
            <Icon name="ellipsis-horizontal" className={glyph} />
        </button>
    );
}

/** row.blade.php */
function Row({ entry }: { entry: FileManagerEntry }) {
    const manager = useManager();
    const { state, settings } = manager;
    const { row, sizes, words } = settings;

    return (
        <li {...entryProps(manager, entry)} className={row.root}>
            {settings.multiple ? (
                <span className={LOOK.checkCell}>
                    <EntryCheck entry={entry} className={LOOK.check} />
                </span>
            ) : null}

            <span className={LOOK.rowName}>
                <span className={row.badge} data-kind={entry.kind} aria-hidden="true">
                    {entry.preview.kind === 'image' && entry.preview.src ? <img src={entry.preview.src} alt="" loading="lazy" decoding="async" draggable="false" /> : <KindIcon entry={entry} className={row.badgeIcon} />}
                </span>

                <NameField entry={entry} />
                <span className={LOOK.rowText} style={hidden(!state.isEditing(entry.id))}>
                    <button type="button" className={row.name} title={entry.name} onClick={stopped((event) => state.select(entry, at(event)))} onDoubleClick={stopped(() => state.open(entry))}>
                        {entry.name}
                    </button>
                    {state.isGlobalSearch && entry.pathNames ? (
                        <button type="button" className={row.place} onClick={stopped(() => state.reveal(entry))} title={words.revealInFolder}>
                            <Icon name="folder" className={LOOK.placeIcon} />
                            <span className={LOOK.truncate}>{[state.rootLabel, ...entry.pathNames].join(' / ')}</span>
                        </button>
                    ) : null}
                </span>
            </span>

            <span className={row.kind}>{entry.typeLabel}</span>
            <span className={row.size}>{entry.sizeLabel}</span>
            <span className={row.modified} title={entry.modifiedTitle}>
                {entry.modifiedLabel}
            </span>

            <span className={row.actions}>
                {settings.starrable ? <Star entry={entry} className={row.action} glyph={sizes.glyph} /> : null}
                <More entry={entry} className={row.action} glyph={sizes.glyph} />
                {entry.isFolder ? (
                    <button key="enter" type="button" className={row.action} onClick={stopped(() => state.open(entry))} aria-label={entry.name}>
                        <Icon name="chevron-right" className={sizes.glyph} />
                    </button>
                ) : settings.downloadable ? (
                    <button key="download" type="button" className={row.action} onClick={stopped(() => state.action('download', entry))} aria-label={`${words.download} — ${entry.name}`}>
                        <Icon name="arrow-down-tray" className={sizes.glyph} />
                    </button>
                ) : null}
            </span>
        </li>
    );
}

/** tile.blade.php */
function Tile({ entry }: { entry: FileManagerEntry }) {
    const manager = useManager();
    const { state, settings } = manager;
    const { tile } = settings;
    const { src, kind, duration } = entry.preview;

    return (
        <li {...entryProps(manager, entry)} className={tile.root}>
            {settings.selectable ? <EntryCheck entry={entry} className={LOOK.checkOnCard} /> : null}

            <span className={LOOK.tilePicture} data-kind={entry.kind}>
                {src ? (
                    <img key="picture" src={src} alt="" loading="lazy" decoding="async" draggable="false" className={LOOK.tileImage} />
                ) : (
                    <span key="blank" className={LOOK.tileBlank} data-kind={entry.kind} aria-hidden="true">
                        <KindIcon entry={entry} className={LOOK.tileIcon} />
                    </span>
                )}
                {kind === 'video' ? (
                    <span className={LOOK.tilePlay} aria-hidden="true">
                        <span className={LOOK.tilePlayDisc}>
                            <svg viewBox="0 0 24 24" className={LOOK.tilePlayIcon} fill="currentColor">
                                <path d="M8 5v14l11-7Z" />
                            </svg>
                        </span>
                    </span>
                ) : null}
                <span className={LOOK.tileDuration} style={hidden(duration)}>
                    {duration}
                </span>
                <span className={LOOK.tileBadge} data-kind={entry.kind} style={hidden(!src && entry.badge)}>
                    {entry.badge}
                </span>
                <span className={LOOK.tileActions}>
                    {settings.starrable ? <Star entry={entry} className={LOOK.hoverAction} glyph={LOOK.glyph4} /> : null}
                    <More entry={entry} className={LOOK.hoverAction} glyph={LOOK.glyph4} />
                </span>
            </span>

            <span className={LOOK.tileText}>
                <NameField entry={entry} />
                <span className={tile.name} style={hidden(!state.isEditing(entry.id))} title={entry.name}>
                    {entry.name}
                </span>
                <span className={tile.meta} title={entry.modifiedTitle}>{`${entry.sizeLabel} · ${entry.modifiedLabel}`}</span>
            </span>
        </li>
    );
}

/** folder-card.blade.php */
function FolderCard({ entry }: { entry: FileManagerEntry }) {
    const manager = useManager();
    const { state, settings } = manager;
    const { card } = settings;

    return (
        <li {...entryProps(manager, entry)} className={card.root}>
            <span className={LOOK.cardBadge} data-kind={entry.kind} aria-hidden="true">
                <KindIcon entry={entry} className={LOOK.glyph4} />
            </span>
            <span className={LOOK.cardText}>
                <NameField entry={entry} />
                <span className={card.name} style={hidden(!state.isEditing(entry.id))} title={entry.name}>
                    {entry.name}
                </span>
                <span className={card.meta}>{entry.sizeLabel}</span>
            </span>
            {settings.starrable ? <Star entry={entry} className={LOOK.hoverAction} glyph={LOOK.glyph4} /> : null}
            <More entry={entry} className={LOOK.hoverAction} glyph={LOOK.glyph4} />
        </li>
    );
}

/** The button of a menu, with its icon. */
function Item({ icon, text, onClick, className, shown = true, children }: { icon: OutlineIconName; text: string; onClick: () => void; className?: string; shown?: unknown; children?: ReactNode }) {
    const { settings } = useManager();

    return (
        <button type="button" role="menuitem" className={className ?? settings.menuItem} style={hidden(shown)} onClick={onClick}>
            <Icon name={icon} className={LOOK.glyph4} />
            <span>{text}</span>
            {children}
        </button>
    );
}

/** The menu of a right click, on an entry or beside them. */
function Menu() {
    const { state, settings, drawn, newFolder, askUpload } = useManager();
    const { menu, menuEntry: entry } = state;
    const { words, menuKey } = settings;
    const then = (run: () => void) => () => {
        state.closeMenu();
        run();
    };

    return (
        <div
            data-slot="file-manager-menu"
            data-side="bottom"
            data-align="start"
            className={`${LOOK.menu} ${menu.ready ? LOOK.menuReady : LOOK.menuWaiting}`}
            style={{ left: `${menu.x}px`, top: `${menu.y}px`, ...hidden(menu.open) }}
            onClick={stop}
            role="menu"
        >
            {!drawn ? null : entry ? (
                <div key="entry">
                    <button type="button" role="menuitem" className={settings.menuItem} onClick={() => state.runMenu('open')}>
                        <Icon name="folder-open" className={LOOK.glyph4} shown={entry.isFolder} />
                        <Icon name="eye" className={LOOK.glyph4} shown={!entry.isFolder} />
                        <span>{words.open}</span>
                    </button>
                    <Item icon="eye" text={words.preview} shown={!entry.isFolder} onClick={() => state.runMenu('preview')}>
                        <span className={menuKey}>{words.keySpace}</span>
                    </Item>
                    {settings.starrable ? (
                        <button type="button" role="menuitem" className={settings.menuItem} onClick={then(() => state.toggleStar(entry))}>
                            <Icon name="star" className={LOOK.glyph4} />
                            <span style={hidden(!entry.starred)}>{words.addToFavorites}</span>
                            <span style={hidden(entry.starred)}>{words.removeFromFavorites}</span>
                        </button>
                    ) : null}
                    <div className={LOOK.line} />
                    <Item icon="document-duplicate" text={words.copy} onClick={then(() => state.copySelection())}>
                        <span className={menuKey}>Ctrl+C</span>
                    </Item>
                    <Item icon="scissors" text={words.cut} onClick={then(() => state.cutSelection())}>
                        <span className={menuKey}>Ctrl+X</span>
                    </Item>
                    {settings.downloadable ? <Item icon="arrow-down-tray" text={words.download} shown={!entry.isFolder} onClick={() => state.runMenu('download')} /> : null}
                    {settings.renamable ? <Item icon="pencil-square" text={words.rename} onClick={() => state.runMenu('rename')} /> : null}
                    {settings.deletable ? (
                        <>
                            <div className={LOOK.line} />
                            <Item icon="trash" text={words.delete} className={settings.menuDanger} onClick={() => state.runMenu('delete')}>
                                <span className={menuKey} style={hidden(state.selected.length > 1)}>
                                    {state.selected.length}
                                </span>
                            </Item>
                        </>
                    ) : null}
                </div>
            ) : (
                <div key="folder">
                    <Item icon="clipboard-document" text={words.paste} shown={state.clipboard} onClick={then(() => state.paste())}>
                        <span className={menuKey}>Ctrl+V</span>
                    </Item>
                    {settings.creatable ? <Item icon="folder-plus" text={words.newFolder} onClick={then(newFolder)} /> : null}
                    {settings.uploadable ? <Item icon="arrow-up-tray" text={words.upload} onClick={then(askUpload)} /> : null}
                    {settings.multiple ? (
                        <Item
                            icon="check-circle"
                            text={words.selectAll}
                            onClick={then(() => {
                                state.selected = state.entries.map((other) => other.id);
                                state.emitSelection();
                            })}
                        />
                    ) : null}
                </div>
            )}
        </div>
    );
}

/** The order's button and its menu. */
function SortMenu() {
    const { state, settings } = useManager();
    const { words } = settings;
    const [open, setOpen] = useState(false);
    const panel = useRef<HTMLDivElement>(null);
    const { mounted, stage } = useMenuPresence(open, panel);
    useOutside(panel, open, () => setOpen(false));
    const pick = (column: FileManagerSort) => () => {
        state.sortBy(column);
        setOpen(false);
    };

    return (
        <div className="relative" onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}>
            <button type="button" className={settings.action} onClick={() => setOpen(!open)} aria-expanded={open} aria-label={words.sortBy}>
                <Icon name="bars-arrow-down" className={settings.sizes.glyph} />
            </button>

            <div ref={panel} data-side="bottom" data-align="end" className={menuClass(LOOK.sortMenu, stage)} style={hidden(mounted)}>
                {FILE_MANAGER_SORTS.map(([column, word]) => (
                    <button key={column} type="button" className={settings.sortItem} onClick={pick(column)}>
                        <span>{words[word]}</span>
                        <span className={LOOK.sortMark}>
                            <Icon name="bars-arrow-up" className={LOOK.glyph35} shown={state.sortIcon(column) === 'asc'} />
                            <Icon name="bars-arrow-down" className={LOOK.glyph35} shown={state.sortIcon(column) === 'desc'} />
                        </span>
                    </button>
                ))}
                {settings.sortable ? (
                    <>
                        <div className={LOOK.line} />
                        <button type="button" className={settings.sortItem} onClick={pick('manual')}>
                            <span>{words.manualOrder}</span>
                            <span className={LOOK.sortMark}>
                                <Icon name="check" className={LOOK.glyph35} shown={state.sort === 'manual'} />
                            </span>
                        </button>
                    </>
                ) : null}
            </div>
        </div>
    );
}

function Search() {
    const { engine, state, settings } = useManager();
    const { words, searchLabel } = settings;
    const scope = (name: 'folder' | 'all', text: string) => (
        <button type="button" className={`${settings.scope} ${state.searchScope === name ? LOOK.scopeOn : LOOK.scopeOff}`} onClick={() => state.setScope(name)} aria-pressed={state.searchScope === name}>
            {text}
        </button>
    );

    return (
        <>
            <button
                type="button"
                className={`${settings.action} ${LOOK.searchToggle}`}
                style={hidden(!state.searchExpanded)}
                onClick={() => {
                    state.searchExpanded = true;
                    engine.nextTick(() => (engine.refs.search as HTMLInputElement | null)?.focus());
                }}
                aria-label={searchLabel}
            >
                <Icon name="magnifying-glass" className={settings.sizes.glyph} />
            </button>
            <div className={cx(LOOK.search, state.searchExpanded && LOOK.searchOpen)}>
                <label className={LOOK.searchLabel}>
                    <span className="sr-only">{searchLabel}</span>
                    <Icon name="magnifying-glass" className={LOOK.searchIcon} shown={!state.searching} />
                    <span className={LOOK.searchBusy} style={hidden(state.searching)}>
                        <Spinner variant="ring" size="xs" color="current" />
                    </span>
                    <input
                        type="search"
                        ref={(el) => engine.ref('search', el)}
                        value={state.search}
                        onChange={(event) => (state.search = event.target.value)}
                        onFocus={() => (state.searchFocus = true)}
                        onBlur={() => {
                            state.searchFocus = false;
                            if (state.search === '') state.searchExpanded = false;
                        }}
                        placeholder={searchLabel}
                        className={settings.searchField}
                    />
                    <button type="button" className={LOOK.searchClear} style={hidden(state.search.length > 0)} onClick={() => (state.search = '')} aria-label={words.clearSearch}>
                        <Icon name="x-mark" className={LOOK.small} />
                    </button>
                </label>

                {settings.scopeToggle ? (
                    <div className={LOOK.scopes} role="group" aria-label={words.searchScope} style={hidden(state.searchFocus || state.search.length > 0)} onMouseDown={(event) => event.preventDefault()}>
                        {scope('folder', words.inThisFolder)}
                        {scope('all', words.everywhere)}
                    </div>
                ) : null}
            </div>
        </>
    );
}

/** The cards' size: followed as it slides, told once let go. */
function ThumbSize() {
    const { state, settings } = useManager();
    const range = useRef<HTMLInputElement>(null);
    useEffect(() => {
        const input = range.current!;
        const told = () => state.setThumbSize(state.thumbSize);
        input.addEventListener('change', told);
        return () => input.removeEventListener('change', told);
    }, []);
    const { thumbnailSize } = settings.words;

    return (
        <label style={hidden(state.view === 'grid')} className={LOOK.thumbs} title={thumbnailSize}>
            <Icon name="squares-2x2" className={LOOK.thumbsSmall} />
            <span className="sr-only">{thumbnailSize}</span>
            <input ref={range} type="range" min="1" max="5" step="1" className={LOOK.thumbsRange} value={state.thumbSize} onChange={(event) => (state.thumbSize = Number(event.target.value))} />
            <Icon name="stop" className={LOOK.thumbsLarge} />
        </label>
    );
}

function Toolbar({ actions }: { actions: ReactNode }) {
    const { state, settings, drawn, newFolder, askUpload } = useManager();
    const { sizes, words } = settings;
    const trail = drawn ? state.visibleTrail : [];
    const top = state.path.length === 0;
    const view = (name: 'list' | 'grid', icon: OutlineIconName, text: string) => (
        <button type="button" className={cx(settings.toggle, state.view === name && settings.toggled)} onClick={() => state.setView(name)} aria-pressed={state.view === name} aria-label={text}>
            <Icon name={icon} className={sizes.glyph} />
        </button>
    );

    return (
        <div className={settings.bar} style={hidden(!state.touchSelect)}>
            {settings.sidebar ? (
                <button type="button" className={`${settings.action} ${LOOK.narrowOnly}`} onClick={stopped(() => (state.sidebarOpen = !state.sidebarOpen))} aria-expanded={state.sidebarOpen} aria-label={words.openSidebar}>
                    <Icon name="bars-3" className={sizes.glyph} />
                </button>
            ) : null}
            <button type="button" className={cx(settings.action, top && LOOK.up)} onClick={() => state.goUp()} disabled={top} aria-label={words.goUp}>
                <Icon name="arrow-left" className={sizes.glyph} />
            </button>

            <nav className={LOOK.trail} aria-label={words.path}>
                <ol className={LOOK.trailList} role="list">
                    {trail.map((crumb, index) => {
                        const last = index === trail.length - 1;
                        return (
                            <li key={crumb.id ?? 'root'} className={LOOK.crumb}>
                                <Icon name="chevron-right" className={LOOK.crumbSeparator} shown={index > 0} />
                                <button
                                    type="button"
                                    className={`${settings.crumb} ${last ? LOOK.crumbCurrent : LOOK.crumbOther}`}
                                    aria-current={last ? 'page' : undefined}
                                    aria-label={crumb.ellipsis ? words.goUp : undefined}
                                    onClick={() => state.goTo(crumb.id)}
                                >
                                    {crumb.name}
                                </button>
                            </li>
                        );
                    })}
                </ol>
            </nav>

            <div className={LOOK.tools}>
                {settings.searchable ? <Search /> : null}
                <SortMenu />
                <div className={LOOK.views} role="group" aria-label={words.view}>
                    {view('list', 'list-bullet', words.listView)}
                    {view('grid', 'squares-2x2', words.gridView)}
                </div>
                <ThumbSize />
                {settings.details ? (
                    <button type="button" className={cx(settings.action, state.detailsOpen && LOOK.detailsOn)} onClick={() => (state.detailsOpen = !state.detailsOpen)} aria-pressed={state.detailsOpen} aria-label={words.details}>
                        <Icon name="information-circle" className={sizes.glyph} />
                    </button>
                ) : null}
                {actions}
                {settings.creatable ? (
                    <button type="button" className={settings.create} data-fm-toolbar-add="" onClick={newFolder} title={words.newFolder}>
                        <Icon name="folder-plus" className={sizes.glyph} />
                        <span className={LOOK.wideOnly}>{words.newFolder}</span>
                    </button>
                ) : null}
                {settings.uploadable ? (
                    <button type="button" className={settings.upload} data-fm-toolbar-add="" onClick={askUpload}>
                        <Icon name="arrow-up-tray" className={sizes.glyph} />
                        <span className={LOOK.wideOnly}>{words.upload}</span>
                    </button>
                ) : null}
            </div>
        </div>
    );
}

/** Selecting by touch: the selection's actions, in the toolbar's place. */
function TouchBar() {
    const { state, settings } = useManager();
    const { words } = settings;
    const action = (icon: OutlineIconName, text: string, run: () => void, className: string = LOOK.touchAction) => (
        <button type="button" className={`${settings.action} ${className}`} onClick={run} aria-label={text}>
            <Icon name={icon} className={LOOK.glyph5} />
        </button>
    );

    return (
        <div data-fm-touch-bar="" className={`${settings.bar} ${LOOK.touchBar}`} style={hidden(state.touchSelect)}>
            {action('x-mark', words.clearSelection, () => state.clearSelection())}
            <span className={LOOK.touchCount}>
                <span>{state.selected.length}</span>
                {` ${words.selected}`}
            </span>
            {settings.downloadable ? action('arrow-down-tray', words.download, () => state.action('download')) : null}
            {action('folder-arrow-down', words.move, () => (state.movePicker = true))}
            {settings.deletable ? action('trash', words.delete, () => state.action('delete'), LOOK.touchDanger) : null}
        </div>
    );
}

const touchPicker = (state: FileManagerComponent) => state.touchSelect && state.movePicker;

/** move-picker.blade.php. `touch`: on its own, the selection's bar being hidden. */
function MovePicker({ touch = false }: { touch?: boolean }) {
    const { state, settings, drawn } = useManager();
    const { moveTo } = settings.words;
    const panel = useRef<HTMLDivElement>(null);
    const close = () => void (state.movePicker = false);
    useOutside(panel, state.movePicker, close);

    return (
        <div
            ref={panel}
            data-fm-move-picker=""
            role="dialog"
            aria-label={moveTo}
            className={LOOK.picker}
            style={touch ? TOUCH_PICKER_STYLE : hidden(state.movePicker)}
            onClick={touch ? stop : undefined}
            onMouseDown={touch ? stop : undefined}
            onKeyDown={(event) => {
                if (event.key !== 'Escape') return;
                event.stopPropagation();
                close();
            }}
        >
            <p className={LOOK.pickerTitle}>{moveTo}</p>
            <ul className={LOOK.pickerList}>
                <li>
                    <button type="button" className={LOOK.pickerHome} disabled={state.path.length === 0} onClick={() => state.moveTo(null)}>
                        <span className={LOOK.treeBadge} data-kind="folder" aria-hidden="true">
                            <Icon name="home" className={LOOK.glyph35} />
                        </span>
                        <span className={LOOK.truncate}>{drawn ? state.rootLabel : ''}</span>
                    </button>
                </li>
                {(drawn ? state.moveRows : []).map((row) => (
                    <li key={row.path.join('/')}>
                        <button type="button" className={LOOK.pickerRow} style={{ paddingInlineStart: treeIndent(row, 0.375) }} disabled={!state.canMoveTo(row.id)} onClick={() => state.moveTo(row.id)}>
                            <span className={LOOK.treeBadge} data-kind="folder" aria-hidden="true">
                                <Icon name="folder" className={LOOK.glyph35} />
                            </span>
                            <span className={LOOK.truncate}>{row.name}</span>
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
}

/** selection-bar.blade.php */
function SelectionBar() {
    const { state, settings } = useManager();
    const { words } = settings;
    const { length } = state.selected;
    const action = (icon: OutlineIconName, text: string, run: () => void, { className = LOOK.barButton as string, ...rest }: HTMLAttributes<HTMLButtonElement> = {}) => (
        <button type="button" className={className} onClick={run} {...rest}>
            <Icon name={icon} className={LOOK.glyph4} />
            <span className={LOOK.barText}>{text}</span>
        </button>
    );

    return (
        <div
            data-fm-selection-bar=""
            role="toolbar"
            aria-label={words.selectionActions}
            className="nk-fm-selection-bar"
            // By touch its actions are at the top.
            style={hidden(length > 0 && !state.touchSelect)}
            onClick={stop}
            onMouseDown={stop}
        >
            <span className={LOOK.barCount}>
                <span>{length}</span>
                {` ${words.selected}`}
                <span className={LOOK.barSize} style={hidden(state.selectionSize !== '0 B')}>
                    {' · '}
                    <span>{state.selectionSize}</span>
                </span>
            </span>

            {settings.downloadable ? action('arrow-down-tray', words.download, () => state.action('download')) : null}
            <span className="relative">
                {action('folder-arrow-down', words.move, () => (state.movePicker = true), { 'aria-expanded': state.movePicker })}
                {touchPicker(state) ? null : <MovePicker />}
            </span>
            {settings.renamable ? action('pencil-square', words.rename, () => state.startRename(state.selectedEntries[0]), { style: hidden(length === 1) }) : null}
            {settings.deletable ? action('trash', words.delete, () => state.action('delete'), { className: LOOK.barDanger }) : null}

            <span className={LOOK.barLine} aria-hidden="true" />
            <button type="button" className={LOOK.barClose} onClick={() => state.clearSelection()} aria-label={words.clearSelection}>
                <Icon name="x-mark" className={LOOK.glyph4} />
            </button>
        </div>
    );
}

function Branch({ row }: { row: TreeRow }) {
    const { state, settings } = useManager();
    const { words } = settings;
    const here = state.isOpenFolder(row);
    const over = state.treeDrop === row.id;

    return (
        <li
            role="treeitem"
            aria-expanded={row.hasChildren ? row.expanded : undefined}
            aria-selected={here}
            className="nk-fm-tree-row"
            data-current={here || undefined}
            data-drop={over || undefined}
            style={{ paddingInlineStart: treeIndent(row, 0.25) }}
            onDragOver={(event) => state.onTreeDragOver(at(event), row)}
            onDragLeave={() => state.treeDrop === row.id && (state.treeDrop = null)}
            onDrop={(event) => {
                event.preventDefault();
                if (!state.drag.active) return;
                event.stopPropagation();
                state.onTreeDrop(at(event), row);
            }}
        >
            <button type="button" className={cx(LOOK.treeToggle, !row.hasChildren && 'invisible')} onClick={stopped(() => state.toggleFolder(row.id))} aria-label={row.expanded ? words.collapse : words.expand}>
                <span className={cx(LOOK.treeArrow, row.expanded && 'rotate-90')}>
                    <Icon name="chevron-right" className={LOOK.glyph35} />
                </span>
            </button>
            <button type="button" className={LOOK.treeName} onClick={() => state.openFolder(row.path)}>
                <span className={LOOK.treeBadge} data-kind="folder" aria-hidden="true">
                    <Icon name="folder" className={LOOK.glyph35} />
                </span>
                <span className={LOOK.truncate}>{row.name}</span>
                <span className={LOOK.treeDrop} style={hidden(over)}>
                    {words.dropHere}
                </span>
            </button>
        </li>
    );
}

/** sidebar.blade.php */
function Sidebar({ icons }: { icons: ReactNode[] }) {
    const { state, settings, drawn } = useManager();
    const { shortcuts, words } = settings;
    const rows = drawn ? state.treeRows : [];

    return (
        <aside
            data-fm-sidebar=""
            className={settings.sidebarClass}
            data-open={state.sidebarOpen || undefined}
            aria-label={words.foldersTree}
            onKeyDown={(event) => {
                if (event.key !== 'Escape') return;
                event.stopPropagation();
                state.sidebarOpen = false;
            }}
        >
            {shortcuts.map((shortcut, index) => (
                <button key={shortcut.id} type="button" className="nk-fm-side-item" aria-current={drawn && state.activeShortcut === shortcut.id ? 'page' : undefined} onClick={() => state.pickShortcut(shortcut.id)}>
                    {icons[index] === undefined ? <Icon name={index === 0 ? 'home' : 'folder'} className={LOOK.sideIcon} /> : withIcon(icons[index], LOOK.sideIcon, 'icon')}
                    <span className={LOOK.truncate}>{shortcut.label}</span>
                </button>
            ))}
            {shortcuts.length === 0 ? (
                <button
                    type="button"
                    className="nk-fm-side-item"
                    aria-current={state.path.length === 0 ? 'page' : undefined}
                    onClick={() => {
                        state.goTo(null);
                        state.sidebarOpen = false;
                    }}
                >
                    <Icon name="home" className={LOOK.sideIcon} />
                    <span className={LOOK.truncate}>{words.home}</span>
                </button>
            ) : null}

            <p className={LOOK.sideTitle} style={hidden(rows.length > 0)}>
                {words.folders}
            </p>

            <ul role="tree" aria-label={words.foldersTree} className={LOOK.tree}>
                {rows.map((row) => (
                    <Branch key={row.path.join('/')} row={row} />
                ))}
            </ul>
        </aside>
    );
}

/** details.blade.php */
function Details() {
    const { state, settings, drawn } = useManager();
    const { panel, words } = settings;
    const entry = drawn ? state.detailed : null;
    const line = (term: string, value: string, className = panel.term, valueClass = panel.value) => (
        <div className={LOOK.panelLine}>
            <dt className={className}>{term}</dt>
            <dd className={valueClass}>{value}</dd>
        </div>
    );

    return (
        <aside className={panel.root} style={hidden(state.detailsOpen)} aria-label={words.details}>
            <div className={LOOK.panelHead}>
                <p className={panel.title}>{words.details}</p>
                <button type="button" className={LOOK.panelClose} onClick={() => (state.detailsOpen = false)} aria-label={words.close}>
                    <Icon name="x-mark" className={LOOK.glyph35} />
                </button>
            </div>

            <div className={LOOK.panelBody}>
                {drawn && !entry ? <p className={panel.none}>{words.selectItemForDetails}</p> : null}
                {entry ? (
                    <div className="space-y-4" data-kind={entry.kind}>
                        <div className={LOOK.panelCard}>
                            {entry.thumbnail ? (
                                <img src={entry.thumbnail} alt={entry.name} className={LOOK.panelImage} />
                            ) : (
                                <span className={LOOK.panelBadge} data-kind={entry.kind} aria-hidden="true">
                                    <KindIcon entry={entry} className={LOOK.panelIcon} />
                                </span>
                            )}
                            <p className={panel.name}>{entry.name}</p>
                            <p className={panel.kind}>{entry.extension || entry.typeLabel}</p>
                        </div>

                        <dl className="space-y-2">
                            {line(words.size, entry.sizeLabel)}
                            {line(words.modified, entry.modifiedTitle || entry.modifiedLabel)}
                            {line(words.type, entry.typeLabel)}
                            {line(words.path, state.trail.map((crumb) => crumb.name).join(' / '), panel.pathTerm, panel.pathValue)}
                        </dl>

                        <div className="flex gap-2">
                            <button type="button" className={panel.action} onClick={() => state.open(entry)}>
                                <Icon name="folder-open" className={LOOK.glyph35} shown={entry.isFolder} />
                                <Icon name="eye" className={LOOK.glyph35} shown={!entry.isFolder} />
                                {words.open}
                            </button>
                            {settings.downloadable ? (
                                <button type="button" className={panel.action} style={hidden(!entry.isFolder)} onClick={() => state.action('download', entry)}>
                                    <Icon name="arrow-down-tray" className={LOOK.glyph35} />
                                    {words.download}
                                </button>
                            ) : null}
                        </div>
                    </div>
                ) : null}
            </div>
        </aside>
    );
}

/** fab.blade.php */
function Fab() {
    const { state, settings, newFolder, askUpload } = useManager();
    const { words } = settings;
    const root = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    useOutside(root, true, () => setOpen(false));
    const item = (icon: OutlineIconName, text: string, run: () => void) => (
        <button
            type="button"
            role="menuitem"
            className={LOOK.fabItem}
            onClick={() => {
                setOpen(false);
                run();
            }}
        >
            <Icon name={icon} className={LOOK.glyph4} /> {text}
        </button>
    );

    return (
        <div
            ref={root}
            data-fm-fab=""
            className="nk-fm-fab"
            style={hidden(!state.touchSelect)}
            onKeyDown={(event) => {
                if (event.key !== 'Escape') return;
                event.stopPropagation();
                setOpen(false);
            }}
        >
            <div className={LOOK.fabMenu} style={hidden(open)} role="menu">
                {settings.creatable ? item('folder-plus', words.newFolder, newFolder) : null}
                {settings.uploadable ? item('arrow-up-tray', words.upload, askUpload) : null}
            </div>
            <button type="button" className="nk-fm-fab-button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={words.add}>
                <Icon name="plus" className={LOOK.glyph6} />
            </button>
        </div>
    );
}

function UploadLine({ upload }: { upload: Upload }) {
    const { state, settings } = useManager();
    const { words } = settings;
    const { status } = upload;

    return (
        <li className="flex flex-col gap-1.5" data-status={status}>
            <div className={LOOK.uploadLine}>
                <span className={cx(LOOK.uploadName, status === 'failed' && LOOK.uploadNameFailed)} title={upload.name}>
                    {upload.name}
                </span>

                <span className={LOOK.uploadWord} style={hidden(status === 'waiting')}>
                    {words.waiting}
                </span>
                <span className={LOOK.uploadPercent} style={hidden(status === 'sending')}>{`${upload.progress} %`}</span>
                <span className={LOOK.uploadWord} style={hidden(status === 'cancelled')}>
                    {words.cancelled}
                </span>
                <span className={LOOK.uploadDone} style={hidden(status === 'done')} role="img" aria-label={words.uploaded}>
                    <Icon name="check" className={LOOK.glyph4} />
                </span>
                <span className={LOOK.uploadFailed} style={hidden(status === 'failed')}>
                    {upload.message || words.failed}
                </span>

                <button type="button" className={LOOK.uploadCancel} style={hidden(status === 'waiting' || status === 'sending')} onClick={() => state.cancelUpload(upload.id)} aria-label={`${words.cancelUpload} — ${upload.name}`}>
                    <Icon name="x-mark" className={LOOK.glyph35} />
                </button>
                <button type="button" className={LOOK.uploadRetry} style={hidden(status === 'failed')} onClick={() => state.retryUpload(upload.id)}>
                    {words.retry}
                </button>
            </div>
            <div className={LOOK.uploadTrack} style={hidden(status === 'sending')}>
                <div className={LOOK.uploadBar} style={{ width: `${upload.progress}%` }} />
            </div>
        </li>
    );
}

/** uploads.blade.php */
function Uploads() {
    const { state, settings, drawn } = useManager();
    const { words } = settings;
    const { uploads, uploadsCollapsed: folded } = state;

    return (
        <section data-fm-uploads="" aria-live="polite" aria-label={words.uploads} className="nk-fm-uploads" style={hidden(state.uploadsOpen && uploads.length > 0)} onClick={stop}>
            <div className={LOOK.uploadsHead}>
                <span className={LOOK.uploadsTitle}>{drawn ? state.uploadTitle : ''}</span>
                <button type="button" className={LOOK.uploadsAction} onClick={() => (state.uploadsCollapsed = !folded)} aria-expanded={!folded} aria-label={words.collapse}>
                    <span className={cx(LOOK.treeArrow, folded && 'rotate-180')}>
                        <Icon name="chevron-down" className={LOOK.glyph4} />
                    </span>
                </button>
                <button type="button" className={LOOK.uploadsClose} onClick={() => state.closeUploads()} disabled={state.uploadSummaryNow.active > 0} aria-label={words.close}>
                    <Icon name="x-mark" className={LOOK.glyph4} />
                </button>
            </div>

            <ul className={LOOK.uploadsList} style={hidden(!folded)}>
                {uploads.map((upload) => (
                    <UploadLine key={upload.id} upload={upload} />
                ))}
            </ul>
        </section>
    );
}

/** The file itself in the viewer, as its kind allows. */
function Shown({ entry }: { entry: FileManagerEntry }) {
    const { state, settings } = useManager();
    const mode = state.previewMode;
    const failed = () => void (state.previewFailed = true);
    if (mode === 'image')
        return (
            <img
                key="image"
                src={entry.url}
                alt={entry.name}
                draggable="false"
                className={cx(LOOK.lookImage, state.previewZoom > 1 && LOOK.lookImageZoomed)}
                style={{ transform: `translate(${state.previewPan.x}px, ${state.previewPan.y}px) scale(${state.previewZoom})` }}
                onPointerDown={(event) => state.startPreviewPan(at(event))}
                onError={failed}
            />
        );
    if (mode === 'thumbnail') return <img key="thumbnail" src={entry.thumbnail} alt={entry.name} draggable="false" className={LOOK.lookThumbnail} onError={failed} />;
    if (mode === 'video') return <video src={entry.url} poster={entry.thumbnail || undefined} controls preload="metadata" className={LOOK.lookVideo} onError={failed} />;
    if (mode === 'audio') return <audio src={entry.url} controls preload="metadata" className={LOOK.lookAudio} onError={failed} />;
    if (mode === 'pdf') return <iframe src={entry.url} title={entry.name} className={LOOK.lookPdf} />;
    if (mode === 'text') return <pre className={LOOK.lookText}>{state.previewText}</pre>;
    if (mode === 'loading') return <Spinner variant="ring" size="md" color="current" />;

    return (
        <div className={LOOK.lookNone}>
            <span className={LOOK.lookNoneBadge} data-kind={entry.kind} aria-hidden="true">
                <KindIcon entry={entry} className={LOOK.tileIcon} />
            </span>
            <p className={LOOK.lookNoneText}>{settings.words.noPreview}</p>
            {settings.downloadable ? (
                <button type="button" className={LOOK.lookNoneDownload} onClick={() => state.action('download', entry)}>
                    <Icon name="arrow-down-tray" className={LOOK.glyph4} /> {settings.words.download}
                </button>
            ) : null}
        </div>
    );
}

function Viewer({ entry }: { entry: FileManagerEntry }) {
    const { state, settings } = useManager();
    const { words } = settings;
    const list = state.previewList;
    const index = state.previewIndex();
    const file = useRef<HTMLDivElement>(null);
    // React listens to the wheel without a say in it: Ctrl and the wheel would zoom the page.
    useEffect(() => {
        const el = file.current!;
        const wheel = (event: WheelEvent) => state.onPreviewWheel(event);
        el.addEventListener('wheel', wheel, { passive: false });
        return () => el.removeEventListener('wheel', wheel);
    }, []);

    return (
        <div className={LOOK.lookInside}>
            <div className={LOOK.lookHead}>
                <span className={LOOK.cardBadge} data-kind={entry.kind} aria-hidden="true">
                    <KindIcon entry={entry} className={LOOK.glyph4} />
                </span>
                <span className={LOOK.cardText}>
                    <span className={LOOK.lookName}>{entry.name}</span>
                    <span className={LOOK.lookMeta}>{state.previewMeta()}</span>
                </span>
                <span className={LOOK.lookPlace}>{state.previewPosition()}</span>
                {settings.downloadable ? (
                    <button type="button" className={LOOK.lookDownload} onClick={() => state.action('download', entry)}>
                        <Icon name="arrow-down-tray" className={LOOK.glyph4} />
                        <span className={LOOK.barText}>{words.download}</span>
                    </button>
                ) : null}
                <button type="button" className={LOOK.lookOpen} onClick={() => state.emit('open', { item: state.raw(entry), path: [...state.path] })}>
                    {words.open}
                </button>
                <button type="button" className={LOOK.control} onClick={() => state.closePreview()} aria-label={words.closePreview}>
                    <Icon name="x-mark" className={LOOK.glyph5} />
                </button>
            </div>

            <div ref={file} className={LOOK.lookFile}>
                <button type="button" className={LOOK.lookPrevious} onClick={() => state.previewStep(-1)} disabled={index <= 0} aria-label={words.previous}>
                    <Icon name="chevron-left" className={LOOK.glyph5} />
                </button>
                <Shown entry={entry} />
                <button type="button" className={LOOK.lookNext} onClick={() => state.previewStep(1)} disabled={index >= list.length - 1} aria-label={words.next}>
                    <Icon name="chevron-right" className={LOOK.glyph5} />
                </button>

                <div className={LOOK.zoom} style={hidden(state.previewMode === 'image')}>
                    <button type="button" className={LOOK.zoomButton} onClick={() => state.zoomPreview(-1)} aria-label={words.zoomOut}>
                        <Icon name="minus" className={LOOK.glyph4} />
                    </button>
                    <span className={LOOK.zoomPercent}>{`${Math.round(state.previewZoom * 100)} %`}</span>
                    <button type="button" className={LOOK.zoomButton} onClick={() => state.zoomPreview(1)} aria-label={words.zoomIn}>
                        <Icon name="plus" className={LOOK.glyph4} />
                    </button>
                    <button type="button" className={LOOK.zoomFit} onClick={() => state.fitPreview()}>
                        {words.fit}
                    </button>
                </div>
            </div>

            <div className={LOOK.strip} role="list" aria-label={words.filesTitle}>
                {list.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        role="listitem"
                        className={`${LOOK.stripItem} ${item.id === entry.id ? LOOK.stripCurrent : LOOK.stripOther}`}
                        aria-current={item.id === entry.id ? 'true' : undefined}
                        aria-label={item.name}
                        onClick={() => state.openPreview(item)}
                    >
                        {item.preview.src ? (
                            <img src={item.preview.src} alt="" loading="lazy" className={LOOK.tileImage} />
                        ) : (
                            <span className={LOOK.tileBlank} data-kind={item.kind} aria-hidden="true">
                                <KindIcon entry={item} className={LOOK.glyph5} />
                            </span>
                        )}
                    </button>
                ))}
            </div>
        </div>
    );
}

/** preview.blade.php */
function Preview() {
    const { engine, state, drawn } = useManager();
    const entry = drawn ? state.previewEntry : null;

    return (
        <div
            data-fm-preview=""
            role="dialog"
            aria-modal="true"
            aria-label={entry ? entry.name : ''}
            tabIndex={-1}
            ref={(el) => engine.ref('preview', el)}
            className={LOOK.look}
            style={hidden(entry)}
            onKeyDown={(event) => {
                event.stopPropagation();
                state.onPreviewKey(at(event));
            }}
            onClick={stop}
            onContextMenu={stop}
        >
            {entry ? <Viewer entry={entry} /> : null}
        </div>
    );
}

function Column({ column, text, className }: { column: FileManagerSort; text: string; className: string }) {
    const { state } = useManager();

    return (
        <button type="button" className={className} onClick={() => state.sortBy(column)} aria-sort={state.sort === column ? (state.direction === 'asc' ? 'ascending' : 'descending') : 'none'}>
            {`${text} `}
            <Icon name="bars-arrow-up" className={LOOK.small} shown={state.sortIcon(column) === 'asc'} />{' '}
            <Icon name="bars-arrow-down" className={LOOK.small} shown={state.sortIcon(column) === 'desc'} />
        </button>
    );
}

function Body({ empty }: { empty: ReactNode }) {
    const { engine, state, settings, drawn } = useManager();
    const { columns, words } = settings;
    const { loading, view, lasso } = state;
    const entries = drawn ? state.entries : [];
    const folders = drawn ? state.folderEntries : [];
    const files = drawn ? state.fileEntries : [];

    return (
        <div
            className={cx(settings.body, state.selected.length > 0 && !state.touchSelect && LOOK.bodySelected)}
            tabIndex={0}
            role="listbox"
            aria-multiselectable={settings.multiple || undefined}
            aria-label={words.files}
            onKeyDown={(event: ReactKeyboardEvent) => state.onKeydown(at(event))}
            onClick={(event) => event.target === event.currentTarget && state.onBodyClick()}
            onPointerDown={(event) => state.startLasso(at(event))}
        >
            <div className="nk-fm-lasso" style={lasso ? lassoStyle(lasso) : HIDDEN} />
            <ul style={hidden(loading)} className="animate-pulse" role="presentation" aria-hidden="true">
                {FILE_MANAGER_LOADING.map((width, index) => (
                    <li key={index} className={settings.loadingRow}>
                        <span className={settings.loadingIcon} />
                        <span className={LOOK.loadingName} style={{ maxWidth: `${width}%` }} />
                        <span className={LOOK.loadingSize} />
                        <span className={LOOK.loadingDate} />
                    </li>
                ))}
            </ul>

            <div style={hidden(view === 'list' && !loading)}>
                <div className={settings.head}>
                    {settings.multiple ? (
                        <span className={LOOK.checkCell}>
                            <CheckAll />
                        </span>
                    ) : null}
                    <Column column="name" text={words.name} className={columns.name} />
                    <Column column="kind" text={words.type} className={columns.kind} />
                    <Column column="size" text={words.size} className={columns.size} />
                    <Column column="modified" text={words.modified} className={columns.modified} />
                    <span className={settings.actionsWidth} />
                </div>

                <ul role="list" data-fm-list="">
                    {entries.map((entry) => (
                        <Row key={entry.id} entry={entry} />
                    ))}
                </ul>
            </div>

            <div style={{ '--nk-fm-thumb': `${state.thumbWidth}px`, ...hidden(view === 'grid' && !loading) } as CSSProperties} className={LOOK.grids}>
                <section style={hidden(folders.length > 0)} aria-label={words.folders}>
                    <p className={settings.section} style={hidden(files.length > 0)}>
                        {words.folders}
                    </p>
                    <ul className="nk-fm-grid nk-fm-grid-folders" role="list" ref={(el) => engine.ref('folderGrid', el)}>
                        {folders.map((entry) => (
                            <FolderCard key={entry.id} entry={entry} />
                        ))}
                    </ul>
                </section>
                <section style={hidden(files.length > 0)} aria-label={words.filesTitle}>
                    <p className={settings.section} style={hidden(folders.length > 0)}>
                        {words.filesTitle}
                    </p>
                    <ul className="nk-fm-grid" role="list" ref={(el) => engine.ref('grid', el)}>
                        {files.map((entry) => (
                            <Tile key={entry.id} entry={entry} />
                        ))}
                    </ul>
                </section>
            </div>

            <div style={hidden(drawn && entries.length === 0 && !loading)} className={LOOK.empty}>
                {empty === undefined ? (
                    <>
                        <span className={LOOK.emptyMark}>
                            <Icon name="folder-open" className={LOOK.glyph6} />
                        </span>
                        <p className={settings.emptyTitle}>{drawn ? (state.isFiltered ? words.noResultsFound : words.emptyFolder) : ''}</p>
                        <p className={settings.emptyText}>{drawn ? (state.isFiltered ? words.tryDifferentSearch : words.dropFilesHere) : ''}</p>
                    </>
                ) : (
                    empty
                )}
            </div>
        </div>
    );
}

function Filters() {
    const { state, settings, drawn } = useManager();
    const { words } = settings;
    const groups = drawn ? state.filterGroups : [];

    return (
        <div data-fm-filters="" className={LOOK.filters} role="group" aria-label={words.filterByType} style={hidden(groups.length > 1)}>
            <button type="button" className={settings.chip} onClick={() => state.setKindFilter(null)} aria-pressed={state.kindFilter === null}>
                {words.fmGroupAll}
            </button>
            {groups.map((group) => (
                <button key={group} type="button" className={settings.chip} onClick={() => state.setKindFilter(group)} aria-pressed={state.kindFilter === group}>
                    <span className="nk-fm-chip-dot" data-kind={state.groupKind(group)} aria-hidden="true" />
                    <span>{state.groupLabel(group)}</span>
                </button>
            ))}
        </div>
    );
}

/** Files over the page: where they would go. */
function DropOverlay() {
    const { state, settings, drawn } = useManager();
    const overlay = useRef<HTMLDivElement>(null);
    const { mounted, stage } = usePresence(state.dropping, overlay, false, true, true);

    return (
        <div ref={overlay} style={mounted ? (dropOverlayStyle(stage) as CSSProperties) : HIDDEN} className={LOOK.drop}>
            <span className={LOOK.dropMark}>
                <Icon name="arrow-up-tray" className={LOOK.glyph6} />
            </span>
            <p className={settings.dropTitle}>{settings.words.dropToUpload}</p>
            <p className={settings.dropText}>
                <span>{drawn ? state.trail[state.trail.length - 1]?.name : ''}</span>
            </p>
        </div>
    );
}

export const FileManager = forwardRef<HTMLDivElement, FileManagerProps>(function FileManager(props, ref) {
    const {
        items = NONE, searchMatcher, shortcuts, upload, actions, empty,
        view, sort, direction, sortable, selectable, multiple, searchable, searchMode, searchScope, searchDelay, searchPlaceholder, scopeToggle, details, uploadable, creatable, downloadable, deletable, renamable,
        loading, rootLabel, height, size, rounded, shadow, color, thumbSize, filters, sidebar, inlineCreate, preview, uploadPicker, starrable,
        onOpen, onPreview, onNavigate, onSelect, onDownload, onDelete, onRename, onNewFolder, onMove, onReorder, onCopy, onStar, onUpload, onUploadCancel, onUploadRetry, onUploadRequest, onSearch, onSearchScope, onSort,
        onView, onFilter, onShortcut, onThumbSize,
        className, style, onDragEnter, onDragOver, onDragLeave, onDrop, onContextMenu, onClick, onKeyDown, ...rest
    } = props;
    const { config, locale, t } = useNeuraKit();
    const drawing = useDrawing();
    const root = useRef<HTMLDivElement>(null);
    const [drawn, setDrawn] = useState(false);
    const settings = fileManagerSettings(
        {
            view, sort, direction, sortable, selectable, multiple, searchable, searchMode, searchScope, searchDelay, searchPlaceholder, scopeToggle, details, uploadable, creatable, downloadable, deletable, renamable,
            loading, rootLabel, height, size, rounded, shadow, color, thumbSize, filters, sidebar, inlineCreate, preview, uploadPicker, starrable, shortcuts,
        },
        config,
        t,
        locale,
    );
    const matcher = useRef(searchMatcher);
    const options = { ...settings.engine, searchMatcher: searchMatcher ? ((...given) => matcher.current!(...given)) as FileManagerMatcher : null };
    const app = {
        onOpen, onPreview, onNavigate, onSelect, onDownload, onDelete, onRename, onNewFolder, onMove, onReorder, onCopy, onStar, onUpload, onUploadCancel, onUploadRetry, onUploadRequest, onSearch, onSearchScope, onSort,
        onView, onFilter, onShortcut, onThumbSize,
    };
    const now = useRef({ app, t, upload });
    now.current = { app, t, upload };
    const [engine] = useState<FileManagerEngine>(() =>
        createFileManager(
            { ...options, items },
            {
                t: (key, params, otherwise) => now.current.t(key, params, otherwise),
                upload: () => now.current.upload,
                tell: (name, detail) => (now.current.app[EVENTS[name]] as ((detail: unknown) => void) | undefined)?.(detail),
            },
            drawing,
        ),
    );
    const { state } = engine;

    useIsomorphicLayoutEffect(() => {
        engine.start(root.current);
        setDrawn(true);
        return () => engine.stop();
    }, []);

    // The words, what a search keeps, the props and the app's list, when they change.
    const said = useRef(t);
    if (said.current !== t || matcher.current !== searchMatcher) {
        said.current = t;
        matcher.current = searchMatcher;
        engine.reword();
    }
    const shape = JSON.stringify([options, Boolean(searchMatcher)]);
    const shaped = useRef(shape);
    useIsomorphicLayoutEffect(() => {
        if (shaped.current === shape) return;
        shaped.current = shape;
        engine.configure(options);
    }, [shape]);
    const given = useRef(items);
    useIsomorphicLayoutEffect(() => {
        if (given.current === items) return;
        given.current = items;
        engine.receive(items);
    }, [items]);

    const sprite = `nk-fm-${useId().replace(/\W/g, '')}`;
    const manager: Manager = {
        engine,
        state,
        settings,
        sprite,
        drawn,
        newFolder: () => (settings.inlineCreate ? state.startCreate() : state.emit('new-folder', { path: [...state.path] })),
        askUpload: () => (settings.uploadPicker ? state.pickFiles() : state.emit('upload-request', { path: [...state.path] })),
    };

    return (
        <Context.Provider value={manager}>
            <div
                {...rest}
                ref={mergeRefs(ref, root)}
                data-nk-file-manager=""
                data-dropping={state.dropping || undefined}
                data-sorting={state.drag.active || undefined}
                data-lassoing={state.lasso ? true : undefined}
                data-touch-select={state.touchSelect || undefined}
                data-view={state.view}
                className={cx(settings.root, className)}
                style={{ '--nk-fm-accent': settings.accent, ...(settings.height ? { height: settings.height } : {}), ...style } as CSSProperties}
                onDragEnter={(event) => {
                    onDragEnter?.(event);
                    event.preventDefault();
                    if (settings.uploadable) state.handleDragEnter(at(event));
                }}
                onDragOver={(event) => {
                    onDragOver?.(event);
                    event.preventDefault();
                }}
                onDragLeave={(event) => {
                    onDragLeave?.(event);
                    event.preventDefault();
                    state.handleDragLeave();
                }}
                onDrop={(event) => {
                    onDrop?.(event);
                    event.preventDefault();
                    if (settings.uploadable) state.handleDrop(at(event));
                }}
                onContextMenu={(event) => {
                    onContextMenu?.(event);
                    event.preventDefault();
                    state.openMenu(at(event));
                }}
                onClick={(event) => {
                    onClick?.(event);
                    state.closeMenu();
                }}
                onKeyDown={(event) => {
                    onKeyDown?.(event);
                    if (event.key === 'Escape') state.closeMenu();
                }}
            >
                <Sprite id={sprite} />

                {settings.selectable ? <TouchBar /> : null}
                <Toolbar actions={actions} />
                {settings.filters ? <Filters /> : null}

                <div className={LOOK.main}>
                    {settings.selectable ? <SelectionBar /> : null}
                    {settings.selectable && touchPicker(state) ? <MovePicker touch /> : null}
                    {settings.sidebar ? (
                        <>
                            <Sidebar icons={(shortcuts ?? []).map((shortcut) => shortcut.icon)} />
                            <div className="nk-fm-scrim" style={hidden(state.sidebarOpen)} onClick={() => (state.sidebarOpen = false)} aria-hidden="true" />
                        </>
                    ) : null}
                    <Body empty={empty} />
                    {settings.details ? <Details /> : null}
                </div>

                <div className={settings.status}>
                    <span>{drawn ? (state.loading ? settings.words.loading : state.summary) : ''}</span>
                    <span className={LOOK.filtered} style={hidden(state.isFiltered && !state.loading)}>
                        {settings.words.filtered}
                    </span>
                </div>

                <DropOverlay />
                <Menu />
                {settings.creatable || settings.uploadable ? <Fab /> : null}
                {settings.uploadable ? (
                    <>
                        {settings.uploadPicker ? (
                            <input
                                type="file"
                                multiple
                                hidden
                                ref={(el) => engine.ref('filePicker', el)}
                                onChange={(event) => {
                                    state.startUploads([...(event.target.files ?? [])]);
                                    event.target.value = '';
                                }}
                            />
                        ) : null}
                        <Uploads />
                    </>
                ) : null}
                {settings.preview ? <Preview /> : null}

                <span className="sr-only" aria-live="polite">
                    {state.announcement}
                </span>
            </div>
        </Context.Provider>
    );
});
