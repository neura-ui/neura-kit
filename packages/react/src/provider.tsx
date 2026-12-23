import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { i18n } from '@neura-kit/core';
import en from '@neura-kit/core/lang/en';
import { buttonDefaults, type ButtonDefaults, type NeuraKitStyleConfig } from '@neura-kit/tokens';

/**
 * What config/neura-kit.php and the translations are to the Blade views: the kit-wide
 * style, each component's defaults, and the strings in one locale.
 *
 *     <NeuraKitProvider config={{ style: { rounded: 'xl' } }} locale="fr" messages={fr}>
 *
 * Optional: without it the components use the kit's defaults and English.
 */
export interface NeuraKitProviderProps {
    /** The same shape as `buttonDefaults()` takes: `style` and per-component `components`. */
    config?: NeuraKitStyleConfig;
    /** For number formatting and the strings; "en" by default. */
    locale?: string;
    /** The strings, as in @neura-kit/core/lang/<locale>; English fills any key left out. */
    messages?: i18n.Messages;
    children?: ReactNode;
}

export interface NeuraKitContextValue {
    config: NeuraKitStyleConfig;
    locale: string;
    t: i18n.Translator['t'];
    button: ButtonDefaults;
}

const english = /*#__PURE__*/ i18n.createTranslator({ locale: 'en', messages: en });

const fallback: NeuraKitContextValue = {
    config: {},
    locale: 'en',
    t: english.t,
    button: buttonDefaults(),
};

const NeuraKitContext = createContext<NeuraKitContextValue>(fallback);

export function NeuraKitProvider({ config, locale = 'en', messages, children }: NeuraKitProviderProps) {
    const value = useMemo<NeuraKitContextValue>(() => {
        const style = config ?? {};
        const translator = i18n.createTranslator({ locale, messages: messages ?? en, fallback: en });

        return { config: style, locale, t: translator.t, button: buttonDefaults(style) };
    }, [config, locale, messages]);

    return <NeuraKitContext.Provider value={value}>{children}</NeuraKitContext.Provider>;
}

/** The config, locale and translator in effect. */
export function useNeuraKit(): NeuraKitContextValue {
    return useContext(NeuraKitContext);
}
