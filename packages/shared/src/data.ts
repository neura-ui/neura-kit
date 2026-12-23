import { componentDefault, roundedClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { phpInt, phpTruthy } from './utils';

/**
 * The data widgets, for the component packages: what their Blade views
 * (packages/laravel/resources/views/neura/json-viewer) work out in PHP, and their Alpine scripts
 * (packages/laravel/resources/js/features/data/*), step for step, outside Alpine.
 *
 * Each machine is made with what the view hands its script and asks for a drawing (`notify`)
 * as the script's data changes. What the script does after Alpine draws ($nextTick) the
 * components run after their own drawing: `drawn()`.
 *
 * Where the components part from the views, on purpose:
 * - The JSON viewer keys its rows by their place in the tree, not by their path: a key with a
 *   `.` or a `[` (`a.b` beside `a: {b}`) has the path of another row, and the view draws only
 *   one of them. The path is still what the row shows and copies.
 * - Enter and Space on a button of the viewer ("Show more", the path bar's copy) press the
 *   button; the view's keys take them first, and shut or open the selected row instead.
 * - A JSON text's `{}` stays an object: PHP's json_decode(…, true) makes it an empty array.
 */

/** filter_var($value, FILTER_VALIDATE_BOOLEAN): "1", "true", "on", "yes"; false for anything else. */
export function phpBoolean(value: unknown): boolean {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value === 1;
    if (typeof value !== 'string') return false;
    return ['1', 'true', 'on', 'yes'].includes(value.trim().toLowerCase());
}

/* ----------------------------------------------------------------------------------------------
 * <neura::json-viewer>
 * ------------------------------------------------------------------------------------------- */

export type JsonType = 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null';

export interface JsonNode {
    /** Its place in the tree: the root's id, then each child's index after a slash. */
    id: string;
    key: string;
    path: string;
    type: JsonType;
    preview: string;
    title: string;
    meta: string;
    raw: unknown;
    children: JsonNode[];
}

export interface JsonRow {
    id: string;
    path: string;
    key: string;
    type: JsonType;
    preview: string;
    title: string;
    meta: string;
    level: number;
    branch: boolean;
    open: boolean;
    more: boolean;
    pos: number;
    size: number;
}

export interface JsonPhrases {
    search: string;
    empty: string;
    more: string;
    copyValue: string;
    copyPath: string;
    copied: string;
    failed: string;
    keys: string;
    key: string;
    items: string;
    item: string;
}

/** The view's phrases, from the kit's strings. */
export const jsonPhrases = (t: (key: string) => string): JsonPhrases => ({
    search: t('jsonSearch'),
    empty: t('jsonNoMatches'),
    more: t('jsonShowMore'),
    copyValue: t('jsonCopyValue'),
    copyPath: t('jsonCopyPath'),
    copied: t('jsonCopied'),
    failed: t('jsonCopyFailed'),
    keys: t('jsonKeys'),
    key: t('jsonKey'),
    items: t('jsonItems'),
    item: t('jsonItem'),
});

export const JSON_CHEVRON_PATH = 'M4.5 2.5 8 6 4.5 9.5';
export const JSON_CHECK_PATH = 'M3.5 8.5 6.5 11.5 12.5 4.5';
export const JSON_COPY_PATH = 'M4 11H3.5A1.5 1.5 0 0 1 2 9.5v-6A1.5 1.5 0 0 1 3.5 2h6A1.5 1.5 0 0 1 11 3.5V4';
export const JSON_PATH_PATHS = ['M6 3.5h6.5v9H6z', 'M4 5.5H3.5v8h7V12'];

export interface JsonViewerSettings {
    data: unknown;
    rootName: string;
    defaultExpandDepth: number;
    searchable: boolean;
    pageSize: number;
    copyable: boolean;
    showPath: boolean;
    maxHeight: number;
    label: string;
}

/** What the view works out in PHP from its props: a JSON text decoded, the numbers held, the flags read as filter_var reads them. */
export function jsonViewerSettings(
    props: { data?: unknown; rootName?: unknown; defaultExpandDepth?: unknown; searchable?: unknown; pageSize?: unknown; copyable?: unknown; showPath?: unknown; maxHeight?: unknown; label?: unknown },
    label: string,
): JsonViewerSettings {
    let data = props.data ?? null;
    if (typeof data === 'string') {
        try {
            data = JSON.parse(data);
        } catch {
            // Not JSON: the text itself.
        }
    }
    const rootName = String(props.rootName ?? 'root');
    return {
        data,
        rootName: rootName || 'root',
        defaultExpandDepth: Math.max(0, phpInt(props.defaultExpandDepth ?? 1)),
        searchable: phpBoolean(props.searchable ?? true),
        pageSize: Math.max(1, phpInt(props.pageSize ?? 50)),
        copyable: phpBoolean(props.copyable ?? true),
        showPath: phpBoolean(props.showPath ?? true),
        maxHeight: Math.max(120, phpInt(props.maxHeight ?? 420)),
        label: phpTruthy(props.label) ? String(props.label) : label,
    };
}

function kindOf(value: unknown): JsonType {
    if (value === null || value === undefined) return 'null';
    if (Array.isArray(value)) return 'array';
    switch (typeof value) {
        case 'string':
            return 'string';
        case 'number':
            return 'number';
        case 'boolean':
            return 'boolean';
        default:
            return 'object';
    }
}

function previewOf(value: unknown, type: JsonType): { preview: string; title: string } {
    if (type === 'string') {
        const text = String(value);
        const shown = text.length > 40 ? `${text.slice(0, 40)}…` : text;
        return { preview: `"${shown}"`, title: text };
    }
    if (type === 'number') return { preview: String(value), title: String(value) };
    if (type === 'boolean') return { preview: value ? 'true' : 'false', title: value ? 'true' : 'false' };
    if (type === 'null') return { preview: 'null', title: 'null' };
    if (type === 'array') return { preview: '[…]', title: '' };
    return { preview: '{…}', title: '' };
}

function build(value: unknown, key: string, path: string, id: string, phrases: JsonPhrases): JsonNode {
    const type = kindOf(value);
    const shown = previewOf(value, type);
    const children: JsonNode[] = [];

    if (type === 'array') {
        (value as unknown[]).forEach((item, index) => {
            children.push(build(item, String(index), `${path}[${index}]`, `${id}/${index}`, phrases));
        });
    } else if (type === 'object' && value && typeof value === 'object') {
        Object.entries(value as Record<string, unknown>).forEach(([childKey, child], index) => {
            const childPath = path ? `${path}.${childKey}` : childKey;
            children.push(build(child, childKey, childPath, `${id}/${index}`, phrases));
        });
    }

    const count = children.length;
    const meta =
        type === 'array' ? `${count} ${count === 1 ? phrases.item : phrases.items}` : type === 'object' ? `${count} ${count === 1 ? phrases.key : phrases.keys}` : '';

    return { id, key, path, type, preview: shown.preview, title: shown.title, meta, raw: value, children };
}

/** The node an id names lives under each of these: its parents, nearest first. */
const parentOf = (id: string): string | null => (id.includes('/') ? id.slice(0, id.lastIndexOf('/')) : null);

export interface JsonViewerHost {
    /** The tree, focused and scrolled as the view's is. */
    tree(): HTMLElement | null;
    /** The search field. */
    search(): HTMLInputElement | null;
    /** Text to the clipboard: true once copied. */
    copy(text: string): Promise<boolean>;
}

export interface JsonKey {
    key: string;
    shiftKey?: boolean;
    metaKey?: boolean;
    ctrlKey?: boolean;
    target: EventTarget | null;
    preventDefault(): void;
}

/** neuraJsonViewer. `notify` asks for a drawing; `drawn()` runs what the script's $nextTick runs. */
export function jsonViewerMachine(settings: JsonViewerSettings, phrases: JsonPhrases, host: JsonViewerHost, notify: () => void) {
    let frame = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ROOT = '0';

    const m = {
        rootName: settings.rootName,
        searchable: settings.searchable,
        pageSize: settings.pageSize,
        copyable: settings.copyable,
        showPath: settings.showPath,
        maxHeight: settings.maxHeight,
        label: settings.label,
        phrases,
        query: '',
        /** The selected row's id. */
        selected: ROOT,
        copied: '',
        status: '',
        hitCursor: 0,
        hits: [] as string[],
        open: {} as Record<string, boolean>,
        pages: {} as Record<string, number>,
        highlight: 'opacity: 0',
        root: build(settings.data, settings.rootName, settings.rootName, ROOT, phrases),
        lookup: {} as Record<string, JsonNode>,

        index(node: JsonNode): void {
            m.lookup[node.id] = node;
            node.children.forEach((child) => m.index(child));
        },

        seedOpen(node: JsonNode, depth: number, limit: number): void {
            if (depth < limit && node.children.length) m.open[node.id] = true;
            if (depth + 1 < limit) node.children.forEach((child) => m.seedOpen(child, depth + 1, limit));
        },

        textHits(node: JsonNode, query: string): boolean {
            if (node.key.toLowerCase().includes(query)) return true;
            if (node.type === 'object' || node.type === 'array') return false;
            return node.preview.toLowerCase().includes(query) || node.title.toLowerCase().includes(query);
        },

        reindex(): void {
            const query = m.query.trim().toLowerCase();
            const hits: string[] = [];
            if (query) {
                const walk = (node: JsonNode) => {
                    if (hits.length >= 2000) return;
                    if (m.textHits(node, query)) hits.push(node.id);
                    node.children.forEach(walk);
                };
                walk(m.root);
            }
            m.hits = hits;
        },

        hitInside(node: JsonNode): boolean {
            const under = `${node.id}/`;
            return m.hits.some((id) => id.startsWith(under));
        },

        isOpen(node: JsonNode): boolean {
            const query = m.query.trim();
            if (query && (m.hits.includes(node.id) || m.hitInside(node))) return true;
            return Boolean(m.open[node.id]);
        },

        get visible(): JsonRow[] {
            const rows: JsonRow[] = [];
            m.flatten(m.root, 1, false, rows);
            return rows;
        },

        flatten(node: JsonNode, level: number, parentMatched: boolean, rows: JsonRow[]): void {
            const query = m.query.trim().toLowerCase();
            const selfHit = Boolean(query) && m.hits.includes(node.id);
            const inside = Boolean(query) && m.hitInside(node);
            if (query && !selfHit && !inside && !parentMatched && node !== m.root) return;

            const branch = node.children.length > 0;
            const open = branch && m.isOpen(node);
            rows.push({ id: node.id, path: node.path, key: node.key, type: node.type, preview: node.preview, title: node.title, meta: node.meta, level, branch, open, more: false, pos: 0, size: 0 });

            if (!open) return;

            const keyMatched = selfHit && (node.type === 'object' || node.type === 'array');
            const eligible = node.children.filter((child) => {
                if (!query || keyMatched || parentMatched) return true;
                return m.hits.includes(child.id) || m.hitInside(child);
            });
            const limit = (m.pages[node.id] || 1) * m.pageSize;
            const shown = eligible.slice(0, limit);
            shown.forEach((child, index) => {
                const before = rows.length;
                m.flatten(child, level + 1, keyMatched || parentMatched, rows);
                if (rows[before]) {
                    rows[before].pos = index + 1;
                    rows[before].size = shown.length;
                }
            });
            if (eligible.length > shown.length) {
                rows.push({
                    id: `${node.id}::more`,
                    path: `${node.path}::more`,
                    key: '',
                    type: 'null',
                    preview: '',
                    title: '',
                    meta: '',
                    level: level + 1,
                    branch: false,
                    open: false,
                    more: true,
                    pos: shown.length + 1,
                    size: shown.length + 1,
                });
            }
        },

        get matchLabel(): string {
            if (!m.query.trim()) return '';
            if (!m.hits.length) return m.phrases.empty;
            return `${m.hitCursor + 1} / ${m.hits.length}`;
        },

        get selectedNode(): JsonNode | null {
            return m.lookup[m.selected] ?? null;
        },

        /** What the path bar shows: the selected row's path. */
        get selectedPath(): string {
            return m.selectedNode?.path ?? '';
        },

        get selectedType(): string {
            return m.selectedNode?.type ?? '';
        },

        /** The query, as x-model sets it; its watcher runs when it changes. */
        setQuery(query: string): void {
            if (query === m.query) return;
            m.query = query;
            m.reindex();
            m.hitCursor = 0;
            if (m.hits.length) m.selected = m.hits[0];
            m.queueFrame();
        },

        select(row: JsonRow): void {
            if (row.more) {
                m.showMore(row);
                return;
            }
            m.selected = row.id;
            const at = m.hits.indexOf(row.id);
            if (at >= 0) m.hitCursor = at;
            host.tree()?.focus({ preventScroll: true });
            m.queueFrame();
        },

        toggle(row: JsonRow): void {
            if (!row.branch) return;
            const node = m.lookup[row.id];
            if (!node) return;
            m.open[row.id] = !m.isOpen(node);
            m.selected = row.id;
            host.tree()?.focus({ preventScroll: true });
            m.queueFrame();
        },

        showMore(row: JsonRow): void {
            const id = row.id.replace(/::more$/, '');
            m.pages[id] = (m.pages[id] || 1) + 1;
            m.selected = id;
            m.queueFrame();
        },

        queueFrame(): void {
            frame = true;
            notify();
        },

        /** After a drawing: what the script's $nextTick runs, once asked for. */
        drawn(): void {
            if (!frame) return;
            frame = false;
            const before = m.highlight;
            m.placeHighlight();
            const tree = host.tree();
            const row = tree?.querySelector('[aria-selected="true"]') as HTMLElement | null;
            if (tree && row) {
                const top = row.offsetTop;
                const bottom = top + row.offsetHeight;
                if (top < tree.scrollTop) tree.scrollTop = top;
                else if (bottom > tree.scrollTop + tree.clientHeight) tree.scrollTop = bottom - tree.clientHeight;
            }
            if (m.highlight !== before) notify();
        },

        placeHighlight(): void {
            const tree = host.tree();
            const row = tree?.querySelector('[aria-selected="true"]') as HTMLElement | null;
            if (!tree || !row) {
                m.highlight = 'opacity: 0';
                return;
            }
            m.highlight = `transform: translateY(${row.offsetTop}px); height: ${row.offsetHeight}px; opacity: 1`;
        },

        async copy(row: JsonRow, kind: 'value' | 'path'): Promise<void> {
            const id = row.more ? row.id.replace(/::more$/, '') : row.id;
            const node = m.lookup[id];
            const path = node?.path ?? '';
            const text = kind === 'path' ? path : node?.type === 'string' ? String(node.raw) : JSON.stringify(node?.raw ?? null, null, 2);
            const ok = await host.copy(text);
            if (!ok) {
                m.status = m.phrases.failed;
                notify();
                return;
            }
            m.copied = `${id}:${kind}`;
            m.status = m.phrases.copied;
            notify();
            timer = setTimeout(() => {
                if (m.copied === `${id}:${kind}`) {
                    m.copied = '';
                    notify();
                }
            }, 1200);
        },

        copySelected(kind: 'value' | 'path'): void {
            const node = m.selectedNode;
            if (!node) return;
            void m.copy({ id: node.id, path: node.path, key: node.key, type: node.type, preview: node.preview, title: node.title, meta: node.meta, level: 1, branch: node.children.length > 0, open: false, more: false, pos: 1, size: 1 }, kind);
        },

        onKey(event: JsonKey): void {
            const target = event.target as Element | null;
            if (target?.closest?.('input, textarea')) {
                m.onSearchKey(event);
                return;
            }
            // A button of the viewer takes its own Enter and Space.
            if ((event.key === 'Enter' || event.key === ' ') && target?.closest?.('button')) return;
            if (event.key === '/') {
                event.preventDefault();
                host.search()?.focus();
                return;
            }
            m.onTreeKey(event);
        },

        onSearchKey(event: JsonKey): void {
            if (event.key === 'Enter') {
                event.preventDefault();
                m.stepHit(event.shiftKey ? -1 : 1);
            } else if (event.key === 'Escape') {
                m.setQuery('');
            } else if (event.key === 'ArrowDown') {
                event.preventDefault();
                const first = m.visible[0];
                if (first) m.selected = first.id;
                host.tree()?.focus();
                m.queueFrame();
            }
        },

        stepHit(delta: number): void {
            if (!m.hits.length) return;
            m.hitCursor = (m.hitCursor + delta + m.hits.length) % m.hits.length;
            m.selected = m.hits[m.hitCursor];
            m.queueFrame();
        },

        onTreeKey(event: JsonKey): void {
            const rows = m.visible;
            if (!rows.length) return;
            const index = Math.max(0, rows.findIndex((row) => row.id === m.selected));
            const current = rows[index];

            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'c') {
                if (window.getSelection()?.toString()) return;
                event.preventDefault();
                m.copySelected(event.shiftKey ? 'path' : 'value');
                return;
            }

            if (event.key === 'ArrowDown') {
                event.preventDefault();
                m.selected = rows[Math.min(rows.length - 1, index + 1)].id;
            } else if (event.key === 'ArrowUp') {
                event.preventDefault();
                m.selected = rows[Math.max(0, index - 1)].id;
            } else if (event.key === 'Home') {
                event.preventDefault();
                m.selected = rows[0].id;
            } else if (event.key === 'End') {
                event.preventDefault();
                m.selected = rows[rows.length - 1].id;
            } else if (event.key === 'ArrowRight') {
                event.preventDefault();
                if (current?.branch && !current.open) m.toggle(current);
                else if (current?.branch && current.open) {
                    const next = rows[index + 1];
                    if (next && !next.more) m.selected = next.id;
                }
            } else if (event.key === 'ArrowLeft') {
                event.preventDefault();
                const node = current && !current.more ? m.lookup[current.id] : null;
                const forced = Boolean(node && m.query.trim() && (m.hits.includes(node.id) || m.hitInside(node)));
                if (current?.branch && current.open && !forced) m.toggle(current);
                else if (current) {
                    // The view goes to the parent of the row's path: for "Show more", the list's parent.
                    const parent = parentOf(current.more ? current.id.replace(/::more$/, '') : current.id);
                    if (parent) m.selected = parent;
                }
            } else if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                if (current?.more) m.showMore(current);
                else if (current?.branch) m.toggle(current);
            } else {
                return;
            }
            m.queueFrame();
        },

        /**
         * New data from the app (the view has none: its script reads its data once). The tree is
         * built again; the branches opened or shut, the pages shown and the selected row stay
         * where their path still is, a new branch opens as deep as `defaultExpandDepth` says.
         */
        setData(data: unknown): void {
            const pathOf = (id: string) => m.lookup[id]?.path;
            const open = Object.entries(m.open).map(([id, on]) => [pathOf(id), on] as const);
            const pages = Object.entries(m.pages).map(([id, n]) => [pathOf(id), n] as const);
            const selected = pathOf(m.selected);
            m.root = build(data, m.rootName, m.rootName, ROOT, m.phrases);
            m.lookup = {};
            m.index(m.root);
            const byPath: Record<string, string> = {};
            for (const node of Object.values(m.lookup)) byPath[node.path] ??= node.id;
            m.open = {};
            m.seedOpen(m.root, 0, settings.defaultExpandDepth);
            for (const [path, on] of open) if (path !== undefined && byPath[path]) m.open[byPath[path]] = on;
            m.pages = {};
            for (const [path, n] of pages) if (path !== undefined && byPath[path]) m.pages[byPath[path]] = n;
            m.selected = (selected !== undefined && byPath[selected]) || ROOT;
            m.reindex();
            if (m.hitCursor >= m.hits.length) m.hitCursor = 0;
            m.queueFrame();
        },

        stop(): void {
            clearTimeout(timer);
        },
    };

    m.index(m.root);
    m.seedOpen(m.root, 0, settings.defaultExpandDepth);
    m.queueFrame();
    return m;
}

