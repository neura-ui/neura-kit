<?php

namespace Neura\Kit\Tests\Support;

use Neura\Kit\Support\Modal\ModalComponent;

/**
 * What the modal manager opens in ManagerTranscriptTest: a header with its close button, a field
 * and a button. In a file of its own, as TestLivewireStub is.
 */
class ManagedModal extends ModalComponent
{
    public string $title = '';

    public function render(): string
    {
        return <<<'BLADE'
        <div>
            <x-neura::modal.header>{{ $title }}</x-neura::modal.header>
            <x-neura::modal.body><input name="note" aria-label="Note"></x-neura::modal.body>
            <x-neura::modal.footer><button type="button" data-next>Next</button></x-neura::modal.footer>
        </div>
        BLADE;
    }
}
