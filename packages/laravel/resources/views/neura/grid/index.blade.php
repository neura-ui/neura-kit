@props([
    'as' => 'div',
    'cols' => '1',
    'gap' => 'md',
    'responsive' => true,
    'align' => 'stretch',
    'justify' => 'stretch',
    'colStart' => null,
    'colEnd' => null,
    'sm' => null,
    'md' => null,
    'lg' => null,
    'xl' => null,
    '2xl' => null,
])

@php
    /*
    |--------------------------------------------------------------------------
    | Columns
    |--------------------------------------------------------------------------
    | Every name is written out: Tailwind reads the names in the views, and one put together
    | from a prop ("lg:grid-cols-{$lg}") is in no stylesheet.
    */
    $columnNames = [
        '' => 'grid-cols-1 grid-cols-2 grid-cols-3 grid-cols-4 grid-cols-5 grid-cols-6 grid-cols-7 grid-cols-8 grid-cols-9 grid-cols-10 grid-cols-11 grid-cols-12',
        'sm' => 'sm:grid-cols-1 sm:grid-cols-2 sm:grid-cols-3 sm:grid-cols-4 sm:grid-cols-5 sm:grid-cols-6 sm:grid-cols-7 sm:grid-cols-8 sm:grid-cols-9 sm:grid-cols-10 sm:grid-cols-11 sm:grid-cols-12',
        'md' => 'md:grid-cols-1 md:grid-cols-2 md:grid-cols-3 md:grid-cols-4 md:grid-cols-5 md:grid-cols-6 md:grid-cols-7 md:grid-cols-8 md:grid-cols-9 md:grid-cols-10 md:grid-cols-11 md:grid-cols-12',
        'lg' => 'lg:grid-cols-1 lg:grid-cols-2 lg:grid-cols-3 lg:grid-cols-4 lg:grid-cols-5 lg:grid-cols-6 lg:grid-cols-7 lg:grid-cols-8 lg:grid-cols-9 lg:grid-cols-10 lg:grid-cols-11 lg:grid-cols-12',
        'xl' => 'xl:grid-cols-1 xl:grid-cols-2 xl:grid-cols-3 xl:grid-cols-4 xl:grid-cols-5 xl:grid-cols-6 xl:grid-cols-7 xl:grid-cols-8 xl:grid-cols-9 xl:grid-cols-10 xl:grid-cols-11 xl:grid-cols-12',
        '2xl' => '2xl:grid-cols-1 2xl:grid-cols-2 2xl:grid-cols-3 2xl:grid-cols-4 2xl:grid-cols-5 2xl:grid-cols-6 2xl:grid-cols-7 2xl:grid-cols-8 2xl:grid-cols-9 2xl:grid-cols-10 2xl:grid-cols-11 2xl:grid-cols-12',
    ];
    $startNames = 'col-start-1 col-start-2 col-start-3 col-start-4 col-start-5 col-start-6 col-start-7 col-start-8 col-start-9 col-start-10 col-start-11 col-start-12 col-start-13';
    $endNames = 'col-end-1 col-end-2 col-end-3 col-end-4 col-end-5 col-end-6 col-end-7 col-end-8 col-end-9 col-end-10 col-end-11 col-end-12 col-end-13';

    $name = fn (string $names, int $place) => explode(' ', $names)[$place - 1];
    // A number of columns there is a class for, 1 to 12.
    $count = fn ($value) => is_numeric($value) && (int) $value >= 1 && (int) $value <= 12 ? (int) $value : null;

    $numCols = is_numeric($cols) ? (int) $cols : 0;
    // What no class can say is written in the element's own style.
    $template = null;

    if ($cols === 'auto-fit') {
        $colsClasses = 'grid-cols-[repeat(auto-fit,minmax(0,1fr))]';
    } elseif ($cols === 'auto-fill') {
        $colsClasses = 'grid-cols-[repeat(auto-fill,minmax(0,1fr))]';
    } elseif ($cols === 'auto') {
        $colsClasses = 'grid-cols-[repeat(auto-fit,minmax(min-content,1fr))]';
    } elseif (is_string($cols) && (str_contains($cols, '[') || str_contains($cols, 'repeat') || str_contains($cols, 'minmax'))) {
        // A list of tracks, as CSS writes it or as Tailwind does: "200px 1fr", "[200px_1fr]".
        $colsClasses = null;
        $template = str_replace('_', ' ', preg_replace('/^\[([^\[\]]*)\]$/', '$1', $cols));
    } elseif ($numCols <= 0) {
        $colsClasses = 'grid-cols-1';
    } elseif (! $responsive) {
        $colsClasses = $numCols <= 12 ? $name($columnNames[''], $numCols) : null;
        $template = $numCols <= 12 ? null : "repeat({$numCols}, minmax(0, 1fr))";
    } else {
        // One column on a phone, then what was asked for, or a step towards it.
        $at = [
            'sm' => $count($sm ?? ($numCols >= 2 ? 2 : null)),
            'md' => $count($md ?? ($numCols >= 6 ? 3 : ($numCols >= 2 ? 2 : null))),
            'lg' => $count($lg ?? $numCols),
            'xl' => $count($xl),
            '2xl' => $count(${'2xl'}),
        ];

        $colsClasses = implode(' ', array_filter([
            'grid-cols-1',
            $at['sm'] && $at['sm'] !== 1 ? $name($columnNames['sm'], $at['sm']) : null,
            $at['md'] && $at['md'] !== $at['sm'] ? $name($columnNames['md'], $at['md']) : null,
            $at['lg'] ? $name($columnNames['lg'], $at['lg']) : null,
            $at['xl'] ? $name($columnNames['xl'], $at['xl']) : null,
            $at['2xl'] ? $name($columnNames['2xl'], $at['2xl']) : null,
        ]));
    }

    /*
    |--------------------------------------------------------------------------
    | Build all classes
    |--------------------------------------------------------------------------
    */

    // Gap
    $tag = neura_tag($as);

    // A gap or an alignment in the class wins over the prop.
    $incomingClass = $attributes->get('class', '');
    $hasGap = str_contains($incomingClass, 'gap-');
    $hasAlign = preg_match('/(^|\s)(place-)?items-/', $incomingClass);
    $hasJustify = preg_match('/(^|\s)(justify|place)-items-/', $incomingClass);

    $gapClasses = match ($gap) {
        'none' => 'gap-0',
        'xs' => 'gap-1',
        'sm' => 'gap-2',
        'lg' => 'gap-6',
        'xl' => 'gap-8',
        default => 'gap-4',
    };

    // Alignment (vertical)
    $alignClasses = match ($align) {
        'start' => 'items-start',
        'center' => 'items-center',
        'end' => 'items-end',
        default => 'items-stretch',
    };

    // Justify (horizontal)
    $justifyClasses = match ($justify) {
        'start' => 'justify-items-start',
        'center' => 'justify-items-center',
        'end' => 'justify-items-end',
        default => 'justify-items-stretch',
    };

    // Optional column positioning (validate range)
    $line = fn ($value) => is_numeric($value) && (int) $value >= 1 && (int) $value <= 13 ? (int) $value : null;
    $colStartClass = $line($colStart) ? $name($startNames, $line($colStart)) : null;
    $colEndClass = $line($colEnd) ? $name($endNames, $line($colEnd)) : null;

    // Assemble base grid classes (without custom user classes)
    $gridClasses = array_filter([
        'grid',
        $colsClasses,
        $hasGap ? null : $gapClasses,
        $hasAlign ? null : $alignClasses,
        $hasJustify ? null : $justifyClasses,
        $colStartClass,
        $colEndClass,
    ]);

    /**
     * Merge with user-provided classes from $attributes
     * This allows: <x-grid cols="6" class="bg-gray-100 p-4">
     */
    $mergedAttributes = $attributes->merge(array_filter([
        'class' => implode(' ', $gridClasses),
        'style' => $template ? "grid-template-columns: {$template};" : null,
    ]));
@endphp

<{{ $tag }} {{ $mergedAttributes }} data-slot="grid">
    {{ $slot }}
</{{ $tag }}>
