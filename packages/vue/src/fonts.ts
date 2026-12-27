import { computed, defineComponent, h, onMounted, watch, type PropType } from 'vue';
import { fontsChanged } from '../../laravel/resources/js/shared/fonts';
import { typographyCSS, typographyLink, type FontFace, type FontPresetName, type NeuraKitTypography } from '../../laravel/resources/js/core/typography';

export type { FontFace, FontFamilyName, FontPresetName, NeuraKitTypography } from '../../laravel/resources/js/core/typography';

/**
 * The fonts of every component, over those of the theme: `@neuraFonts` in Vue. Once per page,
 * near its root:
 *
 *     <Fonts preset="geist" load="bunny" />
 *
 * Drawn on the server too, so the page never shows in another font first. Fonts that do not
 * change belong in the theme's Vite plugin: `neuraKitTheme({ typography })`.
 */
export const Fonts = defineComponent({
    name: 'Fonts',
    inheritAttrs: false,
    props: {
        preset: String as PropType<FontPresetName>,
        sans: String,
        serif: String,
        mono: String,
        heading: String,
        scale: Number,
        sizes: Object as PropType<NeuraKitTypography['sizes']>,
        weights: Object as PropType<NeuraKitTypography['weights']>,
        tracking: String,
        headingTracking: String,
        features: String,
        smoothing: String as PropType<NeuraKitTypography['smoothing']>,
        faces: Array as PropType<FontFace[]>,
        load: { type: [String, Boolean] as PropType<NeuraKitTypography['load']>, default: undefined },
        /** For a page whose Content-Security-Policy asks for one. */
        nonce: String,
    },
    setup(props) {
        const sheet = computed(() => {
            const { nonce: _, ...settings } = props;

            return { css: typographyCSS(settings as NeuraKitTypography), href: typographyLink(settings as NeuraKitTypography) };
        });

        onMounted(fontsChanged);
        watch(() => sheet.value.css + sheet.value.href, fontsChanged, { flush: 'post' });

        return () => [
            sheet.value.href ? h('link', { rel: 'stylesheet', href: sheet.value.href }) : null,
            sheet.value.css ? h('style', { 'data-neura-fonts': '', nonce: props.nonce, innerHTML: sheet.value.css }) : null,
        ];
    },
});
