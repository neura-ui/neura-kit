<?php

namespace Neura\Kit\Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * One folder per library in packages/. Composer reads composer.json at the root and installs
 * packages/laravel alone: with the npm packages left out by a rule on the whole of packages/,
 * it would install a kit with no code, and nothing here would say so.
 */
class PackageLayoutTest extends TestCase
{
    private const ROOT = __DIR__.'/../..';

    public function test_composer_loads_the_laravel_package_from_its_folder(): void
    {
        $composer = json_decode((string) file_get_contents(self::ROOT.'/composer.json'), true);

        $this->assertSame(['Neura\\Kit\\' => 'packages/laravel/src/'], $composer['autoload']['psr-4']);
        $this->assertFileExists(self::ROOT.'/packages/laravel/src/NeuraKitServiceProvider.php');

        foreach (['src', 'config', 'stubs', 'resources'] as $folder) {
            $this->assertDirectoryDoesNotExist(self::ROOT."/{$folder}", 'the Laravel package is in packages/laravel');
        }
    }

    public function test_composer_ships_the_laravel_package_and_not_the_others(): void
    {
        $rules = $this->exportRules(array_map(fn (string $path): string => 'packages/'.basename($path), glob(self::ROOT.'/packages/*')));

        $this->assertSame('unset', $rules['packages/laravel']);
        unset($rules['packages/laravel']);
        $this->assertSame(['set'], array_values(array_unique($rules)), json_encode($rules));
    }

    /** The tests and their fixtures weigh far more than the kit. */
    public function test_composer_does_not_ship_the_tests(): void
    {
        $this->assertSame(['tests' => 'set', 'scripts' => 'set'], $this->exportRules(['tests', 'scripts']));
    }

    /** @return array<string, string> */
    private function exportRules(array $paths): array
    {
        exec('git -C '.escapeshellarg(self::ROOT).' check-attr export-ignore -- '.implode(' ', array_map('escapeshellarg', $paths)).' 2>/dev/null', $lines, $status);

        if ($status !== 0) {
            $this->markTestSkipped('not a git checkout');
        }

        $rules = [];
        foreach ($lines as $line) {
            [$path, , $rule] = explode(': ', $line);
            $rules[$path] = $rule;
        }

        return $rules;
    }
}
