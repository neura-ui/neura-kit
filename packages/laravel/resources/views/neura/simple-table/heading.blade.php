@props([
    'align' => null,
])

@php
    $alignClasses = match($align) {
        'left' => 'text-left',
        'center' => 'text-center',
        'right' => 'text-right',
        default => '',
    };
@endphp

<th {{ $attributes->merge(array_filter(['scope' => 'col', 'class' => $alignClasses])) }} data-slot="simple-table-heading">{{ $slot }}</th>
