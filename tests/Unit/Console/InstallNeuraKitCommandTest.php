<?php

namespace Neura\Kit\Tests\Unit\Console;

use Illuminate\Support\Facades\File;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\DataProvider;

/** neura-kit:install on an app of its own, in a folder thrown away after. */
class InstallNeuraKitCommandTest extends TestCase
{
    private const KIT = 'vendor/neura-ui/neura-kit/packages/laravel';

    private string $root;

    protected function setUp(): void
    {
        parent::setUp();

        $this->root = sys_get_temp_dir().'/neura-kit-install-'.bin2hex(random_bytes(6));
        $this->write(self::KIT.'/resources/js/index.ts', '');
        $this->app->setBasePath($this->root);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->root);

        parent::tearDown();
    }

    public function test_a_new_app_gets_the_plugin_and_what_tailwind_scans(): void
    {
        $this->write('vite.config.js', "import { defineConfig } from 'vite';\n\nexport default defineConfig({ plugins: [] });\n");
        $this->write('resources/css/app.css', "@import 'tailwindcss';\n");

        $this->artisan('neura-kit:install')->assertExitCode(0);

        $this->assertStringContainsString("import neuraKit from './".self::KIT."/resources/js/index.ts';", $this->read('vite.config.js'));
        $this->assertStringContainsString("@source '../../".self::KIT.'/**/', $this->read('resources/css/app.css'));
    }

    public function test_an_app_that_comes_from_3x_follows_the_move(): void
    {
        $this->write('vite.config.js', "import neuraKit from './vendor/neura-ui/neura-kit/resources/js/index.ts';\nexport default { plugins: [neuraKit({ appearance: { dark: 0.5 } })] };\n");
        $this->write('resources/css/app.css', "@import 'tailwindcss';\n@source '../../vendor/neura-ui/neura-kit/src/**/*.php';\n@source '../../vendor/neura-ui/neura-kit/resources/views/**/*.blade.php';\n");
        $this->write('resources/js/app.js', "import Alpine from '../../vendor/neura-ui/neura-kit/resources/js/alpine.ts';\nimport './neura-kit/resources/mine.js';\n");

        $this->artisan('neura-kit:install')->assertExitCode(0);
        $once = $this->all();
        $this->artisan('neura-kit:install')->assertExitCode(0);

        $this->assertSame([
            'vite.config.js' => "import neuraKit from './".self::KIT."/resources/js/index.ts';\nexport default { plugins: [neuraKit({ appearance: { dark: 0.5 } })] };\n",
            'resources/css/app.css' => "@import 'tailwindcss';\n@source '../../".self::KIT."/src/**/*.php';\n@source '../../".self::KIT."/resources/views/**/*.blade.php';\n",
            'resources/js/app.js' => "import Alpine from '../../".self::KIT."/resources/js/alpine.ts';\nimport './neura-kit/resources/mine.js';\n",
        ], $once, 'the addresses alone, and the plugin set with options not added again');
        $this->assertSame($once, $this->all(), 'a second run changes nothing');
    }

    /** @return array<string, array{string, string}> The imports of a vite.config.js, and with the kit's, `KIT`. */
    public static function imports(): array
    {
        return [
            'on several lines' => ["import laravel from 'laravel-vite-plugin';\nimport {\n    defineConfig,\n    loadEnv,\n} from 'vite';\n", "import laravel from 'laravel-vite-plugin';\nimport {\n    defineConfig,\n    loadEnv,\n} from 'vite';\nKIT\n"],
            'with names after a default' => ["import vite, {\n    loadEnv\n}\nfrom \"vite\"\n", "import vite, {\n    loadEnv\n}\nfrom \"vite\"\nKIT\n"],
            'for what it does' => ["import { a } from 'a';\nimport './env.js'; // first\n", "import { a } from 'a';\nimport './env.js'; // first\nKIT\n"],
            'loaded later' => ["import a from 'a';\nconst b = await import('b');\n", "import a from 'a';\nKIT\nconst b = await import('b');\n"],
            'none' => ['', "KIT\n"],
        ];
    }

    #[DataProvider('imports')]
    public function test_the_plugin_is_imported_after_the_others(string $imports, string $expected): void
    {
        $this->write('vite.config.js', $imports."\nexport default {\n    plugins: [],\n};\n");

        $this->artisan('neura-kit:install')->assertExitCode(0);

        $plugin = "import neuraKit from './".self::KIT."/resources/js/index.ts';";
        $this->assertStringStartsWith(str_replace('KIT', $plugin, $expected)."\nexport default {", $this->read('vite.config.js'));
    }

    private function all(): array
    {
        $files = ['vite.config.js', 'resources/css/app.css', 'resources/js/app.js'];

        return array_combine($files, array_map($this->read(...), $files));
    }

    private function read(string $path): string
    {
        return File::get("{$this->root}/{$path}");
    }

    private function write(string $path, string $content): void
    {
        File::ensureDirectoryExists(dirname("{$this->root}/{$path}"));
        File::put("{$this->root}/{$path}", $content);
    }
}
