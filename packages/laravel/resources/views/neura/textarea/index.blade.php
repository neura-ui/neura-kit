@props([
    'disabled' => false,
    'resize' => 'vertical',
    'name' => null,
    'rows' => null,
    'invalid' => null,
    ])
@php
    use Neura\Kit\Support\PackResolver;

    $inputColors = PackResolver::inputColor('base');
    $roundedClass = PackResolver::rounded(neura_config('textarea', 'rounded'));
    $shadowClass = PackResolver::shadow(neura_config('textarea', 'shadow'));
    $rows ??= 3;

    // A name passed to the tag goes on the field, so a form submits it. Without one, the
    // Alpine state is named after the property it binds to, and the field gets no name.
    $stateName = $name ?? $attributes->whereStartsWith('wire:model')->first() ?? $attributes->whereStartsWith('x-model')->first();

    $initialHeight = (($rows) * 1.5) + 0.75;

    $classes = [
        'inline-block px-3 py-2 w-full text-sm text-fg disabled:text-fg-muted placeholder-neutral-400 disabled:placeholder-neutral-400/70 dark:placeholder-neutral-500 dark:disabled:placeholder-neutral-600',
        'bg-surface disabled:bg-neutral-50 dark:disabled:bg-neutral-900',
        'disabled:cursor-not-allowed transition-colors duration-fast ease-standard',
        $shadowClass,
        'disabled:shadow-none border',
        $roundedClass,
        'focus:ring-offset-0 focus:outline-none',
        $inputColors['border'] => !$invalid,
        $inputColors['focus'] => !$invalid,
        $inputColors['invalid'] => $invalid,
        match ($resize) {
            'none' => 'resize-none',
            'both' => 'resize',
            'horizontal' => 'resize-x',
            'vertical' => 'resize-y',
        },
    ];
@endphp

<textarea
    x-data="{
        initialHeight: @js($initialHeight) + 'rem',
        height: @js($initialHeight) + 'rem',
        name: @js($stateName),
        state: '',
        resize() {
            if (!this.$el) return;
            this.$el.style.height = 'auto';
            let newHeight = this.$el.scrollHeight + 'px';

            if (this.$el.scrollHeight < parseFloat(this.initialHeight)) {
                this.$el.style.height = this.initialHeight;
            } else {
                this.$el.style.height = newHeight;
            }
        }
    }"
    x-init="
        $nextTick(() => {
            // Initialize state from x-model or wire:model binding
            this.state = this.$root?._x_model?.get();
        })

        // Two-way data binding: sync internal state back to Alpine/Livewire
        $watch('state', (value) => {
            // Sync with Alpine.js x-model
            this.$root?._x_model?.set(value);

            // Sync with Livewire wire:model (if present)
            let wireModel = this?.$root.getAttributeNames().find(n => n.startsWith('wire:model'))

            if(this.$wire && wireModel){
                let prop = this.$root.getAttribute(wireModel)
                this.$wire.set(prop, value, wireModel?.includes('.live'));
            }
        });

        if(!this.$el) return;

        // give our textarea initial height based on the provided rows
        this.$el.style.height = this.initialHeight;

        const observer = new ResizeObserver(() => {
            this.resize();
        });

        observer.observe(this.$el);
    "
    {{ $attributes->merge(['class' => Arr::toCssClasses($classes), 'name' => $name]) }}
    @disabled($disabled)
    @if ($invalid) aria-invalid="true" data-slot="invalid" @endif
    data-slot="textarea"
    x-intersect.once="resize()"
    rows={{ $rows }}
    x-on:input.stop="resize()"
    x-on:resize.window="resize()"
    x-on:keydown="resize()"
></textarea>
