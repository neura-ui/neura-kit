@props([
    'components' => [],
])

@php
    use Neura\Kit\Support\FloatingWindow\WindowSettings;
@endphp

<div class="contents" data-floating-window-manager>
    @foreach ($components as $id => $component)
        @php
            $settings = WindowSettings::managed($id, $component['attributes'] ?? []);
        @endphp
        {{-- Its place is the page's: an update draws what it holds, not the window itself. --}}
        <div
            class="{{ WindowSettings::look() }}"
            role="dialog"
            aria-modal="false"
            tabindex="-1"
            data-slot="floating-window"
            data-window-id="{{ $id }}"
            wire:key="{{ $id }}"
            wire:ignore.self
            x-data="floatingWindow({{ Js::from($settings) }})"
            x-init="attach($el)"
            x-show="open"
            x-cloak
            x-on:floating-window-close.stop="hide()"
            x-on:floating-window-front.window="$event.detail.id === id && show($event.detail.settings)"
            x-transition:enter="nk-window-enter"
            x-transition:enter-start="nk-window-from"
            x-transition:enter-end="nk-window-to"
            x-transition:leave="nk-window-leave"
            x-transition:leave-start="nk-window-to"
            x-transition:leave-end="nk-window-from"
        >
            <div class="nk-window-frame">
                @livewire($component['name'], $component['arguments'], key($id))
            </div>

            @if ($settings['resizable'])
                @foreach (WindowSettings::EDGES as $edge)
                    <span class="nk-window-edge" data-window-edge="{{ $edge }}" aria-hidden="true"></span>
                @endforeach
            @endif
        </div>
    @endforeach
</div>
