<?php

namespace Neura\Kit\Tests\Feature;

use Livewire\Component;
use Livewire\Livewire;
use Livewire\LivewireManager;
use Neura\Kit\Components\Atoms\SideoverManager;
use Neura\Kit\Concerns\InteractsWithNeuraKit;
use Neura\Kit\Support\Sideover\SideoverComponent;
use Neura\Kit\Tests\Support\ManagedSideover;
use Neura\Kit\Tests\Support\OverSideover;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\RequiresMethod;
use ReflectionProperty;

/**
 * The two ways a sideover opens: it pushes the page aside (the default), or goes over it. The
 * call says it, else the component, else the config. What the page does: the manager's states.
 */
#[RequiresMethod(LivewireManager::class, 'component')]
class SideoverModeTest extends TestCase
{
    /** As an app's config file says it: Livewire 4 reads it once, as it boots. */
    protected function getEnvironmentSetUp($app)
    {
        parent::getEnvironmentSetUp($app);

        $app['config']->set('livewire.class_namespace', 'Neura\\Kit\\Tests\\Support');
    }

    protected function tearDown(): void
    {
        $this->forgetDefaults();

        parent::tearDown();
    }

    /** The defaults are read from the config once, for as long as the process lasts. */
    private function forgetDefaults(): void
    {
        (new ReflectionProperty(SideoverComponent::class, 'defaults'))->setValue(null, null);
    }

    private function drawn(string $component, array $attributes = []): string
    {
        $html = Livewire::test(SideoverManager::class)->call('openSideover', $component, ['title' => 'First'], $attributes)->html();
        $this->assertSame(1, preg_match('/data-sideover-mode="([^"]*)"/', $html, $found), 'the panel says how it opens');

        return $found[1];
    }

    public function test_it_pushes_the_page_unless_told_otherwise(): void
    {
        $this->assertSame('push', $this->drawn(ManagedSideover::class));
        $this->assertSame('over', $this->drawn(ManagedSideover::class, ['mode' => 'over']));
    }

    public function test_the_component_and_the_config_have_their_say(): void
    {
        $this->assertSame('over', $this->drawn(OverSideover::class));
        $this->assertSame('push', $this->drawn(OverSideover::class, ['mode' => 'push']), 'the call has the last word');

        config(['neura-kit.sideover.component_defaults.sideover_mode' => 'over']);
        $this->forgetDefaults();
        $this->assertSame('over', $this->drawn(ManagedSideover::class));
    }

    public function test_the_call_sends_its_mode(): void
    {
        $page = new class extends Component
        {
            use InteractsWithNeuraKit;
        };
        $sent = fn (callable $call): string => stripslashes($call($page->sideover(ManagedSideover::class))->open(dispatch: false));

        $this->assertStringContainsString('"mode":"push"', $sent(fn ($call) => $call));
        $this->assertStringContainsString('"mode":"over"', $sent(fn ($call) => $call->over()));
        $this->assertStringContainsString('"mode":"over"', $sent(fn ($call) => $call->mode('over')));
        $this->assertStringContainsString('"mode":"push"', $sent(fn ($call) => $call->over()->push()));
    }
}
