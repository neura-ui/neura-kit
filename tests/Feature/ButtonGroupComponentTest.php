<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Neura\Kit\Tests\TestCase;

/**
 * The button group's text that morphs: its letters sit in an inline track, so nothing may stand
 * between them, or each shows a space after it until the script draws the text anew.
 */
class ButtonGroupComponentTest extends TestCase
{
    private function track(string $html): string
    {
        $this->assertSame(1, preg_match('/<span class="nk-group-morph-track" wire:ignore>(.*?)<\/span><\/span>/s', $html, $match), 'one morph track');

        return $match[1].'</span>';
    }

    public function test_the_letters_of_a_text_touch()
    {
        $html = Blade::render('<x-neura::button-group><x-neura::button-group.item id="level" label="Level" content="Medium" :values="[\'Low\', \'Medium\', \'High\']" /></x-neura::button-group>');
        $track = $this->track($html);

        $this->assertMatchesRegularExpression('/^(<span class="nk-group-morph-glyph" data-glyph="[^"]+">[^<]<\/span>)+$/u', $track, 'glyph after glyph, nothing between');
        $this->assertSame(6, substr_count($track, 'class="nk-group-morph-glyph"'));
    }

    public function test_a_space_in_the_text_is_a_glyph_of_its_own()
    {
        $track = $this->track(Blade::render('<x-neura::button-group><x-neura::button-group.item id="say" label="Say" content="Ok wait" /></x-neura::button-group>'));

        $this->assertMatchesRegularExpression('/^(<span class="nk-group-morph-glyph" data-glyph="[^"]+">[^<]<\/span>)+$/u', $track);
        $this->assertStringContainsString(">\u{00A0}</span>", $track, 'the space kept, as a no-break space');
        $this->assertSame(7, substr_count($track, 'class="nk-group-morph-glyph"'));
    }
}
