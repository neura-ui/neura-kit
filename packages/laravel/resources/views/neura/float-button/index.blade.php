@neuraAware('float-button.group', ['position' => null], alone: true)

@props([
    'icon' => null,
    'iconVariant' => null,
    'label' => null,
    'tooltip' => null,
    'kbd' => null,
    'position' => null,
    'offset' => null,
    'offsetX' => null,
    'offsetY' => null,
    'contained' => false,
    'badge' => null,
    'badgeColor' => 'danger',
    'variant' => null,
    'color' => null,
    'size' => null,
    'rounded' => null,
    'shadow' => null,
    'loading' => false,
    'ring' => null, // The way back to the top: what its line reads, from 0 to 1.
])

{{--
    A button that stays in a corner of the screen while the page scrolls.

        <neura::float-button icon="chat-bubble-left-right" label="Help" />
        <neura::float-button icon="pencil" wire:click="compose">Compose</neura::float-button>

    It is a <neura::button>: same variants, colors, sizes and loading. `class`, `style` and what shows
    or hides it go on the element in the corner; the rest (wire:click, href, disabled) on the button.
    `label` names a button without text and is its tooltip: `:tooltip="false"` keeps the name alone.
--}}
@php
    use Neura\Kit\Support\FloatButton;

    $place = FloatButton::place($position, $offset, $offsetX, $offsetY);
    $look = FloatButton::look(compact('variant', 'color', 'size', 'rounded', 'shadow'));
    $count = FloatButton::count($badge);
    $extended = $slot->isNotEmpty();

    $corner = $attributes->filter(fn ($value, string $name) => FloatButton::isOuter($name));
    $button = $attributes->filter(fn ($value, string $name) => ! FloatButton::isOuter($name));

    $name = $label ?? ($extended ? null : Str::headline((string) ($icon ?? 'Button')));

    // The count is drawn beside the button: its name says it.
    if (filled($count)) {
        $name = ($name ?? trim(strip_tags((string) $slot))).', '.$count;
    }

    if (filled($name)) {
        $button = $button->merge(['aria-label' => $name]);
    }
@endphp

<div
    {{ $corner->class('nk-fab')->merge(['style' => $place['style']]) }}
    data-slot="float-button"
    data-position="{{ $place['position'] }}"
    @if ($contained) data-contained @endif
>
    @include('neura::float-button.face', [
        'hint' => $tooltip === false ? null : ($tooltip ?? ($extended ? null : $label)),
        'side' => $place['side'],
        'content' => $slot,
    ])
</div>
