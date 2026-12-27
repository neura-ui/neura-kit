@aware(['label', 'size'])

@props(['id' => null])

@php
    $classes = [
        // typography & color (match form label)
        'text-sm select-none',
        '[:where(&)]:text-fg',
        '[:where(&)]:text-start',

        // behavior
        'whitespace-nowrap',

        // optional size override (kept for API compatibility)
        match ($size) {
            'xs' => 'text-xs',
            'sm' => 'text-sm',
            'md' => 'text-sm',
            'lg' => 'text-base',
            'xl' => 'text-lg',
            default => 'text-sm',
        },
    ];
@endphp

<label @if ($id) id="{{ $id }}" @endif @class($classes) data-slot="checkbox-label">
    {{ $label }}
</label>
