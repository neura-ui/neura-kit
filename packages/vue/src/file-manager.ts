import { computed, defineComponent, h, mergeProps, onBeforeUnmount, onMounted, ref, toRaw, useId, watch, type CSSProperties, type PropType, type Ref, type VNode } from 'vue';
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
    type FileManagerSettings,
    type FileManagerShortcut as Shortcut,
    type FileManagerSort,
    type FileManagerUpload,
    type TreeRow,
    type Upload,
} from '../../shared/src/file-manager';
import { STAR_SOLID_PATH } from '../../shared/src/file-icons';
import type { OutlineIconName } from '../../shared/src/icons';
import { menuClass, type Stage } from '../../shared/src/presence';
import { cx } from '../../shared/src/utils';
import { useDrawing } from './alpine';
import { iconNode, type Icon as IconProp } from './icon';
import { OutlineIcon } from './icons';
import { useMenuPresence, usePresence } from './presence';
import { useNeuraKit } from './provider';
import { Spinner } from './spinner';

export interface FileManagerShortcut extends Shortcut {
    /** An icon: a component, a vnode or text; a house for the first, a folder for the others. */
    icon?: IconProp;
}

const EVENTS = {
    open: 'open', preview: 'preview', navigate: 'navigate', select: 'select', download: 'download', delete: 'delete', rename: 'rename', 'new-folder': 'newFolder', move: 'move', reorder: 'reorder', copy: 'copy',
    star: 'star', upload: 'upload', 'upload-cancel': 'uploadCancel', 'upload-retry': 'uploadRetry', 'upload-request': 'uploadRequest', search: 'search', 'search-scope': 'searchScope', sort: 'sort', view: 'view',
    filter: 'filter', shortcut: 'shortcut', 'thumb-size': 'thumbSize',
} as const;

type Entries = { items: FileManagerNode[]; path: string[] };

const HIDDEN = { display: 'none' } as const;
const hidden = (shown: unknown) => (shown ? undefined : HIDDEN);
const stop = (event: Event) => event.stopPropagation();
/** x-on:click.stop */
const stopped = (run: (event: MouseEvent) => void) => (event: MouseEvent) => {
    event.stopPropagation();
    run(event);
};
const valueOf = (event: Event) => (event.target as HTMLInputElement).value;

/** x-on:click.outside: a click elsewhere, on a panel that was there when it was made. */
function useOutside(el: Ref<HTMLElement | null>, shown: () => boolean, close: () => void) {
    let was = false;
    const before = () => void (was = shown());
    const outside = (event: MouseEvent) => {
        const target = event.target as Node | null;
        if (was && el.value && target?.isConnected && !el.value.contains(target)) close();
    };
    onMounted(() => {
        document.addEventListener('click', before, true);
        document.addEventListener('click', outside);
    });
    onBeforeUnmount(() => {
        document.removeEventListener('click', before, true);
        document.removeEventListener('click', outside);
    });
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

const Icon = (name: OutlineIconName, className?: string, shown: unknown = true) => h(OutlineIcon, { name, class: className, 'data-slot': 'icon', style: hidden(shown) });

const StarSolid = (className: string, shown: boolean) =>
    h('svg', { xmlns: 'http://www.w3.org/2000/svg', width: '24', height: '24', viewBox: '0 0 24 24', fill: 'currentColor', 'aria-hidden': 'true', 'data-slot': 'icon', class: className, style: hidden(shown) }, [
        h('path', { 'fill-rule': 'evenodd', 'clip-rule': 'evenodd', d: STAR_SOLID_PATH }),
    ]);

/** An entry's icon, by kind: one of the sprite's symbols. */
const KindIcon = ({ state, sprite }: Manager, entry: FileManagerEntry, className: string) => h('svg', { class: className }, [h('use', { href: `#${sprite}-${state.icon(entry)}` })]);

/** sprite.blade.php */
const Sprite = (id: string) =>
    h(
        'svg',
        { class: 'hidden', 'aria-hidden': 'true', focusable: 'false' },
        FILE_MANAGER_SYMBOLS.map(({ name, paths }) =>
            h(
                'symbol',
                { key: name, id: `${id}-${name}`, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor' },
                paths.map((d) => h('path', { key: d, d, 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })),
            ),
        ),
    );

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
                  draggable: state.canSortEntries && !state.editing ? 'true' : undefined,
                  onDragstart: (event: DragEvent) => state.onItemDragStart(event, entry),
                  onDragend: () => state.onItemDragEnd(),
                  onDragover: (event: DragEvent) => {
                      event.preventDefault();
                      state.onItemDragOver(event, entry);
                  },
                  onDragleave: (event: DragEvent) => state.onItemDragLeave(event, entry),
                  // Files from the desktop go on to the file manager's own drop.
                  onDrop: (event: DragEvent) => {
                      event.preventDefault();
                      if (state.drag.active) state.onItemDrop(event, entry);
                  },
              }
            : {}),
        onPointerdown: (event: PointerEvent) => state.onPressStart(event, entry),
        onClick: (event: MouseEvent) => state.select(entry, event),
        onDblclick: () => state.open(entry),
        onContextmenu: (event: MouseEvent) => {
            event.preventDefault();
            event.stopPropagation();
            state.openMenu(event, entry);
        },
    };
}

function EntryCheck({ state }: Manager, entry: FileManagerEntry, className: string) {
    const ticked = state.isSelected(entry.id);

    return h('input', { type: 'checkbox', class: cx(className, !ticked && LOOK.checkOff), checked: ticked, onClick: stop, onChange: () => state.toggle(entry), 'aria-label': entry.name });
}

/** name-field.blade.php */
function NameField({ state, settings }: Manager, entry: FileManagerEntry) {
    const { editing } = state;
    const mine = state.isEditing(entry.id);

    return h('span', { class: LOOK.field, style: hidden(mine), onClick: stop, onDblclick: stop, onMousedown: stop }, [
        h('input', {
            type: 'text',
            'data-fm-name-input': '',
            class: LOOK.fieldInput,
            value: mine ? editing!.draft : '',
            'aria-invalid': editing?.error ? 'true' : 'false',
            'aria-label': settings.words.rename,
            title: settings.words.renameHint,
            onInput: (event: Event) => {
                if (!state.editing) return;
                state.editing.draft = valueOf(event);
                state.editing.error = null;
            },
            onKeydown: (event: KeyboardEvent) => {
                event.stopPropagation();
                if (event.key === 'Enter') {
                    event.preventDefault();
                    state.commitName();
                } else if (event.key === 'Escape') {
                    event.preventDefault();
                    state.cancelName();
                }
            },
            onBlur: () => state.isEditing(entry.id) && state.cancelName(),
        }),
        h('span', { class: LOOK.fieldError, style: hidden(editing?.error), title: state.nameErrorText() }, state.nameErrorText()),
    ]);
}

function Star({ state, settings }: Manager, entry: FileManagerEntry, className: string, glyph: string) {
    const starred = !!entry.starred;

    return h(
        'button',
        {
            key: 'star',
            type: 'button',
            class: cx(className, starred && LOOK.starred),
            onClick: stopped(() => state.toggleStar(entry)),
            'aria-pressed': starred,
            'aria-label': `${starred ? settings.words.removeFromFavorites : settings.words.addToFavorites} — ${entry.name}`,
        },
        [StarSolid(glyph, starred), Icon('star', glyph, !starred)],
    );
}

const More = ({ state, settings }: Manager, entry: FileManagerEntry, className: string, glyph: string) =>
    h(
        'button',
        {
            key: 'more',
            type: 'button',
            class: className,
            'data-more': '',
            onClick: stopped((event) => state.openMenuAt(entry, event.currentTarget as HTMLElement)),
            'aria-label': `${settings.words.moreActions} — ${entry.name}`,
            title: settings.words.moreActions,
        },
        [Icon('ellipsis-horizontal', glyph)],
    );

