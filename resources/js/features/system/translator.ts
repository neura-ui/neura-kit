/**
 * Neura Kit strings without a server: look a key up in one locale's messages, fall back to
 * another locale, then to a default text or the key itself, and fill `{name}` placeholders.
 * The same rule as neura_trans() in src/Helpers.php and window.t in ./translations.ts, which
 * reads the same files (resources/lang/*.json) from the Laravel route.
 *
 * Re-exported by @neura-kit/core as `i18n`; the messages themselves are the subpaths
 * @neura-kit/core/lang/en and @neura-kit/core/lang/fr.
 */

export type Messages = Readonly<Record<string, string>>;
export type Params = Readonly<Record<string, string | number>>;

export interface Translator {
    readonly locale: string;
    /** The text for `key`, its `{name}` placeholders filled from `params`. */
    t(key: string, params?: Params, otherwise?: string): string;
    has(key: string): boolean;
}

/** Fill `{name}` placeholders. Values go in as they are: `$&` and the like stay literal. */
export function interpolate(text: string, params: Params = {}): string {
    let out = text;
    for (const [name, value] of Object.entries(params)) {
        out = out.split(`{${name}}`).join(String(value));
    }
    return out;
}

export function createTranslator(options: { locale: string; messages: Messages; fallback?: Messages }): Translator {
    const { locale, messages, fallback = {} } = options;
    const own = (source: Messages, key: string) => (Object.prototype.hasOwnProperty.call(source, key) ? source[key] : undefined);

    return {
        locale,
        t(key, params, otherwise) {
            return interpolate(own(messages, key) || own(fallback, key) || otherwise || key, params);
        },
        has(key) {
            return own(messages, key) !== undefined || own(fallback, key) !== undefined;
        },
    };
}
