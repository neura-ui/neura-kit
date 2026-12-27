<?php

declare(strict_types=1);

namespace Neura\Kit\Tests\Support\Spotlight;

use Illuminate\Support\Collection;
use Neura\Kit\Support\Spotlight\SpotlightResult;
use Neura\Kit\Support\Spotlight\SpotlightSearchProvider;

/** The pages found by their names, one result of each sort. */
class Pages extends SpotlightSearchProvider
{
    protected string $id = 'pages';

    public function search(string $query): Collection
    {
        return collect([
            SpotlightResult::url('reports', 'Reports', '/reports', 'Every report', priority: 5)->withBadge('New'),
            SpotlightResult::url('site', 'Our site', 'https://example.com', priority: 4),
            SpotlightResult::dispatch('refresh', 'Refresh', 'refresh', ['now' => true], icon: 'star', priority: 3),
            SpotlightResult::modal('invite', 'Invite someone', 'invite', ['role' => 'admin'], priority: 2),
            new SpotlightResult('plain', 'Nothing to do'),
            SpotlightResult::url('archive', 'Archive', '/archive', priority: 1)->disabled(),
        ])->filter(fn (SpotlightResult $result) => str_contains(strtolower($result->title), strtolower($query)))->values();
    }
}
