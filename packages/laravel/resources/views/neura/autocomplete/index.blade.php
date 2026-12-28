@props([
    'name' => $attributes->whereStartsWith('wire:model')->first() ?? $attributes->whereStartsWith('x-model')->first(),
    'label' => null,
    'placeholder' => neura_trans('typeToSearch'),
    'clearable' => false,
    'disabled' => false,
    'invalid' => null,
    'leftIcon' => null,
    'rightIcon' => null,
    'size' => null,
    'minChars' => 1,
    'debounce' => 300,
])

@php
    $invalid ??= $name && $errors->has($name);
    $inputId = $attributes->get('id');
    $displayName = $name ? $name . '_display' : $attributes->get('name') ?? 'autocomplete_search';
@endphp

<div x-data="{
    // What the app holds (x-model, wire:model): a pick or a clear, never what is typed
    appValue: null,
    search: '',
    open: false,
    selectedValue: null,
    selectedLabel: null,
    activeIndex: null,
    options: [],
    filteredOptions: [],
    isDisabled: @json($disabled),
    minChars: @json($minChars),
    debounceTimer: null,
    blurTimer: null,
    rootEl: null,
    hasTyped: false,
    __cleanup: null,

    init() {
        // In a handler of the field, $el is the field and $root its box
        this.rootEl = this.$el;

        this.$nextTick(() => this.loadOptions());

        // The app's value, when it changes: its label in the field
        this.$watch('appValue', () => {
            if (this.appValue != this.selectedValue || this.appValue === '') this.takeValue();
        });

        // The options, when a Livewire morph adds, removes or relabels them
        const isOption = (node) => node.nodeType === 1 && node.getAttribute('data-slot') === 'option';
        const observer = new MutationObserver((mutations) => {
            const optionsChanged = mutations.some((mutation) => mutation.type === 'attributes'
                ? isOption(mutation.target)
                : [...mutation.addedNodes, ...mutation.removedNodes].some(isOption));

            if (optionsChanged) this.loadOptions();
        });
        observer.observe(this.$el, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['data-value', 'data-label'],
        });

        this.__cleanup = () => {
            clearTimeout(this.debounceTimer);
            clearTimeout(this.blurTimer);
            observer.disconnect();
        };
    },

    destroy() {
        this.__cleanup?.();
    },

    loadOptions() {
        const allOptions = this.rootEl.querySelectorAll('[data-slot=option]');

        this.options = Array.from(allOptions)
            .filter(option => option.dataset.value && option.dataset.label)
            .map((option) => ({
                value: option.dataset.value,
                label: option.dataset.label,
                element: option
            }));

        this.filteredOptions = this.open ? this.matchingOptions() : this.options;

        // The app's value, when its option comes late
        if (this.selectedValue === null && this.appValue) this.takeValue();
    },

    takeValue() {
        const option = this.appValue ? this.options.find(opt => opt.value == this.appValue) : null;

        this.selectedValue = option?.value ?? null;
        this.selectedLabel = option?.label ?? null;
        if (option || !this.appValue) this.search = option?.label ?? '';
    },

    handleInput(event) {
        if (this.isDisabled) return;

        this.search = event.target.value;
        this.hasTyped = true;
        this.activeIndex = null;

        clearTimeout(this.debounceTimer);

        // Close immediately when below min chars — never open with the unfiltered list
        if (this.search.length < this.minChars) {
            this.filteredOptions = this.options;
            this.open = false;
            return;
        }

        this.debounceTimer = setTimeout(() => {
            this.filterOptions();
        }, @json($debounce));
    },

    filterOptions() {
        // If below minimum chars, close the dropdown
        if (this.search.length < this.minChars) {
            this.filteredOptions = this.options;
            this.open = false;
            return;
        }

        this.filteredOptions = this.matchingOptions();

        // Keep popup open regardless of results count
        // The template will handle showing 'no results' message
        this.open = true;
    },

    matchingOptions() {
        const searchTerm = this.search.toLowerCase().trim();

        return this.options.filter(option =>
            option.label.toLowerCase().includes(searchTerm) ||
            option.value.toLowerCase().includes(searchTerm)
        );
    },

    select(option) {
        this.selectedValue = option.value;
        this.selectedLabel = option.label;
        this.appValue = option.value;
        this.search = option.label;
        this.open = false;
        this.activeIndex = null;
        this.hasTyped = false;
        this.$nextTick(() => {
            this.$refs.autocompleteInput?.querySelector('input')?.blur();
        });
    },

    clear() {
        this.search = '';
        this.selectedValue = null;
        this.selectedLabel = null;
        this.appValue = null;
        this.open = false;
        this.activeIndex = null;
        this.hasTyped = false;
        this.filteredOptions = this.options;
    },

    handleKeydown(event) {
        if (this.isDisabled) return;

        if (!this.open || this.filteredOptions.length === 0) {
            if (event.key === 'ArrowDown' && this.search.length >= this.minChars) {
                event.preventDefault();
                this.open = true;
                this.filterOptions();
            } else if (event.key === 'Escape') {
                this.open = false;
            }
            return;
        }

        if (event.key === 'ArrowDown') {
            event.preventDefault();
            if (this.activeIndex === null || this.activeIndex >= this.filteredOptions.length - 1) {
                this.activeIndex = 0;
            } else {
                this.activeIndex++;
            }
            this.scrollToActive();
        }

        if (event.key === 'ArrowUp') {
            event.preventDefault();
            if (this.activeIndex === null || this.activeIndex <= 0) {
                this.activeIndex = this.filteredOptions.length - 1;
            } else {
                this.activeIndex--;
            }
            this.scrollToActive();
        }

        if (event.key === 'Enter' && this.activeIndex !== null) {
            event.preventDefault();
            const option = this.filteredOptions[this.activeIndex];
            this.select(option);
        }

        if (event.key === 'Escape') {
            this.open = false;
        }
    },

    scrollToActive() {
        this.$nextTick(() => {
            const activeElement = this.rootEl.querySelector(`[role=listbox] > [data-option-index='${this.activeIndex}']`);
            if (activeElement) {
                activeElement.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            }
        });
    },

    isFocused(index) {
        return this.activeIndex === index;
    },

    handleFocus() {
        if (this.isDisabled) return;

        // Back before the blur's 250 ms: the text and the list stay
        clearTimeout(this.blurTimer);

        // Only open dropdown if user has typed and meets minimum chars
        if (this.hasTyped && this.search.length >= this.minChars) {
            this.open = true;
            this.filterOptions();
        }
    },

    handleBlur() {
        if (this.isDisabled) return;

        clearTimeout(this.debounceTimer);
        clearTimeout(this.blurTimer);
        this.blurTimer = setTimeout(() => {
            if (!this.selectedLabel || this.search !== this.selectedLabel) {
                if (this.selectedLabel) {
                    this.search = this.selectedLabel;
                } else {
                    this.search = '';
                }
            }
            this.open = false;
        }, 250);
    }
}" @php
    $containerClasses = [
        'relative',
        'dark:border-red-400! dark:shadow-red-400 text-red-400! placeholder:text-red-400!' => $invalid,
    ];
    $attributes = $attributes->merge(['class' => Arr::toCssClasses($containerClasses)]);
