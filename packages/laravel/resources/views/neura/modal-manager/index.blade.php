@props([
    'components' => [],
])
@php
    use Neura\Kit\Support\PackResolver;

    $widthMap = [
        'xs' => 'max-w-xs',
        'sm' => 'max-w-sm',
        'md' => 'max-w-md',
        'lg' => 'max-w-lg',
        'xl' => 'max-w-xl',
        '2xl' => 'max-w-2xl',
        '3xl' => 'max-w-3xl',
        '4xl' => 'max-w-4xl',
        '5xl' => 'max-w-5xl',
        '6xl' => 'max-w-6xl',
        '7xl' => 'max-w-7xl',
        'full' => 'max-w-full',
    ];

    $modalRoundedClass = PackResolver::rounded(neura_config('modal', 'rounded'));
    $modalShadowClass = PackResolver::shadow(neura_config('modal', 'shadow'));
@endphp
<div x-data="modalManager()" x-show="show" x-cloak class="fixed inset-0 z-[9999] overflow-y-auto"
    x-transition:enter="nk-modal-fade-enter" x-transition:enter-start="nk-modal-fade-out"
    x-transition:enter-end="nk-modal-fade-in" x-transition:leave="nk-modal-fade-leave"
    x-transition:leave-start="nk-modal-fade-in" x-transition:leave-end="nk-modal-fade-out"
    @keydown.escape.window="show && closeModalOnEscape()">
    <div class="fixed inset-0 bg-surface-overlay" @click="closeModalOnClickAway()" aria-hidden="true"></div>

    <div class="flex min-h-full items-center justify-center p-4">
        <div x-show="isLoading" class="relative flex w-fit justify-center">
            <div class="bg-surface-raised text-fg-secondary backdrop-blur-xl p-8 {{ $modalRoundedClass }} {{ $modalShadowClass }}">
                <neura::spinner variant="ring" size="md" color="current" data-slot="loading-indicator" />
            </div>
        </div>

        <div x-show="show && showActiveComponent && !isLoading" @click="closeModalOnClickAway()"
            x-transition:enter="nk-modal-zoom-enter" x-transition:enter-start="nk-modal-zoom-out"
            x-transition:enter-end="nk-modal-zoom-in" x-transition:leave="nk-modal-zoom-leave"
            x-transition:leave-start="nk-modal-zoom-in" x-transition:leave-end="nk-modal-zoom-out"
            class="relative flex w-full justify-center" x-trap.inert.noreturn="show && showActiveComponent" x-hold-page="show && showActiveComponent"
            x-bind:data-stack="stackDirection" role="dialog" aria-modal="true" tabindex="-1"
            x-bind:aria-labelledby="titleId()" x-bind:aria-label="titleText()">
            @foreach ($components as $id => $component)
                @php
                    $attrs = $component['modalAttributes'] ?? [];
                    
                    // Priority 1: maxWidthClass (custom Tailwind class override)
                    if (isset($attrs['maxWidthClass'])) {
                        $widthClass = $attrs['maxWidthClass'];
                        $customStyle = '';
                    } else {
                        // Priority 2: maxWidth (predefined or custom value)
                        $maxWidth = $attrs['maxWidth'] ?? 'md';
                        
                        if (isset($widthMap[$maxWidth])) {
                            $widthClass = $widthMap[$maxWidth];
                            $customStyle = '';
                        } else {
                            $widthClass = '';
                            $customStyle = "max-width: {$maxWidth};";
                        }
                    }
                @endphp
                <div wire:key="{{ $id }}" x-ref="{{ $id }}" data-modal-id="{{ $id }}"
                    x-show="activeComponent === '{{ $id }}'" x-on:click.stop
                    x-transition:enter="nk-modal-step-enter" x-transition:enter-start="nk-modal-step-enter-from"
                    x-transition:enter-end="nk-modal-step-enter-to" x-transition:leave="nk-modal-step-leave"
                    x-transition:leave-start="nk-modal-step-leave-from" x-transition:leave-end="nk-modal-step-leave-to"
                    @if ($customStyle) style="{{ $customStyle }}" @endif
                    class="
                        w-full
                        {{ $widthClass }}
                        bg-surface-raised backdrop-blur-xl
                        {{ $modalRoundedClass }} {{ $modalShadowClass }}
                        border border-edge
                    ">
                    @livewire($component['name'], $component['arguments'], key($id))
                </div>
            @endforeach
        </div>
    </div>
</div>
