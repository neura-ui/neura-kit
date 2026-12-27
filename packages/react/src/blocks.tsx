import { forwardRef, type AnchorHTMLAttributes, type CSSProperties, type FormHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react';
import {
    BRAND_INITIAL_CLASS,
    BRAND_NAME_CLASS,
    boxClass,
    brandClass,
    brandInitial,
    brandLogoAlt,
    colAttributes,
    elementTag,
    formMethod,
    gridClass,
    gridTemplate,
    stackClass,
    type BoxOptions,
    type ColOptions,
    type GridOptions,
    type StackOptions,
} from '../../shared/src/classes';
import { cx, filled, type ElementProps } from './utils';

/**
 * The building blocks: <neura::box>, <neura::stack>, <neura::grid>, <neura::col>,
 * <neura::form> and <neura::brand> in React, with the views' classes
 * (packages/shared/src/classes.ts).
 */

export interface BoxProps extends HTMLAttributes<HTMLDivElement>, BoxOptions, ElementProps {}

export const Box = forwardRef<HTMLDivElement, BoxProps>(function Box({ as, padding, variant, width, gap, display, direction, position, rounded, className, ...rest }, ref) {
    const Tag = elementTag(as) as 'div';

    return <Tag {...rest} ref={ref} className={cx(boxClass({ padding, variant, width, gap, display, direction, position, rounded }, className), className)} data-slot="box" />;
});

export interface StackProps extends HTMLAttributes<HTMLDivElement>, StackOptions, ElementProps {}

/** A class passed here wins over the matching prop, as in Blade: `gap-…` drops `gap`, and so on. */
export const Stack = forwardRef<HTMLDivElement, StackProps>(function Stack({ as, align, direction, gap, justify, padding, margin, rounded, display, position, width, className, ...rest }, ref) {
    const Tag = elementTag(as) as 'div';
    const own = stackClass({ align, direction, gap, justify, padding, margin, rounded, display, position, width }, className ?? '');

    return <Tag {...rest} ref={ref} className={cx(own, className)} data-slot="stack" />;
});

/** `xxl` is Blade's `2xl`. A list of tracks (`cols="200px 1fr"`, with brackets or `repeat`) goes in the style. */
export interface GridProps extends HTMLAttributes<HTMLDivElement>, GridOptions, ElementProps {}

export const Grid = forwardRef<HTMLDivElement, GridProps>(function Grid({ as, cols, gap, responsive, align, justify, colStart, colEnd, sm, md, lg, xl, xxl, className, style, ...rest }, ref) {
    const Tag = elementTag(as) as 'div';
    const gridTemplateColumns = gridTemplate(cols, responsive);

    return (
        <Tag
            {...rest}
            ref={ref}
            className={cx(gridClass({ cols, gap, responsive, align, justify, colStart, colEnd, sm, md, lg, xl, xxl }, className), className)}
            style={gridTemplateColumns ? { gridTemplateColumns, ...style } : style}
            data-slot="grid"
        />
    );
});

/** Where it sits in a `Grid`: `span`, `start`, `end`, and a span per breakpoint. `xxl` is Blade's `2xl`. */
export interface ColProps extends HTMLAttributes<HTMLDivElement>, ColOptions {}

export const Col = forwardRef<HTMLDivElement, ColProps>(function Col({ span, start, end, responsive, sm, md, lg, xl, xxl, rowSpan, rowStart, rowEnd, className, style, ...rest }, ref) {
    const { className: own, data, style: place } = colAttributes({ span, start, end, responsive, sm, md, lg, xl, xxl, rowSpan, rowStart, rowEnd });

    return <div {...rest} ref={ref} className={cx(own, className)} style={{ ...place, ...style } as CSSProperties} {...data} data-slot="col" />;
});

export interface FormProps extends Omit<FormHTMLAttributes<HTMLFormElement>, 'method'> {
    /** GET, POST, or PUT, PATCH and DELETE, sent as POST with a `_method` field (Laravel's method spoofing). */
    method?: string;
    /** The spacing class between the fields. */
    spacing?: string;
    /**
     * The `_token` field Blade's @csrf fills from the session: the token (Laravel's
     * csrf-token meta, say), or false for no field. Empty by default, as Blade without a session.
     */
    csrf?: string | false;
}

export const Form = forwardRef<HTMLFormElement, FormProps>(function Form({ method = 'POST', action, spacing = 'space-y-6', csrf = '', className, children, ...rest }, ref) {
    const sent = formMethod(method);

    return (
        <form {...(action ? { action } : {})} method={sent.method} {...rest} ref={ref} className={cx(spacing, className)}>
            {sent.method !== 'GET' && csrf !== false ? <input type="hidden" name="_token" value={csrf} autoComplete="off" /> : null}
            {sent.spoofed ? <input type="hidden" name="_method" value={method} /> : null}
            {children}
        </form>
    );
});

export interface BrandProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
    /** An image address (drawn with the view's classes and yours), or the logo itself. */
    logo?: ReactNode;
    /** The logo in light mode, in place of `logo`. */
    logoLight?: ReactNode;
    /** The logo in dark mode, in place of `logo`. */
    logoDark?: ReactNode;
    name?: ReactNode;
    /** The image's alt, before " Logo"; without one, the image is silent beside a name. */
    alt?: string;
    align?: 'left' | 'center' | 'right';
}

/** Your class goes on the link and on each logo image, as in Blade. */
export const Brand = forwardRef<HTMLAnchorElement, BrandProps>(function Brand({ href = '#', target = '_self', logo, logoLight, logoDark, name, alt = '', align = 'left', className, ...rest }, ref) {
    const draw = (source: ReactNode) => (typeof source === 'string' ? <img src={source} alt={brandLogoAlt(alt, Boolean(name))} className={cx('h-8 w-auto', className)} /> : filled(source) ? source : null);
    const light = logoLight ?? logo;
    const dark = logoDark ?? logo;
    const any = Boolean(logo || logoLight || logoDark);

    return (
        <a href={href} target={target} {...rest} ref={ref} className={cx(brandClass(align), className)}>
            {any ? (
                <div className="shrink-0">
                    {logoLight || logo ? <div className="dark:hidden">{draw(light)}</div> : null}
                    {logoDark || logo ? <div className="hidden dark:block">{draw(dark)}</div> : null}
                </div>
            ) : null}
            {!any && typeof name === 'string' && name ? (
                <span data-slot="brand-initial" aria-hidden="true" className={BRAND_INITIAL_CLASS}>
                    {brandInitial(name)}
                </span>
            ) : null}
            {name ? (
                <div data-slot="brand-name" className={BRAND_NAME_CLASS}>
                    {name}
                </div>
            ) : null}
        </a>
    );
});
