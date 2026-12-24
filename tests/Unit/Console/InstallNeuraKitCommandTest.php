<?php

namespace Neura\Kit\Tests\Unit\Console;

use Illuminate\Support\Facades\File;
use Neura\Kit\Tests\TestCase;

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
