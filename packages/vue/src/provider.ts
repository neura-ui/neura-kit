import { computed, defineComponent, inject, provide, type App, type ComputedRef, type InjectionKey, type PropType } from 'vue';
import { i18n } from '@neura-kit/core';
import en from '@neura-kit/core/lang/en';
import { buttonDefaults, type ButtonDefaults, type NeuraKitStyleConfig } from '@neura-kit/tokens';

/**
 * What config/neura-kit.php and the translations are to the Blade views: the kit-wide
 * style, each component's defaults, and the strings in one locale. For the whole app,
 *
 *     app.use(createNeuraKit({ config: { style: { rounded: 'xl' } }, locale: 'fr', messages: fr }))
 *
 * or for part of the page, <NeuraKitProvider :config locale messages>. Optional: without
 * either the components use the kit's defaults and English.
 */
export interface NeuraKitOptions {
    /** The same shape as `buttonDefaults()` takes: `style` and per-component `components`. */
    config?: NeuraKitStyleConfig;
    /** For number formatting and the strings; "en" by default. */
    locale?: string;
    /** The strings, as in @neura-kit/core/lang/<locale>; English fills any key left out. */
    messages?: i18n.Messages;
}

export interface NeuraKitContextValue {
    config: NeuraKitStyleConfig;
    locale: string;
    t: i18n.Translator['t'];
    button: ButtonDefaults;
}

const KEY: InjectionKey<ComputedRef<NeuraKitContextValue>> = Symbol('neura-kit');

function contextFor(options: NeuraKitOptions): NeuraKitContextValue {
    const config = options.config ?? {};
    const locale = options.locale || 'en';
    const translator = i18n.createTranslator({ locale, messages: options.messages ?? en, fallback: en });

    return { config, locale, t: translator.t, button: buttonDefaults(config) };
}

const fallback = computed(() => contextFor({}));

/** The plugin form: `app.use(createNeuraKit(options))`. Reactive options are followed. */
export function createNeuraKit(options: NeuraKitOptions = {}) {
    return {
        install(app: App) {
            app.provide(KEY, computed(() => contextFor(options)));
        },
    };
}

export const NeuraKitProvider = defineComponent({
    name: 'NeuraKitProvider',
    props: {
        config: { type: Object as PropType<NeuraKitStyleConfig>, default: undefined },
        locale: { type: String, default: 'en' },
        messages: { type: Object as PropType<i18n.Messages>, default: undefined },
    },
    setup(props, { slots }) {
        provide(KEY, computed(() => contextFor(props)));

        return () => slots.default?.();
    },
});

/** The config, locale and translator in effect: `useNeuraKit().value.t('close')`. */
export function useNeuraKit(): ComputedRef<NeuraKitContextValue> {
    return inject(KEY, fallback);
}
