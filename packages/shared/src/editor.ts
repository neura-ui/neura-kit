import { componentDefault, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { clearMatches } from '../../laravel/resources/js/features/editor/native/find';
import { DEFAULT_MARGINS, type Margins, type Orientation, type PageSize } from '../../laravel/resources/js/features/editor/native/pagination';
import { type Alignment, type BlockName, type MarkName } from '../../laravel/resources/js/features/editor/native/schema';
import { dropGap } from '../../laravel/resources/js/features/editor/native/sizing';
import type { ReviewComment, Thread } from '../../laravel/resources/js/features/editor/native/threads';
import { planSnapshot, type VersionMeta } from '../../laravel/resources/js/features/editor/native/versioning';
import { browserStore, type Version, type VersionStore } from '../../laravel/resources/js/features/editor/native/versionstore';
import { catchListeners, createAlpineHost, type AlpineMagics } from './alpine-host';
import { nativeEditor, nkMenubar, toHtml, toJson, type NativeEditor } from './editor-factory.js';
import { installMenuMorph } from './menu-morph';
import { cx } from './utils';

/**
 * <neura::editor> (editor/variants/native, packages/laravel/resources/js/features/editor) for React and Vue.
 *
 * The behaviour is the Blade page's own: its script (`native-factory.ts`) runs here as it is, on
 * a host that gives it what Alpine gives it (alpine-host.ts). This file is that host: what the
 * view works out in PHP (`editorSettings()`), what PHP serves made functions of the app's (the
 * uploads, the search for people, the versions, the documents opened and downloaded), and the
 * few places where the Blade page goes wrong (see createEditor()). What it draws is in
 * editor-view.ts.
 */

export type EditorAlignment = Alignment;
export type EditorBlockStyle = BlockName;
export type EditorMark = MarkName;
export type EditorMargins = Margins;
export type EditorPageSize = PageSize;
export type EditorOrientation = Orientation;
export type EditorComment = ReviewComment;
export type EditorThread = Thread;
export type EditorVersion = Version;
export type EditorVersionMeta = VersionMeta;
export type EditorVersionStore = VersionStore;
export type EditorMode = 'editing' | 'suggesting' | 'viewing';

/** The document as `mode="json"` writes it. */
export interface EditorJson {
    type: 'doc';
    content: EditorJsonNode[];
    comments?: EditorThread[];
}
export interface EditorJsonNode {
    type: string;
    attrs?: Record<string, unknown>;
    content?: EditorJsonNode[];
    marks?: Array<{ type: string; attrs?: Record<string, string> }>;
    text?: string;
}
/** HTML, or with `mode="json"` the document tree (its JSON text is taken too). */
export type EditorValue = string | EditorJson;

export interface EditorPerson {
    id: string | number;
    name: string;
    email?: string | null;
    avatar?: string | null;
}
export interface EditorAuthor {
    name?: string | null;
    avatar?: string | null;
}
export type EditorMentionSearch = (query: string, options: { signal: AbortSignal }) => Promise<EditorPerson[]>;

/** Which ready-made documents File › Templates offers. */
export type EditorTemplates = boolean | Array<string | { name: string; text?: string; value: string }>;

/** The page setup: the paper, the margins in CSS pixels (96 to the inch) and the text's columns. */
export interface EditorPageSetup {
    size: EditorPageSize;
    orientation: EditorOrientation;
    margins: EditorMargins;
    columns: number;
}
export interface EditorHeaderFooter {
    header: string;
    footer: string;
    differentFirstPage: boolean;
    firstHeader: string;
    firstFooter: string;
}
/** Someone mentioned with "@": in the text, or in a comment. */
export interface EditorMentionEvent {
    id: string;
    name: string;
    email: string | null;
    comment?: { thread: string; text: string };
}
export interface EditorCommentEvent {
    action: 'add' | 'reply' | 'edit' | 'remove' | 'resolve' | 'reopen' | 'delete';
    thread: EditorThread;
}
export interface EditorVersionEvent {
    action: 'add' | 'update' | 'rename' | 'restore';
    version: EditorVersionMeta | null;
    from?: EditorVersionMeta;
}
/** What a download is made from. */
export interface EditorExport {
    html: string;
    json: EditorJson;
    title: string;
    page: EditorPageSetup;
}
export type EditorImport = string | EditorJson | { html: string; title?: string | null } | { json: EditorJson; title?: string | null };

/** What PHP serves on a Blade page, given by the app. */
export interface EditorServices {
    /**
     * Sends a picture and answers its address. Without it, and when it fails, the picture goes
     * in the document as a data URL.
     */
    upload?: (file: File, options: { onProgress: (percent: number) => void; signal: AbortSignal }) => Promise<string | { url: string }>;
    /** Reads a document into HTML or JSON: File › Open… shows with it. Cleaned before it goes in. */
    importDocument?: (file: File, options: { signal: AbortSignal }) => Promise<EditorImport>;
    /** Makes the file for File › Download, which shows with it. A Blob is downloaded; nothing, the app saw to it. */
    exportDocument?: (format: string, document: EditorExport, options: { signal: AbortSignal }) => Promise<Blob | void>;
    /** Where the versions are kept; this browser (IndexedDB) without it. */
    versionStore?: EditorVersionStore;
    /** People to mention, searched as the name is typed, on top of the ones given. */
    searchMentions?: EditorMentionSearch;
}

/** The view's events, each a prop and a DOM event of the same name sent from the root. */
export interface EditorEvents {
    onTitleChange?: (title: string) => void;
    onPageSetupChange?: (setup: EditorPageSetup) => void;
    onHeaderFooterChange?: (regions: EditorHeaderFooter) => void;
    onModeChange?: (mode: EditorMode) => void;
    onMention?: (mention: EditorMentionEvent) => void;
    onComment?: (event: EditorCommentEvent) => void;
    onVersion?: (event: EditorVersionEvent) => void;
    onHistoryFailed?: (reason: string) => void;
    onUploadFailed?: (failure: { file: string; reason: string }) => void;
    /** How far an upload is, as `upload` says it. */
    onUploadProgress?: (file: File, percent: number) => void;
}

export interface EditorSettingsProps {
    /** A hidden input holding the value, for a form; the versions are kept under it too. */
    name?: string | null;
    mode?: 'html' | 'json';
    placeholder?: string | null;
    /** Read-only, without the toolbar. */
    disabled?: boolean;
    /** How long after the last change `onChange` hears of it, in ms. */
    debounce?: number;
    pageSize?: EditorPageSize;
    orientation?: EditorOrientation;
    /** In CSS pixels, 96 to the inch: what `onPageSetupChange` gives. */
    margins?: Partial<EditorMargins>;
    /** Text columns on each page, 1 to 3. */
    columns?: number;
    /** Put right what is typed: curled quotes, dashes, arrows, fractions, addresses made links. On unless false. */
    autotext?: boolean;
    /** The ready-made documents offered: all (true), none, or a list of the kit's by their id and of your own (`value`: HTML). */
    templates?: EditorTemplates;
    zoom?: number;
    /** Sheets of paper, or one continuous page. */
    paginated?: boolean;
    menubar?: boolean;
    toolbar?: boolean;
    ruler?: boolean;
    statusbar?: boolean;
    documentTitle?: string | null;
    /** HTML shown on each page; <span data-nk-field="page|pages|title|date"> is filled in. Scripts are taken out. */
    header?: string | null;
    footer?: string | null;
    differentFirstPage?: boolean;
    firstHeader?: string | null;
    firstFooter?: string | null;
    /** The people "@" offers: a list, or a search asked as the name is typed. */
    mentions?: EditorPerson[] | EditorMentionSearch;
    /** Who signs comments, suggestions and versions. */
    author?: string | EditorAuthor | null;
    /** The version history: off, on, or how it records (in seconds; `limit`: unnamed versions kept). */
    history?: boolean | { interval?: number; idle?: number; limit?: number };
    /** What the versions are kept under; `name` without it. */
    historyKey?: string | null;
    /** What File › Download offers, and what File › Open… takes. */
    exportFormats?: string[];
    importFormats?: string[];
}

type Translate = (key: string, params?: Record<string, string | number>, otherwise?: string) => string;
/** One of the editor's words: `w('Bold')` is the string "editorBold". */
export type EditorWord = (key: string) => string;

const EXPORTS = ['pdf', 'docx', 'html', 'md'];
const IMPORTS = ['docx', 'html', 'md', 'txt', 'csv', 'pdf'];
const HISTORY = { interval: 300, idle: 20, limit: 100 };

/** What the view's PHP hands its script for words. */
function phrasesOf(w: EditorWord) {
    return {
        untitled: w('Untitled'),
        marks: {
            bold: w('Bold'),
            italic: w('Italic'),
            underline: w('Underline'),
            strike: w('Strike'),
            code: w('InlineCode'),
            superscript: w('Superscript'),
            subscript: w('Subscript'),
            highlight: w('Highlight'),
            color: w('TextColor'),
            fontFamily: w('Font'),
            fontSize: w('FontSize'),
        },
        aligns: { left: w('AlignLeft'), center: w('AlignCenter'), right: w('AlignRight'), justify: w('Justify') },
        suggestFormat: w('SuggestFormat'),
        suggestOff: w('SuggestOff'),
        suggestParagraph: w('SuggestParagraph'),
        suggestSpacing: w('SuggestSpacing'),
        suggestIndent: w('SuggestIndent'),
        suggestSplit: w('SuggestSplit'),
        suggestJoin: w('SuggestJoin'),
        styles: {
            paragraph: w('StyleParagraph'),
            title: w('StyleTitle'),
            subtitle: w('StyleSubtitle'),
            heading1: w('StyleHeading1'),
            heading2: w('StyleHeading2'),
            heading3: w('StyleHeading3'),
            heading4: w('StyleHeading4'),
            blockquote: w('Quote'),
            codeblock: w('CodeBlock'),
        },
        groups: { text: w('SlashText'), insert: w('SlashInsert'), people: w('ChipPeople'), dates: w('ChipDates'), blocks: w('Blocks') },
        choices: { todo: w('ChoiceTodo'), progress: w('ChoiceProgress'), blocked: w('ChoiceBlocked'), done: w('ChoiceDone'), reviewing: w('ChoiceReviewing'), changes: w('ChoiceChanges'), approved: w('ChoiceApproved') },
        gallery: { title: w('Templates'), close: w('Close'), use: w('TemplateUse'), add: w('TemplateInsert'), replace: w('TemplateReplace') },
        blocks: {
            blockMeetingTitle: w('BlockMeetingTitle'),
            blockAttendees: w('BlockAttendees'),
            blockNotes: w('BlockNotes'),
            blockActions: w('BlockActions'),
            blockTask: w('BlockTask'),
            blockStatus: w('BlockStatus'),
            blockOwner: w('BlockOwner'),
            blockDue: w('BlockDue'),
            blockTo: w('BlockTo'),
            blockCopy: w('BlockCopy'),
            blockSubject: w('BlockSubject'),
            blockHello: w('BlockHello'),
            blockRegards: w('BlockRegards'),
        },
        commands: {
            paragraph: w('StyleParagraph'),
            title: w('StyleTitle'),
            subtitle: w('StyleSubtitle'),
            heading1: w('StyleHeading1'),
            heading2: w('StyleHeading2'),
            heading3: w('StyleHeading3'),
            bulletList: w('BulletList'),
            orderedList: w('NumberedList'),
            checklist: w('Checklist'),
            quote: w('Quote'),
            codeblock: w('CodeBlock'),
            table: w('TableShort'),
            image: w('ImageShort'),
            link: w('LinkShort'),
            divider: w('HorizontalRule'),
            special: w('SpecialCharacters'),
            pageBreak: w('PageBreak'),
            date: w('FieldDate'),
            toc: w('TableOfContents'),
            footnote: w('Footnote'),
            mention: w('Mention'),
            choice: w('Choice'),
            equation: w('EquationShort'),
            meeting: w('BlockMeeting'),
            tracker: w('BlockTracker'),
            email: w('BlockEmail'),
        },
        findCount: w('FindCount'),
        findNone: w('FindNone'),
        findInvalid: w('FindInvalid'),
        findReplaced: w('FindReplaced'),
        captionHint: w('CaptionHint'),
        breakColumn: w('BreakColumn'),
        imageLocked: w('ImageLocked'),
        chipToday: w('ChipToday'),
        chipTomorrow: w('ChipTomorrow'),
        chipYesterday: w('ChipYesterday'),
        pasteBlocked: w('PasteBlocked'),
        noteHint: w('NoteHint'),
        tocHint: w('TocHint'),
        you: w('You'),
        versionRestored: w('VersionRestored'),
        comparedWithPrevious: w('ComparedWithPrevious'),
        breakPage: w('PageBreak'),
        breakOdd: w('BreakOdd'),
        breakEven: w('BreakEven'),
        voiceUnsupported: w('VoiceUnsupported'),
        voiceDenied: w('VoiceDenied'),
        voiceFailed: w('VoiceFailed'),
        voiceListening: w('VoiceListening'),
        exportFailed: w('ExportFailed'),
        importFailed: w('ImportFailed'),
    };
}

const columnsOf = (value: unknown) => Math.max(1, Math.min(3, Math.trunc(Number(value ?? 1)) || 0));

/** What the view works out before it draws. */
export function editorSettings(props: EditorSettingsProps, t: Translate, locale: string, config: NeuraKitStyleConfig = {}) {
    // The strings hold {placeholders} the script fills in itself: asked for without any.
    const w: EditorWord = (key) => t(`editor${key}`);
    const people = Array.isArray(props.mentions) ? props.mentions : [];
    const author = typeof props.author === 'string' ? { name: props.author } : (props.author ?? null);
    const history = typeof props.history === 'object' && props.history !== null ? props.history : {};

    return {
        t,
        w,
        name: props.name || null,
        mode: props.mode === 'json' ? ('json' as const) : ('html' as const),
        placeholder: props.placeholder ?? w('Placeholder'),
        title: props.documentTitle ?? w('Untitled'),
        disabled: Boolean(props.disabled),
        menubar: props.menubar ?? true,
        toolbar: (props.toolbar ?? true) && !props.disabled,
        chrome: (props.menubar ?? true) || (props.toolbar ?? true),
        ruler: props.ruler ?? true,
        statusbar: props.statusbar ?? true,
        locale: locale.replace('_', '-'),
        debounce: Math.trunc(Number(props.debounce ?? 300)) || 0,
        pageSize: props.pageSize ?? 'a4',
        orientation: props.orientation ?? 'portrait',
        margins: { ...DEFAULT_MARGINS, ...(props.margins ?? {}) } as EditorMargins,
        columns: columnsOf(props.columns),
        autotext: props.autotext ?? true,
        templates: props.templates ?? true,
        zoom: Math.trunc(Number(props.zoom ?? 100)) || 0,
        paginated: Boolean(props.paginated ?? true),
        header: props.header ?? null,
        footer: props.footer ?? null,
        firstHeader: props.firstHeader ?? null,
        firstFooter: props.firstFooter ?? null,
        differentFirstPage: Boolean(props.differentFirstPage),
        mentions: people.filter((person) => person && person.name).map(({ id, name, email = null, avatar = null }) => ({ id: id as string, name: String(name), email, avatar })),
        author: author ? { name: String(author.name ?? ''), avatar: author.avatar ?? null } : null,
        history: {
            enabled: props.history !== false,
            key: props.historyKey ?? (props.name || null),
            interval: history.interval ?? HISTORY.interval,
            idle: history.idle ?? HISTORY.idle,
            limit: history.limit ?? HISTORY.limit,
        },
        exportFormats: props.exportFormats ?? EXPORTS,
        importFormats: props.importFormats ?? IMPORTS,
        root: cx(
            'nk-native relative w-full border border-edge bg-surface overflow-hidden',
            roundedClass(componentDefault('rich-editor', 'rounded', config), config),
            shadowClass(componentDefault('rich-editor', 'shadow', config), config),
        ),
    };
}
export type EditorSettings = ReturnType<typeof editorSettings>;

/** The settings drawn last when the new ones say the same: nothing to draw again, nothing to apply. */
export function sameSettings(last: EditorSettings | null, next: EditorSettings): EditorSettings {
    if (!last || last.t !== next.t) return next;
    const said = ({ t: _t, w: _w, ...rest }: EditorSettings) => JSON.stringify(rest);

    return said(last) === said(next) ? last : next;
}

/** What the script takes once, as it starts: another of these starts the editor over, on the same document. */
export const editorKey = (settings: EditorSettings) => JSON.stringify([settings.mode, settings.disabled, settings.debounce, settings.history, settings.locale, settings.w('Untitled'), settings.w('MenuFile')]);

const SERVICES = ['upload', 'importDocument', 'exportDocument', 'versionStore', 'searchMentions'] as const satisfies ReadonlyArray<keyof EditorServices>;
const CALLBACKS = ['onTitleChange', 'onPageSetupChange', 'onHeaderFooterChange', 'onModeChange', 'onMention', 'onComment', 'onVersion', 'onHistoryFailed', 'onUploadFailed', 'onUploadProgress'] as const satisfies ReadonlyArray<keyof EditorEvents>;
const SETTINGS = ['name', 'mode', 'placeholder', 'disabled', 'debounce', 'pageSize', 'orientation', 'margins', 'columns', 'autotext', 'templates', 'zoom', 'paginated', 'menubar', 'toolbar', 'ruler', 'statusbar', 'documentTitle', 'header', 'footer', 'differentFirstPage', 'firstHeader', 'firstFooter', 'mentions', 'author', 'history', 'historyKey', 'exportFormats', 'importFormats'] as const satisfies ReadonlyArray<keyof EditorSettingsProps>;

/** A component's props, apart: the settings, the app's functions, and the rest for the root. */
export function splitEditorProps<T extends EditorSettingsProps & EditorServices & EditorEvents>(props: T) {
    const settings: Record<string, unknown> = {};
    const services: Record<string, unknown> = {};
    const rest: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(props)) {
        if ((SETTINGS as readonly string[]).includes(name)) settings[name] = value;
        else if ((SERVICES as readonly string[]).includes(name) || (CALLBACKS as readonly string[]).includes(name)) services[name] = value;
        else rest[name] = value;
    }
    if (typeof props.mentions === 'function') services.searchMentions = props.mentions;

    return { settings: settings as EditorSettingsProps, services: services as EditorServices & EditorEvents, rest };
}

