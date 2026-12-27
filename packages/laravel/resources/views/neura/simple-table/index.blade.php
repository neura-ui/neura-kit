@props([
    'caption' => null,
    'density' => 'normal',
    'hover' => false,
    'scroll' => true,
])

@php
    // A table written by hand, row by row. The one that sorts, searches and pages is neura::table, a
    // Livewire component. The look of the cells is here, and weighs nothing (:where): any class on a
    // cell, a row or a part wins over it.
    $densityClasses = match($density) {
        'compact' => '[:where(&>thead>tr>*)]:py-1.5 [:where(&>tbody>tr>*)]:py-1.5',
        'comfortable' => '[:where(&>thead>tr>*)]:py-2.5 [:where(&>tbody>tr>*)]:py-3',
        default => '[:where(&>thead>tr>*)]:py-2.5 [:where(&>tbody>tr>*)]:py-2.5',
    };

    $classes = Arr::toCssClasses([
        'w-full text-left text-sm',
        '[:where(&>thead)]:text-xs [:where(&>thead)]:text-fg-muted [:where(&>thead>tr)]:border-b [:where(&>thead>tr)]:border-edge',
        '[:where(&>tbody)]:divide-y [:where(&>tbody)]:divide-edge [:where(&>tbody+tbody)]:border-t [:where(&>tbody+tbody)]:border-edge [:where(&>tbody>tr>*)]:text-fg',
        '[:where(&>*>tr>th)]:font-medium [:where(&>*>tr>:not(:first-child))]:pl-4 [:where(&>*>tr>:first-child)]:pl-5 [:where(&>*>tr>:not(:last-child))]:pr-4 [:where(&>*>tr>:last-child)]:pr-5',
        $densityClasses,
        '[:where(&>tbody>tr)]:transition-colors [:where(&>tbody>tr)]:hover:bg-hover' => $hover,
    ]);
@endphp

@if ($scroll)
<div class="relative overflow-x-auto" data-slot="simple-table-scroll">
@endif
<table {{ $attributes->merge(['class' => $classes]) }} data-slot="simple-table">
    @if (filled($caption))
        <caption class="sr-only">{{ $caption }}</caption>
    @endif
    {{ $slot }}
</table>
@if ($scroll)
</div>
@endif
