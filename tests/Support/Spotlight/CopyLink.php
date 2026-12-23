<?php

declare(strict_types=1);

namespace Neura\Kit\Tests\Support\Spotlight;

use Neura\Kit\Support\Spotlight\SpotlightCommand;

/** A command that copies a text. */
class CopyLink extends SpotlightCommand
{
    protected string $name = 'Copy link';

    protected string $description = 'The address of this page';

    public function execute(array $params = []): mixed
    {
        return $this->copy('https://example.com');
    }
}
