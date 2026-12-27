<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Livewire\Livewire;
use Livewire\LivewireManager;
use Neura\Kit\Components\Atoms\FloatingWindowManager;
use Neura\Kit\Components\Atoms\ModalManager;
use Neura\Kit\Components\Atoms\SideoverManager;
use Neura\Kit\Tests\Support\NoteModal;
use Neura\Kit\Tests\Support\NoteSideover;
use Neura\Kit\Tests\Support\NoteWindow;
use Neura\Kit\Tests\Support\WindowNote;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\RequiresMethod;

/**
 * A modal, a sideover or a window that deletes what it shows: the manager still answers, and opens
 * the next one.
 */
#[RequiresMethod(LivewireManager::class, 'component')]
class DeletedModelTest extends TestCase
{
    public static function managers(): array
    {
        return [
            'modal' => [ModalManager::class, 'openModal', NoteModal::class],
            'sideover' => [SideoverManager::class, 'openSideover', NoteSideover::class],
            'floating window' => [FloatingWindowManager::class, 'openFloatingWindow', NoteWindow::class],
        ];
    }

    #[DataProvider('managers')]
    public function test_the_manager_outlives_the_model_it_was_opened_with(string $manager, string $open, string $component): void
    {
        config(['database.default' => 'testing', 'database.connections.testing' => ['driver' => 'sqlite', 'database' => ':memory:']]);
        Schema::create('window_notes', function (Blueprint $table) {
            $table->id();
            $table->string('title');
        });
        $first = WindowNote::create(['title' => 'Renewal call']);
        $second = WindowNote::create(['title' => 'Training plan']);

        $page = Livewire::test($manager)->call($open, $component, ['note' => $first->id])->assertSee('Renewal call');
        $id = array_key_first($page->get('components'));
        $first->delete();

        $page->call($open, $component, ['note' => $second->id])->assertOk()->assertSee('Training plan')->assertCount('components', 2);
        // Opened again with the same note: the same one, not a second.
        $page->call($open, $component, ['note' => $second->id])->assertOk()->assertCount('components', 2);
        $this->assertSame($id, array_key_first($page->get('components')));
    }
}
