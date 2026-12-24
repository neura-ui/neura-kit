<?php

namespace Neura\Kit\Console;

use Illuminate\Console\Command;

class InstallNeuraKitCommand extends Command
{
    protected $signature = 'neura-kit:install';

    protected $description = 'Install Neura Kit assets automatically in Vite configuration';

    public function handle(): int
    {
        $viteConfigPath = $this->resolveViteConfigPath();

        if ($viteConfigPath === null) {
            $this->error('No vite.config.js or vite.config.ts found.');

            return self::FAILURE;
        }

        $viteConfigName = basename($viteConfigPath);

        $this->updateAddresses($viteConfigPath);

        $viteConfig = file_get_contents($viteConfigPath);

        if (str_contains($viteConfig, 'neuraKit(')) {
            $this->info("Neura Kit is already configured in {$viteConfigName}");
            $this->explainAlpine();

            return self::SUCCESS;
        }

        $pluginPath = realpath(__DIR__.'/../../resources/js/index.ts');

        if (! $pluginPath || ! file_exists($pluginPath)) {
            $this->error('Vite plugin not found!');

            return self::FAILURE;
        }

        $vendorPath = base_path('vendor/neura-ui/neura-kit/packages/laravel/resources/js/index.ts');

        if (! file_exists($vendorPath)) {
            $this->error('Neura Kit package not found in vendor directory!');

            return self::FAILURE;
        }

        $pluginImport = "import neuraKit from './vendor/neura-ui/neura-kit/packages/laravel/resources/js/index.ts';";

        $viteConfig = $this->ensureImport($viteConfig, $pluginImport);

        if ($viteConfig === null) {
            $this->error("Could not automatically configure {$viteConfigName}. Please add manually:");
            $this->line('');
            $this->line("1. Add import: {$pluginImport}");
            $this->line('2. Add plugin: neuraKit()');

            return self::FAILURE;
        }

        $viteConfig = $this->ensurePluginUsage($viteConfig);

        if ($viteConfig === null) {
            $this->error("Could not automatically configure {$viteConfigName}. Please add manually:");
            $this->line('');
            $this->line("1. Add import: {$pluginImport}");
            $this->line('2. Add plugin: neuraKit()');

            return self::FAILURE;
        }

        file_put_contents($viteConfigPath, $viteConfig);

        $this->info("✅ Neura Kit has been automatically configured in {$viteConfigName}");

        $this->configureTailwindSource();

        $this->info('The assets will be automatically injected without modifying app.css and app.js');
        $this->line('');
        $this->info('💡 Next step: Run "php artisan neura-kit:install-deps" to install JavaScript dependencies');

        $this->explainAlpine();

        return self::SUCCESS;
    }

    /** Without Livewire, nothing starts Alpine unless the app does (README, quick start step 3). */
    private function explainAlpine(): void
    {
        if (class_exists(\Livewire\Livewire::class)) {
            return;
        }

        $this->line('');
        $this->info('💡 Without Livewire, the app starts Alpine. In resources/js/app.js:');
        $this->line("   import Alpine from '../../vendor/neura-ui/neura-kit/packages/laravel/resources/js/alpine.ts';");
        $this->line('   Alpine.start();');
    }

    /** An app that comes from 3.x names the kit's folders where they were, at the package's root. */
    private function updateAddresses(string $viteConfigPath): void
    {
        foreach ([$viteConfigPath, resource_path('css/app.css'), resource_path('js/app.js')] as $path) {
            if (! file_exists($path)) {
                continue;
            }

            $content = file_get_contents($path);
            $updated = preg_replace('~(neura-ui/neura-kit/)(?=(?:resources|src)/)~', '$1packages/laravel/', $content);

            if ($updated !== $content) {
                file_put_contents($path, $updated);
                $this->info('✅ Neura Kit addresses updated in '.basename($path));
            }
        }
    }

    private function configureTailwindSource(): void
    {
        $cssPath = resource_path('css/app.css');

        if (! file_exists($cssPath)) {
            $this->warn('⚠️  resources/css/app.css not found. Please add manually:');
            $this->line("@source '../../vendor/neura-ui/neura-kit/packages/laravel/**/*.{js,ts,vue,blade.php,php}';");

            return;
        }

        $cssContent = file_get_contents($cssPath);
        $sourceDirective = "@source '../../vendor/neura-ui/neura-kit/packages/laravel/**/*.{js,ts,vue,blade.php,php}';";

        if (str_contains($cssContent, 'vendor/neura-ui/neura-kit')) {
            $this->info('✅ Tailwind source directive already configured in app.css');

            return;
        }

        $lines = explode("\n", $cssContent);
        $insertIndex = 0;

        foreach ($lines as $index => $line) {
            $trimmed = trim($line);
            if (str_starts_with($trimmed, '@import') || str_starts_with($trimmed, '@source') || str_starts_with($trimmed, '@tailwind')) {
                $insertIndex = $index + 1;
            }
        }

        array_splice($lines, $insertIndex, 0, [$sourceDirective]);

        file_put_contents($cssPath, implode("\n", $lines));

        $this->info('✅ Tailwind source directive added to app.css');
    }

    private function resolveViteConfigPath(): ?string
    {
        foreach (['vite.config.js', 'vite.config.mjs', 'vite.config.ts', 'vite.config.mts'] as $file) {
            $path = base_path($file);

            if (file_exists($path)) {
                return $path;
            }
        }

        return null;
    }

    private function ensureImport(string $viteConfig, string $pluginImport): ?string
    {
        if (str_contains($viteConfig, 'neura-kit/packages/laravel/resources/js/index.ts')) {
            return $viteConfig;
        }

        $lines = explode("\n", $viteConfig);
        $lastImportIndex = null;

        foreach ($lines as $index => $line) {
            if (str_starts_with(trim($line), 'import ')) {
                $lastImportIndex = $index;
            }
        }

        if ($lastImportIndex === null) {
            array_unshift($lines, $pluginImport);
        } else {
            array_splice($lines, $lastImportIndex + 1, 0, [$pluginImport]);
        }

        return implode("\n", $lines);
    }

    private function ensurePluginUsage(string $viteConfig): ?string
    {
        if (str_contains($viteConfig, 'neuraKit(')) {
            return $viteConfig;
        }

        $updated = preg_replace('/plugins:\s*\[/m', "plugins: [\n        neuraKit(),\n        ", $viteConfig, 1, $count);

        return $count > 0 ? $updated : null;
    }
}
