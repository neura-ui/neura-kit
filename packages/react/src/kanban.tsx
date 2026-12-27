import { forwardRef, useReducer, useRef, useState, type CSSProperties, type DragEvent as ReactDragEvent, type HTMLAttributes, type ReactNode } from 'react';
import {
    KANBAN_ARROWS,
    KANBAN_CLASS,
    KANBAN_KEYS,
    KANBAN_PLUS,
    createKanban,
    kanbanHeight,
    kanbanSettings,
    writeActionAttributes,
    type KanbanCard,
    type KanbanCardModel,
    type KanbanCardMove,
    type KanbanColumn,
    type KanbanColumnModel,
    type KanbanColumnMove,
    type KanbanDragEvent,
    type KanbanEngine,
    type KanbanVariant,
} from '../../shared/src/kanban';
import { cx } from '../../shared/src/utils';
import { useNeuraKit } from './provider';
import { mergeRefs, useIsomorphicLayoutEffect } from './utils';

export type { KanbanAction, KanbanAssignee, KanbanCard, KanbanCardMove, KanbanColumn, KanbanColumnMove } from '../../shared/src/kanban';

/** Where a card is: what `renderCard` is given after it. */
export interface KanbanCardPlace {
    column: KanbanColumn;
    columnIndex: number;
    cardIndex: number;
}

/**
 * <neura::kanban> in React, drawn as its Blade view draws it and run as its inline Alpine runs
 * it (shared/src/kanban.ts): columns of cards moved with the pointer (HTML5 drag and drop), by
 * each card's two buttons or with Alt and the arrows, told to a status line. The columns are drawn once mounted, as
 * Alpine draws them.
 */
export interface KanbanProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'defaultValue' | 'draggable' | 'onChange'> {
    /** The columns and their cards. A move is shown at once; other columns given later are drawn. */
    value?: KanbanColumn[] | null;
    /** The columns to start with, without `value`. */
    defaultValue?: KanbanColumn[] | null;
    /** The columns after each move of a card or a column. */
    onChange?: (columns: KanbanColumn[]) => void;
    /** Written in a column with no card, and in place of a board with no column ("No cards yet."). */
    emptyState?: string | null;
    /** Whether cards are dragged, and moved with Alt and the arrows; their buttons stay. */
    draggable?: boolean;
    /** Whether columns are dragged, by their heading. */
    draggableColumns?: boolean;
    /** The number of cards beside each column's title. */
    showCount?: boolean;
    /** The height a column stops growing at ("32rem", or a number of pixels): its cards scroll. */
    maxHeight?: string | number | null;
    /** What a card holds, in place of its title, its tag and the rest: the card is still moved and clicked. */
    renderCard?: (card: KanbanCard, place: KanbanCardPlace) => ReactNode;
    variant?: KanbanVariant | (string & {});
    /** A card moved; also sent as `kanban:card-moved`, which bubbles from where it was dropped. */
    onCardMove?: (detail: KanbanCardMove) => void;
    /** A column moved; also sent as `kanban:column-moved`, which bubbles from where it was dropped. */
    onColumnMove?: (detail: KanbanColumnMove) => void;
    /** A card clicked, or opened with Enter. */
    onCardClick?: (card: KanbanCard, columnIndex: number, cardIndex: number) => void;
    /** A column's action button clicked. */
    onColumnAction?: (column: KanbanColumn, columnIndex: number) => void;
}

/** A card's button: to the column before, or the one after. */
function Move({ label, path, onMove }: { label: string; path: string; onMove: (button: Element) => void }) {
    return (
        <button
            type="button"
            className="nk-kanban-move"
            aria-label={label}
            onClick={(event) => {
                event.stopPropagation();
                onMove(event.currentTarget);
            }}
        >
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d={path} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
        </button>
    );
}

/** One of the card's lines: a small icon, then what it says. */
function Row({ icon, children }: { icon: string; children: ReactNode }) {
    return (
        <div className="nk-kanban-row">
            <span className="nk-kanban-icon" data-icon={icon} />
            {children}
        </div>
    );
}

