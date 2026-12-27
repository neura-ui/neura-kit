@props([
    'align' => 'right',
])

@php
    $alignClass = match ($align) {
        'left' => 'justify-start',
        'center' => 'justify-center',
        'between' => 'justify-between',
        default => 'justify-end',
    };
@endphp

<div {{ $attributes->class(['nk-window-footer', $alignClass]) }}>
    {{ $slot }}
</div>
