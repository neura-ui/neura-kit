@props([
    'as' => 'div',
    'align' => null,
    'size' => null,
    'color' => null,
])

@php
    $tag = neura_tag($as);

    // A paragraph has a size and a colour of its own. Any other element (a span, a dt, a li)
    // is a part of the text around it, and looks like it until told otherwise.
    $own = in_array($tag, ['div', 'p'], true);
    $size ??= $own ? 'md' : 'inherit';
    $color ??= $own ? 'default' : 'inherit';

    $alignClasses = match($align) {
        'left' => 'text-left',
        'center' => 'text-center',
        'right' => 'text-right',
        'justify' => 'text-justify',
        default => '',
    };

    $sizeClasses = match($size) {
        'xs' => 'text-xs',
        'sm' => 'text-sm',
        'md' => 'text-base',
        'lg' => 'text-lg',
        'xl' => 'text-xl',
        '2xl' => 'text-2xl',
        '3xl' => 'text-3xl',
        '4xl' => 'text-4xl',
        'inherit' => '',
        default => 'text-sm'
    };

    $colorClasses = match($color) {
        'fg' => 'text-fg',
        'secondary' => 'text-fg-secondary',
        'muted' => 'text-fg-muted',
        'inherit' => '',
        default => 'text-neutral-500 dark:text-neutral-400',
    };

    $classes = [
        $colorClasses,
        $size === 'inherit' ? '' : '[:where(&)]:leading-relaxed',
        $sizeClasses,
        $alignClasses
    ];
@endphp

@php if ($own): @endphp
<{{ $tag }}
    {{ $attributes->merge(['class' => Arr::toCssClasses($classes)]) }}
    data-slot="description"
>
    {{ $slot }}
</{{ $tag }}>
@php else: /* On one line, and the last tag takes the line break after it: either would be a space beside a span. */ @endphp
<{{ $tag }} {{ $attributes->merge(['class' => Arr::toCssClasses($classes)]) }} data-slot="description">{{ $slot }}</{{ $tag }}>@php endif; @endphp
