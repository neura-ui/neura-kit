import { computed, defineComponent, h, onBeforeUnmount, onMounted, onUpdated, ref, toRaw, watch, type PropType, type SlotsType, type StyleValue, type VNode } from 'vue';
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
    type KanbanPerson,
} from '../../shared/src/kanban';
import { cx } from '../../shared/src/utils';
import { useNeuraKit } from './provider';

export type { KanbanAction, KanbanAssignee, KanbanCard, KanbanCardMove, KanbanColumn, KanbanColumnMove } from '../../shared/src/kanban';

const json = (value: unknown) => JSON.stringify(value);

/** The app's own objects, out of Vue's proxies: a card is known by its object when it has no id. */
const raw = (columns: KanbanColumn[] | null | undefined): KanbanColumn[] | null | undefined =>
    Array.isArray(columns)
        ? toRaw(columns).map((held) => {
              const column = toRaw(held);
              return { ...column, cards: Array.isArray(column?.cards) ? toRaw(column.cards).map((card) => toRaw(card)) : column?.cards };
          })
        : columns;

/** A card's button: to the column before, or the one after. */
const move = (key: string, label: string, path: string, onMove: (button: EventTarget | null) => void): VNode =>
    h(
        'button',
        {
            key,
            type: 'button',
            class: 'nk-kanban-move',
            'aria-label': label,
            onClick: (event: MouseEvent) => {
                event.stopPropagation();
                onMove(event.currentTarget);
            },
        },
        [h('svg', { viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' }, [h('path', { d: path, stroke: 'currentColor', 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })])],
    );

/**
 * <neura::kanban> in Vue, drawn as its Blade view draws it and run as its inline Alpine runs
 * it (shared/src/kanban.ts): columns of cards moved with the pointer (HTML5 drag and drop), by
 * each card's two buttons or with Alt and the arrows, told to a status line. The slot `card`
 * ({ card, column, columnIndex, cardIndex }) draws what a card holds in place of its words. `v-model` gives the columns and hears them
 * after each move, which is shown at once. The columns are drawn once mounted, as Alpine draws
 * them.
 */
export const Kanban = defineComponent({
    name: 'NeuraKanban',
    inheritAttrs: false,
    props: {
        /** The columns and their cards (v-model). */
        modelValue: { type: Array as PropType<KanbanColumn[] | null>, default: undefined },
        /** The columns to start with, without v-model. */
        defaultValue: { type: Array as PropType<KanbanColumn[] | null>, default: undefined },
        /** Written in a column with no card, and in place of a board with no column ("No cards yet."). */
        emptyState: { type: String as PropType<string | null>, default: null },
        /** Whether cards are dragged, and moved with Alt and the arrows; their buttons stay. */
        draggable: { type: Boolean, default: true },
        /** Whether columns are dragged, by their heading. */
        draggableColumns: { type: Boolean, default: true },
        /** The number of cards beside each column's title. */
        showCount: { type: Boolean, default: true },
        /** The height a column stops growing at ("32rem", or a number of pixels): its cards scroll. */
        maxHeight: { type: [String, Number] as PropType<string | number | null>, default: null },
        /** default, compact, flat, outlined or colorful. */
        variant: { type: String, default: 'default' },
        /** A card moved; also sent as `kanban:card-moved`, which bubbles from where it was dropped. */
        onCardMove: { type: Function as PropType<(detail: KanbanCardMove) => void>, default: undefined },
        /** A column moved; also sent as `kanban:column-moved`, which bubbles from where it was dropped. */
        onColumnMove: { type: Function as PropType<(detail: KanbanColumnMove) => void>, default: undefined },
        /** A card clicked, or opened with Enter. */
        onCardClick: { type: Function as PropType<(card: KanbanCard, columnIndex: number, cardIndex: number) => void>, default: undefined },
        /** A column's action button clicked. */
        onColumnAction: { type: Function as PropType<(column: KanbanColumn, columnIndex: number) => void>, default: undefined },
    },
    emits: {
        /** The columns after each move of a card or a column. */
        'update:modelValue': (columns: KanbanColumn[]) => Array.isArray(columns),
    },
    slots: Object as SlotsType<{ card?: (place: { card: KanbanCard; column: KanbanColumn; columnIndex: number; cardIndex: number }) => unknown }>,
    setup(props, { attrs, emit, slots }) {
        const kit = useNeuraKit();
        const version = ref(0);
        const ready = ref(false);
        const root = ref<HTMLElement | null>(null);
        const settings = computed(() => kanbanSettings({ variant: props.variant, emptyState: props.emptyState }, kit.value.config, kit.value.t));
        let alive = false;
        const send = (from: EventTarget | null, name: string, detail: unknown) => (from ?? root.value)?.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true, cancelable: true }));
        const engine = createKanban(
            {
                root: () => root.value,
                render: () => alive && version.value++,
                options: () => ({ ...settings.value, draggable: props.draggable, draggableColumns: props.draggableColumns, clickable: Boolean(props.onCardClick) }),
                cardMoved(detail, from) {
                    send(from, 'kanban:card-moved', detail);
                    props.onCardMove?.(detail);
                },
                columnMoved(detail, from) {
                    send(from, 'kanban:column-moved', detail);
                    props.onColumnMove?.(detail);
                },
                changed: (columns) => emit('update:modelValue', columns),
            },
            raw(props.modelValue !== undefined ? props.modelValue : props.defaultValue),
        );

        onMounted(() => {
            alive = true;
            ready.value = true;
        });
        onBeforeUnmount(() => {
            alive = false;
            engine.destroy();
        });
        // The focus follows a card just moved, once drawn.
        onUpdated(() => engine.rendered());

        // The app's columns, when what they hold changes: the same ones written anew undo no move.
        watch(
            () => json(props.modelValue),
            () => {
                if (props.modelValue !== undefined) engine.setColumns(raw(props.modelValue));
            },
        );

        const icon = (name: string, color?: string | null) => h('span', { class: 'nk-kanban-icon', 'data-icon': name, style: color ? { color } : undefined });
        /** One of the card's lines: a small icon, then what it says. */
        const row = (name: string, value: VNode) => h('div', { class: 'nk-kanban-row' }, [icon(name), value]);
        const values = (list: Array<VNode | null>) => h('div', { class: 'nk-kanban-values' }, list);
        const picture = (src: string) => h('img', { src, alt: '', draggable: 'false' });

        /** What a card says, unless the app draws it. */
        const words = (card: KanbanCardModel): Array<VNode | null> => [
            h('div', { class: 'nk-kanban-card-top' }, [
                h('span', { class: 'nk-kanban-tile' }, [card.logo !== null ? picture(card.logo) : icon('record', card.color)]),
                h('div', { class: 'nk-kanban-card-copy' }, [
                    h('p', { class: 'nk-kanban-card-title' }, card.title),
                    card.subtitle !== null ? h('p', { class: 'nk-kanban-sub' }, card.subtitle) : null,
                ]),
            ]),
            card.people.length ? row('person', values([...card.people.map(person), others(card)])) : null,
            card.badge !== null ? row('flag', values([h('span', { class: 'nk-kanban-badge', 'data-tone': card.badgeTone }, card.badge)])) : null,
            card.meta ? row('tag', values(card.meta.map((chip, index) => h('span', { key: index, class: 'nk-kanban-chip', 'data-tone': chip.tone }, chip.text)))) : null,
            card.description !== null ? row('text', h('p', { class: 'nk-kanban-body' }, card.description)) : null,
            card.footer !== null || card.dueDate !== null
                ? h('div', { class: 'nk-kanban-foot' }, [card.footer !== null ? h('p', { class: 'nk-kanban-footer' }, card.footer) : null, due(card)])
                : null,
        ];

        const person = ({ name, initials, src, tone }: KanbanPerson, index: number) =>
            h('span', { key: index, class: 'nk-kanban-person' }, [
                h('span', { class: 'nk-kanban-avatar', 'data-tone': tone }, [src ? picture(src) : h('span', { 'aria-hidden': 'true' }, initials)]),
                h('span', { class: 'nk-kanban-person-name' }, name),
            ]);

        const others = ({ others }: KanbanCardModel): VNode | null =>
            others
                ? h('span', { key: 'others', class: 'nk-kanban-person', title: others.names }, [h('span', { 'aria-hidden': 'true' }, `+${others.count}`), h('span', { class: 'nk-kanban-said' }, others.names)])
                : null;

        const due = ({ dueDate, overdue }: KanbanCardModel): VNode | null =>
            dueDate === null
                ? null
                : h('span', { class: 'nk-kanban-due', 'data-late': overdue ? 'true' : undefined }, [icon('date'), h('span', dueDate), overdue ? h('span', { class: 'nk-kanban-said' }, settings.value.overdue) : null]);

        const drawCard = (card: KanbanCardModel, column: KanbanColumnModel, columnIndex: number, cardIndex: number, several: boolean) =>
            h(
                'article',
                {
                    key: card.key,
                    'data-kb-card': card.id,
                    class: card.className,
                    draggable: props.draggable ? 'true' : undefined,
                    tabindex: props.draggable || props.onCardClick ? 0 : undefined,
                    'aria-keyshortcuts': props.draggable ? KANBAN_KEYS : undefined,
                    onDragstart: (event: DragEvent) => engine.dragCard(columnIndex, cardIndex, event),
                    onClick: (event: MouseEvent) => {
                        event.stopPropagation();
                        props.onCardClick?.(card.card, columnIndex, cardIndex);
                    },
                    onKeydown: (event: KeyboardEvent) => {
                        if (event.key === 'Enter' && event.target === event.currentTarget) props.onCardClick?.(card.card, columnIndex, cardIndex);
                        engine.moveWithKeys(columnIndex, cardIndex, event);
                    },
                },
                [
                    ...(slots.card ? [slots.card({ card: card.card, column: column.column, columnIndex, cardIndex }) as VNode[]] : words(card)),
                    h('div', { class: 'nk-kanban-moves', style: several ? undefined : { display: 'none' } }, [
                        column.back !== null ? move('back', column.back, KANBAN_ARROWS.back, (button) => engine.moveCard(columnIndex, cardIndex, columnIndex - 1, button)) : null,
                        column.on !== null ? move('on', column.on, KANBAN_ARROWS.on, (button) => engine.moveCard(columnIndex, cardIndex, columnIndex + 1, button)) : null,
                    ]),
                ],
            );

        const drawAction = (column: KanbanColumnModel, columnIndex: number) => {
            if (!column.action) return null;
            const { label, icon, className, attributes } = column.action;
            const write = (node: VNode) => writeActionAttributes(node.el as Element | null, attributes);

            return h(
                'button',
                { type: 'button', class: className, onClick: () => props.onColumnAction?.(column.column, columnIndex), onVnodeMounted: write, onVnodeUpdated: write },
                [
                    icon
                        ? h('svg', { fill: 'none', stroke: 'currentColor', viewBox: '0 0 24 24', xmlns: 'http://www.w3.org/2000/svg', 'aria-hidden': 'true' }, [
                              h('path', { 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-width': '2', d: KANBAN_PLUS }),
                          ])
                        : null,
                    h('span', label),
                ],
            );
        };

        return () => {
            void version.value;
            const { variant, rounded, emptyState } = settings.value;
            const count = engine.state.columns.length;
            const model = ready.value ? engine.model() : [];
            const height = kanbanHeight(props.maxHeight);

            return h('div', { ...attrs, ref: root, 'data-variant': variant, 'data-scroll': height.scroll, class: cx(KANBAN_CLASS, attrs.class as string), style: [height.style, attrs.style as StyleValue] }, [
                h('p', { class: 'nk-kanban-status', role: 'status' }, engine.state.status),
                count === 0
                    ? h('div', { class: cx('nk-kanban-board-empty', rounded) }, emptyState)
                    : h('div', { class: 'nk-kanban-scroll' }, [
                          h(
                              'div',
                              { class: 'nk-kanban-board' },
                              model.map((column, columnIndex) =>
                                  h(
                                      'section',
                                      {
                                          key: columnIndex,
                                          class: column.className,
                                          style: column.color !== null ? { '--kb-tone': column.color } : undefined,
                                          onDragover: (event: DragEvent) => engine.overColumn(columnIndex, event),
                                          onDragleave: (event: DragEvent) => engine.leaveColumn(event),
                                          onDrop: (event: DragEvent) => engine.dropInColumn(columnIndex, event),
                                      },
                                      [
                                          h(
                                              'div',
                                              {
                                                  class: cx('nk-kanban-head', props.draggableColumns && 'is-handle'),
                                                  draggable: props.draggableColumns ? 'true' : undefined,
                                                  onDragstart: (event: DragEvent) => engine.dragColumn(columnIndex, event),
                                                  onDragover: (event: DragEvent) => engine.overHead(columnIndex, event),
                                                  onDragleave: () => engine.leaveHead(),
                                                  onDrop: (event: DragEvent) => engine.dropOnHead(columnIndex, event),
                                              },
                                              [
                                                  h('div', { class: 'nk-kanban-heading' }, [
                                                      h('span', { class: 'nk-kanban-dot' }),
                                                      h('p', { class: 'nk-kanban-title' }, column.title),
                                                      props.showCount ? h('span', { class: 'nk-kanban-count', 'data-over': column.overLimit ? 'true' : undefined }, column.count) : null,
                                                  ]),
                                                  column.description !== null ? h('p', { class: 'nk-kanban-desc' }, column.description) : null,
                                              ],
                                          ),
                                          h('div', { class: 'nk-kanban-cards' }, [
                                              ...column.cards.map((card, cardIndex) => drawCard(card, column, columnIndex, cardIndex, count > 1)),
                                              column.cards.length === 0 ? h('p', { key: 'empty', class: 'nk-kanban-empty' }, column.emptyState) : null,
                                          ]),
                                          drawAction(column, columnIndex),
                                      ],
                                  ),
                              ),
                          ),
                      ]),
            ]);
        };
    },
});
