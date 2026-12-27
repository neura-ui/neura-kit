<?php

namespace Neura\Kit\Tests\Feature;

use Livewire\Livewire;
use Livewire\LivewireManager;
use Neura\Kit\Components\Atoms\ModalManager;
use Neura\Kit\Components\Atoms\SideoverManager;
use Neura\Kit\Tests\Support\ManagedModal;
use Neura\Kit\Tests\Support\ManagedSideover;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\RequiresMethod;

/**
 * What the server answers the modal and sideover managers' script: sequences of openModal and
 * closeModal (openSideover, closeSideover) run on the Livewire components, each answer frozen in
 * tests/fixtures/manager-transcripts.json (rewritten with NEURA_KIT_UPDATE_FIXTURES=1): the events
 * dispatched, the components held and the view drawn. The JavaScript tests, which run without PHP,
 * answer the script with them (packages/shared/test/managers.mjs).
 */
#[RequiresMethod(LivewireManager::class, 'component')]
class ManagerTranscriptTest extends TestCase
{
    private const FIXTURE = __DIR__.'/../fixtures/manager-transcripts.json';

    /**
     * Each sequence's calls: ['open', title, attributes] opens the component with that title,
     * ['close', force, skip] closes.
     *
     * @return array<string, array<int, array<int, mixed>>>
     */
    private static function sequences(): array
    {
        $first = ['open', 'First'];
        $second = ['open', 'Second'];
        $third = ['open', 'Third'];
        $close = ['close'];

        return [
            'nothing open' => [$close],
            'one' => [$first, $close],
            'one, forced' => [$first, ['close', true]],
            'one, again' => [$first, $close, $first, $close],
            'one, then another' => [$first, $close, $second, $close],
            'the same twice' => [$first, $first, $close],
            'two' => [$first, $second, $close, $close],
            'two, forced' => [$first, $second, ['close', true], ['close', true]],
            'two, the second closed, a third' => [$first, $second, $close, $third, $close],
            'three' => [$first, $second, $third, $close, $close, $close],
            'three, one skipped' => [$first, $second, $third, ['close', false, 1], $close],
            'two, all skipped' => [$first, $second, ['close', false, 5]],
            'the first again over the second' => [$first, $second, $first, $close, $close],
            'two, the second kept' => [$first, ['open', 'Second', ['destroyOnClose' => false]], $close, $second, $close, $close],
            'one kept' => [['open', 'First', ['destroyOnClose' => false]], $close, $first],
            'two, the second kept, forced' => [$first, ['open', 'Second', ['destroyOnClose' => false]], ['close', true], $close],
            'not closed by a press or Escape' => [['open', 'First', ['closeOnClickAway' => false, 'closeOnEscape' => false]]],
            'Escape not forceful' => [$first, ['open', 'Second', ['destroyOnClose' => false, 'closeOnEscapeIsForceful' => false]], $close],
        ];
    }

    /** @return array<string, array<int, array<int, mixed>>> */
    private static function looks(string $manager): array
    {
        $open = fn (array $attributes) => [['open', 'First', $attributes]];

        return $manager === 'modal' ? [
            'max width sm' => $open(['maxWidth' => 'sm']),
            'max width 42rem' => $open(['maxWidth' => '42rem']),
            'max width class' => $open(['maxWidthClass' => 'max-w-[42rem]']),
            // What Blade::modal()->maxWidth('sm') sends: the name and its class.
            'max width sm, its class' => $open(['maxWidth' => 'sm', 'maxWidthClass' => 'max-w-sm']),
        ] : [
            'left' => $open(['side' => 'left']),
            'left, lg' => $open(['side' => 'left', 'width' => 'lg']),
            'width full' => $open(['width' => 'full']),
            'width 30rem' => $open(['width' => '30rem']),
            'width class' => $open(['widthClass' => 'w-[30rem] max-w-full', 'width' => '30rem']),
            'width class alone' => $open(['widthClass' => 'w-[30rem] max-w-full']),
            'lg, a width class' => $open(['width' => 'lg', 'widthClass' => 'w-[30rem] max-w-full']),
            'over' => $open(['mode' => 'over']),
            'over one that pushes' => [['open', 'First'], ['open', 'Second', ['mode' => 'over', 'width' => 'sm']], ['close'], ['close']],
            'push over one that covers' => [['open', 'First', ['mode' => 'over']], ['open', 'Second', ['mode' => 'push']], ['close'], ['close']],
            'two sides' => [['open', 'First', ['side' => 'left']], ['open', 'Second', ['width' => 'xl']], ['close'], ['close']],
        ];
    }

