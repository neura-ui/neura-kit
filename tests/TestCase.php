<?php

namespace Neura\Kit\Tests;

use Neura\Kit\NeuraKitServiceProvider;
use Orchestra\Testbench\TestCase as OrchestraTestCase;

abstract class TestCase extends OrchestraTestCase
{
    protected function getPackageProviders($app)
    {
        $providers = [];

        if (class_exists(\Livewire\LivewireServiceProvider::class)) {
            $providers[] = \Livewire\LivewireServiceProvider::class;
        }

        $providers[] = NeuraKitServiceProvider::class;

        // The kit's icons fall back to wireui/heroicons (a dependency the app discovers itself).
        if (class_exists(\WireUi\Heroicons\HeroiconsServiceProvider::class)) {
            $providers[] = \WireUi\Heroicons\HeroiconsServiceProvider::class;
        }

        if (class_exists(\BladeUI\Icons\BladeIconsServiceProvider::class)) {
            $providers[] = \BladeUI\Icons\BladeIconsServiceProvider::class;
        }

        if (class_exists(\BladeUI\Heroicons\BladeHeroiconsServiceProvider::class)) {
            $providers[] = \BladeUI\Heroicons\BladeHeroiconsServiceProvider::class;
        }

        return $providers;
    }

    protected function getEnvironmentSetUp($app)
    {
        $app['config']->set('view.paths', [
            __DIR__.'/../packages/laravel/resources/views',
            resource_path('views'),
        ]);

        $app['config']->set('app.key', 'base64:'.base64_encode(random_bytes(32)));

        $app['config']->set('neura-kit.routes.middleware', ['web']);
        $app['config']->set('neura-kit.routes.throttle', null);

        view()->share('errors', new \Illuminate\Support\ViewErrorBag);

        // Laravel 12.78 and 13.49 escape the classes `@class` writes (`[&amp;_svg]`), which a browser
        // reads the same. The fixtures hold them as written, on every version.
        \Illuminate\Support\Facades\Blade::directive('class', fn (string $classes): string => 'class="<?php echo \Illuminate\Support\Arr::toCssClasses('.$classes.'); ?>"');
    }

    protected function setUp(): void
    {
        parent::setUp();

        if (class_exists(\Livewire\Livewire::class)) {
            \Livewire\Livewire::component('test-component', Support\TestLivewireStub::class);
            \Livewire\Livewire::component('test-livewire-component', Support\TestLivewireStub::class);
        }

        $this->loadRoutesFrom();

        if (class_exists(\BladeUI\Icons\Factory::class) && $this->app->bound(\BladeUI\Icons\Factory::class)) {
            try {
                $factory = $this->app->make(\BladeUI\Icons\Factory::class);
                $factory->registerComponents();
            } catch (\Exception $e) {
            }
        }
    }

    /**
     * Render non-ASCII characters the way Laravel 13 prints them inside `Js::from()`.
     *
     * Laravel 13 encodes with JSON_UNESCAPED_UNICODE, Laravel 11 and 12 do not: there "é" comes
     * out as a JSON escape (a backslash, "u", four hex digits), with the backslash doubled once
     * the JSON sits inside `JSON.parse('...')`. The browser reads both the same, so tests compare
     * the decoded text. Escapes below 0x80 (quotes, apostrophes, tags) are left alone, since every
     * supported version prints those.
     */
    protected function unescapeUnicode(string $html): string
    {
        $slashes = '\\\\{1,2}';
        $pair = $slashes.'u[dD][89abAB][0-9a-fA-F]{2}'.$slashes.'u[dD][c-fC-F][0-9a-fA-F]{2}';
        $single = $slashes.'u(?:00[89a-fA-F][0-9a-fA-F]|0[1-9a-fA-F][0-9a-fA-F]{2}|[1-9a-fA-F][0-9a-fA-F]{3})';

        return preg_replace_callback(
            '/'.$pair.'|'.$single.'/',
            static fn (array $match): string => json_decode('"'.str_replace('\\\\', '\\', $match[0]).'"') ?? $match[0],
            $html
        );
    }

    protected function loadRoutesFrom(): void
    {
        \Illuminate\Support\Facades\Route::get('/neura-kit/lang/{locale}.json', \Neura\Kit\Actions\Translation\GetTranslations::class)
            ->name('neura-kit.translations');

        $middleware = config('neura-kit.routes.middleware', ['web']);
        $throttle = config('neura-kit.routes.throttle');
        if (filled($throttle)) {
            $middleware[] = 'throttle:'.$throttle;
        }

        \Illuminate\Support\Facades\Route::middleware($middleware)->prefix('neura-kit')->group(function () {
            \Illuminate\Support\Facades\Route::post('/upload/chunks', \Neura\Kit\Actions\Upload\UploadChunk::class)
                ->name('neura-kit.upload.chunks');

            \Illuminate\Support\Facades\Route::get('/upload/file/{uuid}', \Neura\Kit\Actions\Upload\GetUploadedFile::class)
                ->name('neura-kit.upload.file');

            \Illuminate\Support\Facades\Route::post('/editor/upload-image', \Neura\Kit\Actions\Editor\UploadEditorImage::class)
                ->name('neura-kit.editor.upload-image');

            \Illuminate\Support\Facades\Route::post('/editor/export', \Neura\Kit\Actions\Editor\ExportDocument::class)
                ->name('neura-kit.editor.export');

            \Illuminate\Support\Facades\Route::post('/editor/import', \Neura\Kit\Actions\Editor\ImportDocument::class)
                ->name('neura-kit.editor.import');
        });
    }
}
