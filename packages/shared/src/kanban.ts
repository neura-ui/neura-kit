import { componentDefault, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { cx } from './utils';

/**
 * <neura::kanban> (packages/laravel/resources/views/neura/kanban/index.blade.php), for the component packages:
 * what the view works out in PHP, and its inline Alpine, step for step, outside Alpine. Cards
 * and columns are moved by HTML5 drag and drop, cards by two buttons as well; a move is shown
 * at once, told to the status line, and the cards slide to their places.
 *
 * Where the components part from the view, on purpose:
 * - a drag given up (Escape, a drop outside, a column dropped anywhere but on a heading) ends:
 *   the view hears no `dragend`, so the card or the column stays faded, and a card given up
 *   keeps the columns from being moved;
 * - a thing that is not the board's (a file, another board's card) dropped on a column leaves
 *   it as it was: the view keeps it lit;
 * - the focus follows a card moved by its buttons: the view draws it anew and loses the focus;
 * - with `onCardClick`, a card is reached with Tab and opened with Enter: the view hears the
 *   pointer alone;
 * - new columns from the app are drawn, in the middle of a drag too, and a board that starts
 *   empty can be filled: the view reads the app's value once;
 * - what a drag carries out of the page is the title, as text: the view writes
 *   "[object HTMLElement]";
 * - a title is written as it is: the view's `replace()` reads `$&` in it;
 * - initials are whole letters: the view cuts one written on two UTF-16 units in half;
 * - a column's action button goes with its column: the view writes its attributes once, so
 *   once columns are moved it does what the column that was there did;
 * - the action button takes no code in text (`onclick`, `wire:click`): `onColumnAction` hears it.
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
    /** Chips: one, or a list. */
    meta?: string | number | Array<string | number> | null;
    footer?: string | null;
    assignee?: string | KanbanAssignee | null;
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
    /** Its accent, with the colorful variant: a CSS color. */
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
export const KANBAN_ACCENT = 'var(--color-primary-500)';
export const KANBAN_ARROWS = { back: 'M10 3.5 5.5 8 10 12.5', on: 'M6 3.5 10.5 8 6 12.5' } as const;
export const KANBAN_PLUS = 'M12 4v16m8-8H4';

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
        colorful: known === 'colorful',
        rounded: roundedClass(componentDefault('kanban', 'rounded', config) as never, config),
        shadow: shadowClass(componentDefault('kanban', 'shadow', config) as never, config),
        emptyState: emptyState ?? t('noCardsYet'),
        moveTo: t('moveToColumn', undefined, 'Move to {column}'),
        movedTo: t('cardMovedTo', undefined, '{title} moved to {column}'),
    };
}

export type KanbanSettings = ReturnType<typeof kanbanSettings>;

/** `x-text`: nothing for null, anything else as text. */
const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));
/** `x-text="value || ''"`, under an `x-if="value"`. */
const given = (value: unknown): string | null => (value ? String(value) : null);

const fill = (template: string, values: Record<string, string>) => template.replace(/\{(\w+)\}/g, (whole, name: string) => values[name] ?? whole);

/* ------------------------------------------------------------- the assignee */

export interface KanbanPerson {
    name: string;
    initials: string;
    src: string;
    tone: string;
}

/** The first letters as they are read: never half of one written on two UTF-16 units. */
const letters = (word: string, count: number) => Array.from(word).slice(0, count).join('');

export function kanbanPerson(card: KanbanCard): KanbanPerson | null {
    const person = card.assignee;
    if (!person) return null;
    const object = typeof person === 'object' ? person : null;
    const name = object ? text(object.name || object.initials) : text(person);
    if (!name) return null;

    const parts = name.trim().split(/\s+/).filter(Boolean);
    let initials: string;
    if (object?.initials) initials = letters(String(object.initials), 2);
    else if (parts.length > 1) initials = letters(parts[0], 1) + letters(parts[1], 1);
    else initials = letters(name.trim(), 2);

    let tone = 0;
    for (let i = 0; i < name.length; i++) tone = (tone + name.charCodeAt(i)) % 5;

    return { name, initials: initials.toUpperCase(), src: object?.src ? String(object.src) : '', tone: String(tone) };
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
    meta: string[] | null;
    footer: string | null;
    person: KanbanPerson | null;
}

