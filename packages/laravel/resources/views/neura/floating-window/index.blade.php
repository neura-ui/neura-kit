@props([
    'name' => null,
    'open' => false,
    'title' => null,
    'icon' => null,
    'width' => null,
    'height' => null,
    'minWidth' => null,
    'minHeight' => null,
    'placement' => null,
    'draggable' => true,
    'resizable' => true,
    'expandable' => true,
    'closeable' => true,
    'closeOnEscape' => null,
    'padding' => true,
])

@php
    use Neura\Kit\Support\FloatingWindow\WindowSettings;

    $settings = WindowSettings::make(compact('width', 'height', 'minWidth', 'minHeight', 'placement', 'draggable', 'resizable', 'expandable', 'closeOnEscape'));

    // The open state is the host's: `x-model` and `wire:model` hold it. The rest is the window's.
    $isModel = fn ($value, $key) => str_starts_with($key, 'x-model') || str_starts_with($key, 'wire:model');
    $model = $attributes->filter($isModel);
    $own = $attributes->filter(fn ($value, $key) => ! $isModel($value, $key));
@endphp

<div
    class="contents"
    x-data="floatingWindow({{ Js::from($settings + ['name' => $name, 'open' => (bool) $open]) }})"
    x-modelable="open"
    @if ($name) data-window-name="{{ $name }}" @endif
    {{ $model }}
>
    <template x-teleport="body">
        <div
            {{ $own->class(WindowSettings::look())->merge(['role' => 'dialog', 'aria-modal' => 'false', 'tabindex' => '-1']) }}
            data-slot="floating-window"
            wire:ignore.self
            x-init="attach($el)"
            x-show="open"
            x-cloak
            x-on:floating-window-close.stop="hide()"
            x-transition:enter="nk-window-enter"
            x-transition:enter-start="nk-window-from"
            x-transition:enter-end="nk-window-to"
            x-transition:leave="nk-window-leave"
            x-transition:leave-start="nk-window-to"
            x-transition:leave-end="nk-window-from"
        >
            <div class="nk-window-frame">
                @if ($title !== null)
                    <neura::floating-window.header :title="$title" :icon="$icon" :expandable="$settings['expandable']" :closeable="$closeable">
                        @isset($actions)
                            <x-slot:actions>{{ $actions }}</x-slot:actions>
                        @endisset
                    </neura::floating-window.header>
                    <neura::floating-window.body :padding="$padding">{{ $slot }}</neura::floating-window.body>
                    @isset($footer)
                        <neura::floating-window.footer>{{ $footer }}</neura::floating-window.footer>
                    @endisset
                @else
                    {{ $slot }}
                @endif
            </div>

            @if ($settings['resizable'])
                @foreach (WindowSettings::EDGES as $edge)
                    <span class="nk-window-edge" data-window-edge="{{ $edge }}" aria-hidden="true"></span>
                @endforeach
            @endif
        </div>
    </template>
</div>
