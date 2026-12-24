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

/** PHP 8's strtoupper() and strtolower(): ASCII letters only, the rest as it is. */
export const phpUpper = (text: string) => text.replace(/[a-z]+/g, (part) => part.toUpperCase());
export const phpLower = (text: string) => text.replace(/[A-Z]+/g, (part) => part.toLowerCase());

// Str::title() (mb_convert_case(MB_CASE_TITLE)): a word starts at a cased letter and goes on
// over cased letters and case-ignorable ones (marks, modifiers, the apostrophe, the dot, the
// colon); its first letter is put in title case, the others in lower case.
const CASED = /[\p{Lowercase}\p{Uppercase}\p{Lt}]/u;
const CASE_IGNORABLE = /[\p{Mn}\p{Me}\p{Cf}\p{Lm}\p{Sk}'.:\u00B7\u0387\u055F\u05F4\u2018\u2019\u2024\u2027\uFE13\uFE52\uFE55\uFF07\uFF0E\uFF1A]/u;
const TITLE_CASE: Record<string, string> = {
    Ǆ: 'ǅ', ǅ: 'ǅ', ǆ: 'ǅ', Ǉ: 'ǈ', ǈ: 'ǈ', ǉ: 'ǈ', Ǌ: 'ǋ', ǋ: 'ǋ', ǌ: 'ǋ', Ǳ: 'ǲ', ǲ: 'ǲ', ǳ: 'ǲ',
    ß: 'Ss', ŉ: 'ʼN', ﬀ: 'Ff', ﬁ: 'Fi', ﬂ: 'Fl', ﬃ: 'Ffi', ﬄ: 'Ffl', ﬅ: 'St', ﬆ: 'St',
};

/** Str::title($text): "first_name" → "First_Name", "fooBAR" → "Foobar", "don't" → "Don't". */
export function phpTitle(text: string): string {
    const chars = Array.from(text);
    // A capital sigma ends a word as ς: after a cased letter, before none (case-ignorable ones skipped).
    const cased = (from: number, step: number) => {
        for (let i = from; i >= 0 && i < chars.length; i += step) {
            if (CASED.test(chars[i])) return true;
            if (!CASE_IGNORABLE.test(chars[i])) return false;
        }
        return false;
    };
    let inWord = false;
    let out = '';
    chars.forEach((char, index) => {
        if (inWord) {
            out += char === 'Σ' && cased(index - 1, -1) && !cased(index + 1, 1) ? 'ς' : char.toLowerCase();
            inWord = CASED.test(char) || CASE_IGNORABLE.test(char);
        } else {
            out += TITLE_CASE[char] ?? char.toUpperCase();
            inWord = CASED.test(char);
        }
    });
    return out;
}

/** mb_substr($text, $start, $length): by code point. */
export const mbSubstr = (text: string, start: number, length: number) => Array.from(text).slice(start, start + length).join('');

/** A number as PHP echoes it: a float with 14 significant digits (`precision`), an integer as it is. */
export function phpNumber(value: number): string {
    if (Number.isInteger(value)) return String(value);

    return String(Number(value.toPrecision(14)));
}

/** PHP's is_numeric(): a number, or a string that reads as one (spaces around allowed). */
export function phpIsNumeric(value: unknown): boolean {
    if (typeof value === 'number') return Number.isFinite(value);
    return typeof value === 'string' && /^[\s]*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?[\s]*$/.test(value);
}

/** PHP's (int) cast of a number or a numeric string; 0 for anything else. */
export function phpInt(value: unknown): number {
    if (typeof value === 'number') return Number.isFinite(value) ? Math.trunc(value) : 0;
    if (typeof value === 'string') {
        const lead = /^\s*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?/.exec(value);
        return lead ? Math.trunc(Number(lead[0])) : 0;
    }
    return value === true ? 1 : 0;
}

/** PHP's (float) cast: a leading number in a string, 0 for anything else. */
export function phpFloat(value: unknown): number {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
        const lead = /^\s*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?/.exec(value);
        return lead ? Number(lead[0]) : 0;
    }
    return value === true ? 1 : 0;
}

/**
 * PHP 8's loose comparison of a prop with a number (<, <=, ==): numerically when the prop
 * reads as a number, else as strings, the number written out.
 */
export function phpCompare(value: number | string, other: number): number {
    if (phpIsNumeric(value)) return Math.sign(Number(value) - other);
    const text = String(other);
    return value < text ? -1 : value > text ? 1 : 0;
}

/**
 * A float as PHP writes it ({{ $float }}, (string) $float): 14 significant digits, an
 * exponent past them or below 1e-4 (1.0E+15, 1.0E-5), -0 kept.
 */
