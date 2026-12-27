@props([
    'text' => null,
    'type' => 'button',
    'size' => null,
    'color' => null,
    'rounded' => null,
    'shadow' => null,
    'loading' => false,
    'loadingDisabled' => false,
    'loadingIndicator' => null,
    'orbVariant' => null,
    'orbSize' => null,
    'orbColor' => null,
    'variant' => null,
    'icon' => null,
    'iconAfter' => null,
    'iconVariant' => null,
    'as' => 'button',
    'iconClasses' => null,
    'squared' => false,
])

@php
    use Illuminate\View\ComponentAttributeBag;
    use Neura\Kit\Support\Styles\ButtonStyles;

    $loadingIndicator = $loadingIndicator ?? neura_config('button', 'loadingIndicator') ?? 'spinner';
    $useOrbLoading = $loadingIndicator === 'orb';
    $orbVariant = $orbVariant ?? neura_config('button', 'orbVariant') ?? 'S3';
    $orbColor = $orbColor ?? neura_config('button', 'orbColor') ?? 'current';

    $squared = $slot->isEmpty();

    // Shared with @neura-kit/tokens: see ButtonStyles and tests/fixtures/button-styles.json.
    $styles = ButtonStyles::resolve([
        'variant' => $variant,
        'color' => $color,
        'size' => $size,
        'rounded' => $rounded,
        'shadow' => $shadow,
        'icon' => $icon,
        'iconAfter' => $iconAfter,
        'iconVariant' => $iconVariant,
        'iconClasses' => $iconClasses,
        'orbSize' => $orbSize,
        'squared' => $squared,
    ], ButtonStyles::defaults());

    $classes = $styles['class'];
    $iconVariant = $styles['iconVariant'];
    $orbSize = $styles['orbSize'];
    $iconAttributes = (new ComponentAttributeBag())->class($styles['iconClass']);

    $wireTarget = $attributes->get('wire:target')
        ?? $attributes->whereStartsWith('wire:click')->first()
        ?? null;

    $loadingAttributes = new ComponentAttributeBag(
        $wireTarget ? [
            'wire:loading.attr' => 'data-loading',
            'wire:target' => $wireTarget,
        ] : []
    );

    if ($loading) {
        $loadingAttributes = $loadingAttributes->merge(['data-loading' => 'true']);
    }
@endphp

<neura::button.abstract
    :$as
    :$type
    :attributes="$attributes
        ->class($classes)
        ->merge([
            'role' => $as === 'a' && !$attributes->has('href') ? 'button' : null,
            'aria-busy' => $loading ? 'true' : 'false',
            // Disabled as the attribute is written: not with false or null.
            'aria-disabled' => in_array($attributes->get('disabled'), [false, null], true) ? 'false' : 'true',
            'aria-label' => $squared && blank($slot) ? Str::title($icon ?? $iconAfter ?? 'Button') : null,
        ])"
    data-slot="button"
>
    <div @class(['absolute inset-0 hidden items-center justify-center']) {{ $loadingAttributes }}>
        @if ($useOrbLoading)
            <neura::orb
                :variant="$orbVariant"
                :size="$orbSize"
                :color="$orbColor"
                data-slot="loading-indicator"
            />
        @else
            <neura::spinner variant="ring" size="sm" color="current" data-slot="loading-indicator" />
        @endif
    </div>

    @if($icon)
        <neura::icon :name="$icon" :variant="$iconVariant" :attributes="$iconAttributes" data-slot="left-icon"/>
    @endif

    @if($slot->isNotEmpty())
        <span class="inline-flex items-center">{{ $slot }}</span>
    @endif

    @if($iconAfter)
        <neura::icon :name="$iconAfter" :variant="$iconVariant" :attributes="$iconAttributes" data-slot="right-icon"/>
    @endif
</neura::button.abstract>
