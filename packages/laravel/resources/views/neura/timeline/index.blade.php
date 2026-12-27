@props([
    'variant' => 'vertical',
])

@if ($variant === 'horizontal')
    <neura::timeline.variants.horizontal variant="horizontal" :attributes="$attributes">
        {{ $slot }}
    </neura::timeline.variants.horizontal>
@else
    <neura::timeline.variants.vertical variant="vertical" :attributes="$attributes">
        {{ $slot }}
    </neura::timeline.variants.vertical>
@endif
