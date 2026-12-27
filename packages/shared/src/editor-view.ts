import type { LiveNode } from './alpine-host';
import type { EditorListName, EditorMachine, EditorMode, EditorTemplates, EditorWord } from './editor';
import type { CommentField } from './editor-factory.js';
import { cx } from './utils';

/**
 * What <neura::editor> draws (editor/variants/native/*.blade.php), element for element: the
 * menus, the toolbar, the ruler, the pages and the panels. The view uses no component of the
 * kit, only HTML and its own icons, so it is written once here as plain nodes, which React and
 * Vue draw each their way. Attributes have their HTML names; what Alpine does on an element
 * (x-on, x-show, x-model…) is in `live` (alpine-host.ts).
 *
 * It is cut in panels, each drawn again on its own when something it reads changes: typing
 * redraws the toolbar and the status bar, not the menus.
 *
 * The pages are given as one piece of HTML and never drawn again: the script fills them.
 */
export interface EditorNode {
    tag: string;
    key?: string | number;
    /** By their HTML names; undefined: not written. */
    attrs: Record<string, string | number | true | undefined>;
    css?: Record<string, string>;
    /** Its inside, written by this file only (icons, the empty pages). */
    html?: string;
    live?: LiveNode;
    children: EditorChild[];
}
export type EditorChild = EditorNode | { panel: EditorPanelName } | string | number | false | null | undefined;

type Handler = (event: any) => void;
interface NodeProps extends LiveNode {
    key?: string | number;
    css?: Record<string, string>;
    html?: string;
    click?: Handler;
    [attribute: string]: unknown;
}
const LIVE = ['ref', 'on', 'outside', 'show', 'motion', 'model', 'value', 'checked', 'inert', 'style', 'focus'] as const;

/** Its place among its own: a list growing before it never passes it off as the next one. */
const placed = (child: EditorChild, place: string | number): EditorChild =>
    child && typeof child === 'object' && 'tag' in child ? { ...child, key: child.key === undefined ? place : `${place}/${child.key}` } : child;

/** An element. `click` is short for `on: { click }`; an option's `value` (a hidden input's) is an attribute, a field's a property. */
function n(tag: string, props: NodeProps | null = null, ...children: Array<EditorChild | EditorChild[]>): EditorNode {
    const node: EditorNode = { tag, attrs: {}, children: children.flatMap((child, at) => (Array.isArray(child) ? child.map((one, index) => placed(one, one && typeof one === 'object' && 'key' in one && one.key !== undefined ? at : `${at}.${index}`)) : placed(child, at))) };
    const written = tag === 'option' || props?.type === 'hidden';
    let live: Record<string, unknown> | undefined;
    for (const [name, value] of Object.entries(props ?? {})) {
        if (name === 'key') node.key = value as string;
        else if (name === 'css') node.css = value as Record<string, string>;
        else if (name === 'html') node.html = value as string;
        else if (name === 'click') (live ??= {}).on = { ...(live.on as object), click: value };
        else if ((LIVE as readonly string[]).includes(name) && !(name === 'value' && written)) (live ??= {})[name] = name === 'on' ? { ...(live.on as object), ...(value as object) } : value;
        // Alpine writes aria-…="false", and takes any other attribute off.
        else if (typeof value === 'boolean') node.attrs[name] = name.startsWith('aria-') ? String(value) : value || undefined;
        else node.attrs[name] = value === null ? undefined : (value as string);
    }
    if (live) node.live = live;

    return node;
}

const text = (value: unknown) => (value === undefined || value === null ? '' : String(value));
const icon = (html: string, attrs: NodeProps = {}) => n('svg', { viewBox: '0 0 24 24', ...attrs, html });
const HIDDEN = { 'aria-hidden': 'true' };
const srOnly = (label: string) => n('span', { class: 'sr-only' }, label);
const divider = () => n('div', { class: 'nk-tool-divider', ...HIDDEN });
const px = (value: number) => `${value}px`;
const at = (box: { left: number; top: number }) => ({ left: px(box.left), top: px(box.top) });
const boxed = (box: { left: number; top: number; width: number; height: number }) => ({ ...at(box), width: px(box.width), height: px(box.height) });

/* x-on's modifiers. */
const prevent = (run?: Handler): Handler => (event) => {
    event.preventDefault();
    run?.(event);
};
const stop = (run?: Handler): Handler => (event) => {
    event.stopPropagation();
    run?.(event);
};
const self = (run: () => void): Handler => (event) => event.target === event.currentTarget && run();
const enter = (run: Handler): Handler => (event) => event.key === 'Enter' && prevent(run)(event);
const escape = (run: Handler): Handler => (event) => event.key === 'Escape' && stop(run)(event);

/** A menu panel that grows out of its button (popup.css). */
const menuPanel = (show: boolean, side: string, align: string, className: string, props: NodeProps = {}): NodeProps => ({ show, motion: 'menu', 'data-side': side, 'data-align': align, class: cx('nk-menu-motion', className), ...props });

/** A toolbar button: an icon, named by its title and its hidden text. */
const tool = (label: string, html: string, click: Handler, props: NodeProps = {}, keys = '', iconProps: NodeProps = {}) =>
    n('button', { type: 'button', class: 'nk-tool', title: keys ? `${label} (${keys})` : label, click, ...props }, icon(html, iconProps), srOnly(label));

const button = (label: string, look: 'ghost' | 'primary', click: Handler, props: NodeProps = {}) => n('button', { type: 'button', class: `nk-editor-btn nk-editor-btn-${look}`, click, ...props }, label);
const closeButton = (label: string, click: Handler) => n('button', { type: 'button', class: 'nk-review-close', click, 'aria-label': label }, '×');

const TRASH = '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>';
const TICK = '<path d="m5 12 5 5 9-10"/>';
const CROSS = '<path d="M6 6l12 12M18 6 6 18"/>';
const DOWN = '<path d="m6 9 6 6 6-6"/>';
const COMMENT = '<path d="M20 15a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z"/>';

/* ------------------------------------------------------------------ the menus */

interface MenuEntry {
    label: string;
    run?: () => void;
    hint?: string;
    /** Shown with the app's function only. */
    needs?: 'import' | 'export';
    when?: boolean;
    checked?: boolean;
    children?: Array<{ label: string; run: () => void; when?: boolean; checked?: boolean }>;
}

const offers = (templates: EditorTemplates) => (Array.isArray(templates) ? templates.length > 0 : templates);

function menusOf(m: EditorMachine): Array<[string, MenuEntry[]]> {
    const { s, alpine } = m;
    const { w, exportFormats, templates } = m.settings();

    return [
        [
            w('MenuFile'),
            [
                { label: w('Open'), run: () => s.importDocument(), needs: 'import' },
                { label: w('Download'), needs: 'export', children: exportFormats.map((format) => ({ label: format.toUpperCase(), run: () => void s.exportAs(format) })) },
                ...(offers(templates) ? [{ label: w('Templates'), run: () => void s.openTemplates(), when: s.hasTemplates }] : []),
                {
                    label: w('Rename'),
                    run: () => {
                        const title = alpine.refs.titleInput as HTMLInputElement;
                        title.select();
                        title.focus();
                    },
                },
                {
                    label: w('VersionHistory'),
                    children: [
                        { label: w('SeeVersionHistory'), run: () => void s.openHistory() },
                        { label: w('NameCurrentVersion'), run: () => void s.nameCurrentVersion() },
                    ],
                },
                { label: w('PageSetup'), run: () => (s.showPageSetup = true) },
                { label: w('Print'), run: () => s.print(), hint: 'Ctrl+P' },
            ],
        ],
        [
            w('MenuEdit'),
            [
                { label: w('Undo'), run: () => s.undo(), hint: 'Ctrl+Z' },
                { label: w('Redo'), run: () => s.redo(), hint: 'Ctrl+Y' },
                { label: w('Cut'), run: () => s.clip('cut'), hint: 'Ctrl+X' },
                { label: w('Copy'), run: () => s.clip('copy'), hint: 'Ctrl+C' },
                { label: w('Paste'), run: () => void s.pasteFromMenu(), hint: 'Ctrl+V' },
                { label: w('PastePlain'), run: () => void s.pasteFromMenu(true), hint: 'Ctrl+Shift+V' },
                { label: w('SelectAll'), run: () => s.selectAll(), hint: 'Ctrl+A' },
                { label: w('FindReplace'), run: () => s.openFind(true), hint: 'Ctrl+H' },
                { label: w('ClearFormatting'), run: () => s.clearFormatting(), hint: 'Ctrl+\\' },
            ],
        ],
        [
            w('MenuView'),
            [
                {
                    label: w('Mode'),
                    children: (['editing', 'suggesting', 'viewing'] as const).map((mode) => ({ label: w(modeWord(mode)), run: () => s.setEditMode(mode), ...(mode === 'viewing' ? {} : { when: s.canReview }), checked: s.editMode === mode })),
                },
                { label: w('ShowOutline'), run: () => (s.showOutline = !s.showOutline), checked: s.showOutline },
                { label: w('ShowRuler'), run: () => s.toggleRuler(), when: s.hasRuler, checked: s.rulerShown },
                { label: w('ReviewPanel'), run: () => s.toggleReview() },
                { label: w('TogglePagination'), run: () => s.togglePagination() },
                { label: w('FitWidth'), run: () => s.setZoom('fit') },
                { label: w('Zoom100'), run: () => s.setZoom(100) },
                { label: w('FullScreen'), run: () => void s.toggleFullscreen() },
            ],
        ],
        [
            w('MenuInsert'),
            [
                { label: w('Image'), run: () => s.pickImage() },
                { label: w('Table'), run: () => s.openTableDialog() },
                { label: w('Link'), run: () => s.openLinkDialog(), hint: 'Ctrl+K' },
                { label: w('Checklist'), run: () => s.toggleChecklist(), hint: 'Ctrl+Shift+9' },
                { label: w('HorizontalRule'), run: () => s.insertRule() },
                {
                    label: w('Break'),
                    children: [
                        { label: `${w('PageBreak')} · Ctrl+Enter`, run: () => s.insertBreak('page') },
                        { label: `${w('LineBreak')} · Shift+Enter`, run: () => s.insertBreak('line') },
                        { label: w('BreakOdd'), run: () => s.insertBreak('odd') },
                        { label: w('BreakEven'), run: () => s.insertBreak('even') },
                        { label: w('BreakColumn'), run: () => s.insertBreak('column'), when: s.columns > 1 },
                    ],
                },
                { label: w('Mention'), run: () => s.startMention(), hint: '@' },
                {
                    label: w('Choice'),
                    children: [
                        { label: w('ChoiceProject'), run: () => s.insertChoice('project') },
                        { label: w('ChoiceReview'), run: () => s.insertChoice('review') },
                    ],
                },
                {
                    label: w('Blocks'),
                    children: [
                        { label: w('BlockMeeting'), run: () => s.insertTemplate('meeting') },
                        { label: w('BlockTracker'), run: () => s.insertTemplate('tracker') },
                        { label: w('BlockEmail'), run: () => s.insertTemplate('email') },
                    ],
                },
                { label: w('Equation'), run: () => s.openEquation() },
                { label: w('SpecialCharactersMenu'), run: () => s.openCharacters() },
                { label: w('AddComment'), run: () => s.startComment(), hint: 'Ctrl+Alt+M' },
                { label: w('Footnote'), run: () => s.insertFootnote(), hint: 'Ctrl+Alt+F' },
                {
                    label: w('TableOfContents'),
                    children: [
                        { label: w('TocPages'), run: () => s.insertToc('pages') },
                        { label: w('TocLinks'), run: () => s.insertToc('links') },
                    ],
                },
                { label: w('Header'), run: () => s.editHeaderFooter('header') },
                { label: w('Footer'), run: () => s.editHeaderFooter('footer') },
                {
                    label: w('Field'),
                    children: [
                        { label: w('FieldPage'), run: () => s.insertField('page') },
                        { label: w('FieldPages'), run: () => s.insertField('pages') },
                        { label: w('FieldTitle'), run: () => s.insertField('title') },
                        { label: w('FieldDate'), run: () => s.insertField('date') },
                    ],
                },
            ],
        ],
        [
            w('MenuFormat'),
            [
                { label: w('Bold'), run: () => s.toggle('bold'), hint: 'Ctrl+B' },
                { label: w('Italic'), run: () => s.toggle('italic'), hint: 'Ctrl+I' },
                { label: w('Underline'), run: () => s.toggle('underline'), hint: 'Ctrl+U' },
                { label: w('Strike'), run: () => s.toggle('strike') },
                { label: w('Superscript'), run: () => s.toggle('superscript') },
                { label: w('Subscript'), run: () => s.toggle('subscript') },
                {
                    label: w('TextCase'),
                    children: (['lower', 'upper', 'title', 'sentence'] as const).map((mode) => ({ label: w(`Case${mode[0].toUpperCase()}${mode.slice(1)}`), run: () => s.setCase(mode) })),
                },
                {
                    label: w('ParagraphStyles'),
                    children: (
                        [
                            ['StyleParagraph', 'paragraph'],
                            ['StyleTitle', 'title'],
                            ['StyleSubtitle', 'subtitle'],
                            ['StyleHeading1', 'heading1'],
                            ['StyleHeading2', 'heading2'],
                            ['StyleHeading3', 'heading3'],
                        ] as const
                    ).map(([key, style]) => ({ label: w(key), run: () => s.setStyle(style), checked: s.currentStyle() === style })),
                },
                {
                    label: w('AlignIndent'),
                    children: [
                        ...(
                            [
                                ['AlignLeft', 'left'],
                                ['AlignCenter', 'center'],
                                ['AlignRight', 'right'],
                                ['Justify', 'justify'],
                            ] as const
                        ).map(([key, align]) => ({ label: w(key), run: () => s.setAlign(align), checked: s.currentAlign() === align })),
                        { label: w('Indent'), run: () => s.indent() },
                        { label: w('Outdent'), run: () => s.outdent() },
                    ],
                },
                {
                    label: w('ParagraphSpacing'),
                    children: [
                        ...([[w('Single'), 1], ['1.15', 1.15], ['1.5', 1.5], [w('Double'), 2]] as Array<[string, number]>).map(([label, spacing]) => ({ label, run: () => s.setSpacing(spacing), checked: s.currentSpacing() === spacing })),
                        { label: w('SpaceBefore'), run: () => s.toggleRoom('before'), checked: s.hasRoom('before') },
                        { label: w('SpaceAfter'), run: () => s.toggleRoom('after'), checked: s.hasRoom('after') },
                    ],
                },
                {
                    label: w('NumberingStyle'),
                    children: (
                        [
                            ['1. a. i.', 'decimal'],
                            ['1) a) i)', 'paren'],
                            ['1. 1.1. 1.1.1.', 'outline'],
                            ['A. a. i.', 'upper-alpha'],
                            ['a. i. 1.', 'lower-alpha'],
                            ['I. A. 1.', 'upper-roman'],
                            ['i. a. 1.', 'lower-roman'],
                        ] as const
                    ).map(([label, numbering]) => ({ label, run: () => s.setNumbering(numbering) })),
                },
                {
                    label: w('Columns'),
                    children: ['ColumnsOne', 'ColumnsTwo', 'ColumnsThree'].map((key, index) => ({ label: w(key), run: () => s.setColumns(index + 1), checked: s.columns === index + 1 })),
                },
                { label: w('Quote'), run: () => s.setStyle('blockquote') },
                { label: w('CodeBlock'), run: () => s.setStyle('codeblock') },
                { label: w('PaintFormat'), run: () => s.togglePainter(false) },
            ],
        ],
        [
            w('MenuTools'),
            [
                { label: w('WordCount'), run: () => s.openWordCount(), hint: 'Ctrl+Shift+C' },
                { label: w('FindReplace'), run: () => s.openFind(true), hint: 'Ctrl+H' },
                { label: w('ModeSuggesting'), run: () => s.setEditMode(s.editMode === 'suggesting' ? 'editing' : 'suggesting'), hint: 'Ctrl+Alt+Shift+X' },
                { label: w('Autotext'), run: () => s.toggleAutotext(), checked: s.autotextOn },
                { label: w('VoiceTyping'), run: () => s.toggleVoice(), hint: 'Ctrl+Shift+S' },
                {
                    label: w('KeyboardShortcuts'),
                    run: () => {
                        s.shortcutsOpen = true;
                        s.shortcutsQuery = '';
                    },
                    hint: 'Ctrl+/',
                },
                { label: w('AcceptAllSuggestions'), run: () => s.settleAll(true) },
                { label: w('RejectAllSuggestions'), run: () => s.settleAll(false) },
            ],
        ],
    ];
}

