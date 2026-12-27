<?php

declare(strict_types=1);

namespace Neura\Kit\Facades;

use Illuminate\Support\Facades\Facade;
use Neura\Kit\Services\FontService;

/**
 * @method static FontService use(string $preset)
 * @method static FontService set(array $settings)
 * @method static array settings()
 * @method static array presets()
 * @method static array families()
 * @method static array vars()
 * @method static string css()
 * @method static string|null link()
 * @method static string head()
 *
 * @see FontService
 */
class NeuraFont extends Facade
{
    /** The service is made anew for each request, and a facade would keep the first. */
    protected static $cached = false;

    protected static function getFacadeAccessor(): string
    {
        return FontService::class;
    }
}
