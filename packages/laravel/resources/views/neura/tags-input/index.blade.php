@props([
    'disabled' => false,
    'name' => $attributes->whereStartsWith('wire:model')->first() ?? $attributes->whereStartsWith('x-model')->first(),
    'value' => null,
    'placeholder' => neura_trans('addTags'),
    'suffix' => null,
    'maxTags' => null,
    'minTagLength' => 1,
    'maxTagLength' => 50,
    'allowDuplicates' => false,
    'allowedChars' => null,
    'blockedWords' => [],
    'splitKeys' => [' ', ',', ';'],
    'createOnBlur' => true,
    'createOnPaste' => true,
    'trimWhitespace' => true,
    'tagColor' => 'default',
    'tagVariant' => 'rounded',
    'showCounter' => true,
    'showClearAll' => true,
    'emptyMessage' => neura_trans('noTagsAdded'),
    'maxTagsMessage' => neura_trans('maximumTagsReached'),
    'duplicateMessage' => neura_trans('tagAlreadyExists'),
    'invalidMessage' => neura_trans('invalidTagFormat'),
    'ariaLabel' => neura_trans('tagsInput'),
    'ariaDescription' => null,
    'persist' => false,
    'persistKey' => null,
    'suggestions' => [],
    'allowCustom' => true,
    'sortTags' => false,
    'sortDirection' => 'asc',
    'size' => neura_config('input', 'size'),
    'rounded' => neura_config('input', 'rounded'),
    'shadow' => neura_config('input', 'shadow'),
])

@php
    use Illuminate\View\ComponentSlot;
    use Neura\Kit\Support\PackResolver;

    $inputColors = PackResolver::inputColor('base');
    $sizeClasses = PackResolver::inputSize($size ?? 'md');
    $roundedClass = PackResolver::rounded($rounded ?? neura_config('input', 'rounded'));
    $shadowClass = PackResolver::shadow($shadow ?? neura_config('input', 'shadow'));
    $popupRoundedClass = PackResolver::rounded(neura_config('popup', 'rounded'));
    $popupShadowClass = PackResolver::shadow(neura_config('popup', 'shadow'));

    $invalid ??= $name && $errors->has($name);

    $inputClasses = [
        'z-10',
        'inline-block border w-full text-fg disabled:text-fg-muted placeholder-neutral-400 disabled:placeholder-neutral-400/70 dark:placeholder-neutral-500 dark:disabled:placeholder-neutral-600',
        'bg-surface disabled:bg-neutral-50 dark:disabled:bg-neutral-900/60',
        'disabled:cursor-not-allowed transition-colors duration-fast ease-standard',
        $shadowClass,
        'disabled:shadow-none',
        'focus:ring-offset-0 focus:outline-none',
        $roundedClass,
        $inputColors['border'] => !$invalid,
        $inputColors['focus'] => !$invalid,
        $inputColors['invalid'] => $invalid,
        $sizeClasses,
    ];

    // Extract wire:model property name, and whether a change is sent at once (.live)
    $wireModel = null;
    $wireLive = false;
    foreach ($attributes->getAttributes() as $key => $attribute) {
        if (str_starts_with($key, 'wire:model')) {
            $wireModel = $attribute;
            $wireLive = str_contains($key, '.live');
            break;
        }
    }

    // x-model goes on the root, beside x-modelable: on the inner box nothing would read it.
    $alpineModel = $attributes->whereStartsWith('x-model');

    // `value`: the tags at first, a list or one tag. With wire:model or x-model, the model's are.
    $bound = $wireModel !== null || $alpineModel->isNotEmpty();
    $initialTags = $bound ? [] : collect($value)->filter(fn ($tag) => filled($tag))->values()->all();
@endphp

