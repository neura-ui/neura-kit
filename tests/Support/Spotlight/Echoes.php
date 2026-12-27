<?php

declare(strict_types=1);

namespace Neura\Kit\Tests\Support\Spotlight;

use Neura\Kit\Support\Spotlight\SpotlightAiProvider;

/** An AI that answers in two parts. */
class Echoes extends SpotlightAiProvider
{
    public function handle(string $query, callable $stream): ?string
    {
        $stream("You asked **{$query}**.\n\n");
        $stream("- one\n- two");

        return null;
    }
}
