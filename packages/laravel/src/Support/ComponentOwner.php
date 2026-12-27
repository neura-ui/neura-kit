<?php

declare(strict_types=1);

namespace Neura\Kit\Support;

use Closure;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Blade;
use Illuminate\Support\Facades\View;
use Illuminate\View\Factory;

/**
 * What a part (an option, a radio, a tab) takes from the component it is written in: `@neuraAware` in the views.
 *
 * `@aware` reads a name from anything around the part that was given one: the `size` of a container
 * reached the checkbox in it. Here the part names its owner, and reads that one alone.
 */
final class ComponentOwner
{
    /**
     * Each value as the nearest owner was given it, else its default. With several owners, the first
     * that was given it: ['tabs.list', 'tabs'].
     *
     * A part with no owner around is in the slot of an app's component that puts one in its own view,
     * drawn later: what that component was given stands for it. Not so for a part that also stands
     * `$alone`, as a checkbox does: what is around it is no owner.
     *
     * @param  string|list<string>  $owners
     * @param  array<string, mixed>  $values
     * @return array<string, mixed>
     */
    public static function given(string|array $owners, array $values, bool $alone = false): array
    {
        $around = self::around();
        $given = fn (array $names): array => array_values(array_filter(array_map(fn (string $name): ?array => $around[$name] ?? null, $names), is_array(...)));
        $sources = $given((array) $owners) ?: ($alone ? [] : $given(['']));

        foreach ($values as $key => $default) {
            $values[$key] = Arr::first(array_column($sources, $key), fn (mixed $value): bool => $value !== null, $default);
        }

        return $values;
    }

    /**
     * What the components whose slot is being drawn were given, by name, the nearest of each; the
     * app's own under ''.
     *
     * @return array<string, array<string, mixed>>
     */
    private static function around(): array
    {
        [$views, $given] = Closure::bind(fn (): array => [$this->componentStack, $this->componentData], View::getFacadeRoot(), Factory::class)();
        $kit = Arr::pluck(Arr::where(Blade::getAnonymousComponentPaths(), fn (array $path): bool => $path['prefix'] === 'neura'), 'prefixHash');
        $around = [];

        foreach ($views as $level => $view) {
            [$namespace, $name] = [...explode('::', is_string($view) ? $view : '', 2), ''];
            $around[in_array($namespace, $kit, true) ? preg_replace('/\.index$/', '', $name) : ''] = $given[$level] ?? [];
        }

        return $around;
    }
}
