import { componentDefault, input as inputPack, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { cx, own } from './utils';

/**
 * <neura::input> and <neura::textarea>: their classes, and what their buttons and their
 * height do, for the component packages. Every class is written out in full, so Tailwind
 * finds it in each package's dist.
 */

// packages/laravel/resources/views/neura/input/index.blade.php
const INPUT_CORNERS =
    '[&:has([data-slot=input-prefix])_input]:rounded-l-none [&:has([data-slot=input-suffix])_input]:rounded-r-none [&:has([data-slot=input-prefix]):has([data-slot=input-suffix])_input]:rounded-none';

/** The grid that lays the field, its left icon and its buttons over each other. */
export const INPUT_GRID_CLASS = [
    'w-full grid isolate',
    '[&:not(:has([data-slot=left-icon]))>[data-slot=input-actions]]:col-start-2',
    '[&:has([data-slot=left-icon])>[data-slot=input-actions]]:col-start-3',
    '[&>[data-slot=input-actions]]:row-start-1',
    '[&>[data-slot=input-actions]]:place-self-center',
    '[&>[data-slot=input-actions]]:z-10',
    '[&>[data-slot=control]]:col-start-1',
    '[&>[data-slot=control]]:row-start-1',
    '[&>[data-slot=control]]:col-span-3',
    '[&:has([data-slot=left-icon])>[data-slot=left-icon]]:col-start-1',
    '[&:has([data-slot=left-icon])>[data-slot=left-icon]]:row-start-1',
    '[&:has([data-slot=left-icon])>[data-slot=left-icon]]:place-self-center',
    '[&:has([data-slot=left-icon])>[data-slot=left-icon]]:!z-20',
    '[&:has([data-slot=left-icon])>[data-slot=control]]:pl-[2.2rem]',
    '[&:has([data-slot=input-actions]):has([data-slot=input-option])>[data-slot=control]]:pr-[1.9rem]',
    '[&:has([data-slot=input-actions]):has([data-slot=input-option]+[data-slot=input-option])>[data-slot=control]]:pr-[3.8rem]',
    '[&:has([data-slot=input-actions]):has([data-slot=input-option]+[data-slot=input-option]+[data-slot=input-option])>[data-slot=control]]:pr-[5.7rem]',
    '[&:has([data-slot=input-actions]):has([data-slot=input-option]+[data-slot=input-option]+[data-slot=input-option]+[data-slot=input-option])>[data-slot=control]]:pr-[7.6rem]',
].join(' ');

export const INPUT_ACTIONS_CLASS = 'flex items-center justify-center h-full mr-1';
export const INPUT_LEFT_ICON_CLASS = 'text-fg-muted! size-[1.15rem]!';
export const INPUT_RIGHT_ICON_CLASS = 'text-fg-muted!';

// packages/laravel/resources/views/neura/input/options/button.blade.php
export const INPUT_OPTION_CLASS =
    'mx-0.5 flex  cursor-pointer [&_[data-slot=icon]]:!text-neutral-500 dark:[&_[data-slot=icon]]:!text-neutral-500 hover:dark:[&_[data-slot=icon]]:!text-neutral-400 [&_[data-slot=icon]]:transition';

// packages/laravel/resources/views/neura/input/options/copyable.blade.php and revealable.blade.php
export const COPIED_ICON_CLASS = 'hidden [[data-slot-copied]>&]:inline-flex';
export const COPY_ICON_CLASS = 'inline-flex [[data-slot-copied]>&]:hidden';
export const REVEALED_ICON_CLASS = 'hidden [[data-slot-revealed]>&]:inline-flex';
export const REVEAL_ICON_CLASS = 'inline-flex [[data-slot-revealed]>&]:hidden';

export interface InputStyle {
    size?: string;
    rounded?: string;
    shadow?: string;
    invalid?: boolean;
}

/**
 * The input's classes and its grid: `icons` counts the buttons and the right icon, as the
 * view's $iconCount does; `leftIcon` adds the grid's first column. `type` and `clearable` tell
 * whether the field would show two clear buttons.
 */
export function inputModel(props: InputStyle & { icons: number; leftIcon: boolean; type?: string; clearable?: boolean }, config: NeuraKitStyleConfig = {}) {
    const read = (name: string) => componentDefault('input', name, config) as string | null;
    const size = props.size ?? read('size');
    const rounded = roundedClass(props.rounded ?? read('rounded'), config);
    const colors = inputPack.color.base;
    const sizes = inputPack.size as Record<string, string>;
    const invalid = !!props.invalid;
    const columns = props.leftIcon
        ? '2.3rem 1fr calc(var(--icon-width) * var(--icon-count))'
        : '1fr calc(var(--icon-width) * var(--icon-count))';

    return {
        wrapper: cx('isolate', 'relative flex items-stretch w-full disabled:shadow-none transition-colors duration-fast ease-standard', rounded, INPUT_CORNERS),
        control: cx(
            'z-10',
            'inline-block border w-full text-fg disabled:text-fg-muted placeholder-neutral-400 disabled:placeholder-neutral-400/70 dark:placeholder-neutral-500 dark:disabled:placeholder-neutral-600',
            'bg-surface disabled:bg-neutral-50 dark:disabled:bg-neutral-900/60',
            'disabled:cursor-not-allowed transition-colors duration-fast ease-standard',
            shadowClass(props.shadow ?? read('shadow'), config),
            'disabled:shadow-none',
            rounded,
            'focus:ring-offset-0 focus:outline-none',
            !invalid && colors.border,
            !invalid && colors.focus,
            invalid && colors.invalid,
            own(sizes, size || 'md', sizes.md),
            // Chrome and Safari give a search field a clear button of their own: two, with the kit's.
            props.clearable && props.type === 'search' && '[&::-webkit-search-cancel-button]:hidden',
        ),
        // packages/laravel/resources/views/neura/input/extra-slot.blade.php: the configured shadow, not the input's.
        extra: cx(
            'flex items-center px-3 bg-surface border border-primary-200 dark:border-primary-900 text-fg-secondary data-[slot=input-prefix]:rounded-l-box data-[slot=input-suffix]:rounded-r-box data-[slot=input-prefix]:border-r-0 data-[slot=input-suffix]:border-l-0',
            shadowClass(read('shadow'), config),
        ),
        icons: props.icons,
        columns,
    };
}

/** What the clear, copy and reveal buttons find: the field beside them. */
const fieldOf = (button: Element) => button.closest('[data-slot=input-actions]')?.parentElement?.querySelector<HTMLInputElement>('input[data-control-id=input]') ?? null;

/**
 * The clear button: the field emptied as typing would empty it, so a controlled field's
 * handler and a v-model hear it. A disabled or read-only field is left as it is (Blade's
 * empties it too).
 */
export function clearField(button: Element): void {
    const input = fieldOf(button);
    if (!input || input.disabled || input.readOnly) return;
    const window = input.ownerDocument.defaultView!;
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')!.set!.call(input, '');
    input.dispatchEvent(new window.Event('input', { bubbles: true }));
}

/** $dispatch(): a bubbling event, as the view sends it. */
function send(el: Element, name: string, detail: unknown) {
    const window = el.ownerDocument.defaultView!;
    el.dispatchEvent(new window.CustomEvent(name, { detail, bubbles: true, composed: true, cancelable: true }));
}

/**
 * The copy button: the field's value to the clipboard, then `clipboard:copied` from the
 * button, as the view dispatches it, or `clipboard:error`. True once copied. Blade's shows
 * "Copied!" even when the copy failed (window.Clipboard.copy answers false, it does not
 * throw); here it shows only after a copy.
 */
export async function copyField(button: Element): Promise<boolean> {
    const input = fieldOf(button);
    const value = input?.value;
    if (!value) return false;
    let failure = 'The text could not be copied';
    try {
        if (await copyText(value, button)) {
            send(button, 'clipboard:copied', { value });
            return true;
        }
    } catch (error) {
        failure = error instanceof Error ? error.message : String(error);
    }
    send(button, 'clipboard:error', { error: failure });

    return false;
}

/**
 * Text to the clipboard: the page's window.Clipboard.copy when the kit's script is there
 * (packages/laravel/resources/js/features/system/clipboard.ts, which Blade's button calls), else the
 * Clipboard API, else a selected textarea and execCommand('copy'), inside an open modal
 * dialog when there is one (focus stays in its trap).
 */
export async function copyText(text: string, near: Element): Promise<boolean> {
    const window = near.ownerDocument.defaultView as (Window & { Clipboard?: { copy?: (text: string) => Promise<boolean> } }) | null;
    if (!window) return false;
    if (typeof window.Clipboard?.copy === 'function') return !!(await window.Clipboard.copy(text));
    try {
        if (window.navigator.clipboard?.writeText) {
            await window.navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        // Not allowed here: the older way below.
    }
    const document = near.ownerDocument;
    const dialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
    const container = dialogs.length ? dialogs[dialogs.length - 1] : document.body;
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none';
    container.appendChild(area);
    const before = document.activeElement as HTMLElement | null;
    let done = false;
    try {
        area.focus({ preventScroll: true });
        area.select();
        done = typeof document.execCommand === 'function' && document.execCommand('copy');
    } catch {
        done = false;
    }
    area.remove();
    before?.focus?.({ preventScroll: true });

    return done;
}

// packages/laravel/resources/views/neura/textarea/index.blade.php
const RESIZE: Record<string, string> = { none: 'resize-none', both: 'resize', horizontal: 'resize-x', vertical: 'resize-y' };

/** The textarea's classes; an unknown `resize` is vertical (Blade's match() throws). */
export function textareaClass(props: { invalid?: boolean; resize?: string }, config: NeuraKitStyleConfig = {}): string {
    const read = (name: string) => componentDefault('textarea', name, config) as string | null;
    const colors = inputPack.color.base;
    const invalid = !!props.invalid;

    return cx(
        'inline-block px-3 py-2 w-full text-sm text-fg disabled:text-fg-muted placeholder-neutral-400 disabled:placeholder-neutral-400/70 dark:placeholder-neutral-500 dark:disabled:placeholder-neutral-600',
        'bg-surface disabled:bg-neutral-50 dark:disabled:bg-neutral-900',
        'disabled:cursor-not-allowed transition-colors duration-fast ease-standard',
        shadowClass(read('shadow'), config),
        'disabled:shadow-none border',
        roundedClass(read('rounded'), config),
        'focus:ring-offset-0 focus:outline-none',
        !invalid && colors.border,
        !invalid && colors.focus,
        invalid && colors.invalid,
        own(RESIZE, props.resize ?? 'vertical', 'resize-y'),
    );
}

/** The height the view starts from: 1.5rem a row and 0.75rem, as "5.25rem". */
export const textareaStart = (rows: number | string | undefined) => `${(Number(rows ?? 3) || 0) * 1.5 + 0.75}rem`;

/**
 * resize(): the textarea as tall as its text. The view compares the text's height in px to
 * its starting height in rem (5.25 for three rows), so the starting height applies only to a
 * textarea that is not laid out; kept, as the textarea looks so in Blade.
 */
export function fitTextarea(el: HTMLTextAreaElement, rows: number | string | undefined): void {
    const start = textareaStart(rows);
    el.style.height = 'auto';
    const height = el.scrollHeight;
    el.style.height = height < parseFloat(start) ? start : `${height}px`;
}

/**
 * When the view fits its textarea: once it first shows (x-intersect.once), as it is typed
 * in and on a window resize. A value set from code fits it too, which Blade's misses.
 * Returns the cleanup.
 */
export function followTextarea(el: HTMLTextAreaElement, fit: () => void): () => void {
    const window = el.ownerDocument.defaultView!;
    let observer: IntersectionObserver | null = null;
    if (typeof window.IntersectionObserver === 'function') {
        observer = new window.IntersectionObserver((entries) => {
            if (!entries.some((entry) => entry.isIntersecting)) return;
            observer?.disconnect();
            observer = null;
            fit();
        });
        observer.observe(el);
    }
    window.addEventListener('resize', fit);

    return () => {
        observer?.disconnect();
        window.removeEventListener('resize', fit);
    };
}
