@props([
    'defaultTab' => null,
    'variant' => 'line',
])

<div
    x-data="{
        {{-- Inside a Livewire component, the tabs follow its activeTab; elsewhere they start on the first tab. --}}
        activeTab: @if (filled($defaultTab)) @js($defaultTab) @elseif (isset($__livewire)) @entangle('activeTab').live @else null @endif,
        tabs: [],
        direction: 1,
        init() {
            this.$nextTick(() => {
                this.tabs = Array.from(this.$el.querySelectorAll('[data-tab-trigger]')).map(el => el.dataset.tabTrigger);
                if (!this.activeTab && this.activeTab !== 0 && this.tabs.length > 0) {
                    this.activeTab = this.tabs[0];
                }
            });

            {{-- tabs.content brings the next panel in from this side (--nk-tab-dir). --}}
            this.$watch('activeTab', (tab, previous) => {
                const from = this.trigger(previous)?.getBoundingClientRect();
                const to = this.trigger(tab)?.getBoundingClientRect();
                if (from && to) this.direction = Math.sign((to.left - from.left) || (to.top - from.top)) || 1;
            });
        },
        trigger(value) {
            return Array.from(this.$el.querySelectorAll('[data-tab-trigger]')).find(el => el.dataset.tabTrigger === String(value));
        }
    }"
    :style="{ '--nk-tab-dir': direction }"
    {{ $attributes->merge(['class' => 'w-full']) }}
    data-slot="tabs"
>
    {{ $slot }}
</div>
