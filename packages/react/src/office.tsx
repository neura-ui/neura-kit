import { forwardRef, useImperativeHandle, useMemo, useRef, type HTMLAttributes, type Ref } from 'react';
import {
    officeLook,
    officeWords,
    OfficeLife,
    sheetsCurrency,
    type OfficeDocument,
    type OfficeHandle,
    type OfficeKind,
    type OfficeLookProps,
    type OfficeOptions,
    type OfficeTemplates,
    type OfficeValue,
    type SheetsSelection,
    type SlidesSelection,
} from '../../shared/src/office';
import { useNeuraKit } from './provider';
import { cx, useIsomorphicLayoutEffect } from './utils';

/**
 * <neura::sheets> and <neura::slides> in React: a spreadsheet, and a deck of slides. They run the
 * Blade page's own scripts, loaded when the box is in the page; see packages/shared/src/office.ts.
 */

interface OfficeProps<Selection> extends OfficeLookProps, Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'title' | 'defaultValue' | 'children' | 'dangerouslySetInnerHTML'> {
    /** What it holds, as `onChange` gives it. */
    value?: OfficeValue | null;
    defaultValue?: OfficeValue | null;
    /** The whole document, a moment after each change (`debounce`). */
    onChange?: (value: OfficeDocument) => void;
    onSelectionChange?: (selection: Selection) => void;
    /** Another name, given by the visitor. */
    onTitleChange?: (title: string) => void;
    /** A hidden field holding the document as JSON, for a form. */
    name?: string;
    /** Written over the menus, and the name of the files taken from it. */
    title?: string;
    /** For screen readers, when there is no title. */
    label?: string;
    menubar?: boolean;
    toolbar?: boolean;
    /** The ready-made documents offered: all (the default), none, or a list of ids and of your own. */
    templates?: OfficeTemplates;
    readOnly?: boolean;
    /** The language of the numbers, the dates and the ready-made documents: the provider's by default. */
    locale?: string;
    /** How long after the last change `onChange` hears of it, in milliseconds: 300 by default. */
    debounce?: number;
}

export interface SheetsProps extends OfficeProps<SheetsSelection> {
    /** The line where the cell is written, over the grid. */
    formulaBar?: boolean;
    /** The sheets' tabs, under the grid. */
    tabs?: boolean;
    /** The sign prices are written with: the config's by default. */
    currency?: string;
}

export interface SlidesProps extends OfficeProps<SlidesSelection> {
    /** The small slides at the side. */
    strip?: boolean;
    /** What the speaker says, under the slide. */
    notes?: boolean;
}

const plain = (locale: string) => locale.replace('_', '-');

function useOffice(kind: OfficeKind, given: OfficeProps<never>, own: Record<string, unknown>, ref: Ref<OfficeHandle>, attributes: HTMLAttributes<HTMLDivElement> = {}) {
    const { value, defaultValue, onChange, onSelectionChange, onTitleChange, name, title, label, height, menubar = true, toolbar = true, templates = true, readOnly = false, locale, debounce = 300, rounded, shadow, className, style, ...rest } = given;
    const kit = useNeuraKit();
    const look = officeLook(kind, { height, rounded, shadow }, kit.config);
    const words = useMemo(() => officeWords(kind, kit.t), [kind, kit.t]);
    const options: OfficeOptions = { words, editable: !readOnly, menubar, toolbar, templates, locale: plain(locale ?? kit.locale), title, label, debounce, ...own };
    const held = value !== undefined;

    const box = useRef<HTMLDivElement | null>(null);
    const life = useRef<OfficeLife | null>(null);
    // What it held when its effects were last undone (a hidden <Activity>, a fast refresh): it goes on from there.
    const kept = useRef<OfficeValue | null>(undefined);
    const now = useRef({ held, value: held ? value : defaultValue, options, onChange, onSelectionChange, onTitleChange });
    now.current = { held, value: held ? value : defaultValue, options, onChange, onSelectionChange, onTitleChange };

    useIsomorphicLayoutEffect(() => {
        const made = (life.current = new OfficeLife(kind, box.current!, now.current.held || kept.current === undefined ? now.current.value : kept.current, now.current.options, {
            changed: (next) => now.current.onChange?.(next),
            selected: (selection) => now.current.onSelectionChange?.(selection as never),
            renamed: (next) => now.current.onTitleChange?.(next),
        }));

        return () => {
            made.stop();
            kept.current = made.current();
            life.current = null;
        };
    }, [kind]);
    useIsomorphicLayoutEffect(() => {
        if (held) life.current?.receive(value);
    }, [held, value]);
    useIsomorphicLayoutEffect(() => life.current?.configure(options));
    useIsomorphicLayoutEffect(() => life.current?.write(), [name]);
    useImperativeHandle(
        ref,
        () => ({
            value: () => (life.current ? life.current.current() : (now.current.value ?? null)),
            flush: () => life.current?.handle.flush(),
            engine: () => life.current?.handle.engine() ?? null,
        }),
        [],
    );

    return (
        <div {...attributes} {...rest} ref={box} className={cx(look.className, className)} style={look.height === undefined ? style : { height: look.height, ...style }} data-slot={kind}>
            {name ? <input type="hidden" name={name} data-value="" /> : null}
        </div>
    );
}

export const Sheets = forwardRef<OfficeHandle, SheetsProps>(function Sheets({ formulaBar = true, tabs = true, currency, ...props }, ref) {
    const { config } = useNeuraKit();

    return useOffice('sheets', props as OfficeProps<never>, { formulaBar, tabs, currency: sheetsCurrency(currency, config) }, ref);
});

export const Slides = forwardRef<OfficeHandle, SlidesProps>(function Slides({ strip = true, notes = true, ...props }, ref) {
    const { t } = useNeuraKit();

    return useOffice('slides', props as OfficeProps<never>, { strip, notes }, ref, { role: 'region', 'aria-label': props.label ?? props.title ?? t('slidesTitle') });
});
