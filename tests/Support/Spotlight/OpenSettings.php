<?php

declare(strict_types=1);

namespace Neura\Kit\Tests\Support\Spotlight;

use Illuminate\Support\Collection;
use Neura\Kit\Support\Spotlight\Enums\SpotlightGroup;
use Neura\Kit\Support\Spotlight\SpotlightCommand;

/** A command that opens a page, and finds pages of its own. */
class OpenSettings extends SpotlightCommand
{
    protected string $id = 'settings';

    protected string $name = 'Open settings';

    protected string $description = 'Your profile and preferences';

    protected ?string $icon = 'cog-6-tooth';

    protected ?string $shortcut = 'G S';

    protected SpotlightGroup $group = SpotlightGroup::Settings;

    protected int $priority = 20;

    protected array $keywords = ['account'];

    public function execute(array $params = []): mixed
    {
        return $this->goTo('/settings');
    }

    public function search(string $query): Collection
    {
        return $this->searchLinks([
            ['name' => 'Billing', 'url' => '/settings/billing', 'description' => 'Plan and invoices'],
            ['name' => 'Members', 'url' => '/settings/members', 'icon' => 'user'],
        ], $query);
    }
}
