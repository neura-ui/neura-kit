import { forwardRef, type AnchorHTMLAttributes, type HTMLAttributes } from 'react';
import { linkClasses } from '@neura-kit/tokens';
import { elementTag, headingClass, headingTag, kbdClass, textClass } from '../../shared/src/classes';
import { useNeuraKit } from './provider';
import { cx, type ElementProps } from './utils';

/**
 * The text components: <neura::heading>, <neura::text>, <neura::description>, <neura::kbd>
 * and <neura::link> in React. The classes are the views', in packages/shared/src/classes.ts
 * and, for the link, linkClasses() in @neura-kit/tokens.
 */

export interface HeadingProps extends HTMLAttributes<HTMLHeadingElement> {
    /** h1 to h6; anything else is an h2. */
    level?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | (string & {});
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl' | '7xl' | '8xl' | (string & {});
    align?: 'left' | 'center' | 'right';
}

export const Heading = forwardRef<HTMLHeadingElement, HeadingProps>(function Heading({ level, size, align, className, ...rest }, ref) {
    const Tag = headingTag(level);

    return <Tag {...rest} ref={ref} className={cx(headingClass(size, align), className)} data-slot="heading" />;
});

/**
 * A paragraph has a size and a colour of its own. With `as`, any other element (a span, a dt, a li)
 * is a part of the text around it, and looks like it until `size` or `color` say otherwise.
 */
export interface TextProps extends Omit<HTMLAttributes<HTMLDivElement>, 'color'>, ElementProps {
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | 'inherit' | (string & {});
    color?: 'default' | 'fg' | 'secondary' | 'muted' | 'inherit';
    align?: 'left' | 'center' | 'right' | 'justify';
}

export const Text = forwardRef<HTMLDivElement, TextProps>(function Text({ as, size, align, color, className, ...rest }, ref) {
    const Tag = elementTag(as) as 'div';

    return <Tag {...rest} ref={ref} className={cx(textClass('text', { as, size, align, color }), className)} data-slot="text" />;
});

export const Description = forwardRef<HTMLDivElement, TextProps>(function Description({ as, size, align, color, className, ...rest }, ref) {
    const Tag = elementTag(as) as 'div';

    return <Tag {...rest} ref={ref} className={cx(textClass('description', { as, size, align, color }), className)} data-slot="description" />;
});

export interface KbdProps extends HTMLAttributes<HTMLElement> {
    variant?: 'default' | 'primary';
    size?: 'xs' | 'sm' | 'md' | 'lg';
}

export const Kbd = forwardRef<HTMLElement, KbdProps>(function Kbd({ variant, size, className, ...rest }, ref) {
    return <kbd {...rest} ref={ref} className={cx(kbdClass(variant, size), className)} />;
});

export interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
    /** default, ghost or soft. */
    variant?: string;
    /** The primary colour; false for the neutral one. Defaults to the config's. */
    primary?: boolean;
    /** target="_blank" with rel="noopener noreferrer". */
    openInNewTab?: boolean;
}

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link({ variant, primary, openInNewTab = false, className, ...rest }, ref) {
    const { config } = useNeuraKit();
    const external = openInNewTab ? { target: '_blank', rel: 'noopener noreferrer' } : {};

    return <a {...rest} {...external} ref={ref} className={cx(linkClasses({ variant, primary }, config), className)} data-slot="link" />;
});
