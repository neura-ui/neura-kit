<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Vite;
use InvalidArgumentException;
use Neura\Kit\Facades\NeuraFont;
use Neura\Kit\Services\FontService;
use Neura\Kit\Support\Typography\FontPresets;
use Neura\Kit\Tests\TestCase;

/**
 * The fonts of the page, as Laravel writes them. typography.json holds the CSS of each case:
 * tests/js/typography/service.test.ts asks resources/js/core/typography.ts for the same.
 * Rewrite it with NEURA_KIT_UPDATE_FIXTURES=1.
 */
class FontServiceTest extends TestCase
{
    private const FIXTURE = __DIR__.'/../fixtures/typography.json';

    /** @return list<array<string, mixed>> */
    private static function cases(): array
    {
        $presets = array_map(fn (string $preset): array => ['preset' => $preset], array_keys(FontPresets::PRESETS));
        $families = array_map(fn (string $family): array => [FontPresets::FAMILIES[$family]['kind'] => $family, 'load' => 'files'], array_keys(FontPresets::FAMILIES));

        return [
            [],
            ...$presets,
            ...$families,
            ['load' => 'files'],
            ['load' => 'bunny'],
            ['load' => false, 'sans' => 'inter'],
            ['preset' => 'editorial', 'load' => 'bunny'],
            ['preset' => 'geist', 'sans' => 'manrope', 'heading' => null, 'load' => 'bunny'],
            ['sans' => "'Brand', sans-serif", 'heading' => 'system', 'mono' => 'system', 'serif' => 'system'],
            ['scale' => 1],
            ['scale' => 0.95],
            ['scale' => 1.0625],
            ['scale' => 1.333],
            ['scale' => 1.1, 'sizes' => ['ui' => '0.8rem', '2xl' => 'clamp(1.25rem, 3vw, 1.5rem)']],
            ['weights' => ['medium' => 450, 'semibold' => 550], 'preset' => 'inter', 'load' => 'bunny'],
            ['tracking' => '-0.01em', 'headingTracking' => '-0.03em', 'features' => "'cv11', 'ss03'", 'smoothing' => 'antialiased'],
            ['smoothing' => 'auto', 'sizes' => [], 'weights' => [], 'faces' => []],
            ['faces' => [
                ['family' => 'Brand', 'src' => '/fonts/brand.woff2', 'weight' => '100 900'],
                ['family' => 'Brand', 'src' => 'https://cdn.example.com/brand-italic.woff?v=2', 'weight' => 600, 'style' => 'italic'],
            ], 'sans' => "'Brand', sans-serif", 'load' => 'files'],
        ];
    }

    /** @return list<array<string, mixed>> */
    private static function refused(): array
    {
        return [
            ['preset' => 'comic'],
            ['preset' => 'constructor'],
            ['scale' => 0.5],
            ['scale' => 2],
            ['sizes' => ['huge' => '9rem']],
            ['sizes' => ['ui' => '1rem; color: red']],
            ['weights' => ['heavy' => 900]],
            ['weights' => ['bold' => '700}']],
            ['sans' => 'x}</style><script>alert(1)</script>'],
            ['sans' => 'a; background: url(//evil.test)'],
            ['heading' => 'url(//evil.test)'],
            ['mono' => 'a /* b'],
            ['tracking' => '1px } body { display: none'],
            ['features' => "'cv11'; @import 'x'"],
            ['headingTracking' => '\\7d'],
            ['faces' => [['family' => 'A', 'src' => 'javascript:alert(1)']]],
            ['faces' => [['family' => 'A', 'src' => 'x") } body { color: red']]],
            ['faces' => [['family' => 'A', 'src' => "/a.woff2\n"]]],
            ['faces' => [['family' => 'A}', 'src' => '/a.woff2']]],
            ['faces' => [['family' => 'A', 'src' => '/a.woff2', 'weight' => '400;']]],
        ];
    }

    public function test_the_style_sheet_of_every_setting_is_frozen(): void
    {
        $cases = array_map(function (array $settings): array {
            $fonts = new FontService($settings);

            return ['settings' => (object) $settings, 'css' => $fonts->css(), 'link' => $fonts->link()];
        }, self::cases());

        $json = json_encode(['cases' => $cases, 'refused' => self::refused()], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)."\n";

        if (getenv('NEURA_KIT_UPDATE_FIXTURES')) {
            file_put_contents(self::FIXTURE, $json);
        }

        $this->assertSame(file_get_contents(self::FIXTURE), $json);
        $this->assertSame('', $cases[0]['css'], 'nothing asked, nothing written');
    }

