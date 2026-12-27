<?php

namespace Neura\Kit\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Neura\Kit\Tests\TestCase;

/**
 * The markup @neura-kit/html ships for pages without Blade: what these Blade tags render,
 * written to packages/html/snippets, plus the page the snippets come together on
 * (packages/html/demo.html). A page copies a snippet as is; the bundle brings Alpine and
 * the kit's script, and @neura-kit/theme the CSS.
 *
 * Only components that work in the browser with the bundle alone are listed: no Livewire,
 * no server endpoint. The modal and the dialog open from Livewire or their `open` prop,
 * so a page opens dialogs from JavaScript instead (`NeuraKit.dialog()`), which the
 * bundle's dialog manager shows.
 *
 * Changing one of these views on purpose: run with NEURA_KIT_UPDATE_FIXTURES=1 to rewrite
 * the snippets, then rebuild the package so its bundle carries the new managers.
 */
class HtmlSnippetsTest extends TestCase
{
    private const DIR = __DIR__.'/../../packages/html/snippets';

    private const DEMO = __DIR__.'/../../packages/html/demo.html';

    /** The demo's buttons that call the kit from JavaScript. */
    private const FROM_JAVASCRIPT = <<<'BLADE'
        <neura::button id="toast-button" variant="primary" onclick="NeuraKit.toast('Saved').success()">Show a toast</neura::button>
        <neura::button id="dialog-button" variant="danger-outline" onclick="NeuraKit.dialog('Delete this file?').danger().show()">Open a dialog</neura::button>
        BLADE;

    /** @return array<string, string> */
    private function snippets(): array
    {
        return [
            'button' => <<<'BLADE'
                <neura::button variant="primary">Save</neura::button>
                <neura::button variant="danger-outline" icon="trash">Delete</neura::button>
                BLADE,
            'spinner' => '<neura::spinner />',
            'tabs' => <<<'BLADE'
                <neura::tabs>
                    <neura::tabs.list>
                        <neura::tabs.trigger value="account">Account</neura::tabs.trigger>
                        <neura::tabs.trigger value="billing">Billing</neura::tabs.trigger>
                    </neura::tabs.list>
                    <neura::tabs.content value="account">Account settings</neura::tabs.content>
                    <neura::tabs.content value="billing">Billing details</neura::tabs.content>
                </neura::tabs>
                BLADE,
            'dropdown' => <<<'BLADE'
                <neura::dropdown>
                    <x-slot:button><neura::button>Options</neura::button></x-slot:button>
                    <x-slot:menu>
                        <neura::dropdown.item>Rename</neura::dropdown.item>
                        <neura::dropdown.item>Duplicate</neura::dropdown.item>
                    </x-slot:menu>
                </neura::dropdown>
                BLADE,
            'accordion' => <<<'BLADE'
                <neura::accordion>
                    <neura::accordion.item trigger="Shipping">Orders ship within two days.</neura::accordion.item>
                    <neura::accordion.item trigger="Returns">Returns are free for thirty days.</neura::accordion.item>
                </neura::accordion>
                BLADE,
            'select' => <<<'BLADE'
                <neura::select name="fruit" placeholder="Pick a fruit">
                    <neura::select.option value="apple" label="Apple" />
                    <neura::select.option value="pear" label="Pear" />
                </neura::select>
                BLADE,
            'slider' => '<neura::slider name="price" :value="40" />',
            'checkbox-group' => <<<'BLADE'
                <neura::checkbox.group>
                    <neura::checkbox name="plan[]" value="monthly" label="Monthly" />
                    <neura::checkbox name="plan[]" value="yearly" label="Yearly" />
                </neura::checkbox.group>
                BLADE,
            'textarea' => '<neura::textarea name="notes" rows="3" />',
            // What @neuraKit renders without Livewire, minus its locale script: the bundle
            // reads <html lang>. The bundle adds it to a page that has none.
            'managers' => "<neura::dialog-manager/>\n<neura::toast/>",
        ];
    }

