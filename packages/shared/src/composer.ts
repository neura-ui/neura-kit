import { componentDefault, input as inputPack, roundedClass, shadowClass, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { cx, phpFloatText, phpInt, phpTruthy } from './utils';

/**
 * <neura::composer> (packages/laravel/resources/views/neura/composer/index.blade.php): what the view works out
 * in PHP, and its inline Alpine (x-data and x-init), step for step, for the component packages.
 */

export interface ComposerProps {
    placeholder?: string | null;
    name?: string | null;
    id?: string | null;
    rows?: number | string;
    maxRows?: number | string;
    inline?: unknown;
    autofocus?: unknown;
    disabled?: unknown;
    submitOnEnter?: unknown;
}

/** Which of the view's slots were given (isset($header) and the rest). */
export interface ComposerSlots {
    header: boolean;
    tools: boolean;
    submit: boolean;
    actions: boolean;
}

/** PHP's filter_var($value, FILTER_VALIDATE_BOOLEAN): "1", "true", "on" and "yes" are on, the rest off. */
export function phpBoolean(value: unknown): boolean {
    if (value === true) return true;
    if (value === false || value === null || value === undefined) return false;
    if (typeof value === 'number') return value === 1;
    return ['1', 'true', 'on', 'yes'].includes(String(value).trim().toLowerCase());
}

const TOOL_SLOT = /*#__PURE__*/ cx(
    'flex items-center gap-0.5',
    '[&_[data-nk-emoji-picker]]:shrink-0',
    '[&_button]:size-8 [&_button]:shrink-0 [&_button]:rounded-lg',
    '[&_button]:text-fg-muted [&_button]:hover:text-fg [&_button]:hover:bg-hover',
    '[&_button]:transition-colors [&_button]:duration-fast',
    '[&_button]:focus-visible:outline-none [&_button]:focus-visible:ring-2 [&_button]:focus-visible:ring-primary/25',
);
const SUBMIT_SLOT = /*#__PURE__*/ cx('flex items-center', '[&_button:disabled]:opacity-40 [&_button:disabled]:grayscale');

export const COMPOSER_TOOLBAR = 'flex shrink-0 items-center gap-1.5 pr-0.5 pb-0.5';
export const COMPOSER_FOOTER = 'flex items-center justify-between gap-3 px-2.5 pb-2.5 pt-0.5 sm:px-3 sm:pb-3';
export const COMPOSER_HEADER = 'border-b border-separator px-3.5 py-2.5';
export const COMPOSER_END = 'flex shrink-0 items-center gap-2';
export const COMPOSER_ACTIONS = 'flex w-full items-center justify-between gap-2';
export const COMPOSER_HINT = 'hidden select-none text-mini leading-none text-fg-disabled sm:block';

/** The view's settings: classes, the textarea's attributes and what its script reads. */
export function composerSettings(props: ComposerProps, slots: ComposerSlots, config: NeuraKitStyleConfig = {}) {
    const disabled = phpTruthy(props.disabled ?? false);
    const inline = phpTruthy(props.inline ?? false);
    const rows = props.rows ?? 1;
    const structured = slots.tools || slots.submit;
    const toolbar = structured || slots.actions;

    return {
        rootClass: cx(
            'group/composer relative flex w-full flex-col',
            'bg-surface',
            'border',
            inputPack.color.base.border,
            roundedClass(componentDefault('composer', 'rounded', config) as string | null, config),
            shadowClass(componentDefault('composer', 'shadow', config) as string | null, config),
            'transition-colors duration-fast ease-standard',
            'outline-none ring-offset-0',
            'focus-within:border-primary-500 focus-within:ring-2 focus-within:ring-primary-500/25',
            'dark:focus-within:border-primary-400 dark:focus-within:ring-primary-400/25',
            disabled ? 'pointer-events-none cursor-not-allowed opacity-60' : null,
        ),
        bodyClass: cx('flex min-w-0', !inline && 'flex-col', inline && 'flex-row items-end gap-2 px-2 py-2'),
        fieldClass: cx('relative min-w-0', !inline && 'w-full', inline && 'flex-1'),
        textareaClass: cx(
            'block w-full resize-none overflow-y-auto bg-transparent',
            'border-0 text-lead leading-6 text-fg',
            'placeholder:text-fg-muted',
            'outline-none focus:outline-none focus:ring-0',
            'disabled:cursor-not-allowed',
            'max-h-72',
            inline ? 'px-2.5 py-2' : 'px-4 pt-3.5 pb-2',
        ),
        toolClass: TOOL_SLOT,
        submitClass: SUBMIT_SLOT,
        // `{{ $placeholder }}` and `rows="{{ $rows }}"`: as given.
        placeholder: props.placeholder === undefined ? 'Type a message…' : (props.placeholder ?? ''),
        rows: String(rows),
        minHeight: `${phpFloatText(Math.max(1, phpInt(rows)) * 1.5)}rem`,
        // @if($id), @if($name): "0" is off too.
        id: phpTruthy(props.id) ? String(props.id) : null,
        name: phpTruthy(props.name) ? String(props.name) : null,
        autofocus: phpTruthy(props.autofocus ?? false),
        disabled,
        inline,
        structured,
        toolbar,
        engine: { maxRows: phpInt(props.maxRows ?? 8), submitOnEnter: phpBoolean(props.submitOnEnter ?? true) },
    };
}

export interface ComposerHost {
    textarea(): HTMLTextAreaElement | null;
    /** The text was sent (composer-submit). */
    submit(): void;
    /** The state changed: draw again. */
    notify(): void;
    /** Alpine's $nextTick: once the state is drawn, a task later. */
    afterDraw(fn: () => void): void;
}

/** The view's x-data and x-init: the textarea as tall as its text up to `maxRows` lines, Enter to send. */
export function createComposer(initial: { maxRows: number; submitOnEnter: boolean }, host: ComposerHost) {
    const state = { empty: true };
    let { maxRows, submitOnEnter } = initial;
    let lineHeight = 24;
    let alive = false;
    let life = 0;
    const later = (fn: () => void) => {
        const at = life;
        return () => {
            if (alive && at === life) fn();
        };
    };

    function resize() {
        const el = host.textarea();
        if (!el) return;
        el.style.height = 'auto';
        const max = maxRows * lineHeight;
        el.style.height = Math.min(el.scrollHeight, max) + 'px';
        const empty = !(el.value || '').trim();
        if (empty !== state.empty) {
            state.empty = empty;
            if (alive) host.notify();
        }
    }

    return {
        state,
        attach() {
            alive = true;
            host.afterDraw(
                later(() => {
                    const el = host.textarea();
                    if (!el) return;
                    const styles = window.getComputedStyle(el);
                    const lh = parseFloat(styles.lineHeight);
                    if (!Number.isNaN(lh)) lineHeight = lh;
                    resize();
                }),
            );
        },
        destroy() {
            alive = false;
            life += 1;
        },
        /** New props, which the view reads once: taken as they come. */
        configure(next: { maxRows: number; submitOnEnter: boolean }) {
            ({ maxRows, submitOnEnter } = next);
        },
        resize,
        onKeydown(event: KeyboardEvent) {
            // Taken away: Alpine takes its listeners off what it leaves.
            if (!alive || !submitOnEnter) return;
            if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
                event.preventDefault();
                // What the textarea holds now (Blade's reads its last fit, which text the app
                // set leaves behind: it sends an emptied text).
                const el = host.textarea();
                if (el && (el.value || '').trim()) {
                    // $dispatch() in a method the textarea's @keydown calls: from the textarea, with Alpine's {} detail.
                    host.textarea()?.dispatchEvent(new CustomEvent('composer-submit', { detail: {}, bubbles: true, composed: true, cancelable: true }));
                    host.submit();
                }
            }
        },
    };
}

export type ComposerEngine = ReturnType<typeof createComposer>;

const EASING = 'cubic-bezier(0.4, 0.0, 0.2, 1)';
const HINT_DURING = { transformOrigin: 'center', transitionDelay: '0s', transitionProperty: 'opacity, transform', transitionDuration: '0.15s', transitionTimingFunction: EASING };

/**
 * The hint's x-show with x-transition.opacity.duration.150ms: Alpine's styles at each stage
 * (both ways 150ms, as the duration is given; no scale, so scale(1)); none once shown.
 */
export function composerHintStyle(stage: 'enter-from' | 'enter-to' | 'shown' | 'leave-from' | 'leave-to' | 'hidden'): Record<string, string | number> | undefined {
    switch (stage) {
        case 'enter-from':
            return { opacity: 0, transform: 'scale(1)', ...HINT_DURING };
        case 'enter-to':
        case 'leave-from':
            return { ...HINT_DURING, opacity: 1, transform: 'scale(1)' };
        case 'leave-to':
            return { ...HINT_DURING, opacity: 0, transform: 'scale(1)' };
        case 'hidden':
            return { display: 'none' };
        default:
            return undefined;
    }
}