<div
    x-data="{
        // core states
        state: @js($initialTags),
        newTag: '',
        focused: false,
        trimWhitespace: @js($trimWhitespace),
        wireProperty: @js($wireModel),
        isLiveWire: @js($wireLive),
        error: '',
        errorTimer: null,
        pasting: false, // The input event that comes next is a paste's
        dragIndex: -1,
        isSyncing: false, // Prevent sync loops
        fromWire: false, // The tags just read from Livewire: they are not sent back to it

        splitKeys: @js($splitKeys),

        // handle suggestion state
        suggestions: @js(neura_list($suggestions)),
        filteredSuggestions: [],
        showSuggestions: false,
        selectedSuggestionIndex: -1,

        // sorting
        sortTags: @js($sortTags),
        sortDirection: @js($sortDirection),

        // validation state
        maxTags: @js($maxTags),
        minTagLength: @js($minTagLength),
        maxTagLength: @js($maxTagLength),
        allowDuplicates: @js($allowDuplicates),
        allowedChars: @js($allowedChars),
        blockedWords: @js($blockedWords),
        allowCustom: @js($allowCustom),
        createOnBlur: @js($createOnBlur),
        createOnPaste: @js($createOnPaste),

        // error messages
        messages: {
            maxTags: @js($maxTagsMessage),
            duplicate: @js($duplicateMessage),
            invalid: @js($invalidMessage),
            empty: @js($emptyMessage)
        },

        init: function() {
            // Initialize state from the Livewire model (x-modelable reads Alpine's)
            this.$nextTick(() => {
                this.syncFromWire();
            });

            // Watch for changes from Livewire (Livewire -> Alpine)
            if (this.wireProperty && this.$wire) {
                this.$wire.$watch(this.wireProperty, (value) => {
                    if (this.isSyncing) return; // Prevent loop

                    this.isSyncing = true;
                    this.state = this.fromApp(value);

                    this.$nextTick(() => {
                        this.isSyncing = false;
                    });
                });
            }

            // Watch state changes and sync back to Livewire/Alpine (Alpine -> Livewire)
            this.$watch('state', (value) => {
                const fromWire = this.fromWire;
                this.fromWire = false;
                if (this.isSyncing) return; // Prevent loop

                // Out of order: this runs again with the sorted ones, and sends them
                const sorted = this.inOrder(value);
                if (sorted !== value) {
                    this.state = sorted;
                    return;
                }

                // Sync to Livewire wire:model
                if (this.wireProperty && this.$wire && !fromWire) {
                    this.isSyncing = true;

                    // Sent at once with .live, else with the next request
                    this.$wire.set(this.wireProperty, value, this.isLiveWire);

                    this.$nextTick(() => {
                        this.isSyncing = false;
                    });
                }
            });
        },

        destroy: function() {
            clearTimeout(this.errorTimer);
        },

        // What x-model reads and sets: always a list here, whatever the app holds (null, one tag).
        get model() {
            return this.state;
        },
        set model(value) {
            this.state = this.fromApp(value);
        },

        fromApp: function(value) {
            {{-- A list stays the same one: a copy would be a change, sent back to the app. A PHP list with a gap in its keys (unset, filter) comes as an object. --}}
            if (Array.isArray(value)) return this.inOrder(value);
            return this.inOrder(value && typeof value === 'object' ? Object.values(value) : (value ? [value] : []));
        },

        // The tags in order, or the same list when they are
        inOrder: function(tags) {
            if (!this.sortTags) return tags;

            const sorted = [...tags].sort((a, b) => {
                const result = a.localeCompare(b);
                return this.sortDirection === 'desc' ? -result : result;
            });

            return JSON.stringify(sorted) === JSON.stringify(tags) ? tags : sorted;
        },

        syncFromWire: function() {
            if (this.wireProperty && this.$wire) {
                this.fromWire = true;
                this.state = this.fromApp(this.$wire.get(this.wireProperty));
            }
        },

        addTag: function(tag) {
            if (!tag) return false;

            if (this.trimWhitespace) {
                tag = tag.trim();
                if (!tag) return false;
            }

            // check if we hit the maximum num allowed
            if (this.maxTags && this.state.length >= this.maxTags) {
                this.showError(this.messages.maxTags);
                return false;
            }

            // validate the new tag
            if (!this.validateTag(tag)) {
                this.showError(this.messages.invalid);
                return false;
            }

            // check for duplication
            if (!this.allowDuplicates) {
                const exists = this.state.some(t => t.toLowerCase() === tag.toLowerCase());
                if (exists) {
                    this.showError(this.messages.duplicate);
                    return false;
                }
            }

            // then we check if we're allowed to accept custom state if there is suggestion
            if (!this.allowCustom && !this.suggestions.includes(tag)) {
                this.showError(window.t('onlyPredefinedTagsAllowed'));
                return false;
            }

            // add new tag - use immutable update for better reactivity
            this.state = [...this.state, tag];
            this.newTag = '';
            this.clearError();
            return true;
        },

        // new state validations
        validateTag: function(tag) {
            // Length validation
            if (tag.length < this.minTagLength || tag.length > this.maxTagLength) {
                return false;
            }

            // Character validation
            if (this.allowedChars && !new RegExp(this.allowedChars).test(tag)) {
                return false;
            }

            // convenient to prevent blocked words
            if (this.blockedWords.some((word) => tag.toLowerCase() === word.toLowerCase())) {
                return false;
            }

            return true;
        },

        deleteTag: function(index) {
            if (typeof index === 'string') {
                // If called with tag value, find index
                index = this.state.findIndex(tag => tag === index);
            }
            if (index >= 0 && index < this.state.length) {
                this.state = this.state.filter((_, i) => i !== index);
                this.clearError();
            }
        },

        clearAllTags: function() {
            this.state = [];
            this.clearError();
        },

        showError: function(message) {
            clearTimeout(this.errorTimer);
            this.error = message;
            this.errorTimer = setTimeout(() => this.clearError(), 3000);
        },

        clearError: function() {
            clearTimeout(this.errorTimer);
            this.error = '';
        },

        selectSuggestion: function(index) {
            if (index >= 0 && index < this.filteredSuggestions.length) {
                this.addTag(this.filteredSuggestions[index]);
            }
        },

        hideSuggestions: function() {
            this.showSuggestions = false;
            this.selectedSuggestionIndex = -1;
        },

        updateSuggestions: function() {
            const query = this.newTag.toLowerCase().trim();

            if (!query || this.suggestions.length === 0) {
                this.filteredSuggestions = [];
                this.showSuggestions = false;
                return;
            }

            this.filteredSuggestions = this.suggestions
                .filter(s => s.toLowerCase().includes(query) && !this.state.includes(s))
                .slice(0, 5);

            this.showSuggestions = this.filteredSuggestions.length > 0;
            this.selectedSuggestionIndex = -1;
        },

        handleKeydown: function(event) {
            if (event.key === 'Enter' ) {
                event.preventDefault();

                if (this.showSuggestions && this.selectedSuggestionIndex >= 0 && this.filteredSuggestions[this.selectedSuggestionIndex]) {
                    this.addTag(this.filteredSuggestions[this.selectedSuggestionIndex]);
                    this.hideSuggestions();
                } else if (this.newTag.trim()) {
                    if (this.addTag(this.newTag)) this.updateSuggestions();
                }

            } else if (event.key === 'ArrowDown') {
                event.preventDefault();
                if (this.showSuggestions && this.filteredSuggestions.length > 0) {
                    this.selectedSuggestionIndex = (this.selectedSuggestionIndex + 1) % this.filteredSuggestions.length;
                }

            } else if (event.key === 'ArrowUp') {
                event.preventDefault();
                if (this.showSuggestions && this.filteredSuggestions.length > 0) {
                    this.selectedSuggestionIndex = (this.selectedSuggestionIndex - 1 + this.filteredSuggestions.length) % this.filteredSuggestions.length;
                }

            } else if (event.key === 'Backspace' && !this.newTag && this.state.length > 0) {
                this.deleteTag(this.state.length - 1);
            }
        },

        // The pasted text comes with the input event that follows, in the same task
        handlePaste: function() {
            this.pasting = true;
            this.$nextTick(() => {
                this.pasting = false;
            });
        },

        handleInput: function(event) {
            const inputValue = event.target.value;
            const lastChar = inputValue.slice(-1);

            // A paste is split whole, or kept as text
            if (this.pasting) {
                this.pasting = false;
                this.newTag = inputValue;
                if (this.createOnPaste) this.processSplitKeys(inputValue);
                this.updateSuggestions();
                return;
            }

            // Check if the last character is a split key
            if (this.splitKeys.includes(lastChar)) {
                // Get the tag without the split key
                const tagToAdd = inputValue.slice(0, -1);

                if (tagToAdd.trim()) {
                    // Add the tag and clear the input
                    this.addTag(tagToAdd);
                    // Clear the input by updating newTag
                    this.newTag = '';
                    // Update the actual input value
                    event.target.value = '';
                } else {
                    // If there's no content before the split key, just remove it
                    this.newTag = '';
                    event.target.value = '';
                }
                this.updateSuggestions();
            } else {
                // Normal input handling
                this.newTag = inputValue;
                this.updateSuggestions();
            }
        },

        processSplitKeys: function(text) {
            const pattern = this.splitKeys
                .map(key => key.replace(/[/\\^$*+?.()|[\]{}]/g, '\\$&'))
                .join('|');

            const tags = text.split(new RegExp(pattern, 'g'));

            if (tags.length > 1) {
                this.newTag = '';
                tags.forEach(tag => {
                    if (tag.trim()) {
                        this.addTag(tag);
                    }
                });
            }
        },

        hasMaxTags: function() {
            return this.maxTags && this.state.length >= this.maxTags;
        },

        isEmpty: function() {
            return this.state.length === 0;
        },

        tagCount: function() {
            return this.state.length;
        },

        onDragStart: function(index){
            this.dragIndex = index;
        },

        onDragEnd: function(){
            this.dragIndex = -1;
        },

        onDrop: function(event, dropIndex){
            // Dropped on itself: let go
            if(this.dragIndex === -1 || this.dragIndex === dropIndex) return this.onDragEnd();

            const updatedTags = [...this.state];
            const [movedTag] = updatedTags.splice(this.dragIndex, 1);
            updatedTags.splice(dropIndex, 0, movedTag);

            this.state = updatedTags;
            this.dragIndex = -1;
        }
    }"
    x-id="['tags-input']"
    x-modelable="model"
    {{ $alpineModel }}
    class="contents"
