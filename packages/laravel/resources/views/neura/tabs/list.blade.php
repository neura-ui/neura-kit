@neuraAware('tabs', ['variant' => null])

@props([
    'variant' => null,
])

@php
    use Neura\Kit\Support\PackResolver;

    $variant = $variant ?? neura_config('tabs', 'variant');
    $tabsRoundedClass = PackResolver::rounded(neura_config('tabs', 'rounded'));
    $indicator = PackResolver::tabsIndicator($variant);

    $classes = match($variant) {
        'pills' => "relative inline-flex h-10 items-center justify-center {$tabsRoundedClass} bg-surface-inset p-1 text-fg-secondary",
        'line' => 'relative inline-flex h-10 items-center justify-start border-b border-edge w-full',
        default => 'relative inline-flex h-10 items-center justify-start border-b border-edge w-full',
    };
@endphp

<div
    {{ $attributes->merge(['class' => $classes]) }}
    role="tablist"
    data-slot="tab-list"
    @if ($indicator)
    x-data="{
        box: null,
        observer: null,

        init() {
            this.$nextTick(() => this.sync(false));
            this.$watch('activeTab', () => this.sync(true));
            if (typeof ResizeObserver === 'undefined') return;
            this.observer = new ResizeObserver(() => this.sync(false));
            this.observer.observe(this.$el);
            this.triggers().forEach((trigger) => this.observer.observe(trigger));
        },

        destroy() {
            this.observer?.disconnect();
        },

        triggers() {
            return [...this.$el.querySelectorAll('[data-tab-trigger]')].filter((node) => node.closest('[data-slot=tab-list]') === this.$el);
        },

        measure(trigger) {
            const list = this.$el;
            const outer = list.getBoundingClientRect();
            const inner = trigger.getBoundingClientRect();
            if (! outer.width || ! inner.width) return null;

            {{--
                Layout pixels, not screen pixels: a list in a popup that scales
                while it opens would leave the indicator small and off its tab.
                offsetWidth is rounded, so within a pixel the list is not scaled.
            --}}
            const scaleX = Math.abs(outer.width - list.offsetWidth) > 1 ? outer.width / list.offsetWidth : 1;
            const scaleY = Math.abs(outer.height - list.offsetHeight) > 1 ? outer.height / list.offsetHeight : 1;

            return {
                x: (inner.left - outer.left) / scaleX - list.clientLeft + list.scrollLeft,
                y: (inner.top - outer.top) / scaleY - list.clientTop + list.scrollTop,
                w: inner.width / scaleX,
                h: inner.height / scaleY,
            };
        },

        sync(animate) {
            const indicator = this.$refs.indicator;
            const trigger = this.triggers().find((node) => node.dataset.tabTrigger === String(this.activeTab));
            if (! trigger) {
                this.box = null;
                return;
            }
            this.observer?.observe(trigger);

            const box = this.measure(trigger);
            const last = this.box;
            if (! box || (last && ['x', 'y', 'w', 'h'].every((key) => Math.abs(last[key] - box[key]) < 0.5))) return;

            {{-- A resize in the middle of a glide retargets it rather than cutting it short. --}}
            const gliding = indicator._nkAnim?.playState === 'running';
            const now = getComputedStyle(indicator);
            const from = {};
            const to = {};
            ['x', 'y', 'w', 'h'].forEach((key) => {
                from['--nk-tab-' + key] = now.getPropertyValue('--nk-tab-' + key);
                to['--nk-tab-' + key] = box[key] + 'px';
            });

            this.box = box;
            indicator._nkAnim?.cancel();
            if (! last || ! (animate || gliding) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

            indicator._nkAnim = indicator.animate([from, to], {
                duration: 260,
                easing: 'linear(0, 0.18 12%, 0.42 24%, 0.64 38%, 0.82 52%, 0.94 66%, 1.02 78%, 1.035 88%, 1.01 94%, 1)',
            });
        },
    }"
    @endif
>
    @if ($indicator)
        <span
            x-ref="indicator"
            x-show="box"
            :style="box ? { '--nk-tab-x': box.x + 'px', '--nk-tab-y': box.y + 'px', '--nk-tab-w': box.w + 'px', '--nk-tab-h': box.h + 'px' } : {}"
            style="display: none"
            aria-hidden="true"
            data-slot="tab-indicator"
            @class(['pointer-events-none absolute', $tabsRoundedClass => $variant === 'pills', $indicator])
        ></span>
    @endif
    {{ $slot }}
</div>