/* ------------------------------------------------------------------ counting */

const BLOCKS = 'p, h1, h2, h3, h4, h5, h6, li, td, th, pre, blockquote, figcaption, nav, [data-nk-content]';

/** Words and characters: a new block or a new line starts a new word. */
function countText(parts: Element[]) {
    let text = '';
    let characters = 0;
    let spaces = 0;
    for (const part of parts) {
        const walker = document.createTreeWalker(part, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
        let block: Element | null = null;
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (node.nodeType !== Node.TEXT_NODE) {
                if ((node as Element).tagName === 'BR') text += ' ';
                continue;
            }
            const own = node.parentElement!.closest(BLOCKS);
            if (own !== block) text += ' ';
            block = own;
            const data = (node.nodeValue ?? '').replace(/\u200B/g, '');
            text += data;
            characters += data.length;
            spaces += data.length - data.replace(/\s/g, '').length;
        }
        text += ' ';
    }

    return { words: text.split(/\s+/).filter(Boolean).length, characters, charactersNoSpaces: characters - spaces };
}

/** The document's: the bodies of the pages, a table header repeated on the next one counted once. */
function countDocument(root: HTMLElement) {
    const all = countText(Array.from(root.querySelectorAll('[data-nk-content]')));
    const repeated = countText(Array.from(root.querySelectorAll('[data-nk-content] [data-nk-repeat]')));

    return { words: all.words - repeated.words, characters: all.characters - repeated.characters, charactersNoSpaces: all.charactersNoSpaces - repeated.charactersNoSpaces };
}

