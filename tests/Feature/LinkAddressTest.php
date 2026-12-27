<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\DataProvider;

class LinkAddressTest extends TestCase
{
    public static function links(): array
    {
        return array_map(fn (string $name): array => [$name], [
            'button', 'badge', 'dropdown.item', 'float-button', 'float-button.item', 'command.item', 'link', 'navlist.item', 'navbar.item',
        ]);
    }

    /** Escaped twice, the second parameter is lost: a signed address is refused. */
    #[DataProvider('links')]
    public function test_an_address_keeps_every_parameter(string $name)
    {
        $url = 'https://a.test/export?expires=1&signature=ab"c';
        $html = Blade::render("<x-neura::{$name} :href=\"\$url\">Go</x-neura::{$name}>", ['url' => $url]);

        $this->assertMatchesRegularExpression('/ href="[^"]*"/', $html);
        preg_match('/ href="([^"]*)"/', $html, $found);
        $this->assertSame($url, html_entity_decode($found[1], ENT_QUOTES));
    }
}