export function phpFloatText(value: number): string {
    if (Number.isNaN(value)) return 'NAN';
    if (!Number.isFinite(value)) return value > 0 ? 'INF' : '-INF';
    if (value === 0) return Object.is(value, -0) ? '-0' : '0';
    let [mantissa, power] = value.toExponential(13).split('e');
    // Exactly half way at the 15th digit: PHP goes to the even digit, toExponential() up.
    const [exact, exactPower] = value.toExponential(39).split('e');
    const digits = exact.replace(/^-/, '').replace('.', '');
    if (/^50*$/.test(digits.slice(14)) && Number(digits[13]) % 2 === 0) {
        mantissa = (value < 0 ? '-' : '') + digits[0] + '.' + digits.slice(1, 14);
        power = exactPower;
    }
    const exponent = Number(power);
    if (exponent < -4 || exponent >= 14) {
        let digits = mantissa.replace(/0+$/, '').replace(/\.$/, '');
        if (!digits.includes('.')) digits += '.0';
        return `${digits}E${exponent < 0 ? '-' : '+'}${Math.abs(exponent)}`;
    }
    return String(Number(mantissa + 'e' + power));
}

/** toFixed() without the exponent it falls back to from 1e21 (a float that large is a whole number). */
function plain(value: number, places: number): string {
    if (Math.abs(value) < 1e21 || !Number.isFinite(value)) return value.toFixed(places);
    return BigInt(value).toString() + (places ? '.' + '0'.repeat(places) : '');
}

/**
 * sprintf('%.Nf') as PHP writes it: correctly rounded, and a value exactly half way (0.125
 * to two places) goes to the even digit, where toFixed() goes up.
 */
export function phpFixed(value: number, places: number): string {
    const text = plain(value, places);
    const tie = Number.isInteger(value * 2 ** (places + 1)) && !Number.isInteger(value * 2 ** places);
    if (!tie || !/[13579]$/.test(text)) return text;
    // toFixed went away from zero on the tie: one unit back, to the even digit (never a borrow).
    return text.slice(0, -1) + String(Number(text.slice(-1)) - 1);
}

/**
 * number_format($value, $decimals) as PHP 8 writes it: rounded half away from zero as a
 * decimal number (the shortest digits that read back as the float), commas between
 * thousands, never -0.
 */
export function phpNumberFormat(value: number, decimals = 0): string {
    const places = Math.max(0, Math.trunc(decimals));
    let text = Math.abs(value).toString();
    if (/e/i.test(text)) text = plain(Math.abs(value), Math.min(100, places + 20));
    let [whole, fraction = ''] = text.split('.');
    let digits = whole + fraction.padEnd(places + 1, '0').slice(0, places);
    if (fraction.padEnd(places + 1, '0')[places] >= '5') {
        // Away from zero: carry through the digits.
        const out = digits.split('');
        let at = out.length - 1;
        while (at >= 0) {
            if (out[at] === '9') { out[at] = '0'; at--; continue; }
            out[at] = String(Number(out[at]) + 1);
            break;
        }
        digits = (at < 0 ? '1' : '') + out.join('');
    }
    whole = digits.slice(0, digits.length - places) || '0';
    fraction = digits.slice(digits.length - places);
    const grouped = whole.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const zero = /^[0,]*$/.test(grouped) && /^0*$/.test(fraction);

    return (value < 0 && !zero ? '-' : '') + grouped + (places ? '.' + fraction : '');
}

/**
 * Laravel's __() for the views that use it (bars, sparkline): the app's own string for `key`
 * if the translator has one, else the key, its :name, :Name and :NAME placeholders filled,
 * the longest name first. A float goes in as PHP writes it.
 */
export function laravelTrans(t: (key: string) => string, key: string, params: Record<string, string | number> = {}): string {
    let text = t(key);
    const names = Object.keys(params).sort((a, b) => b.length - a.length);
    for (const name of names) {
        const raw = params[name];
        const value = typeof raw === 'number' && !Number.isInteger(raw) ? phpFloatText(raw) : String(raw);
        const upper = name.toUpperCase();
        const first = name.charAt(0).toUpperCase() + name.slice(1);
        text = text.split(`:${name}`).join(value).split(`:${upper}`).join(value.toUpperCase()).split(`:${first}`).join(value.charAt(0).toUpperCase() + value.slice(1));
    }
    return text;
}

/** Laravel's filled() for a scalar: not null, and not a string of spaces only. */
export const filledValue = (value: unknown) => value !== null && value !== undefined && (typeof value !== 'string' || value.trim() !== '') && !(Array.isArray(value) && value.length === 0);

/** PHP's truthiness: null, false, 0, '', '0' and an empty array are false. */
export function phpTruthy(value: unknown): boolean {
    if (Array.isArray(value)) return value.length > 0;
    return value !== null && value !== undefined && value !== false && value !== 0 && value !== '' && value !== '0';
}

/** `filled($value) && $value`, the views' test for a flag: blank text is off too. */
export const phpOn = (value: unknown) => filledValue(value) && phpTruthy(value);

/**
 * The size a Heroicon has by itself, in pixels: the width and height its Blade view writes.
 * The icon packages for React and Vue write none, so where the styles give an icon no size it
 * would fill its container, or vanish.
 */
export function naturalIconSize(variant: unknown): number {
    return variant === 'micro' ? 16 : variant === 'mini' ? 20 : 24;
}