/* ------------------------------------------------------------------ the editor */

export interface EditorHost {
    /** The app's functions, as they are now. */
    services(): EditorServices & EditorEvents;
    changed(value: EditorValue): void;
}

/** The toolbar's lists, each open or not (`x-data="{ open: false }"`), and the table menus' folds. */
const shut = () => ({ style: false, font: false, size: false, color: false, highlight: false, table: false, spacing: false, mode: false, toolbarSection: '', menuSection: '' });
export type EditorLists = ReturnType<typeof shut>;
export type EditorListName = Exclude<keyof EditorLists, 'toolbarSection' | 'menuSection'>;

const EVENTS: Record<string, [keyof EditorEvents, (detail: any) => unknown[]]> = {
    'title-change': ['onTitleChange', (title) => [title]],
    'page-setup-change': ['onPageSetupChange', (setup) => [setup]],
    'header-footer-change': ['onHeaderFooterChange', (regions) => [regions]],
    'editor-mode': ['onModeChange', ({ mode }) => [mode]],
    'editor-mention': ['onMention', (mention) => [mention]],
    'editor-comment': ['onComment', (event) => [event]],
    'editor-version': ['onVersion', (event) => [event]],
    'editor-history-failed': ['onHistoryFailed', ({ reason }) => [reason]],
    'editor-upload-failed': ['onUploadFailed', (failure) => [failure]],
};

