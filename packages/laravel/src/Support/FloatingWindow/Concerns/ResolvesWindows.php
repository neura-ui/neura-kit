<?php

declare(strict_types=1);

namespace Neura\Kit\Support\FloatingWindow\Concerns;

use Illuminate\Contracts\Routing\UrlRoutable;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Reflector;
use InvalidArgumentException;
use Livewire\Component;
use Neura\Kit\Support\FloatingWindow\Contracts\FloatingWindowComponent;
use ReflectionClass;
use ReflectionProperty;

/** From what the page sends, a class or a component's name and plain arguments, to what Livewire mounts. */
trait ResolvesWindows
{
    /**
     * @return class-string<Component&FloatingWindowComponent>
     */
    protected function windowClass(string $component): string
    {
        $class = $component;

        if (! class_exists($class)) {
            $path = array_map(
                fn (string $part): string => str_replace(['-', '_'], '', ucwords($part, '-_')),
                explode('.', $component)
            );
            $class = config('livewire.class_namespace', 'App\\Livewire').'\\'.implode('\\', $path);
        }

        if (! class_exists($class)) {
            throw new InvalidArgumentException("Component class [{$class}] not found for floating window [{$component}].");
        }

        if (! is_subclass_of($class, FloatingWindowComponent::class) || ! is_subclass_of($class, Component::class)) {
            throw new InvalidArgumentException(sprintf('[%s] is not a floating window: it must extend %s.', $class, \Neura\Kit\Support\FloatingWindow\FloatingWindowComponent::class));
        }

        return $class;
    }

    /**
     * The arguments, with the models and enums the class's public properties ask for.
     *
     * @param  class-string  $class
     * @param  array<string, mixed>  $arguments
     * @return array<string, mixed>
     */
    protected function windowArguments(string $class, array $arguments): array
    {
        foreach ((new ReflectionClass($class))->getProperties(ReflectionProperty::IS_PUBLIC) as $property) {
            $name = $property->getName();
            $type = Reflector::getParameterClassName($property);

            if ($type === null || ! isset($arguments[$name]) || $arguments[$name] instanceof $type) {
                continue;
            }

            if (is_subclass_of($type, \BackedEnum::class)) {
                $arguments[$name] = $type::tryFrom($arguments[$name]) ?? $arguments[$name];
            } elseif (is_subclass_of($type, UrlRoutable::class)) {
                $arguments[$name] = app()->make($type)->resolveRouteBinding($arguments[$name])
                    ?? throw (new ModelNotFoundException)->setModel($type, [$arguments[$name]]);
            }
        }

        return $arguments;
    }
}
