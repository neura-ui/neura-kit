<?php

namespace Neura\Kit\Components\Atoms;

use Exception;
use Illuminate\Contracts\Routing\UrlRoutable;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Collection;
use Illuminate\Support\Reflector;
use Illuminate\View\View;
use Livewire\Attributes\Locked;
use Livewire\Component;
use Neura\Kit\Support\Modal\Contracts\ModalComponent as ModalComponentContract;
use Neura\Kit\Support\Modal\ModalComponent;
use Neura\Kit\Support\Overlays\KeepsKeysOnly;
use Neura\Kit\Support\Overlays\KeepsOpenOrder;
use ReflectionClass;

class ModalManager extends Component
{
    use KeepsKeysOnly;
    use KeepsOpenOrder;

    public ?string $activeComponent = null;

    /**
     * What is mounted, and with what: only openModal() writes it, which refuses a component that is not a modal.
     */
    #[Locked]
    public array $components = [];

    protected static array $classCache = [];

    protected static array $reflectionCache = [];

    protected static array $propertyTypesCache = [];

    public function resetState(): void
    {
        $this->components = [];
        $this->opened = [];
        $this->activeComponent = null;
    }

    /**
     * @throws Exception
     */
    public function openModal($component, $arguments = [], $modalAttributes = []): void
    {
        // Ensure arguments is an array
        $arguments = is_array($arguments) ? $arguments : [];
        $modalAttributes = is_array($modalAttributes) ? $modalAttributes : [];

        $componentClass = $this->resolveComponentClass($component);

        if (! is_subclass_of($componentClass, ModalComponentContract::class)) {
            throw new Exception("[{$componentClass}] does not implement [".ModalComponentContract::class.'] interface.');
        }

        $id = $this->generateComponentId($component, $arguments);

        if (isset($this->components[$id])) {
            $this->bringToFront($id);
            $this->dispatch('activeModalComponentChanged', id: $id, modalAttributes: $this->components[$id]['modalAttributes']);
            $this->dispatch('openModal');

            return;
        }

        $reflect = $this->getReflectionClass($componentClass);
        $resolvedArgs = $this->resolveComponentProps($arguments, $componentClass, $reflect);
        $mergedArgs = $arguments;
        foreach ($resolvedArgs as $key => $resolvedValue) {
            $mergedArgs[$key] = $resolvedValue;
        }

        // A width given alone takes the place of the component's class: its own, or none for a CSS length.
        if (isset($modalAttributes['maxWidth']) && ! isset($modalAttributes['maxWidthClass'])) {
            $modalAttributes['maxWidthClass'] = ModalComponent::getMaxWidthClass((string) $modalAttributes['maxWidth']);
        }

        $this->components[$id] = [
            'name' => $component,
            'arguments' => $mergedArgs,
            'modalAttributes' => array_merge([
                'closeOnClickAway' => $componentClass::closeModalOnClickAway(),
                'closeOnEscape' => $componentClass::closeModalOnEscape(),
                'closeOnEscapeIsForceful' => $componentClass::closeModalOnEscapeIsForceful(),
                'dispatchCloseEvent' => $componentClass::dispatchCloseEvent(),
                'destroyOnClose' => $componentClass::destroyOnClose(),
                'maxWidth' => $componentClass::modalMaxWidth(),
                'maxWidthClass' => $componentClass::modalMaxWidthClass(),
            ], $modalAttributes),
        ];

        $this->bringToFront($id);
        $this->dispatch('activeModalComponentChanged', id: $id, modalAttributes: $this->components[$id]['modalAttributes']);
        $this->dispatch('openModal');
    }

    protected function resolveComponentClass(string $component): string
    {
        if (isset(static::$classCache[$component])) {
            return static::$classCache[$component];
        }

        if (class_exists($component)) {
            static::$classCache[$component] = $component;

            return $component;
        }

        $namespace = config('livewire.class_namespace', 'App\\Livewire');
        $parts = explode('.', $component);
        $className = implode('\\', array_map(
            fn ($part) => str_replace(['-', '_'], '', ucwords($part, '-_')),
            $parts
        ));

        $fullClassName = $namespace.'\\'.$className;

        if (! class_exists($fullClassName)) {
            throw new Exception("Component class [{$fullClassName}] not found for component [{$component}].");
        }

        static::$classCache[$component] = $fullClassName;

        return $fullClassName;
    }