export interface KanbanColumnModel {
    column: KanbanColumn;
    className: string;
    color: string;
    title: string;
    description: string | null;
    count: number;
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
    preventDefault(): void;
    stopPropagation(): void;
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

const EASE = 'cubic-bezier(0.16, 1, 0.3, 1)';
const json = (value: unknown) => JSON.stringify(value) ?? '';
/** The lists are the board's own; the cards in them stay the app's objects. */
const copy = (columns: unknown): KanbanColumn[] => (Array.isArray(columns) ? columns.map((column: KanbanColumn) => ({ ...column, cards: Array.isArray(column?.cards) ? [...column.cards] : column?.cards })) : []);
const cardsOf = (column: KanbanColumn | undefined): KanbanCard[] => column?.cards ?? [];

export function createKanban(host: KanbanHost, value: KanbanColumn[] | null | undefined) {
    const state = {
        columns: copy(value),
        status: '',
        drag: null as Drag | null,
        /** The column a card is held over, and the one whose heading a column is held over. */
        over: null as number | null,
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
        state.columnOver = null;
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

    const placeCard = (from: number, fromIndex: number, to: number, insertIndex: number, on: EventTarget | null) => {
        const card = cardsOf(state.columns[from])[fromIndex];
        if (!card || !state.columns[to]) {
            release();
            host.render();
            return;
        }
        const before = capture();
        const part = focusedPart(from, fromIndex, to);
        const columns = state.columns.map((column) => ({ ...column, cards: [...cardsOf(column)] }));
        columns[from].cards.splice(fromIndex, 1);
        const index = Math.max(0, Math.min(insertIndex, columns[to].cards.length));
        columns[to].cards.splice(index, 0, card);
        state.columns = columns;
        state.status = fill(host.options().movedTo, { title: text(card.title || ''), column: text(columns[to].title || '') });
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
            if (state.over === column) return;
            state.over = column;
            host.render();
        },

        leaveColumn(event: KanbanDragEvent) {
            const inside = event.currentTarget as Node | null;
            if (inside && event.relatedTarget && inside.contains(event.relatedTarget as Node)) return;
            if (state.over === null) return;
            state.over = null;
            host.render();
        },

        /** In a column, off its cards: at the end; in its own, nothing. */
        dropInColumn(column: number, event: KanbanDragEvent) {
            if (!host.options().draggable) return;
            event.preventDefault();
            const drag = state.drag;
            if (drag?.kind !== 'card' || drag.column === column) return end();
            placeCard(drag.column, drag.index, column, cardsOf(state.columns[column]).length, event.currentTarget);
        },

        /** On a card: after it (in its place, when the card comes from above it in the column). */
        dropOnCard(column: number, index: number, event: KanbanDragEvent) {
            if (!host.options().draggable) return;
            event.preventDefault();
            event.stopPropagation();
            const drag = state.drag;
            if (drag?.kind !== 'card' || (drag.column === column && drag.index === index)) return end();
            placeCard(drag.column, drag.index, column, drag.column === column && drag.index < index ? index : index + 1, event.currentTarget);
        },

        /** The buttons: to the end of the column before or after. */
        moveCard(column: number, index: number, to: number, on: EventTarget | null) {
            if (to < 0 || to >= state.columns.length || to === column) return;
            placeCard(column, index, to, cardsOf(state.columns[to]).length, on);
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
                    color: given(column.color) ?? KANBAN_ACCENT,
                    title: text(column.title || ''),
                    description: given(column.description),
                    count: cardsOf(column).length,
                    cards: cardsOf(column).map((card, index) => {
                        const id = cardKey(card);
                        const nth = (seen.get(id) ?? 0) + 1;
                        seen.set(id, nth);
                        return {
                            card,
                            id,
                            key: nth === 1 ? id : `${id}~${nth}`,
                            className: cx(
                                'nk-kanban-card',
                                rounded,
                                shadow,
                                drag?.kind === 'card' && drag.column === at && drag.index === index && 'is-dragging',
                                draggable ? 'is-draggable' : clickable && 'is-clickable',
                            ),
                            title: text(card.title || ''),
                            subtitle: given(card.subtitle),
                            badge: given(card.badge),
                            badgeTone: String(card.badge || '').toLowerCase(),
                            description: given(card.description),
                            meta: card.meta ? (Array.isArray(card.meta) ? card.meta : [card.meta]).map(text) : null,
                            footer: given(card.footer),
                            person: kanbanPerson(card),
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

/** The view's `x-init`: each attribute of the action set on its button, but `class` and what runs. */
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
