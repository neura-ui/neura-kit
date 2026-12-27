import type { NeuraKitStyleConfig } from '@neura-kit/tokens';
import { toneLook } from './look';
import { phpFloat, phpFloatText, phpInt, phpNumberFormat, phpTruthy, prefersReducedMotion } from './utils';

/**
 * <neura::number-field>, for the component packages: what the view
 * (packages/laravel/resources/views/neura/number-field) works out in PHP, and its Alpine script
 * (packages/laravel/resources/js/features/forms/number-field.ts), step for step, outside Alpine.
 *
 * The rolling digits are built as the script builds them, into the `.nk-num-reels` the
 * component renders empty, and the input's text is written as the script writes it: the
 * components leave both to this file.
 *
 * Where the components part from the view, on purpose: the app's `value` (Blade's x-model or
 * wire:model) is kept to min, max and the step's decimals, as the view's Livewire path keeps
 * it, and the app hears the user's changes only (`onChange`), never its own value back.
 */

const SIZES = ['xs', 'sm', 'md', 'lg', 'xl'];
const VARIANTS = ['solid', 'dark', 'outline', 'soft', 'ghost'];
const DIGIT_MS = 400;

export interface NumberFieldProps {
    label?: unknown;
    value?: unknown;
    min?: unknown;
    max?: unknown;
    step?: unknown;
    largeStep?: unknown;
    prefix?: unknown;
    suffix?: unknown;
    suffixOne?: unknown;
    suffixMany?: unknown;
    description?: unknown;
    scrub?: unknown;
    limitHint?: unknown;
    decimals?: unknown;
    size?: unknown;
    variant?: unknown;
    color?: unknown;
    rounded?: unknown;
    shadow?: unknown;
    disabled?: unknown;
}

const text = (value: unknown): string => (value === null || value === undefined || value === false ? '' : value === true ? '1' : String(value));
const blank = (value: unknown) => value === null || value === undefined || value === '';
/** (string) $value, a float as PHP writes it. */
const phpString = (value: unknown): string => (typeof value === 'number' && !Number.isInteger(value) ? phpFloatText(value) : text(value));

/** filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE), null as true. */
function limitHintOn(value: unknown): boolean {
    if (typeof value === 'boolean') return value;
    if (value === null || value === undefined) return true;
    const word = String(value).trim().toLowerCase();
    if (['1', 'true', 'on', 'yes'].includes(word)) return true;
    if (['0', 'false', 'off', 'no', ''].includes(word)) return false;
    return true;
}

/** The view's @php block: its classes, its data, and the script's config. */
export function numberFieldSettings(props: NumberFieldProps, config: NeuraKitStyleConfig = {}) {
    const look = toneLook('number-field', props, config);

    const stepText = phpString(props.step ?? 1);
    const precision = props.decimals !== null && props.decimals !== undefined
        ? Math.max(0, phpInt(props.decimals))
        : stepText.includes('.') ? stepText.length - stepText.lastIndexOf('.') - 1 : 0;
    const initial = phpFloat(props.value ?? 0);
    const initialNumber = phpNumberFormat(initial, precision).replace(/,/g, '');
    const suffixOne = text(props.suffixOne);
    const suffixMany = text(props.suffixMany);
    const suffix = text(props.suffix);
    const initialSuffix = suffixOne !== '' || suffixMany !== '' ? (Math.abs(initial) === 1 ? suffixOne : suffixMany !== '' ? suffixMany : suffixOne) : suffix;
    const step = phpFloat(props.step ?? 1);

    return {
        ...look,
        initialNumber,
        initialSuffix,
        hasSuffix: suffix !== '' || suffixOne !== '' || suffixMany !== '',
        prefix: text(props.prefix),
        label: text(props.label ?? 'Amount'),
        description: props.description,
        machine: {
            value: phpFloat(initialNumber),
            min: phpFloat(props.min ?? 0),
            max: blank(props.max) ? null : phpFloat(props.max),
            step: step === 0 ? 1 : step,
            largeStep: blank(props.largeStep) ? null : phpFloat(props.largeStep),
            prefix: text(props.prefix),
            suffix,
            suffixOne,
            suffixMany,
            scrub: phpTruthy(props.scrub),
            disabled: phpTruthy(props.disabled),
            limitHint: limitHintOn(props.limitHint),
            decimals: blank(props.decimals) ? null : phpInt(props.decimals),
        } as NumberFieldConfig,
    };
}

