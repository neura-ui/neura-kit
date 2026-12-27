<?php

namespace Neura\Kit;

use Illuminate\Contracts\Foundation\CachesRoutes;
use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\ServiceProvider;
use Livewire\Exceptions\MethodNotFoundException;
use Livewire\Livewire;

use function Livewire\on;

class NeuraKitServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->mergeConfigFrom(__DIR__.'/../config/neura-kit.php', 'neura-kit');

        // The roots of the NeuraKit and NeuraToast facades.
        $this->app->singleton('neura-kit', fn () => new Services\NeuraKitService);
        $this->app->singleton(Services\ToastService::class);
        // One per request: a page's fonts are not the next visitor's.
        $this->app->scoped(Services\FontService::class, fn ($app) => new Services\FontService((array) $app['config']->get('neura-kit.typography', [])));

        $this->app->singleton('neura.compiler', function ($app) {
            return new NeuraTagCompiler(
                $app['blade.compiler']->getClassComponentAliases(),
                $app['blade.compiler']->getClassComponentNamespaces(),
                $app['blade.compiler']
            );
        });
    }

    public function boot(): void
    {
        $this->configurePublishing();
        $this->registerHelpers();
        $this->bootComponentPath();
        $this->bootTagCompiler();
        $this->configureComponents();
        $this->registerRoutes();
        $this->loadTranslations();
    }

    protected function loadTranslations(): void
    {
        $this->loadJsonTranslationsFrom(__DIR__.'/../resources/lang');
    }

    protected function configurePublishing(): void
    {
        if (! $this->app->runningInConsole()) {
            return;
        }

        $this->commands([
            Console\InstallNeuraKitCommand::class,
            Console\InstallDependenciesCommand::class,
            Console\MakeModalCommand::class,
            Console\MakeTableCommand::class,
            Console\MakeSpotlightCommand::class,
        ]);

        $this->publishes([
            __DIR__.'/../config/neura-kit.php' => config_path('neura-kit.php'),
        ], 'neura-config');

        $this->publishes([
            __DIR__.'/../resources/views/neura' => resource_path('views/neura'),
        ], 'neura-views');

        $this->publishes([
            __DIR__.'/../resources/js' => resource_path('js/neura-kit'),
            __DIR__.'/../resources/css' => resource_path('css/neura-kit'),
        ], 'neura-assets');

        $this->publishes([
            __DIR__.'/../resources/lang' => lang_path(),
        ], 'neura-lang');
    }

    protected function registerHelpers(): void
    {
        if (! function_exists('neura_trans')) {
            require_once __DIR__.'/Helpers.php';
        }
    }

    protected function bootComponentPath(): void
    {
        $packageViews = realpath(__DIR__.'/../resources/views');
        $packageNeura = realpath(__DIR__.'/../resources/views/neura');
        $appNeura = resource_path('views/neura');

        if ($packageViews) {
            $this->loadViewsFrom($packageViews, 'neura-kit');
        }

        if (file_exists($appNeura) && is_dir($appNeura)) {
            $this->loadViewsFrom($appNeura, 'neura');
            Blade::anonymousComponentPath($appNeura, 'neura');
        }

        if ($packageNeura) {
            $this->loadViewsFrom($packageNeura, 'neura');
            Blade::anonymousComponentPath($packageNeura, 'neura');
        }
    }

    protected function bootTagCompiler(): void
    {
        $compiler = $this->app->make('neura.compiler');

        app('blade.compiler')->precompiler(function ($string) use ($compiler) {
            if (stripos($string, '<neura::') === false) {
                return $string;
            }

            return $compiler->compile($string);
        });
    }

    protected function configureComponents(): void
    {
        if (class_exists(Livewire::class)) {
            Livewire::component('neura-kit.modal-manager', Components\Atoms\ModalManager::class);
            Livewire::component('neura-kit.sideover-manager', Components\Atoms\SideoverManager::class);
            Livewire::component('neura-kit.floating-window-manager', Components\Atoms\FloatingWindowManager::class);
            Livewire::component('neura-kit.spotlight-manager', Components\Atoms\SpotlightManager::class);

            // A table may have these public; what they give is for its view. The browser would be told
            // the columns the table does not show, and what its query asks.
            on('call', function (object $component, string $method): void {
                if ($component instanceof Components\Atoms\Table && in_array($method, ['data', 'query', 'columns', 'visibleColumns', 'getFilterableColumns'], true)) {
                    throw new MethodNotFoundException($method);
                }
            });
        }

        $this->app['router']->aliasMiddleware('neura-kit.inertia', Middleware\ShareWithInertia::class);

        Blade::directive('neuraFonts', fn (): string => '<?php echo app(\\'.Services\FontService::class.'::class)->head(); ?>');

        // @aware, from the component a part is written in and no other. What the part's own tag says comes first.
        Blade::directive('neuraAware', fn (string $expression): string => '<?php foreach (\\'.Support\ComponentOwner::class."::given({$expression}) as \$__key => \$__value) { if (! array_key_exists(\$__key, get_defined_vars())) { \$\$__key = \$__value; } } unset(\$__key, \$__value); ?>");

        Blade::directive('neuraKit', function () {
            return "<?php echo view('neura-kit::components.neura-kit-managers')->render(); ?>";
        });
    }

    protected function registerRoutes(): void
    {
        /** @var CachesRoutes $app */
        $app = $this->app;
        if ($app->routesAreCached()) {
            return;
        }

        // Each endpoint is a single-purpose invokable action under src/Actions,
        // so the route name and the class name describe the same thing.
        Route::get('/neura-kit/lang/{locale}.json', Actions\Translation\GetTranslations::class)
            ->name('neura-kit.translations');

        $middleware = $this->routeMiddleware();

        Route::middleware($middleware)->prefix('neura-kit')->group(function () {
            Route::post('/upload/chunks', Actions\Upload\UploadChunk::class)
                ->name('neura-kit.upload.chunks');

            Route::get('/upload/file/{uuid}', Actions\Upload\GetUploadedFile::class)
                ->name('neura-kit.upload.file');

            Route::post('/editor/upload-image', Actions\Editor\UploadEditorImage::class)
                ->name('neura-kit.editor.upload-image');

            // Document conversion, backed by Paperdoc.
            Route::post('/editor/export', Actions\Editor\ExportDocument::class)
                ->name('neura-kit.editor.export');

            Route::post('/editor/import', Actions\Editor\ImportDocument::class)
                ->name('neura-kit.editor.import');

            // Subdivisions of a country, prepared from open data the first time it is asked for.
            Route::get('/map/divisions/{country}/{level}', Actions\Map\GetMapDivisions::class)
                ->where(['country' => '[A-Za-z]{2,3}', 'level' => 'states|adm[1-5]'])
                ->name('neura-kit.map.divisions');
        });
    }

    /**
     * @return list<string>
     */
    protected function routeMiddleware(): array
    {
        $configured = config('neura-kit.routes.middleware', ['web']);

        if (is_string($configured)) {
            $configured = array_filter(array_map('trim', explode(',', $configured)));
        }

        $middleware = array_values(array_filter((array) $configured));

        $throttle = config('neura-kit.routes.throttle');

        if (filled($throttle) && ! in_array('throttle:'.$throttle, $middleware, true)) {
            $middleware[] = 'throttle:'.$throttle;
        }

        return $middleware ?: ['web'];
    }
}
