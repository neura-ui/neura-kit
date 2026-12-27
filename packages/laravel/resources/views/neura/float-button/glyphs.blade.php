{{-- A menu's two icons, one over the other, and its name beside them when it is written. --}}
<span class="nk-fab-glyphs" aria-hidden="true">
    @foreach ($glyphs as $glyph)
        <neura::icon :name="$glyph" :$variant :$class />
    @endforeach
</span>
@if (filled((string) $text))
    <span>{{ $text }}</span>
@endif