/** row.blade.php */
function Row(manager: Manager, entry: FileManagerEntry) {
    const { state, settings } = manager;
    const { row, sizes, words } = settings;

    return h('li', { key: entry.id, ...entryProps(manager, entry), class: row.root }, [
        settings.multiple ? h('span', { class: LOOK.checkCell }, [EntryCheck(manager, entry, LOOK.check)]) : null,

        h('span', { class: LOOK.rowName }, [
            h('span', { class: row.badge, 'data-kind': entry.kind, 'aria-hidden': 'true' }, [
                entry.preview.kind === 'image' && entry.preview.src
                    ? h('img', { key: 'image', src: entry.preview.src, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' })
                    : h('svg', { key: 'kind', class: row.badgeIcon }, [h('use', { href: `#${manager.sprite}-${state.icon(entry)}` })]),
            ]),

            NameField(manager, entry),
            h('span', { class: LOOK.rowText, style: hidden(!state.isEditing(entry.id)) }, [
                h('button', { type: 'button', class: row.name, title: entry.name, onClick: stopped((event) => state.select(entry, event)), onDblclick: stopped(() => state.open(entry)) }, entry.name),
                state.isGlobalSearch && entry.pathNames
                    ? h('button', { type: 'button', class: row.place, onClick: stopped(() => state.reveal(entry)), title: words.revealInFolder }, [
                          Icon('folder', LOOK.placeIcon),
                          h('span', { class: LOOK.truncate }, [state.rootLabel, ...entry.pathNames].join(' / ')),
                      ])
                    : null,
            ]),
        ]),

        h('span', { class: row.kind }, entry.typeLabel),
        h('span', { class: row.size }, entry.sizeLabel),
        h('span', { class: row.modified, title: entry.modifiedTitle }, entry.modifiedLabel),

        h('span', { class: row.actions }, [
            settings.starrable ? Star(manager, entry, row.action, sizes.glyph) : null,
            More(manager, entry, row.action, sizes.glyph),
            entry.isFolder
                ? h('button', { key: 'enter', type: 'button', class: row.action, onClick: stopped(() => state.open(entry)), 'aria-label': entry.name }, [Icon('chevron-right', sizes.glyph)])
                : settings.downloadable
                  ? h('button', { key: 'download', type: 'button', class: row.action, onClick: stopped(() => state.action('download', entry)), 'aria-label': `${words.download} — ${entry.name}` }, [
                        Icon('arrow-down-tray', sizes.glyph),
                    ])
                  : null,
        ]),
    ]);
}

/** tile.blade.php */
function Tile(manager: Manager, entry: FileManagerEntry) {
    const { state, settings } = manager;
    const { tile } = settings;
    const { src, kind, duration } = entry.preview;

    return h('li', { key: entry.id, ...entryProps(manager, entry), class: tile.root }, [
        settings.selectable ? EntryCheck(manager, entry, LOOK.checkOnCard) : null,

        h('span', { class: LOOK.tilePicture, 'data-kind': entry.kind }, [
            src
                ? h('img', { key: 'picture', src, alt: '', loading: 'lazy', decoding: 'async', draggable: 'false', class: LOOK.tileImage })
                : h('span', { key: 'blank', class: LOOK.tileBlank, 'data-kind': entry.kind, 'aria-hidden': 'true' }, [KindIcon(manager, entry, LOOK.tileIcon)]),
            kind === 'video'
                ? h('span', { key: 'play', class: LOOK.tilePlay, 'aria-hidden': 'true' }, [
                      h('span', { class: LOOK.tilePlayDisc }, [h('svg', { viewBox: '0 0 24 24', class: LOOK.tilePlayIcon, fill: 'currentColor' }, [h('path', { d: 'M8 5v14l11-7Z' })])]),
                  ])
                : null,
            h('span', { key: 'duration', class: LOOK.tileDuration, style: hidden(duration) }, duration ?? ''),
            h('span', { key: 'badge', class: LOOK.tileBadge, 'data-kind': entry.kind, style: hidden(!src && entry.badge) }, entry.badge),
            h('span', { key: 'actions', class: LOOK.tileActions }, [settings.starrable ? Star(manager, entry, LOOK.hoverAction, LOOK.glyph4) : null, More(manager, entry, LOOK.hoverAction, LOOK.glyph4)]),
        ]),

        h('span', { class: LOOK.tileText }, [
            NameField(manager, entry),
            h('span', { class: tile.name, style: hidden(!state.isEditing(entry.id)), title: entry.name }, entry.name),
            h('span', { class: tile.meta, title: entry.modifiedTitle }, `${entry.sizeLabel} · ${entry.modifiedLabel}`),
        ]),
    ]);
}

/** folder-card.blade.php */
function FolderCard(manager: Manager, entry: FileManagerEntry) {
    const { state, settings } = manager;
    const { card } = settings;

    return h('li', { key: entry.id, ...entryProps(manager, entry), class: card.root }, [
        h('span', { class: LOOK.cardBadge, 'data-kind': entry.kind, 'aria-hidden': 'true' }, [KindIcon(manager, entry, LOOK.glyph4)]),
        h('span', { class: LOOK.cardText }, [
            NameField(manager, entry),
            h('span', { class: card.name, style: hidden(!state.isEditing(entry.id)), title: entry.name }, entry.name),
            h('span', { class: card.meta }, entry.sizeLabel),
        ]),
        settings.starrable ? Star(manager, entry, LOOK.hoverAction, LOOK.glyph4) : null,
        More(manager, entry, LOOK.hoverAction, LOOK.glyph4),
    ]);
}

/** The menu of a right click, on an entry or beside them. */
function Menu({ state, settings, drawn, newFolder, askUpload }: Manager) {
    const { menu, menuEntry: entry } = state;
    const { words, menuKey } = settings;
    const then = (run: () => void) => () => {
        state.closeMenu();
        run();
    };
    const item = (icon: OutlineIconName, text: string, run: () => void, { key: after = null as VNode | null, shown = true as unknown, className = settings.menuItem } = {}) =>
        h('button', { type: 'button', role: 'menuitem', class: className, style: hidden(shown), onClick: run }, [Icon(icon, LOOK.glyph4), h('span', null, text), after]);
    const keys = (text: string) => h('span', { class: menuKey }, text);
    const line = () => h('div', { class: LOOK.line });

    return h(
        'div',
        {
            'data-slot': 'file-manager-menu',
            'data-side': 'bottom',
            'data-align': 'start',
            class: `${LOOK.menu} ${menu.ready ? LOOK.menuReady : LOOK.menuWaiting}`,
            style: { left: `${menu.x}px`, top: `${menu.y}px`, ...hidden(menu.open) },
            onClick: stop,
            role: 'menu',
        },
        !drawn
            ? []
            : entry
              ? [
                    h('div', { key: 'entry' }, [
                        h('button', { type: 'button', role: 'menuitem', class: settings.menuItem, onClick: () => state.runMenu('open') }, [
                            Icon('folder-open', LOOK.glyph4, entry.isFolder),
                            Icon('eye', LOOK.glyph4, !entry.isFolder),
                            h('span', null, words.open),
                        ]),
                        item('eye', words.preview, () => state.runMenu('preview'), { shown: !entry.isFolder, key: keys(words.keySpace) }),
                        settings.starrable
                            ? h('button', { type: 'button', role: 'menuitem', class: settings.menuItem, onClick: then(() => state.toggleStar(entry)) }, [
                                  Icon('star', LOOK.glyph4),
                                  h('span', { style: hidden(!entry.starred) }, words.addToFavorites),
                                  h('span', { style: hidden(entry.starred) }, words.removeFromFavorites),
                              ])
                            : null,
                        line(),
                        item('document-duplicate', words.copy, then(() => state.copySelection()), { key: keys('Ctrl+C') }),
                        item('scissors', words.cut, then(() => state.cutSelection()), { key: keys('Ctrl+X') }),
                        settings.downloadable ? item('arrow-down-tray', words.download, () => state.runMenu('download'), { shown: !entry.isFolder }) : null,
                        settings.renamable ? item('pencil-square', words.rename, () => state.runMenu('rename')) : null,
                        ...(settings.deletable
                            ? [
                                  line(),
                                  item('trash', words.delete, () => state.runMenu('delete'), {
                                      className: settings.menuDanger,
                                      key: h('span', { class: menuKey, style: hidden(state.selected.length > 1) }, String(state.selected.length)),
                                  }),
                              ]
                            : []),
                    ]),
                ]
              : [
                    h('div', { key: 'folder' }, [
                        item('clipboard-document', words.paste, then(() => state.paste()), { shown: state.clipboard, key: keys('Ctrl+V') }),
                        settings.creatable ? item('folder-plus', words.newFolder, then(newFolder)) : null,
                        settings.uploadable ? item('arrow-up-tray', words.upload, then(askUpload)) : null,
                        settings.multiple
                            ? item(
                                  'check-circle',
                                  words.selectAll,
                                  then(() => {
                                      state.selected = state.entries.map((other) => other.id);
                                      state.emitSelection();
                                  }),
                              )
                            : null,
                    ]),
                ],
    );
}

/** A panel shown and shut by a button of its own: the menu of orders, what can be added. */
interface Panel {
    open: Ref<boolean>;
    el: Ref<HTMLElement | null>;
}

/** The order's button and its menu. */
function SortMenu({ state, settings }: Manager, { open, el }: Panel, motion: { mounted: boolean; stage: Stage }) {
    const { words } = settings;
    const pick = (column: FileManagerSort) => () => {
        state.sortBy(column);
        open.value = false;
    };

    return h('div', { class: 'relative', onKeydown: (event: KeyboardEvent) => event.key === 'Escape' && (open.value = false) }, [
        h('button', { type: 'button', class: settings.action, onClick: () => (open.value = !open.value), 'aria-expanded': open.value, 'aria-label': words.sortBy }, [Icon('bars-arrow-down', settings.sizes.glyph)]),

        h('div', { ref: el, 'data-side': 'bottom', 'data-align': 'end', class: menuClass(LOOK.sortMenu, motion.stage), style: hidden(motion.mounted) }, [
            ...FILE_MANAGER_SORTS.map(([column, word]) =>
                h('button', { key: column, type: 'button', class: settings.sortItem, onClick: pick(column) }, [
                    h('span', null, words[word]),
                    h('span', { class: LOOK.sortMark }, [Icon('bars-arrow-up', LOOK.glyph35, state.sortIcon(column) === 'asc'), Icon('bars-arrow-down', LOOK.glyph35, state.sortIcon(column) === 'desc')]),
                ]),
            ),
            ...(settings.sortable
                ? [
                      h('div', { key: 'line', class: LOOK.line }),
                      h('button', { key: 'manual', type: 'button', class: settings.sortItem, onClick: pick('manual') }, [
                          h('span', null, words.manualOrder),
                          h('span', { class: LOOK.sortMark }, [Icon('check', LOOK.glyph35, state.sort === 'manual')]),
                      ]),
                  ]
                : []),
        ]),
    ]);
}

function Search({ engine, state, settings }: Manager, setSearch: (el: unknown) => void) {
    const { words, searchLabel } = settings;
    const scope = (name: 'folder' | 'all', text: string) =>
        h('button', { type: 'button', class: `${settings.scope} ${state.searchScope === name ? LOOK.scopeOn : LOOK.scopeOff}`, onClick: () => state.setScope(name), 'aria-pressed': state.searchScope === name }, text);

    return [
        h(
            'button',
            {
                key: 'search-toggle',
                type: 'button',
                class: `${settings.action} ${LOOK.searchToggle}`,
                style: hidden(!state.searchExpanded),
                onClick: () => {
                    state.searchExpanded = true;
                    engine.nextTick(() => (engine.refs.search as HTMLInputElement | null)?.focus());
                },
                'aria-label': searchLabel,
            },
            [Icon('magnifying-glass', settings.sizes.glyph)],
        ),
        h('div', { key: 'search', class: cx(LOOK.search, state.searchExpanded && LOOK.searchOpen) }, [
            h('label', { class: LOOK.searchLabel }, [
                h('span', { class: 'sr-only' }, searchLabel),
                Icon('magnifying-glass', LOOK.searchIcon, !state.searching),
                h('span', { class: LOOK.searchBusy, style: hidden(state.searching) }, [h(Spinner, { variant: 'ring', size: 'xs', color: 'current' })]),
                h('input', {
                    type: 'search',
                    ref: setSearch as never,
                    value: state.search,
                    onInput: (event: Event) => (state.search = valueOf(event)),
                    onFocus: () => (state.searchFocus = true),
                    onBlur: () => {
                        state.searchFocus = false;
                        if (state.search === '') state.searchExpanded = false;
                    },
                    placeholder: searchLabel,
                    class: settings.searchField,
                }),
                h('button', { type: 'button', class: LOOK.searchClear, style: hidden(state.search.length > 0), onClick: () => (state.search = ''), 'aria-label': words.clearSearch }, [Icon('x-mark', LOOK.small)]),
            ]),

            settings.scopeToggle
                ? h(
                      'div',
                      { class: LOOK.scopes, role: 'group', 'aria-label': words.searchScope, style: hidden(state.searchFocus || state.search.length > 0), onMousedown: (event: MouseEvent) => event.preventDefault() },
                      [scope('folder', words.inThisFolder), scope('all', words.everywhere)],
                  )
                : null,
        ]),
    ];
}

/** The cards' size: followed as it slides, told once let go. */
function ThumbSize({ state, settings }: Manager) {
    const { thumbnailSize } = settings.words;

    return h('label', { style: hidden(state.view === 'grid'), class: LOOK.thumbs, title: thumbnailSize }, [
        Icon('squares-2x2', LOOK.thumbsSmall),
        h('span', { class: 'sr-only' }, thumbnailSize),
        h('input', {
            type: 'range',
            min: '1',
            max: '5',
            step: '1',
            class: LOOK.thumbsRange,
            value: state.thumbSize,
            onInput: (event: Event) => (state.thumbSize = Number(valueOf(event))),
            onChange: () => state.setThumbSize(state.thumbSize),
        }),
        Icon('stop', LOOK.thumbsLarge),
    ]);
}

function Toolbar(manager: Manager, sort: VNode, setSearch: (el: unknown) => void, actions: VNode[] | undefined) {
    const { state, settings, drawn, newFolder, askUpload } = manager;
    const { sizes, words } = settings;
    const trail = drawn ? state.visibleTrail : [];
    const top = state.path.length === 0;
    const view = (name: 'list' | 'grid', icon: OutlineIconName, text: string) =>
        h('button', { type: 'button', class: cx(settings.toggle, state.view === name && settings.toggled), onClick: () => state.setView(name), 'aria-pressed': state.view === name, 'aria-label': text }, [Icon(icon, sizes.glyph)]);

    return h('div', { key: 'bar', class: settings.bar, style: hidden(!state.touchSelect) }, [
        settings.sidebar
            ? h(
                  'button',
                  { type: 'button', class: `${settings.action} ${LOOK.narrowOnly}`, onClick: stopped(() => (state.sidebarOpen = !state.sidebarOpen)), 'aria-expanded': state.sidebarOpen, 'aria-label': words.openSidebar },
                  [Icon('bars-3', sizes.glyph)],
              )
            : null,
        h('button', { type: 'button', class: cx(settings.action, top && LOOK.up), onClick: () => state.goUp(), disabled: top, 'aria-label': words.goUp }, [Icon('arrow-left', sizes.glyph)]),

        h('nav', { class: LOOK.trail, 'aria-label': words.path }, [
            h(
                'ol',
                { class: LOOK.trailList, role: 'list' },
                trail.map((crumb, index) => {
                    const last = index === trail.length - 1;
                    return h('li', { key: crumb.id ?? 'root', class: LOOK.crumb }, [
                        Icon('chevron-right', LOOK.crumbSeparator, index > 0),
                        h(
                            'button',
                            {
                                type: 'button',
                                class: `${settings.crumb} ${last ? LOOK.crumbCurrent : LOOK.crumbOther}`,
                                'aria-current': last ? 'page' : undefined,
                                'aria-label': crumb.ellipsis ? words.goUp : undefined,
                                onClick: () => state.goTo(crumb.id),
                            },
                            crumb.name,
                        ),
                    ]);
                }),
            ),
        ]),

        h('div', { class: LOOK.tools }, [
            ...(settings.searchable ? Search(manager, setSearch) : []),
            sort,
            h('div', { class: LOOK.views, role: 'group', 'aria-label': words.view }, [view('list', 'list-bullet', words.listView), view('grid', 'squares-2x2', words.gridView)]),
            ThumbSize(manager),
            settings.details
                ? h(
                      'button',
                      { type: 'button', class: cx(settings.action, state.detailsOpen && LOOK.detailsOn), onClick: () => (state.detailsOpen = !state.detailsOpen), 'aria-pressed': state.detailsOpen, 'aria-label': words.details },
                      [Icon('information-circle', sizes.glyph)],
                  )
                : null,
            ...(actions ?? []),
            settings.creatable
                ? h('button', { key: 'create', type: 'button', class: settings.create, 'data-fm-toolbar-add': '', onClick: newFolder, title: words.newFolder }, [
                      Icon('folder-plus', sizes.glyph),
                      h('span', { class: LOOK.wideOnly }, words.newFolder),
                  ])
                : null,
            settings.uploadable
                ? h('button', { key: 'upload', type: 'button', class: settings.upload, 'data-fm-toolbar-add': '', onClick: askUpload }, [Icon('arrow-up-tray', sizes.glyph), h('span', { class: LOOK.wideOnly }, words.upload)])
                : null,
        ]),
    ]);
}

/** Selecting by touch: the selection's actions, in the toolbar's place. */
function TouchBar({ state, settings }: Manager) {
    const { words } = settings;
    const action = (icon: OutlineIconName, text: string, run: () => void, className: string = LOOK.touchAction) =>
        h('button', { type: 'button', class: `${settings.action} ${className}`, onClick: run, 'aria-label': text }, [Icon(icon, LOOK.glyph5)]);

    return h('div', { key: 'touch', 'data-fm-touch-bar': '', class: `${settings.bar} ${LOOK.touchBar}`, style: hidden(state.touchSelect) }, [
        action('x-mark', words.clearSelection, () => state.clearSelection()),
        h('span', { class: LOOK.touchCount }, [h('span', null, String(state.selected.length)), ` ${words.selected}`]),
        settings.downloadable ? action('arrow-down-tray', words.download, () => state.action('download')) : null,
        action('folder-arrow-down', words.move, () => (state.movePicker = true)),
        settings.deletable ? action('trash', words.delete, () => state.action('delete'), LOOK.touchDanger) : null,
    ]);
}

const touchPicker = (state: FileManagerComponent) => state.touchSelect && state.movePicker;

/** move-picker.blade.php. `touch`: on its own, the selection's bar being hidden. */
function MovePicker({ state, settings, drawn }: Manager, el: Ref<HTMLElement | null>, touch = false) {
    const { moveTo } = settings.words;

    return h(
        'div',
        {
            ref: el,
            'data-fm-move-picker': '',
            role: 'dialog',
            'aria-label': moveTo,
            class: LOOK.picker,
            style: touch ? TOUCH_PICKER_STYLE : hidden(state.movePicker),
            ...(touch ? { key: 'touch-picker', onClick: stop, onMousedown: stop } : {}),
            onKeydown: (event: KeyboardEvent) => {
                if (event.key !== 'Escape') return;
                event.stopPropagation();
                state.movePicker = false;
            },
        },
        [
            h('p', { class: LOOK.pickerTitle }, moveTo),
            h('ul', { class: LOOK.pickerList }, [
                h('li', { key: 'top' }, [
                    h('button', { type: 'button', class: LOOK.pickerHome, disabled: state.path.length === 0, onClick: () => state.moveTo(null) }, [
                        h('span', { class: LOOK.treeBadge, 'data-kind': 'folder', 'aria-hidden': 'true' }, [Icon('home', LOOK.glyph35)]),
                        h('span', { class: LOOK.truncate }, drawn ? state.rootLabel : ''),
                    ]),
                ]),
                ...(drawn ? state.moveRows : []).map((row) =>
                    h('li', { key: `at ${row.path.join('/')}` }, [
                        h('button', { type: 'button', class: LOOK.pickerRow, style: { paddingInlineStart: treeIndent(row, 0.375) }, disabled: !state.canMoveTo(row.id), onClick: () => state.moveTo(row.id) }, [
                            h('span', { class: LOOK.treeBadge, 'data-kind': 'folder', 'aria-hidden': 'true' }, [Icon('folder', LOOK.glyph35)]),
                            h('span', { class: LOOK.truncate }, row.name),
                        ]),
                    ]),
                ),
            ]),
        ],
    );
}

/** selection-bar.blade.php */
function SelectionBar(manager: Manager, picker: Ref<HTMLElement | null>) {
    const { state, settings } = manager;
    const { words } = settings;
    const { length } = state.selected;
    const action = (icon: OutlineIconName, text: string, run: () => void, more: Record<string, unknown> = {}) =>
        h('button', { type: 'button', class: LOOK.barButton, onClick: run, ...more }, [Icon(icon, LOOK.glyph4), h('span', { class: LOOK.barText }, text)]);

    return h(
        'div',
        {
            key: 'selection',
            'data-fm-selection-bar': '',
            role: 'toolbar',
            'aria-label': words.selectionActions,
            class: 'nk-fm-selection-bar',
            // By touch its actions are at the top.
            style: hidden(length > 0 && !state.touchSelect),
            onClick: stop,
            onMousedown: stop,
        },
        [
            h('span', { class: LOOK.barCount }, [
                h('span', null, String(length)),
                ` ${words.selected}`,
                h('span', { class: LOOK.barSize, style: hidden(state.selectionSize !== '0 B') }, [' · ', h('span', null, state.selectionSize)]),
            ]),

            settings.downloadable ? action('arrow-down-tray', words.download, () => state.action('download')) : null,
            h('span', { class: 'relative' }, [action('folder-arrow-down', words.move, () => (state.movePicker = true), { 'aria-expanded': state.movePicker }), touchPicker(state) ? null : MovePicker(manager, picker)]),
            settings.renamable ? action('pencil-square', words.rename, () => state.startRename(state.selectedEntries[0]), { style: hidden(length === 1) }) : null,
            settings.deletable ? action('trash', words.delete, () => state.action('delete'), { class: LOOK.barDanger }) : null,

            h('span', { class: LOOK.barLine, 'aria-hidden': 'true' }),
            h('button', { type: 'button', class: LOOK.barClose, onClick: () => state.clearSelection(), 'aria-label': words.clearSelection }, [Icon('x-mark', LOOK.glyph4)]),
        ],
    );
}

function Branch({ state, settings }: Manager, row: TreeRow) {
    const { words } = settings;
    const here = state.isOpenFolder(row);
    const over = state.treeDrop === row.id;

    return h(
        'li',
        {
            key: row.path.join('/'),
            role: 'treeitem',
            'aria-expanded': row.hasChildren ? row.expanded : undefined,
            'aria-selected': here,
            class: 'nk-fm-tree-row',
            'data-current': here || undefined,
            'data-drop': over || undefined,
            style: { paddingInlineStart: treeIndent(row, 0.25) },
            onDragover: (event: DragEvent) => state.onTreeDragOver(event, row),
            onDragleave: () => state.treeDrop === row.id && (state.treeDrop = null),
            onDrop: (event: DragEvent) => {
                event.preventDefault();
                if (!state.drag.active) return;
                event.stopPropagation();
                state.onTreeDrop(event, row);
            },
        },
        [
            h('button', { type: 'button', class: cx(LOOK.treeToggle, !row.hasChildren && 'invisible'), onClick: stopped(() => state.toggleFolder(row.id)), 'aria-label': row.expanded ? words.collapse : words.expand }, [
                h('span', { class: cx(LOOK.treeArrow, row.expanded && 'rotate-90') }, [Icon('chevron-right', LOOK.glyph35)]),
            ]),
            h('button', { type: 'button', class: LOOK.treeName, onClick: () => state.openFolder(row.path) }, [
                h('span', { class: LOOK.treeBadge, 'data-kind': 'folder', 'aria-hidden': 'true' }, [Icon('folder', LOOK.glyph35)]),
                h('span', { class: LOOK.truncate }, row.name),
                h('span', { class: LOOK.treeDrop, style: hidden(over) }, words.dropHere),
            ]),
        ],
    );
}

/** sidebar.blade.php */
function Sidebar(manager: Manager, icons: Array<IconProp | undefined>) {
    const { state, settings, drawn } = manager;
    const { shortcuts, words } = settings;
    const rows = drawn ? state.treeRows : [];

    return h(
        'aside',
        {
            key: 'sidebar',
            'data-fm-sidebar': '',
            class: settings.sidebarClass,
            'data-open': state.sidebarOpen || undefined,
            'aria-label': words.foldersTree,
            onKeydown: (event: KeyboardEvent) => {
                if (event.key !== 'Escape') return;
                event.stopPropagation();
                state.sidebarOpen = false;
            },
        },
        [
            ...shortcuts.map((shortcut, index) =>
                h('button', { key: `to ${shortcut.id}`, type: 'button', class: 'nk-fm-side-item', 'aria-current': drawn && state.activeShortcut === shortcut.id ? 'page' : undefined, onClick: () => state.pickShortcut(shortcut.id) }, [
                    icons[index] === undefined ? Icon(index === 0 ? 'home' : 'folder', LOOK.sideIcon) : iconNode(icons[index], undefined, LOOK.sideIcon, 'icon'),
                    h('span', { class: LOOK.truncate }, shortcut.label),
                ]),
            ),
            shortcuts.length === 0
                ? h(
                      'button',
                      {
                          key: 'home',
                          type: 'button',
                          class: 'nk-fm-side-item',
                          'aria-current': state.path.length === 0 ? 'page' : undefined,
                          onClick: () => {
                              state.goTo(null);
                              state.sidebarOpen = false;
                          },
                      },
                      [Icon('home', LOOK.sideIcon), h('span', { class: LOOK.truncate }, words.home)],
                  )
                : null,

            h('p', { key: 'title', class: LOOK.sideTitle, style: hidden(rows.length > 0) }, words.folders),

            h(
                'ul',
                { key: 'tree', role: 'tree', 'aria-label': words.foldersTree, class: LOOK.tree },
                rows.map((row) => Branch(manager, row)),
            ),
        ],
    );
}

/** details.blade.php */
function Details(manager: Manager) {
    const { state, settings, drawn } = manager;
    const { panel, words } = settings;
    const entry = drawn ? state.detailed : null;
    const line = (term: string, value: string, className = panel.term, valueClass = panel.value) => h('div', { class: LOOK.panelLine }, [h('dt', { class: className }, term), h('dd', { class: valueClass }, value)]);

    return h('aside', { key: 'details', class: panel.root, style: hidden(state.detailsOpen), 'aria-label': words.details }, [
        h('div', { class: LOOK.panelHead }, [
            h('p', { class: panel.title }, words.details),
            h('button', { type: 'button', class: LOOK.panelClose, onClick: () => (state.detailsOpen = false), 'aria-label': words.close }, [Icon('x-mark', LOOK.glyph35)]),
        ]),

        h('div', { class: LOOK.panelBody }, [
            drawn && !entry ? h('p', { key: 'none', class: panel.none }, words.selectItemForDetails) : null,
            entry
                ? h('div', { key: 'entry', class: 'space-y-4', 'data-kind': entry.kind }, [
                      h('div', { class: LOOK.panelCard }, [
                          entry.thumbnail
                              ? h('img', { key: 'image', src: entry.thumbnail, alt: entry.name, class: LOOK.panelImage })
                              : h('span', { key: 'kind', class: LOOK.panelBadge, 'data-kind': entry.kind, 'aria-hidden': 'true' }, [KindIcon(manager, entry, LOOK.panelIcon)]),
                          h('p', { class: panel.name }, entry.name),
                          h('p', { class: panel.kind }, entry.extension || entry.typeLabel),
                      ]),

                      h('dl', { class: 'space-y-2' }, [
                          line(words.size, entry.sizeLabel),
                          line(words.modified, entry.modifiedTitle || entry.modifiedLabel),
                          line(words.type, entry.typeLabel),
                          line(words.path, state.trail.map((crumb) => crumb.name).join(' / '), panel.pathTerm, panel.pathValue),
                      ]),

                      h('div', { class: 'flex gap-2' }, [
                          h('button', { type: 'button', class: panel.action, onClick: () => state.open(entry) }, [
                              Icon('folder-open', LOOK.glyph35, entry.isFolder),
                              Icon('eye', LOOK.glyph35, !entry.isFolder),
                              words.open,
                          ]),
                          settings.downloadable
                              ? h('button', { type: 'button', class: panel.action, style: hidden(!entry.isFolder), onClick: () => state.action('download', entry) }, [Icon('arrow-down-tray', LOOK.glyph35), words.download])
                              : null,
                      ]),
                  ])
                : null,
        ]),
    ]);
}

/** fab.blade.php */
function Fab({ state, settings, newFolder, askUpload }: Manager, { open, el }: Panel) {
    const { words } = settings;
    const item = (icon: OutlineIconName, text: string, run: () => void) =>
        h(
            'button',
            {
                type: 'button',
                role: 'menuitem',
                class: LOOK.fabItem,
                onClick: () => {
                    open.value = false;
                    run();
                },
            },
            [Icon(icon, LOOK.glyph4), ` ${text}`],
        );

    return h(
        'div',
        {
            key: 'fab',
            ref: el,
            'data-fm-fab': '',
            class: 'nk-fm-fab',
            style: hidden(!state.touchSelect),
            onKeydown: (event: KeyboardEvent) => {
                if (event.key !== 'Escape') return;
                event.stopPropagation();
                open.value = false;
            },
        },
        [
            h('div', { class: LOOK.fabMenu, style: hidden(open.value), role: 'menu' }, [
                settings.creatable ? item('folder-plus', words.newFolder, newFolder) : null,
                settings.uploadable ? item('arrow-up-tray', words.upload, askUpload) : null,
            ]),
            h('button', { type: 'button', class: 'nk-fm-fab-button', onClick: () => (open.value = !open.value), 'aria-expanded': open.value, 'aria-label': words.add }, [Icon('plus', LOOK.glyph6)]),
        ],
    );
}

function UploadLine({ state, settings }: Manager, upload: Upload) {
    const { words } = settings;
    const { status } = upload;

    return h('li', { key: upload.id, class: 'flex flex-col gap-1.5', 'data-status': status }, [
        h('div', { class: LOOK.uploadLine }, [
            h('span', { class: cx(LOOK.uploadName, status === 'failed' && LOOK.uploadNameFailed), title: upload.name }, upload.name),

            h('span', { class: LOOK.uploadWord, style: hidden(status === 'waiting') }, words.waiting),
            h('span', { class: LOOK.uploadPercent, style: hidden(status === 'sending') }, `${upload.progress} %`),
            h('span', { class: LOOK.uploadWord, style: hidden(status === 'cancelled') }, words.cancelled),
            h('span', { class: LOOK.uploadDone, style: hidden(status === 'done'), role: 'img', 'aria-label': words.uploaded }, [Icon('check', LOOK.glyph4)]),
            h('span', { class: LOOK.uploadFailed, style: hidden(status === 'failed') }, upload.message || words.failed),

            h(
                'button',
                { type: 'button', class: LOOK.uploadCancel, style: hidden(status === 'waiting' || status === 'sending'), onClick: () => state.cancelUpload(upload.id), 'aria-label': `${words.cancelUpload} — ${upload.name}` },
                [Icon('x-mark', LOOK.glyph35)],
            ),
            h('button', { type: 'button', class: LOOK.uploadRetry, style: hidden(status === 'failed'), onClick: () => state.retryUpload(upload.id) }, words.retry),
        ]),
        h('div', { class: LOOK.uploadTrack, style: hidden(status === 'sending') }, [h('div', { class: LOOK.uploadBar, style: { width: `${upload.progress}%` } })]),
    ]);
}

/** uploads.blade.php */
function Uploads(manager: Manager) {
    const { state, settings, drawn } = manager;
    const { words } = settings;
    const { uploads, uploadsCollapsed: folded } = state;

    return h('section', { key: 'uploads', 'data-fm-uploads': '', 'aria-live': 'polite', 'aria-label': words.uploads, class: 'nk-fm-uploads', style: hidden(state.uploadsOpen && uploads.length > 0), onClick: stop }, [
        h('div', { class: LOOK.uploadsHead }, [
            h('span', { class: LOOK.uploadsTitle }, drawn ? state.uploadTitle : ''),
            h('button', { type: 'button', class: LOOK.uploadsAction, onClick: () => (state.uploadsCollapsed = !folded), 'aria-expanded': !folded, 'aria-label': words.collapse }, [
                h('span', { class: cx(LOOK.treeArrow, folded && 'rotate-180') }, [Icon('chevron-down', LOOK.glyph4)]),
            ]),
            h('button', { type: 'button', class: LOOK.uploadsClose, onClick: () => state.closeUploads(), disabled: state.uploadSummaryNow.active > 0, 'aria-label': words.close }, [Icon('x-mark', LOOK.glyph4)]),
        ]),

        h(
            'ul',
            { class: LOOK.uploadsList, style: hidden(!folded) },
            uploads.map((upload) => UploadLine(manager, upload)),
        ),
    ]);
}

/** The file itself in the viewer, as its kind allows. */
function Shown(manager: Manager, entry: FileManagerEntry) {
    const { state, settings } = manager;
    const mode = state.previewMode;
    const failed = () => void (state.previewFailed = true);
    if (mode === 'image')
        return h('img', {
            key: mode,
            src: entry.url,
            alt: entry.name,
            draggable: 'false',
            class: cx(LOOK.lookImage, state.previewZoom > 1 && LOOK.lookImageZoomed),
            style: { transform: `translate(${state.previewPan.x}px, ${state.previewPan.y}px) scale(${state.previewZoom})` },
            onPointerdown: (event: PointerEvent) => state.startPreviewPan(event),
            onError: failed,
        });
    if (mode === 'thumbnail') return h('img', { key: mode, src: entry.thumbnail, alt: entry.name, draggable: 'false', class: LOOK.lookThumbnail, onError: failed });
    if (mode === 'video') return h('video', { key: mode, src: entry.url, poster: entry.thumbnail || undefined, controls: true, preload: 'metadata', class: LOOK.lookVideo, onError: failed });
    if (mode === 'audio') return h('audio', { key: mode, src: entry.url, controls: true, preload: 'metadata', class: LOOK.lookAudio, onError: failed });
    if (mode === 'pdf') return h('iframe', { key: mode, src: entry.url, title: entry.name, class: LOOK.lookPdf });
    if (mode === 'text') return h('pre', { key: mode, class: LOOK.lookText }, state.previewText ?? '');
    if (mode === 'loading') return h(Spinner, { key: mode, variant: 'ring', size: 'md', color: 'current' });

    return h('div', { key: mode, class: LOOK.lookNone }, [
        h('span', { class: LOOK.lookNoneBadge, 'data-kind': entry.kind, 'aria-hidden': 'true' }, [KindIcon(manager, entry, LOOK.tileIcon)]),
        h('p', { class: LOOK.lookNoneText }, settings.words.noPreview),
        settings.downloadable ? h('button', { type: 'button', class: LOOK.lookNoneDownload, onClick: () => state.action('download', entry) }, [Icon('arrow-down-tray', LOOK.glyph4), ` ${settings.words.download}`]) : null,
    ]);
}

function Viewer(manager: Manager, entry: FileManagerEntry) {
    const { state, settings } = manager;
    const { words } = settings;
    const list = state.previewList;
    const index = state.previewIndex();
    const button = (name: string, className: string, icon: OutlineIconName, glyph: string, run: () => void, more: Record<string, unknown> = {}) =>
        h('button', { key: name, type: 'button', class: className, onClick: run, ...more, 'aria-label': name }, [Icon(icon, glyph)]);

    return h('div', { key: 'viewer', class: LOOK.lookInside }, [
        h('div', { class: LOOK.lookHead }, [
            h('span', { class: LOOK.cardBadge, 'data-kind': entry.kind, 'aria-hidden': 'true' }, [KindIcon(manager, entry, LOOK.glyph4)]),
            h('span', { class: LOOK.cardText }, [h('span', { class: LOOK.lookName }, entry.name), h('span', { class: LOOK.lookMeta }, state.previewMeta())]),
            h('span', { class: LOOK.lookPlace }, state.previewPosition()),
            settings.downloadable
                ? h('button', { type: 'button', class: LOOK.lookDownload, onClick: () => state.action('download', entry) }, [Icon('arrow-down-tray', LOOK.glyph4), h('span', { class: LOOK.barText }, words.download)])
                : null,
            h('button', { type: 'button', class: LOOK.lookOpen, onClick: () => state.emit('open', { item: state.raw(entry), path: [...state.path] }) }, words.open),
            button(words.closePreview, LOOK.control, 'x-mark', LOOK.glyph5, () => state.closePreview()),
        ]),

        h('div', { class: LOOK.lookFile, onWheel: (event: WheelEvent) => state.onPreviewWheel(event) }, [
            button(words.previous, LOOK.lookPrevious, 'chevron-left', LOOK.glyph5, () => state.previewStep(-1), { disabled: index <= 0 }),
            Shown(manager, entry),
            button(words.next, LOOK.lookNext, 'chevron-right', LOOK.glyph5, () => state.previewStep(1), { disabled: index >= list.length - 1 }),

            h('div', { key: 'zoom', class: LOOK.zoom, style: hidden(state.previewMode === 'image') }, [
                button(words.zoomOut, LOOK.zoomButton, 'minus', LOOK.glyph4, () => state.zoomPreview(-1)),
                h('span', { class: LOOK.zoomPercent }, `${Math.round(state.previewZoom * 100)} %`),
                button(words.zoomIn, LOOK.zoomButton, 'plus', LOOK.glyph4, () => state.zoomPreview(1)),
                h('button', { type: 'button', class: LOOK.zoomFit, onClick: () => state.fitPreview() }, words.fit),
            ]),
        ]),

        h(
            'div',
            { class: LOOK.strip, role: 'list', 'aria-label': words.filesTitle },
            list.map((item) =>
                h(
                    'button',
                    {
                        key: item.id,
                        type: 'button',
                        role: 'listitem',
                        class: `${LOOK.stripItem} ${item.id === entry.id ? LOOK.stripCurrent : LOOK.stripOther}`,
                        'aria-current': item.id === entry.id ? 'true' : undefined,
                        'aria-label': item.name,
                        onClick: () => state.openPreview(item),
                    },
                    [
                        item.preview.src
                            ? h('img', { key: 'image', src: item.preview.src, alt: '', loading: 'lazy', class: LOOK.tileImage })
                            : h('span', { key: 'kind', class: LOOK.tileBlank, 'data-kind': item.kind, 'aria-hidden': 'true' }, [KindIcon(manager, item, LOOK.glyph5)]),
                    ],
                ),
            ),
        ),
    ]);
}

/** preview.blade.php */
function Preview(manager: Manager, setPreview: (el: unknown) => void) {
    const { state, drawn } = manager;
    const entry = drawn ? state.previewEntry : null;

    return h(
        'div',
        {
            key: 'preview',
            'data-fm-preview': '',
            role: 'dialog',
            'aria-modal': 'true',
            'aria-label': entry ? entry.name : '',
            tabindex: '-1',
            ref: setPreview as never,
            class: LOOK.look,
            style: hidden(entry),
            onKeydown: (event: KeyboardEvent) => {
                event.stopPropagation();
                state.onPreviewKey(event);
            },
            onClick: stop,
            onContextmenu: stop,
        },
        entry ? [Viewer(manager, entry)] : [],
    );
}

function Body(manager: Manager, refs: { folderGrid(el: unknown): void; grid(el: unknown): void }, empty: VNode[] | undefined) {
    const { state, settings, drawn } = manager;
    const { columns, words } = settings;
    const { loading, view, lasso } = state;
    const entries = drawn ? state.entries : [];
    const folders = drawn ? state.folderEntries : [];
    const files = drawn ? state.fileEntries : [];
    const head = (column: FileManagerSort, text: string, className: string) =>
        h('button', { type: 'button', class: className, onClick: () => state.sortBy(column), 'aria-sort': state.sort === column ? (state.direction === 'asc' ? 'ascending' : 'descending') : 'none' }, [
            `${text} `,
            Icon('bars-arrow-up', LOOK.small, state.sortIcon(column) === 'asc'),
            ' ',
            Icon('bars-arrow-down', LOOK.small, state.sortIcon(column) === 'desc'),
        ]);

    return h(
        'div',
        {
            key: 'body',
            class: cx(settings.body, state.selected.length > 0 && !state.touchSelect && LOOK.bodySelected),
            tabindex: '0',
            role: 'listbox',
            'aria-multiselectable': settings.multiple ? 'true' : undefined,
            'aria-label': words.files,
            onKeydown: (event: KeyboardEvent) => state.onKeydown(event),
            onClick: (event: MouseEvent) => event.target === event.currentTarget && state.onBodyClick(),
            onPointerdown: (event: PointerEvent) => state.startLasso(event),
        },
        [
            h('div', { class: 'nk-fm-lasso', style: lasso ? lassoStyle(lasso) : HIDDEN }),
            h(
                'ul',
                { style: hidden(loading), class: 'animate-pulse', role: 'presentation', 'aria-hidden': 'true' },
                FILE_MANAGER_LOADING.map((width, index) =>
                    h('li', { key: index, class: settings.loadingRow }, [
                        h('span', { class: settings.loadingIcon }),
                        h('span', { class: LOOK.loadingName, style: { maxWidth: `${width}%` } }),
                        h('span', { class: LOOK.loadingSize }),
                        h('span', { class: LOOK.loadingDate }),
                    ]),
                ),
            ),

            h('div', { style: hidden(view === 'list' && !loading) }, [
                h('div', { class: settings.head }, [
                    settings.multiple
                        ? h('span', { class: LOOK.checkCell }, [
                              // Half ticked is a property alone: there is no attribute for it.
                              h('input', { type: 'checkbox', class: LOOK.checkAll, checked: state.allSelected, indeterminate: drawn ? state.someSelected : undefined, onChange: () => state.toggleAll(), 'aria-label': words.selectAll }),
                          ])
                        : null,
                    head('name', words.name, columns.name),
                    head('kind', words.type, columns.kind),
                    head('size', words.size, columns.size),
                    head('modified', words.modified, columns.modified),
                    h('span', { class: settings.actionsWidth }),
                ]),

                h(
                    'ul',
                    { role: 'list', 'data-fm-list': '' },
                    entries.map((entry) => Row(manager, entry)),
                ),
            ]),

            h('div', { style: { '--nk-fm-thumb': `${state.thumbWidth}px`, ...hidden(view === 'grid' && !loading) }, class: LOOK.grids }, [
                h('section', { style: hidden(folders.length > 0), 'aria-label': words.folders }, [
                    h('p', { class: settings.section, style: hidden(files.length > 0) }, words.folders),
                    h(
                        'ul',
                        { class: 'nk-fm-grid nk-fm-grid-folders', role: 'list', ref: refs.folderGrid as never },
                        folders.map((entry) => FolderCard(manager, entry)),
                    ),
                ]),
                h('section', { style: hidden(files.length > 0), 'aria-label': words.filesTitle }, [
                    h('p', { class: settings.section, style: hidden(folders.length > 0) }, words.filesTitle),
                    h(
                        'ul',
                        { class: 'nk-fm-grid', role: 'list', ref: refs.grid as never },
                        files.map((entry) => Tile(manager, entry)),
                    ),
                ]),
            ]),

            h(
                'div',
                { style: hidden(drawn && entries.length === 0 && !loading), class: LOOK.empty },
                empty ?? [
                    h('span', { class: LOOK.emptyMark }, [Icon('folder-open', LOOK.glyph6)]),
                    h('p', { class: settings.emptyTitle }, drawn ? (state.isFiltered ? words.noResultsFound : words.emptyFolder) : ''),
                    h('p', { class: settings.emptyText }, drawn ? (state.isFiltered ? words.tryDifferentSearch : words.dropFilesHere) : ''),
                ],
            ),
        ],
    );
}

function Filters({ state, settings, drawn }: Manager) {
    const { words } = settings;
    const groups = drawn ? state.filterGroups : [];

    return h('div', { key: 'filters', 'data-fm-filters': '', class: LOOK.filters, role: 'group', 'aria-label': words.filterByType, style: hidden(groups.length > 1) }, [
        h('button', { key: 'every group', type: 'button', class: settings.chip, onClick: () => state.setKindFilter(null), 'aria-pressed': state.kindFilter === null }, words.fmGroupAll),
        ...groups.map((group) =>
            h('button', { key: group, type: 'button', class: settings.chip, onClick: () => state.setKindFilter(group), 'aria-pressed': state.kindFilter === group }, [
                h('span', { class: 'nk-fm-chip-dot', 'data-kind': state.groupKind(group), 'aria-hidden': 'true' }),
                h('span', null, state.groupLabel(group)),
            ]),
        ),
    ]);
}

/**
 * <neura::file-manager> in Vue, drawn as its Blade views draw it and run as its Alpine script
 * runs it (shared/src/file-manager.ts): files and folders in a list or a grid, searched, sorted
 * and filtered, chosen by click, keys, box or touch, renamed in place, moved by drag, by the
 * folder list or by cut and paste, looked at over the list, and sent by `upload`. The component
 * changes its own tree and tells the app; a new `items` list takes its place.
 */
export const FileManager = defineComponent({
    name: 'NeuraFileManager',
    inheritAttrs: false,
    props: {
        /** The files and folders at the top, a folder's in its `children`. */
        items: { type: Array as PropType<FileManagerNode[]>, default: undefined },
        view: { type: String as PropType<'list' | 'grid' | (string & {}) | null>, default: undefined },
        sort: { type: String as PropType<FileManagerSort>, default: undefined },
        direction: { type: String as PropType<'asc' | 'desc'>, default: undefined },
        sortable: { type: Boolean, default: undefined },
        selectable: { type: Boolean, default: undefined },
        multiple: { type: Boolean, default: undefined },
        searchable: { type: Boolean, default: undefined },
        searchMode: { type: String as PropType<'local' | 'remote'>, default: undefined },
        searchScope: { type: String as PropType<'folder' | 'all'>, default: undefined },
        /** In ms, before a remote search is told. */
        searchDelay: { type: [Number, String], default: undefined },
        searchPlaceholder: { type: String as PropType<string | null>, default: undefined },
        scopeToggle: { type: Boolean, default: undefined },
        /** What a search keeps, in the place of a match on the name. */
        searchMatcher: { type: Function as PropType<FileManagerMatcher | null>, default: undefined },
        details: { type: Boolean, default: undefined },
        uploadable: { type: Boolean, default: undefined },
        creatable: { type: Boolean, default: undefined },
        downloadable: { type: Boolean, default: undefined },
        deletable: { type: Boolean, default: undefined },
        renamable: { type: Boolean, default: undefined },
        loading: { type: Boolean, default: undefined },
        rootLabel: { type: String as PropType<string | null>, default: undefined },
        height: { type: String as PropType<string | null>, default: undefined },
        size: { type: String as PropType<string | null>, default: undefined },
        rounded: { type: String as PropType<string | null>, default: undefined },
        shadow: { type: String as PropType<string | null>, default: undefined },
        color: { type: String as PropType<string | null>, default: undefined },
        /** The cards' size, 1 to 5. */
        thumbSize: { type: [Number, String], default: undefined },
        filters: { type: Boolean, default: undefined },
        sidebar: { type: Boolean, default: undefined },
        /** The side panel's first buttons; the first is "home". */
        shortcuts: { type: Array as PropType<FileManagerShortcut[]>, default: undefined },
        /** False: "New folder" only tells the app. */
        inlineCreate: { type: Boolean, default: undefined },
        /** False: a file opened is told (`open`), not shown. */
        preview: { type: Boolean, default: undefined },
        /** False: "Upload" only tells the app (`uploadRequest`). */
        uploadPicker: { type: Boolean, default: undefined },
        starrable: { type: Boolean, default: undefined },
        /** Sends one file: two at once, `signal` aborted when it is cancelled or the component goes, called again by Retry. */
        upload: { type: Function as PropType<FileManagerUpload>, default: undefined },
    },
    emits: {
        /** A file opened (`preview` off, or Open in the viewer). */
        open: (_detail: { item: FileManagerNode; path: string[] }) => true,
        /** A file shown in the viewer. */
        preview: (_detail: { item: FileManagerNode; path: string[] }) => true,
        /** Another folder open: `folder`, its id, null at the top. */
        navigate: (_detail: { path: string[]; folder: string | null }) => true,
        select: (_detail: { items: FileManagerNode[] }) => true,
        download: (_detail: Entries) => true,
        /** Asked to delete: the entries stay until `items` comes without them. */
        delete: (_detail: Entries) => true,
        /** Renamed in place: `items` holds the entry as it was. */
        rename: (_detail: Entries & { name: string }) => true,
        /** A folder named (`name`, absent with `inlineCreate` off): shown dimmed until `items` comes with it. */
        newFolder: (_detail: { path: string[]; name?: string }) => true,
        /** Entries moved into a folder (`target`, null: the top). */
        move: (_detail: Entries & { target: FileManagerNode | null; position: 'inside' }) => true,
        /** Entries put in another order: `order`, the open folder's ids. */
        reorder: (_detail: Entries & { order: string[]; target: FileManagerNode | null; position: FileManagerDropPosition }) => true,
        /** Copied entries pasted: the copy is the app's to make. */
        copy: (_detail: Entries & { target: FileManagerNode | null }) => true,
        star: (_detail: { item: FileManagerNode; starred: boolean }) => true,
        /** Files given: each with the id its progress is told by. */
        upload: (_detail: { files: File[]; path: string[]; uploads: Array<{ id: string; name: string; size: number; file: File }> }) => true,
        uploadCancel: (_detail: { id: string }) => true,
        uploadRetry: (_detail: { id: string; file: File | null }) => true,
        /** Upload clicked, with `uploadPicker` off. */
        uploadRequest: (_detail: { path: string[] }) => true,
        /** A remote search, `searchDelay` after the last key: put what it finds in `items`. */
        search: (_detail: { query: string; scope: 'folder' | 'all'; path: string[] }) => true,
        searchScope: (_detail: { scope: 'folder' | 'all'; query: string }) => true,
        sort: (_detail: { sort: FileManagerSort; direction: 'asc' | 'desc' }) => true,
        view: (_detail: { view: 'list' | 'grid' }) => true,
        filter: (_detail: { kind: string | null }) => true,
        shortcut: (_detail: { id: string }) => true,
        thumbSize: (_detail: { size: number }) => true,
    },
    setup(props, { attrs, emit, slots }) {
        const kit = useNeuraKit();
        const { version, page } = useDrawing();
        const root = ref<HTMLElement | null>(null);
        const drawn = ref(false);
        const settings = computed(() => {
            const { items: _items, searchMatcher: _matcher, upload: _upload, ...rest } = props;
            return fileManagerSettings(rest, kit.value.config, (key) => kit.value.t(key), kit.value.locale);
        });
        const options = () => ({ ...settings.value.engine, searchMatcher: props.searchMatcher ? ((...given) => props.searchMatcher!(...given)) as FileManagerMatcher : null });
        const items = () => (toRaw(props.items) ?? []) as FileManagerNode[];
        const sprite = `nk-fm-${(useId() ?? '').replace(/\W/g, '')}`;

        const engine = createFileManager(
            { ...options(), items: items() },
            {
                t: (key, params, otherwise) => kit.value.t(key, params, otherwise),
                upload: () => props.upload,
                tell: (name, detail) => (emit as (event: string, detail: unknown) => void)(EVENTS[name as keyof typeof EVENTS], detail),
            },
            page,
        );
        const { state } = engine;
        onMounted(() => {
            engine.start(root.value);
            drawn.value = true;
        });
        onBeforeUnmount(() => engine.stop());

        // The words, what a search keeps, the props and the app's list, when they change.
        watch(
            [() => kit.value.t, () => props.searchMatcher],
            () => {
                engine.reword();
                version.value++;
            },
        );
        watch(
            () => JSON.stringify([settings.value.engine, Boolean(props.searchMatcher)]),
            () => engine.configure(options()),
            { flush: 'post' },
        );
        watch(
            () => props.items,
            () => engine.receive(items()),
            { deep: true, flush: 'post' },
        );

        const sort = { open: ref(false), el: ref<HTMLElement | null>(null) };
        const fab = { open: ref(false), el: ref<HTMLElement | null>(null) };
        const picker = ref<HTMLElement | null>(null);
        const overlay = ref<HTMLElement | null>(null);
        const sorting = useMenuPresence(() => sort.open.value, sort.el);
        const dropping = usePresence(() => (void version.value, state.dropping), overlay, false, true, true);
        useOutside(sort.el, () => sort.open.value, () => (sort.open.value = false));
        useOutside(fab.el, () => true, () => (fab.open.value = false));
        useOutside(picker, () => state.movePicker, () => (state.movePicker = false));

        const setRef = (name: string) => (el: unknown) => engine.ref(name, el as Element | null);
        const search = setRef('search');
        const grids = { folderGrid: setRef('folderGrid'), grid: setRef('grid') };
        const preview = setRef('preview');
        const filePicker = setRef('filePicker');

        return () => {
            void version.value;
            const look = settings.value;
            const { words } = look;
            const manager: Manager = {
                engine,
                state,
                settings: look,
                sprite,
                drawn: drawn.value,
                newFolder: () => (look.inlineCreate ? state.startCreate() : state.emit('new-folder', { path: [...state.path] })),
                askUpload: () => (look.uploadPicker ? state.pickFiles() : state.emit('upload-request', { path: [...state.path] })),
            };

            return h(
                'div',
                mergeProps({ class: look.root, style: { '--nk-fm-accent': look.accent, ...(look.height ? { height: look.height } : {}) } as CSSProperties }, attrs, {
                    ref: root,
                    'data-nk-file-manager': '',
                    'data-dropping': state.dropping || undefined,
                    'data-sorting': state.drag.active || undefined,
                    'data-lassoing': state.lasso ? true : undefined,
                    'data-touch-select': state.touchSelect || undefined,
                    'data-view': state.view,
                    onDragenter: (event: DragEvent) => {
                        event.preventDefault();
                        if (look.uploadable) state.handleDragEnter(event);
                    },
                    onDragover: (event: DragEvent) => event.preventDefault(),
                    onDragleave: (event: DragEvent) => {
                        event.preventDefault();
                        state.handleDragLeave();
                    },
                    onDrop: (event: DragEvent) => {
                        event.preventDefault();
                        if (look.uploadable) state.handleDrop(event);
                    },
                    onContextmenu: (event: MouseEvent) => {
                        event.preventDefault();
                        state.openMenu(event);
                    },
                    onClick: () => state.closeMenu(),
                    onKeydown: (event: KeyboardEvent) => event.key === 'Escape' && state.closeMenu(),
                }),
                [
                    Sprite(sprite),

                    look.selectable ? TouchBar(manager) : null,
                    Toolbar(manager, SortMenu(manager, sort, { mounted: sorting.mounted.value, stage: sorting.stage.value }), search, slots.actions?.()),
                    look.filters ? Filters(manager) : null,

                    h('div', { key: 'main', class: LOOK.main }, [
                        look.selectable ? SelectionBar(manager, picker) : null,
                        look.selectable && touchPicker(state) ? MovePicker(manager, picker, true) : null,
                        ...(look.sidebar
                            ? [
                                  Sidebar(manager, (props.shortcuts ?? []).map((shortcut) => shortcut.icon)),
                                  h('div', { key: 'scrim', class: 'nk-fm-scrim', style: hidden(state.sidebarOpen), onClick: () => (state.sidebarOpen = false), 'aria-hidden': 'true' }),
                              ]
                            : []),
                        Body(manager, grids, slots.empty?.()),
                        look.details ? Details(manager) : null,
                    ]),

                    h('div', { key: 'status', class: look.status }, [
                        h('span', null, drawn.value ? (state.loading ? words.loading : state.summary) : ''),
                        h('span', { class: LOOK.filtered, style: hidden(state.isFiltered && !state.loading) }, words.filtered),
                    ]),

                    // Files over the page: where they would go.
                    h('div', { key: 'drop', ref: overlay, style: dropping.mounted.value ? (dropOverlayStyle(dropping.stage.value) as CSSProperties) : HIDDEN, class: LOOK.drop }, [
                        h('span', { class: LOOK.dropMark }, [Icon('arrow-up-tray', LOOK.glyph6)]),
                        h('p', { class: look.dropTitle }, words.dropToUpload),
                        h('p', { class: look.dropText }, [h('span', null, drawn.value ? state.trail[state.trail.length - 1]?.name : '')]),
                    ]),
                    Menu(manager),
                    look.creatable || look.uploadable ? Fab(manager, fab) : null,
                    ...(look.uploadable
                        ? [
                              look.uploadPicker
                                  ? h('input', {
                                        key: 'picker',
                                        type: 'file',
                                        multiple: true,
                                        hidden: true,
                                        ref: filePicker as never,
                                        onChange: (event: Event) => {
                                            const input = event.target as HTMLInputElement;
                                            state.startUploads([...(input.files ?? [])]);
                                            input.value = '';
                                        },
                                    })
                                  : null,
                              Uploads(manager),
                          ]
                        : []),
                    look.preview ? Preview(manager, preview) : null,

                    h('span', { key: 'said', class: 'sr-only', 'aria-live': 'polite' }, state.announcement),
                ],
            );
        };
    },
});
