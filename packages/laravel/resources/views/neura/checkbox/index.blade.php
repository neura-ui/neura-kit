@neuraAware('checkbox.group', [
    'variant' => 'default',
    'disabled' => false,
    'size' => 'md',
    'invalid' => false,
    'indicator' => true,
], alone: true)
@props([
    'name' => null,
    'label' => null,
    'description' => null,
    'value' => null,
    'mode' => 'value',
    'checked' => false,
    'disabled' => false,
    'invalid' => false,
    'indeterminate' => false,
    'size' => 'md',
    'variant' => 'default',
    'indicator' => true,
    'icon' => null,
    'iconVariant' => 'outline',
    /** The box's name for a screen reader, where it has no label (a row of a table). */
    'controlLabel' => null,
])
@php
    // A <label> names native fields only: the box is named by its id, its own even beside a box with the same label.
    $labelId = $label ? neura_id('nk-checkbox', $label, $name, $value, $attributes->whereStartsWith(['wire:model', 'x-model'])->first()) : null;

    // A model (wire:model, x-model) or the group says what is ticked; `checked` is for a box on its own.
    $bound = $attributes->whereStartsWith(['wire:model', 'x-model'])->isNotEmpty();
@endphp
<div data-slot="checkbox-wrapper" x-data="{
    value: @js($value),
    _checked: @js($checked && ! $bound),
    _indeterminate: @js($indeterminate),
    get groupState() {
        let el = this.$el.closest('[data-slot=checkbox-group]');
        if (!el) return undefined;
        const state = Alpine.$data(el)?.state;
        {{-- Nothing ticked yet may be null, and a PHP list with a gap in its keys (unset, filter) comes as an object. --}}
        return state === undefined ? undefined : Object.values(state ?? []);
    },
    init() {
        if (this.hasGroupState()) this._checked = false;

        this.$nextTick(() => {
            if (this.hasGroupState()) {
                this._checked = this.groupState.includes(this.value);
            } else if (this.$root._x_model) {
                this._checked = this.isTicked();
                this.$watch(() => this.isTicked(), (ticked) => this._checked = ticked);
            }
        });

        this.$watch('groupState', (newState) => {
            if (Array.isArray(newState)) {
                this._checked = newState.includes(this.value);
            }
        });

        this.$watch('_checked', (checked) => {
            if (this.hasGroupState()) {
                const state = this.groupState;
                if (state.includes(this.value) === checked) return;

                Alpine.$data(this.$el.closest('[data-slot=checkbox-group]')).state = checked
                    ? [...state, this.value]
                    : state.filter(v => v !== this.value);
                return;
            }

            {{-- What the app holds already is not sent back. --}}
            if (this.$root._x_model && this.isTicked() === checked) return;

            let newValue = this.value !== null ?
                (checked ? this.value : null) :
                checked;
            this.$root?._x_model?.set(newValue);
            const wireModel = this.findWireModelAttribute();
            if (this.$wire && wireModel) {
                const path = this.$root.getAttribute(wireModel);
                this.$wire.set(path, newValue, wireModel.includes('.live'));
            }
        });
    },
    isTicked() {
        const modelValue = this.$root._x_model.get();
        return this.value !== null ? modelValue === this.value : Boolean(modelValue);
    },
    toggle() {
        this._indeterminate = false;
        this._checked = !this._checked;
    },
    hasGroupState() {
        return Array.isArray(this.groupState);
    },
    findWireModelAttribute() {
        return this.$root.getAttributeNames().find(name => name.startsWith('wire:model'));
    }
}" @if (! $disabled) @click="toggle" @endif {{ $attributes }}>
    <input type="checkbox" tabindex="-1" hidden @if ($name) name="{{ $name }}" @endif
        @if ($value !== null) value="{{ $value }}" @endif
        @unless ($bound) x-bind:checked="_checked" @endunless
        @disabled($disabled)
        {{ $attributes->whereStartsWith(['wire:model', 'x-model']) }} />
    {{-- Each value is given, null included: what is left out, @aware would take from anything around the box. --}}
    @switch($variant)
        @case('pills')
            <neura::checkbox.variant.pill :label="$label" :size="$size" :disabled="$disabled" :invalid="$invalid">
                {{ $slot }}
            </neura::checkbox.variant.pill>
        @break

        @case('cards')
            <neura::checkbox.variant.card :label="$label" :description="$description" :icon="$icon" :icon-variant="$iconVariant" :indicator="$indicator" :size="$size" :disabled="$disabled" :invalid="$invalid">
                {{ $slot }}
            </neura::checkbox.variant.card>
        @break

        @default
            <neura::checkbox.variant.default :label="$label" :label-id="$labelId" :control-label="$controlLabel" :description="$description" :size="$size" :disabled="$disabled" :invalid="$invalid">
                {{ $slot }}
            </neura::checkbox.variant.default>
    @endswitch
</div>
