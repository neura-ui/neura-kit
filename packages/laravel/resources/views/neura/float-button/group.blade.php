@props([
    'position' => null,
    'offset' => null,
    'offsetX' => null,
    'offsetY' => null,
    'contained' => false,
    'label' => null,
])

{{--
    Several float buttons in one corner, one above the other.

        <neura::float-button.group>
            <neura::float-button.back-to-top variant="outline" />
            <neura::float-button icon="chat-bubble-left-right" label="Help" />
        </neura::float-button.group>
--}}
@php
    use Neura\Kit\Support\FloatButton;

    $place = FloatButton::place($position, $offset, $offsetX, $offsetY);
@endphp

<div
    {{ $attributes->class('nk-fab-group')->merge(['style' => $place['style']]) }}
    data-slot="float-button-group"
    data-position="{{ $place['position'] }}"
    @if ($contained) data-contained @endif
    @if (filled($label)) role="group" aria-label="{{ $label }}" @endif
>
    {{ $slot }}
</div>
