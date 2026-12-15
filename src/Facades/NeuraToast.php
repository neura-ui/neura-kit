<?php

declare(strict_types=1);

namespace Neura\Kit\Facades;

use Illuminate\Support\Facades\Facade;
use Neura\Kit\Services\ToastService;

/**
 * @method static void success(string $content, int $duration = 4000)
 * @method static void warning(string $content, int $duration = 4000)
 * @method static void error(string $content, int $duration = 4000)
 * @method static void info(string $content, int $duration = 4000)
 * @method static void flash(string $content, string $type = 'info', int $duration = 4000)
 * @method static array pending()
 * @method static array pull()
 *
 * @see ToastService
 */
class NeuraToast extends Facade
{
    protected static function getFacadeAccessor(): string
    {
        return ToastService::class;
    }
}
