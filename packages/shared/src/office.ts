import en from '@neura-kit/core/lang/en';
import { componentDefault, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import type { Templates } from '../../laravel/resources/js/features/gallery/gallery';
import { steady, type Held } from '../../laravel/resources/js/features/office/held';
import { cx, phpIsNumeric } from './utils';

/**
 * <neura::sheets> and <neura::slides> for the component packages.
 *
 * What is drawn in the box is the kit's own script (packages/laravel/resources/js/features/data/sheets
 * and slides), the same files as on a Blade page, loaded once the box is in the page: an app that shows
 * no spreadsheet does not carry one, and a server draws the empty box. Here is what stands around it,
 * as features/office/alpine.ts does for Blade: the look, the words, the value and the form.
 */

export type OfficeKind = 'sheets' | 'slides';
/** A book or a deck, as it is saved: plain data, to be kept as JSON. */
export type OfficeDocument = Record<string, unknown>;
/** What it can be given: a document, or for a deck its slides alone. */
export type OfficeValue = OfficeDocument | unknown[];
/** The ready-made documents offered: the kit's, none, or a list of the kit's by their id and of your own. */
export type OfficeTemplates = Templates;

/** The cells picked: the sheet's name, the cell that is written in, and every range ("B2:C4"). */
export interface SheetsSelection {
    sheet: string;
    cell: string;
    ranges: string[];
}
/** The slide shown, counted from 0, its id, and the ids of what is picked on it. */
export interface SlidesSelection {
    slide: number;
    id: string;
    items: string[];
}

export interface OfficeOptions {
    words: Record<string, string>;
    editable: boolean;
    title?: string;
    [option: string]: unknown;
}

/** The script's own object, once it is there. */
export interface OfficeEngine extends Held {
    /** The name now: the visitor may have changed it. */
    readonly title: string | null;
    focus(): void;
    openTemplates(): Promise<void>;
}

/** What a page may ask of the component. */
export interface OfficeHandle {
    /** The document as it is now, with what is not told yet. */
    value(): OfficeValue | null;
    /** Tells now what would be told in a moment. */
    flush(): void;
    /** The script behind the component; null until it is loaded. */
    engine(): OfficeEngine | null;
}

/* ---------------------------------------------------------------- the box ---- */

const BOX = 'not-prose relative flex w-full flex-col overflow-hidden border border-edge bg-surface text-fg';

export interface OfficeLookProps {
    /** A length, a number of pixels, or `fill`: all the room the parent has. */
    height?: number | string | null;
    rounded?: string | null;
    shadow?: string | null;
}

export function officeLook(kind: OfficeKind, props: OfficeLookProps, config: NeuraKitStyleConfig): { className: string; height: string | undefined } {
    const or = (value: string | null | undefined, name: string) => value ?? (componentDefault(kind, name, config) as string | null);
    const size = props.height ?? (componentDefault(kind, 'height', config) as string | number | null) ?? (kind === 'sheets' ? '36rem' : '42rem');
    const fill = size === 'fill';

    return {
        className: cx(`nk-office nk-${kind}`, BOX, fill && 'h-full min-h-0', roundedClass(or(props.rounded, 'rounded'), config), shadowClass(or(props.shadow, 'shadow'), config)),
        height: fill ? undefined : phpIsNumeric(size) ? `${size}px` : String(size),
    };
}

/** What prices are written with: what is given, else the config's. */
export const sheetsCurrency = (currency: string | null | undefined, config: NeuraKitStyleConfig): string => String(currency ?? componentDefault('sheets', 'currency', config) ?? '$');

/* -------------------------------------------------------------- the words ---- */

const places = /*#__PURE__*/ new Map<OfficeKind, Array<[key: string, word: string]>>();
const said = /*#__PURE__*/ new WeakMap<(key: string) => string, Map<OfficeKind, Record<string, string>>>();

/** Words::of('office', kind): each word of the two families without its family's name, the document's own winning. */
export function officeWords(kind: OfficeKind, t: (key: string) => string): Record<string, string> {
    const known = said.get(t)?.get(kind);
    if (known) return known;
    if (!places.has(kind)) {
        places.set(kind, ['office', kind].flatMap((family) => Object.keys(en).flatMap((key): Array<[string, string]> => {
            const rest = key.startsWith(family) ? key.slice(family.length) : '';
            return /^[A-Z]/.test(rest) ? [[key, rest[0].toLowerCase() + rest.slice(1)]] : [];
        })));
    }
    const words = Object.fromEntries(places.get(kind)!.map(([key, word]) => [word, t(key)]));
    said.set(t, (said.get(t) ?? new Map<OfficeKind, Record<string, string>>()).set(kind, words));

    return words;
}

/* --------------------------------------------------------------- its life ---- */

type Make = new (host: HTMLElement, value: unknown, options: never) => OfficeEngine;

const ENGINES: Record<OfficeKind, () => Promise<Make>> = {
    sheets: async () => (await import('../../laravel/resources/js/features/data/sheets/view')).Sheets as unknown as Make,
    slides: async () => (await import('../../laravel/resources/js/features/data/slides/view')).Slides as unknown as Make,
};

export interface OfficePage {
    changed(value: OfficeDocument): void;
    selected(detail: unknown): void;
    renamed(title: string): void;
}

/** The app's own object is neither kept nor written in: it may be watched (a Vue proxy), and it is the app's. */
const copied = (value: unknown): unknown => JSON.parse(JSON.stringify(value ?? null));

/** The hidden field that carries the document in a form. */
const fieldOf = (host: HTMLElement) => Array.from(host.children).find((child): child is HTMLInputElement => child.matches('input[data-value]'));

/**
 * The document in its box, from the moment the box is in the page until it leaves it:
 * - another value given by the app is loaded, but not our own change coming back, which would
 *   lose what can be undone;
 * - other options (read-only, a language, a bar shown) draw it again on the same document;
 * - a form sent while the last keystrokes are not told yet has them.
 */
export class OfficeLife {
    private readonly kind: OfficeKind;
    private readonly host: HTMLElement;
    private readonly page: OfficePage;
    private options: OfficeOptions;
    private value: unknown;
    private engine: OfficeEngine | null = null;
    /** The document as both sides know it, and the last one the app gave. */
    private shared: string;
    private given: string;
    private over = false;

    constructor(kind: OfficeKind, host: HTMLElement, value: unknown, options: OfficeOptions, page: OfficePage) {
        this.kind = kind;
        this.host = host;
        this.page = page;
        this.options = options;
        this.value = copied(value);
        this.shared = this.given = steady(this.value);
        this.write();
        document.addEventListener('submit', this.sent, true);
        void ENGINES[kind]().then((Engine) => {
            if (!this.over) this.draw(Engine, this.options.title);
        });
    }

    private draw(Engine: Make, title: string | undefined): void {
        const { host, page } = this;
        // What another life of the box left: its elements, and the state it wrote on it.
        const field = fieldOf(host);
        for (const child of Array.from(host.children)) if (child !== field) child.remove();
        for (const name of ['noStrip', 'noNotes', 'noBar', 'painting', 'picked', 'writing']) delete host.dataset[name];
        this.engine = new Engine(host, this.value, {
            ...this.options,
            title,
            onChange: (value: OfficeDocument) => {
                this.keep(value);
                page.changed(value);
            },
            onSelect: (detail: unknown) => page.selected(detail),
            onTitle: (title: string) => page.renamed(title),
        } as never);
    }

    private keep(value: unknown): void {
        this.value = value ?? null;
        this.shared = steady(this.value);
        this.write();
    }

    /** Into the form's field; asked again when the field is drawn later. */
    write(): void {
        const field = fieldOf(this.host);
        if (field) field.value = JSON.stringify(this.value);
    }

    private sent = (event: Event): void => {
        const field = fieldOf(this.host);
        if (field && field.form === event.target) this.engine?.flush();
    };

    /** The value the app holds. */
    receive(value: unknown): void {
        const text = steady(value ?? null);
        if (text === this.given) return;
        this.given = text;
        if (text === this.shared) return;
        this.keep(copied(value));
        this.engine?.load(this.value);
    }

    configure(options: OfficeOptions): void {
        const before = this.options;
        this.options = options;
        const { engine } = this;
        if (!engine || before === options) return;
        const plain = ({ words, title, ...rest }: OfficeOptions) => steady(rest);
        // A name the visitor gave, told to the app and coming back, is the one shown.
        const renamed = options.title !== before.title && options.title !== engine.title;
        if (before.words === options.words && !renamed && plain(before) === plain(options)) return;
        engine.flush();
        this.value = engine.save();
        engine.destroy();
        this.draw(engine.constructor as Make, renamed ? options.title : (engine.title ?? options.title));
    }

    stop(): void {
        this.over = true;
        document.removeEventListener('submit', this.sent, true);
        // What is not told yet is told: the app keeps the last keystrokes.
        this.engine?.destroy();
        this.engine = null;
    }

    current(): OfficeValue | null {
        return (this.engine ? this.engine.save() : this.value) as OfficeValue | null;
    }

    readonly handle: OfficeHandle = {
        value: () => this.current(),
        flush: () => this.engine?.flush(),
        engine: () => this.engine,
    };
}
