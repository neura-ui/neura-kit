<?php

namespace Neura\Kit\Tests\Support;

use Livewire\Attributes\Locked;
use Livewire\Component;
use Neura\Kit\Concerns\WithDropzone;

class DocumentsForm extends Component
{
    use WithDropzone;

    public $documents = [];

    #[Locked]
    public array $folders = [1, 2];

    public int $stored = 0;

    public function save(): void
    {
        $this->stored = count($this->storeDropzoneFiles('documents', 'uploads', 'public'));
        $this->clearDropzone('documents');
    }

    public function saveOne(): void
    {
        $this->stored = $this->storeDropzoneFile('documents', 'uploads', 'public') === null ? 0 : 1;
    }

    public function render(): string
    {
        return '<div></div>';
    }
}
