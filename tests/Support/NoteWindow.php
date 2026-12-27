<?php

namespace Neura\Kit\Tests\Support;

use Neura\Kit\Support\FloatingWindow\FloatingWindowComponent;

/** A window on a model, which it can delete. */
class NoteWindow extends FloatingWindowComponent
{
    public WindowNote $note;

    public function delete(): void
    {
        $this->note->delete();
        $this->closeFloatingWindow();
    }

    public function render(): string
    {
        return '<div>{{ $note->title }}</div>';
    }
}
