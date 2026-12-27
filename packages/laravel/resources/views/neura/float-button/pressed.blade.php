{{-- What is pressed: a <neura::button>, over its shadow and under its count. A menu gives two `glyphs`, closed and open. --}}
@php
    use Neura\Kit\Packs\Button\IconSize;
    use Neura\Kit\Support\PackResolver;

    // Not written with a directive in the button: Livewire marks those, and a button with a mark in it has text.
    $inside = isset($glyphs)
        ? new Illuminate\Support\HtmlString(view('neura::float-button.glyphs', [
            'glyphs' => $glyphs,
            'text' => $content,
            'class' => IconSize::default()[$look['size']] ?? 'size-5',
            'variant' => IconSize::variant()[$look['size']] ?? 'mini',
        ])->render())
        : $content;
@endphp

<span class="{{ Arr::toCssClasses(['nk-fab-face', $look['shadow']]) }}" style="--nk-fab-radius: {{ $look['radius'] }};" data-look="{{ $look['look'] }}">
    <neura::button
        :icon="$icon ?? null"
        :icon-variant="$iconVariant ?? null"
        :variant="$look['variant']"
        :color="$look['color']"
        :size="$look['size']"
        :rounded="$look['rounded']"
        shadow="none"
        :loading="$loading ?? false"
        :attributes="$button"
    >{{ $inside }}</neura::button>

    @if (filled($ring ?? null))
        <span class="nk-fab-ring" x-bind:style="{ '--nk-fab-progress': {{ $ring }} }" aria-hidden="true"></span>
    @endif

    @if ($count !== null)
        <span class="{{ Arr::toCssClasses(['nk-fab-count', PackResolver::badgeColor($badgeColor, 'solid')]) }}" @if ($count === '') data-dot @endif aria-hidden="true">{{ $count }}</span>
    @endif
</span>
