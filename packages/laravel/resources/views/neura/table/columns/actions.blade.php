@props([
    'value' => null,
    'row' => null,
    'column' => null,
    'format' => null,
    'formatUsing' => null,
    'html' => null,
    'extraAttributes' => [],
    'variant' => 'ghost',
])

@php
    use Illuminate\Support\Str;
    use Illuminate\View\ComponentAttributeBag;
    use Neura\Kit\Support\Table\Action;
    use Neura\Kit\Support\Table\LinkUrl;

    $rawActions = $extraAttributes['actions'] ?? [];

    $actions = collect($rawActions)->map(fn($action) =>
        $action instanceof Action ? $action->toArray() : $action
    );

    $resolve = fn($value, $default = true) => is_callable($value)
        ? rescue(fn() => $value($row), $default, false)
        : ($value ?? $default);

    $resolveParams = function($params) use ($row, &$resolveParams) {
        if (is_array($params)) {
            return collect($params)->map(function($param) use ($row, $resolveParams) {
                if (is_callable($param)) {
                    return rescue(fn() => $param($row), $param, false);
                }
                if (is_array($param)) {
                    return $resolveParams($param);
                }
                return $param;
            })->all();
        }
        if (is_callable($params)) {
            return rescue(fn() => $params($row), $params, false);
        }
        return $params;
    };

    $formatWireParam = function($param) {
        return match(true) {
            is_string($param) => "'" . addslashes($param) . "'",
            is_numeric($param) => $param,
            is_bool($param) => $param ? 'true' : 'false',
            is_null($param) => 'null',
            default => "'" . addslashes((string)$param) . "'"
        };
    };

    $buildWireClick = function($wireClick, $rawParams) use ($resolveParams, $formatWireParam) {
        $resolvedParams = $resolveParams($rawParams);
        $paramsArray = is_array($resolvedParams) ? $resolvedParams : [$resolvedParams];
        $formattedParams = collect($paramsArray)->map($formatWireParam)->join(', ');
        return $wireClick . '(' . $formattedParams . ')';
    };

    $renderedActions = [];
    foreach ($actions as $action) {
        if (!$resolve($action['visible'] ?? true)) continue;

        $params = $resolve($action['params'] ?? null, [$row->id ?? $row]);
        $params = is_array($params) ? $params : [$params];

        $tooltip = is_callable($action['tooltip'] ?? null)
            ? rescue(fn() => ($action['tooltip'])($row), null, false)
            : ($action['tooltip'] ?? null);

        $wireClickString = null;
        if (isset($action['wireClick'])) {
            $wireClickString = $buildWireClick(
                $action['wireClick'],
                $action['params'] ?? [$row->id ?? $row]
            );
        }

        // A text, or a title and a message.
        $confirm = $action['confirm'] ?? null;
        $confirm = $confirm instanceof Closure ? rescue(fn() => $confirm($row), null, false) : $confirm;
        $confirm = is_array($confirm) ? implode("\n\n", array_filter([$confirm['title'] ?? null, $confirm['message'] ?? null])) : $confirm;

        $renderedActions[] = [
            'icon' => $action['icon'] ?? null,
            'name' => ($action['label'] ?? null) ?: ($tooltip ?: Str::title($action['icon'] ?? 'Button')),
            'variant' => $action['variant'] ?? $variant,
            'size' => $action['size'] ?? 'sm',
            'tooltip' => $tooltip,
            'disabled' => !$resolve($action['enabled'] ?? true, true),
            'confirm' => filled($confirm) ? (string) $confirm : null,
            'route' => isset($action['route']) ? route($action['route'], $params) : null,
            'href' => isset($action['href'])
                ? (is_callable($action['href']) ? rescue(fn() => ($action['href'])($row), '#', false) : $action['href'])
                : null,
            'url' => $action['url'] ?? null,
            'wireClick' => $wireClickString,
            'dispatch' => $action['dispatch'] ?? null,
            'dispatchPayload' => isset($action['dispatch'])
                ? json_encode($resolveParams($action['dispatchParams'] ?? $params))
                : null,
        ];
    }
@endphp