export interface NumberFieldConfig {
    value?: number;
    min?: number;
    max?: number | null;
    step?: number;
    largeStep?: number | null;
    prefix?: string;
    suffix?: string;
    suffixOne?: string;
    suffixMany?: string;
    scrub?: boolean;
    disabled?: boolean;
    limitHint?: boolean;
    decimals?: number | null;
}

/* The rolling digits, as the script draws them. */

interface DigitColumn {
    el: HTMLElement;
    glyphs: HTMLElement[];
    digit: number;
    position: number;
    target: number;
    frame: number;
}

interface ReelState {
    structure: string;
    columns: DigitColumn[];
}

type Part = { kind: 'sign' | 'dot' } | { kind: 'digit'; digit: number };

const reels = new WeakMap<HTMLElement, ReelState>();

function glyphOffset(digit: number, position: number): number {
    return ((((digit - position) % 10) + 15) % 10) - 5;
}

function paintColumn(column: DigitColumn): void {
    column.glyphs.forEach((glyph, digit) => {
        const offset = glyphOffset(digit, column.position);
        const distance = Math.abs(offset);
        glyph.style.transform = `translateY(${offset}em)`;
        glyph.style.opacity = String(Math.max(0, 1 - distance));
        glyph.style.visibility = distance >= 1 ? 'hidden' : 'visible';
        glyph.style.filter = distance < 0.02 || distance >= 1 ? 'none' : `blur(${(distance * 4).toFixed(2)}px)`;
    });
}

function springColumn(column: DigitColumn): void {
    const view = column.el.ownerDocument.defaultView!;
    view.cancelAnimationFrame(column.frame);
    const from = column.position;
    const to = column.target;
    if (prefersReducedMotion() || from === to) {
        column.position = to;
        paintColumn(column);
        return;
    }
    const start = view.performance.now();
    const tick = (now: number) => {
        const progress = Math.min(1, (now - start) / DIGIT_MS);
        const time = progress * 5.8;
        const eased = 1 - (1 + time) * Math.exp(-time);
        column.position = from + (to - from) * eased;
        paintColumn(column);
        column.frame = progress < 1 ? view.requestAnimationFrame(tick) : 0;
        if (progress >= 1) {
            column.position = to;
            paintColumn(column);
        }
    };
    column.frame = view.requestAnimationFrame(tick);
}

function stepColumn(column: DigitColumn, digit: number, direction: number): void {
    if (column.digit === digit) return;
    const delta = direction < 0 ? -((column.digit - digit + 10) % 10) : (digit - column.digit + 10) % 10;
    column.target += delta;
    column.digit = digit;
    column.el.dataset.digit = String(digit);
    springColumn(column);
}

function createColumn(document: Document, digit: number): DigitColumn {
    const el = document.createElement('span');
    el.className = 'nk-num-column';
    el.dataset.digit = String(digit);
    const sizer = document.createElement('span');
    sizer.className = 'nk-num-column-sizer';
    sizer.textContent = '0';
    el.append(sizer);
    const glyphs = Array.from({ length: 10 }, (_, index) => {
        const glyph = document.createElement('span');
        glyph.className = 'nk-num-glyph';
        glyph.textContent = String(index);
        el.append(glyph);
        return glyph;
    });
    const column: DigitColumn = { el, glyphs, digit, position: digit, target: digit, frame: 0 };
    paintColumn(column);
    return column;
}

function partsOf(value: string): Part[] {
    const parts: Part[] = [];
    for (const char of value) {
        if (char === '-') parts.push({ kind: 'sign' });
        else if (char === '.') parts.push({ kind: 'dot' });
        else if (char >= '0' && char <= '9') parts.push({ kind: 'digit', digit: Number(char) });
    }
    return parts.length ? parts : [{ kind: 'digit', digit: 0 }];
}

