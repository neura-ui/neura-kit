<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Neura\Kit\Tests\TestCase;

/**
 * What a screen reader is told of a modal, a dialog and a switch. The focus they hold is
 * Alpine's, checked in a browser; the component packages' are in dialogs-behaviour.mjs.
 */
class DialogNamesTest extends TestCase
{
    /** The attributes of the element with this role, decoded. */
    private function tag(string $html, string $role): string
    {
        $this->assertSame(1, preg_match('/<\w+(?=[^>]*\srole="'.$role.'")(?:"[^"]*"|\'[^\']*\'|[^>"\'])*>/', $html, $found), "one {$role}");

        return html_entity_decode($found[0]);
    }

    public function test_a_modal_is_named_by_its_header(): void
    {
        $html = Blade::render('<x-neura::modal><x-neura::modal.header>Edit</x-neura::modal.header></x-neura::modal>');
        $panel = $this->tag($html, 'dialog');

        // Its id is Alpine's own ($id), not read from the page: Livewire's morph reads the binding before the title is in it.
        $this->assertStringContainsString('nk-dialog-title', $html);
        $this->assertMatchesRegularExpression('/x-bind:aria-labelledby="[^"]*\$id\(\'nk-dialog-title\'\)/', $panel);
        $this->assertStringContainsString('data-dialog-title', $html);
        $this->assertStringContainsString('x-trap', $panel);
    }

    public function test_what_the_app_names_keeps_its_name(): void
    {
        foreach (['<x-neura::modal aria-label="Welcome">Hello</x-neura::modal>', '<x-neura::dialog aria-label="Welcome">Hello</x-neura::dialog>'] as $view) {
            $panel = $this->tag(Blade::render($view), 'dialog');

            $this->assertStringContainsString('aria-label="Welcome"', $panel, $view);
            $this->assertStringNotContainsString('aria-labelledby', $panel, $view);
        }
    }

    public function test_a_switch_takes_the_apps_name(): void
    {
        $this->assertStringContainsString('aria-label="Night mode"', $this->tag(Blade::render('<x-neura::switch aria-label="Night mode" />'), 'switch'));
        $this->assertStringContainsString('aria-labelledby="night"', $this->tag(Blade::render('<x-neura::switch aria-labelledby="night" />'), 'switch'));
        $this->assertStringNotContainsString('aria-labelledby', $this->tag(Blade::render('<x-neura::switch />'), 'switch'), 'no label: nothing to point to');
    }
}
