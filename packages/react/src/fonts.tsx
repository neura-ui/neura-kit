import { useEffect } from 'react';
import { fontsChanged } from '../../laravel/resources/js/shared/fonts';
import { typographyCSS, typographyLink, type NeuraKitTypography } from '../../laravel/resources/js/core/typography';

export type { FontFace, FontFamilyName, FontPresetName, NeuraKitTypography } from '../../laravel/resources/js/core/typography';

export interface FontsProps extends NeuraKitTypography {
    /** For a page whose Content-Security-Policy asks for one. */
    nonce?: string;
}

/**
 * The fonts of every component, over those of the theme: `@neuraFonts` in React. Once per page,
 * near its root:
 *
 *     <Fonts preset="geist" load="bunny" />
 *
 * Drawn on the server too, so the page never shows in another font first. Fonts that do not
 * change belong in the theme's Vite plugin: `neuraKitTheme({ typography })`.
 */
export function Fonts({ nonce, ...settings }: FontsProps) {
    const css = typographyCSS(settings);
    const href = typographyLink(settings);

    useEffect(fontsChanged, [css, href]);

    return (
        <>
            {href && <link rel="stylesheet" href={href} />}
            {css && <style data-neura-fonts="" nonce={nonce} dangerouslySetInnerHTML={{ __html: css }} />}
        </>
    );
}
