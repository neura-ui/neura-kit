<?php

namespace Neura\Kit\Console;

use Illuminate\Console\Command;
use Illuminate\Support\Str;
use Neura\Kit\Console\Concerns\MakesComponents;

class MakeTableCommand extends Command
{
    use MakesComponents;

    protected $signature = 'neura-kit:make-table {name : The name of the table component}';

    protected $description = 'Create a new Neura Kit table component';

    public function handle(): int
    {
        $segments = $this->askedFor();

        if ($segments === null) {
            return self::FAILURE;
        }

        $class = $this->rootNamespace().'\\'.implode('\\', $segments);
        $classPath = $this->getPath($class);

        if ($this->files->exists($classPath)) {
            $this->error('Component class already exists!');

            return self::FAILURE;
        }

        $this->makeDirectory($classPath);

        $this->files->put($classPath, $this->resolveStub('table/Table.stub', [
            'namespace' => Str::beforeLast($class, '\\'),
            'class' => last($segments),
        ]));

        $this->info('Table component created successfully.');
        $this->line("Class: {$classPath}");
        $this->line('Note: The table view is automatically handled by the base Table component.');

        return self::SUCCESS;
    }
}