export type JsonViewerMachine = ReturnType<typeof jsonViewerMachine>;

/** The root's rounding: `json-viewer.rounded` from the config, the kit's own by default. */
export const jsonRounded = (config: NeuraKitStyleConfig) => roundedClass(componentDefault('json-viewer', 'rounded', config) as never, config);

/** The view's copy: the kit's window.Clipboard.copy when it is there, else the Clipboard API. */
export async function viewCopy(text: string, near: Element | null): Promise<boolean> {
    const window = near?.ownerDocument.defaultView as (Window & { Clipboard?: { copy?: (text: string) => Promise<boolean> } }) | null | undefined;
    if (!window) return false;
    if (typeof window.Clipboard?.copy === 'function') return Boolean(await window.Clipboard.copy(text));
    if (!window.navigator.clipboard?.writeText) return false;
    return window.navigator.clipboard.writeText(text).then(
        () => true,
        () => false,
    );
}

/** A style the view binds as text (`opacity: 0`), as React takes it. */
export function styleObject(text: string): Record<string, string> {
    const out: Record<string, string> = {};
    for (const part of text.split(';')) {
        const at = part.indexOf(':');
        if (at < 0) continue;
        const name = part.slice(0, at).trim().replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
        if (name) out[name] = part.slice(at + 1).trim();
    }
    return out;
}
