@props([
    'href' => '#',
    'logo' => null,
    'logoLight' => null,
    'logoDark' => null,
    'name' => '',
    'alt' => '',
    'target' => '_self',
    'align' => 'left',
])

@php
    use Illuminate\Support\Arr;

    /**
     * Normalize logo rendering with merged attributes. Beside a name the image adds
     * nothing to read, so it is silent unless it was given an `alt`.
     */
    $logoAlt = filled($alt) ? $alt.' Logo' : (filled($name) ? '' : 'Logo');

    $renderLogo = function ($logo, $logoAttributes) use ($logoAlt) {
        if (is_string($logo)) {
            $logoClass = Arr::toCssClasses(['h-8 w-auto', $logoAttributes]);

            return '<img src="' . e($logo) . '" alt="' . e($logoAlt) . '" class="' . $logoClass . '">';
        }

        return $logo?->isNotEmpty() ? $logo : null;
    };

    $hasThemeLogos = $logoLight || $logoDark;
    $hasAnyLogo = $logo || $hasThemeLogos;

    $alignClass = match ($align) {
        'center' => 'justify-center',
        'right' => 'justify-end',
        default => 'justify-start',
    };
@endphp

<a href="{{ $href }}" target="{{ $target }}"
    {{ $attributes->merge([
        'class' => Arr::toCssClasses([
            'group',
            'flex items-center gap-x-3',
            'transition-opacity hover:opacity-80',
            'text-fg',
            $alignClass,
            // Only the sidebar folds: a brand in the header keeps its name.
            'in-[[data-collapsed]_[data-slot=sidebar]]:justify-center',
        ]),
    ]) }}>
    {{-- Logo --}}
    @if ($hasAnyLogo)
        <div class="shrink-0">
            {{-- Light --}}
            @if ($logoLight || $logo)
                <div class="dark:hidden">
                    {!! $renderLogo($logoLight ?? $logo, $attributes->get('class', '')) !!}
                </div>
            @endif

            {{-- Dark --}}
            @if ($logoDark || $logo)
                <div class="hidden dark:block">
                    {!! $renderLogo($logoDark ?? $logo, $attributes->get('class', '')) !!}
                </div>
            @endif
        </div>
    @endif

    {{-- Without a logo, the collapsed rail shows the name's first letter --}}
    @if ($name && ! $hasAnyLogo)
        <span data-slot="brand-initial" aria-hidden="true"
            class="hidden font-medium text-lg uppercase in-[[data-collapsed]_[data-slot=sidebar]]:block">{{ mb_substr(trim($name), 0, 1) }}</span>
    @endif

    {{-- Brand name --}}
    @if ($name)
        <div data-slot="brand-name"
            class="{{ Arr::toCssClasses([
                'font-medium text-lg tracking-heading whitespace-nowrap',
                'transition-opacity',
                'in-[[data-collapsed]_[data-slot=sidebar]]:sr-only',
            ]) }}">
            {{ $name }}
        </div>
    @endif
</a>
