/**
 * What must be in place before the kit's modules run: the strings, which the kit
 * would otherwise request from its Laravel route, and a word if the page already
 * loads Alpine (this bundle brings its own, which then replaces it).
 */

import en from '../../laravel/resources/lang/en.json';
import fr from '../../laravel/resources/lang/fr.json';

const MESSAGES: Record<string, Record<string, string>> = { en, fr };

export const SECOND_ALPINE =
    '[neura-kit] This page already loads Alpine. @neura-kit/html brings its own, with the plugins the kit uses: remove the other script.';

if (window.Alpine) console.warn(SECOND_ALPINE);

/** The page's language from <html lang>, then the browser's; English when the kit has no strings for it. */
export function pageLocale(): string {
    const wanted = (document.documentElement.lang || navigator.language || 'en').toLowerCase().split('-')[0];

    return wanted in MESSAGES ? wanted : 'en';
}

const locale = pageLocale();

window.NeuraKitPreloadedTranslations = { locale, messages: MESSAGES[locale] };
