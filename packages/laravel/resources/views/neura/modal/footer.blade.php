@props([
    'align' => 'right',
])

@php
    $alignClasses = match($align) {
        'left' => 'justify-start',
        'center' => 'justify-center',
        'right' => 'justify-end',
        'between' => 'justify-between',
        default => 'justify-end',
    };
@endphp

<div class="flex items-center gap-3 {{ $alignClasses }} px-6 py-2 border-t border-edge">
    {{ $slot }}
</div>

