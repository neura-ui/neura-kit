@props([
    'label',
    'icon' => null,
    'iconVariant' => 'mini',
    'disabled' => false,
    'position' => 'right-start',
])

@php
    use Neura\Kit\Support\PackResolver;

    [$menuSide, $menuAlign] = array_pad(explode('-', $position, 2), 2, 'center');
    if (! in_array($menuSide, ['top', 'bottom', 'left', 'right'], true)) {
        $menuSide = 'right';
    }
    if (! in_array($menuAlign, ['start', 'end', 'center'], true)) {
        $menuAlign = 'start';
    }

    $roundedClass = PackResolver::rounded(neura_config('dropdown', 'rounded'));
    $radius = PackResolver::radiusValue(neura_config('dropdown', 'rounded'));
    $shadowClass = PackResolver::shadow(neura_config('dropdown', 'shadow'));

    $panelClasses = [
        'nk-menu-motion',
        'isolate',
        'z-[60]',
        'grid',
        '[:where(&)]:max-w-96',
        '[:where(&)]:min-w-44',
        'text-start',
        'bg-surface-raised',
        'border border-black/[0.06] dark:border-white/[0.08]',
        'ring-1 ring-black/[0.02] dark:ring-white/[0.03]',
        $shadowClass,
        $roundedClass,
        'p-(--dropdown-padding)',
        '[--dropdown-padding:--spacing(1)]',
    ];
@endphp

<div 
    x-data="{ 
        isOpen: false,
        openTimeout: null,
        closeTimeout: null,
        
        openMenu() {
            clearTimeout(this.closeTimeout);
            this.openTimeout = setTimeout(() => { this.isOpen = true; }, 50);
        },

        closeMenu() {
            clearTimeout(this.openTimeout);
            this.closeTimeout = setTimeout(() => { this.isOpen = false; }, 100);
        },

        keepOpen() {
            clearTimeout(this.closeTimeout);
        },

        {{-- Back on its row, whose focus opens the menu: shut after it. --}}
        backToTrigger() {
            clearTimeout(this.openTimeout);
            this.$refs.trigger.focus();
            this.isOpen = false;
        }
    }"
    class="relative"
    @if (! $disabled) @mouseenter="openMenu()" @endif
    @mouseleave="closeMenu()"
>
    {{-- Trigger Item --}}
    <div
        x-ref="trigger"
        @if (! $disabled)
        @focus="isOpen = true"
        @keydown.right.prevent.stop="
            isOpen = true;
            $nextTick(() => {
                const el = $refs.panel;
                if (el) $focus.focus($focus.within(el).getFirst());
            });
        "
        @endif
        {{ $attributes->only(['class'])->merge(['class' => 'flex items-center justify-between gap-2 w-full px-2.5 py-1.5 text-ui leading-snug transition-colors duration-fast ease-standard text-start text-fg rounded-md cursor-pointer ' . ($disabled ? 'opacity-40 cursor-not-allowed' : 'hover:bg-hover focus:bg-hover')]) }}
        tabindex="{{ $disabled ? '-1' : '0' }}"
        role="menuitem"
        aria-haspopup="true"
        :aria-expanded="isOpen"
    >
        <span class="flex items-center gap-2">
            @if (filled($icon))
                <neura::icon :name="$icon" :variant="$iconVariant" class="shrink-0 size-4" />
            @endif
            <span>{{ $label }}</span>
        </span>
        
        {{-- Chevron Arrow --}}
        <neura::icon name="chevron-down" class="size-3.5 shrink-0 text-fg-muted" />
    </div>

    {{-- Submenu Panel --}}
    <div
        x-show="isOpen"
        x-ref="panel"
        x-anchor.{{ $position }}.offset.4="$refs.trigger"
        @mouseenter="keepOpen()"
        @keydown.left.prevent.stop="backToTrigger()"
        @keydown.escape.prevent.stop="backToTrigger()"
        @keydown.down.prevent.stop="$focus.next()"
        @keydown.up.prevent.stop="$focus.prev()"
        @keydown.home.prevent.stop="$focus.first()"
        @keydown.end.prevent.stop="$focus.last()"
        x-transition:enter="nk-menu-motion"
        x-transition:enter-start="nk-menu-from"
        x-transition:enter-end="nk-menu-to"
        x-transition:leave="nk-menu-leaving"
        x-transition:leave-start="nk-menu-to"
        x-transition:leave-end="nk-menu-out"
        data-side="{{ $menuSide }}"
        data-align="{{ $menuAlign }}"
        style="display: none; --dropdown-radius: {{ $radius }}"
        role="menu"
        class="{{ Arr::toCssClasses($panelClasses) }}"
    >
        {{ $slot }}
    </div>
</div>
