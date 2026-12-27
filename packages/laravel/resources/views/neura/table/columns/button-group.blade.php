@props([
    'value',
    'row' => null,
    'column' => null,
    'extraAttributes' => [],
])

@php
    $buttons = $extraAttributes['buttons'] ?? [];
    $buttons = neura_list(! is_array($buttons) && is_callable($buttons) ? $buttons($row) : $buttons);
@endphp

<div class="flex items-center gap-2">
    @foreach($buttons as $button)
        @php
            $button = is_array($button) ? $button : ['label' => $button];
            $label = $button['label'] ?? '';
            $url = Neura\Kit\Support\Table\LinkUrl::safe($button['url'] ?? '#');
            $variant = $button['variant'] ?? 'ghost';
            $size = $button['size'] ?? 'sm';
        @endphp
        <neura::button
            :variant="$variant"
            :size="$size"
            :href="$url"
        >
            {{ $label }}
        </neura::button>
    @endforeach
</div>

