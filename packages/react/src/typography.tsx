import { forwardRef, type AnchorHTMLAttributes, type HTMLAttributes } from 'react';
import { linkClasses } from '@neura-kit/tokens';
import { headingClass, headingTag, kbdClass, textClass } from '../../shared/src/classes';
import { useNeuraKit } from './provider';
import { cx } from './utils';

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

export interface TextProps extends HTMLAttributes<HTMLDivElement> {
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | (string & {});
    align?: 'left' | 'center' | 'right' | 'justify';
}

export const Text = forwardRef<HTMLDivElement, TextProps>(function Text({ size, align, className, ...rest }, ref) {
    return <div {...rest} ref={ref} className={cx(textClass('text', size, align), className)} data-slot="text" />;
});

export const Description = forwardRef<HTMLDivElement, TextProps>(function Description({ size, align, className, ...rest }, ref) {
    return <div {...rest} ref={ref} className={cx(textClass('description', size, align), className)} data-slot="description" />;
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
