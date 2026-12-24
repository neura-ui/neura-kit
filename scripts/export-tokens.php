<?php

/*
 * Regenerate packages/tokens/src/generated from the PHP style data.
 *
 *   php scripts/export-tokens.php          write the files
 *   php scripts/export-tokens.php --check  exit 1 if they are out of date
 */

$root = dirname(__DIR__);

require $root.'/vendor/autoload.php';
require __DIR__.'/TokenExporter.php';

use Neura\Kit\Scripts\TokenExporter;

if (in_array('--check', $argv, true)) {
    $dir = $root.'/'.TokenExporter::OUTPUT;
    $stale = [];

    $modules = TokenExporter::modules($root);
    foreach ($modules as $name => $contents) {
        if (@file_get_contents($dir.'/'.$name) !== $contents) {
            $stale[] = $name;
        }
    }
    foreach (glob($dir.'/*.ts') ?: [] as $file) {
        if (! isset($modules[basename($file)])) {
            $stale[] = basename($file).' (no longer generated)';
        }
    }

    if (@file_get_contents($root.'/'.TokenExporter::FONTS) !== TokenExporter::fonts()) {
        $stale[] = basename(TokenExporter::FONTS);
    }

    if ($stale) {
        fwrite(STDERR, 'Out of date: '.implode(', ', $stale)."\nRun: php scripts/export-tokens.php\n");
        exit(1);
    }

    echo "Tokens are up to date.\n";
    exit(0);
}

TokenExporter::write($root);
echo 'Wrote '.TokenExporter::OUTPUT."\n";
