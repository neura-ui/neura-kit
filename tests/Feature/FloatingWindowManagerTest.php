<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use InvalidArgumentException;
use Livewire\Component;
use Livewire\Livewire;
use Livewire\LivewireManager;
use Neura\Kit\Components\Atoms\FloatingWindowManager;
use Neura\Kit\Concerns\InteractsWithNeuraKit;
use Neura\Kit\Support\FloatingWindow\WindowSettings;
use Neura\Kit\Tests\Support\ManagedModal;
use Neura\Kit\Tests\Support\ManagedWindow;
use Neura\Kit\Tests\Support\NoteWindow;
use Neura\Kit\Tests\Support\WindowNote;
use Neura\Kit\Tests\Support\WindowTone;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\RequiresMethod;

/**
 * The windows opened from Livewire: what the manager holds and draws, and the script a component's
 * `$this->floatingWindow(…)` sends. What the page does with it: tests/js/floating-window.
 */
#[RequiresMethod(LivewireManager::class, 'component')]
class FloatingWindowManagerTest extends TestCase
{
    /** As an app's config file says it: Livewire 4 reads it once, as it boots. */
    protected function getEnvironmentSetUp($app)
    {
        parent::getEnvironmentSetUp($app);

        $app['config']->set('livewire.class_namespace', 'Neura\\Kit\\Tests\\Support');
    }

    public function test_it_draws_each_component_in_its_window(): void
    {
        $manager = Livewire::test(FloatingWindowManager::class)
            ->assertDontSeeHtml('data-window-id')
            ->call('openFloatingWindow', 'managed-window', ['title' => 'First'])
            ->call('openFloatingWindow', ManagedWindow::class, ['title' => 'Second', 'tone' => 'calm'], ['width' => 600, 'height' => null, 'destroyOnClose' => false]);

        [$first, $second] = array_keys($manager->get('components'));
        $this->assertSame([FloatingWindowManager::idFor('managed-window', ['title' => 'First']), FloatingWindowManager::idFor(ManagedWindow::class, ['title' => 'Second', 'tone' => 'calm'])], [$first, $second]);

        $manager->assertSeeHtml("data-window-id=\"{$first}\"")->assertSeeHtml("data-window-id=\"{$second}\"")->assertSee('Second Calm');
        $html = html_entity_decode($manager->html());
        // Its own class says how it opens; the call has the last word, and the config answers for the rest.
        $this->assertMatchesRegularExpression('/"width":420,"height":600,.{0,60}"placement":"bottom-left"/', stripslashes($this->unicode($html)));
        $this->assertMatchesRegularExpression('/"width":600,"height":600,.{0,60}"placement":"bottom-left".*"kept":true/', stripslashes($this->unicode($html)));
        $this->assertSame(2, substr_count($html, 'aria-modal="false"'));
        $this->assertSame(16, substr_count($html, 'data-window-edge='));
    }

    public function test_the_same_component_with_the_same_arguments_comes_to_the_front(): void
    {
        $id = FloatingWindowManager::idFor('managed-window', ['title' => 'First']);

        Livewire::test(FloatingWindowManager::class)
            ->call('openFloatingWindow', 'managed-window', ['title' => 'First'])
            ->assertNotDispatched('floating-window-front')
            ->call('openFloatingWindow', 'managed-window', ['title' => 'First'])
            ->assertDispatched('floating-window-front', id: $id)
            ->assertCount('components', 1)
            ->call('closeFloatingWindow', $id)
            ->assertCount('components', 0)
            ->call('closeFloatingWindow', $id)
            ->assertOk();
    }

    public function test_one_kept_while_closed_takes_what_it_is_opened_again_with(): void
    {
        $id = FloatingWindowManager::idFor('managed-window', ['title' => 'First']);

        Livewire::test(FloatingWindowManager::class)
            ->call('openFloatingWindow', 'managed-window', ['title' => 'First'], ['destroyOnClose' => false, 'width' => 400])
            ->call('openFloatingWindow', 'managed-window', ['title' => 'First'])
            ->assertDispatched('floating-window-front', id: $id, settings: null)
            ->call('openFloatingWindow', 'managed-window', ['title' => 'First'], ['width' => 640])
            ->assertDispatched('floating-window-front', fn (string $event, array $sent): bool => $sent['id'] === $id
                && $sent['settings']['width'] === 640
                && $sent['settings']['kept'] === true)
            ->assertCount('components', 1);
    }

