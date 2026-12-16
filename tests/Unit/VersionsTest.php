<?php

namespace Neura\Kit\Tests\Unit;

use PHPUnit\Framework\TestCase;

/**
 * One version for the Composer package and the npm packages: composer.json says it, every
 * package.json says the same, each npm package pins the kit's others to it exactly, and the
 * changelog has its section, the README badge says it. A release changes the version in one go. Each npm package also
 * carries the kit's LICENSE and a README, which npm ships whatever `files` lists.
 */
class VersionsTest extends TestCase
{
    private const ROOT = __DIR__.'/../..';

    private const PACKAGES = ['core', 'tokens', 'theme', 'react', 'vue', 'html'];

    public function test_the_npm_packages_carry_the_composer_version(): void
    {
        $version = $this->json('composer.json')['version'];

        foreach (self::PACKAGES as $name) {
            $package = $this->json("packages/{$name}/package.json");
            $this->assertSame($version, $package['version'], "@neura-kit/{$name}");

            foreach (['dependencies', 'peerDependencies', 'devDependencies'] as $field) {
                foreach ($package[$field] ?? [] as $dependency => $range) {
                    if (str_starts_with($dependency, '@neura-kit/')) {
                        $this->assertSame($version, $range, "@neura-kit/{$name} {$field}: {$dependency}");
                    }
                }
            }
        }
    }

    public function test_each_npm_package_ships_the_kit_license_and_a_readme(): void
    {
        $license = file_get_contents(self::ROOT.'/LICENSE');

        foreach (self::PACKAGES as $name) {
            $this->assertSame($license, @file_get_contents(self::ROOT."/packages/{$name}/LICENSE"), "@neura-kit/{$name}: LICENSE");
            $this->assertFileExists(self::ROOT."/packages/{$name}/README.md");
        }
    }

    public function test_the_changelog_and_the_readme_badge_have_the_version(): void
    {
        $version = $this->json('composer.json')['version'];

        $this->assertStringContainsString("## [{$version}]", (string) file_get_contents(self::ROOT.'/CHANGELOG.md'));
        $this->assertStringContainsString("badge/version-{$version}-", (string) file_get_contents(self::ROOT.'/README.md'));
    }

    private function json(string $path): array
    {
        return json_decode((string) file_get_contents(self::ROOT.'/'.$path), true, 512, JSON_THROW_ON_ERROR);
    }
}
