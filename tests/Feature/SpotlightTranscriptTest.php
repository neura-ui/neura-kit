<?php

namespace Neura\Kit\Tests\Feature;

use Livewire\Exceptions\MethodNotFoundException;
use Livewire\Livewire;
use Livewire\LivewireManager;
use Neura\Kit\Components\Atoms\SpotlightManager;
use Neura\Kit\Support\Spotlight\SpotlightCommand;
use Neura\Kit\Support\Spotlight\SpotlightRegistry;
use Neura\Kit\Tests\Support\Spotlight\CopyLink;
use Neura\Kit\Tests\Support\Spotlight\Echoes;
use Neura\Kit\Tests\Support\Spotlight\OpenSettings;
use Neura\Kit\Tests\Support\Spotlight\Pages;
use Neura\Kit\Tests\Support\Spotlight\ToggleTheme;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\RequiresMethod;
use Throwable;
use TypeError;

/**
 * What the server answers the spotlight's page: sequences of calls and property updates run on
 * the Livewire component, each answer frozen in tests/fixtures/spotlight-transcripts.json
 * (rewritten with NEURA_KIT_UPDATE_FIXTURES=1): its state, the events dispatched, the scripts
 * and the redirect sent. The JavaScript tests, which run without PHP, answer the page with them
 * (packages/shared/test/spotlight.mjs).
 */
#[RequiresMethod(LivewireManager::class, 'component')]
class SpotlightTranscriptTest extends TestCase
{
    private const FIXTURE = __DIR__.'/../fixtures/spotlight-transcripts.json';

    private const STATE = ['isOpen', 'mode', 'query', 'results', 'selectedIndex', 'isLoading', 'aiResponse'];

    protected function setUp(): void
    {
        parent::setUp();
        SpotlightRegistry::clear();
        // What clear() leaves: the providers registered by class.
        SpotlightRegistry::unregisterSearchProvider('pages');
    }

    protected function tearDown(): void
    {
        SpotlightRegistry::clear();
        SpotlightRegistry::unregisterSearchProvider('pages');
        parent::tearDown();
    }

    private static function everything(): void
    {
        SpotlightRegistry::registerMany([OpenSettings::class, ToggleTheme::class, CopyLink::class]);
        SpotlightRegistry::registerSearchProviderClass(Pages::class);
        SpotlightRegistry::registerAiProvider(Echoes::class);
    }

    /**
     * Each sequence's steps: ['call', method, ...arguments], ['set', property, value], ['pick', index]
     * for handleResult() with the result there.
     *
     * @return array<string, array<int, array<int, mixed>>>
     */
    private static function sequences(): array
    {
        $search = ['call', 'toggle', ['mode' => 'search']];
        $command = ['call', 'toggle', ['mode' => 'command']];
        $ai = ['call', 'toggle', ['mode' => 'ai']];
        $next = ['call', 'nextMode'];
        $close = ['call', 'close'];
        $find = fn (string $query) => ['set', 'query', $query];
        $select = fn (int $index) => ['set', 'selectedIndex', $index];

        return [
            'opened' => [$search, $search],
            'closed' => [$search, $close],
            'nothing found' => [$search, $find('zz')],
            'emptied' => [$search, $find('re'), $find('')],
            'found' => [$search, $find('re'), $select(1), $select(0), $select(1)],
            'every result' => [$search, $find('i')],
            'commands' => [$command, $select(1), $select(2), $select(0), $find('the'), $find('')],
            'modes' => [$search, $next, $next, $next],
            'a mode chosen' => [$search, $find('re'), ['call', 'setMode', 'command'], ['call', 'setMode', 'ai'], ['call', 'setMode', 'search']],
            'another shortcut' => [$search, $command, $ai, $ai],
            'asked' => [$ai, $find('hello'), ['call', 'submitAiQuery'], $find('again'), ['call', 'submitAiQuery'], $close],
            'closed while found' => [$search, $find('re'), $close, $search],
            'a page' => [$search, $find('reports'), ['pick', 0]],
            'a site' => [$search, $find('site'), ['pick', 0]],
            'an event' => [$search, $find('refresh'), ['pick', 0]],
            'a modal' => [$search, $find('invite'), ['pick', 0]],
            'nothing to do' => [$search, $find('nothing'), ['pick', 0]],
            'a disabled one' => [$search, $find('archive'), ['pick', 0]],
            'a command that opens a page' => [$command, ['pick', 1]],
            'a command that sends an event' => [$command, ['pick', 0]],
            'a command that copies' => [$command, ['pick', 2]],
            'opened with options' => [['call', 'open', ['mode' => 'search', 'query' => 'arch', 'placeholder' => 'Find it']]],
            'opened on nothing known' => [['call', 'open', ['mode' => 'nowhere']], ['call', 'toggle', []]],
        ];
    }