    public function test_what_is_not_a_font_setting_is_refused(): void
    {
        foreach (self::refused() as $settings) {
            try {
                (new FontService($settings))->css();
                $this->fail(json_encode($settings).' was let through');
            } catch (InvalidArgumentException $refused) {
                $this->assertStringStartsWith('[neura-kit] typography.', $refused->getMessage());
            }
        }
    }

    public function test_a_refused_setting_leaves_those_in_place(): void
    {
        NeuraFont::use('geist');

        try {
            NeuraFont::set(['sans' => '</style>']);
            $this->fail('let through');
        } catch (InvalidArgumentException) {
            $this->assertSame(['preset' => 'geist'], NeuraFont::settings());
        }
    }

    public function test_the_directive_writes_what_the_config_and_the_request_ask(): void
    {
        $this->assertSame('', trim(Blade::render('@neuraFonts')));

        config(['neura-kit.typography' => ['preset' => 'inter', 'sizes' => ['ui' => '1rem']]]);
        $this->app->forgetScopedInstances();
        NeuraFont::set(['heading' => 'newsreader', 'sizes' => ['sm' => '2rem']]);

        $html = Blade::render('<head>@neuraFonts</head>');
        $this->assertStringContainsString('<style data-neura-fonts>', $html);
        $this->assertStringContainsString('--font-sans: "Inter Variable"', $html);
        $this->assertStringContainsString('--font-heading: "Newsreader Variable"', $html);
        $this->assertStringContainsString('--text-ui: 1rem', $html);
        $this->assertStringContainsString('--text-sm: 2rem', $html);

        $this->app->forgetScopedInstances();
        $this->assertStringNotContainsString('Newsreader', NeuraFont::css(), 'the next request starts from the config');
    }

    public function test_the_head_links_the_hosted_files_and_carries_the_nonce(): void
    {
        Vite::useCspNonce('abc');
        $head = NeuraFont::set(['preset' => 'geist', 'load' => 'bunny'])->head();

        $this->assertStringContainsString('<link rel="preconnect" href="https://fonts.bunny.net" crossorigin>', $head);
        $this->assertStringContainsString('<link rel="stylesheet" href="https://fonts.bunny.net/css?family=geist:400,500,600,700|geist-mono:400,500,600,700&amp;display=swap">', $head);
        $this->assertStringContainsString('<style data-neura-fonts nonce="abc">', $head);
    }

    public function test_the_head_asks_first_for_the_files_the_build_holds(): void
    {
        $this->app->usePublicPath($public = sys_get_temp_dir().'/neura-kit-fonts-'.bin2hex(random_bytes(6)));

        try {
            File::ensureDirectoryExists("{$public}/build");
            File::put("{$public}/build/manifest.json", json_encode(['resources/css/app.css' => ['file' => 'assets/app-1.css', 'assets' => [
                'assets/inter-latin-wght-normal-AB12.woff2', 'assets/inter-latin-ext-wght-normal-CD34.woff2', 'assets/inter-greek-wght-normal-EF56.woff2',
                'assets/jetbrains-mono-latin-wght-normal-GH78.woff2', 'assets/newsreader-latin-wght-normal-IJ90.woff2',
            ]]]));

            $files = fn (): array => preg_match_all('~rel="preload"[^>]*href="[^"]*/build/assets/([^"]+)"~', app(FontService::class)->head(), $found) ? $found[1] : [];

            $this->assertSame(['inter-latin-wght-normal-AB12.woff2', 'newsreader-latin-wght-normal-IJ90.woff2'], $files(), 'set in vite.config.js: all but the code font');
            NeuraFont::use('inter');
            $this->assertSame(['inter-latin-wght-normal-AB12.woff2'], $files(), "the text's, in Latin");
            NeuraFont::use('editorial');
            $this->assertSame(['inter-latin-wght-normal-AB12.woff2', 'newsreader-latin-wght-normal-IJ90.woff2'], $files(), "and the headings'");

            File::put("{$public}/hot", 'http://localhost:5173');
            $this->assertSame([], $files(), 'nothing is built while Vite serves');
        } finally {
            File::deleteDirectory($public);
        }
    }
}
