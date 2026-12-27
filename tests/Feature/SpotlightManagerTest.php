<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Exceptions;
use Livewire\Livewire;
use Livewire\LivewireManager;
use Neura\Kit\Components\Atoms\SpotlightManager;
use Neura\Kit\Support\Spotlight\Contracts\SpotlightAiProvider;
use Neura\Kit\Support\Spotlight\SpotlightCommand;
use Neura\Kit\Support\Spotlight\SpotlightRegistry;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\RequiresMethod;
use RuntimeException;

/** What the browser can ask of the spotlight, and what it is given back. */
#[RequiresMethod(LivewireManager::class, 'component')]
class SpotlightManagerTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        SpotlightRegistry::clear();
        ManyWays::$ran = [];
    }

    protected function tearDown(): void
    {
        SpotlightRegistry::clear();

        parent::tearDown();
    }

    public function test_a_command_that_is_not_shown_is_not_run(): void
    {
        SpotlightRegistry::registerMany([ManyWays::class, ForAdmins::class]);

        foreach (['many-ways', 'for-admins', 'nothing'] as $id) {
            foreach ([['action' => "command:{$id}"], ['actionType' => 'command', 'id' => $id]] as $result) {
                Livewire::test(SpotlightManager::class)->call('handleResult', $result)->assertOk();
            }
        }

        $this->assertSame(['many-ways', 'many-ways'], ManyWays::$ran);
        // The app itself still can.
        SpotlightRegistry::execute('for-admins');
        $this->assertSame('for-admins', last(ManyWays::$ran));
    }

    public function test_only_what_the_browser_could_call_is_called(): void
    {
        SpotlightWithMore::$called = [];

        foreach (['refreshStock', 'purge', 'skipRender', 'resetState', 'elsewhere'] as $method) {
            $spotlight = Livewire::test(SpotlightWithMore::class)->call('handleResult', ['action' => "wire:{$method}"]);
            $method === 'refreshStock' ?: $spotlight->assertDispatched('spotlight:wire-action', method: $method, params: []);
        }

        $this->assertSame(['refreshStock'], SpotlightWithMore::$called);
    }

    #[DataProvider('addresses')]
    public function test_it_goes_to_an_address_and_runs_none(string $url, ?string $to): void
    {
        foreach ([['url' => $url], ['action' => $url], ['actionType' => 'url', 'actionValue' => $url]] as $result) {
            $spotlight = Livewire::test(SpotlightManager::class)->set('isOpen', true)->call('handleResult', $result)->assertSet('isOpen', false);
            $to === null ? $spotlight->assertNoRedirect() : $spotlight->assertRedirect($to);
        }
    }

    public static function addresses(): array
    {
        return [['/settings', '/settings'], ['javascript:alert(1)', null], ["java\tscript:alert(1)", null], ['data:text/html,x', null]];
    }

    public function test_an_answer_is_streamed_as_text(): void
    {
        SpotlightRegistry::registerAiProvider(Answers::class);

        Livewire::test(SpotlightWithMore::class)
            ->set('mode', 'ai')->set('query', 'hi')->call('submitAiQuery')
            ->assertSet('streamed', ['&lt;img src=x onerror=alert(1)&gt;', ' &amp; **more**'])
            ->assertSet('aiResponse', '<img src=x onerror=alert(1)> & **more**')
            ->set('streamed', [])
            ->call('streamAiResponse', '<b>')
            ->assertSet('streamed', ['&lt;b&gt;']);
    }

    public function test_an_error_is_for_the_log(): void
    {
        SpotlightRegistry::registerAiProvider(Breaks::class);

        foreach (['en' => 'The answer could not be written', 'fr' => 'La réponse n’a pas pu'] as $locale => $said) {
            $this->app->setLocale($locale);
            Exceptions::fake();

            $answer = Livewire::test(SpotlightWithMore::class)->set('query', 'hi')->call('submitAiQuery')->assertSet('isLoading', false)->get('aiResponse');

            $this->assertStringStartsWith($said, $answer);
            $this->assertStringNotContainsString('sk-secret', $answer);
            Exceptions::assertReported(fn (RuntimeException $e) => str_contains($e->getMessage(), 'sk-secret'));
        }
    }
}

class ManyWays extends SpotlightCommand
{
    public static array $ran = [];

    protected string $id = 'many-ways';

    protected string $name = 'Many ways';

    public function execute(array $params = []): mixed
    {
        self::$ran[] = $this->id;

        return null;
    }
}

class ForAdmins extends ManyWays
{
    protected string $id = 'for-admins';

    public function shouldBeShown(): bool
    {
        return false;
    }
}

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

class Answers implements SpotlightAiProvider
{
    public function handle(string $query, callable $stream): ?string
    {
        $stream('<img src=x onerror=alert(1)>');
        $stream(' & **more**');

        return null;
    }

    public function canHandle(string $query): bool
    {
        return true;
    }

    public function priority(): int
    {
        return 0;
    }
}

class Breaks extends Answers
{
    public function handle(string $query, callable $stream): ?string
    {
        throw new RuntimeException('401 for key sk-secret at https://api.internal');
    }
}
