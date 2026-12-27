<?php

namespace Neura\Kit\Tests\Feature;

use Livewire\Component;
use Livewire\Livewire;
use Livewire\LivewireManager;
use Livewire\WithFileUploads;
use Neura\Kit\Tests\TestCase;
use PHPUnit\Framework\Attributes\RequiresMethod;

/**
 * A dropzone without an address: its script gives the files to Livewire's own upload when the
 * component around it takes files. What it does then: tests/js/parity/dropzone-states.test.ts.
 */
#[RequiresMethod(LivewireManager::class, 'test')]
class DropzoneLivewireTest extends TestCase
{
    public function test_without_an_address_livewire_uploads_the_files_of_a_component_that_takes_them(): void
    {
        $this->assertStringContainsString('wireUploads: true', Livewire::test(PhotosForm::class)->html());
    }

    public function test_it_does_not_where_the_component_takes_none_nor_with_an_address_nor_without_a_model(): void
    {
        $this->assertStringContainsString('wireUploads: false', Livewire::test(PhotosPlainForm::class)->html());
        $this->assertStringContainsString('wireUploads: false', Livewire::test(PhotosForm::class, ['view' => '<neura::dropzone wire:model="photos" />'])->html());
        $this->assertStringContainsString('wireUploads: false', Livewire::test(PhotosForm::class, ['view' => '<neura::dropzone upload-url="" />'])->html());
        $this->assertStringContainsString('wireUploads: false', $this->blade('<neura::dropzone upload-url="" wire:model="photos" />')->__toString());
    }
}

class PhotosPlainForm extends Component
{
    public array $photos = [];

    public string $view = '<neura::dropzone upload-url="" multiple wire:model="photos" />';

    public function render(): string
    {
        return "<div>{$this->view}</div>";
    }
}

class PhotosForm extends PhotosPlainForm
{
    use WithFileUploads;
}
