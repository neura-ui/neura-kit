
@neuraAware('layout', [
    'collapsable' => true,
])

@props([
    'stickyHeader' => true,
    'scrollable' => true,
    'collapsable' => true,
    'brand' => null,
    'scrollToActive' => false,
    'resizable' => false,
    'width' => 256,
    'minWidth' => 200,
    'maxWidth' => 420,
])

@php
    /*
     * A column that fills its grid row: the brand keeps its height and the
     * content takes the rest. Only the content scrolls, so the brand stays in
     * place without being sticky and never adds its height on top of the menu.
     * With sticky-header off, the brand scrolls away with the content instead.
     */
    $sidebarClasses = 'isolate [grid-area:sidebar] z-40 flex flex-col self-stretch min-h-0 bg-surface backdrop-blur-xl border-r border-separator transition-[width] duration-considered ease-standard overflow-x-visible';

    $hasBrand = filled($brand);
@endphp

<div
    {{ $attributes->merge(['class' => $sidebarClasses]) }}
    data-slot="sidebar"
    x-data="{
        press(event) {
            const el = this.$root.closest('[data-slot=layout]');
            const layout = el ? Alpine.$data(el) : null;
            if (!layout?.toggle) return;

            // On a phone, following a link shuts the drawer.
            if (layout.isMobile) {
                if (event.target.closest('a') && !event.target.closest('[x-ref=popoverTrigger]')) layout.closeSidebar?.();
                return;
            }

            // On a touch screen, the empty room folds and unfolds: never a link, a control or the brand.
            if (
                @js((bool) $collapsable)
                && window.matchMedia('(pointer: coarse)').matches
                && !event.target.closest('a, button, input, select, textarea, label, summary, [role=button], [data-slot=sidebar-brand]')
            ) {
                layout.toggle();
            }
        },

        init() {
            // On the element itself: a click in a teleported menu is not the sidebar's.
            this.$el.addEventListener('click', (event) => this.press(event));

            @if ($scrollToActive)
                this.$nextTick(() => {
                    const link = this.$el.querySelector('[data-active-link]');
                    if (!link) return;

                    // The nearest box that actually scrolls: the content
                    // column, or the app's own scroller inside it.
                    let scroller = link.parentElement;
                    while (scroller && this.$el.contains(scroller)) {
                        const overflow = getComputedStyle(scroller).overflowY;
                        if ((overflow === 'auto' || overflow === 'scroll') && scroller.scrollHeight > scroller.clientHeight) break;
                        scroller = scroller.parentElement;
                    }
                    if (!scroller || !this.$el.contains(scroller)) return;

                    const box = scroller.getBoundingClientRect();
                    const rect = link.getBoundingClientRect();

                    // Leave it alone when it is already fully visible.
                    if (rect.top >= box.top && rect.bottom <= box.bottom) return;

                    // Bring it near the top, with a little room above.
                    scroller.scrollTop = Math.max(0, scroller.scrollTop + rect.top - box.top - 20);
                });
            @endif
        }
    }"
>
    @if ($hasBrand && $stickyHeader)
        <neura::sidebar.brand :collapsable="$collapsable">{{ $brand }}</neura::sidebar.brand>
    @endif

    <div
        @class([
            'flex flex-col flex-1 min-h-0',
            'overflow-y-auto overflow-x-hidden' => $scrollable,
        ])
        data-slot="sidebar-content"
    >
        @if ($hasBrand && ! $stickyHeader)
            <neura::sidebar.brand :collapsable="$collapsable">{{ $brand }}</neura::sidebar.brand>
        @endif

        {{ $slot }}
    </div>

    @if ($resizable)
        <neura::sidebar.resizer :$width :min="$minWidth" :max="$maxWidth" />
    @endif
</div>
