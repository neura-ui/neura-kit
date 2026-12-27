@props([
    'disabled' => false,
    'resize' => 'vertical',
    'name' => null,
    'rows' => null,
    'invalid' => null,
    'value' => null,
    ])
@php
    use Neura\Kit\Support\PackResolver;

    $inputColors = PackResolver::inputColor('base');
    $roundedClass = PackResolver::rounded(neura_config('textarea', 'rounded'));
    $shadowClass = PackResolver::shadow(neura_config('textarea', 'shadow'));
    $rows ??= 3;

    $initialHeight = (($rows) * 1.5) + 0.75;

    // The text it starts with, or the slot. A browser drops a line break right after the tag: a text that starts with one gets it twice.
    $text = $value ?? $slot;
    $lineBreak = preg_match('/^\r?\n/', (string) $text) ? "\n" : '';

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
            default => 'resize-y',
        },
    ];
@endphp

<textarea
    x-data="{
        initialHeight: @js($initialHeight) + 'rem',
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
    {{-- A value set from code fits it too, as typing does. --}}
    x-init="$nextTick(() => $watch(() => $el._x_model?.get(), () => $nextTick(() => resize())))"
    {{ $attributes->merge(['class' => Arr::toCssClasses($classes), 'name' => $name]) }}
    @disabled($disabled)
    @if ($invalid) aria-invalid="true" data-slot="invalid" @endif
    data-slot="textarea"
    x-intersect.once="resize()"
    rows={{ $rows }}
    x-on:input="resize()"
    x-on:resize.window="resize()"
    x-on:keydown="resize()"
>{!! $lineBreak !!}{{ $text }}</textarea>
