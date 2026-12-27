<?php

namespace Neura\Kit\Console;

use Illuminate\Console\Command;
use Illuminate\Support\Str;
use Neura\Kit\Console\Concerns\MakesComponents;

class MakeModalCommand extends Command
{
    use MakesComponents;

    protected $signature = 'neura-kit:make-modal {name : The name of the modal component}';

    protected $description = 'Create a new Neura Kit modal component';

    public function handle(): int
    {
        $segments = $this->askedFor();

        if ($segments === null) {
            return self::FAILURE;
        }

        $class = $this->rootNamespace().'\\'.implode('\\', $segments);
        $classPath = $this->getPath($class);
        $viewName = implode('/', $this->kebabSegments($segments));
        $viewPath = $this->viewDirectory().'/'.$viewName.'.blade.php';

        if ($this->files->exists($classPath)) {
            $this->error('Component class already exists!');

            return self::FAILURE;
        }

        if ($this->files->exists($viewPath)) {
            $this->error('Component view already exists!');

            return self::FAILURE;
        }

        $this->makeDirectory($classPath);
        $this->makeDirectory($viewPath);

        $this->files->put($classPath, $this->resolveStub('modal/Modal.stub', [
            'namespace' => Str::beforeLast($class, '\\'),
            'class' => last($segments),
            'view' => $this->dotted($viewName),
        ]));
        $this->files->put($viewPath, $this->resolveStub('modal/modal.blade.stub', [
            'title' => Str::headline(last($segments)),
        ]));

        $this->info('Modal component created successfully.');
        $this->line("Class: {$classPath}");
        $this->line("View: {$viewPath}");

        return self::SUCCESS;
    }

    protected function viewDirectory(): string
    {
        return config('livewire.view_path') ?: resource_path('views/livewire');
    }

    /** The view as view() names it. */
    protected function dotted(string $viewName): string
    {
        $folder = trim(Str::after($this->viewDirectory(), resource_path('views')), '/\\');

        return str_replace(['/', '\\'], '.', $folder === '' ? $viewName : "{$folder}/{$viewName}");
    }
}
