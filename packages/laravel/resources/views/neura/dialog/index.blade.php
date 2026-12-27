@props([
    'open' => false,
    'title' => null,
    'description' => null,
    'entangle' => null,
])

@php
    use Neura\Kit\Support\PackResolver;

    $dialogRoundedClass = PackResolver::rounded(neura_config('dialog', 'rounded'));
    $dialogShadowClass = PackResolver::shadow(neura_config('dialog', 'shadow'));

    // Its name for a screen reader: the app's own, else its title's.
    $aria = $attributes->whereStartsWith(['aria-', 'x-bind:aria-']);
    $named = $aria->filter(fn ($value, $name) => str_contains($name, 'aria-label'))->isNotEmpty();
@endphp

<div
    x-data="{
        open: @if($entangle) @entangle($entangle).live @else @js($open) @endif,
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
            return ! inside || inside === this.$refs.dialogPanel;
        },
        close() { this.open = false; },
        openDialog() { this.open = true; }
    }"
    x-show="open"
    x-on:keydown.escape.window="front() && close()"
    x-id="['nk-dialog', 'nk-dialog-title']"
    style="display: none; z-index: 100;"
    class="fixed inset-0 overflow-y-auto"
    x-transition:enter="ease-enter duration-standard"
    x-transition:enter-start="opacity-0"
    x-transition:enter-end="opacity-100"
    x-transition:leave="ease-standard duration-fast"
    x-transition:leave-start="opacity-100"
    x-transition:leave-end="opacity-0"
    x-cloak
>
    <div class="fixed inset-0 bg-surface-overlay" x-on:click="close()"></div>

    <div class="flex min-h-full items-center justify-center p-4">
        <div
            role="dialog"
            aria-modal="true"
            tabindex="-1"
            x-ref="dialogPanel"
            x-trap="held"
            {{ $aria }}
            @if (! $named && $title)
                x-bind:aria-labelledby="$id('nk-dialog', 'title')"
            @elseif (! $named)
                x-bind:aria-labelledby="held && $el.querySelector('[data-dialog-title]') ? $id('nk-dialog-title') : null"
                x-bind:aria-label="held && ! $el.querySelector('[data-dialog-title]') ? $el.querySelector('h1, h2, h3, h4')?.textContent.trim() || null : null"
            @endif
            @if ($description && ! $aria->has('aria-describedby'))
                x-bind:aria-describedby="$id('nk-dialog', 'description')"
            @endif
            x-on:click.stop
            @class([
                'relative bg-surface-raised backdrop-blur-xl outline-none max-w-md w-full p-6 border border-edge',
                $dialogRoundedClass,
                $dialogShadowClass,
            ])
            x-transition:enter="ease-enter duration-standard"
            x-transition:enter-start="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
            x-transition:enter-end="opacity-100 translate-y-0 sm:scale-100"
            x-transition:leave="ease-standard duration-fast"
            x-transition:leave-start="opacity-100 translate-y-0 sm:scale-100"
            x-transition:leave-end="opacity-0 translate-y-4 sm:translate-y-0 sm:scale-95"
        >
            @if($title)
                <h3 x-bind:id="$id('nk-dialog', 'title')" class="text-lg font-heading font-semibold text-fg mb-2">
                    {{ $title }}
                </h3>
            @endif

            @if($description)
                <p x-bind:id="$id('nk-dialog', 'description')" class="text-sm text-fg-secondary mb-6">
                    {{ $description }}
                </p>
            @endif

            {{ $slot }}
        </div>
    </div>
</div>
