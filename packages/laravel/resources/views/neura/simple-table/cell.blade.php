@props([
    'align' => null,
    'color' => null,
])

@php
    $alignClasses = match($align) {
        'left' => 'text-left',
        'center' => 'text-center',
        'right' => 'text-right',
        default => '',
    };

    $colorClasses = match($color) {
        'fg' => 'text-fg',
        'secondary' => 'text-fg-secondary',
        'muted' => 'text-fg-muted',
        default => '',
    };
@endphp

<td {{ $attributes->merge(array_filter(['class' => trim("{$colorClasses} {$alignClasses}")])) }} data-slot="simple-table-cell">{{ $slot }}</td>
