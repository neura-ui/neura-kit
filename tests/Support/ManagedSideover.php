<?php

namespace Neura\Kit\Tests\Support;

use Neura\Kit\Support\Sideover\SideoverComponent;

/** What the sideover manager opens in ManagerTranscriptTest: see ManagedModal. */
class ManagedSideover extends SideoverComponent
{
    public string $title = '';

    public function render(): string
    {
        return <<<'BLADE'
        <div>
            <x-neura::sideover.header>{{ $title }}</x-neura::sideover.header>
            <x-neura::sideover.body><input name="note" aria-label="Note"></x-neura::sideover.body>
            <x-neura::sideover.footer><button type="button" data-next>Next</button></x-neura::sideover.footer>
        </div>
        BLADE;
    }
}
