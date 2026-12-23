<?php

declare(strict_types=1);

namespace Neura\Kit\Services;

use Illuminate\Support\Facades\Vite;
use InvalidArgumentException;
use Neura\Kit\Support\Typography\FontPresets;

/**
 * The fonts of every component, for the request: config('neura-kit.typography'), and what the
 * app changes on it, for a tenant or a user. `@neuraFonts` writes them in the page's <head>.
 *
 *     NeuraFont::use('geist');
 *     NeuraFont::set(['heading' => 'newsreader', 'scale' => 0.95]);
 *
 * What it writes wins over the theme the assets were built with, so no build is needed. The
 * settings are those of `neuraKit({ typography })` in vite.config.js, in resources/js/core/typography.ts:
 * tests/fixtures/typography.json holds the two to the same CSS.
 *
 * @phpstan-type Typography array{preset?: string|null, sans?: string|null, serif?: string|null, mono?: string|null, heading?: string|null, scale?: int|float|null, sizes?: array<string, string>, weights?: array<string, int>, tracking?: string|null, headingTracking?: string|null, features?: string|null, smoothing?: string|null, faces?: list<array{family: string, src: string, weight?: int|string, style?: string}>, load?: string|false|null}
 */
class FontService
{
    private const ROLES = ['sans', 'serif', 'mono', 'heading'];

    /** @var array<string, mixed> */
    private array $settings;

    /** @param  array<string, mixed>  $settings */
    public function __construct(array $settings = [])
    {
        $this->settings = $settings;
    }

    /** One of the kit's pairings: presets() lists them. */
    public function use(string $preset): static
    {
        return $this->set(['preset' => $preset]);
    }

    /**
     * Lays settings over those in place. A null takes one back out.
     *
     * @param  array<string, mixed>  $settings
     */
    public function set(array $settings): static
    {
        $before = $this->settings;
        $this->settings = [...$before, ...$settings];

        foreach (['sizes', 'weights'] as $list) {
            if (isset($before[$list], $settings[$list])) {
                $this->settings[$list] = [...$before[$list], ...$settings[$list]];
            }
        }

        try {
            $this->css();
        } catch (InvalidArgumentException $refused) {
            $this->settings = $before;

            throw $refused;
        }

        return $this;
    }

    /** @return array<string, mixed> */
    public function settings(): array
    {
        return $this->settings;
    }

    /** @return list<string> */
    public function presets(): array
    {
        return array_keys(FontPresets::PRESETS);
    }

    /** @return array<string, string> Each family of the kit's, by the name the settings take. */
    public function families(): array
    {
        return array_map(fn (array $family): string => $family['name'], FontPresets::FAMILIES);
    }

    /**
     * The settings as the variables of the theme. Only what they change.
     *
     * @return array<string, string>
     */
    public function vars(): array
    {
        $settings = $this->settled();
        $vars = [];

        // A preset is whole: over another, it takes back the headings, the code font and the
        // spacing it does not name.
        $whole = ! empty($settings['preset']);

        foreach (self::ROLES as $role) {
            $value = $settings[$role] ?? ($whole && $role === 'mono' ? 'system' : null);

            if ($value) {
                $vars["--font-{$role}"] = $this->stack((string) $value, $role);
            } elseif ($whole && $role === 'heading') {
                $vars['--font-heading'] = 'initial';
            }
        }

        $scale = $settings['scale'] ?? 1;
        if (! is_numeric($scale) || $scale < 0.75 || $scale > 1.5) {
            $this->refuse('scale', "{$scale} is not between 0.75 and 1.5.");
        }

        if (isset($settings['scale'])) {
            $vars['--nk-text-scale'] = $this->number((float) $scale);
            foreach (FontPresets::SIZES as $size => $rem) {
                $vars["--text-{$size}"] = $this->number($rem * (float) $scale).'rem';
            }
        }

        foreach ($settings['sizes'] ?? [] as $size => $value) {
            $this->among($size, FontPresets::SIZES, 'sizes');
            $vars["--text-{$size}"] = $this->plain($value, "sizes.{$size}");
        }

        foreach ($settings['weights'] ?? [] as $weight => $value) {
            $this->among($weight, FontPresets::WEIGHTS, 'weights');
            $vars["--font-weight-{$weight}"] = $this->plain($value, "weights.{$weight}");
        }

        if (! empty($settings['headingTracking'])) {
            $vars['--tracking-heading'] = $this->plain($settings['headingTracking'], 'headingTracking');
        }

        // The text with no style of its own takes the page's (resources/css/typography.css).
        $tracking = $settings['tracking'] ?? ($whole ? 'normal' : null);

        if (isset($vars['--text-base'])) {
            $vars['--nk-page-size'] = 'var(--text-base)';
        }

        if (isset($vars['--font-weight-normal'])) {
            $vars['--nk-page-weight'] = 'var(--font-weight-normal)';
        }

        if ($tracking) {
            $vars['--nk-page-tracking'] = $this->plain($tracking, 'tracking');
        }

        if (! empty($settings['features'])) {
            $vars['--nk-page-features'] = $this->plain($settings['features'], 'features');
        }

        if (! empty($settings['smoothing'])) {
            $antialiased = $settings['smoothing'] === 'antialiased';
            $vars['--nk-page-smoothing'] = $antialiased ? 'antialiased' : 'auto';
            $vars['--nk-page-smoothing-moz'] = $antialiased ? 'grayscale' : 'auto';
        }

        return $vars;
    }