/** What a card says, unless the app draws it. */
function Words({ card, overdue }: { card: KanbanCardModel; overdue: string }) {
    return (
        <>
            <div className="nk-kanban-card-top">
                <span className="nk-kanban-tile">
                    {card.logo !== null ? <img src={card.logo} alt="" draggable={false} /> : <span className="nk-kanban-icon" data-icon="record" style={card.color !== null ? { color: card.color } : undefined} />}
                </span>
                <div className="nk-kanban-card-copy">
                    <p className="nk-kanban-card-title">{card.title}</p>
                    {card.subtitle !== null ? <p className="nk-kanban-sub">{card.subtitle}</p> : null}
                </div>
            </div>
            {card.people.length ? (
                <Row icon="person">
                    <div className="nk-kanban-values">
                        {card.people.map((person, index) => (
                            <span key={index} className="nk-kanban-person">
                                <span className="nk-kanban-avatar" data-tone={person.tone}>
                                    {person.src ? <img src={person.src} alt="" draggable={false} /> : <span aria-hidden="true">{person.initials}</span>}
                                </span>
                                <span className="nk-kanban-person-name">{person.name}</span>
                            </span>
                        ))}
                        {card.others ? (
                            <span className="nk-kanban-person" title={card.others.names}>
                                <span aria-hidden="true">{`+${card.others.count}`}</span>
                                <span className="nk-kanban-said">{card.others.names}</span>
                            </span>
                        ) : null}
                    </div>
                </Row>
            ) : null}
            {card.badge !== null ? (
                <Row icon="flag">
                    <div className="nk-kanban-values">
                        <span className="nk-kanban-badge" data-tone={card.badgeTone}>
                            {card.badge}
                        </span>
                    </div>
                </Row>
            ) : null}
            {card.meta ? (
                <Row icon="tag">
                    <div className="nk-kanban-values">
                        {card.meta.map((chip, index) => (
                            <span key={index} className="nk-kanban-chip" data-tone={chip.tone}>
                                {chip.text}
                            </span>
                        ))}
                    </div>
                </Row>
            ) : null}
            {card.description !== null ? (
                <Row icon="text">
                    <p className="nk-kanban-body">{card.description}</p>
                </Row>
            ) : null}
            {card.footer !== null || card.dueDate !== null ? (
                <div className="nk-kanban-foot">
                    {card.footer !== null ? <p className="nk-kanban-footer">{card.footer}</p> : null}
                    {card.dueDate !== null ? (
                        <span className="nk-kanban-due" data-late={card.overdue ? 'true' : undefined}>
                            <span className="nk-kanban-icon" data-icon="date" />
                            <span>{card.dueDate}</span>
                            {card.overdue ? <span className="nk-kanban-said">{overdue}</span> : null}
                        </span>
                    ) : null}
                </div>
            ) : null}
        </>
    );
}

function Action({ action, onClick }: { action: NonNullable<KanbanColumnModel['action']>; onClick: () => void }) {
    const button = useRef<HTMLButtonElement>(null);
    useIsomorphicLayoutEffect(() => writeActionAttributes(button.current, action.attributes));

    return (
        <button ref={button} type="button" className={action.className} onClick={onClick}>
            {action.icon ? (
                <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={KANBAN_PLUS} />
                </svg>
            ) : null}
            <span>{action.label}</span>
        </button>
    );
}

