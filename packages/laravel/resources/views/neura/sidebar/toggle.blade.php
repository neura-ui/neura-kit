@props([
    'tooltip' => null,
    'mobile' => false,
])

@php
    $toggleClasses = $mobile
        ? 'relative inline-flex items-center justify-center size-9 rounded-lg cursor-pointer text-fg-muted hover:text-fg hover:bg-neutral-100 dark:hover:bg-white/5 transition-colors duration-fast ease-standard'
        : 'relative inline-flex items-center justify-center size-7 rounded-md cursor-pointer text-neutral-400 dark:text-neutral-500 hover:text-neutral-600 dark:hover:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-white/[0.06] active:bg-neutral-200 dark:active:bg-white/10 transition-all duration-fast ease-standard';
@endphp

<button
    {{ $attributes->merge(['class' => $toggleClasses]) }}
    type="button"
    aria-label="{{ neura_trans('toggleSidebar', null, 'Toggle sidebar') }}"
    x-effect="if (typeof collapsedSidebar !== 'undefined' && typeof sidebarOpen !== 'undefined') $el.setAttribute('aria-expanded', String(isMobile ? sidebarOpen : !collapsedSidebar))"
    x-on:click="
        const layout = $el.closest('[data-slot=layout]');
        const data = layout ? Alpine.$data(layout) : null;
        if (data?.toggle) data.toggle();
        else if (typeof toggle === 'function') toggle();
    "
    data-slot="sidebar-toggle"
>
    @if ($mobile)
        <neura::icon name="bars-3" variant="micro" class="size-4" />
    @else
        <neura::icon name="code-bracket-square" class="size-6" />
    @endif
</button>
