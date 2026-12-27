import { defineComponent, h, type PropType } from 'vue';
import { SIMPLE_TABLE_SCROLL_CLASS, simpleTableCellClass, simpleTableClass } from '../../shared/src/classes';

/**
 * <neura::simple-table> in Vue: a table written by hand, row by row. The one that sorts,
 * searches and pages is Table. The classes are the views', in packages/shared/src/classes.ts.
 */

type Align = 'left' | 'center' | 'right';

export const SimpleTable = defineComponent({
    name: 'NeuraSimpleTable',
    inheritAttrs: false,
    props: {
        /** What the table holds, for screen readers. */
        caption: { type: String, default: undefined },
        /** The height of the rows. */
        density: { type: String as PropType<'compact' | 'normal' | 'comfortable'>, default: undefined },
        /** Marks the row under the pointer. */
        hover: { type: Boolean, default: false },
        /** Scrolls sideways when the screen is narrower than the table. false for a heading that sticks to the page. */
        scroll: { type: Boolean, default: true },
    },
    setup(props, { slots, attrs }) {
        return () => {
            const { class: incoming, ...rest } = attrs;
            const table = h('table', { ...rest, class: [simpleTableClass(props), incoming], 'data-slot': 'simple-table' }, [
                props.caption?.trim() ? h('caption', { class: 'sr-only' }, props.caption) : null,
                slots.default?.(),
            ]);

            return props.scroll ? h('div', { class: SIMPLE_TABLE_SCROLL_CLASS, 'data-slot': 'simple-table-scroll' }, [table]) : table;
        };
    },
});

/** The headings, in a row of their own. */
export const SimpleTableHead = defineComponent({
    name: 'NeuraSimpleTableHead',
    setup(_, { slots }) {
        return () => h('thead', { 'data-slot': 'simple-table-head' }, [h('tr', slots.default?.())]);
    },
});

/** The rows. Several bodies make groups. */
export const SimpleTableBody = defineComponent({
    name: 'NeuraSimpleTableBody',
    setup(_, { slots }) {
        return () => h('tbody', { 'data-slot': 'simple-table-body' }, slots.default?.());
    },
});

export const SimpleTableRow = defineComponent({
    name: 'NeuraSimpleTableRow',
    setup(_, { slots }) {
        return () => h('tr', { 'data-slot': 'simple-table-row' }, slots.default?.());
    },
});

/** The name of a column, or of a row with `scope="row"`. */
export const SimpleTableHeading = defineComponent({
    name: 'NeuraSimpleTableHeading',
    props: {
        align: { type: String as PropType<Align>, default: undefined },
        scope: { type: String, default: 'col' },
    },
    setup(props, { slots }) {
        return () => h('th', { scope: props.scope, class: simpleTableCellClass(props) || undefined, 'data-slot': 'simple-table-heading' }, slots.default?.());
    },
});

export const SimpleTableCell = defineComponent({
    name: 'NeuraSimpleTableCell',
    props: {
        align: { type: String as PropType<Align>, default: undefined },
        color: { type: String as PropType<'fg' | 'secondary' | 'muted'>, default: undefined },
    },
    setup(props, { slots }) {
        return () => h('td', { class: simpleTableCellClass(props) || undefined, 'data-slot': 'simple-table-cell' }, slots.default?.());
    },
});
