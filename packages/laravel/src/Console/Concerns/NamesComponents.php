<?php

namespace Neura\Kit\Console\Concerns;

use Illuminate\Support\Str;

/**
 * A component's name as `make:livewire` reads it: `admin.user-edit`, `Admin/UserEdit` and
 * `App\Livewire\Admin\UserEdit` are the class Admin\UserEdit and the view admin/user-edit.
 */
trait NamesComponents
{
    /** @return list<string> The class with the folders it is in, in StudlyCase. */
    protected function studlySegments(string $name, string $rootNamespace = ''): array
    {
        $segments = array_map(Str::studly(...), preg_split('/[.\/\\\\]+/', trim($name), -1, PREG_SPLIT_NO_EMPTY));
        $root = $rootNamespace === '' ? [] : explode('\\', trim($rootNamespace, '\\'));

        return $root !== [] && array_slice($segments, 0, count($root)) === $root
            ? array_slice($segments, count($root))
            : $segments;
    }

    /**
     * Whether PHP takes it as a class: not `2fa`, nor a word of the language. The folders it is in are
     * a namespace, where these words may be, not a digit first.
     *
     * @param  list<string>  $segments
     */
    protected function canBeClass(array $segments): bool
    {
        $class = (string) end($segments);

        foreach ($segments as $segment) {
            if (preg_match('/^[a-z_\x80-\xff][a-z0-9_\x80-\xff]*$/i', $segment) !== 1) {
                return false;
            }
        }

        return $class !== '' && token_get_all("<?php {$class}")[1][0] === T_STRING && ! in_array(strtolower($class), [
            'self', 'parent', 'int', 'float', 'bool', 'string', 'true', 'false', 'null', 'void', 'iterable', 'object', 'mixed', 'never',
        ], true);
    }

    /**
     * @param  list<string>  $segments
     * @return list<string>
     */
    protected function kebabSegments(array $segments): array
    {
        // A capital each, as Livewire writes them: `HTMLBlock` is `h-t-m-l-block`.
        return array_map(fn (string $segment): string => Str::kebab(Str::camel($segment)), $segments);
    }
}
