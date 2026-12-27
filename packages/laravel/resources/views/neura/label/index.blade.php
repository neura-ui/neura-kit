@neuraAware('field', ['required' => false])

@props([
    'text' => null,
    'required' => false,
])

@php
    $tag = $attributes->has('for') ? 'label' : 'div';
@endphp


{{-- With `for` it is a real <label>: a click on it goes to its field, and a screen reader says it. --}}
<{{ $tag }} {{ $attributes->class(['[:where(&)]:block' => $tag === 'label'])->merge(['class' => 'text-sm [:where(&)]:text-start select-none [:where(&)]:text-neutral-900 [:where(&)]:dark:text-white']) }} data-slot="label">
    @if ($slot->isNotEmpty())
        {{ $slot }}
    @else
        {{ $text }}
    @endif

    @if ($required)
        <span class="text-red-600 dark:text-red-500 text-xs px-1 py-1" aria-hidden="true">
            *
        </span>
    @endif
</{{ $tag }}>
