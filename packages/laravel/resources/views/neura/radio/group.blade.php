@props([
    'label' => '',
    'required' => false,
    'error' => '',
    'direction' => 'vertical',
    'disabled' => false,
    'variant' => 'default',
    'labelClass' => '',
    'indicator' => true,
    'wrapperClass' => '',
    'name' => $attributes->whereStartsWith('wire:model')->first() ?? $attributes->whereStartsWith('x-model')->first(),
])

@php
    use Neura\Kit\Support\PackResolver;

    $componentId = $id ?? neura_id('radio-group', $name ?? $label);
    $groupRoundedClass = PackResolver::rounded(neura_config('input', 'rounded'));

    $labelClasses = ['text-fg font-semibold mb-4 inline-block', $labelClass];

    $variantClass = [
        'space-y-2' => $direction === 'vertical' && !str_contains($wrapperClass, 'grid'),
        'flex flex-wrap gap-1 items-stretch' => $direction === 'horizontal',
        'bg-neutral-100 dark:bg-white/[0.04] w-fit p-1' => $variant === 'segmented',
        $groupRoundedClass => $variant === 'segmented',
        $wrapperClass,
    ];
@endphp

<div data-slot="group-controller" x-data="{
    state: null,
    init() {
        this.$nextTick(() => {
            this.state = this.$root?._x_model?.get();
            this.$watch(() => this.$root?._x_model?.get(), (value) => this.state = value);
        });

        this.$watch('state', (value) => {
            // What the app holds already is not sent back
            if (this.$root?._x_model && value === this.$root._x_model.get()) return;

            // Sync with Alpine state
            this.$root?._x_model?.set(value);

            // Sync with Livewire state
            let wireModel = this?.$root.getAttributeNames().find(n => n.startsWith('wire:model'))

            if (this.$wire && wireModel) {
                let prop = this.$root.getAttribute(wireModel)
                this.$wire.set(prop, value, wireModel?.includes('.live'));
            }
        });

    },

    // The arrow keys choose, as between native radios. The browser does it by their name, which
    // a group with wire:model alone has not, and which two groups on the page may share.
    arrow(event) {
        if (! /^Arrow/.test(event.key) || event.ctrlKey || event.metaKey || event.altKey) return;

        const list = event.currentTarget;
        const own = (radio) => radio.closest('[role=radiogroup]') === list;
        if (! event.target.matches('[data-slot=radio-item-control]') || ! own(event.target)) return;

        event.preventDefault();
        const radios = [...list.querySelectorAll('[data-slot=radio-item-control]')].filter((radio) => own(radio) && ! radio.disabled);
        const next = event.key === 'ArrowDown' || event.key === (getComputedStyle(list).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight');
        const radio = radios.at((radios.indexOf(event.target) + (next ? 1 : -1)) % radios.length);
        if (radio === event.target) return;

        radio.focus();
        radio.click();
    },
}" {{ $attributes->merge(['class' => 'w-full text-start']) }}>
    @if ($label)
        <label id="{{ $componentId }}-label" @class($labelClasses)>
            {{ $label }}
        </label>
    @endif

    <div role="radiogroup" x-on:keydown="arrow($event)" @class(Arr::toCssClasses($variantClass))
        @if ($label) aria-labelledby="{{ $componentId }}-label" @endif>
        {{ $slot }}
    </div>

    @if ($error && filled($error))
        <p class="text-sm text-danger-500 mt-2 font-medium">
            {{ $error }}
        </p>
    @endif
</div>
