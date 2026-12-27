<?php

declare(strict_types=1);

namespace Neura\Kit\Tests\Support\Spotlight;

use Neura\Kit\Support\Spotlight\SpotlightCommand;

/** A command that sends the page an event. */
class ToggleTheme extends SpotlightCommand
{
    protected string $name = 'Toggle theme';

    protected ?string $icon = 'moon';

    protected int $priority = 30;

    public function execute(array $params = []): mixed
    {
        return $this->emit('theme:toggle');
    }
}
