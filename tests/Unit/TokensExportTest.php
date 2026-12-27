<?php

namespace Neura\Kit\Tests\Unit;

use Neura\Kit\Scripts\TokenExporter;
use Neura\Kit\Tests\TestCase;

require_once __DIR__.'/../../scripts/TokenExporter.php';

/**
 * packages/tokens/src/generated is committed so JavaScript apps never need PHP.
 * This keeps it in step with packages/laravel/src/Packs, config/neura-kit.php and packages/laravel/src/Support/Styles.
 */
class TokensExportTest extends TestCase
{
    public function test_generated_tokens_match_the_php_sources(): void
    {
        $root = dirname(__DIR__, 2);
        $dir = $root.'/'.TokenExporter::OUTPUT;
        $modules = TokenExporter::modules($root);
        $hint = ' is out of date. Run: php scripts/export-tokens.php';

        foreach ($modules as $name => $contents) {
            $this->assertFileExists($dir.'/'.$name, $name.$hint);
            $this->assertSame($contents, file_get_contents($dir.'/'.$name), $name.$hint);
        }

        foreach (glob($dir.'/*.ts') ?: [] as $file) {
            $this->assertArrayHasKey(basename($file), $modules, basename($file).' has no PHP source any more.'.$hint);
        }
    }

    public function test_the_fonts_of_the_theme_generator_match_the_php_source(): void
    {
        $this->assertSame(TokenExporter::fonts(), file_get_contents(dirname(__DIR__, 2).'/'.TokenExporter::FONTS), 'font-presets.ts is out of date. Run: php scripts/export-tokens.php');
    }

    public function test_every_pack_reaches_the_tokens(): void
    {
        $modules = TokenExporter::modules(dirname(__DIR__, 2));

        $this->assertStringContainsString('export const colorAll =', $modules['button.ts']);
        $this->assertStringContainsString('export const styles =', $modules['button.ts']);
        $this->assertStringContainsString('export const rounded =', $modules['shared.ts']);
        $this->assertStringContainsString('export const components =', $modules['defaults.ts']);
        $this->assertStringContainsString("export * as button from './button';", $modules['index.ts']);
    }
}