    public function test_only_a_floating_window_is_opened(): void
    {
        foreach (['managed-modal', ManagedModal::class, \stdClass::class, 'nothing'] as $component) {
            try {
                Livewire::test(FloatingWindowManager::class)->call('openFloatingWindow', $component);
                $this->fail("{$component} was opened.");
            } catch (InvalidArgumentException $error) {
                $this->assertStringContainsString('floating window', $error->getMessage());
            }
        }
    }

    public function test_the_page_cannot_write_what_is_open(): void
    {
        $this->expectExceptionMessageMatches('/Cannot update locked property/');

        Livewire::test(FloatingWindowManager::class)->set('components', ['x' => ['name' => 'managed-modal', 'arguments' => [], 'attributes' => []]]);
    }

    public function test_a_component_opens_and_closes_one_by_its_class(): void
    {
        $caller = new class extends Component
        {
            use InteractsWithNeuraKit;
        };
        $call = $caller->floatingWindow(ManagedWindow::class)->with('title', "L'été")->with('tone', WindowTone::Calm)->width(420)->height('20rem')->placement('center')->attr('destroyOnClose', false);
        $open = $call->open(dispatch: false);

        $this->assertStringStartsWith('NeuraKitFloatingWindow.open(', $open);
        $this->assertStringContainsString('calm', $open);
        // The id the manager gives it, from the arguments as the page sends them.
        $id = FloatingWindowManager::idFor(ManagedWindow::class, ['title' => "L'été", 'tone' => 'calm']);
        $this->assertSame("NeuraKitFloatingWindow.close(\"{$id}\")", $call->close(dispatch: false));

        $this->expectException(InvalidArgumentException::class);
        $caller->floatingWindow(ManagedModal::class);
    }

    public function test_a_model_travels_by_its_key(): void
    {
        config(['database.default' => 'testing', 'database.connections.testing' => ['driver' => 'sqlite', 'database' => ':memory:']]);
        Schema::create('window_notes', function (Blueprint $table) {
            $table->id();
            $table->string('title');
        });
        $note = WindowNote::create(['title' => 'Renewal call']);

        $caller = new class extends Component
        {
            use InteractsWithNeuraKit;
        };
        $id = FloatingWindowManager::idFor(NoteWindow::class, ['note' => 1]);
        $this->assertSame("NeuraKitFloatingWindow.close(\"{$id}\")", $caller->floatingWindow(NoteWindow::class)->with('note', $note)->close(dispatch: false));

        $manager = Livewire::test(FloatingWindowManager::class)
            ->call('openFloatingWindow', NoteWindow::class, ['note' => $note->id])
            ->assertSee('Renewal call');

        // Livewire 3 lets a test catch it; Livewire 4 answers with the page's 404.
        try {
            $manager->call('openFloatingWindow', NoteWindow::class, ['note' => 99])->assertNotFound();
        } catch (ModelNotFoundException $missing) {
            $this->assertSame([99], $missing->getIds());
        }
    }

    public function test_a_window_closes_itself_and_tells_others(): void
    {
        Livewire::component('notes.index', ManagedModal::class);

        Livewire::test(ManagedWindow::class, ['title' => 'First'])
            ->call('closeFloatingWindow')
            ->assertDispatched('floating-window-close')
            ->call('save')
            ->assertDispatched('saved')
            ->assertDispatchedTo('notes.index', 'refresh', id: 4)
            ->assertDispatched('floating-window-close');
    }

    public function test_the_config_is_the_default(): void
    {
        config(['neura-kit.floating-window.default' => ['width' => 300, 'height' => '50vh', 'min-width' => 200, 'min-height' => 100, 'placement' => 'center', 'close-on-escape' => false]]);

        $this->assertSame(
            ['width' => 300, 'height' => 240, 'minWidth' => 200, 'minHeight' => 100, 'placement' => 'center', 'draggable' => true, 'resizable' => false, 'expandable' => true, 'closeOnEscape' => false],
            WindowSettings::make(['height' => 240, 'resizable' => false]),
        );
    }

    /** What Js::from() escapes for a script, as it reads. */
    private function unicode(string $text): string
    {
        return str_replace('\\u0022', '"', $text);
    }
}
