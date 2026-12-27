@props([
    'collapsable' => true,
])

{{--
    The sidebar's brand row. It has no background of its own: it shows the
    sidebar's. In the collapsed rail the name is hidden and the mark is
    centred over the icons, with the expand button over it, in the same
    place: pointing at the row, or reaching the button with the keyboard,
    shows the button instead of the mark. In a layout that does not fold,
    the button is only there on a phone, where it shuts the drawer.
--}}
<div
    {{ $attributes->class([
        'group/brand relative flex shrink-0 items-center justify-between gap-2 w-full min-h-(--header-height) px-4',
        'in-data-collapsed:justify-center in-data-collapsed:px-0',
    ]) }}
    data-slot="sidebar-header"
>
    <div
        @class([
            'grow min-w-0 max-w-full',
            'in-data-collapsed:flex in-data-collapsed:grow-0 in-data-collapsed:justify-center',
            'in-data-collapsed:[&_[data-slot=brand-name]]:sr-only',
            'in-data-collapsed:group-hover/brand:opacity-0 in-data-collapsed:group-has-[[data-slot=sidebar-toggle]:focus-visible]/brand:opacity-0' => $collapsable,
        ])
        data-slot="sidebar-brand"
    >
        {{ $slot }}
    </div>

    @if ($collapsable)
        <neura::sidebar.toggle
            class="opacity-0 group-hover/brand:opacity-100 focus-visible:opacity-100 [[data-slot=layout]:not([data-collapsed])_&]:pointer-coarse:opacity-100 transition-opacity duration-fast ease-standard in-data-collapsed:absolute in-data-collapsed:inset-0 in-data-collapsed:m-auto md:in-[[data-slot=layout]:not([data-collapsable])]:hidden"
        />
    @endif
</div>
