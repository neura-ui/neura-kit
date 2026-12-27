import { componentDefault, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { cx } from './utils';

/**
 * <neura::kanban> (packages/laravel/resources/views/neura/kanban/index.blade.php), for the component packages:
 * what the view works out in PHP, and its inline Alpine, step for step, outside Alpine. Cards
 * and columns are moved by HTML5 drag and drop, cards by two buttons as well; a move is shown
 * at once, told to the status line, and the cards slide to their places. A line shows where a
 * dragged card would land; Alt and the arrows move the one that has the focus.
 *
 * Where the components part from the view, on purpose: the action button takes no code in text
 * (`onclick`, `wire:click`), `onColumnAction` hears it.
 */

export type KanbanVariant = 'default' | 'compact' | 'flat' | 'outlined' | 'colorful';

export interface KanbanAssignee {
    name?: string;
    /** Two letters; the name's without them. */
    initials?: string;
    /** A picture's address. */
    src?: string;
}

export interface KanbanCard {
    /** Follows the card from column to column; without one, the object itself does. */
    id?: string | number | null;
    title?: string | null;
    subtitle?: string | null;
    description?: string | null;
    /** A word in a tag, coloured by the ones the theme knows ("high", "bug"…). */
    badge?: string | number | null;
    /** The tag's color whatever its word: danger, warning, success, info or primary. */
    badgeTone?: string | null;
    /** A small picture before the title: its address. */
    logo?: string | null;
    /** Without a picture, the color of the sign drawn there: a CSS color. */
    color?: string | null;
    /** Chips: one, or a list. The same word has the same color on every card. */
    meta?: string | number | Array<string | number> | null;
    footer?: string | null;
    assignee?: string | KanbanAssignee | null;
    /** Several people, in place of `assignee`: three are named, the others are counted. */
    assignees?: Array<string | KanbanAssignee> | null;
    /** Written as it is given. */
    dueDate?: string | null;
    /** The due date is past: in red, and said. */
    overdue?: boolean | null;
    [key: string]: unknown;
}

export interface KanbanAction {
    label?: string | null;
    /** Any value: a plus before the label. */
    icon?: unknown;
    class?: string | null;
    /** Written on the button; `onColumnAction` hears its click (code in text is left out). */
    attributes?: Record<string, unknown> | null;
}

export interface KanbanColumn {
    title?: string | null;
    description?: string | null;
    cards?: KanbanCard[] | null;
    /** Written when it has no card, in place of the board's. */
    emptyState?: string | null;
    /** A button under the cards. */
    action?: KanbanAction | null;
    /** How many cards it should hold at most: written with their count, which turns red beyond it. */
    limit?: number | null;
    /** The color of its dot, and of the whole column with the colorful variant: a CSS color. */
    color?: string | null;
    class?: string | null;
    [key: string]: unknown;
}

/** A card moved: from the view's `kanban:card-moved`. */
export interface KanbanCardMove {
    card: KanbanCard;
    fromColumn: number;
    toColumn: number;
    fromIndex: number;
    toIndex: number;
    /** The columns as they are now. */
    columns: KanbanColumn[];
}

/** A column moved: from the view's `kanban:column-moved`. */
export interface KanbanColumnMove {
    column: KanbanColumn;
    fromIndex: number;
    toIndex: number;
    columns: KanbanColumn[];
}

export const KANBAN_CLASS = 'nk-kanban';
export const KANBAN_ARROWS = { back: 'M10 3.5 5.5 8 10 12.5', on: 'M6 3.5 10.5 8 6 12.5' } as const;
export const KANBAN_PLUS = 'M12 4v16m8-8H4';
/** What moves the card that has the focus, as `aria-keyshortcuts` says it. */
export const KANBAN_KEYS = 'Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight';
/** The people named on a card; the others are a number. */
const PEOPLE = 3;

const VARIANTS: readonly string[] = ['default', 'compact', 'flat', 'outlined', 'colorful'];

type Translate = (key: string, params?: Record<string, string | number>, otherwise?: string) => string;

export interface KanbanSettingsProps {
    variant?: string | null;
    emptyState?: string | null;
}

/** What the view's PHP works out. */
export function kanbanSettings({ variant, emptyState }: KanbanSettingsProps, config: NeuraKitStyleConfig | undefined, t: Translate) {
    const known = typeof variant === 'string' && VARIANTS.includes(variant) ? (variant as KanbanVariant) : 'default';

    return {
        variant: known,
        rounded: roundedClass(componentDefault('kanban', 'rounded', config) as never, config),
        shadow: shadowClass(componentDefault('kanban', 'shadow', config) as never, config),
        emptyState: emptyState ?? t('noCardsYet'),
        moveTo: t('moveToColumn', undefined, 'Move to {column}'),
        movedTo: t('cardMovedTo', undefined, '{title} moved to {column}, {position} of {total}'),
        overdue: t('overdue', undefined, 'Overdue'),
    };
}

/** The height a column stops growing at, its cards then scrolling: what the root is given. */
export function kanbanHeight(maxHeight: string | number | null | undefined): { style: Record<string, string>; scroll: '' | undefined } {
    if (!maxHeight) return { style: {}, scroll: undefined };
    const height = String(maxHeight).trim();

    return { style: { '--kb-max': Number.isFinite(Number(height)) ? `${height}px` : height }, scroll: '' };
}

export type KanbanSettings = ReturnType<typeof kanbanSettings>;

/** `x-text`: nothing for null, anything else as text. */
const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
/** `x-text="value || ''"`, under an `x-if="value"`. */
const given = (value: unknown): string | null => (value ? String(value) : null);

const fill = (template: string, values: Record<string, string>) => template.replace(/\{(\w+)\}/g, (whole, name: string) => values[name] ?? whole);

/* --------------------------------------------------------------- the people */

export interface KanbanPerson {
    name: string;
    initials: string;
    src: string;
    tone: string;
}

/** The first letters as they are read: never half of one written on two UTF-16 units. */
const letters = (word: string, count: number) => Array.from(word).slice(0, count).join('');

/** One of five colors, the same for the same words. */
function toneOf(words: string): string {
    let tone = 0;
    for (let i = 0; i < words.length; i++) tone = (tone + words.charCodeAt(i)) % 5;

    return String(tone);
}

/** The people of a card: `assignees`, or its one `assignee`. */
const peopleOf = (card: KanbanCard): KanbanPerson[] => (Array.isArray(card.assignees) ? card.assignees : [card.assignee]).map(kanbanPerson).filter((person): person is KanbanPerson => person !== null);

function kanbanPerson(person: KanbanCard['assignee']): KanbanPerson | null {
    if (!person) return null;
    const object = typeof person === 'object' ? person : null;
    const name = object ? text(object.name || object.initials) : text(person);
    if (!name) return null;

    const parts = name.trim().split(/\s+/).filter(Boolean);
    let initials: string;
    if (object?.initials) initials = letters(String(object.initials), 2);
    else if (parts.length > 1) initials = letters(parts[0], 1) + letters(parts[1], 1);
    else initials = letters(name.trim(), 2);

    return { name, initials: initials.toUpperCase(), src: object?.src ? String(object.src) : '', tone: toneOf(name) };
}

/* ------------------------------------------------------------ what is drawn */

export interface KanbanCardModel {
    card: KanbanCard;
    /** Its `data-kb-card`: what the slide knows it by. */
    id: string;
    /** The same, told apart from another card of the column that has the same id. */
    key: string;
    className: string;
    title: string;
    subtitle: string | null;
    badge: string | null;
    badgeTone: string;
    description: string | null;
    meta: Array<{ text: string; tone: string }> | null;
    footer: string | null;
    /** The ones named. */
    people: KanbanPerson[];
    /** The others: how many, and who. */
    others: { count: number; names: string } | null;
    logo: string | null;
    color: string | null;
    dueDate: string | null;
    overdue: boolean;
}

export interface KanbanColumnModel {
    column: KanbanColumn;
    className: string;
    color: string | null;
    title: string;
    description: string | null;
    /** "3", or "3/5" with a limit. */
    count: string;
    overLimit: boolean;
    cards: KanbanCardModel[];
    emptyState: string;
    action: { label: string; icon: boolean; className: string; attributes: Record<string, unknown> } | null;
    /** The buttons' names: the column before and the one after, where there is one. */
    back: string | null;
    on: string | null;
}

export interface KanbanOptions extends KanbanSettings {
    draggable: boolean;
    draggableColumns: boolean;
    /** The app hears a card's click. */
    clickable: boolean;
}

/** What the engine reads of a drag event. */
export interface KanbanDragEvent {
    currentTarget: EventTarget | null;
    relatedTarget?: EventTarget | null;
    dataTransfer: DataTransfer | null;
    clientY: number;
    preventDefault(): void;
    stopPropagation(): void;
}

/** What it reads of a key. */
export interface KanbanKeyEvent {
    key: string;
    altKey: boolean;
    ctrlKey: boolean;
    metaKey: boolean;
    shiftKey: boolean;
    target: EventTarget | null;
    currentTarget: EventTarget | null;
    preventDefault(): void;
}

export interface KanbanHost {
    root(): HTMLElement | null;
    /** Draw again. */
    render(): void;
    /** The settings of now. */
    options(): KanbanOptions;
    /** A move, and the element it was made on (a card, a column, a button), which the view's event leaves from. */
    cardMoved(detail: KanbanCardMove, from: EventTarget | null): void;
    columnMoved(detail: KanbanColumnMove, from: EventTarget | null): void;
    /** The app's value, after any move. */
    changed(columns: KanbanColumn[]): void;
}

type Drag =
    | { kind: 'card'; card: KanbanCard; key: string; column: number; index: number; from: Element | null }
    | { kind: 'column'; held: KanbanColumn; column: number; from: Element | null };

/** Alt and an arrow: columns and places from the card's own. */
const STEPS: Record<string, readonly [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const json = (value: unknown) => JSON.stringify(value) ?? '';
/** The lists are the board's own; the cards in them stay the app's objects, and a null among them is no card. */
const copy = (columns: unknown): KanbanColumn[] => (Array.isArray(columns) ? columns.map((column: KanbanColumn) => ({ ...column, cards: Array.isArray(column?.cards) ? column.cards.filter(Boolean) : column?.cards })) : []);
const cardsOf = (column: KanbanColumn | undefined): KanbanCard[] => column?.cards ?? [];

export function createKanban(host: KanbanHost, value: KanbanColumn[] | null | undefined) {
    const state = {
        columns: copy(value),
        status: '',
        drag: null as Drag | null,
        /** The column a card is held over, and the one whose heading a column is held over. */
        over: null as number | null,
        /** Where in that column it would land, among the others. */
        dropAt: null as number | null,
        columnOver: null as number | null,
    };
    const keys = new WeakMap<KanbanCard, string>();
    let keyed = 0;
    let frame = 0;
    /** Where the focus goes once a card is drawn in its new place. */
    let focus: { column: number; index: number; part: 'card' | 'back' | 'on' } | null = null;
    let stopListening = () => {};

    const cardKey = (card: KanbanCard): string => {
        if (card && card.id !== null && card.id !== undefined && String(card.id) !== '') return `id:${card.id}`;
        if (!keys.has(card)) keys.set(card, `k${++keyed}`);
        return keys.get(card) as string;
    };

    /* ------------------------------------------------------------- the slide */

    const cardElements = () => Array.from(host.root()?.querySelectorAll<HTMLElement>('[data-kb-card]') ?? []);

    const capture = () => new Map(cardElements().map((el) => [el.getAttribute('data-kb-card'), el.getBoundingClientRect()]));

    /** Each card from where it was to where it is, once they are drawn (ten frames at most). */
    const slide = (before: ReturnType<typeof capture>) => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const attempt = (tries: number) => {
            const elements = cardElements();
            const ready = elements.some((el) => {
                const first = before.get(el.getAttribute('data-kb-card'));
                if (!first) return true;
                const last = el.getBoundingClientRect();
                return Math.abs(first.left - last.left) > 1 || Math.abs(first.top - last.top) > 1;
            });
            if (!ready && tries < 10) {
                frame = requestAnimationFrame(() => attempt(tries + 1));
                return;
            }
            for (const el of elements) {
                const first = before.get(el.getAttribute('data-kb-card'));
                el.getAnimations().forEach((animation) => animation.cancel());
                if (!first) {
                    el.animate([{ opacity: 0, transform: 'scale(0.98)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 180, easing: EASE });
                    continue;
                }
                const last = el.getBoundingClientRect();
                const dx = first.left - last.left;
                const dy = first.top - last.top;
                if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
                el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0px, 0px)' }], { duration: 320, easing: EASE });
            }
        };
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => attempt(0));
    };

    /* -------------------------------------------------------------- the moves */

    const release = () => {
        stopListening();
        state.drag = null;
        state.over = null;
        state.dropAt = null;
        state.columnOver = null;
    };

    /** Where a dragged card would land among the others of a column: before the first whose middle is under the pointer, else last. */
    const placeUnder = (column: number, event: KanbanDragEvent): number => {
        const drag = state.drag;
        const others = Array.from((event.currentTarget as Element).querySelectorAll('[data-kb-card]')).filter((_, index) => drag?.kind !== 'card' || drag.column !== column || drag.index !== index);
        const index = others.findIndex((card) => {
            const { top, height } = card.getBoundingClientRect();
            return event.clientY < top + height / 2;
        });
        return index < 0 ? others.length : index;
    };

    /** The line that shows it, on the card after the place or, at the end, on the last. None where the card is already. */
    const dropLine = (column: number, index: number): string | false => {
        const { drag, over, dropAt } = state;
        if (drag?.kind !== 'card' || over !== column || dropAt === null) return false;
        const own = drag.column === column;
        if (own && (dropAt === drag.index || index === drag.index)) return false;
        const count = cardsOf(state.columns[column]).length - (own ? 1 : 0);
        const place = own && index > drag.index ? index - 1 : index;
        if (place === dropAt) return 'is-before';
        return place === count - 1 && dropAt === count && 'is-after';
    };

    /** The part of a card that holds the focus, if one does. */
    const focusedPart = (from: number, fromIndex: number, to: number): 'card' | 'back' | 'on' | null => {
        const root = host.root();
        const active = root?.ownerDocument.activeElement;
        const card = root?.querySelectorAll('.nk-kanban-col')[from]?.querySelectorAll('[data-kb-card]')[fromIndex];
        if (!active || !card?.contains(active)) return null;
        if (active === card) return 'card';
        return to < from ? 'back' : 'on';
    };

    const placeCard = (from: number, fromIndex: number, to: number, insertIndex: number, on: EventTarget | null, focusCard = false) => {
        const card = cardsOf(state.columns[from])[fromIndex];
        if (!card || !state.columns[to]) {
            release();
            host.render();
            return;
        }
        const before = capture();
        const part = focusCard ? 'card' : focusedPart(from, fromIndex, to);
        const columns = state.columns.map((column) => ({ ...column, cards: [...cardsOf(column)] }));
        columns[from].cards.splice(fromIndex, 1);
        const index = Math.max(0, Math.min(insertIndex, columns[to].cards.length));
        columns[to].cards.splice(index, 0, card);
        state.columns = columns;
        state.status = fill(host.options().movedTo, { title: text(card.title || ''), column: text(columns[to].title || ''), position: String(index + 1), total: String(columns[to].cards.length) });
        release();
        focus = part ? { column: to, index, part } : null;
        host.render();
        slide(before);
        host.cardMoved({ card, fromColumn: from, toColumn: to, fromIndex, toIndex: index, columns: copy(state.columns) }, on);
        host.changed(copy(state.columns));
    };

    const placeColumn = (from: number, to: number, on: EventTarget | null) => {
        const before = capture();
        const columns = [...state.columns];
        const [column] = columns.splice(from, 1);
        columns.splice(to, 0, column);
        state.columns = columns;
        release();
        host.render();
        slide(before);
        host.columnMoved({ column, fromIndex: from, toIndex: to, columns: copy(columns) }, on);
        host.changed(copy(columns));
    };

    /* --------------------------------------------------------------- the drags */

    const end = () => {
        if (!state.drag && state.over === null && state.columnOver === null) return;
        release();
        host.render();
    };

    const begin = (drag: Drag, event: KanbanDragEvent, title: string) => {
        stopListening();
        state.drag = drag;
        if (event.dataTransfer) {
            event.dataTransfer.effectAllowed = 'move';
            // Firefox starts no drag without data.
            event.dataTransfer.setData('text/plain', title);
        }
        // On the element itself: taken out of the page by a move, it no longer bubbles.
        const from = drag.from;
        from?.addEventListener('dragend', end);
        stopListening = () => {
            from?.removeEventListener('dragend', end);
            window.removeEventListener('pointermove', end, true);
            window.removeEventListener('pointerdown', end, true);
            stopListening = () => {};
        };
        host.render();
    };

    /** What is being dragged, found again in the app's new columns; given up when it is gone. */
    const follow = (columns: KanbanColumn[]) => {
        const drag = state.drag;
        if (!drag) return;
        if (drag.kind === 'column') {
            const same = (column: KanbanColumn) => (drag.held.id !== undefined && drag.held.id !== null ? column.id === drag.held.id : column.title === drag.held.title);
            const at = columns[drag.column] && same(columns[drag.column]) ? drag.column : columns.findIndex(same);
            if (at < 0) return release();
            drag.column = at;
            drag.held = columns[at];
            return;
        }
        const written = json(drag.card);
        const same = (card: KanbanCard) => cardKey(card) === drag.key || (drag.key.startsWith('k') && json(card) === written);
        const here = cardsOf(columns[drag.column])[drag.index];
        if (here && same(here)) {
            drag.card = here;
            return;
        }
        for (const [column, held] of columns.entries()) {
            const index = cardsOf(held).findIndex(same);
            if (index < 0) continue;
            Object.assign(drag, { column, index, card: cardsOf(held)[index] });
            return;
        }
        release();
    };

    return {
        state,

        destroy() {
            release();
            cancelAnimationFrame(frame);
            focus = null;
        },

        /** The app's columns. The same ones again keep the cards' own objects, so nothing is drawn anew. */
        setColumns(next: KanbanColumn[] | null | undefined) {
            const columns = copy(next);
            if (json(columns) !== json(state.columns)) {
                follow(columns);
                state.dropAt = null;
                state.columns = columns;
            }
            host.render();
        },

        /** Drawn: the focus follows the card just moved; a drag whose card was drawn elsewhere is still heard to its end. */
        rendered() {
            const drag = state.drag;
            if (drag?.from && !drag.from.isConnected) {
                // No pointer event is sent during a drag: the first one says it is over.
                window.addEventListener('pointermove', end, true);
                window.addEventListener('pointerdown', end, true);
            }
            if (!focus) return;
            const { column, index, part } = focus;
            const card = host.root()?.querySelectorAll('.nk-kanban-col')[column]?.querySelectorAll<HTMLElement>('[data-kb-card]')[index];
            if (!card) return;
            focus = null;
            const buttons = Array.from(card.querySelectorAll<HTMLElement>('.nk-kanban-move'));
            // The same button, or the only one left in a column at the end.
            const target = part === 'card' ? card : part === 'back' ? buttons[0] : buttons[buttons.length - 1];
            target?.focus();
        },

        dragCard(column: number, index: number, event: KanbanDragEvent) {
            if (!host.options().draggable) return;
            const card = cardsOf(state.columns[column])[index];
            if (!card) return;
            begin({ kind: 'card', card, key: cardKey(card), column, index, from: event.currentTarget as Element | null }, event, text(card.title));
        },

        /** Over a column: a card can be dropped there. */
        overColumn(column: number, event: KanbanDragEvent) {
            event.preventDefault();
            if (!host.options().draggable || state.drag?.kind === 'column') return;
            if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
            const at = state.drag ? placeUnder(column, event) : null;
            if (state.over === column && state.dropAt === at) return;
            state.over = column;
            state.dropAt = at;
            host.render();
        },

        leaveColumn(event: KanbanDragEvent) {
            const inside = event.currentTarget as Node | null;
            if (inside && event.relatedTarget && inside.contains(event.relatedTarget as Node)) return;
            if (state.over === null) return;
            state.over = null;
            state.dropAt = null;
            host.render();
        },

        /** In a column: where the line is. */
        dropInColumn(column: number, event: KanbanDragEvent) {
            if (!host.options().draggable) return;
            event.preventDefault();
            const drag = state.drag;
            if (drag?.kind !== 'card') return end();
            const at = placeUnder(column, event);
            if (drag.column === column && drag.index === at) return end();
            placeCard(drag.column, drag.index, column, at, event.currentTarget);
        },

        /** The buttons: to the end of the column before or after. */
        moveCard(column: number, index: number, to: number, on: EventTarget | null) {
            if (to < 0 || to >= state.columns.length || to === column) return;
            placeCard(column, index, to, cardsOf(state.columns[to]).length, on);
        },

        /** Alt and an arrow, on a card or in it: up and down its column, or to the next one. */
        moveWithKeys(column: number, index: number, event: KanbanKeyEvent) {
            const step = STEPS[event.key];
            if (!step || !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !host.options().draggable) return;
            if ((event.target as Element | null)?.closest('input, textarea, select, [contenteditable]')) return;

            // At an edge too: Alt and the left arrow is the browser's way back.
            event.preventDefault();
            const [to, at] = [column + step[0], index + step[1]];
            if (!state.columns[to] || at < 0 || (to === column && at >= cardsOf(state.columns[to]).length)) return;
            placeCard(column, index, to, at, event.currentTarget, true);
        },

        dragColumn(column: number, event: KanbanDragEvent) {
            if (!host.options().draggableColumns) return;
            const held = state.columns[column];
            begin({ kind: 'column', held, column, from: event.currentTarget as Element | null }, event, text(held.title));
        },

        overHead(column: number, event: KanbanDragEvent) {
            event.preventDefault();
            if (!host.options().draggableColumns || state.drag?.kind === 'card') return;
            event.stopPropagation();
            if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
            if (state.columnOver === column) return;
            state.columnOver = column;
            host.render();
        },

        leaveHead() {
            if (state.columnOver === null) return;
            state.columnOver = null;
            host.render();
        },

        dropOnHead(column: number, event: KanbanDragEvent) {
            if (!host.options().draggableColumns || state.drag?.kind === 'card') return;
            event.preventDefault();
            event.stopPropagation();
            const drag = state.drag;
            if (drag?.kind !== 'column' || drag.column === column) return end();
            placeColumn(drag.column, column, event.currentTarget);
        },

        model(): KanbanColumnModel[] {
            const { rounded, shadow, draggable, draggableColumns, clickable, emptyState, moveTo } = host.options();
            const { columns, drag, over, columnOver } = state;
            const limited = (column: KanbanColumn) => Number(column.limit) > 0;
            const nameOf = (at: number) => (columns[at] ? fill(moveTo, { column: text(columns[at].title || '') }) : null);

            return columns.map((column, at) => {
                const seen = new Map<string, number>();
                const action = column.action?.label ? column.action : null;
                return {
                    column,
                    className: cx(
                        'nk-kanban-col',
                        rounded,
                        over === at && 'is-over',
                        columnOver === at && draggableColumns && 'is-col-over',
                        drag?.kind === 'column' && drag.column === at && draggableColumns && 'is-dragging',
                        given(column.class),
                    ),
                    color: given(column.color),
                    title: text(column.title || ''),
                    description: given(column.description),
                    count: `${cardsOf(column).length}${limited(column) ? `/${column.limit}` : ''}`,
                    overLimit: limited(column) && cardsOf(column).length > Number(column.limit),
                    cards: cardsOf(column).map((card, index) => {
                        const id = cardKey(card);
                        const nth = (seen.get(id) ?? 0) + 1;
                        seen.set(id, nth);
                        const people = peopleOf(card);
                        const others = people.slice(PEOPLE);
                        return {
                            card,
                            id,
                            key: nth === 1 ? id : `${id}~${nth}`,
                            className: cx(
                                'nk-kanban-card',
                                draggable && 'is-draggable',
                                clickable && 'is-clickable',
                                rounded,
                                shadow,
                                drag?.kind === 'card' && drag.column === at && drag.index === index && 'is-dragging',
                                dropLine(at, index),
                            ),
                            title: text(card.title || ''),
                            subtitle: given(card.subtitle),
                            badge: given(card.badge),
                            badgeTone: String(card.badgeTone || card.badge || '').toLowerCase(),
                            description: given(card.description),
                            meta: card.meta ? (Array.isArray(card.meta) ? card.meta : [card.meta]).map((chip) => ({ text: text(chip), tone: toneOf(String(chip)) })) : null,
                            footer: given(card.footer),
                            people: people.slice(0, PEOPLE),
                            others: others.length ? { count: others.length, names: others.map(({ name }) => name).join(', ') } : null,
                            logo: given(card.logo),
                            color: given(card.color),
                            dueDate: given(card.dueDate),
                            overdue: Boolean(card.overdue),
                        };
                    }),
                    emptyState: given(column.emptyState) ?? emptyState,
                    action: action
                        ? { label: String(action.label), icon: Boolean(action.icon), className: cx('nk-kanban-add', given(action.class), given(action.attributes?.class)), attributes: action.attributes ?? {} }
                        : null,
                    back: nameOf(at - 1),
                    on: nameOf(at + 1),
                };
            });
        },
    };
}

export type KanbanEngine = ReturnType<typeof createKanban>;

/* -------------------------------------------------- the action's attributes */

/** Code in text: an event handler, or a directive that Alpine or Livewire would run. */
const RUNS = /^(on|x-|wire:|v-|[@:])/i;
const writtenOn = new WeakMap<Element, string[]>();

/** The view's `writeAttributes()`: each attribute of the action set on its button, but `class` and what runs. */
export function writeActionAttributes(button: Element | null, attributes: Record<string, unknown>): void {
    if (!button) return;
    // `false` is written where it is a word (aria-expanded), and leaves any other out (disabled).
    const written = (name: string) => attributes[name] !== null && attributes[name] !== undefined && (attributes[name] !== false || /^(aria|data)-/i.test(name));
    const names = Object.keys(attributes).filter((name) => name.toLowerCase() !== 'class' && !RUNS.test(name) && written(name));
    for (const name of writtenOn.get(button) ?? []) {
        if (names.includes(name)) continue;
        if (name.toLowerCase() === 'type') button.setAttribute('type', 'button');
        else button.removeAttribute(name);
    }
    for (const name of names) button.setAttribute(name, String(attributes[name]));
    writtenOn.set(button, names);
}
