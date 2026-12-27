@props([
    'span' => null,
    'start' => null,
    'end' => null,
    'responsive' => true,
    'sm' => null,
    'md' => null,
    'lg' => null,
    'xl' => null,
    '2xl' => null,
    'rowSpan' => null,
    'rowStart' => null,
    'rowEnd' => null,
])

@php
    /**
     * The props, as data attributes: the kit's CSS reads the start, the end and `responsive`
     * from them.
     */
    $dataAttributes = array_filter([
        'data-col-span' => $span,
        'data-col-start' => $start,
        'data-col-end' => $end,
        'data-responsive' => $responsive ? 'true' : 'false',
        'data-sm' => $sm,
        'data-md' => $md,
        'data-lg' => $lg,
        'data-xl' => $xl,
        'data-2xl' => ${'2xl'},
        'data-row-span' => $rowSpan,
        'data-row-start' => $rowStart,
        'data-row-end' => $rowEnd,
    ], fn($value) => $value !== null);

    /**
     * Build static classes array
     * These are safe Tailwind classes that are always in the build
     */
    $staticClasses = [];

    // Add 'auto' value classes
    if ($span === 'auto') $staticClasses[] = 'col-auto';
    if ($start === 'auto') $staticClasses[] = 'col-start-auto';
    if ($end === 'auto') $staticClasses[] = 'col-end-auto';
    if ($rowSpan === 'auto') $staticClasses[] = 'row-auto';

    // Always add the dynamic col class if we have dynamic props
    $hasDynamicProps = $span !== null || $sm !== null || $md !== null || $lg !== null ||
                       $xl !== null || ${'2xl'} !== null || $start !== null || $end !== null ||
                       $rowSpan !== null || $rowStart !== null || $rowEnd !== null;

    if ($hasDynamicProps) {
        $staticClasses[] = 'col-dynamic';
    }

    /**
     * Where it sits, as the variables `.col-dynamic` reads
     * (as resources/js/components/col-variables.ts, for React and Vue)
     */
    $whole = fn ($value) => is_scalar($value) && preg_match('/^\s*[+-]?\d/', (string) $value) ? (int) $value : null;
    $across = fn ($value) => $value === 'full' ? '1 / -1' : ($whole($value) === null ? null : "span {$whole($value)} / span {$whole($value)}");
    $line = fn ($value, bool $last = false) => $last && in_array($value, ['full', 'rest'], true) ? -1 : $whole($value);

    $variables = array_filter([
        '--col-span' => $across($span),
        '--col-span-sm' => $across($sm),
        '--col-span-md' => $across($md),
        '--col-span-lg' => $across($lg),
        '--col-span-xl' => $across($xl),
        '--col-span-2xl' => $across(${'2xl'}),
        '--col-start' => $line($start),
        '--col-end' => $line($end, true),
        '--row-span' => $across($rowSpan),
        '--row-start' => $line($rowStart),
        '--row-end' => $line($rowEnd, true),
    ], fn ($value) => $value !== null);

    /**
     * Merge with user-provided classes from $attributes
     * This allows: <x-col span="4" class="bg-red-500 p-4">
     */
    $mergedAttributes = $attributes->merge(array_filter([
        'class' => implode(' ', $staticClasses),
        'style' => implode(' ', array_map(fn ($name, $value) => "{$name}: {$value};", array_keys($variables), $variables)),
    ], fn ($value, $name) => $name === 'class' || $value !== '', ARRAY_FILTER_USE_BOTH));
@endphp

<div
{{ $mergedAttributes }}
@foreach($dataAttributes as $key => $value)
    {{ $key }}="{{ $value }}"
@endforeach
data-slot="col"
>
{{ $slot }}
</div>