@endphp x-modelable="appValue" {{ $attributes }}>
    @if ($name)
        <input type="hidden" name="{{ $name }}" x-bind:value="selectedValue" />
    @endif

    <div x-ref="autocompleteInput" class="relative">
        @php
            $leftIcon = filled($leftIcon) ? $leftIcon : null;
            $rightIcon = filled($rightIcon) ? $rightIcon : null;
            $size = filled($size) ? $size : null;
            $disabled = filled($disabled) && $disabled;
            $inputId = filled($inputId) ? $inputId : null;
            $clearable = filled($clearable) ? $clearable : null;
            $invalid = filled($invalid) ? $invalid : null;
            $displayName = filled($displayName) ? $displayName : null;
            $placeholder = filled($placeholder) ? $placeholder : null;
        @endphp

        @if ($disabled)
            <neura::input invalid="{{ $invalid }}" placeholder="{{ $placeholder }}" size="{{ $size }}"
                leftIcon="{{ $leftIcon }}" rightIcon="{{ $rightIcon }}" inputId="{{ $inputId }}"
                clearable="{{ $clearable }}" displayName="{{ $displayName }}" disabled x-model="search"
                x-on:input="handleInput($event)" x-on:keydown="handleKeydown($event)" x-on:focus="handleFocus"
                x-on:blur="handleBlur" autocomplete="off" />
        @else
            <neura::input invalid="{{ $invalid }}" placeholder="{{ $placeholder }}" size="{{ $size }}"
                leftIcon="{{ $leftIcon }}" rightIcon="{{ $rightIcon }}" inputId="{{ $inputId }}"
                clearable="{{ $clearable }}" displayName="{{ $displayName }}" x-model="search"
                x-on:input="handleInput($event)" x-on:keydown="handleKeydown($event)" x-on:focus="handleFocus"
                x-on:blur="handleBlur" autocomplete="off" />
        @endif
        @if (filled($clearable))
            <button type="button" x-on:click.stop="clear()"
                x-show="!isDisabled && (selectedValue || search.length > 0)"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-300 transition-colors z-20">
                <neura::icon name="x-mark" class="size-4" />
            </button>
        @endif
    </div>

    <neura::autocomplete.options>
        {{ $slot }}
    </neura::autocomplete.options>
</div>