>
    <div {{ $attributes->whereDoesntStartWith('x-model')->merge(['class' => 'rounded-box w-full transition duration-fast ease-standard']) }}>

        @if($showCounter || $showClearAll)
            <div class="flex items-center justify-between p-2 ">
                @if($showCounter)
                    <span class="text-sm text-fg-muted">
                        <span x-text="tagCount()"></span>
                        @if($maxTags)
                            / {{ $maxTags }}
                        @endif
                        @if(empty($suffix))
                            {{ neura_trans('tags') }}
                        @else
                            {{ $suffix }}
                        @endif
                    </span>
                @endif

                @if($showClearAll)
                    <button
                        type="button"
                        x-on:click="clearAllTags()"
                        aria-label="{{ neura_trans('clearAll') }}"
                        x-bind:disabled="isEmpty()"
                        class="text-sm hover:opacity-70 transition-opacity text-neutral-400 dark:text-neutral-300 duration-fast ease-standard cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                        <neura::icon name="trash" class="size-5"/>
                    </button>
                @endif
            </div>
        @endif

        <input
            type="text"
            @class(Arr::toCssClasses($inputClasses))
            placeholder="{{ $placeholder }}"
            x-bind:disabled="hasMaxTags() || @js($disabled)"
            x-on:focus="focused = true"
            x-on:blur="focused = false; createOnBlur && newTag.trim() && addTag(newTag); hideSuggestions()"
            x-on:paste="handlePaste"
            x-model="newTag"
            x-on:input.stop="handleInput"
            x-on:change.stop
            x-bind:id="$id('tags-input')"
            x-ref="input"
            role="textbox"
            x-bind:aria-label="@js($ariaLabel)"
            x-bind:aria-describedby="error ? $id('tags-input', 'error') : ''"
            x-on:keydown="handleKeydown"
        >

        <div
            x-show="showSuggestions"
            x-transition
            x-ref="suggestions"
            x-anchor.bottom-start="$refs.input"
            @class([
                'absolute z-10 max-w-40 mt-1 bg-surface border border-edge overflow-hidden',
                $popupRoundedClass,
                $popupShadowClass,
            ])
        >
            <template x-for="(suggestion, index) in filteredSuggestions" x-bind:key="index">
                <div
                    tabindex="0"
                    {{-- The field keeps the focus: its blur would make a tag of what was typed --}}
                    x-on:mousedown.prevent
                    x-on:click.stop="addTag(suggestion); hideSuggestions()"
                    x-on:keydown.enter="addTag(suggestion); hideSuggestions()"
                    x-text="suggestion"
                    class="px-3 py-2 text-sm cursor-pointer hover:bg-hover"
                    :class="{ 'bg-white/5': selectedSuggestionIndex === index }"
                ></div>
            </template>
        </div>

        <div wire:ignore class="inline-block w-full">
            <template x-if="state?.length">
                <div class="flex w-full flex-wrap gap-1.5 p-2 border-t border-t-separator">
                    <template x-for="(tag, index) in state" :key="`${tag}-${index}`">
                        <neura::tags-input.tag
                            :$tagVariant
                            :$tagColor
                            :$name
                            :$disabled
                        />
                    </template>
                </div>
            </template>
        </div>

        <div x-show="error" x-transition class="p-2 text-sm text-red-600 dark:text-red-400" x-bind:id="$id('tags-input', 'error')">
            <span x-text="error"></span>
        </div>
    </div>
</div>
