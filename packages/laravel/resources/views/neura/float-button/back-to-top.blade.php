@props([
    'after' => 400,
    'target' => null,
    'progress' => false,
    'icon' => 'arrow-up',
    'label' => null,
])

{{--
    A float button that comes once the page has scrolled, and takes it back to its top.

        <neura::float-button.back-to-top :after="600" progress />

    It follows the element that scrolls around it, or the page. `target` names another one (a CSS
    selector). `progress` draws how far down the page is around the button.
--}}
@php
    $moves = $attributes->merge([
        'x-data' => 'neuraBackToTop('.Illuminate\Support\Js::from(['after' => (int) $after, 'target' => $target]).')',
        'x-show' => 'shown',
        'x-on:click' => 'top($event)',
        'x-transition:enter' => 'nk-fab-moving',
        'x-transition:enter-start' => 'nk-fab-away',
        'x-transition:enter-end' => 'nk-fab-here',
        'x-transition:leave' => 'nk-fab-moving',
        'x-transition:leave-start' => 'nk-fab-here',
        'x-transition:leave-end' => 'nk-fab-away',
        'style' => 'display: none;',
    ]);
@endphp

<neura::float-button :$icon :label="$label ?? neura_trans('backToTop')" :ring="$progress ? 'progress' : null" :attributes="$moves" />
