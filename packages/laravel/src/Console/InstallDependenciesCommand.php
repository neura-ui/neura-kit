<?php

namespace Neura\Kit\Console;

use Illuminate\Console\Command;

class InstallDependenciesCommand extends Command
{
    protected $signature = 'neura-kit:install-deps {--check : Only check dependencies without installing}';

    protected $description = 'Install missing JavaScript dependencies for Neura Kit';

    /**
     * Alpine and the plugins the views use, which resources/js/alpine.ts imports.
     * Livewire brings its own Alpine with them.
     */
    public const ALPINE = [
        'alpinejs',
        '@alpinejs/anchor',
        '@alpinejs/collapse',
        '@alpinejs/focus',
        '@alpinejs/intersect',
        '@alpinejs/persist',
    ];

    /**
     * JavaScript packages the app needs for the kit, by name and version.
     *
     * Without Livewire, the app starts Alpine itself, so it needs Alpine and its
     * plugins. Nothing else: chart, editor, flow, orb and other media engines are
     * native (DOM / canvas) and pull in nothing. Chart.js, Tiptap, Editor.js and
     * lottie-web were listed here until those variants were removed.
     *
     * @return array<string, string>
     */
    public static function dependencies(): array
    {
        if (class_exists(\Livewire\Livewire::class)) {
            return [];
        }

        return array_fill_keys(self::ALPINE, '^3.14.0');
    }

    public function handle(): int
    {
        $packageJsonPath = base_path('package.json');

        if (! file_exists($packageJsonPath)) {
            $this->error('package.json not found! Please run npm init first.');

            return self::FAILURE;
        }

        $packageJson = json_decode(file_get_contents($packageJsonPath), true);

        if (! $packageJson) {
            $this->error('Invalid package.json file!');

            return self::FAILURE;
        }

        $dependencies = $packageJson['dependencies'] ?? [];
        $devDependencies = $packageJson['devDependencies'] ?? [];
        $allDeps = array_merge($dependencies, $devDependencies);

        $missing = [];
        $needsUpdate = [];

        foreach (static::dependencies() as $package => $version) {
            if (! isset($allDeps[$package])) {
                $missing[$package] = $version;
            } elseif ($this->requiresUpdate($allDeps[$package], $version)) {
                $needsUpdate[$package] = $version;
            }
        }

        if (empty($missing) && empty($needsUpdate)) {
            $this->info('✅ All Neura Kit dependencies are installed and up to date!');

            return self::SUCCESS;
        }

        if (! empty($missing)) {
            $this->warn('Missing dependencies:');
            foreach ($missing as $package => $version) {
                $this->line("  - {$package}@{$version}");
            }
        }

        if (! empty($needsUpdate)) {
            $this->warn('Dependencies that need updating:');
            foreach ($needsUpdate as $package => $version) {
                $current = $allDeps[$package];
                $this->line("  - {$package}: {$current} → {$version}");
            }
        }

        if ($this->option('check')) {
            $this->line('');
            $this->info('Run without --check to install missing dependencies.');

            return self::SUCCESS;
        }

        $this->line('');

        if (! $this->confirm('Install missing dependencies?', true)) {
            return self::SUCCESS;
        }

        $packagesToInstall = [];
        foreach ($missing as $package => $version) {
            $packagesToInstall[] = "{$package}@{$version}";
        }
        foreach ($needsUpdate as $package => $version) {
            $packagesToInstall[] = "{$package}@{$version}";
        }

        $command = $this->detectPackageManager();
        $installCommand = $this->buildInstallCommand($command, $packagesToInstall);

        $this->info("Installing dependencies using {$command}...");
        $this->line("Running: {$installCommand}");
        $this->line('');

        passthru($installCommand, $exitCode);

        if ($exitCode === 0) {
            $this->line('');
            $this->info('✅ All dependencies installed successfully!');

            return self::SUCCESS;
        }

        $this->error('Failed to install dependencies. Please install manually.');

        return self::FAILURE;
    }

    protected function detectPackageManager(): string
    {
        if (file_exists(base_path('yarn.lock'))) {
            return 'yarn';
        }

        if (file_exists(base_path('pnpm-lock.yaml'))) {
            return 'pnpm';
        }

        return 'npm';
    }

    protected function buildInstallCommand(string $manager, array $packages): string
    {
        $packageList = implode(' ', $packages);

        return match ($manager) {
            'yarn' => "yarn add {$packageList}",
            'pnpm' => "pnpm add {$packageList}",
            default => "npm install {$packageList}",
        };
    }

    protected function requiresUpdate(string $current, string $required): bool
    {
        $normalizedCurrent = $this->normalizeVersion($current);
        $normalizedRequired = $this->normalizeVersion($required);

        if ($normalizedCurrent === null || $normalizedRequired === null) {
            return false;
        }

        return version_compare($normalizedCurrent, $normalizedRequired, '<');
    }

    protected function normalizeVersion(string $version): ?string
    {
        $trimmed = ltrim($version, '^~>=< v');
        $cleaned = preg_replace('/[^0-9.]/', '', $trimmed);

        return $cleaned !== '' ? $cleaned : null;
    }
}
