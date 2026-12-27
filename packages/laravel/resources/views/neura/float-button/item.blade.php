@neuraAware('float-button.menu', ['direction' => null, 'position' => null])

@props([
    'label' => '',
    'icon' => null,
    'color' => null,
    'badge' => null,
    'disabled' => false,
])

{{-- An action of a float button's menu, with what it does: wire:click, x-on:click or href. --}}
@php
    use Neura\Kit\Support\FloatButton;

    $corner = FloatButton::position($position ?? null);
    $upright = in_array(FloatButton::direction($direction ?? null, $corner), ['up', 'down'], true);
@endphp

@include('neura::float-button.action', [
    'hintSide' => str_starts_with($corner, 'top') ? 'bottom' : 'top',
    'action' => $attributes,
])
