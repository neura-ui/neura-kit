<?php

declare(strict_types=1);

namespace Neura\Kit\Console;

use Illuminate\Console\GeneratorCommand;
use Illuminate\Support\Str;
use Neura\Kit\Console\Concerns\NamesComponents;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Input\InputOption;

#[AsCommand(name: 'make:spotlight')]
class MakeSpotlightCommand extends GeneratorCommand
{
    use NamesComponents;

    protected $name = 'make:spotlight';

    protected $description = 'Create a new Spotlight command class';

    public function handle(): ?bool
    {
        if (! $this->canBeClass(explode('/', $this->getNameInput()))) {
            $this->components->error("[{$this->argument('name')}] cannot be the name of a class.");

            return false;
        }

        return parent::handle();
    }

    protected function getNameInput(): string
    {
        return implode('/', $this->studlySegments(
            parent::getNameInput(),
            $this->getDefaultNamespace(trim($this->rootNamespace(), '\\')),
        ));
    }

    protected function type(): string
    {
        $type = $this->option('type') ?? 'action';

        return match ($type) {
            'search' => 'Spotlight Search Provider',
            'ai' => 'Spotlight AI Provider',
            default => 'Spotlight Command',
        };
    }

    protected function getStub(): string
    {
        $type = $this->option('type') ?? 'action';

        $stubName = match ($type) {
            'search' => 'search-provider.stub',
            'ai' => 'ai-provider.stub',
            default => 'command.stub',
        };

        return __DIR__.'/../../stubs/Spotlight/'.$stubName;
    }

    protected function getDefaultNamespace($rootNamespace): string
    {
        $type = $this->option('type') ?? 'action';

        return match ($type) {
            'search' => $rootNamespace.'\\Spotlight\\Search',
            'ai' => $rootNamespace.'\\Spotlight\\Ai',
            default => $rootNamespace.'\\Spotlight\\Commands',
        };
    }

    protected function buildClass($name): string
    {
        $stub = parent::buildClass($name);
        $type = $this->option('type') ?? 'action';

        // Two commands of the same name in two folders are two ids.
        $segments = explode('/', $this->getNameInput());
        $segments[] = preg_replace('/(?<=.)(?:Command|Provider)$/', '', array_pop($segments));
        $commandName = Str::headline(last($segments));
        $commandId = implode('-', $this->kebabSegments($segments));

        $stub = str_replace('{{ commandName }}', $commandName, $stub);
        $stub = str_replace('{{ commandId }}', $commandId, $stub);

        // Handle type-specific execute method for commands only
        if (in_array($type, ['action', 'navigation'])) {
            return match ($type) {
                'navigation' => $this->buildNavigationCommand($stub),
                default => str_replace('{{ executeMethod }}', '// TODO: Implement your action logic here', $stub),
            };
        }

        return $stub;
    }

    protected function buildNavigationCommand(string $stub): string
    {
        return str_replace(
            '{{ executeMethod }}',
            "return \$this->goTo('/');",
            $stub
        );
    }

    protected function getOptions(): array
    {
        return [
            ['type', 't', InputOption::VALUE_OPTIONAL, 'The type of command (action, navigation, search, ai)', 'action'],
            ['force', 'f', InputOption::VALUE_NONE, 'Create the class even if the command already exists'],
        ];
    }
}
