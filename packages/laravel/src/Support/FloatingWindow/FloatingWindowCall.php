<?php

declare(strict_types=1);

namespace Neura\Kit\Support\FloatingWindow;

use Illuminate\Contracts\Routing\UrlRoutable;
use Illuminate\Support\Js;
use InvalidArgumentException;
use Livewire\Component;
use Neura\Kit\Components\Atoms\FloatingWindowManager;
use Neura\Kit\Support\FloatingWindow\Contracts\FloatingWindowComponent;

final class FloatingWindowCall
{
    /** @var array<string, mixed> */
    private array $args = [];

    /** @var array<string, mixed> */
    private array $attrs = [];

    /**
     * @param  class-string<FloatingWindowComponent>  $window
     */
    public function __construct(
        private readonly Component $caller,
        private readonly string $window,
    ) {
        if (! is_subclass_of($window, FloatingWindowComponent::class)) {
            throw new InvalidArgumentException(sprintf(
                'Floating window [%s] must implement %s.',
                $window,
                FloatingWindowComponent::class
            ));
        }
    }

    /* -------------------------------------------------------------
     | Arguments
     |------------------------------------------------------------- */

    public function with(string $key, mixed $value): self
    {
        $this->args[$key] = $value;

        return $this;
    }

    public function withMany(array $args): self
    {
        $this->args = array_merge($this->args, $args);

        return $this;
    }

    /* -------------------------------------------------------------
     | Attributes
     |------------------------------------------------------------- */

    public function attr(string $key, mixed $value): self
    {
        $this->attrs[$key] = $value;

        return $this;
    }

    public function attrs(array $attrs): self
    {
        $this->attrs = array_merge($this->attrs, $attrs);

        return $this;
    }

    /** Pixels, or a CSS length in px, rem, vw, vh or %. */
    public function width(int|string $width): self
    {
        return $this->attr('width', $width);
    }

    public function height(int|string $height): self
    {
        return $this->attr('height', $height);
    }

    /** bottom-right, bottom-left, top-right, top-left or center. */
    public function placement(string $placement): self
    {
        return $this->attr('placement', $placement);
    }

    /* -------------------------------------------------------------
     | Actions
     |------------------------------------------------------------- */

    /** The same window with the same arguments, open already, comes to the front as it is. */
    public function open(?array $overrideArgs = null, bool $dispatch = true): string
    {
        if ($overrideArgs !== null) {
            $this->withMany($overrideArgs);
        }

        return $this->run(sprintf(
            'NeuraKitFloatingWindow.open(%s, %s, %s)',
            Js::encode($this->window),
            Js::encode((object) $this->plainArgs()),
            Js::encode((object) $this->attrs)
        ), $dispatch);
    }

    /** Closes the window opened with these arguments. */
    public function close(bool $dispatch = true): string
    {
        return $this->run(sprintf('NeuraKitFloatingWindow.close(%s)', Js::encode(FloatingWindowManager::idFor($this->window, $this->plainArgs()))), $dispatch);
    }

    private function run(string $js, bool $dispatch): string
    {
        if ($dispatch) {
            $this->caller->js($js);
        }

        return $js;
    }

    /** The arguments as the page sends them back: a model by its key. */
    private function plainArgs(): array
    {
        return array_map(fn (mixed $value): mixed => match (true) {
            $value instanceof UrlRoutable, is_object($value) && method_exists($value, 'getRouteKey') => $value->getRouteKey(),
            $value instanceof \BackedEnum => $value->value,
            is_object($value) && method_exists($value, 'toArray') => $value->toArray(),
            default => $value,
        }, $this->args);
    }
}