function syncReels(root: HTMLElement, value: string, direction: number): void {
    const parts = partsOf(value);
    const structure = parts.map((part) => (part.kind === 'digit' ? 'd' : part.kind)).join('');
    const state = reels.get(root);
    const view = root.ownerDocument.defaultView!;
    if (!state || state.structure !== structure) {
        state?.columns.forEach((column) => view.cancelAnimationFrame(column.frame));
        root.replaceChildren();
        const columns: DigitColumn[] = [];
        for (const part of parts) {
            if (part.kind === 'digit') {
                const column = createColumn(root.ownerDocument, part.digit);
                columns.push(column);
                root.append(column.el);
            } else {
                const mark = root.ownerDocument.createElement('span');
                mark.className = 'nk-num-mark';
                mark.textContent = part.kind === 'sign' ? '-' : '.';
                root.append(mark);
            }
        }
        reels.set(root, { structure, columns });
        return;
    }
    const digits = parts.filter((part): part is { kind: 'digit'; digit: number } => part.kind === 'digit');
    state.columns.forEach((column, index) => stepColumn(column, digits[index]?.digit ?? column.digit, direction || 1));
}

function stopReels(root: HTMLElement | null): void {
    const state = root ? reels.get(root) : undefined;
    state?.columns.forEach((column) => root!.ownerDocument.defaultView!.cancelAnimationFrame(column.frame));
}

export interface NumberFieldHost {
    reels(): HTMLElement | null;
    input(): HTMLInputElement | null;
    figure(): HTMLElement | null;
    button(direction: number): HTMLElement | null;
    /** The user changed the value. */
    changed(value: number): void;
}

type Edge = 'min' | 'max';

