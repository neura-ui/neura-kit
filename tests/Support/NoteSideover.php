<?php

namespace Neura\Kit\Tests\Support;

use Neura\Kit\Support\Sideover\SideoverComponent;

/** A sideover on a model. */
class NoteSideover extends SideoverComponent
{
    public WindowNote $note;

    public function render(): string
    {
        return '<div>{{ $note->title }}</div>';
    }
}