    /** The settings as a style sheet. */
    public function css(): string
    {
        $vars = $this->vars();
        $lines = implode('', array_map(fn (string $name, string $value): string => "  {$name}: {$value};\n", array_keys($vars), $vars));

        return implode("\n", array_filter([$vars ? ":root {\n{$lines}}\n" : '', $this->rules()]));
    }

    /** The style sheet to link when `load` is `bunny`. */
    public function link(): ?string
    {
        $settings = $this->settled();
        $families = ($settings['load'] ?? null) === 'bunny' ? $this->used($settings) : [];

        if (! $families) {
            return null;
        }

        $weights = array_unique(array_values([...FontPresets::WEIGHTS, ...($settings['weights'] ?? [])]));
        sort($weights);
        $weights = implode(',', $weights);

        return 'https://fonts.bunny.net/css?family='.implode('|', array_map(fn (string $family): string => "{$family}:{$weights}", $families)).'&display=swap';
    }

    /** What goes in <head>: the files the page needs first, then the settings. */
    public function head(): string
    {
        $tags = array_map(
            fn (string $file): string => '<link rel="preload" as="font" type="font/woff2" href="'.e($file).'" crossorigin>',
            $this->built()
        );

        if ($link = $this->link()) {
            $tags[] = '<link rel="preconnect" href="https://fonts.bunny.net" crossorigin>';
            $tags[] = '<link rel="stylesheet" href="'.e($link).'">';
        }

        if ($css = $this->css()) {
            $nonce = Vite::cspNonce();
            $tags[] = '<style data-neura-fonts'.($nonce ? ' nonce="'.e($nonce).'"' : '').">\n{$css}</style>";
        }

        return implode("\n", $tags);
    }

    /**
     * The files the app's build holds for the text, in Latin: those the first screen draws.
     *
     * @return list<string>
     */
    private function built(): array
    {
        $manifest = public_path('build/manifest.json');

        if (! is_file($manifest) || is_file(public_path('hot'))) {
            return [];
        }

        $settings = $this->settled();
        $wanted = array_filter([$settings['sans'] ?? null, $settings['heading'] ?? null], fn (?string $family): bool => isset(FontPresets::FAMILIES[$family ?? '']));
        // The families set in vite.config.js are not known here: any the build holds, but a code font.
        $wanted = $wanted ?: array_keys(array_filter(FontPresets::FAMILIES, fn (array $family): bool => $family['kind'] !== 'mono'));
        $files = [];

        foreach (json_decode((string) file_get_contents($manifest), true) ?: [] as $entry) {
            foreach ([$entry['file'] ?? '', ...($entry['assets'] ?? [])] as $file) {
                foreach ($wanted as $family) {
                    if (preg_match('~/'.preg_quote($family, '~').'-latin-wght-normal[^/]*\.woff2$~', $file)) {
                        $files[] = asset("build/{$file}");
                    }
                }
            }
        }

        return array_values(array_unique($files));
    }

