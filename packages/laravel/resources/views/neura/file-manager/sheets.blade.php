{{--
    The grid's drawings, once each: a sheet of paper per kind of file (text lines, a table,
    code…) and the back of a folder. Drawn in the kind's hue (--nk-fm-hue) on the surface.
--}}
@props(['id' => 'nk-fm'])

@php
    $line = fn (int $x, int $y, int $width, string $class = 'nk-fm-ink'): string => '<rect x="'.$x.'" y="'.$y.'" width="'.$width.'" height="3" rx="1.5" class="'.$class.'" />';

    $paragraph = $line(12, 24, 26, 'nk-fm-hue')
        .$line(12, 34, 48).$line(12, 42, 44).$line(12, 50, 48).$line(12, 58, 30);

    $table = '<rect x="12" y="24" width="48" height="8" rx="2" class="nk-fm-hue" />'
        .collect([36, 45, 54])->map(fn ($y) => collect([12, 29, 46])->map(fn ($x) => '<rect x="'.$x.'" y="'.$y.'" width="14" height="6" rx="1.5" class="nk-fm-ink" />')->implode(''))->implode('');

    $code = $line(12, 24, 14, 'nk-fm-hue').$line(29, 24, 20)
        .$line(18, 32, 10).$line(31, 32, 22, 'nk-fm-hue')
        .$line(18, 40, 26)
        .$line(24, 48, 12, 'nk-fm-hue').$line(39, 48, 16)
        .$line(12, 56, 10);

    $wave = collect([8, 16, 26, 14, 32, 20, 10, 24, 12, 6])
        ->map(fn ($height, $i) => '<rect x="'.(12 + $i * 5).'" y="'.(44 - $height / 2).'" width="3" height="'.$height.'" rx="1.5" class="nk-fm-hue" />')->implode('');

    $sheets = [
        // For the list, too small for lines: the type goes on it.
        'blank' => '',
        'pdf' => $paragraph,
        'doc' => $paragraph,
        'text' => $line(12, 24, 48).$line(12, 32, 40).$line(12, 40, 46).$line(12, 48, 48).$line(12, 56, 24),
        'file' => $line(12, 24, 48).$line(12, 32, 40).$line(12, 40, 46),
        'sheet' => $table,
        'code' => $code,
        'audio' => $wave,
        'video' => '<rect x="12" y="26" width="48" height="32" rx="5" class="nk-fm-wash" /><path d="M32 34.5v15l12-7.5Z" class="nk-fm-hue" />',
        'image' => '<rect x="12" y="24" width="48" height="36" rx="5" class="nk-fm-wash" /><circle cx="23" cy="34" r="4" class="nk-fm-hue" /><path d="M14 58l14-14 8 8 7-7 15 13Z" class="nk-fm-hue" />',
        'archive' => collect(range(0, 6))->map(fn ($i) => '<rect x="'.($i % 2 ? 36 : 31).'" y="'.(8 + $i * 6).'" width="5" height="4" rx="1" class="nk-fm-hue" />')->implode('')
            .'<rect x="29.5" y="51" width="13" height="14" rx="3" class="nk-fm-hue" /><rect x="34" y="57" width="4" height="4.5" rx="1" class="nk-fm-paper" />',
    ];
@endphp

<svg class="hidden" aria-hidden="true" focusable="false">
    @foreach ($sheets as $kind => $drawing)
        <symbol id="{{ $id }}-sheet-{{ $kind }}" viewBox="0 0 72 88">
            <path d="M8 .5h41.5l22 22V80a7.5 7.5 0 0 1-7.5 7.5H8A7.5 7.5 0 0 1 .5 80V8A7.5 7.5 0 0 1 8 .5Z" class="nk-fm-paper nk-fm-rule" />
            {!! $drawing !!}
            <path d="M49.5.5l22 22H56a6.5 6.5 0 0 1-6.5-6.5Z" class="nk-fm-fold nk-fm-rule" />
        </symbol>
    @endforeach
    <symbol id="{{ $id }}-folder-back" viewBox="0 0 112 84">
        <path d="M0 9a9 9 0 0 1 9-9h25.5a9 9 0 0 1 6.4 2.6l5.200 5.200a9 9 0 0 0 6.4 2.6H103a9 9 0 0 1 9 9V75a9 9 0 0 1-9 9H9a9 9 0 0 1-9-9Z" />
    </symbol>
</svg>