    protected function resolveComponentProps(array $attributes, string $componentClass, ReflectionClass $reflect): Collection
    {
        return $this->getPublicPropertyTypes($componentClass, $reflect)
            ->intersectByKeys($attributes)
            ->map(fn ($className, $propName) => $this->resolveParameter($attributes, $propName, $className));
    }

    protected function resolveParameter($attributes, $parameterName, $parameterClassName)
    {
        $value = $attributes[$parameterName] ?? null;

        // Si la valeur est déjà du bon type, on la retourne telle quelle
        if ($value instanceof $parameterClassName) {
            return $value;
        }

        // Si c'est déjà un UrlRoutable et que c'est ce qu'on attend, on le retourne
        if ($value instanceof UrlRoutable && is_subclass_of($parameterClassName, UrlRoutable::class)) {
            return $value;
        }

        // Gestion des enums
        if (enum_exists($parameterClassName)) {
            if ($value === null) {
                return null;
            }
            $enum = $parameterClassName::tryFrom($value);

            return $enum ?? $value;
        }

        // Gestion des modèles Eloquent (UrlRoutable)
        if (is_subclass_of($parameterClassName, UrlRoutable::class)) {
            if ($value === null) {
                return null;
            }

            $instance = app()->make($parameterClassName);
            $model = $instance->resolveRouteBinding($value);

            if (! $model) {
                throw (new ModelNotFoundException)->setModel(get_class($instance), [$value]);
            }

            return $model;
        }

        // Pour les autres types, on retourne la valeur telle quelle
        return $value;
    }

    protected function getReflectionClass(string $componentClass): ReflectionClass
    {
        return static::$reflectionCache[$componentClass]
            ??= new ReflectionClass($componentClass);
    }

    protected function generateComponentId(string $component, array $arguments): string
    {
        return md5($component.json_encode($this->normalizeArguments($arguments), JSON_UNESCAPED_SLASHES));
    }

    protected function normalizeArguments(array $arguments): array
    {
        return array_map(function ($value) {
            if ($value instanceof UrlRoutable) {
                return get_class($value).':'.$value->getRouteKey();
            }
            if (is_object($value)) {
                return get_class($value).':'.(method_exists($value, 'getRouteKey') ? $value->getRouteKey() : spl_object_hash($value));
            }

            return $value;
        }, $arguments);
    }

    protected function getPublicPropertyTypes(string $componentClass, ReflectionClass $reflect): Collection
    {
        if (isset(static::$propertyTypesCache[$componentClass])) {
            return static::$propertyTypesCache[$componentClass];
        }

        $propertyTypes = collect($reflect->getProperties(\ReflectionProperty::IS_PUBLIC))
            ->mapWithKeys(fn ($prop) => ($type = Reflector::getParameterClassName($prop)) ? [$prop->getName() => $type] : [])
            ->filter();

        static::$propertyTypesCache[$componentClass] = $propertyTypes;

        return $propertyTypes;
    }

    public function destroyComponent($id): void
    {
        unset($this->components[$id]);
        $this->opened = array_values(array_diff($this->opened, [$id]));
    }

    public function getListeners(): array
    {
        return [
            'closeModal',
            'destroyComponent',
        ];
    }

    public function closeModal($force = false, $skipPreviousModals = 0, $destroySkipped = false): void
    {
        if (empty($this->components) || $this->activeComponent === null) {
            $this->resetState();

            return;
        }

        $skipped = max(0, (int) $skipPreviousModals);

        // Those skipped always go; the one in front is kept when it was opened with destroyOnClose: false.
        foreach ($this->takeFromFront($skipped) as $id) {
            if ($skipped > 0 || $force || ($this->components[$id]['modalAttributes']['destroyOnClose'] ?? true)) {
                $this->destroyComponent($id);
            }
        }

        if ($this->activeComponent === null) {
            $this->resetState();
            $this->dispatch('closeModal');
        } else {
            $this->dispatch('activeModalComponentChanged', id: $this->activeComponent, modalAttributes: $this->components[$this->activeComponent]['modalAttributes'] ?? []);
            // Don't dispatch closeModal when going back to previous modal
            // The modal stays open, just with a different component
        }
    }

    public function render(): View
    {
        if (view()->exists('neura::modal-manager.index')) {
            return view('neura::modal-manager.index');
        }

        $viewPath = realpath(__DIR__.'/../../resources/views/neura/modal-manager/index.blade.php');
        if ($viewPath && file_exists($viewPath)) {
            return view()->file($viewPath);
        }

        return view('neura-kit::neura.modal-manager.index');
    }
}
