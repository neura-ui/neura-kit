<?php

namespace Neura\Kit\Tests\Support;

use Livewire\Component;

class PhotosPlainForm extends Component
{
    public array $photos = [];

    public string $view = '<neura::dropzone upload-url="" multiple wire:model="photos" />';

    public function render(): string
    {
        return "<div>{$this->view}</div>";
    }
}
