@props([
    'disabled' => false,
    'icon' => null,
    'iconAfter' => null,
    'iconVariant' => 'mini',
    'shortcut' => null,
    'variant' => 'soft',
    'as' => 'div',
])

@php
    $isForm = $as === 'form';

    $variantClasses = match ($variant) {
        'danger' => 'hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 dark:hover:text-red-400 focus:text-red-600 focus:bg-red-50 dark:focus:bg-red-500/10 dark:focus:text-red-400',
        default => 'hover:bg-hover focus:bg-hover',
    };

    $iconClasses = [
        'inline-flex shrink-0 mr-2 text-fg-muted',
        match ($variant) {
            'danger' => 'group-hover:text-red-500 dark:group-hover:text-red-400',
            default => '',
        },
    ];

    $iconAttributes = (new Illuminate\View\ComponentAttributeBag())
        ->class($iconClasses);

    $classes = [
        'group flex items-center gap-2',
        'w-full px-2.5 py-1.5 text-ui leading-snug transition-colors duration-fast ease-standard text-start',
        'text-fg',
        'rounded-[max(0px,calc(var(--dropdown-radius,var(--radius-lg))_-_var(--dropdown-padding,0px)))]',
        'opacity-40 cursor-not-allowed text-fg-disabled' => $disabled,
        $variantClasses . ' cursor-pointer' => !$disabled,
        // Its button takes the focus, inside it.
        'focus-within:bg-hover' => $isForm && !$disabled && $variant !== 'danger',
        'focus-within:text-red-600 focus-within:bg-red-50 dark:focus-within:bg-red-500/10 dark:focus-within:text-red-400' => $isForm && !$disabled && $variant === 'danger',
    ];

    $itemAttributes = $attributes
        ->class(Arr::toCssClasses($classes))
        ->merge([
            'disabled' => $disabled,
            // A form's button is the item: with the form too, Tab stopped twice.
            'tabindex' => $isForm ? null : ($disabled ? '-1' : '0'),
            'role' => $isForm ? 'none' : 'menuitem',
        ]);
@endphp
<neura::button.abstract
    :as="$as"
    :attributes="$itemAttributes"
    data-slot="dropdown-item"
>
    @if ($isForm)
        <button type="submit" role="menuitem" class="flex w-full items-center gap-2 text-left cursor-pointer" @disabled($disabled)>
    @endif

    @if (filled($icon))
        <neura::icon :name="$icon" :variant="$iconVariant" :attributes="$iconAttributes" />
    @endif

    @if ($slot->isNotEmpty())
        <span class="flex-1">
            {{ $slot }}
        </span>
    @endif

    @if (filled($iconAfter))
        <neura::icon :name="$iconAfter" :variant="$iconVariant" :attributes="$iconAttributes" />
    @endif

    @if ($isForm)
        </button>
    @endif
</neura::button.abstract>
