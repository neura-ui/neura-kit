<?php

declare(strict_types=1);

namespace Neura\Kit\Middleware;

use Closure;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\ResponseFactory;
use Neura\Kit\Facades\NeuraKit;
use Symfony\Component\HttpFoundation\Response;

/**
 * Shares NeuraKit::props() with every Inertia page under `neuraKit`: the toasts a controller
 * queued (NeuraKit::toast()->success()), for useServerToasts() in @neura-kit/react and
 * @neura-kit/vue. Add it to the web group, or the `neura-kit.inertia` alias to a route.
 *
 * The props are read only when Inertia builds a page, partial reloads included: a JSON or
 * file response does not take the toasts. They last as any flash does, until the end of the
 * next request (the page a redirect leads to). Without inertiajs/inertia-laravel, the
 * middleware does nothing.
 */
final class ShareWithInertia
{
    public function handle(Request $request, Closure $next): Response
    {
        if (class_exists(Inertia::class)) {
            $props = static fn (): array => NeuraKit::props();

            Inertia::share('neuraKit', method_exists(ResponseFactory::class, 'always') ? Inertia::always($props) : $props);
        }

        return $next($request);
    }
}
