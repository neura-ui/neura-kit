@props([
    'name' => null,
    'open' => false,
    'managed' => false,
    'size' => 'md',
    'closeable' => true,
    'persistent' => false,
    'closeOnBackdrop' => true,
    'closeOnEscape' => true,
    'entangle' => null,
    'maxWidth' => null,
])

@php
    use Neura\Kit\Support\PackResolver;

    // Map predefined sizes to Tailwind classes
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

    // Determine max width class and custom style
    if ($maxWidth) {
        // Check if it's a predefined size
        if (isset($widthMap[$maxWidth])) {
            $maxWidthClass = $widthMap[$maxWidth];
            $customMaxWidth = null;
        } else {
            // Custom value - use inline style
            $maxWidthClass = '';
            $customMaxWidth = $maxWidth;
        }
    } else {
        // Use size prop
        $maxWidthClass = $widthMap[$size] ?? 'max-w-md';
        $customMaxWidth = null;
    }

    $modalRoundedClass = PackResolver::rounded(neura_config('modal', 'rounded'));
    $modalShadowClass = PackResolver::shadow(neura_config('modal', 'shadow'));

    $isOpen = $entangle
        ? $entangle
        : ($open ?? false);

    // Its name for a screen reader: the app's own, else its title's.
    $aria = $attributes->whereStartsWith(['aria-', 'x-bind:aria-']);
    $named = $aria->filter(fn ($value, $name) => str_contains($name, 'aria-label'))->isNotEmpty();
@endphp

<div
    x-data="{
        @if($name)
        open: @entangle("modals.{$name}.open").live,
        @elseif($entangle)
        open: @entangle($entangle).live,
        @else
        open: @js($isOpen),
        @endif
        held: false,
        {{-- Once it shows, the focus goes in and stays in (x-trap): before that, there is nothing to give it to. --}}
        init() {
            const hold = (open) => open
                ? requestAnimationFrame(() => requestAnimationFrame(() => this.held = this.open))
                : this.held = false;
            this.$watch('open', hold);
            hold(this.open);
        },
        {{-- Escape is for the one in front: a question, or another dialog, opened over this one. --}}
        front() {
            const inside = document.activeElement?.closest('[aria-modal=true]');
            return ! inside || inside === this.$refs.modalPanel;
        },
        close() {
            @if($persistent)
                return;
            @endif

            @if($name)
                if (typeof $wire !== 'undefined' && typeof $wire.closeModal === 'function') {
                    $wire.closeModal('{{ $name }}');
                } else {
                    this.open = false;
                }
            @else
                this.open = false;
            @endif
        },
        openModal() {
            @if($name)
                if (typeof $wire !== 'undefined' && typeof $wire.openModal === 'function') {
                    $wire.openModal('{{ $name }}');
                } else {
                    this.open = true;
                }
            @else
                this.open = true;
            @endif
        }
    }"
    @modal-close.window="close()"
    @command-close.window="close()"
    x-show="open"
    x-on:keydown.escape.window="@if($closeOnEscape && !$persistent) front() && close() @endif"
    style="display: none; z-index: 100;"
    class="fixed inset-0 overflow-y-auto"
    {{-- The title's id, asked for and not read on the page: Livewire draws the panel before its header has one. --}}
    x-id="['nk-dialog-title']"
    x-transition:enter="ease-enter duration-standard"
    x-transition:enter-start="opacity-0"
    x-transition:enter-end="opacity-100"
    x-transition:leave="ease-standard duration-fast"
    x-transition:leave-start="opacity-100"
    x-transition:leave-end="opacity-0"
    x-cloak
>
    <div
        class="fixed inset-0 bg-surface-overlay"
        @if($closeOnBackdrop) x-on:click="close()" @endif
    ></div>

    <div class="flex min-h-full items-center justify-center p-4">
        <div
            role="dialog"
            aria-modal="true"
            tabindex="-1"
            x-ref="modalPanel"
            x-trap="held"
            {{ $aria }}
            @unless ($named)
                x-bind:aria-labelledby="held && $el.querySelector('[data-dialog-title]') ? $id('nk-dialog-title') : null"
                x-bind:aria-label="held && ! $el.querySelector('[data-dialog-title]') ? $el.querySelector('h1, h2, h3, h4')?.textContent.trim() || null : null"
            @endunless
            x-on:click.stop
            @if($customMaxWidth) style="max-width: {{ $customMaxWidth }};" @endif
            class="relative bg-surface-raised backdrop-blur-xl outline-none w-full {{ $maxWidthClass }} border border-edge {{ $modalRoundedClass }} {{ $modalShadowClass }}"
            x-transition:enter="ease-enter duration-standard"
            x-transition:enter-start="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
            x-transition:enter-end="opacity-100 translate-y-0 sm:scale-100"
            x-transition:leave="ease-standard duration-fast"
            x-transition:leave-start="opacity-100 translate-y-0 sm:scale-100"
            x-transition:leave-end="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
        >
            {{ $slot }}
        </div>
    </div>
</div>
