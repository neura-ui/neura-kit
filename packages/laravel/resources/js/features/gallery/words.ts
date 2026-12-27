/**
 * The texts of the templates, both languages side by side, so that one is never
 * changed without the other. Another language is given the English ones: an app
 * that speaks it has templates of its own to give.
 */

export type Say = (english: string, french: string) => string;
export const speak = (language: string | null | undefined): Say => (/^fr\b/i.test(language ?? '') ? (_, french) => french : (english) => english);
