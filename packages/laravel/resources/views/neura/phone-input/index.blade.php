@props([
    'name' => $attributes->whereStartsWith('wire:model')->first() ?? $attributes->whereStartsWith('x-model')->first(),
    'placeholder' => null,
    'defaultCountry' => 'US',
    'preferredCountries' => ['US', 'GB', 'FR', 'DE', 'CA'],
    'onlyCountries' => null,
    'excludeCountries' => null,
    'showFlags' => true,
    'showDialCode' => true,
    'searchable' => true,
    'searchPlaceholder' => null,
    'disabled' => false,
    'invalid' => null,
    'size' => neura_config('input', 'size'),
    'rounded' => neura_config('input', 'rounded'),
    'shadow' => neura_config('input', 'shadow'),
    'autoFormat' => true,
    'validateOnBlur' => true,
])

@php
    use Neura\Kit\Support\PackResolver;
    
    $invalid ??= $name && $errors->has($name);
    $sizeClasses = PackResolver::inputSize($size ?? 'md');
    $roundedClass = PackResolver::rounded($rounded ?? neura_config('input', 'rounded'));
    $shadowClass = PackResolver::shadow($shadow ?? neura_config('input', 'shadow'));
    $popupRoundedClass = PackResolver::rounded(neura_config('popup', 'rounded'));
    $popupShadowClass = PackResolver::shadow(neura_config('popup', 'shadow'));
    $inputColors = PackResolver::inputColor('base');
    
    $wireModel = null;
    $wireModelLive = false;
    $wireModelLazy = false;
    foreach ($attributes->getAttributes() as $key => $value) {
        if (str_starts_with($key, 'wire:model')) {
            $wireModel = $value;
            $wireModelLazy = (bool) preg_match('/\.(blur|change|lazy)\b/', $key);
            $wireModelLive = str_contains($key, '.live') && ! $wireModelLazy;
            break;
        }
    }
@endphp

<div
    data-nk-phone-input
    x-data="neuraPhoneInput({
        defaultCountry: @js($defaultCountry),
        preferredCountries: @js(neura_list($preferredCountries)),
        onlyCountries: @js($onlyCountries === null ? null : neura_list($onlyCountries)),
        excludeCountries: @js($excludeCountries === null ? null : neura_list($excludeCountries)),
        showFlags: @js($showFlags),
        showDialCode: @js($showDialCode),
        searchable: @js($searchable),
        disabled: @js($disabled),
        autoFormat: @js($autoFormat),
        validateOnBlur: @js($validateOnBlur),
        wireProperty: @js($wireModel),
        wireModelLive: @js($wireModelLive),
        wireModelLazy: @js($wireModelLazy),
    })"
    {{ $attributes->only(['class'])->merge(['class' => 'relative']) }}
    x-on:click.outside="closeDropdown()"
