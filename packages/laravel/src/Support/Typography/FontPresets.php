<?php

declare(strict_types=1);

namespace Neura\Kit\Support\Typography;

/**
 * The fonts the kit knows, and the pairings it offers. The one source of both sides:
 * scripts/export-tokens.php writes them to resources/js/core/font-presets.ts.
 *
 * Every family is free (SIL Open Font License) and has an npm package that holds its files:
 * @fontsource-variable/<key>.
 */
final class FontPresets
{
    /** What the browser draws until a family is there, or without it. */
    public const SYSTEM = [
        'sans' => 'ui-sans-serif, system-ui, sans-serif',
        'serif' => 'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif',
        'mono' => 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
    ];

    /**
     * `adjust` is what makes Arial (or Times New Roman) take the family's room while it loads, so
     * that no line moves when it comes: size-adjust, ascent-override and descent-override, in %.
     */
    public const FAMILIES = [
        'instrument-sans' => ['name' => 'Instrument Sans', 'kind' => 'sans', 'adjust' => [102.43, 94.7, 24.41]],
        'inter' => ['name' => 'Inter', 'kind' => 'sans', 'adjust' => [107.38, 90.21, 22.46]],
        'geist' => ['name' => 'Geist', 'kind' => 'sans', 'adjust' => [103.03, 97.54, 28.63]],
        'source-sans-3' => ['name' => 'Source Sans 3', 'kind' => 'sans', 'adjust' => [93.63, 109.37, 42.72]],
        'manrope' => ['name' => 'Manrope', 'kind' => 'sans', 'adjust' => [103.25, 103.24, 29.05]],
        'plus-jakarta-sans' => ['name' => 'Plus Jakarta Sans', 'kind' => 'sans', 'adjust' => [104.85, 99.0, 21.17]],
        'newsreader' => ['name' => 'Newsreader', 'kind' => 'serif', 'adjust' => [104.15, 70.57, 25.44]],
        'geist-mono' => ['name' => 'Geist Mono', 'kind' => 'mono', 'adjust' => null],
        'jetbrains-mono' => ['name' => 'JetBrains Mono', 'kind' => 'mono', 'adjust' => null],
        'source-code-pro' => ['name' => 'Source Code Pro', 'kind' => 'mono', 'adjust' => null],
    ];

    /** `neura` is the kit's own look: what an app has when it asks for nothing. */
    public const PRESETS = [
        'neura' => ['sans' => 'instrument-sans'],
        'system' => ['sans' => 'system'],
        'inter' => ['sans' => 'inter', 'mono' => 'jetbrains-mono', 'tracking' => '-0.006em'],
        'geist' => ['sans' => 'geist', 'mono' => 'geist-mono'],
        'source' => ['sans' => 'source-sans-3', 'mono' => 'source-code-pro'],
        'manrope' => ['sans' => 'manrope', 'mono' => 'jetbrains-mono'],
        'jakarta' => ['sans' => 'plus-jakarta-sans', 'mono' => 'jetbrains-mono'],
        'editorial' => ['sans' => 'inter', 'heading' => 'newsreader', 'mono' => 'jetbrains-mono'],
    ];

    /** The kit's text sizes, in rem: Tailwind's, and four of its own between them. */
    public const SIZES = [
        'micro' => 0.625,
        'mini' => 0.6875,
        'xs' => 0.75,
        'ui' => 0.8125,
        'sm' => 0.875,
        'lead' => 0.9375,
        'base' => 1,
        'lg' => 1.125,
        'xl' => 1.25,
        '2xl' => 1.5,
        '3xl' => 1.875,
        '4xl' => 2.25,
        '5xl' => 3,
        '6xl' => 3.75,
        '7xl' => 4.5,
        '8xl' => 6,
        '9xl' => 8,
    ];

    public const WEIGHTS = ['normal' => 400, 'medium' => 500, 'semibold' => 600, 'bold' => 700];
}
