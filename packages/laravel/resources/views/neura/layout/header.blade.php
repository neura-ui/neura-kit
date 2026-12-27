@props([
    'sticky' => true,
    'brand' => null,
    'actions' => null,
    'withSidebarToggle' => true,

    'size' => 'full',
    'centered' => true,
    'direction' => 'horizontal',
])

@php
    use Illuminate\View\ComponentAttributeBag;
    use Illuminate\View\ComponentSlot;

    // A slot, or a text.
    $attributesOf = fn ($content) => $content instanceof ComponentSlot ? $content->attributes : new ComponentAttributeBag;

    $headerClasses = [
        '[grid-area:header]',
        'z-40 min-h-[var(--header-height)]',
        'border-b flex items-center',
        'border-separator',
        'sticky top-0 bg-surface backdrop-blur-xl' => $sticky,
    ];

    $sizeClasses = match ($size) {
        'xs' => 'max-w-xl',
        'sm' => 'max-w-2xl',
        'md' => 'max-w-4xl',
        'lg' => 'max-w-6xl',
        'xl' => 'max-w-7xl',
        '2xl' => 'max-w-8xl',
        '3xl' => 'max-w-9xl',
        '4xl' => 'max-w-10xl',
        '5xl' => 'max-w-11xl',
        '6xl' => 'max-w-12xl',
        '7xl' => 'max-w-13xl',
        '8xl' => 'max-w-14xl',
        '9xl' => 'max-w-15xl',
        'full' => 'max-w-full',
        default => 'max-w-5xl',
    };

    $directionClasses = match ($direction) {
        'horizontal' => 'flex flex-row items-center',
        'vertical' => 'flex flex-col',
        default => '',
    };

    $containerClasses = Arr::toCssClasses([
        'w-full px-3 sm:px-6 lg:px-8',
        $centered ? 'mx-auto' : '',
        $sizeClasses,
        'flex items-center gap-2 sm:gap-4 min-w-0',
    ]);
@endphp

<div {{ $attributes->class($headerClasses) }} data-slot="header">
    <div class="{{ $containerClasses }}">
        @if($withSidebarToggle)
            {{-- On a phone, the drawer's. --}}
            <div class="md:hidden shrink-0 -ml-1 in-[[data-slot=layout]:not(:has([data-slot=sidebar]))]:hidden">
                <neura::sidebar.toggle :mobile="true" />
            </div>

            {{-- Wider, the fold's, for a sidebar whose brand row does not hold it already. --}}
            <div class="hidden shrink-0 -ml-1 md:in-[[data-slot=layout][data-collapsable]:has([data-slot=sidebar]):not(:has([data-slot=sidebar-header]_[data-slot=sidebar-toggle]))]:flex">
                <neura::sidebar.toggle />
            </div>
        @endif

        @if (isset($slot->brand) || isset($brand))
            <div data-slot="header-brand" {{ $attributesOf($brand)->merge(['class' => "flex items-center shrink-0 gap-2"]) }}>
                {{ isset($slot->brand) ? $slot->brand : $brand }}
            </div>
        @endif

        <div class="flex-1 min-w-0 overflow-hidden {{ $directionClasses }}">
            {{ $slot }}
        </div>

        @if (isset($slot->actions) || isset($actions))
            <div data-slot="header-actions" {{ $attributesOf($actions)->merge(['class' => "flex items-center gap-1.5 sm:gap-2 shrink-0"]) }}>
                {{ isset($slot->actions) ? $slot->actions : $actions }}
            </div>
        @endif
    </div>
</div>
