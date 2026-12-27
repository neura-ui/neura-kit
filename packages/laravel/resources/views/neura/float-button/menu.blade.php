@neuraAware('float-button.group', ['position' => null], alone: true)

@props([
    'label' => null,
    'items' => [],
    'icon' => 'plus',
    'openIcon' => 'x-mark',
    'extended' => false,
    'tooltip' => null,
    'trigger' => 'click',
    'direction' => null,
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
])

{{--
    A float button that opens on several actions.

        <neura::float-button.menu label="Create" :items="[
            ['label' => 'Document', 'icon' => 'document-text', 'method' => 'newDocument'],
            ['label' => 'Folder', 'icon' => 'folder', 'href' => '/folders/new'],
        ]" />

    Actions can also be written in the slot, as <neura::float-button.item>. They open away from the
    edge of the screen, or in the `direction` given: up, down, left or right.
--}}
@php
    use Neura\Kit\Support\FloatButton;

    $place = FloatButton::place($position, $offset, $offsetX, $offsetY);
    $direction = FloatButton::direction($direction, $place['position']);
    $look = FloatButton::look(compact('variant', 'color', 'size', 'rounded', 'shadow'));
    $count = FloatButton::count($badge);
    $items = is_array($items = neura_plain($items)) ? array_values($items) : [];
    $label ??= neura_trans('floatMenu');
    $upright = in_array($direction, ['up', 'down'], true);

    // Escaped here, as below: an attribute bag prints its values as they are.
    $button = new Illuminate\View\ComponentAttributeBag([
        'x-ref' => 'trigger',
        'x-on:click' => 'fabPress($event)',
        'x-bind:aria-expanded' => 'fabOpen.toString()',
        'x-bind:aria-controls' => "\$id('nk-fab-menu')",
        'aria-expanded' => 'false',
        'aria-haspopup' => 'menu',
        'aria-label' => e(filled($count) ? "{$label}, {$count}" : $label),
        ...($extended ? [] : ['data-square' => '']),
    ]);
@endphp

<div
    {{ $attributes->class(['nk-fab', 'nk-fab-menu'])->merge(['style' => $place['style']]) }}
    x-data="neuraFloatMenu({{ Illuminate\Support\Js::from(['hover' => $trigger === 'hover', 'upright' => $upright]) }})"
    x-id="['nk-fab-menu']"
    x-bind:data-open="fabOpen ? '' : null"
    x-on:pointerenter="fabEnter($event)"
    x-on:pointerleave="fabLeave($event)"
    x-on:pointerdown="fabDown($event)"
    x-on:keydown="fabKey($event)"
    data-slot="float-button-menu"
    data-position="{{ $place['position'] }}"
    data-direction="{{ $direction }}"
    data-size="{{ $look['size'] }}"
    @if ($contained) data-contained @endif
>
    @include('neura::float-button.face', [
        'icon' => null,
        'iconVariant' => null,
        'hint' => is_string($tooltip) ? $tooltip : null,
        'side' => $place['side'],
        'glyphs' => [$icon, $openIcon],
        'content' => $extended ? $label : '',
    ])

    <div
        x-ref="list"
        x-bind:id="$id('nk-fab-menu')"
        x-on:click="fabPicked($event)"
        class="nk-fab-list"
        role="menu"
        aria-label="{{ $label }}"
        aria-orientation="{{ $upright ? 'vertical' : 'horizontal' }}"
        style="--nk-fab-radius: {{ $look['radius'] }};"
    >
        @foreach ($items as $item)
            @include('neura::float-button.action', [
                'upright' => $upright,
                'hintSide' => str_starts_with($place['position'], 'top') ? 'bottom' : 'top',
                'label' => $item['label'] ?? '',
                'icon' => $item['icon'] ?? null,
                'color' => $item['color'] ?? null,
                'badge' => $item['badge'] ?? null,
                'disabled' => (bool) ($item['disabled'] ?? false),
                'action' => new Illuminate\View\ComponentAttributeBag(array_filter([
                    'href' => $item['href'] ?? null,
                    'target' => e($item['target'] ?? null),
                    'wire:click' => e($item['method'] ?? null),
                ], 'filled')),
            ])
        @endforeach

        {{ $slot }}
    </div>
</div>