export const Kanban = forwardRef<HTMLDivElement, KanbanProps>(function Kanban(
    {
        value,
        defaultValue,
        onChange,
        emptyState = null,
        draggable = true,
        draggableColumns = true,
        showCount = true,
        maxHeight = null,
        renderCard,
        variant = 'default',
        onCardMove,
        onColumnMove,
        onCardClick,
        onColumnAction,
        className,
        style,
        ...rest
    },
    ref,
) {
    const { config, t } = useNeuraKit();
    const redraw = useReducer((n: number) => n + 1, 0)[1];
    const settings = kanbanSettings({ variant, emptyState }, config, t);
    const now = useRef({ ...settings, draggable, draggableColumns, clickable: Boolean(onCardClick) });
    now.current = { ...settings, draggable, draggableColumns, clickable: Boolean(onCardClick) };
    const handlers = useRef({ onChange, onCardMove, onColumnMove });
    handlers.current = { onChange, onCardMove, onColumnMove };
    const live = useRef(false);
    const [ready, setReady] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const [engine] = useState<KanbanEngine>(() => {
        const send = (from: EventTarget | null, name: string, detail: unknown) => (from ?? root.current)?.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true, cancelable: true }));
        return createKanban(
            {
                root: () => root.current,
                render: () => live.current && redraw(),
                options: () => now.current,
                cardMoved(detail, from) {
                    send(from, 'kanban:card-moved', detail);
                    handlers.current.onCardMove?.(detail);
                },
                columnMoved(detail, from) {
                    send(from, 'kanban:column-moved', detail);
                    handlers.current.onColumnMove?.(detail);
                },
                changed: (columns) => handlers.current.onChange?.(columns),
            },
            value !== undefined ? value : defaultValue,
        );
    });

    useIsomorphicLayoutEffect(() => {
        live.current = true;
        setReady(true);

        return () => {
            live.current = false;
            engine.destroy();
        };
    }, []);

    // The app's columns, when what they hold changes: the same ones written anew undo no move.
    const given = useRef(JSON.stringify(value));
    useIsomorphicLayoutEffect(() => {
        const next = JSON.stringify(value);
        if (given.current === next) return;
        given.current = next;
        if (value !== undefined) engine.setColumns(value);
    }, [value]);

    // The focus follows a card just moved, once drawn.
    useIsomorphicLayoutEffect(() => engine.rendered());

    const drag = (event: ReactDragEvent) => event as unknown as KanbanDragEvent;

    const drawCard = (card: KanbanCardModel, column: KanbanColumnModel, columnIndex: number, cardIndex: number, several: boolean) => (
        <article
            key={card.key}
            data-kb-card={card.id}
            className={card.className}
            draggable={draggable ? true : undefined}
            tabIndex={draggable || onCardClick ? 0 : undefined}
            aria-keyshortcuts={draggable ? KANBAN_KEYS : undefined}
            onDragStart={(event) => engine.dragCard(columnIndex, cardIndex, drag(event))}
            onClick={(event) => {
                event.stopPropagation();
                onCardClick?.(card.card, columnIndex, cardIndex);
            }}
            onKeyDown={(event) => {
                if (event.key === 'Enter' && event.target === event.currentTarget) onCardClick?.(card.card, columnIndex, cardIndex);
                engine.moveWithKeys(columnIndex, cardIndex, event);
            }}
        >
            {renderCard ? renderCard(card.card, { column: column.column, columnIndex, cardIndex }) : <Words card={card} overdue={settings.overdue} />}
            <div className="nk-kanban-moves" style={several ? undefined : { display: 'none' }}>
                {column.back !== null ? <Move key="back" label={column.back} path={KANBAN_ARROWS.back} onMove={(button) => engine.moveCard(columnIndex, cardIndex, columnIndex - 1, button)} /> : null}
                {column.on !== null ? <Move key="on" label={column.on} path={KANBAN_ARROWS.on} onMove={(button) => engine.moveCard(columnIndex, cardIndex, columnIndex + 1, button)} /> : null}
            </div>
        </article>
    );

    const columns = engine.state.columns.length;
    const height = kanbanHeight(maxHeight);

    return (
        <div {...rest} ref={mergeRefs(ref, root)} data-variant={settings.variant} data-scroll={height.scroll} className={cx(KANBAN_CLASS, className)} style={{ ...(height.style as CSSProperties), ...style }}>
            <p className="nk-kanban-status" role="status">
                {engine.state.status}
            </p>
            {columns === 0 ? (
                <div className={cx('nk-kanban-board-empty', settings.rounded)}>{settings.emptyState}</div>
            ) : (
                <div className="nk-kanban-scroll">
                    <div className="nk-kanban-board">
                        {(ready ? engine.model() : []).map((column, columnIndex) => (
                            <section
                                key={columnIndex}
                                className={column.className}
                                style={column.color !== null ? ({ '--kb-tone': column.color } as CSSProperties) : undefined}
                                onDragOver={(event) => engine.overColumn(columnIndex, drag(event))}
                                onDragLeave={(event) => engine.leaveColumn(drag(event))}
                                onDrop={(event) => engine.dropInColumn(columnIndex, drag(event))}
                            >
                                <div
                                    className={cx('nk-kanban-head', draggableColumns && 'is-handle')}
                                    draggable={draggableColumns ? true : undefined}
                                    onDragStart={(event) => engine.dragColumn(columnIndex, drag(event))}
                                    onDragOver={(event) => engine.overHead(columnIndex, drag(event))}
                                    onDragLeave={() => engine.leaveHead()}
                                    onDrop={(event) => engine.dropOnHead(columnIndex, drag(event))}
                                >
                                    <div className="nk-kanban-heading">
                                        <span className="nk-kanban-dot" />
                                        <p className="nk-kanban-title">{column.title}</p>
                                        {showCount ? (
                                            <span className="nk-kanban-count" data-over={column.overLimit ? 'true' : undefined}>
                                                {column.count}
                                            </span>
                                        ) : null}
                                    </div>
                                    {column.description !== null ? <p className="nk-kanban-desc">{column.description}</p> : null}
                                </div>
                                <div className="nk-kanban-cards">
                                    {column.cards.map((card, cardIndex) => drawCard(card, column, columnIndex, cardIndex, columns > 1))}
                                    {column.cards.length === 0 ? <p className="nk-kanban-empty">{column.emptyState}</p> : null}
                                </div>
                                {column.action ? <Action action={column.action} onClick={() => onColumnAction?.(column.column, columnIndex)} /> : null}
                            </section>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
});
