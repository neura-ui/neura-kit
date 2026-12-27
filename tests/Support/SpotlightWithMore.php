<?php

namespace Neura\Kit\Tests\Support;

use Neura\Kit\Components\Atoms\SpotlightManager;

/** An app's own: with a method for its results, one it keeps to itself, and an ear on what it streams. */
class SpotlightWithMore extends SpotlightManager
{
    public static array $called = [];

    public array $streamed = [];

    public function refreshStock(): void
    {
        self::$called[] = 'refreshStock';
    }

    protected function purge(): void
    {
        self::$called[] = 'purge';
    }

    public function stream(...$arguments)
    {
        $this->streamed[] = $arguments['content'];
    }
}