const textOf = (value: unknown) => (typeof value === 'string' ? value : JSON.stringify(value ?? null));
const reasonOf = (error: unknown, otherwise: string) => (error instanceof Error && error.message ? error.message : typeof error === 'string' && error ? error : otherwise);
const isDoc = (value: unknown): value is EditorJson => typeof value === 'object' && value !== null && (value as { type?: unknown }).type === 'doc';

/**
 * The editor: the kit's script, live. It does as on a Blade page, but for:
 * - what PHP serves, asked of the app's functions (resolveImage, searchPeople, exportAs,
 *   importDocument, and the history's store: the script takes no store but its own two, so its
 *   part that records and lists versions is written again here, step for step);
 * - the count of words, which on Blade's page runs a paragraph's last word into the next one's
 *   first, and in its dialog counts a table's repeated header again;
 * - the ruler, one change late on Blade's page when the paper or the margins change;
 * - the line that shows where a dragged picture lands between two blocks, which Blade's page
 *   puts nowhere (`top: NaNpx`);
 * - what it leaves on the page once gone.
 */
export function createEditor(host: EditorHost, first: EditorSettings, value: unknown) {
    let settings = first;
    let root: HTMLElement | null = null;
    let live = false;
    let abort = new AbortController();
    const listeners = catchListeners();

    const send = (name: string, detail: unknown) => {
        if (name === 'input') {
            // The app's own value, put in order: Blade sends it back, a component does not.
            const own = quiet !== null && quiet === textOf(detail);
            quiet = null;
            if (!own) host.changed(detail as EditorValue);
            return;
        }
        const [prop, args] = EVENTS[name] ?? [];
        element()?.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true, cancelable: true }));
        if (prop) (host.services()[prop] as ((...args: unknown[]) => void) | undefined)?.(...args!(detail));
    };
    const alpine = createAlpineHost(send);
    const element = () => alpine.refs.root ?? null;
    // Read by what is drawn, which is drawn again with new ones.
    const drawn = alpine.live({ settings: first }, element);

    // The script reads its people and its author here each time: new ones count at once.
    const config = {
        state: value ?? null,
        placeholder: settings.placeholder,
        editable: !settings.disabled,
        mode: settings.mode,
        debounce: settings.debounce,
        pageSize: settings.pageSize,
        orientation: settings.orientation,
        margins: settings.margins,
        zoom: settings.zoom,
        paginated: settings.paginated,
        documentTitle: settings.title,
        header: settings.header,
        footer: settings.footer,
        firstHeader: settings.firstHeader,
        firstFooter: settings.firstFooter,
        differentFirstPage: settings.differentFirstPage,
        columns: settings.columns,
        autotext: settings.autotext,
        templates: settings.templates,
        exportUrl: null,
        importUrl: null,
        exportFormats: settings.exportFormats,
        importFormats: settings.importFormats,
        locale: settings.locale,
        phrases: phrasesOf(settings.w),
        mentions: settings.mentions,
        author: settings.author,
        history: settings.history,
    };
    const script = nativeEditor(config);
    const { readValue, afterChange, bindEvents, maybeOpenSlash, startMention, trackImageDrag, refreshStats, openWordCount, applyPageSetup } = script;

    // The value the app gave, as the document writes it, until it is sent back.
    let incoming = false;
    let quiet: string | null = null;
    // People a search found, for the "@" being typed.
    let found: EditorPerson[] = [];
    let searchTimer: ReturnType<typeof setTimeout> | undefined;
    let searching: AbortController | null = null;
    // The version history.
    let store: EditorVersionStore | null = null;
    let newestHtml: string | null = null;
    let snapshotTimer: ReturnType<typeof setTimeout> | undefined;
    let snapshots: Promise<unknown> = Promise.resolve();
    const versionHtml = new Map<string, string>();
    let pointerY = 0;

    const overrides: Partial<NativeEditor> & ThisType<NativeEditor & AlpineMagics> = {
        /* ------------------------------ the document */
        readValue(next) {
            // A document tree is read as one, whatever the mode.
            const mode = this.mode;
            if (isDoc(next)) this.mode = 'json';
            const fragment = readValue.call(this, next);
            this.mode = mode;
            return fragment;
        },
        afterChange(kind) {
            afterChange.call(this, kind);
            if (!incoming) return;
            incoming = false;
            quiet = textOf(this.serialize());
        },
        refreshStats() {
            refreshStats.call(this);
            if (!root) return;
            const { words, characters } = countDocument(root);
            this.words = words;
            this.characters = characters;
        },
        openWordCount() {
            openWordCount.call(this);
            if (root) this.wordStats = { ...this.wordStats, ...countDocument(root) };
        },

        // The ruler is drawn from the page's sizes, which nothing says have changed.
        applyPageSetup() {
            applyPageSetup.call(this);
            this.tick += 1;
        },

        /* ------------------------------ the page's listeners */
        bindEvents() {
            root = alpine.refs.pages ?? null;
            const box = element();
            listeners.open([window, document, root, box, box?.querySelector('.nk-native-canvas')].filter((target): target is HTMLElement => Boolean(target)));
            try {
                bindEvents.call(this);
            } catch (error) {
                listeners.close();
                throw error;
            }
            // Closed by startHistory(), the last thing init() calls.
        },
        trackImageDrag(figure, start) {
            pointerY = start.clientY;
            const follow = (event: MouseEvent) => (pointerY = event.clientY);
            const end = () => {
                window.removeEventListener('mousemove', follow);
                window.removeEventListener('mouseup', end);
            };
            // Before the script's own, which draws the line.
            window.addEventListener('mousemove', follow);
            window.addEventListener('mouseup', end);
            trackImageDrag.call(this, figure, start);
        },

        /* ------------------------------ pictures */
        async resolveImage(file) {
            const { upload, onUploadProgress } = host.services();
            if (!upload) return this.readAsDataUrl(file);
            let reason = 'no image URL';
            try {
                const sent = await upload(file, { signal: abort.signal, onProgress: (percent) => onUploadProgress?.(file, percent) });
                const src = typeof sent === 'string' ? sent : sent?.url;
                if (src) return String(src);
            } catch (error) {
                reason = reasonOf(error, 'network error');
            }
            if (live) {
                console.warn(`[neura native editor] image upload failed (${reason}); embedding inline instead.`);
                this.$dispatch('editor-upload-failed', { file: file.name, reason });
            }
            return this.readAsDataUrl(file);
        },

        /* ------------------------------ people */
        maybeOpenSlash(trigger) {
            // The frame it opens in, before it does.
            requestAnimationFrame(() => (found = []));
            maybeOpenSlash.call(this, trigger);
        },
        startMention() {
            found = [];
            startMention.call(this);
        },
        knownPeople() {
            const known = new Map<string, EditorPerson>();
            for (const person of [...settings.mentions, ...found]) {
                if (person && person.name && !known.has(String(person.id))) known.set(String(person.id), person);
            }
            return [...known.values()] as ReturnType<NativeEditor['knownPeople']>;
        },
        searchPeople(query) {
            const search = host.services().searchMentions;
            if (!search) return;
            clearTimeout(searchTimer);
            searchTimer = setTimeout(async () => {
                searching?.abort();
                const asked = (searching = new AbortController());
                try {
                    const people = await search(query, { signal: asked.signal });
                    // An answer to what is no longer asked is dropped.
                    if (asked !== searching || !live) return;
                    found = (Array.isArray(people) ? people : []).filter((person) => person && person.name).slice(0, 20);
                    this.mentionTick += 1;
                } catch {
                    // An aborted or failed search just leaves the given people.
                }
            }, 180);
        },

        /* ------------------------------ files */
        async exportAs(format) {
            const { exportDocument } = host.services();
            if (!exportDocument || this.busy || !root) return;
            this.busy = true;
            this.conversionError = '';
            try {
                const file = await exportDocument(
                    format,
                    {
                        html: toHtml(root),
                        json: toJson(root) as EditorJson,
                        title: this.documentTitle,
                        page: { size: this.pageSize, orientation: this.orientation, margins: { ...this.margins }, columns: this.columns },
                    },
                    { signal: abort.signal },
                );
                if (!file || !live) return;
                const href = URL.createObjectURL(file);
                const link = document.createElement('a');
                link.href = href;
                link.download = `${this.documentTitle || 'document'}.${format}`;
                document.body.appendChild(link);
                link.click();
                link.remove();
                // Revoking immediately can cancel the download in some browsers.
                setTimeout(() => URL.revokeObjectURL(href), 10_000);
            } catch (error) {
                this.conversionError = reasonOf(error, this.say('exportFailed', 'Export failed.'));
            } finally {
                this.busy = false;
            }
        },
        importDocument() {
            if (!host.services().importDocument || this.busy) return;
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = settings.importFormats.map((format) => `.${format}`).join(',');
            input.addEventListener('change', () => {
                const file = input.files?.[0];
                if (file) void openFile(file);
            });
            input.click();
        },

        /* ------------------------------ versions: the script's own steps, on the app's store */
        async startHistory() {
            listeners.close();
            if (!settings.history.enabled || !root) return;
            const editors = Array.from(document.querySelectorAll('[data-nk-editor]'));
            const key = settings.history.key || `${location.pathname}#${editors.indexOf(this.$el)}`;
            const mine = (store = host.services().versionStore ?? browserStore(key, Math.max(1, settings.history.limit)));

            // The newest version is kept when the page is left or hidden.
            const flush = () => {
                if (snapshotTimer) void this.snapshot();
            };
            listeners.open([window, document]);
            window.addEventListener('pagehide', flush);
            document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush());
            listeners.close();

            try {
                const versions = await mine.list();
                if (mine !== store) return;
                this.versions = versions;
                const newest = versions[0];
                newestHtml = newest ? ((await this.versionContent(newest.id)) ?? null) : null;
                if (!newest && !settings.disabled && (this.characters > 0 || root.querySelector('img, table, hr, nav'))) await this.snapshot();
            } catch (error) {
                this.historyFailed(error);
            }
        },
        scheduleSnapshot() {
            if (!store || !this.editable) return;
            clearTimeout(snapshotTimer);
            snapshotTimer = setTimeout(() => void this.snapshot(), Math.max(1, settings.history.idle) * 1000);
        },
        snapshot(separate = false) {
            clearTimeout(snapshotTimer);
            snapshotTimer = undefined;
            const run = async (): Promise<VersionMeta | null> => {
                if (!store || !root) return null;
                const html = this.snapshotHtml();
                const changed = html !== newestHtml;
                const newest = this.versions[0] ?? null;
                const plan = separate && changed ? 'add' : planSnapshot(newest, changed, Date.now(), Math.max(10, settings.history.interval) * 1000);
                if (plan === 'skip') return newest;

                const time = new Date().toISOString();
                const author = this.authorName();
                try {
                    let id: string;
                    if (plan === 'add') {
                        id = (await store.add({ time, name: '', authors: [author], html })).id;
                    } else {
                        id = newest!.id;
                        await store.update(id, { time, authors: [...new Set([...newest!.authors, author])], html });
                    }
                    newestHtml = html;
                    versionHtml.set(id, html);
                    this.versions = await store.list();
                    const version = this.versions.find((candidate) => candidate.id === id) ?? null;
                    this.$dispatch('editor-version', { action: plan, version });
                    return version;
                } catch (error) {
                    this.historyFailed(error);
                    return null;
                }
            };
            const next = snapshots.then(run, run);
            snapshots = next.catch(() => null);
            return next;
        },
        async versionContent(id) {
            if (versionHtml.has(id)) return versionHtml.get(id)!;
            const version = await store?.get(id);
            if (version) versionHtml.set(id, version.html);
            return version?.html ?? null;
        },
        async openHistory() {
            if (!store || this.historyOpen) return;
            if (this.noteMode) this.exitNote(false);
            if (this.hfMode) this.exitHeaderFooter();
            this.closeSlash();
            this.findOpen = false;
            this.deselectImage();
            this.closeChip();
            this.historyBusy = true;
            this.historyOpen = true;
            this.historyNotice = '';
            await this.snapshot();
            try {
                this.versions = await store.list();
            } catch (error) {
                this.historyFailed(error);
            }
            this.historyBusy = false;
            if (this.versions[0]) await this.selectVersion(this.versions[0].id);
        },
        async saveVersionName(id) {
            if (!store) return;
            const name = this.versionDraft.trim().slice(0, 120);
            this.renamingVersion = '';
            try {
                await store.update(id, { name });
                this.versions = await store.list();
                this.$dispatch('editor-version', { action: 'rename', version: this.versions.find((version) => version.id === id) ?? null });
            } catch (error) {
                this.historyFailed(error);
            }
        },
    };

    const s = alpine.live(Object.assign(script, overrides) as NativeEditor, element);
    const menu = alpine.live(nkMenubar(), () => alpine.refs.menubar ?? null);
    const lists = alpine.live(shut(), element);

    // What only the browser knows: drawn once mounted, as the server draws it before.
    const voice = s.voiceSupported;
    s.voiceSupported = false;
    s.exportAvailable = Boolean(host.services().exportDocument);
    s.importAvailable = Boolean(host.services().importDocument);

    async function openFile(file: File) {
        const { importDocument } = host.services();
        if (!importDocument || s.busy) return;
        s.busy = true;
        s.conversionError = '';
        try {
            const read = await importDocument(file, { signal: abort.signal });
            if (!live) return;
            const doc = typeof read === 'string' || isDoc(read) ? { value: read, title: null } : { value: 'json' in read ? read.json : read.html, title: read.title };
            // `setValue` cleans it: nothing of the file reaches the page without the schema's say.
            s.setValue(doc.value ?? '');
            if (doc.title) s.documentTitle = doc.title;
        } catch (error) {
            s.conversionError = reasonOf(error, s.say('importFailed', 'Import failed.'));
        } finally {
            s.busy = false;
        }
    }

    let given = textOf(value ?? null);

    const editor = {
        s,
        menu,
        lists,
        alpine,
        /** As it started, and as it is now. */
        first,
        settings: () => drawn.settings,

        /** Mounted. */
        start() {
            live = true;
            abort = new AbortController();
            alpine.start();
            installMenuMorph();
            s.voiceSupported = voice;
            menu.init();
            void s.init();
        },
        /** Gone: what was typed is sent, and nothing stays on the page. */
        stop() {
            if (s.initialized && s.isSyncing) {
                const last = s.serialize();
                s.state = last;
                s.isSyncing = false;
                send('input', last);
            }
            if (snapshotTimer) void s.snapshot();
            if (s.voiceListening) s.stopVoice();
            if (s.findOpen) clearMatches();
            s.closeCrop();
            clearTimeout(searchTimer);
            searching?.abort();
            searching = null;
            abort.abort();
            s.destroy();
            listeners.stop();
            alpine.stop();
            live = false;
        },

        /** The app's value, when it changes. */
        receive(next: unknown) {
            const text = textOf(next ?? null);
            if (text === given && text === textOf(s.state)) return;
            given = text;
            // One it was just sent comes back: nothing to do, and typing goes on.
            if (text === textOf(s.state) || (s.initialized && text === textOf(s.serialize()))) return;
            // Its own: it counts, even while the last words typed wait to be sent.
            s.isSyncing = false;
            incoming = true;
            s.state = next ?? null;
            void alpine.nextTick(() => (incoming = false));
        },

        /** The document as it is, words still waiting to be sent included. */
        current: (): unknown => (s.initialized && s.isSyncing ? s.serialize() : s.state),

        /** The app's settings and functions, when they change. */
        configure(next: EditorSettings) {
            s.exportAvailable = Boolean(host.services().exportDocument);
            s.importAvailable = Boolean(host.services().importDocument);
            const was = settings;
            if (next === was) return;
            settings = drawn.settings = next;
            config.mentions = next.mentions;
            config.templates = next.templates;
            config.author = next.author;
            if (next.title !== was.title) {
                s.documentTitle = next.title;
                alpine.refs.pages?.setAttribute('aria-label', next.title);
                s.syncHeaderFooter();
            }
            if (next.placeholder !== was.placeholder) {
                for (const body of Array.from(element()?.querySelectorAll('[data-nk-placeholder]') ?? [])) body.setAttribute('data-nk-placeholder', next.placeholder);
            }
            const regions = (['header', 'footer', 'firstHeader', 'firstFooter'] as const).filter((key) => next[key] !== was[key]);
            for (const key of regions) s[`${key}Html`] = next[key] ?? (key === 'footer' ? '<span data-nk-field="page"></span>' : '');
            if (next.differentFirstPage !== was.differentFirstPage) s.differentFirstPage = next.differentFirstPage;
            if (regions.length || next.differentFirstPage !== was.differentFirstPage) s.syncHeaderFooter();
            if (next.zoom !== was.zoom) s.setZoom(next.zoom);
            if (next.autotext !== was.autotext) s.autotextOn = next.autotext;
            if (next.paginated !== was.paginated && next.paginated !== s.paginated) s.togglePagination();
            const paper = (['pageSize', 'orientation', 'columns'] as const).filter((key) => next[key] !== was[key] && next[key] !== s[key]);
            const margins = textOf(next.margins) !== textOf(was.margins) && textOf(next.margins) !== textOf(s.margins);
            if (!paper.length && !margins) return;
            if (paper.includes('pageSize')) s.pageSize = next.pageSize;
            if (paper.includes('orientation')) s.orientation = next.orientation;
            if (paper.includes('columns')) s.columns = next.columns;
            if (margins) s.margins = next.margins;
            if (s.initialized) s.applyPageSetup();
        },

        /** Where a dragged picture lands: the script gives no height for it between two blocks. */
        dropTop(): number {
            const line = s.dropLine;
            if (!line || !Number.isNaN(line.top)) return line?.top ?? 0;
            const stage = root?.closest('.nk-native-stage')?.getBoundingClientRect();
            const bodies = Array.from(root?.querySelectorAll('.nk-page-body[data-nk-content]') ?? []);
            const away = (body: Element) => {
                const box = body.getBoundingClientRect();
                return pointerY < box.top ? box.top - pointerY : pointerY > box.bottom ? pointerY - box.bottom : 0;
            };
            const body = bodies.reduce<Element | null>((near, one) => (near && away(near) <= away(one) ? near : one), null);
            const spans = Array.from(body?.children ?? []).map((child) => child.getBoundingClientRect());
            const gap = dropGap(spans, pointerY);

            return stage && spans[gap] && spans[gap - 1] ? (spans[gap - 1].bottom + spans[gap].top) / 2 - stage.top : 0;
        },

        /** The page's x-on:keydown.escape. */
        escape() {
            s.linkOpen = false;
            s.showPageSetup = false;
            s.showTableDialog = false;
            s.tableMenuOpen = false;
            s.showWordCount = false;
            s.chipOpen = false;
            s.charsOpen = false;
            s.shortcutsOpen = false;
            s.menuSearchOpen = false;
            s.closeEquation();
            if (s.historyOpen) s.closeHistory();
            s.exitHeaderFooter();
        },
        openFile,
    };

    return editor;
}
export type EditorMachine = ReturnType<typeof createEditor>;

