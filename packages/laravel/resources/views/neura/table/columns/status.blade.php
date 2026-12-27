@props([
    'value',
    'row' => null,
    'column' => null,
    'extraAttributes' => [],
])
@php
    $raw = $value;
    if ($column?->format instanceof Closure) {
        $value = ($column->format)($value, $row, $column);
    }
    $status = $value;
    $statusEnum = $extraAttributes['enum'] ?? null;
    $colorMap = $extraAttributes['colors'] ?? [];

    if ($statusEnum) {
        if (is_object($status)) {
            $enum = $status;
        } else {
            $enum = $statusEnum::tryFrom($status);
        }

        $label = $enum?->label() ?? (string) $status;
        $color = $enum?->color() ?? 'neutral';
    } else {
        $label = (string) $status;
        // The colors go by the value; by what is written of it, too.
        $color = (is_scalar($raw) ? $colorMap[$raw] ?? null : null) ?? $colorMap[$label] ?? 'neutral';
    }

    $dotColor = match ($color) {
        'green', 'success' => 'text-emerald-500',
        'yellow', 'warning' => 'text-amber-500',
        'orange' => 'text-orange-500',
        'red', 'danger' => 'text-red-500',
        'blue', 'info' => 'text-blue-500',
        'purple' => 'text-violet-500',
        'teal' => 'text-teal-500',
        default => 'text-neutral-400 dark:text-neutral-500',
    };
@endphp

<div class="nk-table-status">
    <span class="nk-table-dot {{ $dotColor }}"></span>
    <span>{{ $label }}</span>
</div>
