<?php

namespace Neura\Kit\Console\Concerns;

use Illuminate\Filesystem\Filesystem;
use Illuminate\Support\Str;

/** What the commands that write a Livewire component share. */
trait MakesComponents
{
    use NamesComponents;

    protected $files;

    public function __construct(Filesystem $files)
    {
        parent::__construct();
        $this->files = $files;
    }

    /** @return list<string>|null The class asked for with its folders, or null once told why not. */
    protected function askedFor(): ?array
    {
        $segments = $this->studlySegments($this->argument('name'), $this->rootNamespace());

        if ($this->canBeClass($segments)) {
            return $segments;
        }

        $this->error("[{$this->argument('name')}] cannot be the name of a class.");

        return null;
    }

    protected function rootNamespace(): string
    {
        return trim(config('livewire.class_namespace') ?: 'App\\Livewire', '\\');
    }

    protected function getPath(string $class): string
    {
        $class = Str::replaceFirst($this->laravel->getNamespace(), '', $class);

        return $this->laravel['path'].'/'.str_replace('\\', '/', $class).'.php';
    }

    protected function makeDirectory(string $path): void
    {
        if (! $this->files->isDirectory(dirname($path))) {
            $this->files->makeDirectory(dirname($path), 0777, true, true);
        }
    }

    /** The app's copy of a stub, or the kit's, filled in. */
    protected function resolveStub(string $stub, array $replacements = []): string
    {
        $published = base_path("stubs/neura-kit/livewire/{$stub}");
        $content = (string) file_get_contents(file_exists($published) ? $published : __DIR__."/../../../stubs/livewire/{$stub}");

        foreach ($replacements as $key => $value) {
            $content = str_replace("[$key]", $value, $content);
        }

        return $content;
    }
}
