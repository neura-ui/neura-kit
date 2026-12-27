@neuraAware('select', [
    'searchable' => false,
    'multiple' => false,
    'size' => neura_config('select', 'size'),
])

@props([
    'value' => null,
    'label' => null,
    'icon' => null,
    'iconClass' => null,
    'iconVariant' => 'outline',
    'prefix' => null,
    'suffix' => null,
])

@php
    use Illuminate\View\ComponentSlot;
    use Neura\Kit\Support\PackResolver;

    // The slot is HTML: its text, which is escaped again where it is written
    $slotLabel = trim(html_entity_decode(strip_tags($slot->__toString()), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    $rawLabel = $label ?? ($slotLabel !== '' ? $slotLabel : $value);

    $displayLabel = is_string($rawLabel) ? $rawLabel : (string) $rawLabel;

    // prefix / suffix accept either a string prop or an <x-slot:prefix|suffix> slot
    $hasPrefix = $prefix instanceof ComponentSlot ? $prefix->isNotEmpty() : filled($prefix);
    $hasSuffix = $suffix instanceof ComponentSlot ? $suffix->isNotEmpty() : filled($suffix);

    $checkboxColors = PackResolver::inputColor('checkbox');
    $checkboxRounded = PackResolver::rounded(neura_config('checkbox', 'rounded'));

    $optionSizeClasses = match ($size ?? 'md') {
        'xs' => 'px-2 py-1 text-xs',
        'sm' => 'px-2 py-1 text-sm',
        'lg' => 'px-3 py-2 text-base',
        'xl' => 'px-3.5 py-2.5 text-lg',
        default => 'px-2.5 py-1.5 text-sm',
    };
@endphp

<li tabindex="0" x-bind:data-value="keepValue($el, @js($value))" x-bind:data-label="@js($displayLabel)"
    x-show="isItemShown(@js($value))" x-on:mouseleave="handleMouseLeave($el)"
    @if (!$searchable)
        x-on:mouseover="handleMouseEnter(@js($value), $event) !== false && open && setTimeout(() => open && $el.focus())"
    @else
        x-on:mouseover="handleMouseEnter(@js($value), $event)"
    @endif
    x-bind:id="optionId(getFilteredIndex(@js($value)))"
    x-on:click="select(@js($value))"
    x-bind:data-selected="isSelected(@js($value)) ? true : null"
    x-bind:aria-selected="isSelected(@js($value)) ? 'true' : 'false'"
    x-bind:class="{
        'bg-active': isFocused(@js($value)),
    }"
    role="option" data-slot="option"
    {{ $attributes->class([
        'rounded-[calc(var(--popup-round)-var(--popup-padding))] col-span-full grid grid-cols-subgrid items-center',
        "focus:bg-active w-full {$optionSizeClasses}",
        'self-center cursor-pointer hover:bg-hover transition-colors duration-fast ease-standard',
    ]) }}>
    <div class="flex items-center gap-1.5 min-w-0">
        @if ($multiple)
            <span
                data-slot="option-checkbox"
                aria-hidden="true"
                x-bind:data-checked="isSelected(@js($value)) ? true : null"
                @class([
                    'flex items-center justify-center size-4 shrink-0 border overflow-hidden pointer-events-none transition-all duration-fast ease-standard',
                    $checkboxRounded,
                    $checkboxColors['border'],
                    $checkboxColors['checked'],
                ])
            >
                <span
                    class="flex items-center justify-center text-white"
                    x-show="isSelected(@js($value))"
                    style="display:none"
                >
                    <svg class="nk-select-check" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                        <path d="M3.5 8.2 6.4 11.1 12.5 4.8" />
                    </svg>
                </span>
            </span>
        @endif

        @if ($hasPrefix)
            <span data-slot="option-prefix" class="flex items-center shrink-0 text-fg-muted [&_[data-slot=icon]]:size-4">{{ $prefix }}</span>
        @elseif (filled($icon))
            <neura::icon :name="$icon" variant="{{ $iconVariant }}" @class([
                'size-4 text-fg-muted shrink-0',
                $iconClass,
            ]) />
        @endif

        <span class="text-start text-fg truncate min-w-0">{{ $displayLabel }}</span>
    </div>

    @if ($hasSuffix)
        <div data-slot="option-suffix" class="flex items-center gap-1 justify-self-end min-w-0">
            {{ $suffix }}
        </div>
    @endif
</li>
