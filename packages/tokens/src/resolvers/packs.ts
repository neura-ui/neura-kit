import * as alert from '../generated/alert';
import * as avatar from '../generated/avatar';
import * as callout from '../generated/callout';
import * as iconStack from '../generated/icon-stack';
import * as navbar from '../generated/navbar';
import * as tabs from '../generated/tabs';
import { componentDefault, type NeuraKitStyleConfig } from './config';
import { lookup, truthy, type Value } from './php';

/**
 * The PackResolver helpers of the alert, callout, avatar, icon stack, navbar and tabs, step for
 * step: a name or the component's configured default, then the pack's own fallback.
 * tests/fixtures/shared-styles.json holds the PHP answers (SharedStylesParityTest).
 */

type Table<T> = Record<string, T>;

/** `$value ?: componentDefault(...) ?: fallback`, then `$table[$name] ?? $table[fallback]`. */
function pick<T>(table: Table<T>, value: Value, fallback: string, configured?: Value): T {
    const name = truthy(value) ? value : truthy(configured) ? configured : fallback;

    return lookup(table, name) ?? (table[fallback] as T);
}

/** PackResolver::alertColor(): no configured default, `info` when empty. */
export function alertColor(type: Value): { container: string; icon: string; iconName: string } {
    return pick(alert.color as unknown as Table<{ container: string; icon: string; iconName: string }>, type, 'info');
}

/** PackResolver::calloutColor(). */
export function calloutColor(variant: Value, config: NeuraKitStyleConfig = {}): { container: string; icon: string } {
    return pick(callout.color as unknown as Table<{ container: string; icon: string }>, variant, 'primary', componentDefault('callout', 'variant', config));
}

/** PackResolver::iconStackSize(). */
export function iconStackSize(size: Value, config: NeuraKitStyleConfig = {}): { container: string; icon: string } {
    return pick(iconStack.size as unknown as Table<{ container: string; icon: string }>, size, 'md', componentDefault('icon-stack', 'size', config));
}

/** PackResolver::iconStackColor(). */
export function iconStackColor(color: Value, config: NeuraKitStyleConfig = {}): { frame: string; content: string } {
    return pick(iconStack.color as unknown as Table<{ frame: string; content: string }>, color, 'foreground', componentDefault('icon-stack', 'color', config));
}

/** PackResolver::navbarItem(). */
export function navbarItem(variant: Value, config: NeuraKitStyleConfig = {}): Record<string, string> {
    return pick(navbar.item as unknown as Table<Record<string, string>>, variant, 'default', componentDefault('navbar', 'variant', config));
}

/** PackResolver::tabsVariant(): a trigger's classes. */
export function tabsVariant(variant: Value, config: NeuraKitStyleConfig = {}): string {
    return pick(tabs.variant as unknown as Table<string>, variant, 'line', componentDefault('tabs', 'variant', config));
}

/**
 * PackResolver::tabsIndicator(): the list's sliding indicator, null for a variant without
 * one. Laravel's `tabs.packs.indicators` (null turns them off) has no counterpart here.
 */
export function tabsIndicator(variant: Value, config: NeuraKitStyleConfig = {}): string | null {
    const configured = componentDefault('tabs', 'variant', config);
    const name = truthy(variant) ? variant : truthy(configured) ? configured : 'line';

    return lookup(tabs.indicator as unknown as Table<string>, name) ?? null;
}

/** PackResolver::avatarSize(): `md` when empty, no configured default. */
export function avatarSize(size: Value): { container: string; icon: string; radius: string; badge: string } {
    return pick(avatar.size as unknown as Table<{ container: string; icon: string; radius: string; badge: string }>, size, 'md');
}

/** PackResolver::avatarColor(). */
export function avatarColor(color: Value): string {
    return pick(avatar.color as unknown as Table<string>, color, 'neutral');
}

let crcTable: Uint32Array | undefined;

/** PHP's crc32() on the UTF-8 bytes of a string, as an unsigned integer. */
export function crc32(text: string): number {
    if (!crcTable) {
        crcTable = new Uint32Array(256);
        for (let n = 0; n < 256; n++) {
            let c = n;
            for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
            crcTable[n] = c >>> 0;
        }
    }

    let crc = 0xffffffff;
    for (const byte of utf8(text)) crc = (crc >>> 8) ^ (crcTable[(crc ^ byte) & 0xff] as number);

    return (crc ^ 0xffffffff) >>> 0;
}

/** The UTF-8 bytes of a string, as PHP holds it (no TextEncoder: this runs anywhere). */
function utf8(text: string): number[] {
    const bytes: number[] = [];
    for (const char of text) {
        const point = char.codePointAt(0) as number;
        if (point < 0x80) bytes.push(point);
        else if (point < 0x800) bytes.push(0xc0 | (point >> 6), 0x80 | (point & 0x3f));
        else if (point < 0x10000) bytes.push(0xe0 | (point >> 12), 0x80 | ((point >> 6) & 0x3f), 0x80 | (point & 0x3f));
        else bytes.push(0xf0 | (point >> 18), 0x80 | ((point >> 12) & 0x3f), 0x80 | ((point >> 6) & 0x3f), 0x80 | (point & 0x3f));
    }

    return bytes;
}

/** The avatar's `color="auto"`: a colour picked by the crc32 of a seed (its name, most often). */
export function avatarAutoColor(seed: string): string {
    const colors = avatar.colorAutoColors as readonly string[];

    return colors[crc32(seed) % colors.length] as string;
}
