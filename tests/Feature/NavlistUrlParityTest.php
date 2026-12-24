<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Blade;
use Neura\Kit\Tests\TestCase;

/**
 * How <neura::navlist.item> finds the current page: url($href) as Laravel writes each link
 * under two roots, and whether the item comes out active for each page, link and pattern
 * (url()->current() of a request to that page), frozen into tests/fixtures/navlist-urls.json
 * for the TypeScript twin in packages/shared/src/navlist.ts (tests/js/navlist/navlist.test.ts).
 */
class NavlistUrlParityTest extends TestCase
{
    private const FIXTURE = __DIR__.'/../fixtures/navlist-urls.json';

    private const ROOTS = ['http://localhost', 'https://app.test:8080'];

    private const HREFS = [
        '', '/', '#', '#x', '/a', 'a', '/a/', 'a/b', '/a?x=1', '/a#x', '//cdn.test/a', 'http://localhost', 'http://localhost/',
        'https://localhost/a', 'mailto:x@y.z', 'tel:123', 'sms:1', 'ftp://files.test/a', 'file:///tmp/a', 'javascript:alert(1)',
        'news:comp.lang', 'x:y', '/a b', '?x=1', 'http://other.test/a', ' /a', 'HTTP://LOCALHOST/a', 'mailto:', 'tel:', 'news:',
        // filter_var's corners: the scheme as written, the characters kept, a port read as a host's,
        // the login, the port's bounds, the host name, a bracketed IPv6 address.
        'NEWS:a', 'file:', 'FILE:///x', 'file:///x', 'news:é', 'x://h/{}', 'x://h/<>', 'news:80', 'news:1234567', 'localhost:8080',
        '1a:b', 'ftp://u:p@files.test/a', 'ftp://u%41@h', 'ftp://u%4@h', 'ftp://ü@h', 'ftp://@h/a', 'ftp://u@/a', 'ftp://h:/a',
        'ftp://h:65535', 'ftp://h:65536', 'ftp://h:123456', 'ftp://h:+80', 'ftp://h:-1', 'ftp://h:80a', 'ftp:///a', 'x://h::',
        'HTTP://a_b/', 'HTTP://a-/', 'HTTP://a-./', 'HTTP://a-.b/', 'HTTP://a..b/', 'HTTP://a.b./', 'HTTP://[::1]:80/', 'HTTP://[1::2::3]/',
        'HTTP://[::ffff:1.2.3.4]/', 'HTTP://[::256.1.1.1]/', 'HTTP://[1:2:3:4:5:6:7:1.2.3.4]/', 'HTTP:/x', 'HTTP://h:99999/',
        'mailto:é', 'sms:a b', 'ftp://h:000080', 'ftp://h:00080',
    ];

    // /ab is not under /a/*.
    private const PAGES = ['http://localhost/', 'http://localhost/a', 'http://localhost/ab', 'http://localhost/a/b?q=1', 'https://app.test:8080/x/y/'];

    private const LINKS = ['/', '/a', '/a/b', '/x', '', '#'];

    private const PATTERNS = [null, '/*', '/a/*', '/a', '/x/*', 'a/*', '/a/b/*', '*'];

    private function visit(string $page): void
    {
        $request = Request::create($page);
        $this->app->instance('request', $request);
        $this->app['url']->setRequest($request);
    }

    public function answers(): array
    {
        $urls = [];
        foreach (self::ROOTS as $root) {
            $this->visit($root.'/');
            foreach (self::HREFS as $href) {
                $urls[$root][$href] = url($href);
            }
        }

        $active = [];
        foreach (self::PAGES as $page) {
            $this->visit($page);
            foreach (self::LINKS as $href) {
                foreach (self::PATTERNS as $pattern) {
                    $html = Blade::render('<neura::navlist.item :href="$href" :active-pattern="$pattern" label="Link" />', ['href' => $href, 'pattern' => $pattern]);
                    $active[] = [$page, $href, $pattern, preg_match('/<a\b[^>]*\sdata-active-link[\s>]/', $html) === 1];
                }
            }
        }

        return ['urls' => $urls, 'active' => $active];
    }

    public function test_the_current_page_is_found_as_frozen(): void
    {
        $answers = $this->answers();

        if (getenv('NEURA_KIT_UPDATE_FIXTURES')) {
            file_put_contents(self::FIXTURE, json_encode($answers, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)."\n");
            $this->markTestSkipped('Fixture rewritten: '.self::FIXTURE);
        }

        $frozen = json_decode((string) file_get_contents(self::FIXTURE), true, 512, JSON_THROW_ON_ERROR);
        $this->assertSame($frozen['urls'], $answers['urls']);
        $this->assertSame($frozen['active'], $answers['active']);
    }
}