    /** What is not a variable: the font files, their stand-ins, and the settings of the whole page. */
    private function rules(): string
    {
        $settings = $this->settled();
        $rules = [];

        foreach ($settings['faces'] ?? [] as $face) {
            $src = (string) ($face['src'] ?? '');
            if (! preg_match('~^(?!\s*(?:javascript|data):)[\w./:@%?=&\~+-]+$~iD', $src)) {
                $this->refuse('faces', "\"{$src}\" is not the address of a font.");
            }

            $family = str_replace('"', '', $this->plain($face['family'] ?? '', 'faces'));
            $style = ($face['style'] ?? null) === 'italic' ? 'italic' : 'normal';
            $weight = $this->plain($face['weight'] ?? 400, 'faces');
            $format = preg_match('/\.woff2$/i', $src) ? ' format("woff2")' : '';
            $rules[] = "@font-face {\n  font-family: \"{$family}\";\n  font-style: {$style};\n  font-weight: {$weight};\n  font-display: swap;\n  src: url(\"{$src}\"){$format};\n}";
        }

        if (! empty($settings['load'])) {
            foreach ($this->used($settings) as $family) {
                ['name' => $name, 'kind' => $kind, 'adjust' => $adjust] = FontPresets::FAMILIES[$family];
                if (! $adjust) {
                    continue;
                }

                [$size, $ascent, $descent] = array_map($this->number(...), $adjust);
                $local = $kind === 'serif' ? 'Times New Roman' : 'Arial';
                $rules[] = "@font-face {\n  font-family: \"{$name} Fallback\";\n  src: local(\"{$local}\");\n  size-adjust: {$size}%;\n  ascent-override: {$ascent}%;\n  descent-override: {$descent}%;\n  line-gap-override: 0%;\n}";
            }
        }

        return $rules ? implode("\n\n", $rules)."\n" : '';
    }

    /**
     * The settings with the preset's under them.
     *
     * @return array<string, mixed>
     */
    private function settled(): array
    {
        $given = array_filter($this->settings, fn (mixed $value): bool => $value !== null);
        // Files asked for with no family named: those of the kit's own look.
        $preset = $given['preset'] ?? (empty($given['load']) ? null : 'neura');

        if ($preset !== null) {
            $this->among($preset, FontPresets::PRESETS, 'preset');
        }

        return [...($preset === null ? [] : FontPresets::PRESETS[$preset]), ...$given];
    }

    /**
     * The kit's families the settings use, each once.
     *
     * @param  array<string, mixed>  $settings
     * @return list<string>
     */
    private function used(array $settings): array
    {
        $named = array_map(fn (string $role): mixed => $settings[$role] ?? null, self::ROLES);

        return array_values(array_unique(array_filter($named, fn (mixed $family): bool => is_string($family) && isset(FontPresets::FAMILIES[$family]))));
    }

    private function stack(string $value, string $role): string
    {
        if ($value === 'system') {
            return FontPresets::SYSTEM[$role === 'heading' ? 'sans' : $role];
        }

        if (! isset(FontPresets::FAMILIES[$value])) {
            return $this->plain($value, $role);
        }

        ['name' => $name, 'kind' => $kind, 'adjust' => $adjust] = FontPresets::FAMILIES[$value];

        // The files name a variable font apart. Its stand-in is declared with `load`, and passed over without.
        return implode(', ', ["\"{$name} Variable\"", "\"{$name}\"", ...($adjust ? ["\"{$name} Fallback\""] : []), FontPresets::SYSTEM[$kind]]);
    }

    /** A value goes into a style sheet, maybe from a database: nothing in it may end its line. */
    private function plain(mixed $value, string $name): string
    {
        $text = is_scalar($value) ? trim((string) $value) : '';

        if ($text === '' || preg_match('~[;{}<>\\\\]|/\*|url\s*\(|@import~i', $text)) {
            $this->refuse($name, "\"{$text}\" is not a CSS value.");
        }

        return $text;
    }

    /** @param  array<string, mixed>  $known */
    private function among(string|int $value, array $known, string $name): void
    {
        if (! isset($known[$value])) {
            $this->refuse($name, "no \"{$value}\". There are ".implode(', ', array_keys($known)).'.');
        }
    }

    /** To four decimals, as JavaScript rounds and writes them. */
    private function number(int|float $value): string
    {
        return (string) (floor($value * 10000 + 0.5) / 10000);
    }

    private function refuse(string $name, string $why): never
    {
        throw new InvalidArgumentException("[neura-kit] typography.{$name}: {$why}");
    }
}