/* ------------------------------------------------------------------ the handle */

/** What an app may ask of the editor: a ref in React, the component's exposed methods in Vue. */
export function editorHandle(machine: () => EditorMachine) {
    const s = () => machine().s;
    const element = () => machine().alpine.refs.root ?? null;
    const pages = () => machine().alpine.refs.pages ?? null;

    return {
        /** The root element. */
        element,
        /** The caret in the text: where it was, else at the start. */
        focus: () => s().focus(),
        blur: () => (element()?.contains(document.activeElement) ? (document.activeElement as HTMLElement).blur() : undefined),
        getHTML: (): string => s().snapshotHtml(),
        getJSON(): EditorJson {
            const root = pages();
            const doc = (root ? toJson(root) : { type: 'doc', content: [] }) as EditorJson;
            const threads = s().threads;
            return threads.length ? { ...doc, comments: JSON.parse(JSON.stringify(threads)) } : doc;
        },
        /** Its text, a line for each paragraph. */
        getText: (): string => Array.from(pages()?.querySelectorAll('[data-nk-content]') ?? []).flatMap((body) => Array.from(body.children).map((block) => block.textContent ?? '')).join('\n'),
        isEmpty: () => s().characters === 0 && !pages()?.querySelector('[data-nk-content] :is(img, hr, table)'),
        /** Another document (its undo starts over), cleaned as a value is. */
        setValue: (value: EditorValue) => s().setValue(value),
        /** HTML at the caret, cleaned. */
        insertHTML: (html: string) => s().insertHtml(html),
        insertText: (text: string) => s().insertText(text),
        undo: () => s().undo(),
        redo: () => s().redo(),
        canUndo: () => s().canUndo(),
        canRedo: () => s().canRedo(),
        toggleMark: (mark: EditorMark, value?: string) => s().toggle(mark, value),
        isActive: (mark: EditorMark, value?: string) => s().isActive(mark, value),
        clearFormatting: () => s().clearFormatting(),
        setStyle: (style: EditorBlockStyle) => s().setStyle(style),
        currentStyle: () => s().currentStyle(),
        setFont: (family: string) => s().setFont(family),
        setFontSize: (points: number) => s().setFontSize(points),
        setColor: (color: string) => s().setColor(color),
        setHighlight: (color: string) => s().setHighlight(color),
        setAlign: (align: EditorAlignment) => s().setAlign(align),
        setSpacing: (spacing: number) => s().setSpacing(spacing),
        toggleBulletList: () => s().toggleBulletList(),
        toggleOrderedList: () => s().toggleOrderedList(),
        toggleChecklist: () => s().toggleChecklist(),
        indent: () => s().indent(),
        outdent: () => s().outdent(),
        insertRule: () => s().insertRule(),
        insertTable: (rows?: number, columns?: number) => s().insertTable(rows, columns),
        insertBreak: (kind?: 'page' | 'odd' | 'even' | 'column' | 'line') => s().insertBreak(kind),
        insertToc: (style?: 'pages' | 'links') => s().insertToc(style),
        insertFootnote: () => s().insertFootnote(),
        /** Uploads a picture and puts it at the caret. */
        insertImage: (file: File, alt?: string) => s().uploadImage(file, alt),
        /** Opens a document as File › Open… does, with `importDocument`. */
        openDocument: (file: File) => machine().openFile(file),
        exportAs: (format: string) => s().exportAs(format),
        print: () => s().print(),
        openFind: (replace?: boolean) => s().openFind(replace),
        openHistory: () => s().openHistory(),
        /** Records the document as it is, and names it if asked. */
        async saveVersion(name?: string) {
            const version = await s().snapshot(true);
            if (!version || !name) return version;
            s().versionDraft = name;
            await s().saveVersionName(version.id);
            return s().versions.find((one) => one.id === version.id) ?? version;
        },
        setMode: (mode: EditorMode) => s().setEditMode(mode),
        startComment: () => s().startComment(),
        acceptSuggestions: () => s().settleAll(true),
        rejectSuggestions: () => s().settleAll(false),
        toggleReview: (open?: boolean) => s().toggleReview(open),
        setZoom: (zoom: number | 'fit') => s().setZoom(zoom),
        wordCount: () => ({ words: s().words, characters: s().characters, pages: s().pageCount }),
    };
}
export type EditorHandle = ReturnType<typeof editorHandle>;
