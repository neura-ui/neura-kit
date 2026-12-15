/** Class names joined, falsy parts dropped. */
export function cx(...parts: Array<string | false | null | undefined>): string {
    return parts.filter(Boolean).join(' ');
}

export const canUseDOM = typeof window !== 'undefined' && typeof document !== 'undefined';

export function prefersReducedMotion(): boolean {
    return canUseDOM && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
}

/** PHP's trim($text, $chars): both ends, any of the characters. */
export function trimChars(text: string, chars: string): string {
    let start = 0;
    let end = text.length;
    while (start < end && chars.includes(text[start])) start++;
    while (end > start && chars.includes(text[end - 1])) end--;

    return text.slice(start, end);
}

/** table[key] when the table has it as its own key, else `otherwise`. */
export function own<T>(table: Record<string, T>, key: string | undefined | null, otherwise: T): T;
export function own<T>(table: Record<string, T>, key: string | undefined | null): T | undefined;
export function own<T>(table: Record<string, T>, key: string | undefined | null, otherwise?: T): T | undefined {
    return key !== undefined && key !== null && Object.prototype.hasOwnProperty.call(table, key) ? table[key] : otherwise;
}
