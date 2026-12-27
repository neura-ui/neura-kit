@props([
    'variant' => 'default',
])

@php
    $classes = match($variant) {
        'pills' => 'flex gap-2 flex-wrap',
        'cards' => 'flex flex-col gap-2',
        default => [
            '[&>[data-slot=checkbox-wrapper]:not(:first-child)]:mt-3',
            '[&>[data-slot=checkbox-wrapper]:has([data-slot=checkbox-description])+[data-slot=checkbox-wrapper]]:mt-4'
        ]
    };
@endphp

<div
    x-data="{
        {{-- wire:model inside a Livewire component binds the checked values, sent at once with .live; elsewhere the group keeps its own. --}}
        state: @if (isset($__livewire) && filled($attributes->whereStartsWith('wire:model')->first())) @entangle($attributes->wire('model')) @else [] @endif
    }"
    {{ $attributes->merge(['class' => is_array($classes) ? Arr::toCssClasses($classes) : $classes]) }}
    data-slot="checkbox-group"
>
    {{ $slot }}
</div>