>
    {{-- Hidden input for form submission --}}
    @if ($name)
        <input 
            type="hidden" 
            name="{{ $name }}"
            {{ $attributes->whereStartsWith('x-model') }}
            x-ref="hidden"
            x-bind:value="fullNumber"
        />
    @endif

    {{-- Main input container --}}
    <div @class([
        'isolate relative flex items-stretch w-full disabled:shadow-none transition-colors duration-fast ease-standard',
        $roundedClass,
    ])>
        {{-- Country selector button --}}
        {{-- The country list grows out of this button, not out of the whole field --}}
        <button
            type="button"
            x-on:click="toggleDropdown()"
            :disabled="isDisabled"
            data-menu-trigger
            @class([
                'flex items-center gap-1.5 px-3 border border-r-0 bg-surface',
                'hover:bg-hover transition-colors duration-fast ease-standard',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-0',
                'disabled:opacity-50 disabled:cursor-not-allowed disabled:bg-neutral-50 dark:disabled:bg-neutral-900/60',
                $inputColors['border'] => !$invalid,
                $inputColors['focus'] => !$invalid,
                $inputColors['invalid'] => $invalid,
                $roundedClass,
                'rounded-r-none',
            ])
        >
            @if($showFlags)
                <span 
                    class="text-lg leading-none"
                    x-text="selectedCountry?.flag ?? '🏳️'"
                ></span>
            @endif
            
            @if($showDialCode)
                <span 
                    class="text-sm font-medium text-neutral-700 dark:text-neutral-300 whitespace-nowrap"
                    x-text="selectedCountry ? '+' + selectedCountry.dialCode : ''"
                ></span>
            @endif
            
            <svg class="w-4 h-4 text-neutral-400 transition-transform duration-fast ease-standard" :class="{ 'rotate-180': open }" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/>
            </svg>
        </button>

        {{-- Phone number input --}}
        <input
            type="tel"
            x-ref="phoneInput"
            x-model="nationalNumber"
            x-on:input="handleInput($event)"
            x-on:blur="handleBlur()"
            x-on:keydown.enter.prevent
            :disabled="isDisabled"
            @if ($placeholder === null) :placeholder="placeholder" @endif
            inputmode="tel"
            autocomplete="tel"
            @class([
                'z-10',
                'flex-1 inline-block border w-full text-fg disabled:text-fg-muted',
                'placeholder-neutral-400 disabled:placeholder-neutral-400/70',
                'dark:placeholder-neutral-500 dark:disabled:placeholder-neutral-600',
                'bg-surface disabled:bg-neutral-50 dark:disabled:bg-neutral-900/60',
                'disabled:cursor-not-allowed transition-colors duration-fast ease-standard',
                $shadowClass,
                'disabled:shadow-none',
                'focus:ring-offset-0 focus:outline-none',
                $inputColors['border'] => !$invalid,
                $inputColors['focus'] => !$invalid,
                $inputColors['invalid'] => $invalid,
                $sizeClasses,
                $roundedClass,
                'rounded-l-none',
            ])
            {{ $attributes->whereDoesntStartWith(['wire:model', 'x-model'])->except('class') }}
            placeholder="{{ $placeholder ?? __('Phone number') }}"
        />
    </div>

    {{-- Validation message --}}
    <div 
        x-show="validationMessage && touched"
        x-transition:enter="transition ease-enter duration-standard"
        x-transition:enter-start="opacity-0 -translate-y-1"
        x-transition:enter-end="opacity-100 translate-y-0"
        class="mt-1 text-xs"
        :class="isValid ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'"
    >
        <span x-text="validationMessage"></span>
    </div>

    {{-- Country dropdown --}}
    <div
        x-show="open"
        data-side="bottom"
        data-align="start"
        x-transition:enter="nk-menu-motion"
        x-transition:enter-start="nk-menu-from"
        x-transition:enter-end="nk-menu-to"
        x-transition:leave="nk-menu-leaving"
        x-transition:leave-start="nk-menu-to"
        x-transition:leave-end="nk-menu-out"
        x-cloak
        @class([
            'nk-menu-motion absolute z-50 mt-1 w-72 max-h-80 overflow-hidden bg-surface border border-edge',
            $popupRoundedClass,
            $popupShadowClass,
        ])
    >
        {{-- Search input --}}
        @if($searchable)
            <div class="p-2 border-b border-separator">
                <input
                    type="text"
                    x-ref="searchInput"
                    x-model="search"
                    x-on:input="focusedIndex = 0"
                    x-on:keydown.escape="closeDropdown()"
                    x-on:keydown.arrow-down.prevent="focusNext()"
                    x-on:keydown.arrow-up.prevent="focusPrev()"
                    x-on:keydown.enter.prevent="selectFocused()"
                    @class([
                        'w-full px-3 py-2 text-sm bg-surface-inset border border-edge focus:outline-none focus:ring-2 focus:ring-primary-500 text-fg placeholder-neutral-400 dark:placeholder-neutral-500',
                        PackResolver::rounded(neura_config('input', 'rounded')),
                    ])
                    placeholder="{{ $searchPlaceholder ?? __('Search countries...') }}"
                />
            </div>
        @endif

        {{-- Country list --}}
        <div class="overflow-y-auto max-h-60" x-ref="countryList">
            {{-- Preferred countries --}}
            <template x-if="preferredCountriesList.length > 0 && !searching">
                <div>
                    <template x-for="country in preferredCountriesList" :key="'pref-' + country.code">
                        <button
                            type="button"
                            x-on:click="selectCountry(country)"
                            x-on:mouseenter="focusedIndex = getCountryIndex(country.code)"
                            :class="{
                                'bg-primary-50 dark:bg-primary-950': focusedIndex === getCountryIndex(country.code),
                                'bg-primary-100 dark:bg-primary-900': selectedCountry?.code === country.code
                            }"
                            class="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-hover transition-colors duration-fast ease-standard"
                        >
                            <span class="text-lg" x-text="country.flag"></span>
                            <span class="flex-1 text-sm text-fg" x-text="country.name"></span>
                            <span class="text-sm text-fg-muted" x-text="'+' + country.dialCode"></span>
                        </button>
                    </template>
                    <div class="border-b border-separator my-1"></div>
                </div>
            </template>

            {{-- All countries (filtered) --}}
            <template x-for="(country, index) in filteredCountries" :key="country.code">
                <button
                    type="button"
                    x-on:click="selectCountry(country)"
                    x-on:mouseenter="focusedIndex = index + (searching ? 0 : preferredCountriesList.length)"
                    :class="{
                        'bg-primary-50 dark:bg-primary-950': focusedIndex === index + (searching ? 0 : preferredCountriesList.length),
                        'bg-primary-100 dark:bg-primary-900': selectedCountry?.code === country.code
                    }"
                    class="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-hover transition-colors duration-fast ease-standard"
                >
                    <span class="text-lg" x-text="country.flag"></span>
                    <span class="flex-1 text-sm text-fg" x-text="country.name"></span>
                    <span class="text-sm text-fg-muted" x-text="'+' + country.dialCode"></span>
                </button>
            </template>

            {{-- No results --}}
            <div
                x-show="filteredCountries.length === 0"
                class="px-3 py-4 text-center text-sm text-fg-muted"
            >
                {{ __('No countries found') }}
            </div>
        </div>
    </div>
</div>
