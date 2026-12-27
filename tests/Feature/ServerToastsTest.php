<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use Neura\Kit\Facades\NeuraKit;
use Neura\Kit\Facades\NeuraToast;
use Neura\Kit\Middleware\ShareWithInertia;
use Neura\Kit\Services\NeuraKitService;
use Neura\Kit\Services\ToastService;
use Neura\Kit\Tests\TestCase;

/**
 * Toasts queued outside Livewire (a controller), shown by the next page: <neura::toast> in
 * Blade, the `neuraKit` Inertia prop for React and Vue.
 */
class ServerToastsTest extends TestCase
{
    protected function getPackageProviders($app)
    {
        $providers = parent::getPackageProviders($app);

        if (class_exists(\Inertia\ServiceProvider::class)) {
            $providers[] = \Inertia\ServiceProvider::class;
        }

        return $providers;
    }

    private function pending(): array
    {
        return app(ToastService::class)->pending();
    }

    public function test_the_neura_kit_facade_resolves(): void
    {
        $this->assertInstanceOf(NeuraKitService::class, NeuraKit::getFacadeRoot());
        $this->assertStringContainsString('NeuraKitModal.open', NeuraKit::openModal(['component' => 'edit-user']));
    }

    public function test_neura_kit_toast_takes_the_livewire_calls(): void
    {
        NeuraKit::toast('Saved')->success();
        NeuraKit::toast()->duration(0)->error('Payment failed');
        NeuraKit::toast()->content('Draft kept')->duration(6000)->warning();
        NeuraKit::toast('ignored')->info('Replaced');

        $this->assertSame(
            [['Saved', 'success', 4000], ['Payment failed', 'error', 0], ['Draft kept', 'warning', 6000], ['Replaced', 'info', 4000]],
            array_map(fn ($t) => [$t['content'], $t['type'], $t['duration']], $this->pending())
        );
    }

    public function test_the_neura_toast_facade_is_called_statically(): void
    {
        NeuraToast::warning('Low disk');
        NeuraToast::success('Saved', 1000);

        $this->assertSame(['Low disk', 'Saved'], array_column($this->pending(), 'content'));
        $this->assertSame(app(ToastService::class), NeuraToast::getFacadeRoot(), 'one queue per app');
    }

    public function test_the_neura_toast_alias_points_at_the_facade(): void
    {
        $aliases = json_decode(file_get_contents(__DIR__.'/../../composer.json'), true)['extra']['laravel']['aliases'];

        $this->assertSame(NeuraToast::class, ltrim($aliases['NeuraToast'], '\\'));
    }

    public function test_the_toast_region_shows_every_queued_toast_once(): void
    {
        NeuraKit::toast('Saved')->success();
        NeuraKit::toast('Mail sent')->info();

        $html = Blade::render('<x-neura::toast />');
        $config = $this->toastConfig($html);

        $this->assertSame(['Saved', 'Mail sent'], array_column($config['session'], 'content'));
        $this->assertSame([], $this->pending(), 'taken by the page that shows them');
        $this->assertNull($this->toastConfig(Blade::render('<x-neura::toast />'))['session'], 'not shown twice');
    }

    public function test_props_hand_the_toasts_over_once(): void
    {
        NeuraKit::toast('Saved')->success();

        $this->assertSame(['Saved'], array_column(NeuraKit::props()['toasts'], 'content'));
        $this->assertSame(['toasts' => []], NeuraKit::props());
    }

    public function test_an_inertia_page_receives_the_toasts(): void
    {
        $this->inertiaRoutes();

        $page = $this->get('/save', ['X-Inertia' => 'true'])->assertOk()->json();

        $this->assertSame('Users', $page['component']);
        $this->assertSame(['Saved'], array_column($page['props']['neuraKit']['toasts'], 'content'));
        $this->assertSame([], $this->pending());
    }

    public function test_a_partial_reload_still_receives_them(): void
    {
        $this->inertiaRoutes();

        $page = $this->get('/save', [
            'X-Inertia' => 'true',
            'X-Inertia-Partial-Component' => 'Users',
            'X-Inertia-Partial-Data' => 'users',
        ])->assertOk()->json();

        $this->assertEqualsCanonicalizing(['users', 'neuraKit'], array_keys($page['props']), 'only what was asked, plus the toasts');
        $this->assertSame(['Saved'], array_column($page['props']['neuraKit']['toasts'], 'content'));
    }

    public function test_a_redirect_after_a_post_brings_them_to_the_inertia_page(): void
    {
        $this->inertiaRoutes();

        $this->post('/users')->assertRedirect('/save');
        $this->assertSame(['Created'], array_column($this->pending(), 'content'), 'flashed for the next request');

        $page = $this->get('/save', ['X-Inertia' => 'true'])->assertOk()->json();
        $this->assertSame(['Created', 'Saved'], array_column($page['props']['neuraKit']['toasts'], 'content'));
    }

    public function test_like_any_flash_they_last_one_request(): void
    {
        $this->inertiaRoutes();

        $this->post('/users')->assertRedirect('/save');
        $this->getJson('/ping')->assertOk(); // a request in between that shows nothing

        $page = $this->get('/save', ['X-Inertia' => 'true'])->assertOk()->json();
        $this->assertSame(['Saved'], array_column($page['props']['neuraKit']['toasts'], 'content'), 'the toast of the POST is gone');
    }

    public function test_a_json_response_in_the_same_request_leaves_them_for_the_next_page(): void
    {
        $this->inertiaRoutes();
        NeuraToast::info('Queued before');

        $this->postJson('/upload')->assertOk()->assertExactJson(['ok' => true]);

        $this->assertSame(['Queued before', 'Uploaded'], array_column($this->pending(), 'content'), 'still queued');
    }

    public function test_the_middleware_alias_is_registered(): void
    {
        $this->assertSame(ShareWithInertia::class, $this->app['router']->getMiddleware()['neura-kit.inertia'] ?? null);
    }

    private function inertiaRoutes(): void
    {
        if (! class_exists(Inertia::class)) {
            $this->markTestSkipped('inertiajs/inertia-laravel is not installed.');
        }

        Route::middleware(['web', 'neura-kit.inertia'])->group(function () {
            Route::get('/save', function () {
                NeuraKit::toast('Saved')->success();

                return Inertia::render('Users', ['users' => [1, 2], 'filters' => fn () => ['x']]);
            });
            Route::post('/users', function () {
                NeuraKit::toast('Created')->success();

                return redirect('/save');
            });
            Route::get('/ping', fn () => response()->json(['ok' => true]));
            Route::post('/upload', function () {
                NeuraToast::success('Uploaded');

                return response()->json(['ok' => true]);
            });
        });
    }

    private function toastConfig(string $html): array
    {
        $this->assertSame(1, preg_match('/x-data="neuraToast\((.*?)\)"/s', $html, $match), 'the toast region is rendered');

        return json_decode(html_entity_decode($match[1], ENT_QUOTES), true);
    }
}