    public function test_the_managers_answers_are_frozen(): void
    {
        $answers = [];
        foreach (['modal' => [ModalManager::class, ManagedModal::class], 'sideover' => [SideoverManager::class, ManagedSideover::class]] as $kind => [$manager, $component]) {
            Livewire::component("managed-{$kind}", $component);
            config(['livewire.class_namespace' => 'Neura\\Kit\\Tests\\Support']);
            foreach ([...self::sequences(), ...self::looks($kind)] as $name => $calls) {
                $test = Livewire::test($manager);
                $steps = [['html' => $this->clean($test->html())]];
                foreach ($calls as $call) {
                    $method = ($call[0] === 'open' ? 'open' : 'close').ucfirst($kind);
                    $args = $call[0] === 'open'
                        ? ["managed-{$kind}", ['title' => $call[1]], (object) ($call[2] ?? [])]
                        : [$call[1] ?? false, $call[2] ?? 0, false];
                    $test->call($method, ...array_map(fn ($arg) => is_object($arg) ? (array) $arg : $arg, $args));
                    $steps[] = [
                        'call' => [$method, ...$args],
                        'events' => array_map(
                            fn (array $event) => array_filter(['name' => $event['name'], 'params' => $event['params']]),
                            $test->effects['dispatches'] ?? [],
                        ),
                        'components' => array_keys($test->get('components')),
                        'active' => $test->get('activeComponent'),
                        'html' => $this->clean($test->html()),
                    ];
                }
                $answers["{$kind}: {$name}"] = $steps;
            }
        }

        $json = json_encode($answers, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)."\n";
        if (getenv('NEURA_KIT_UPDATE_FIXTURES')) {
            file_put_contents(self::FIXTURE, $json);
            $this->markTestSkipped('Fixture rewritten: '.self::FIXTURE);
        }

        $this->assertSame(json_decode((string) file_get_contents(self::FIXTURE), true), json_decode($json, true), 'The managers answer otherwise: rewrite the fixture (NEURA_KIT_UPDATE_FIXTURES=1).');
    }

    /** A page drawn before the managers kept what is open and in which order (`opened`) sends nothing of it. */
    public function test_a_page_drawn_before_the_update_still_goes_back(): void
    {
        foreach (['Modal' => [ModalManager::class, ManagedModal::class], 'Sideover' => [SideoverManager::class, ManagedSideover::class]] as $kind => [$manager, $component]) {
            Livewire::component('managed', $component);
            config(['livewire.class_namespace' => 'Neura\\Kit\\Tests\\Support']);
            $page = Livewire::test($manager)
                ->call("open{$kind}", $component, ['title' => 'First'])
                ->call("open{$kind}", $component, ['title' => 'Second']);
            [$first, $second] = $page->get('opened');

            $page->set('opened', [])->call("open{$kind}", $component, ['title' => 'First']);
            $this->assertSame([$second, $first], $page->get('opened'));

            $page->set('opened', [])->call("close{$kind}")->assertSet('activeComponent', $second)->assertCount('components', 1);
            $page->call("close{$kind}")->assertSet('activeComponent', null)->assertSet('opened', [])->assertDispatched("close{$kind}");
        }
    }

    /** Livewire's own marks: its ids by the order they come in, no snapshot, no effects, no name or key of its own (Livewire 4), no comments; blank runs as one space. */
    private function clean(string $html): string
    {
        $html = preg_replace(['/\swire:(snapshot|effects|name)="[^"]*"/', '/\swire:key="[^"]*"(?=\swire:id=)|\swire:id="[^"]*"\K\swire:key="[^"]*"/', '/<!--.*?-->/s', '/\s+/'], ['', '', '', ' '], $html);
        $ids = [];

        return trim(preg_replace_callback('/wire:id="([^"]+)"/', function (array $match) use (&$ids) {
            $ids[$match[1]] ??= count($ids) + 1;

            return 'wire:id="'.$ids[$match[1]].'"';
        }, $html));
    }
}