const MENU_ITEM = 'nk-editor-menu-item disabled:opacity-40';
const LINE = { fill: 'none', stroke: 'currentColor', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
/** An item offered only sometimes, or that says whether it is on. */
const offered = (item: { when?: boolean; checked?: boolean }): NodeProps => ({ ...(item.when === undefined ? {} : { show: item.when }), ...(item.checked === undefined ? {} : { 'aria-checked': item.checked, role: 'menuitemcheckbox' }) });
const ticked = (item: { checked?: boolean }) => item.checked !== undefined && icon(TICK, { show: item.checked, class: 'size-3.5 shrink-0', ...LINE, 'stroke-width': '2.2', ...HIDDEN });

function menubar(m: EditorMachine): EditorNode {
    const { s, menu } = m;
    const { w, title, templates } = m.settings();
    const menus = menusOf(m);
    const shown = (needs: MenuEntry['needs']) => (needs ? { show: needs === 'import' ? s.importAvailable : s.exportAvailable } : {});
    const then = (run: () => void) => () => {
        run();
        menu.menuClose();
    };

    return n(
        'div',
        { class: 'nk-native-menubar nk-doc-bar' },
        n('span', { class: 'nk-doc-mark', ...HIDDEN }, icon('<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>')),
        n('input', {
            type: 'text',
            ref: 'titleInput',
            model: { value: s.documentTitle, set: (value: string) => (s.documentTitle = value) },
            on: { change: () => s.$dispatch('title-change', s.documentTitle), keydown: enter((event) => event.target.blur()) },
            size: Math.max(8, Math.min(40, (s.documentTitle || '').length + 1)),
            class: 'nk-doc-name',
            'aria-label': w('DocumentName'),
            placeholder: title,
        }),
        n(
            'nav',
            { ref: 'menubar', class: 'nk-doc-menus', 'aria-label': w('Menu'), outside: () => menu.menuClose(), on: { keydown: (event) => menu.menuKey(event) } },
            menus.map(([label], index) =>
                n(
                    'button',
                    {
                        type: 'button',
                        'data-menubar-trigger': '',
                        class: 'nk-doc-menu',
                        on: { click: () => menu.menuToggle(index), mouseenter: () => menu.menuHover(index) },
                        'aria-expanded': menu.menuAt === index,
                    },
                    label,
                ),
            ),
            n(
                'div',
                menuPanel(menu.menuAt !== null, 'bottom', 'start', 'nk-editor-menu nk-menubar-frame absolute left-0 top-full z-40 mt-1.5'),
                menus.map(([, items], at) =>
                    n(
                        'div',
                        { class: 'nk-menubar-list', 'data-menubar-list': at, 'data-at': menu.menuSide(at), inert: menu.menuShown !== at },
                        items.map((item, index) => {
                            if (!item.children) {
                                return n(
                                    'button',
                                    { type: 'button', class: MENU_ITEM, click: then(item.run!), ...shown(item.needs), ...offered(item), disabled: Boolean(item.needs) && s.busy },
                                    n('span', null, item.label),
                                    item.hint && n('span', { class: 'text-mini text-fg-muted' }, item.hint),
                                    ticked(item),
                                );
                            }
                            const open = menu.menuAt === at && menu.menuSub === index;
                            // Hovering or clicking reveals the submenu beside it.
                            return n(
                                'div',
                                {
                                    class: 'relative',
                                    on: {
                                        mouseenter: () => (menu.menuSub = index),
                                        mouseleave: () => menu.menuSub === index && (menu.menuSub = null),
                                    },
                                    ...shown(item.needs),
                                },
                                n(
                                    'button',
                                    { type: 'button', class: MENU_ITEM, click: () => (menu.menuSub = menu.menuSub === index ? null : index), disabled: s.busy, 'aria-expanded': open },
                                    n('span', null, item.label),
                                    icon('<path d="m9 18 6-6-6-6"/>', { class: 'size-3 shrink-0', ...LINE, 'stroke-width': '2' }),
                                ),
                                n(
                                    'div',
                                    menuPanel(open, 'right', 'start', 'nk-editor-menu nk-menubar-sub absolute left-full top-0 z-50 -mt-1 ml-1'),
                                    item.children.map((child) =>
                                        n(
                                            'button',
                                            {
                                                type: 'button',
                                                class: MENU_ITEM,
                                                click: then(child.run),
                                                disabled: s.busy,
                                                ...offered(child),
                                            },
                                            n('span', null, child.label),
                                            ticked(child),
                                        ),
                                    ),
                                ),
                            );
                        }),
                    ),
                ),
            ),
        ),
        // While editing a header or footer: whether the first page has its own, and the way out.
        n(
            'div',
            { class: 'nk-doc-task', show: Boolean(s.hfMode) },
            n(
                'label',
                { class: 'flex shrink-0 cursor-pointer items-center gap-1.5 text-xs text-fg-muted' },
                n('input', { type: 'checkbox', class: 'size-3.5 accent-primary', checked: s.differentFirstPage, on: { mousedown: prevent(), click: prevent(() => s.toggleFirstPage()) } }),
                w('DifferentFirstPage'),
            ),
            n('button', { type: 'button', class: 'nk-editor-btn nk-editor-btn-primary', click: () => s.exitHeaderFooter() }, s.hfMode === 'header' ? w('CloseHeader') : w('CloseFooter')),
        ),
        // What is always at hand: any command by its name, and the whole screen.
        n(
            'div',
            { class: 'nk-doc-side' },
            n(
                'button',
                { type: 'button', class: 'nk-doc-search', title: `${w('SearchMenus')} (Alt+/)`, 'aria-label': w('SearchMenus'), click: () => s.openMenuSearch() },
                icon('<circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/>', HIDDEN),
                n('span', null, w('SearchMenus')),
                n('kbd', null, 'Alt+/'),
            ),
            offers(templates) && tool(w('Templates'), '<path d="M4 5h7v6H4zM4 14h7v5H4zM14 5h6v5h-6zM14 13h6v6h-6z"/>', () => void s.openTemplates(), { show: s.hasTemplates }),
            tool(w('FullScreen'), '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', () => void s.toggleFullscreen()),
        ),
        n(
            'div',
            { show: s.showOutline, class: 'nk-editor-menu absolute left-2 top-28 z-30 max-h-80 w-56 overflow-y-auto p-2' },
            n(
                'div',
                { class: 'mb-1.5 flex items-center justify-between px-1' },
                n('span', { class: 'text-mini font-semibold uppercase tracking-wide text-fg-muted' }, w('Outline')),
                n('button', { type: 'button', class: 'rounded px-1 text-xs text-fg-muted hover:bg-hover hover:text-fg', click: () => (s.showOutline = false), 'aria-label': w('Close') }, '×'),
            ),
            s.outline.length === 0 && n('p', { class: 'px-1 py-2 text-xs text-fg-muted' }, w('OutlineEmpty')),
            s.outline.map((heading) =>
                n('button', { key: heading.id, type: 'button', class: 'block w-full truncate rounded-md px-1.5 py-1 text-left text-xs text-fg hover:bg-hover', style: { 'padding-left': `${(heading.level - 1) * 0.75 + 0.25}rem` }, click: () => s.scrollToHeading(heading.id) }, text(heading.text)),
            ),
        ),
    );
}

/* ------------------------------------------------------------------ the toolbar */

const PALETTE = [
    '#000000', '#434343', '#666666', '#999999', '#b7b7b7', '#cccccc', '#efefef', '#ffffff',
    '#980000', '#ff0000', '#ff9900', '#ffff00', '#00ff00', '#00ffff', '#4a86e8', '#9900ff',
    '#e6b8af', '#f4cccc', '#fce5cd', '#fff2cc', '#d9ead3', '#d0e0e3', '#c9daf8', '#d9d2e9',
    '#a61c00', '#cc0000', '#e69138', '#f1c232', '#6aa84f', '#45818e', '#3c78d8', '#674ea7',
];
const HIGHLIGHTS = ['#fff475', '#ccff90', '#a7ffeb', '#cbf0f8', '#d7aefb', '#fdcfe8', '#e6c9a8', 'transparent'];
const MODES: Array<[EditorMode, string]> = [
    ['editing', '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'],
    ['suggesting', '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 20h6" />'],
    ['viewing', '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'],
];
const modeWord = (mode: EditorMode) => `Mode${mode[0].toUpperCase()}${mode.slice(1)}`;
const CHEVRON = { class: 'ml-1 !h-3 !w-3' };

function toolbar(m: EditorMachine): EditorNode {
    const { s, lists } = m;
    const { w } = m.settings();
    const mark = (label: string, name: 'bold' | 'italic' | 'underline' | 'strike' | 'code', html: string, keys = '') => tool(label, html, () => s.toggle(name), { 'aria-pressed': s.isActive(name) }, keys);
    const align = (key: string, name: 'left' | 'center' | 'right' | 'justify', html: string) => tool(w(key), html, () => s.setAlign(name), { 'aria-pressed': s.currentAlign() === name });
    /** A button and its list, shut by a click elsewhere. */
    const list = (name: EditorListName, ...children: EditorNode[]) => n('div', { class: 'relative', outside: () => (lists[name] = false) }, children);
    const toggle = (name: EditorListName) => () => (lists[name] = !lists[name]);
    const pick = (name: EditorListName, run: () => void) => () => {
        run();
        lists[name] = false;
    };

    return n(
        'div',
        { class: 'nk-native-toolbar', role: 'toolbar', 'aria-label': w('Formatting'), 'data-open': s.toolsOpen ? 'true' : undefined, on: { mousedown: prevent() } },
        n(
            'div',
            { class: 'nk-tool-group' },
            tool(w('Undo'), '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-4"/>', () => s.undo(), { disabled: !s.canUndo() }, 'Ctrl+Z'),
            tool(w('Redo'), '<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h4"/>', () => s.redo(), { disabled: !s.canRedo() }, 'Ctrl+Y'),
        ),
        divider(),
        n(
            'div',
            { class: 'nk-tool-group', 'data-nk-fold': '' },
            tool(w('Print'), '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 15h12v6H6z"/>', () => s.print(), {}, 'Ctrl+P'),
            // A click picks up the formatting for the next selection; a double click keeps it until Escape.
            tool(w('PaintFormat'), '<rect x="4" y="3" width="13" height="5" rx="1"/><path d="M17 5.5h2.5V11H11v3"/><rect x="9.5" y="14" width="3" height="7" rx="1"/>', () => s.togglePainter(false), { 'aria-pressed': s.painterOn, on: { dblclick: () => s.togglePainter(true) } }),
            tool(w('ClearFormatting'), '<path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M13 4 9 20"/><path d="m17 14 5 5m0-5-5 5"/>', () => s.clearFormatting(), {}, 'Ctrl+\\'),
        ),
        divider(),
        list(
            'style',
            n('button', { type: 'button', class: 'nk-tool nk-tool-list', click: toggle('style'), 'aria-expanded': lists.style }, n('span', { class: 'truncate' }, text(s.currentStyleLabel())), icon(DOWN, CHEVRON)),
            n(
                'div',
                menuPanel(lists.style, 'bottom', 'start', 'nk-editor-menu absolute left-0 top-full z-30 mt-1.5 w-48'),
                s.styleMenu.map((style) => n('button', { key: style.name, type: 'button', class: cx('nk-editor-menu-item', s.currentStyle() === style.name && 'text-primary'), click: pick('style', () => s.setStyle(style.name)) }, style.label)),
            ),
        ),
        divider(),
        list(
            'font',
            n('button', { type: 'button', class: 'nk-tool nk-tool-list', click: toggle('font'), title: w('Font') }, n('span', { class: 'truncate' }, s.fontFamilies.find((font) => font.value === s.currentFont())?.label ?? 'Arial'), icon(DOWN, CHEVRON)),
            n(
                'div',
                { show: lists.font, class: 'nk-editor-menu absolute left-0 top-full z-30 mt-1.5 w-48' },
                s.fontFamilies.map((font) => n('button', { key: font.value, type: 'button', class: 'nk-editor-menu-item', css: { 'font-family': font.value }, click: pick('font', () => s.setFont(font.value)) }, font.label)),
            ),
        ),
        n(
            'div',
            { class: 'nk-tool-size' },
            n('button', { type: 'button', class: 'nk-tool', title: w('FontSmaller'), click: () => s.bumpFontSize(-1) }, icon('<path d="M5 12h14"/>')),
            list(
                'size',
                n('button', { type: 'button', class: 'nk-tool nk-tool-value', click: toggle('size'), title: w('FontSize') }, text(s.currentFontSize())),
                n(
                    'div',
                    { show: lists.size, class: 'absolute left-0 top-full z-30 mt-1 max-h-64 w-20 overflow-y-auto rounded-md border border-edge bg-surface py-1 shadow-lg' },
                    s.fontSizes.map((size) => n('button', { key: size, type: 'button', class: 'block w-full px-3 py-1 text-left text-sm hover:bg-hover', click: pick('size', () => s.setFontSize(size)) }, String(size))),
                ),
            ),
            n('button', { type: 'button', class: 'nk-tool', title: w('FontBigger'), click: () => s.bumpFontSize(1) }, icon('<path d="M12 5v14"/><path d="M5 12h14"/>')),
        ),
        divider(),
        n(
            'div',
            { class: 'nk-tool-group' },
            mark(w('Bold'), 'bold', '<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7z"/><path d="M7 12h7a3.5 3.5 0 0 1 0 7H7z"/>', 'Ctrl+B'),
            mark(w('Italic'), 'italic', '<path d="M15 5h-5"/><path d="M14 19H9"/><path d="m14 5-4 14"/>', 'Ctrl+I'),
            mark(w('Underline'), 'underline', '<path d="M6 4v6a6 6 0 0 0 12 0V4"/><path d="M5 20h14"/>', 'Ctrl+U'),
        ),
        n(
            'div',
            { class: 'nk-tool-group' },
            mark(w('Strike'), 'strike', '<path d="M4 12h16"/><path d="M17 7a4 4 0 0 0-4-2h-2a3 3 0 0 0-1 5.8"/><path d="M7 17a4 4 0 0 0 4 2h2a3 3 0 0 0 1-5.8"/>'),
            mark(w('InlineCode'), 'code', '<path d="m9 18-6-6 6-6"/><path d="m15 6 6 6-6 6"/>'),
            list(
                'color',
                tool(w('TextColor'), '<path d="m6 18 6-13 6 13"/><path d="M8.5 14h7"/>', toggle('color')),
                n(
                    'div',
                    { show: lists.color, class: 'nk-editor-menu absolute left-0 top-full z-30 mt-1.5 grid w-56 grid-cols-8 gap-1 p-2' },
                    PALETTE.map((color) => n('button', { type: 'button', class: 'size-5 rounded border border-edge', css: { background: color }, title: color, click: pick('color', () => s.setColor(color)) })),
                ),
            ),
            list(
                'highlight',
                tool(w('Highlight'), '<path d="m9 11-6 6v3h3l6-6"/><path d="M15 5l4 4"/><path d="m12 8 4-4 4 4-4 4z"/>', toggle('highlight'), { 'aria-pressed': s.isActive('highlight') }),
                n(
                    'div',
                    { show: lists.highlight, class: 'nk-editor-menu absolute left-0 top-full z-30 mt-1.5 grid w-40 grid-cols-4 gap-1 p-2' },
                    HIGHLIGHTS.map((color) => n('button', { type: 'button', class: 'size-6 rounded border border-edge', css: { background: color }, click: pick('highlight', () => s.setHighlight(color)) })),
                ),
            ),
        ),
        divider(),
        n(
            'div',
            { class: 'nk-tool-group' },
            tool(w('InsertLink'), '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>', () => s.openLinkDialog(), { 'aria-pressed': s.isActive('link') }, 'Ctrl+K'),
            tool(w('InsertImage'), '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="m21 16-5-5L5 20"/>', () => s.pickImage()),
            // The size is chosen in a dialog; row and column actions show once the caret is in a table.
            list(
                'table',
                tool(w('TableShort'), '<rect x="3" y="4" width="18" height="16" rx="1"/><path d="M3 10h18M3 15h18M9 4v16M15 4v16"/>', () => (s.inTable() ? toggle('table')() : s.openTableDialog()), { 'aria-expanded': lists.table }),
                n(
                    'div',
                    menuPanel(lists.table, 'bottom', 'start', 'nk-editor-menu nk-table-menu absolute left-0 top-full z-30 mt-1'),
                    n('button', { type: 'button', class: 'nk-editor-menu-item', click: pick('table', () => s.openTableDialog()) }, w('InsertTable')),
                    n('div', { class: 'nk-table-menu-divider', ...HIDDEN }),
                    tableActions(m, 'toolbarSection', () => (lists.table = false)),
                ),
            ),
            tool(w('HorizontalRule'), '<path d="M4 12h16"/><path d="M6 7h12M6 17h12" opacity=".4"/>', () => s.insertRule()),
            tool(w('PageBreak'), '<path d="M6 3h9l3 3v4"/><path d="M6 21h12v-6"/><path d="M3 12h18" stroke-dasharray="3 2"/>', () => s.insertPageBreak(), {}, 'Ctrl+Enter'),
        ),
        divider(),
        n(
            'div',
            { class: 'nk-tool-group' },
            align('AlignLeft', 'left', '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>'),
            align('AlignCenter', 'center', '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>'),
            align('AlignRight', 'right', '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>'),
            align('Justify', 'justify', '<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>'),
            list(
                'spacing',
                tool(w('LineSpacing'), '<path d="M10 6h11M10 12h11M10 18h11"/><path d="M4 8V4m0 0L2 6m2-2 2 2"/><path d="M4 16v4m0 0 2-2m-2 2-2-2"/>', toggle('spacing')),
                n(
                    'div',
                    { show: lists.spacing, class: 'nk-editor-menu absolute left-0 top-full z-30 mt-1.5 w-32' },
                    ([[1, w('Single')], [1.15, '1.15'], [1.5, '1.5'], [2, w('Double')], [2.5, '2.5']] as Array<[number, string]>).map(([value, label]) =>
                        n('button', { type: 'button', class: cx('nk-editor-menu-item', s.currentSpacing() === value && 'text-primary'), click: pick('spacing', () => s.setSpacing(value)) }, label),
                    ),
                ),
            ),
        ),
        divider(),
        n(
            'div',
            { class: 'nk-tool-group' },
            tool(w('BulletList'), '<path d="M9 6h12M9 12h12M9 18h12"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor"/>', () => s.toggleBulletList(), { 'aria-pressed': s.isList('ul') }, 'Ctrl+Shift+8'),
            tool(w('NumberedList'), '<path d="M10 6h11M10 12h11M10 18h11"/><path d="M4 5h1v4M3 15h2.5L3 18h2.5"/>', () => s.toggleOrderedList(), { 'aria-pressed': s.isList('ol') }, 'Ctrl+Shift+7'),
            tool(w('Checklist'), '<rect x="3.5" y="4.5" width="5" height="5" rx="1"/><path d="m4.5 16.5 1.5 1.5 2.5-3"/><path d="M12 7h9M12 17h9"/>', () => s.toggleChecklist(), { 'aria-pressed': s.isChecklist() }, 'Ctrl+Shift+9'),
            tool(w('Outdent'), '<path d="M4 6h16M10 12h10M4 18h16"/><path d="m7 9-3 3 3 3"/>', () => s.outdent(), {}, 'Shift+Tab'),
            tool(w('Indent'), '<path d="M4 6h16M10 12h10M4 18h16"/><path d="m4 9 3 3-3 3"/>', () => s.indent(), {}, 'Tab'),
        ),
        // The tools the first line has no room for show under it.
        tool(w('MoreTools'), '<circle cx="12" cy="5.5" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/><circle cx="12" cy="18.5" r="1.4" fill="currentColor"/>', () => (s.toolsOpen = !s.toolsOpen), { class: 'nk-tool nk-tools-more', show: s.toolsFolded, 'aria-expanded': s.toolsOpen }),
        n(
            'div',
            { class: 'nk-tool-group nk-review-group' },
            tool(w('AddComment'), `${COMMENT}<path d="M12 8v6M9 11h6"/>`, () => s.startComment(), { show: s.canReview }, 'Ctrl+Alt+M'),
            n(
                'button',
                { type: 'button', class: 'nk-tool nk-review-toggle', title: w('ReviewPanel'), 'aria-pressed': s.reviewOpen, click: () => s.toggleReview() },
                icon(`${COMMENT}<path d="M8 9h8M8 13h5"/>`),
                n('span', { class: 'nk-review-badge', show: Boolean(s.openCount()) }, text(s.openCount())),
                srOnly(w('ReviewPanel')),
            ),
            list(
                'mode',
                n(
                    'button',
                    { type: 'button', class: 'nk-tool nk-mode-button', 'data-mode': s.editMode, title: `${w('Mode')} (Ctrl+Alt+Shift+Z / X / C)`, click: toggle('mode'), 'aria-expanded': lists.mode },
                    MODES.map(([mode, html]) => icon(html, { show: s.editMode === mode, ...HIDDEN })),
                    n('span', { class: 'nk-mode-label' }, w(modeWord(s.editMode))),
                    icon(DOWN, { class: 'nk-mode-chevron', ...HIDDEN }),
                ),
                n(
                    'div',
                    menuPanel(lists.mode, 'bottom', 'end', 'nk-editor-menu nk-mode-menu absolute right-0 top-full z-40 mt-1.5'),
                    MODES.map(([mode, html]) =>
                        n(
                            'button',
                            { type: 'button', class: 'nk-editor-menu-item nk-mode-item', role: 'menuitemradio', 'aria-checked': s.editMode === mode, disabled: mode !== 'viewing' && !s.canReview, click: pick('mode', () => s.setEditMode(mode)) },
                            icon(html, HIDDEN),
                            n('span', null, n('span', { class: 'block' }, w(modeWord(mode))), n('small', null, w(`${modeWord(mode)}Hint`))),
                        ),
                    ),
                ),
            ),
        ),
    );
}

/* ------------------------------------------------------------------ a table's actions */

const FILLS = ['#f4cccc', '#fce5cd', '#fff2cc', '#d9ead3', '#d0e0e3', '#c9daf8', '#d9d2e9', '#efefef'];
const INKS = ['#000000', '#666666', '#b7b7b7', '#cc0000', '#e69138', '#6aa84f', '#3c78d8', '#674ea7'];
const WEIGHTS = ['none', 'thin', 'medium', 'thick'] as const;
const weightWord = (weight: (typeof WEIGHTS)[number]) => `Border${weight[0].toUpperCase()}${weight.slice(1)}`;

const weightButton = (w: EditorWord, weight: (typeof WEIGHTS)[number], pressed: boolean, click: () => void) =>
    n('button', { type: 'button', class: 'nk-table-weight', title: w(weightWord(weight)), 'aria-label': w(weightWord(weight)), 'data-weight': weight, 'aria-pressed': pressed, click }, n('span', HIDDEN));
const swatch = (color: string, click: () => void, props: NodeProps = {}) => n('button', { type: 'button', class: 'nk-table-swatch', css: { background: color }, title: color, 'aria-label': color, click, ...props });

/** Shared by the toolbar's table menu and the right-click one; colours and borders unfold in place. */
function tableActions(m: EditorMachine, fold: 'toolbarSection' | 'menuSection', close: () => void): EditorNode {
    const { s, lists } = m;
    const { w } = m.settings();
    const item = (key: string, run: () => void, props: NodeProps = {}) => {
        const { class: look, ...rest } = props;
        return n(
            'button',
            {
                type: 'button',
                class: cx('nk-editor-menu-item', look as string),
                click: () => {
                    run();
                    close();
                },
                ...rest,
            },
            w(key),
        );
    };
    const then = (run: () => void) => () => {
        run();
        close();
    };
    const unfold = (key: string, section: string) =>
        n(
            'button',
            {
                type: 'button',
                class: 'nk-editor-menu-item nk-table-unfold',
                'aria-expanded': lists[fold] === section,
                click: (event) => {
                    lists[fold] = lists[fold] === section ? '' : section;
                    event.currentTarget.dispatchEvent(new CustomEvent('nk-unfold', { bubbles: true, composed: true, cancelable: true }));
                },
            },
            `${w(key)} `,
            icon(DOWN, HIDDEN),
        );
    const rule = () => n('div', { class: 'nk-table-menu-divider', ...HIDDEN });
    const none = (run: () => void) => n('button', { type: 'button', class: 'nk-table-swatch is-none', title: w('NoColor'), 'aria-label': w('NoColor'), click: then(run) });
    const table = s.tableInfo();

    return n(
        'div',
        { class: 'nk-table-actions' },
        n('p', { class: 'nk-table-menu-note', show: s.cellCount > 1 }, n('span', null, text(s.cellCount)), ` ${w('CellsPicked')}`),
        item('RowAbove', () => s.insertRow('above')),
        item('RowBelow', () => s.insertRow('below')),
        item('ColumnLeft', () => s.insertColumn('left')),
        item('ColumnRight', () => s.insertColumn('right')),
        rule(),
        item('MergeCells', () => s.mergeCells(), { disabled: !s.canMerge() }),
        item('UnmergeCells', () => s.unmergeCells(), { disabled: !s.canUnmerge() }),
        item('HeaderRow', () => s.toggleHeaderRow()),
        item('DistributeColumns', () => s.distributeColumns(), { disabled: !table?.sized }),
        item('SortAscending', () => s.sortTable(true), { disabled: !s.canSortTable() }),
        item('SortDescending', () => s.sortTable(false), { disabled: !s.canSortTable() }),
        rule(),
        unfold('CellColor', 'fill'),
        n(
            'div',
            { class: 'nk-table-menu-section', role: 'group', 'aria-label': w('CellColor'), show: lists[fold] === 'fill' },
            n('div', { class: 'nk-table-swatches' }, FILLS.map((color) => swatch(color, then(() => s.setCellFill(color)))), none(() => s.setCellFill(null))),
        ),
        unfold('Borders', 'borders'),
        n(
            'div',
            { class: 'nk-table-menu-section', role: 'group', 'aria-label': w('Borders'), show: lists[fold] === 'borders' },
            n('div', { class: 'nk-table-weights' }, WEIGHTS.map((weight) => weightButton(w, weight, (table?.border ?? 'thin') === weight, then(() => s.setTableBorder(weight))))),
            n(
                'div',
                { class: 'nk-table-swatches', role: 'group', 'aria-label': w('BorderColor') },
                INKS.map((color) => swatch(color, then(() => s.setTableBorderColor(color)), { 'aria-pressed': table?.borderColor === color })),
                none(() => s.setTableBorderColor(null)),
            ),
        ),
        rule(),
        item('ClearCells', () => s.clearPickedCells(), { show: s.cellCount > 1 }),
        item('DeleteRow', () => s.deleteRow(), { class: 'is-danger' }),
        item('DeleteColumn', () => s.deleteColumn(), { class: 'is-danger' }),
        item('DeleteTable', () => s.deleteTable(), { class: 'is-danger' }),
    );
}

/* ------------------------------------------------------------------ over the pages */

function find(m: EditorMachine): EditorNode {
    const { s } = m;
    const { w } = m.settings();
    const option = (key: string, name: 'findCase' | 'findWhole' | 'findRegex') =>
        n('label', null, n('input', { type: 'checkbox', model: { value: s[name], set: (value: boolean) => (s[name] = value) }, on: { change: () => s.runFind(false) } }), ` ${w(key)}`);

    return n(
        'div',
        { role: 'dialog', 'aria-label': w('FindReplace'), ...menuPanel(s.findOpen, 'bottom', 'end', ''), class: 'nk-find nk-menu-motion', on: { keydown: escape(() => s.closeFind()) } },
        n(
            'div',
            { class: 'nk-find-row' },
            n(
                'label',
                { class: 'nk-find-field' },
                srOnly(w('Find')),
                icon('<circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3 3"/>', { viewBox: '0 0 16 16', ...HIDDEN }),
                n('input', {
                    type: 'text',
                    ref: 'findInput',
                    model: { value: s.findQuery, set: (value: string) => (s.findQuery = value) },
                    on: { input: () => s.runFind(false), keydown: enter((event) => s.findStep(event.shiftKey ? -1 : 1)) },
                    placeholder: w('Find'),
                    autocomplete: 'off',
                    spellcheck: 'false',
                    'aria-invalid': Boolean(s.findError),
                }),
                n('span', { class: 'nk-find-count', 'aria-live': 'polite' }, text(s.findLabel())),
            ),
            tool(w('FindPrevious'), '<path d="m6 15 6-6 6 6"/>', () => s.findStep(-1), { disabled: !s.findCount }, 'Shift+Enter'),
            tool(w('FindNext'), DOWN, () => s.findStep(1), { disabled: !s.findCount }, 'Enter'),
            tool(w('FindReplace'), '<path d="M4 7h11l-3-3M20 17H9l3 3"/>', () => (s.findReplace = !s.findReplace), { 'aria-pressed': s.findReplace }),
            tool(w('Close'), CROSS, () => s.closeFind(), {}, 'Escape'),
        ),
        n(
            'div',
            { class: 'nk-find-row', show: s.findReplace },
            n(
                'label',
                { class: 'nk-find-field' },
                srOnly(w('ReplaceWith')),
                icon('<path d="M2.5 5h8l-2-2M13.5 11h-8l2 2"/>', { viewBox: '0 0 16 16', ...HIDDEN }),
                n('input', { type: 'text', model: { value: s.replaceText, set: (value: string) => (s.replaceText = value) }, on: { keydown: enter(() => s.replaceOne()) }, placeholder: w('ReplaceWith'), autocomplete: 'off', spellcheck: 'false' }),
            ),
            button(w('Replace'), 'ghost', () => s.replaceOne(), { disabled: !s.findCount || !s.editable }),
            button(w('ReplaceAll'), 'primary', () => s.replaceAll(), { disabled: !s.findCount || !s.editable }),
        ),
        n(
            'div',
            { class: 'nk-find-options' },
            option('MatchCase', 'findCase'),
            option('WholeWord', 'findWhole'),
            option('Regex', 'findRegex'),
            n('span', { class: 'nk-find-notice', show: Boolean(s.findNotice), 'aria-live': 'polite' }, text(s.findNotice)),
        ),
    );
}

/** It carries the pages' zoom, so its marks stay over them pixel for pixel. */
function ruler(m: EditorMachine): EditorNode {
    const { s } = m;
    const { w } = m.settings();
    const handle = (name: string, key: string, left: number, kind: 'firstLine' | 'left' | 'right') =>
        n('button', { type: 'button', class: `nk-ruler-handle nk-ruler-handle-${name}`, style: { left: px(left) }, on: { pointerdown: (event) => s.startRulerDrag(kind, event) }, title: w(key), 'aria-label': w(key) });

    return n(
        'div',
        { class: 'nk-ruler', ref: 'ruler', style: { '--nk-zoom': String(s.zoom / 100), width: px(s.pageWidth()) }, role: 'group', 'aria-label': w('Ruler') },
        n('div', { class: 'nk-ruler-margin', style: { left: '0px', width: px(s.margins.left) } }),
        n('div', { class: 'nk-ruler-margin', style: { right: '0px', width: px(s.margins.right) } }),
        s.rulerTicks().map((tick) => n('div', { key: tick.x, class: cx('nk-ruler-tick', tick.major && 'is-major'), style: { left: px(tick.x) } }, n('span', { show: tick.label !== null }, text(tick.label)))),
        handle('indent', 'FirstLineIndent', s.margins.left + s.firstLineIndent(), 'firstLine'),
        handle('left', 'LeftMargin', s.margins.left, 'left'),
        handle('right', 'RightMargin', s.pageWidth() - s.margins.right, 'right'),
    );
}

const quoted = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function pages(m: EditorMachine): EditorNode {
    const { s } = m;
    // As the editor started: the script keeps the rest up to date.
    const { w, placeholder, title, disabled } = m.first;

    return n('div', {
        class: 'nk-pages',
        ref: 'pages',
        contenteditable: disabled ? undefined : 'true',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': title,
        spellcheck: 'true',
        style: { '--nk-zoom': String(s.zoom / 100) },
        html:
            '<div class="nk-page" data-nk-page="1">' +
            `<div class="nk-page-header" contenteditable="false" data-nk-header="" data-nk-hint="${quoted(w('HeaderHint'))}"></div>` +
            `<div class="nk-page-body" data-nk-content="" data-nk-placeholder="${quoted(placeholder)}"></div>` +
            `<div class="nk-page-footer" contenteditable="false" data-nk-footer="" data-nk-hint="${quoted(w('FooterHint'))}"></div>` +
            '</div>',
    });
}

const CORNERS = [['nw', 'left'], ['ne', 'right'], ['sw', 'left'], ['se', 'right']] as const;
const CROPS = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as const;
const IMAGE_INKS = ['#000000', '#666666', '#b7b7b7', '#ffffff', '#cc0000', '#e69138', '#6aa84f', '#3c78d8', '#674ea7'];

/** The picked image: a frame with corner handles, and its own toolbar. */
function image(m: EditorMachine, id: string): EditorNode {
    const { s } = m;
    const { w } = m.settings();
    const wrap = (name: 'inline' | 'left' | 'right', key: string, html: string) => tool(w(key), html, () => s.setImageWrap(name), { 'aria-pressed': s.imageWrap === name }, '', HIDDEN);
    const preset = (label: string, width: number | null, title?: string) => n('button', { type: 'button', class: 'nk-tool nk-image-preset', title, 'aria-pressed': s.imageWidth === width, click: () => s.setImageWidth(width) }, label);
    const act = (key: string, html: string, click: Handler, props: NodeProps = {}) => tool(w(key), html, click, props, '', HIDDEN);
    const under = { left: px(s.imageBar.left), top: px(s.imageBar.top + 44) };
    const line = s.dropLine;

    return n(
        'div',
        { class: 'nk-image-layer', show: s.imageOpen },
        n(
            'div',
            { class: 'nk-image-frame', show: !s.cropOpen, style: boxed(s.imageBox) },
            CORNERS.map(([corner, side]) => n('span', { class: 'nk-image-handle', 'data-corner': corner, title: w('ResizeImage'), on: { pointerdown: prevent(stop((event) => s.resizeImage(event, side))) } })),
            n('span', { class: 'nk-image-size', show: Boolean(s.imageWidth) }, `${s.imageWidth}%`),
        ),
        // Cropping: the whole picture, dimmed but for the part kept.
        n(
            'div',
            { class: 'nk-crop', show: s.cropOpen, on: { mousedown: prevent() }, style: boxed(s.cropBox) },
            n('img', { class: 'nk-crop-picture', src: s.cropSrc || undefined, alt: '', draggable: 'false' }),
            n(
                'div',
                {
                    class: 'nk-crop-window',
                    title: w('CropHint'),
                    on: { pointerdown: prevent(stop((event) => s.dragCrop(event, 'move'))) },
                    style: { top: `${s.cropInsets[0] * 100}%`, right: `${s.cropInsets[1] * 100}%`, bottom: `${s.cropInsets[2] * 100}%`, left: `${s.cropInsets[3] * 100}%` },
                },
                CROPS.map((handle) => n('span', { class: 'nk-crop-handle', 'data-handle': handle, on: { pointerdown: prevent(stop((event) => s.dragCrop(event, handle))) } })),
            ),
        ),
        // Dragging the image: where it would land.
        n('div', { class: 'nk-image-drop', show: Boolean(line), style: line ? { left: px(line.left), top: px(m.dropTop()), width: px(line.width) } : {} }),
        n(
            'div',
            { class: 'nk-image-bar', ref: 'imageBar', role: 'toolbar', 'aria-label': w('ImageOptions'), show: !s.imageDragging, style: at(s.imageBar), on: { mousedown: prevent() } },
            // While cropping, only what ends it.
            s.cropOpen &&
                n(
                    'div',
                    { key: 'crop', class: 'nk-image-crop-bar' },
                    n('span', { class: 'nk-image-crop-hint' }, w('CropHint')),
                    button(w('Cancel'), 'ghost', () => s.closeCrop()),
                    button(w('CropDone'), 'primary', () => void s.applyCrop()),
                ),
            !s.cropOpen &&
                n(
                    'div',
                    { key: 'tools', class: 'nk-image-tools' },
                    wrap('inline', 'WrapInline', '<rect x="7" y="8" width="10" height="8" rx="1"/><path d="M4 4.5h16M4 19.5h16"/>'),
                    wrap('left', 'WrapLeft', '<rect x="3" y="5" width="9" height="9" rx="1"/><path d="M15 6h6M15 10h6M15 14h6M3 18.5h18"/>'),
                    wrap('right', 'WrapRight', '<rect x="12" y="5" width="9" height="9" rx="1"/><path d="M3 6h6M3 10h6M3 14h6M3 18.5h18"/>'),
                    divider(),
                    n('div', { class: 'nk-image-sizes', role: 'group', 'aria-label': w('ImageSize') }, [25, 50, 75, 100].map((percent) => preset(`${percent}%`, percent)), preset(w('AutoSize'), null, w('OriginalSize'))),
                    divider(),
                    act('CropImage', '<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>', () => void s.startCrop()),
                    act('RotateLeft', '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>', () => void s.rotateImage(-1)),
                    act('RotateRight', '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>', () => void s.rotateImage(1)),
                    act(
                        'ImageBorder',
                        '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><rect x="8" y="8" width="8" height="8" rx="1" stroke-dasharray="2 2"/>',
                        () => {
                            s.imageBorderOpen = !s.imageBorderOpen;
                            s.altOpen = false;
                        },
                        { 'aria-pressed': Boolean(s.imageBorder), 'aria-expanded': s.imageBorderOpen },
                    ),
                    act('ResetImage', '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>', () => s.resetImage(), { show: s.imageEdited }),
                    divider(),
                    act('ImageCaption', '<rect x="4" y="3.5" width="16" height="11" rx="1"/><path d="M7 18.5h10"/>', () => s.toggleImageCaption(), { 'aria-pressed': s.imageHasCaption }),
                    n(
                        'button',
                        {
                            type: 'button',
                            class: 'nk-tool nk-image-preset',
                            title: w('AltText'),
                            click: () => {
                                s.imageBorderOpen = false;
                                s.openAltText();
                            },
                        },
                        'Alt',
                    ),
                    act('ReplaceImage', '<path d="M4 4v5h5"/><path d="M20 20v-5h-5"/><path d="M5 9a7.5 7.5 0 0 1 13.5-2.5M19 15a7.5 7.5 0 0 1-13.5 2.5"/>', () => s.replaceImage()),
                    act('DeleteImage', TRASH, () => s.deleteImage(), { class: 'nk-tool nk-image-delete' }),
                ),
            n('p', { class: 'nk-image-notice', role: 'status', show: Boolean(s.imageNotice) }, text(s.imageNotice)),
        ),
        n(
            'div',
            { class: 'nk-image-border nk-editor-dialog', show: s.imageBorderOpen && !s.cropOpen, role: 'dialog', 'aria-label': w('ImageBorder'), style: under, on: { mousedown: prevent(), keydown: escape(() => (s.imageBorderOpen = false)) } },
            n('p', { class: 'mb-1.5 text-xs font-medium text-fg' }, w('ImageBorder')),
            n('div', { class: 'nk-table-weights' }, WEIGHTS.map((weight) => weightButton(w, weight, (s.imageBorder ?? 'none') === weight, () => s.setImageBorder(weight === 'none' ? null : weight)))),
            n('div', { class: 'nk-table-swatches', role: 'group', 'aria-label': w('BorderColor') }, IMAGE_INKS.map((color) => swatch(color, () => s.setImageBorderColor(color), { 'aria-pressed': Boolean(s.imageBorder) && (s.imageBorderColor ?? '#000000') === color }))),
        ),
        n(
            'div',
            { class: 'nk-image-alt nk-editor-dialog', show: s.altOpen, role: 'dialog', 'aria-label': w('AltText'), style: under, on: { keydown: escape(() => (s.altOpen = false)) } },
            n('label', { class: 'mb-1 block text-xs font-medium text-fg', for: `${id}-alt` }, w('AltText')),
            n('p', { class: 'mb-2 text-xs text-fg-muted' }, w('AltTextHint')),
            n('textarea', { id: `${id}-alt`, class: 'nk-editor-field mb-2 w-full', rows: 2, model: { value: s.altText, set: (value: string) => (s.altText = value) }, focus: s.altOpen, on: { keydown: enter(() => s.applyAltText()) } }),
            n('div', { class: 'flex justify-end gap-2' }, button(w('Cancel'), 'ghost', () => (s.altOpen = false)), button(w('Apply'), 'primary', () => s.applyAltText())),
        ),
    );
}

/** A chip's card: the person or the date, and what can be done with it. */
function chip(m: EditorMachine, id: string): EditorNode {
    const { s } = m;
    const { w } = m.settings();
    const card = s.chipCard;

    return n(
        'div',
        { class: 'nk-chip-card', ref: 'chipCard', show: s.chipOpen, role: 'dialog', 'aria-label': w('ChipCard'), style: at(s.chipBox) },
        n(
            'div',
            { class: 'nk-chip-person', show: card.kind === 'person' },
            n('span', { class: 'nk-chip-avatar', ...HIDDEN }, text(card.initials)),
            n('div', { class: 'min-w-0' }, n('p', { class: 'nk-chip-name' }, text(card.label)), n('p', { class: 'nk-chip-sub', show: Boolean(card.email) }, text(card.email))),
        ),
        n(
            'div',
            { show: card.kind === 'date' },
            n('p', { class: 'nk-chip-name' }, text(card.long)),
            n('label', { class: 'nk-chip-sub mt-2 block', for: `${id}-chip-date` }, w('ChipChangeDate')),
            n('input', { id: `${id}-chip-date`, type: 'date', class: 'nk-editor-field mt-1', value: card.date, disabled: !s.editable, on: { change: (event) => s.setChipDate(event.target.value) } }),
        ),
        n(
            'div',
            { class: 'nk-chip-choices', role: 'group', show: card.kind === 'choice' },
            s.choicesOf(card.list).map((choice) =>
                n(
                    'button',
                    { key: choice.value, type: 'button', class: 'nk-chip-choice', disabled: !s.editable, 'aria-pressed': card.value === choice.value, click: () => s.setChipChoice(choice.value) },
                    n('span', { 'data-chip': 'choice', 'data-value': choice.value }, choice.label),
                ),
            ),
        ),
        n('a', { class: 'nk-chip-link', show: card.kind === 'link', href: card.href || undefined, target: '_blank', rel: 'noopener noreferrer' }, text(card.href)),
        n(
            'div',
            { class: 'nk-chip-actions' },
            button(w('Copy'), 'ghost', () => void s.copyLink(), { show: card.kind === 'link' }),
            button(w('LinkEdit'), 'ghost', () => s.editPickedLink(), { show: card.kind === 'link' && s.editable }),
            n('a', { class: 'nk-editor-btn nk-editor-btn-ghost', show: card.kind === 'person' && Boolean(card.email), href: `mailto:${text(card.email)}` }, w('ChipEmail')),
            button(w('ChipRemove'), 'ghost', () => s.removeChip(), { show: s.editable }),
        ),
    );
}

/** Beside a selection: comment on it. */
function fab(m: EditorMachine): EditorNode {
    const { s } = m;
    const { w } = m.settings();

    return tool(
        w('AddComment'),
        `${COMMENT}<path d="M12 8v6M9 11h6"/>`,
        () => s.startComment(),
        { class: 'nk-comment-fab', show: s.commentFab.show && !s.draftId, style: at(s.commentFab), on: { mousedown: prevent() } },
        'Ctrl+Alt+M',
        HIDDEN,
    );
}

/* ------------------------------------------------------------------ comments and suggestions */

type ReviewItem = ReturnType<EditorMachine['s']['reviewItems']>[number];

function review(m: EditorMachine): EditorNode {
    const { s } = m;
    const { w } = m.settings();
    /** Where a comment is typed, and the people its "@" lists. */
    const box = (field: CommentField, value: string, set: (value: string) => void, props: NodeProps, id?: string) =>
        n('textarea', {
            model: { value, set },
            class: 'nk-editor-field nk-review-input',
            on: { input: (event) => s.commentInput(event, field), keydown: (event) => s.commentKeys(event, field, id), blur: () => (s.commentMention = null) },
            ...props,
        });
    const people = (field: CommentField) =>
        n(
            'div',
            { class: 'nk-comment-people', role: 'listbox', show: s.commentMention?.field === field && s.commentPeople().length > 0, on: { mousedown: prevent() } },
            s.commentPeople().map((person, index) =>
                n(
                    'button',
                    { key: String(person.id), type: 'button', class: 'nk-comment-person', role: 'option', 'aria-selected': index === s.commentMentionIndex, click: stop(() => s.pickCommentPerson(person)) },
                    n('span', { class: 'nk-review-avatar' }, s.initialsOf(person.name)),
                    n('span', { class: 'nk-comment-person-name' }, text(person.name)),
                    n('span', { class: 'nk-comment-person-email' }, text(person.email || '')),
                ),
            ),
        );
    const small = (key: string, look: string, html: string, click: Handler, props: NodeProps = {}) => n('button', { type: 'button', class: look, title: w(key), click: stop(click), ...props }, icon(html, HIDDEN), srOnly(w(key)));

    const comment = (item: ReviewItem, one: NonNullable<ReviewItem['thread']>['comments'][number], index: number) => {
        const editing = s.isEditing(item.key, index);
        return n(
            'div',
            { key: index, class: 'nk-review-comment' },
            n(
                'div',
                { class: 'nk-review-meta' },
                n('span', { class: 'nk-review-avatar' }, s.initialsOf(one.author)),
                n('span', { class: 'nk-review-name' }, text(one.author)),
                n('span', { class: 'nk-review-time' }, text(s.when(one.time))),
                n('span', { class: 'nk-review-edited', show: Boolean(one.edited) }, w('CommentEdited')),
                n(
                    'span',
                    { class: 'nk-review-own', show: s.isMine(one) && !editing },
                    small('CommentEdit', 'nk-review-mini', '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>', () => s.startEdit(item.key, index)),
                    small('CommentDelete', 'nk-review-mini', TRASH, () => s.deleteComment(item.key, index)),
                ),
            ),
            n('p', { class: 'nk-review-text', show: !editing }, s.commentRuns(one).map((run, at) => n('span', { key: at, class: run.mention ? 'nk-review-mention' : undefined }, text(run.text)))),
            n(
                'div',
                { class: 'nk-review-edit', show: editing, click: stop() },
                box('edit', s.editText, (value) => (s.editText = value), { rows: 2 }),
                people('edit'),
                n('div', { class: 'nk-review-buttons' }, button(w('Cancel'), 'ghost', () => s.cancelEdit()), button(w('CommentSave'), 'primary', () => s.saveEdit(), { disabled: !s.editText.trim() })),
            ),
        );
    };

    const thread = (item: ReviewItem, one: NonNullable<ReviewItem['thread']>) =>
        n(
            'div',
            { key: 'thread' },
            n('p', { class: 'nk-review-quote', show: Boolean(one.quote) }, text(one.quote)),
            n('p', { class: 'nk-review-orphan', show: item.orphan }, w('CommentOrphan')),
            one.comments.map((entry, index) => comment(item, entry, index)),
            n(
                'div',
                { class: 'nk-review-actions', show: s.canReview },
                small('Resolve', 'nk-review-icon', TICK, () => s.resolveThread(item.key, true), { show: !one.resolved }),
                n('button', { type: 'button', class: 'nk-review-link', show: Boolean(one.resolved), click: stop(() => s.resolveThread(item.key, false)) }, w('Reopen')),
                small('DeleteThread', 'nk-review-icon', TRASH, () => s.deleteThread(item.key)),
            ),
            n(
                'div',
                { class: 'nk-review-reply', show: s.canReview && s.activeReview === item.key && !one.resolved, click: stop() },
                box('reply', s.replyText, (value) => (s.replyText = value), { rows: 1, placeholder: w('ReplyPlaceholder') }, item.key),
                people('reply'),
                n('div', { class: 'nk-review-buttons', show: Boolean(s.replyText.trim()) }, button(w('Cancel'), 'ghost', () => (s.replyText = '')), button(w('ReplyVerb'), 'primary', () => s.reply(item.key))),
            ),
        );

    const suggestion = (item: ReviewItem, one: NonNullable<ReviewItem['suggestion']>) => {
        const inserted = () => n('ins', null, text(one.inserted));
        const deleted = () => n('del', null, text(one.deleted));
        return n(
            'div',
            { key: 'suggestion' },
            n(
                'div',
                { class: 'nk-review-meta' },
                n('span', { class: 'nk-review-avatar is-suggestion' }, s.initialsOf(one.author)),
                n('span', { class: 'nk-review-name' }, text(one.author)),
                n('span', { class: 'nk-review-time' }, text(s.when(one.time))),
            ),
            n(
                'p',
                { class: 'nk-review-change' },
                n('span', { show: one.kind === 'insert' }, `${w('SuggestAdd')} `, inserted()),
                ' ',
                n('span', { show: one.kind === 'delete' }, `${w('SuggestDelete')} `, deleted()),
                ' ',
                n('span', { show: one.kind === 'replace' }, `${w('SuggestReplace')} `, deleted(), ` ${w('SuggestWith')} `, inserted()),
                ' ',
                n(
                    'span',
                    { show: ['format', 'style', 'split', 'join'].includes(one.kind) },
                    n('span', { class: 'nk-review-what' }, text(s.suggestionLabel(one))),
                    ' ',
                    n('span', { class: 'nk-review-subject', show: Boolean(one.inserted) }, text(one.inserted)),
                ),
            ),
            n(
                'div',
                { class: 'nk-review-actions', show: s.canReview },
                small('Accept', 'nk-review-icon is-accept', TICK, () => s.settleSuggestion(item.key, true)),
                small('Reject', 'nk-review-icon is-reject', CROSS, () => s.settleSuggestion(item.key, false)),
            ),
        );
    };

    const items = s.reviewItems();

    return n(
        'aside',
        { class: 'nk-review', show: s.reviewOpen, 'aria-label': w('ReviewPanel') },
        n(
            'div',
            { class: 'nk-review-head' },
            n('span', { class: 'nk-review-title' }, w('ReviewPanel')),
            n('span', { class: 'nk-review-count', show: Boolean(s.openCount()) }, text(s.openCount())),
            closeButton(w('Close'), () => s.toggleReview(false)),
        ),
        n(
            'div',
            { class: 'nk-review-tools' },
            n('label', { class: 'nk-review-check' }, n('input', { type: 'checkbox', model: { value: s.showResolved, set: (value: boolean) => (s.showResolved = value) } }), n('span', null, w('ShowResolved'))),
            n(
                'div',
                { class: 'nk-review-all', show: s.suggestions.length > 0 && s.canReview },
                n('button', { type: 'button', class: 'nk-review-link', click: () => s.settleAll(true) }, w('AcceptAll')),
                n('button', { type: 'button', class: 'nk-review-link', click: () => s.settleAll(false) }, w('RejectAll')),
            ),
        ),
        n(
            'div',
            { class: 'nk-review-list', ref: 'reviewList' },
            // A new comment, while it is being written.
            n(
                'article',
                { class: 'nk-review-card is-active', show: Boolean(s.draftId) },
                n('div', { class: 'nk-review-meta' }, n('span', { class: 'nk-review-avatar' }, s.initialsOf(s.authorName())), n('span', { class: 'nk-review-name' }, s.authorName())),
                box('draft', s.draftText, (value) => (s.draftText = value), { ref: 'draftInput', rows: 2, placeholder: w('CommentPlaceholder') }),
                people('draft'),
                n('div', { class: 'nk-review-buttons' }, button(w('Cancel'), 'ghost', () => s.cancelDraft()), button(w('CommentVerb'), 'primary', () => s.saveDraft(), { disabled: !s.draftText.trim() })),
            ),
            items.map((item) =>
                n(
                    'article',
                    { key: item.key, class: cx('nk-review-card', s.activeReview === item.key && 'is-active', item.thread?.resolved && 'is-resolved'), 'data-review': item.key, click: () => s.focusReview(item.key) },
                    item.thread && thread(item, item.thread),
                    item.suggestion && suggestion(item, item.suggestion),
                ),
            ),
            n('p', { class: 'nk-review-empty', show: !s.draftId && !items.length }, w('ReviewEmpty')),
        ),
    );
}

/* ------------------------------------------------------------------ characters, voice, contents */

const CHARACTERS = ['recent', 'emoji', 'symbols', 'punctuation', 'currency', 'math', 'arrows', 'letters', 'greek'] as const;

function characters(m: EditorMachine): EditorNode {
    const { s } = m;
    const { w } = m.settings();
    // Drawn once mounted: what a server has no use for.
    const entries = s.initialized ? s.characterList() : [];

    return n(
        'div',
        { class: 'nk-chars', show: s.charsOpen, role: 'dialog', 'aria-label': w('SpecialCharacters'), on: { keydown: escape(() => (s.charsOpen = false)) } },
        n('div', { class: 'nk-chars-head' }, n('span', null, w('SpecialCharacters')), closeButton(w('Close'), () => (s.charsOpen = false))),
        n('input', { type: 'search', ref: 'charsSearch', class: 'nk-editor-field nk-chars-search', model: { value: s.charsQuery, set: (value: string) => (s.charsQuery = value) }, placeholder: w('SearchCharacters'), 'aria-label': w('SearchCharacters') }),
        n(
            'div',
            { class: 'nk-chars-groups', role: 'group', show: !s.charsQuery.trim() },
            CHARACTERS.map((group) =>
                n(
                    'button',
                    { type: 'button', ...(group === 'recent' ? { show: s.charsRecent.length > 0 } : {}), 'aria-pressed': s.charsGroup === group, click: () => (s.charsGroup = group) },
                    w(`Chars${group[0].toUpperCase()}${group.slice(1)}`),
                ),
            ),
        ),
        n(
            'div',
            { class: 'nk-chars-grid', on: { mousedown: prevent() } },
            entries.map((entry) => n('button', { key: entry.group + entry.char, type: 'button', class: 'nk-chars-key', title: entry.name, 'aria-label': entry.name, click: () => s.insertCharacter(entry.char) }, s.characterFace(entry.char))),
            n('p', { class: 'nk-chars-empty', show: s.initialized && !entries.length }, w('CharsNone')),
        ),
    );
}

const LANGUAGES = [['fr-FR', 'Français'], ['en-US', 'English (US)'], ['en-GB', 'English (UK)'], ['es-ES', 'Español'], ['de-DE', 'Deutsch'], ['it-IT', 'Italiano'], ['pt-PT', 'Português'], ['nl-NL', 'Nederlands'], ['ar-SA', 'العربية']];

/** Speak, the text goes in at the caret. */
function voice(m: EditorMachine): EditorNode {
    const { s } = m;
    const { w } = m.settings();
    const name = s.voiceListening ? w('VoiceStop') : w('VoiceStart');

    return n(
        'div',
        { class: 'nk-voice', show: s.voiceOpen, role: 'dialog', 'aria-label': w('VoiceTyping'), on: { mousedown: prevent() } },
        n(
            'button',
            { type: 'button', class: 'nk-voice-mic', 'aria-pressed': s.voiceListening, title: name, disabled: !s.voiceSupported, click: () => (s.voiceListening ? s.stopVoice() : s.startVoice()) },
            icon('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>', HIDDEN),
            srOnly(name),
        ),
        n(
            'div',
            { class: 'nk-voice-body' },
            n('span', { class: 'nk-voice-state' }, s.voiceError || (s.voiceListening ? s.voiceHint() : w('VoiceIdle'))),
            n('span', { class: 'nk-voice-heard', show: Boolean(s.voiceInterim) }, text(s.voiceInterim)),
            n('select', { class: 'nk-voice-lang', value: s.voiceLang, on: { change: (event) => s.setVoiceLang(event.target.value) }, 'aria-label': w('Language') }, LANGUAGES.map(([code, language]) => n('option', { value: code }, language))),
        ),
        closeButton(w('Close'), () => s.closeVoice()),
    );
}

/** A picked table of contents: its style, or take it away. */
function contents(m: EditorMachine): EditorNode {
    const { s } = m;
    const { w } = m.settings();
    const style = (key: string, name: 'pages' | 'links') => n('button', { type: 'button', class: 'nk-tool nk-image-preset', 'aria-pressed': s.tocStyle === name, click: () => s.setTocStyle(name) }, w(key));

    return n(
        'div',
        { class: 'nk-toc-bar', ref: 'tocBar', show: s.tocOpen, role: 'toolbar', 'aria-label': w('TableOfContents'), style: at(s.tocBar), on: { mousedown: prevent() } },
        style('TocPages', 'pages'),
        style('TocLinks', 'links'),
        divider(),
        tool(w('TocDelete'), TRASH, () => s.deleteToc(), { class: 'nk-tool nk-image-delete' }, '', HIDDEN),
    );
}

/* ------------------------------------------------------------------ the versions */

/** A version to read on the left, the versions on the right. */
function history(m: EditorMachine): EditorNode {
    const { s } = m;
    const { w } = m.settings();
    const shown = s.versions.findIndex((version) => version.id === s.selectedVersion);

    const item = (version: (typeof s.versions)[number]) =>
        n(
            'div',
            { key: version.id, class: cx('nk-history-item', version.id === s.selectedVersion && 'is-selected') },
            n(
                'button',
                { type: 'button', class: 'nk-history-pick', 'aria-pressed': version.id === s.selectedVersion, click: () => void s.selectVersion(version.id) },
                n('span', { class: 'nk-history-row' }, n('span', { class: cx('nk-history-name', version.name && 'is-named') }, text(s.versionTitle(version))), n('span', { class: 'nk-history-current', show: version.id === s.versions[0].id }, w('CurrentVersion'))),
                n('span', { class: 'nk-history-when', show: Boolean(version.name) }, text(s.versionTime(version.time))),
                n('span', { class: 'nk-history-authors' }, version.authors.map((name) => n('span', { key: name }, n('span', { class: 'nk-history-dot', style: { background: s.authorColor(name) } }), n('span', null, text(name))))),
            ),
            n(
                'button',
                { type: 'button', class: 'nk-history-rename', show: s.canReview, title: w('NameVersion'), 'aria-label': w('NameVersion'), click: () => s.renameVersion(version.id) },
                icon('<path d="M10.5 2.5l3 3-8 8h-3v-3z"/>', { viewBox: '0 0 16 16', ...HIDDEN }),
            ),
            s.renamingVersion === version.id &&
                n(
                    'div',
                    { class: 'nk-history-naming' },
                    n('input', {
                        type: 'text',
                        'data-version-name': '',
                        class: 'nk-editor-field',
                        model: { value: s.versionDraft, set: (value: string) => (s.versionDraft = value) },
                        maxlength: 120,
                        placeholder: w('VersionName'),
                        'aria-label': w('VersionName'),
                        on: {
                            keydown: (event) => {
                                enter(() => void s.saveVersionName(version.id))(event);
                                escape(() => (s.renamingVersion = ''))(event);
                            },
                        },
                    }),
                    button('OK', 'primary', () => void s.saveVersionName(version.id)),
                ),
        );

    return n(
        'div',
        { class: 'nk-history', show: s.historyOpen, role: 'dialog', 'aria-modal': 'true', 'aria-label': w('VersionHistory') },
        n(
            'div',
            { class: 'nk-history-bar' },
            n('button', { type: 'button', class: 'nk-history-back', click: () => s.closeHistory(), 'aria-label': w('BackToDocument'), title: w('BackToDocument') }, icon('<path d="M12.5 8h-9M7 4 3 8l4 4"/>', { viewBox: '0 0 16 16', ...HIDDEN })),
            n('div', { class: 'nk-history-heading' }, n('span', { class: 'nk-history-title' }, text(s.versionTitle(s.versions[shown]))), n('span', { class: 'nk-history-subtitle' }, text(s.versionSubtitle()))),
            n('label', { class: 'nk-history-toggle' }, n('input', { type: 'checkbox', checked: s.historyDiff, on: { change: () => s.toggleHistoryDiff() } }), n('span', null, w('ShowChanges'))),
            button(w('RestoreVersion'), 'primary', () => void s.restoreVersion(), { disabled: !s.canReview || !s.versions.length || s.selectedVersion === s.versions[0].id }),
        ),
        n(
            'div',
            { class: 'nk-history-main' },
            n(
                'div',
                { class: 'nk-history-canvas' },
                n(
                    'div',
                    { class: 'nk-history-sheet' },
                    // The script fills it with the version shown.
                    n('div', { class: 'nk-page-body nk-history-doc', ref: 'historyDoc', 'aria-busy': s.historyBusy, html: '' }),
                    n(
                        'div',
                        { class: 'nk-history-legend', show: s.historyDiff && shown < s.versions.length - 1 },
                        n('span', null, n('span', { class: 'nk-diff-ins' }, w('LegendAdded')), ` ${w('DiffAdded')}`),
                        ' ',
                        n('span', null, n('span', { class: 'nk-diff-del' }, w('LegendRemoved')), ` ${w('DiffRemoved')}`),
                    ),
                ),
            ),
            n(
                'aside',
                { class: 'nk-history-side', 'aria-label': w('Versions') },
                n('div', { class: 'nk-history-side-head' }, w('VersionHistory')),
                n(
                    'div',
                    { class: 'nk-history-filter', role: 'group', 'aria-label': w('Filter') },
                    n('button', { type: 'button', 'aria-pressed': !s.historyNamed, click: () => (s.historyNamed = false) }, w('AllVersions')),
                    n('button', { type: 'button', 'aria-pressed': s.historyNamed, click: () => (s.historyNamed = true) }, w('NamedVersions')),
                ),
                n(
                    'div',
                    { class: 'nk-history-list', ref: 'historyList' },
                    s.versionGroups().map((group) => n('div', { key: group.label }, n('span', { class: 'nk-history-day' }, text(group.label)), group.items.map(item))),
                    n('p', { class: 'nk-history-empty', show: !s.versions.length && !s.historyBusy }, w('NoVersions')),
                ),
            ),
        ),
    );
}

/** The "/" menu, and the "@" one: where it was typed, at the start of a line or after a space. */
function slash(m: EditorMachine): EditorNode {
    const { s } = m;
    const { w } = m.settings();
    const items = s.slashItems();

    return n(
        'div',
        { show: s.slashOpen, ref: 'slashMenu', role: 'listbox', 'aria-label': w('SlashInsert'), class: 'nk-slash nk-editor-menu', style: { left: px(s.slashX), top: px(s.slashY) }, on: { mousedown: prevent() }, outside: () => s.closeSlash() },
        items.map((item) =>
            n(
                'div',
                { key: item.id },
                n('p', { class: 'nk-slash-group', show: Boolean(item.heading) }, text(item.heading)),
                n(
                    'button',
                    { type: 'button', role: 'option', class: 'nk-slash-item', 'aria-selected': item.index === s.slashIndex, on: { mouseenter: () => (s.slashIndex = item.index), click: () => s.runSlash(item.id) } },
                    n('span', { class: 'nk-slash-icon', show: !item.initials }, n('svg', { viewBox: '0 0 16 16', ...HIDDEN }, n('path', { d: item.icon }))),
                    n(
                        'span',
                        { class: 'nk-slash-avatar', show: Boolean(item.initials), ...HIDDEN },
                        n('img', { show: Boolean(item.avatar), src: item.avatar || undefined, alt: '' }),
                        n('span', { show: !item.avatar }, text(item.initials)),
                    ),
                    n('span', { class: 'nk-slash-text' }, n('span', null, text(item.label)), n('small', { show: Boolean(item.sub) }, text(item.sub))),
                ),
            ),
        ),
        n('p', { class: 'nk-slash-empty', show: !items.length }, s.slashTrigger === '@' ? w('ChipEmpty') : w('SlashEmpty')),
    );
}

/** Cloned by the script when a new sheet is needed; outside the pages, so the caret never lands in it. */
const TEMPLATE = /*#__PURE__*/ n('div', {
    class: 'nk-page',
    'data-nk-page-template': '',
    hidden: true,
    ...HIDDEN,
    html: '<div class="nk-page-header" contenteditable="false" data-nk-header=""></div><div class="nk-page-body" data-nk-content=""></div><div class="nk-page-footer" contenteditable="false" data-nk-footer=""></div>',
});

/* ------------------------------------------------------------------ the status bar and the dialogs */

function statusbar(m: EditorMachine): EditorNode {
    const { s } = m;
    const { w } = m.settings();
    const strong = (value: unknown) => n('span', { class: 'font-medium text-fg' }, text(value));

    return n(
        'div',
        { class: 'nk-native-statusbar' },
        n(
            'div',
            { class: 'flex items-center gap-2' },
            n('span', { class: 'nk-status-chip' }, `${w('Page')} `, strong(s.activePage), ' ', n('span', { class: 'opacity-50' }, '/'), ' ', n('span', null, text(s.pageCount))),
            n('button', { type: 'button', class: 'nk-status-chip hover:text-fg', click: () => s.openWordCount(), title: `${w('WordCount')} (Ctrl+Shift+C)` }, strong(s.words), ` ${w('Words')}`),
            n('span', { class: 'nk-status-chip' }, strong(s.characters), ` ${w('Chars')}`),
        ),
        n(
            'div',
            { class: 'flex items-center gap-2' },
            n('span', { show: s.busy, class: 'nk-status-chip' }, w('Converting')),
            n('span', { show: Boolean(s.historyNotice), class: 'nk-status-chip text-fg', role: 'status' }, text(s.historyNotice)),
            n('button', { type: 'button', class: 'nk-status-chip hover:text-fg', show: s.versions.length > 0, click: () => void s.openHistory(), title: `${w('SeeVersionHistory')} (Ctrl+Alt+Shift+H)` }, `${w('LastVersion')} `, strong(s.versions.length ? s.versionTime(s.versions[0].time) : '')),
            n('span', { show: Boolean(s.conversionError), class: 'max-w-xs truncate rounded-md bg-red-500/10 px-2 py-0.5 text-red-600 dark:text-red-400', click: () => (s.conversionError = ''), title: w('Dismiss') }, text(s.conversionError)),
            n('button', { type: 'button', class: 'nk-status-chip hover:text-fg', click: () => s.togglePagination(), title: w('TogglePagination') }, s.paginated ? w('Paged') : w('Continuous')),
            n(
                'select',
                { class: 'nk-status-select', value: s.zoomMode === 'fit' ? 'fit' : s.zoom, on: { change: (event) => s.setZoom(event.target.value === 'fit' ? 'fit' : Number(event.target.value)) }, 'aria-label': w('Zoom') },
                n('option', { value: 'fit' }, w('Fit')),
                [50, 75, 90, 100, 125, 150, 200].map((level) => n('option', { value: String(level) }, `${level}%`)),
            ),
        ),
    );
}

const backdrop = (show: boolean, close: () => void, ...children: EditorNode[]) => n('div', { show, motion: 'opacity', class: 'nk-editor-backdrop', click: self(close) }, children);

/** Choose the size before inserting. */
function tableDialog(m: EditorMachine): EditorNode {
    const { s } = m;
    const { w } = m.settings();
    const close = () => (s.showTableDialog = false);
    const field = (key: string, max: number, name: 'tableDialogRows' | 'tableDialogCols') =>
        n(
            'label',
            { class: 'block' },
            n('span', { class: 'mb-1 block text-xs text-fg-muted' }, w(key)),
            n('input', { type: 'number', min: 1, max, step: 1, class: 'nk-editor-field', model: { value: s[name], set: (value: number) => (s[name] = value), number: true }, on: { keydown: enter(() => s.confirmTableDialog()) } }),
        );
    const cell = (row: number, col: number) => {
        const size = () => {
            s.tableDialogRows = row;
            s.tableDialogCols = col;
        };
        return n('button', {
            type: 'button',
            class: cx(
                'size-4 rounded-[2px] border border-edge bg-surface transition-colors duration-fast ease-standard hover:border-primary/60 hover:bg-primary/25',
                s.gridRows >= row && s.gridCols >= col && 'bg-primary! border-primary! ring-1 ring-primary/50',
                s.gridRows > 0 && (row === s.gridRows || col === s.gridCols) && (s.gridRows < row || s.gridCols < col) && 'bg-primary/45! border-primary/70!',
            ),
            on: {
                mouseenter: () => {
                    s.setGrid(row, col);
                    size();
                },
                click: () => {
                    size();
                    s.confirmTableDialog();
                    s.setGrid(0, 0);
                },
            },
            'aria-label': `${row} by ${col}`,
        });
    };

    return backdrop(
        s.showTableDialog,
        close,
        n(
            'div',
            { class: 'nk-editor-dialog' },
            n('h3', null, w('InsertTableTitle')),
            n('div', { class: 'mb-3 grid grid-cols-2 gap-3' }, field('Rows', 50, 'tableDialogRows'), field('Columns', 20, 'tableDialogCols')),
            n('p', { class: 'mb-1.5 text-xs text-fg-muted' }, w('PickSize')),
            n(
                'div',
                { class: 'mb-4 grid grid-cols-10 gap-0.5 rounded-md border border-edge/70 p-1.5', css: { background: 'color-mix(in srgb, var(--nk-canvas) 55%, transparent)' }, on: { mouseleave: () => s.setGrid(0, 0) } },
                Array.from({ length: 80 }, (_, index) => cell(Math.floor(index / 10) + 1, (index % 10) + 1)),
            ),
            n(
                'div',
                { class: 'flex items-center justify-between gap-2' },
                n('span', { class: 'text-xs tabular-nums text-fg-muted' }, n('span', { class: 'font-medium text-fg' }, text(s.tableDialogRows)), ' × ', n('span', { class: 'font-medium text-fg' }, text(s.tableDialogCols))),
                n('div', { class: 'flex gap-2' }, button(w('Cancel'), 'ghost', close), button(w('Insert'), 'primary', () => s.confirmTableDialog())),
            ),
        ),
    );
}

/** The point the right-click menu grows out of: the pointer, not some earlier element. */
const tableAnchor = (m: EditorMachine): EditorNode => n('span', { class: 'nk-menu-anchor', 'data-menu-trigger': '', ...HIDDEN, style: { left: px(m.s.tableMenuAnchor.x), top: px(m.s.tableMenuAnchor.y) } });

function tableMenu(m: EditorMachine): EditorNode {
    const { s } = m;
    const { w } = m.settings();
    const table = s.tableInfo();
    const close = () => (s.tableMenuOpen = false);
    const strong = (value: number) => n('span', null, String(value));

    return n(
        'div',
        {
            show: s.tableMenuOpen,
            motion: 'menu',
            'data-align': 'start',
            class: 'nk-menu-motion nk-editor-menu nk-table-menu absolute z-40',
            ref: 'tableMenu',
            'data-side': s.tableMenuSide,
            style: { left: px(s.tableMenuX), top: px(s.tableMenuY) },
            outside: close,
            on: { 'nk-unfold': () => void s.$nextTick(() => s.placeTableMenu()) },
        },
        n('p', { class: 'nk-table-menu-note' }, table && n('span', null, `${w('RowWord')} `, strong(table.rowIndex + 1), ` ${w('Of')} `, strong(table.rows), `, ${w('ColumnWord')} `, strong(table.column + 1), ` ${w('Of')} `, strong(table.columns))),
        tableActions(m, 'menuSection', close),
    );
}

const linkAnchor = (): EditorNode => n('span', { class: 'nk-menu-anchor is-link', 'data-menu-trigger': '', ...HIDDEN });

function link(m: EditorMachine, id: string): EditorNode {
    const { s } = m;
    const { w } = m.settings();

    return n(
        'div',
        { ...menuPanel(s.linkOpen, 'top', 'center', 'absolute inset-x-0 bottom-12 z-30 mx-auto w-full max-w-md'), outside: () => (s.linkOpen = false) },
        n(
            'div',
            { class: 'nk-editor-dialog mx-auto w-full max-w-md' },
            n('label', { class: 'mb-1.5 block text-xs font-medium text-fg-muted', for: `${id}-link` }, w('LinkShort')),
            n(
                'div',
                { class: 'flex items-center gap-2' },
                n('input', { id: `${id}-link`, type: 'url', class: 'nk-editor-field min-w-0 flex-1', placeholder: 'https://example.com', model: { value: s.linkUrl, set: (value: string) => (s.linkUrl = value) }, on: { keydown: enter(() => s.applyLink()) } }),
                button(w('Apply'), 'primary', () => s.applyLink()),
                button(w('Remove'), 'ghost', () => s.removeLink()),
            ),
        ),
    );
}

function pageSetup(m: EditorMachine): EditorNode {
    const { s } = m;
    const { w } = m.settings();
    const close = () => (s.showPageSetup = false);
    const select = (key: string, name: 'pageSize' | 'orientation' | 'columns', options: Array<[string, string]>) => [
        n('label', { class: 'mb-1 block text-xs text-fg-muted' }, w(key)),
        n('select', { class: 'nk-editor-field mb-3', model: { value: s[name], set: (value) => ((s as unknown as Record<string, unknown>)[name] = value), number: name === 'columns' } }, options.map(([value, label]) => n('option', { value }, label))),
    ];

    return backdrop(
        s.showPageSetup,
        close,
        n(
            'div',
            { class: 'nk-editor-dialog', css: { width: 'min(100% - 2rem, 22rem)' } },
            n('h3', null, w('PageSetupTitle')),
            select('PaperSize', 'pageSize', [['a4', 'A4 (210 × 297 mm)'], ['letter', 'Letter (8.5 × 11 in)'], ['legal', 'Legal (8.5 × 14 in)']]),
            select('Orientation', 'orientation', [['portrait', w('Portrait')], ['landscape', w('Landscape')]]),
            select('Columns', 'columns', [['1', w('ColumnsOne')], ['2', w('ColumnsTwo')], ['3', w('ColumnsThree')]]),
            n(
                'label',
                { class: 'mb-3 flex cursor-pointer items-center gap-2 text-xs text-fg' },
                n('input', { type: 'checkbox', class: 'size-3.5 accent-primary', checked: s.differentFirstPage, on: { change: () => s.toggleFirstPage() } }),
                w('DifferentFirstPage'),
            ),
            n('label', { class: 'mb-1 block text-xs text-fg-muted' }, w('Margins')),
            n(
                'div',
                { class: 'mb-4 grid grid-cols-2 gap-2' },
                (['top', 'bottom', 'left', 'right'] as const).map((side) =>
                    n(
                        'label',
                        { class: 'flex items-center gap-1.5 text-xs' },
                        n('span', { class: 'w-12 text-fg-muted' }, w(side[0].toUpperCase() + side.slice(1))),
                        n('input', { type: 'number', min: 0, max: 4, step: 0.25, class: 'nk-editor-field', value: s.marginInches(side), on: { input: (event) => s.setMargin(side, parseFloat(event.target.value) || 0) } }),
                    ),
                ),
            ),
            n('div', { class: 'flex justify-end gap-2' }, button(w('Cancel'), 'ghost', close), button(w('Apply'), 'primary', () => s.applyPageSetup())),
        ),
    );
}

const SHORTCUTS: Array<[string, Array<[string[], string]>]> = [
    ['KeysText', [[['Ctrl', 'B'], 'Bold'], [['Ctrl', 'I'], 'Italic'], [['Ctrl', 'U'], 'Underline'], [['Ctrl', 'K'], 'InsertLink'], [['Ctrl', '\\'], 'ClearFormatting'], [['Ctrl', 'Alt', '0'], 'StyleParagraph'], [['Ctrl', 'Alt', '1…4'], 'KeysHeadings']]],
    ['KeysParagraph', [[['Ctrl', 'Shift', '7'], 'NumberedList'], [['Ctrl', 'Shift', '8'], 'BulletList'], [['Ctrl', 'Shift', '9'], 'Checklist'], [['Tab'], 'Indent'], [['Shift', 'Tab'], 'Outdent']]],
    ['KeysInsert', [[['Ctrl', 'Enter'], 'PageBreak'], [['Shift', 'Enter'], 'LineBreak'], [['/'], 'KeysSlash'], [['@'], 'Mention'], [['Ctrl', 'Alt', 'F'], 'Footnote'], [['Ctrl', 'Alt', 'M'], 'AddComment']]],
    [
        'KeysTools',
        [
            [['Ctrl', 'Z'], 'Undo'],
            [['Ctrl', 'Y'], 'Redo'],
            [['Ctrl', 'F'], 'Find'],
            [['Ctrl', 'H'], 'FindReplace'],
            [['Ctrl', 'Shift', 'C'], 'WordCount'],
            [['Ctrl', 'Shift', 'S'], 'VoiceTyping'],
            [['Ctrl', 'Alt', 'Shift', 'H'], 'VersionHistory'],
            [['Ctrl', 'P'], 'Print'],
            [['Alt', '/'], 'SearchMenus'],
            [['Ctrl', '/'], 'KeyboardShortcuts'],
        ],
    ],
    ['KeysReview', [[['Ctrl', 'Alt', 'Shift', 'Z'], 'ModeEditing'], [['Ctrl', 'Alt', 'Shift', 'X'], 'ModeSuggesting'], [['Ctrl', 'Alt', 'Shift', 'C'], 'ModeViewing']]],
];

function shortcuts(m: EditorMachine): EditorNode {
    const { s } = m;
    const { w } = m.settings();
    const close = () => (s.shortcutsOpen = false);
    const shown = ([keys, key]: [string[], string]) => s.shortcutShown(`${w(key)} ${keys.join(' ')}`);

    return backdrop(
        s.shortcutsOpen,
        close,
        n(
            'div',
            { class: 'nk-editor-dialog nk-shortcuts', role: 'dialog', 'aria-label': w('KeyboardShortcuts'), on: { keydown: escape(close) } },
            n('div', { class: 'nk-chars-head' }, n('h3', null, w('KeyboardShortcuts')), closeButton(w('Close'), close)),
            n('input', { type: 'search', class: 'nk-editor-field nk-chars-search', model: { value: s.shortcutsQuery, set: (value: string) => (s.shortcutsQuery = value) }, focus: s.shortcutsOpen, placeholder: w('SearchShortcuts'), 'aria-label': w('SearchShortcuts') }),
            n(
                'div',
                { class: 'nk-shortcuts-list' },
                SHORTCUTS.map(([group, rows]) =>
                    n(
                        'section',
                        { show: rows.some(shown) },
                        n('h4', null, w(group)),
                        // A key as this computer names it (⌘ on a Mac), once in the browser.
                        rows.map((row) => n('div', { class: 'nk-shortcut', show: shown(row) }, n('span', null, w(row[1])), n('span', { class: 'nk-shortcut-keys' }, row[0].map((key) => n('kbd', null, s.initialized ? s.keyName(key) : key))))),
                    ),
                ),
            ),
        ),
    );
}

/** The menus, searched. */
function menuSearch(m: EditorMachine): EditorNode {
    const { s } = m;
    const { w } = m.settings();
    const entries = s.menuSearchItems();
    const close = () => (s.menuSearchOpen = false);

    return n(
        'div',
        {
            class: 'nk-menu-search nk-editor-menu',
            show: s.menuSearchOpen,
            role: 'dialog',
            'aria-label': w('SearchMenus'),
            outside: close,
            on: {
                keydown: (event) => {
                    s.menuSearchKey(event);
                    escape(() => {
                        close();
                        s.focus();
                    })(event);
                },
            },
        },
        n('input', {
            type: 'search',
            class: 'nk-editor-field',
            model: { value: s.menuSearchQuery, set: (value: string) => (s.menuSearchQuery = value) },
            on: { input: () => (s.menuSearchIndex = 0) },
            focus: s.menuSearchOpen,
            placeholder: w('SearchMenus'),
            'aria-label': w('SearchMenus'),
            autocomplete: 'off',
        }),
        n(
            'div',
            { class: 'nk-menu-search-list', role: 'listbox', 'aria-label': w('SearchMenus') },
            entries.map((entry, index) =>
                n(
                    'button',
                    { key: entry.id, type: 'button', role: 'option', class: 'nk-slash-item', 'aria-selected': index === s.menuSearchIndex, on: { mouseenter: () => (s.menuSearchIndex = index), click: () => s.runMenuEntry(entry) } },
                    n('span', { class: 'nk-slash-text' }, n('span', null, entry.label), n('small', null, entry.path)),
                    n('span', { class: 'text-mini text-fg-muted' }, entry.hint),
                ),
            ),
            n('p', { class: 'nk-slash-empty', show: !entries.length }, w('SearchMenusNone')),
        ),
    );
}

/** An equation, as it is written and as it will show; its signs and its preview are drawn by the script. */
function equation(m: EditorMachine): EditorNode {
    const { s } = m;
    const { w } = m.settings();
    const close = () => s.closeEquation();

    return backdrop(
        s.equationOpen,
        close,
        n(
            'div',
            { class: 'nk-editor-dialog nk-equation', role: 'dialog', 'aria-label': w('EquationShort'), on: { keydown: escape(close) } },
            n('h3', null, w('EquationShort')),
            n('div', { class: 'nk-equation-preview', ref: 'equationPreview', 'aria-live': 'polite' }),
            n('textarea', {
                class: 'nk-editor-field nk-equation-source',
                rows: 2,
                spellcheck: 'false',
                ref: 'equationSource',
                model: { value: s.equationSource, set: (value: string) => (s.equationSource = value) },
                on: { input: () => void s.$nextTick(() => s.drawEquation()), keydown: (event) => event.ctrlKey && enter(() => s.applyEquation())(event) },
                placeholder: '\\frac{a}{b} + \\sqrt{x^2}',
                'aria-label': w('EquationSource'),
            }),
            n(
                'div',
                { class: 'nk-equation-parts', role: 'group', 'aria-label': w('EquationParts') },
                s.equationParts.map((part) => n('button', { key: part.id, type: 'button', class: 'nk-equation-part', 'data-equation-part': part.id, 'data-group': part.group, title: part.show, 'aria-label': part.show, click: () => s.insertEquationPart(part.insert) })),
            ),
            n('label', { class: 'nk-equation-block' }, n('input', { type: 'checkbox', class: 'size-3.5 accent-primary', model: { value: s.equationBlock, set: (value: boolean) => (s.equationBlock = value) } }), ` ${w('EquationBlock')}`),
            n('div', { class: 'flex justify-end gap-2' }, button(w('Cancel'), 'ghost', close), button(w('Apply'), 'primary', () => s.applyEquation())),
        ),
    );
}

const notice = (m: EditorMachine): EditorNode => n('p', { class: 'nk-editor-notice', role: 'status', show: Boolean(m.s.notice) }, text(m.s.notice));

function wordCount(m: EditorMachine): EditorNode {
    const { s } = m;
    const { w } = m.settings();
    const close = () => (s.showWordCount = false);
    const stats = s.wordStats;
    const dd = (picked: number, all: number) => n('dd', null, n('span', { show: stats.hasSelection }, `${s.formatNumber(picked)} / `), n('span', null, s.formatNumber(all)));

    return backdrop(
        s.showWordCount,
        close,
        n(
            'div',
            { class: 'nk-editor-dialog', role: 'dialog', 'aria-label': w('WordCount'), css: { width: 'min(100% - 2rem, 21rem)' } },
            n('h3', null, w('WordCount')),
            n(
                'dl',
                { class: 'nk-wordcount' },
                n('dt', null, w('PagesLabel')),
                n('dd', null, s.formatNumber(stats.pages)),
                n('dt', null, w('WordsLabel')),
                dd(stats.selectionWords, stats.words),
                n('dt', null, w('Characters')),
                dd(stats.selectionCharacters, stats.characters),
                n('dt', null, w('CharactersNoSpaces')),
                n('dd', null, s.formatNumber(stats.charactersNoSpaces)),
                n('dt', null, w('ReadingTime')),
                n('dd', null, `${Math.max(1, Math.round(stats.words / 230))} min`),
            ),
            n('p', { class: 'mb-3 text-xs text-fg-muted', show: stats.hasSelection }, w('SelectionOfDocument')),
            n('div', { class: 'flex justify-end' }, button(w('Close'), 'primary', close)),
        ),
    );
}

/** The value for a form: HTML, or the document's JSON. */
function field(m: EditorMachine): EditorNode {
    const { state } = m.s;
    const value = state === null || state === undefined ? '' : typeof state === 'string' ? state : JSON.stringify(state);

    return n('input', { type: 'hidden', name: m.settings().name, value });
}

/* ------------------------------------------------------------------ all of it */

const panel = (name: EditorPanelName) => ({ panel: name });

function root(m: EditorMachine): EditorNode {
    const c = m.settings();

    return n(
        'div',
        { ref: 'root', 'data-nk-editor': '', 'data-nk-variant': 'native', class: c.root, on: { keydown: (event) => event.key === 'Escape' && m.escape() } },
        c.chrome && n('div', { class: 'nk-native-chrome shrink-0' }, c.menubar && panel('menubar'), c.toolbar && panel('toolbar')),
        n(
            'div',
            { class: cx('nk-native-stage', m.s.reviewOpen && 'has-review') },
            panel('find'),
            n('div', { class: 'nk-native-canvas', css: { 'max-height': '78vh' } }, c.ruler && panel('ruler'), panel('pages')),
            panel('image'),
            panel('chip'),
            panel('fab'),
            panel('review'),
            panel('characters'),
            panel('voice'),
            panel('contents'),
        ),
        panel('history'),
        panel('slash'),
        TEMPLATE,
        c.statusbar && panel('statusbar'),
        panel('tableDialog'),
        panel('tableAnchor'),
        panel('tableMenu'),
        linkAnchor(),
        panel('link'),
        panel('pageSetup'),
        panel('shortcuts'),
        panel('menuSearch'),
        panel('equation'),
        panel('notice'),
        panel('wordCount'),
        c.name !== null && panel('field'),
    );
}

const PANELS = { root, menubar, toolbar, find, ruler, pages, image, chip, fab, review, characters, voice, contents, history, slash, statusbar, tableDialog, tableAnchor, tableMenu, link, pageSetup, shortcuts, menuSearch, equation, notice, wordCount, field };
export type EditorPanelName = keyof typeof PANELS;

/** A part of the editor, as it is now. `id` starts the ids of its fields. */
export const drawEditor = (machine: EditorMachine, name: EditorPanelName, id: string): EditorNode => PANELS[name](machine, id);
