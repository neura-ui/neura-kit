@props([
    'type' => 'line',
    'data' => [],
    'options' => [],
    'height' => '400px',
    'variant' => 'default',
])

@php
    use Neura\Kit\Support\PackResolver;

    $chartId = neura_id('chart', $type);
    [$data, $options] = array_map(fn ($given) => is_string($given) ? json_decode($given, true) ?? [] : neura_plain($given) ?? [], [$data, $options]);

    $isRadial = in_array($type, ['pie', 'doughnut', 'donut', 'waffle', 'slope'], true);

    $defaultOptions = [
        'showLegend' => $type !== 'slope',
        'showGrid' => ! $isRadial,
        'showTooltip' => true,
        'plugins' => [
            'legend' => ['display' => $type !== 'slope'],
            'tooltip' => true,
        ],
        'scales' => [
            'y' => ['grid' => ['display' => ! $isRadial]],
        ],
    ];

    $mergedOptions = array_replace_recursive($defaultOptions, $options);

    $chartRoundedClass = PackResolver::rounded(neura_config('chart', 'rounded'));
    $chartShadowClass = PackResolver::shadow(neura_config('chart', 'shadow'));
    $chartContainerClass = "{$chartRoundedClass} border border-edge bg-surface p-4 {$chartShadowClass}";

    $variantClasses = match ($variant) {
        'card' => $chartContainerClass,
        'minimal' => 'bg-transparent',
        default => $chartContainerClass,
    };
@endphp

<div
    data-nk-chart
    x-data="chartComponent('{{ $chartId }}', {{ json_encode($type) }}, {{ json_encode($data) }}, {{ json_encode($mergedOptions) }})"
    {{ $attributes->class(['relative', $variantClasses])->style(["height: {$height}"]) }}
>
    <canvas x-ref="chartCanvas" id="{{ $chartId }}" class="block max-w-full"></canvas>
</div>
