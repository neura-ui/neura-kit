@props([
    'collapsable' => false,
    'overlay' => '',
])

{{--
    The element of the layouts that have a sidebar, and its one state:
    - on a phone the sidebar is a drawer, whether the layout folds or not;
    - on a tablet it opens folded, and is folded or unfolded for that page only;
    - on a desktop it is as the visitor left it. Only a fold made there is remembered:
      a narrower window never changes that choice, it only hides it.
    `collapsedSidebar` is what the screen shows; `foldedByChoice` is what is remembered.
--}}
<div
    {{ $attributes }}
    x-data="{
        folds: @js((bool) $collapsable),
        foldedByChoice: {{ $collapsable ? "\$persist(false).as('_x_collapsedSidebar')" : 'false' }},
        foldedOnTablet: true,
        collapsedSidebar: false,
        sidebarOpen: false,
        isMobile: false,
        isTablet: false,
        stopFollowing: null,

        toggle() {
            if (this.isMobile) {
                this.sidebarOpen = !this.sidebarOpen;
            } else if (this.folds) {
                this.collapsedSidebar = !this.collapsedSidebar;
            }
        },

        closeSidebar() {
            if (this.isMobile) {
                this.sidebarOpen = false;
            }
        },

        dismissSidebar() {
            if (!this.isMobile || !this.sidebarOpen) return;

            this.sidebarOpen = false;
            [...this.$root.querySelectorAll('[data-slot=sidebar-toggle]')]
                .find((toggle) => !toggle.closest('[data-slot=sidebar]') && toggle.offsetParent)
                ?.focus();
        },

        updateBreakpoints() {
            this.isMobile = window.matchMedia('(max-width: 767px)').matches;
            this.isTablet = window.matchMedia('(min-width: 768px) and (max-width: 1023px)').matches;
            this.collapsedSidebar = this.folds && !this.isMobile && (this.isTablet ? this.foldedOnTablet : this.foldedByChoice);

            if (!this.isMobile) {
                this.sidebarOpen = false;
            }
        },

        init() {
            this.updateBreakpoints();

            this.$watch('collapsedSidebar', (folded) => {
                if (!this.folds || this.isMobile) return;

                if (this.isTablet) {
                    this.foldedOnTablet = folded;
                } else {
                    this.foldedByChoice = folded;
                }
            });

            const screens = ['(max-width: 767px)', '(min-width: 768px) and (max-width: 1023px)'].map((query) => window.matchMedia(query));
            const follow = () => this.updateBreakpoints();
            screens.forEach((screen) => screen.addEventListener('change', follow));
            this.stopFollowing = () => screens.forEach((screen) => screen.removeEventListener('change', follow));
        },

        destroy() {
            this.stopFollowing?.();
        }
    }"
    x-on:keydown.escape.window="dismissSidebar()"
    x-bind:data-in-mobile="isMobile || null"
    x-bind:data-in-tablet="isTablet || null"
    x-bind:data-collapsed="collapsedSidebar || null"
    x-bind:data-sidebar-open="sidebarOpen || null"
    @if ($collapsable) data-collapsable="true" @endif
    data-slot="layout"
>
    {{ $slot }}

    <div
        x-show="isMobile && sidebarOpen"
        style="display: none;"
        x-transition:enter="transition-opacity duration-standard ease-enter"
        x-transition:leave="transition-opacity duration-fast ease-standard"
        x-transition:enter-start="opacity-0"
        x-transition:enter-end="opacity-100"
        x-transition:leave-start="opacity-100"
        x-transition:leave-end="opacity-0"
        x-on:click="closeSidebar()"
        class="{{ $overlay }}"
    ></div>
</div>