@php
    $btnClass = 'nk-table-iconbtn';
    $disabledClass = 'pointer-events-none opacity-30';
@endphp

<div class="nk-table-actions">
    @foreach($renderedActions as $a)
        @php
            $classes = $btnClass . ($a['disabled'] ? ' ' . $disabledClass : '');
            $href = $a['disabled'] ? null : LinkUrl::safe($a['route'] ?? $a['href'] ?? $a['url']);
            // Escaped here: an attribute bag prints its values as they are.
            $button = new ComponentAttributeBag(array_filter([
                'aria-label' => e($a['name']),
                'disabled' => $a['disabled'],
                'data-tone' => str_starts_with((string) $a['variant'], 'danger') ? 'danger' : null,
                'wire:confirm' => $a['wireClick'] ? e($a['confirm']) : null,
            ]));
            $dispatch = ($a['confirm'] ? 'window.confirm('.Js::from($a['confirm']).') && ' : '')."\$dispatch('{$a['dispatch']}', {$a['dispatchPayload']})";
        @endphp

        @if($a['route'] || $a['href'] || $a['url'])
            @if($a['tooltip'])
                <neura::popover :onHover="true" variant="tooltip" size="xs">
                    <neura::popover.trigger>
                        <a @if ($href !== null) href="{{ $href }}" @endif class="{{ $classes }}" aria-label="{{ $a['name'] }}" @if ($a['disabled']) aria-disabled="true" @endif>
                            @if($a['icon']) <neura::icon name="{{ $a['icon'] }}" class="size-3.5" /> @endif
                        </a>
                    </neura::popover.trigger>
                    <neura::popover.overlay class="whitespace-nowrap">
                        <div class="px-2 py-1 text-xs">{{ $a['tooltip'] }}</div>
                    </neura::popover.overlay>
                </neura::popover>
            @else
                <a @if ($href !== null) href="{{ $href }}" @endif class="{{ $classes }}" aria-label="{{ $a['name'] }}" @if ($a['disabled']) aria-disabled="true" @endif>
                    @if($a['icon']) <neura::icon name="{{ $a['icon'] }}" class="size-3.5" /> @endif
                </a>
            @endif
        @elseif($a['wireClick'])
            @if($a['tooltip'])
                <neura::popover :onHover="true" variant="tooltip" size="xs">
                    <neura::popover.trigger>
                        <neura::button variant="{{ $a['variant'] }}" size="{{ $a['size'] }}" icon="{{ $a['icon'] }}" iconVariant="outline" class="nk-table-action" wire:click="{{ $a['wireClick'] }}" :attributes="$button" />
                    </neura::popover.trigger>
                    <neura::popover.overlay class="whitespace-nowrap">
                        <div class="px-2 py-1 text-xs">{{ $a['tooltip'] }}</div>
                    </neura::popover.overlay>
                </neura::popover>
            @else
                <neura::button variant="{{ $a['variant'] }}" size="{{ $a['size'] }}" icon="{{ $a['icon'] }}" iconVariant="outline" class="nk-table-action" wire:click="{{ $a['wireClick'] }}" :attributes="$button" />
            @endif
        @elseif($a['dispatch'])
            @if($a['tooltip'])
                <neura::popover :onHover="true" variant="tooltip" size="xs">
                    <neura::popover.trigger>
                        <neura::button variant="{{ $a['variant'] }}" size="{{ $a['size'] }}" icon="{{ $a['icon'] }}" iconVariant="outline" class="nk-table-action" x-on:click="{{ $dispatch }}" :attributes="$button" />
                    </neura::popover.trigger>
                    <neura::popover.overlay class="whitespace-nowrap">
                        <div class="px-2 py-1 text-xs">{{ $a['tooltip'] }}</div>
                    </neura::popover.overlay>
                </neura::popover>
            @else
                <neura::button variant="{{ $a['variant'] }}" size="{{ $a['size'] }}" icon="{{ $a['icon'] }}" iconVariant="outline" class="nk-table-action" x-on:click="{{ $dispatch }}" :attributes="$button" />
            @endif
        @endif
    @endforeach
</div>
