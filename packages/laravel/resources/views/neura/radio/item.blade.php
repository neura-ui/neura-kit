@neuraAware('radio.group', [
    'variant' => 'default',
    'disabled' => false,
    'indicator' => true,
    'name' => '',
])

@props([
    'value',
    'label',
    'checked' => false,
    'disabled' => false,
    'description' => '',
    'icon' => '',
    'iconVariant' => 'outline',
    'iconClass' => '',
])

@php
    use Neura\Kit\Support\PackResolver;

    $colors = PackResolver::inputColor('radio');
    $radioRoundedClass = PackResolver::rounded(neura_config('input', 'rounded'));

    $isSegmented = $variant === 'segmented';
    $isCards = $variant === 'cards';
    $isPills = $variant === 'pills';
    $showIcon = ($isSegmented || $isCards) && filled($icon);
    $showInput = !$isSegmented && (!$isCards || $indicator) && !$isPills;
    $isPlain = !$isSegmented && !$isCards && !$isPills;

    $descriptionId = $description ? $value . '-' . $name . '-desc' : null;

    $labelClasses = [
        'flex-1 cursor-pointer text-sm font-medium flex items-center gap-3 transition-all duration-fast ease-standard select-none',
        'text-fg-secondary hover:text-fg',
        'peer-disabled:opacity-50 peer-disabled:cursor-not-allowed',

        'peer-checked:[&_[data-slot=radio-item-indicator]]:bg-primary-500 dark:peer-checked:[&_[data-slot=radio-item-indicator]]:bg-primary-500',
        'peer-checked:[&_[data-slot=radio-item-indicator]]:border-primary-500 dark:peer-checked:[&_[data-slot=radio-item-indicator]]:border-primary-500',
        'peer-checked:[&_[data-slot=radio-item-indicator]]:after:opacity-100 peer-checked:[&_[data-slot=radio-item-indicator]]:after:scale-100',
        'peer-checked:[&_[data-slot=radio-item-indicator]]:shadow-sm',

        'text-fg-muted hover:text-fg p-2 peer-checked:bg-white dark:peer-checked:bg-white/[0.08] hover:bg-neutral-50 dark:hover:bg-white/[0.06]' => $isSegmented,

        'px-3 py-1.5 rounded-full border border-neutral-200 dark:border-white/[0.12] bg-transparent text-fg-secondary hover:bg-neutral-50 dark:hover:bg-white/[0.04] hover:border-neutral-300 dark:hover:border-white/[0.18] peer-checked:bg-primary-50 dark:peer-checked:bg-primary-500/[0.12] peer-checked:text-primary-700 dark:peer-checked:text-primary-300 peer-checked:border-primary-200 dark:peer-checked:border-primary-500/25' => $isPills,

        // From the keyboard alone: on the dot, else on the item itself (a card has its own)
        'peer-focus-visible:[&_[data-slot=radio-item-indicator]]:border-primary-500 peer-focus-visible:[&_[data-slot=radio-item-indicator]]:ring-2 peer-focus-visible:[&_[data-slot=radio-item-indicator]]:ring-primary-500/25 dark:peer-focus-visible:[&_[data-slot=radio-item-indicator]]:border-primary-400 dark:peer-focus-visible:[&_[data-slot=radio-item-indicator]]:ring-primary-400/25' => $isPlain && $indicator,
        'peer-focus-visible:ring-2 peer-focus-visible:ring-primary-500/25 peer-focus-visible:ring-offset-1 dark:peer-focus-visible:ring-offset-neutral-950' => !$isCards && !($isPlain && $indicator),
        $radioRoundedClass => $isSegmented || ($isPlain && !$indicator),
    ];

    $containerClasses = [
        'relative isolate transition-all duration-fast ease-standard flex items-center w-full',
        "group border {$radioRoundedClass} bg-transparent border-neutral-200 dark:border-white/[0.10] p-4 hover:bg-neutral-50/60 dark:hover:bg-white/[0.03] hover:border-neutral-300 dark:hover:border-white/[0.15] has-[:checked]:bg-primary-50/40 dark:has-[:checked]:bg-primary-500/[0.05] has-[:checked]:border-primary-200 dark:has-[:checked]:border-white/[0.10] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-500/25 has-[:focus-visible]:ring-offset-1 dark:has-[:focus-visible]:ring-offset-neutral-950" => $isCards,
        'opacity-50 cursor-not-allowed pointer-events-none' => $disabled,
    ];

    $descriptionClasses = [
        'text-fg-muted w-full text-xs text-start leading-relaxed',
        'pl-0 mt-0.5' => $isCards,
        '' => !$isCards,
    ];
@endphp

<div x-init="$nextTick(() => {
    if (@js($checked) && ($data.state == null)) {
        $data.state = @js($value);
    }
})" {{ $attributes->class($containerClasses) }}>
    <input data-slot="radio-item-control" class="peer sr-only" name="{{ $name }}"
        id="{{ $value }}-{{ $name }}" value="{{ $value }}" type="radio" x-model="$data.state"
        @if($descriptionId) aria-describedby="{{ $descriptionId }}" @endif
        @if ($disabled) disabled @endif />

    {{-- Its own radio: two groups on the page may share a name and values, so their ids too. Otherwise the browser does it, and gives the radio the focus without a ring. --}}
    <label for="{{ $value }}-{{ $name }}" x-on:click="if ($el.control !== $el.previousElementSibling) { $event.preventDefault(); $el.previousElementSibling.click() }" @class($labelClasses)>
        @if ($indicator && !$isPills && !$isCards)
            <neura::radio.indicator />
        @endif

        @if ($isCards && $showIcon)
            <div class="flex items-center justify-center size-9 rounded-lg bg-neutral-100 dark:bg-white/[0.06] text-fg-secondary shrink-0 transition-colors duration-fast ease-standard group-has-[:checked]:bg-primary-100 dark:group-has-[:checked]:bg-primary-500/10 group-has-[:checked]:text-primary-600 dark:group-has-[:checked]:text-primary-400">
                <neura::icon name="{{ $icon }}" variant="{{ $iconVariant }}" class="size-5 {{ $iconClass }}" />
            </div>
        @endif

        <div class="flex flex-col flex-1 min-w-0">
            <div class="flex items-center gap-2">
                @if ($showIcon && !$isCards)
                    <neura::icon name="{{ $icon }}" variant="{{ $iconVariant }}" class="{{ $iconClass }}" />
                @endif
                <span class="font-medium text-sm leading-tight">{{ $label }}</span>
            </div>

            @if ($description && !$isPills)
                <p data-slot="radio-item-control-description" @if($descriptionId) id="{{ $descriptionId }}" @endif @class($descriptionClasses)>
                    {{ $description }}
                </p>
            @endif
        </div>

        @if ($isCards && $indicator)
            <neura::radio.indicator />
        @endif

        @if ($isPills)
            <svg x-show="$data.state === @js($value)" x-transition:enter="transition-all duration-fast ease-standard"
                x-transition:enter-start="opacity-0 scale-50" x-transition:enter-end="opacity-100 scale-100"
                class="size-3.5 shrink-0 -ml-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5"
                style="display:none">
                <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/>
            </svg>
        @endif
    </label>

    @if ($isCards && $slot->isNotEmpty())
        <div class="mt-2">
            {{ $slot }}
        </div>
    @endif
</div>