    public function test_the_snippets_are_what_the_views_render(): void
    {
        $rendered = [];

        foreach ($this->snippets() as $name => $blade) {
            $html = $this->draw($blade);

            $this->assertSame($html, $this->draw($blade), "{$name}: the view renders differently each time, so a snippet cannot be frozen.");

            $rendered[$name] = $this->file($blade, $html);
        }

        $demo = $this->demo(trim(Blade::render(self::FROM_JAVASCRIPT)), array_diff_key($rendered, ['managers' => true]));

        if (getenv('NEURA_KIT_UPDATE_FIXTURES')) {
            @mkdir(self::DIR, 0755, true);
            array_map('unlink', glob(self::DIR.'/*.html') ?: []);

            foreach ($rendered as $name => $contents) {
                file_put_contents(self::DIR."/{$name}.html", $contents);
            }

            file_put_contents(self::DEMO, $demo);
            $this->markTestSkipped('Snippets rewritten: '.realpath(self::DIR));
        }

        $frozen = array_map(fn (string $path) => basename($path, '.html'), glob(self::DIR.'/*.html') ?: []);
        sort($frozen);
        $names = array_keys($rendered);
        sort($names);

        $this->assertSame($names, $frozen, 'packages/html/snippets lists other files: rewrite them.');

        foreach ($rendered as $name => $contents) {
            $this->assertSame($contents, file_get_contents(self::DIR."/{$name}.html"), "{$name}.html is stale: rewrite the snippets.");
        }

        $this->assertSame($demo, file_get_contents(self::DEMO), 'demo.html is stale: rewrite the snippets.');
    }

    /** The id of a box is random outside Livewire: a snippet counts its boxes instead. */
    private function draw(string $blade): string
    {
        $ids = [];

        return preg_replace_callback('/(?<=nk-checkbox-)[0-9a-f]{8}/', function (array $id) use (&$ids): string {
            return (string) ($ids[$id[0]] ??= count($ids) + 1);
        }, trim(Blade::render($blade)));
    }

    private function file(string $blade, string $html): string
    {
        $source = implode("\n", array_map(fn (string $line) => '  '.$line, explode("\n", $blade)));

        return "<!--\n  Rendered by Neura Kit from:\n\n{$source}\n\n  Regenerate with NEURA_KIT_UPDATE_FIXTURES=1 (tests/Feature/HtmlSnippetsTest.php).\n-->\n{$html}\n";
    }

    /**
     * The page every snippet sits on. It uses only classes the components write, which
     * @neura-kit/theme's compiled sheet holds.
     *
     * @param array<string, string> $snippets
     */
    private function demo(string $buttons, array $snippets): string
    {
        $sections = '';

        foreach ($snippets as $name => $contents) {
            $body = preg_replace('/^<!--.*?-->\n/s', '', $contents);
            $sections .= "\n        <section id=\"{$name}\" class=\"space-y-3\">\n            <h2 class=\"text-sm font-medium text-fg-muted\">{$name}</h2>\n{$body}        </section>\n";
        }

        return <<<HTML
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="utf-8">
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <title>Neura Kit in plain HTML</title>
                <!-- Paths for node_modules/@neura-kit/html, next to node_modules/@neura-kit/theme. -->
                <link rel="stylesheet" href="../theme/dist/neura-kit.css">
                <script defer src="dist/neura-kit.global.js"></script>
            </head>
            <body class="bg-surface text-fg p-8">
                <main class="mx-auto max-w-2xl space-y-8">
                    <h1 class="text-lg font-semibold">Neura Kit in plain HTML</h1>

                    <section id="from-javascript" class="space-y-3">
                        <h2 class="text-sm font-medium text-fg-muted">toasts and dialogs from JavaScript</h2>
                        <div class="flex gap-2">
            {$buttons}
                        </div>
                    </section>
            {$sections}
                </main>
            </body>
            </html>

            HTML;
    }
}
