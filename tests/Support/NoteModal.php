<?php

namespace Neura\Kit\Tests\Support;

use Neura\Kit\Support\Modal\ModalComponent;

/** A modal on a model. */
class NoteModal extends ModalComponent
{
    public WindowNote $note;

    public function render(): string
    {
        return '<div>{{ $note->title }}</div>';
    }
}
