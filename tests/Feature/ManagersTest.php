<?php

namespace Neura\Kit\Tests\Feature;

use Livewire\Features\SupportLockedProperties\CannotUpdateLockedPropertyException;
use Livewire\Livewire;
use Livewire\LivewireManager;
use Neura\Kit\Components\Atoms\ModalManager;
use Neura\Kit\Components\Atoms\SideoverManager;
use Neura\Kit\Tests\Support\ManagedModal;
use Neura\Kit\Tests\Support\ManagedSideover;
use Neura\Kit\Tests\Support\TestLivewireStub;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\RequiresMethod;

/** What the browser can ask of the modal and sideover managers: to open one of the app's modals or sideovers, nothing else. */
#[RequiresMethod(LivewireManager::class, 'component')]
class ManagersTest extends TestCase
{
    #[DataProvider('managers')]
    public function test_the_page_cannot_write_what_is_open(string $manager): void
    {
        $this->expectException(CannotUpdateLockedPropertyException::class);

        Livewire::test($manager)->set('components', ['x' => ['name' => 'test-component', 'arguments' => []]]);
    }

    #[DataProvider('managers')]
    public function test_the_page_cannot_change_the_arguments_of_what_is_open(string $manager, string $open, string $managed): void
    {
        $component = Livewire::test($manager)->call($open, $managed, ['title' => 'Mine']);
        $id = array_key_first($component->get('components'));

        $this->expectException(CannotUpdateLockedPropertyException::class);

        $component->set("components.{$id}.arguments.title", 'Theirs');
    }

    #[DataProvider('managers')]
    public function test_only_its_own_kind_is_opened(string $manager, string $open): void
    {
        $this->expectExceptionMessage('does not implement');

        Livewire::test($manager)->call($open, TestLivewireStub::class);
    }

    public static function managers(): array
    {
        return [
            'modals' => [ModalManager::class, 'openModal', ManagedModal::class],
            'sideovers' => [SideoverManager::class, 'openSideover', ManagedSideover::class],
        ];
    }
}