/** neuraNumberField. `notify` asks for a drawing; `start()` is what the script's init() runs after its first drawing. */
export function numberFieldMachine(config: NumberFieldConfig, host: NumberFieldHost, notify: () => void) {
    let strain: Animation | null = null;
    let shake: Animation | null = null;
    let pushes = 0;
    let warningTimer = 0;
    const timers = () => (host.reels()?.ownerDocument.defaultView ?? globalThis) as Window & typeof globalThis;
    const m = {
        value: Number(config.value ?? 0),
        min: Number(config.min ?? 0),
        max: config.max === null || config.max === undefined ? (null as number | null) : Number(config.max),
        step: Math.abs(Number(config.step ?? 1)) || 1,
        largeStep: config.largeStep === null || config.largeStep === undefined ? (null as number | null) : Number(config.largeStep),
        prefix: config.prefix || '',
        suffix: config.suffix || '',
        suffixOne: config.suffixOne || '',
        suffixMany: config.suffixMany || '',
        scrub: config.scrub === true,
        disabled: config.disabled === true,
        limitHint: config.limitHint !== false,
        decimals: config.decimals === null || config.decimals === undefined ? (null as number | null) : Number(config.decimals),
        editing: false,
        draft: '',
        hint: '',
        hintSticky: false,
        invalid: false,
        live: '',
        booted: false,
        ready: false,
        warning: false,
        pendingEdge: null as Edge | null,
        hintTimer: 0,
        holdTimer: 0,
        repeatTimer: 0,

        /** New limits, steps and words (the view reads them once): all but the value, which is the field's or the app's. */
        configure(next: NumberFieldConfig): void {
            m.min = Number(next.min ?? 0);
            m.max = next.max === null || next.max === undefined ? null : Number(next.max);
            m.step = Math.abs(Number(next.step ?? 1)) || 1;
            m.largeStep = next.largeStep === null || next.largeStep === undefined ? null : Number(next.largeStep);
            m.prefix = next.prefix || '';
            m.suffix = next.suffix || '';
            m.suffixOne = next.suffixOne || '';
            m.suffixMany = next.suffixMany || '';
            m.scrub = next.scrub === true;
            m.disabled = next.disabled === true;
            m.limitHint = next.limitHint !== false;
            m.decimals = next.decimals === null || next.decimals === undefined ? null : Number(next.decimals);
        },

        /** The script's $nextTick in init(): the digits drawn, the watch on. */
        start(): void {
            m.paint(0);
            m.booted = true;
            notify();
        },

        stop(): void {
            m.release();
            timers().clearTimeout(m.hintTimer);
            timers().clearTimeout(warningTimer);
            stopReels(host.reels());
        },

        /** What the script's $watch('value') runs, the value set. `fromApp`: the app's own, not heard back. */
        setValue(next: number, fromApp = false): void {
            const prev = m.value;
            if (next === prev) return;
            m.value = next;
            if (!m.booted) return notify();
            const direction = Number(next) > Number(prev) ? 1 : -1;
            m.paint(direction);
            if (!fromApp) host.changed(m.value);
            if (m.pendingEdge) {
                const edge = m.pendingEdge;
                m.pendingEdge = null;
                m.showHint(edge);
                m.announce(edge);
            } else {
                m.clearHint();
                m.announce(null);
            }
            notify();
        },

        /** A value from the app: kept to min, max and the decimals. */
        receive(next: unknown): void {
            const parsed = Number(next);
            if (next === null || next === undefined || next === '' || Number.isNaN(parsed) || parsed === m.value) return;
            m.setValue(m.clamp(parsed), true);
        },

        /** Its form set back: `first`, the value it began with, or the app's, written in the field again. */
        back(first?: unknown): void {
            m.editing = false;
            m.draft = '';
            m.receive(first);
            const input = host.input();
            if (input) input.value = m.displayDigits();
            notify();
        },

        precision(): number {
            if (m.decimals !== null && !Number.isNaN(m.decimals)) return Math.max(0, m.decimals);
            const step = String(m.step);
            const index = step.indexOf('.');
            return index === -1 ? 0 : step.length - index - 1;
        },

        round(n: number): number {
            const factor = 10 ** m.precision();
            return Math.round((n + Number.EPSILON) * factor) / factor;
        },

        clamp(n: number): number {
            let next = m.round(Number(n));
            if (Number.isNaN(next)) next = m.min;
            if (next < m.min) next = m.round(m.min);
            if (m.max !== null && next > m.max) next = m.round(m.max);
            return next;
        },

        displayDigits(): string {
            const negative = m.value < 0;
            const body = Math.abs(m.value).toFixed(m.precision());
            return (negative ? '-' : '') + body;
        },

        figureText(): string {
            if (m.editing) return m.draft === '' ? '0' : m.draft;
            return m.displayDigits();
        },

        affixFor(n: number): string {
            if (m.suffixOne || m.suffixMany) return Math.abs(n) === 1 ? m.suffixOne || m.suffixMany : m.suffixMany || m.suffixOne;
            return m.suffix;
        },

        suffixLabel: () => m.affixFor(m.value),
        valueText: () => `${m.prefix}${m.displayDigits()}${m.suffixLabel()}`,
        atMin: () => m.value <= m.min,
        atMax: () => m.max !== null && m.value >= m.max,

        describedBy(hintId: string, descriptionId: string | null): string | undefined {
            const ids: string[] = [];
            if (m.hint && hintId) ids.push(hintId);
            if (descriptionId) ids.push(descriptionId);
            return ids.length ? ids.join(' ') : undefined;
        },

        paint(direction = 0): void {
            const root = host.reels();
            if (root) syncReels(root, m.displayDigits(), direction);
            const input = host.input();
            if (input && !m.editing) input.value = m.displayDigits();
            m.ready = true;
        },

        announce(edge: Edge | null): void {
            if (!m.booted) return;
            const valueText = m.valueText();
            m.live = edge === 'min' ? `${valueText}, minimum` : edge === 'max' ? `${valueText}, maximum` : valueText;
        },

        hintText(edge: Edge): string {
            const limit = edge === 'min' ? m.min : (m.max ?? m.min);
            return `${edge === 'min' ? 'Min' : 'Max'} ${m.prefix}${limit}${m.affixFor(limit)}`;
        },

        showHint(edge: Edge, sticky = false): void {
            if (!m.limitHint) return;
            if (edge === 'max' && m.max === null) return;
            m.hint = m.hintText(edge);
            m.hintSticky = sticky;
            timers().clearTimeout(m.hintTimer);
            if (!sticky) {
                m.hintTimer = timers().setTimeout(() => {
                    m.hint = '';
                    m.hintSticky = false;
                    notify();
                }, 1500);
            }
        },

        clearHint(): void {
            timers().clearTimeout(m.hintTimer);
            m.hint = '';
            m.hintSticky = false;
        },

        commit(next: number): void {
            const clamped = m.clamp(next);
            const edge: Edge | null = next < m.min ? 'min' : m.max !== null && next > m.max ? 'max' : null;
            m.editing = false;
            m.invalid = false;
            m.draft = '';
            if (clamped === m.value) {
                m.paint(0);
                if (edge) m.refuse(edge === 'min' ? -1 : 1);
                else m.clearHint();
                notify();
                return;
            }
            m.pendingEdge = edge;
            m.setValue(clamped);
        },

        stepBy(direction: number, amount?: number): void {
            if (m.disabled) return;
            const distance = amount ?? m.step;
            const next = m.round(m.value + direction * distance);
            if ((direction < 0 && m.atMin()) || (direction > 0 && m.atMax())) {
                m.refuse(direction);
                return;
            }
            m.commit(next);
        },

        refuse(direction: number): void {
            const edge: Edge = direction < 0 ? 'min' : 'max';
            m.showHint(edge);
            m.announce(edge);
            const figure = host.figure();
            const button = host.button(direction);
            if (prefersReducedMotion()) {
                m.warning = true;
                timers().clearTimeout(warningTimer);
                warningTimer = timers().setTimeout(() => {
                    m.warning = false;
                    notify();
                }, 180);
                notify();
                return;
            }
            const px = Math.min(7, 3 + pushes * 1.4);
            pushes += 1;
            if (figure?.animate) {
                strain?.cancel();
                strain = figure.animate(
                    [{ transform: 'translateX(0px)' }, { transform: `translateX(${direction * px}px)`, offset: 0.38 }, { transform: 'translateX(0px)' }],
                    { duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
                );
            }
            if (button?.animate) {
                shake?.cancel();
                shake = button.animate([{ transform: 'translateX(0px)' }, { transform: 'translateX(-2px)' }, { transform: 'translateX(2px)' }, { transform: 'translateX(0px)' }], { duration: 180, easing: 'ease-out' });
            }
            notify();
        },

        hold(event: { button: number; pointerId: number; preventDefault(): void; currentTarget: EventTarget | null }, direction: number): void {
            if (m.disabled || event.button !== 0) return;
            event.preventDefault();
            (event.currentTarget as HTMLElement | null)?.setPointerCapture?.(event.pointerId);
            m.release();
            if (m.editing) m.commitDraft();
            m.stepBy(direction, m.step);
            if (prefersReducedMotion()) return;
            let gap = 150;
            const tick = () => {
                m.stepBy(direction, m.step);
                gap = Math.max(40, Math.round(gap * 0.82));
                m.repeatTimer = timers().setTimeout(tick, gap);
            };
            m.holdTimer = timers().setTimeout(tick, 400);
        },

        release(): void {
            timers().clearTimeout(m.holdTimer);
            timers().clearTimeout(m.repeatTimer);
            m.holdTimer = 0;
            m.repeatTimer = 0;
            pushes = 0;
        },

        onKey(event: { key: string; metaKey?: boolean; ctrlKey?: boolean; altKey?: boolean; shiftKey?: boolean; target: EventTarget | null; preventDefault(): void }): void {
            if (m.disabled) return;
            if (event.metaKey || event.ctrlKey || event.altKey) return;
            const key = event.key;
            if ((event.target as HTMLElement | null)?.closest?.('.nk-num-step') && (key === 'Enter' || key === ' ')) return;
            if (m.editing) {
                if (key === 'Enter') {
                    event.preventDefault();
                    m.commitDraft();
                } else if (key === 'Escape') {
                    event.preventDefault();
                    m.cancelDraft();
                }
                return;
            }
            const large = m.largeStep ?? m.step * 10;
            if (key === 'ArrowUp') {
                event.preventDefault();
                m.stepBy(1, event.shiftKey ? large : m.step);
            } else if (key === 'ArrowDown') {
                event.preventDefault();
                m.stepBy(-1, event.shiftKey ? large : m.step);
            } else if (key === 'PageUp') {
                event.preventDefault();
                m.stepBy(1, large);
            } else if (key === 'PageDown') {
                event.preventDefault();
                m.stepBy(-1, large);
            } else if (key === 'Home') {
                event.preventDefault();
                m.commit(m.min);
            } else if (key === 'End' && m.max !== null) {
                event.preventDefault();
                m.commit(m.max);
            } else if (key === 'Enter') {
                event.preventDefault();
                host.input()?.select();
            }
        },

        onFocus(): void {
            if (m.disabled || m.editing) return;
            host.input()?.select();
        },

        onInput(value: string): void {
            m.editing = true;
            m.draft = value;
            const parsed = Number(value);
            const incomplete = value === '' || value === '-' || value === '.' || value === '-.' || value.endsWith('.');
            const bad = !incomplete && !Number.isNaN(parsed) && (parsed < m.min || (m.max !== null && parsed > m.max));
            m.invalid = bad;
            if (bad) m.showHint(parsed < m.min ? 'min' : 'max', true);
            else if (m.hintSticky) m.clearHint();
            notify();
        },

        commitDraft(): void {
            if (!m.editing) return;
            const draft = m.draft.trim();
            if (draft === '' || draft === '-' || draft === '.' || draft === '-.' || Number.isNaN(Number(draft))) {
                m.cancelDraft();
                return;
            }
            m.commit(Number(draft));
        },

        cancelDraft(): void {
            m.editing = false;
            m.invalid = false;
            m.draft = '';
            m.clearHint();
            m.paint(0);
            notify();
        },

        scrubStart(event: { button: number; pointerId: number; clientX: number; preventDefault(): void; currentTarget: EventTarget | null }): void {
            if (!m.scrub || m.disabled || event.button !== 0) return;
            event.preventDefault();
            const target = event.currentTarget as HTMLElement;
            const startX = event.clientX;
            const origin = m.editing ? m.clamp(Number(m.draft) || m.value) : m.value;
            if (m.editing) m.cancelDraft();
            let moved = false;
            target.setPointerCapture?.(event.pointerId);
            const move = (moveEvent: PointerEvent) => {
                const steps = Math.round((moveEvent.clientX - startX) / 14);
                if (steps === 0) return;
                moved = true;
                const next = m.round(origin + steps * m.step);
                if (next === m.value) {
                    if ((steps < 0 && m.atMin()) || (steps > 0 && m.atMax())) m.refuse(steps < 0 ? -1 : 1);
                    return;
                }
                m.commit(next);
            };
            const end = () => {
                target.removeEventListener('pointermove', move);
                target.removeEventListener('pointerup', end);
                target.removeEventListener('pointercancel', end);
                if (!moved) host.input()?.focus();
            };
            target.addEventListener('pointermove', move);
            target.addEventListener('pointerup', end);
            target.addEventListener('pointercancel', end);
        },
    };
    return m;
}

export type NumberFieldMachine = ReturnType<typeof numberFieldMachine>;

/** The view's minus and plus (<neura::icon>, Heroicons outline). */
export const NUMBER_FIELD_ICONS = { minus: 'M5 12H19', plus: 'M12 4.5V19.5M19.5 12L4.5 12' } as const;

/** The view's random id (nk-num- and eight hex digits), made from a framework's stable id instead. */
export function numberFieldId(stable: string): string {
    let hash = 0x811c9dc5;
    for (const char of stable) {
        hash ^= char.charCodeAt(0);
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return `nk-num-${hash.toString(16).padStart(8, '0')}`;
}
