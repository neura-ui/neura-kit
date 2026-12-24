@props([
    'collapsable' => true,
])

@php
    $classes = [
        '[--sidebar-width:16rem]',
        'data-[collapsed]:[--sidebar-width:4rem]',
        '[--header-height:4rem]',

        'grid items-start h-screen overflow-hidden min-h-screen text-fg',
        'grid-cols-1 grid-rows-[auto_1fr]',
        "[grid-template-areas:'bar'_'main']",

        '[&_[data-slot=sidebar]]:fixed [&_[data-slot=sidebar]]:inset-y-0 [&_[data-slot=sidebar]]:left-0',
        '[&_[data-slot=sidebar]]:z-50 [&_[data-slot=sidebar]]:w-[var(--sidebar-width)]',
        '[&_[data-slot=sidebar]]:transition-[translate,visibility] [&_[data-slot=sidebar]]:duration-standard [&_[data-slot=sidebar]]:ease-standard',
        '[&_[data-slot=sidebar]]:-translate-x-full',
        'data-[sidebar-open]:[&_[data-slot=sidebar]]:translate-x-0',
        // A shut drawer is out of reach of the keyboard, not only out of sight.
        'max-md:[&_[data-slot=sidebar]]:invisible max-md:data-[sidebar-open]:[&_[data-slot=sidebar]]:visible',

        'md:grid-cols-[var(--sidebar-width)_1fr] md:grid-rows-[1fr]',
        'md:data-[collapsed]:grid-cols-[var(--sidebar-width)_1fr]',
        "md:[grid-template-areas:'sidebar_main']",
        'md:[&_[data-slot=sidebar]]:relative md:[&_[data-slot=sidebar]]:translate-x-0',
        'md:[&_[data-slot=sidebar]]:z-auto md:[&_[data-slot=sidebar]]:overflow-visible',
        'md:data-[collapsed]:[&_[data-slot=sidebar]]:w-[var(--sidebar-width)]',

        'lg:grid-cols-[var(--sidebar-width)_1fr] lg:grid-rows-1',
        "lg:[grid-template-areas:'sidebar_main']",
        'lg:[&_[data-slot=sidebar]]:w-auto lg:grid-cols-[var(--sidebar-width)_1fr]',
        'data-[collapsed]:lg:grid-cols-[var(--sidebar-width)_1fr]',
        "data-[collapsed]:lg:[grid-template-areas:'sidebar_main']",
        'data-[collapsed]:[&_[data-slot=sidebar]]:lg:w-[var(--sidebar-width)]',
        'data-[collapsed]:[&_[data-slot=sidebar]]:lg:overflow-visible',
    ];
@endphp

<neura::layout.frame
    :$collapsable
    :attributes="$attributes->class($classes)"
    overlay="fixed inset-0 bg-surface-overlay z-40 md:hidden"
>
    {{-- The way to the drawer on a phone, unless the page brings its own: a header, or a toggle in the main pane. --}}
    <div
        class="[grid-area:bar] flex min-h-(--header-height) items-center border-b border-separator bg-surface px-3 sm:px-6 md:hidden in-[[data-slot=layout]:is(:not(:has([data-slot=sidebar])),:has([data-slot=header],[data-slot=main]_[data-slot=sidebar-toggle]))]:hidden"
        data-slot="layout-bar"
    >
        <div class="shrink-0 -ml-1">
            <neura::sidebar.toggle :mobile="true" />
        </div>
    </div>

    {{ $slot }}
</neura::layout.frame>
