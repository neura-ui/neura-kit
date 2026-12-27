import { forwardRef, type HTMLAttributes, type ReactNode, type TableHTMLAttributes, type TdHTMLAttributes, type ThHTMLAttributes } from 'react';
import { SIMPLE_TABLE_SCROLL_CLASS, simpleTableCellClass, simpleTableClass } from '../../shared/src/classes';
import { cx, filled } from './utils';

/**
 * <neura::simple-table> in React: a table written by hand, row by row. The one that sorts,
 * searches and pages is Table. The classes are the views', in packages/shared/src/classes.ts.
 */

export interface SimpleTableProps extends TableHTMLAttributes<HTMLTableElement> {
    /** What the table holds, for screen readers. */
    caption?: ReactNode;
    /** The height of the rows. */
    density?: 'compact' | 'normal' | 'comfortable';
    /** Marks the row under the pointer. */
    hover?: boolean;
    /** Scrolls sideways when the screen is narrower than the table. false for a heading that sticks to the page. */
    scroll?: boolean;
}

export const SimpleTable = forwardRef<HTMLTableElement, SimpleTableProps>(function SimpleTable({ caption, density, hover, scroll = true, className, children, ...rest }, ref) {
    const table = (
        <table {...rest} ref={ref} className={cx(simpleTableClass({ density, hover }), className)} data-slot="simple-table">
            {filled(caption) && <caption className="sr-only">{caption}</caption>}
            {children}
        </table>
    );

    return scroll ? (
        <div className={SIMPLE_TABLE_SCROLL_CLASS} data-slot="simple-table-scroll">
            {table}
        </div>
    ) : (
        table
    );
});

/** The headings, in a row of their own. */
export const SimpleTableHead = forwardRef<HTMLTableSectionElement, HTMLAttributes<HTMLTableSectionElement>>(function SimpleTableHead({ children, ...rest }, ref) {
    return (
        <thead {...rest} ref={ref} data-slot="simple-table-head">
            <tr>{children}</tr>
        </thead>
    );
});

/** The rows. Several bodies make groups. */
export const SimpleTableBody = forwardRef<HTMLTableSectionElement, HTMLAttributes<HTMLTableSectionElement>>(function SimpleTableBody(props, ref) {
    return <tbody {...props} ref={ref} data-slot="simple-table-body" />;
});

export const SimpleTableRow = forwardRef<HTMLTableRowElement, HTMLAttributes<HTMLTableRowElement>>(function SimpleTableRow(props, ref) {
    return <tr {...props} ref={ref} data-slot="simple-table-row" />;
});

export interface SimpleTableHeadingProps extends Omit<ThHTMLAttributes<HTMLTableCellElement>, 'align'> {
    align?: 'left' | 'center' | 'right';
}

/** The name of a column, or of a row with `scope="row"`. */
export const SimpleTableHeading = forwardRef<HTMLTableCellElement, SimpleTableHeadingProps>(function SimpleTableHeading({ align, scope = 'col', className, ...rest }, ref) {
    return <th {...rest} ref={ref} scope={scope} className={cx(simpleTableCellClass({ align }), className) || undefined} data-slot="simple-table-heading" />;
});

export interface SimpleTableCellProps extends Omit<TdHTMLAttributes<HTMLTableCellElement>, 'align' | 'color'> {
    align?: 'left' | 'center' | 'right';
    color?: 'fg' | 'secondary' | 'muted';
}

export const SimpleTableCell = forwardRef<HTMLTableCellElement, SimpleTableCellProps>(function SimpleTableCell({ align, color, className, ...rest }, ref) {
    return <td {...rest} ref={ref} className={cx(simpleTableCellClass({ align, color }), className) || undefined} data-slot="simple-table-cell" />;
});