    public function test_the_spotlights_answers_are_frozen(): void
    {
        $answers = [];
        // What the AI streams is sent to the page as it comes: kept off PHPUnit's.
        ob_start(fn () => '');
        foreach (['everything' => self::everything(...), 'nothing' => fn () => null] as $registered => $register) {
            SpotlightRegistry::clear();
            SpotlightRegistry::unregisterSearchProvider('pages');
            $register();
            foreach ($registered === 'everything' ? self::sequences() : ['nothing registered' => [['call', 'toggle', ['mode' => 'search']]]] as $name => $steps) {
                $test = Livewire::test(SpotlightManager::class);
                $answers["html, {$registered}"] ??= $this->clean($test->html());
                $answers[$name] = [['state' => $this->state($test)]];
                foreach ($steps as $step) {
                    [$kind, $what] = $step;
                    if ($kind === 'pick') {
                        $step = ['call', 'handleResult', $test->get('results')[$what]];
                    }
                    $step[0] === 'set' ? $test->set($step[1], $step[2]) : $test->call(...array_slice($step, 1));
                    $answers[$name][] = array_filter([
                        'step' => $step,
                        'state' => $this->state($test),
                        'events' => array_map(fn (array $event) => ['name' => $event['name'], 'params' => $event['params']], $test->effects['dispatches'] ?? []),
                        'scripts' => array_column($test->effects['xjs'] ?? [], 'expression'),
                        'redirect' => $test->effects['redirect'] ?? null,
                    ]);
                }
            }
        }

        ob_end_clean();

        $json = json_encode($answers, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)."\n";
        if (getenv('NEURA_KIT_UPDATE_FIXTURES')) {
            file_put_contents(self::FIXTURE, $json);
            $this->markTestSkipped('Fixture rewritten: '.self::FIXTURE);
        }

        $this->assertSame(json_decode((string) file_get_contents(self::FIXTURE), true), json_decode($json, true), 'The spotlight answers otherwise: rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1).');
    }

    /** A fault, which React and Vue do not have: the class a command extends has no getMatchScore(), so a search in command mode finds nothing. */
    public function test_a_command_cannot_be_searched_for(): void
    {
        SpotlightRegistry::register(OpenSettings::class);
        $this->assertFalse(method_exists(SpotlightCommand::class, 'getMatchScore'));
        $this->assertTrue((new OpenSettings)->matches('settings'));

        $test = Livewire::test(SpotlightManager::class)->call('open', ['mode' => 'command'])->set('query', 'settings');
        $this->assertSame([], $test->get('results'));
    }

    /** A fault: two calls of window.NeuraKitSpotlight that the component refuses, execute() (a protected method) and search() (an object, where it takes text). */
    public function test_the_scripts_execute_and_search_are_refused(): void
    {
        // Livewire 3.8 answers 419 to a wrong argument, unless the app is being debugged.
        config(['app.debug' => true]);
        self::everything();
        foreach ([['executeCommand', ['commandId' => 'settings', 'params' => []], MethodNotFoundException::class], ['search', ['query' => 'reports'], TypeError::class]] as [$method, $given, $expected]) {
            $refused = null;
            try {
                Livewire::test(SpotlightManager::class)->call($method, $given);
            } catch (Throwable $error) {
                $refused = $error;
            }
            $this->assertInstanceOf($expected, $refused, $method);
        }
    }

    /** @return array<string, mixed> */
    private function state($test): array
    {
        return array_combine(self::STATE, array_map(fn (string $name) => $test->get($name), self::STATE));
    }

    /** No Livewire id, no snapshot, no name or key of its own (Livewire 4), no comments; blank runs as one space. */
    private function clean(string $html): string
    {
        return trim(preg_replace(['/\swire:(snapshot|effects|name)="[^"]*"|\swire:key="lw-[^"]*"/', '/\swire:id="[^"]*"/', "/Livewire\.find\('[^']*'\)/", '/<!--.*?-->/s', '/\s+/'], ['', '', "Livewire.find('spotlight')", '', ' '], $html));
    }
}
