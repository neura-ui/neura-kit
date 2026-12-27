{{-- Spotlight Component - Single Source of Truth Architecture --}}
@php
    use Neura\Kit\Support\PackResolver;

    $spotlightRoundedClass = PackResolver::rounded(neura_config('spotlight', 'rounded'));
    $spotlightShadowClass = PackResolver::shadow(neura_config('spotlight', 'shadow'));
    $spotlightItemRoundedClass = PackResolver::rounded(neura_config('spotlight', 'rounded'));
@endphp
<div
    wire:key="neura-spotlight-manager"
    wire:ignore.self
    x-data="neuraSpotlight({
        isOpen: @entangle('isOpen').live,
        mode: @entangle('mode').live,
        query: @entangle('query').live,
        selectedIndex: @entangle('selectedIndex').live,
        isLoading: @entangle('isLoading').live,
        results: @entangle('results').live,
        aiResponse: @entangle('aiResponse').live,
        config: @js($this->configData),
    })"
    x-on:keydown.escape.window="if (isOpen) $wire.close()"
    x-on:keydown.cmd.k.window.prevent="if (!window.__nkCmdHandled && isModeAvailable('search')) { $dispatch('command-close-all'); $wire.toggle({ mode: 'search' }) } window.__nkCmdHandled=false"
    x-on:keydown.ctrl.k.window.prevent="if (!window.__nkCmdHandled && isModeAvailable('search')) { $dispatch('command-close-all'); $wire.toggle({ mode: 'search' }) } window.__nkCmdHandled=false"
    x-on:keydown.cmd.p.window.prevent="if (!window.__nkCmdHandled && isModeAvailable('command')) { $dispatch('command-close-all'); $wire.toggle({ mode: 'command' }) } window.__nkCmdHandled=false"
    x-on:keydown.ctrl.p.window.prevent="if (!window.__nkCmdHandled && isModeAvailable('command')) { $dispatch('command-close-all'); $wire.toggle({ mode: 'command' }) } window.__nkCmdHandled=false"
    x-on:keydown.cmd.i.window.prevent="if (!window.__nkCmdHandled && isModeAvailable('ai')) { $dispatch('command-close-all'); $wire.toggle({ mode: 'ai' }) } window.__nkCmdHandled=false"
    x-on:keydown.ctrl.i.window.prevent="if (!window.__nkCmdHandled && isModeAvailable('ai')) { $dispatch('command-close-all'); $wire.toggle({ mode: 'ai' }) } window.__nkCmdHandled=false"
    class="spotlight-container antialiased"
>
    {{-- Backdrop --}}
    <div
        x-show="isOpen"
        x-cloak
        x-transition:enter="ease-enter duration-standard"
        x-transition:enter-start="opacity-0"
        x-transition:enter-end="opacity-100"
        x-transition:leave="ease-standard duration-fast"
        x-transition:leave-start="opacity-100"
        x-transition:leave-end="opacity-0"
        @click="$wire.close()"
        class="fixed inset-0 z-[9998] bg-surface-overlay backdrop-blur-sm"
        aria-hidden="true"
    ></div>

    {{-- Panel --}}
    <div
        x-show="isOpen"
        x-cloak
        x-transition:enter="ease-enter duration-standard"
        x-transition:enter-start="opacity-0 scale-95 -translate-y-8"
        x-transition:enter-end="opacity-100 scale-100 translate-y-0"
        x-transition:leave="ease-standard duration-fast"
        x-transition:leave-start="opacity-100 scale-100 translate-y-0"
        x-transition:leave-end="opacity-0 scale-95 -translate-y-8"
        x-trap.inert="isOpen"
        x-hold-page="isOpen"
        class="fixed inset-x-0 top-[10vh] sm:top-[15vh] z-[9999] flex justify-center px-4"
        role="dialog"
        aria-modal="true"
        :aria-label="mode === 'ai' ? @js(__('askAi')) : @js(__('search'))"
    >
        <div
            @click.stop
            @class([
                'w-full max-w-2xl bg-surface-raised backdrop-blur-xl ring-1 ring-edge overflow-hidden',
                $spotlightRoundedClass,
                $spotlightShadowClass,
            ])
        >
            {{-- Header --}}
            <div class="flex items-center gap-3 px-4 py-3 border-b border-separator">
                {{-- Mode Icon --}}
                <div class="relative shrink-0 size-5 text-fg-disabled">
                    <div
                        x-show="isModeAvailable('search') && mode === 'search'"
                        x-transition:enter="transition ease-enter duration-standard"
                        x-transition:enter-start="opacity-0 scale-90"
                        x-transition:enter-end="opacity-100 scale-100"
                        class="absolute inset-0 flex items-center justify-center"
                    >
                        <x-neura::icon name="magnifying-glass" class="size-5" />
                    </div>
                    <div
                        x-show="isModeAvailable('command') && mode === 'command'"
                        x-transition:enter="transition ease-enter duration-standard"
                        x-transition:enter-start="opacity-0 scale-90"
                        x-transition:enter-end="opacity-100 scale-100"
                        class="absolute inset-0 flex items-center justify-center"
                    >
                        <x-neura::icon name="command-line" class="size-5" />
                    </div>
                    <div
                        x-show="isModeAvailable('ai') && mode === 'ai'"
                        x-transition:enter="transition ease-enter duration-standard"
                        x-transition:enter-start="opacity-0 scale-90"
                        x-transition:enter-end="opacity-100 scale-100"
                        class="absolute inset-0 flex items-center justify-center"
                    >
                        <x-neura::icon name="sparkles" class="size-5" />
                    </div>
                </div>

                {{-- Input --}}
                <input
                    x-ref="input"
                    x-model="query"
                    @keydown.down.prevent="moveDown()"
                    @keydown.up.prevent="moveUp()"
                    @keydown.enter.prevent="executeSelected()"
                    @keydown.tab.prevent="$wire.nextMode()"
                    type="text"
                    class="flex-1 py-1 bg-transparent text-fg placeholder:text-fg-muted outline-none text-sm"
                    :placeholder="getPlaceholder()"
                    autocomplete="off"
                    autocorrect="off"
                    autocapitalize="off"
                    spellcheck="false"
                >

                {{-- Loading --}}
                <div x-show="isLoading" x-transition class="shrink-0">
                    <x-neura::spinner size="sm" variant="ring" color="primary" />
                </div>

                {{-- Mode Tabs + ESC --}}
                <div
                    x-show="getAvailableModes().length > 1"
                    x-cloak
                    class="max-sm:hidden inline-flex items-center shrink-0 gap-1.5 h-8"
                >
                    <div
                        class="h-full inline-flex items-stretch gap-0.5 p-0.5 bg-surface-inset border border-edge rounded-md"
                        role="tablist"
                        aria-label="{{ __('switchMode') }}"
                    >
                        <template x-for="m in getAvailableModes()" :key="m.value">
                            <button
                                type="button"
                                role="tab"
                                @click.stop="$wire.setMode(m.value)"
                                :aria-selected="mode === m.value"
                                :class="mode === m.value
                                    ? 'bg-active text-fg shadow-sm'
                                    : 'text-fg-muted hover:text-fg'"
                                class="inline-flex items-center gap-1.5 px-2.5 text-xs font-medium rounded-[5px] transition-colors duration-fast ease-standard"
                                :title="m.label + ' (' + m.shortcut + ')'"
                            >
                                <span x-html="getIconSvg(m.icon)" class="size-3 shrink-0"></span>
                                <span x-text="m.label"></span>
                            </button>
                        </template>
                    </div>

                    <button
                        type="button"
                        @click.stop="$wire.close()"
                        class="inline-flex h-full items-center justify-center min-w-8 px-2.5 border border-edge bg-surface-inset rounded-md text-micro font-semibold tracking-wide text-fg-muted uppercase transition-colors hover:bg-hover hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/25"
                        aria-label="{{ __('close') }}"
                        title="{{ __('close') }}"
                    >
                        ESC
                    </button>
                </div>

                {{-- Close (mobile) --}}
                <button
                    type="button"
                    @click.stop="$wire.close()"
                    class="sm:hidden shrink-0 p-1.5 text-fg-muted hover:text-fg hover:bg-hover rounded-lg transition-colors"
                    aria-label="{{ __('close') }}"
                >
                    <x-neura::icon name="x-mark" class="size-5" />
                </button>
            </div>

            {{-- Body: Search/Command results + AI share one cell for a clean crossfade --}}
            <div class="relative grid">
                {{-- Results (Search & Command modes) --}}
                <div
                    x-show="mode !== 'ai'"
                    x-transition:enter="transition ease-enter duration-standard"
                    x-transition:enter-start="opacity-0"
                    x-transition:enter-end="opacity-100"
                    x-transition:leave="transition ease-standard duration-fast"
                    x-transition:leave-start="opacity-100"
                    x-transition:leave-end="opacity-0"
                    class="col-start-1 row-start-1 max-h-[50vh] overflow-y-auto overscroll-contain"
                >
                    {{-- Empty State --}}
                    <div
                        x-show="query.length > 0 && results.length === 0 && !isLoading"
                        class="py-12 text-center"
                    >
                        <div class="mx-auto size-12 rounded-full bg-surface-inset flex items-center justify-center mb-3">
                            <x-neura::icon name="magnifying-glass" class="size-5 text-neutral-400" />
                        </div>
                        <p class="text-sm text-fg-secondary">
                            {{ __('noResultsFor') }} "<span x-text="query" class="font-medium text-fg"></span>"
                        </p>
                        <p class="text-xs text-fg-disabled mt-1">
                            {{ __('tryDifferentSearch') }}
                        </p>
                    </div>

                    {{-- Initial State (Command mode) --}}
                    <div
                        x-show="mode === 'command' && query.length === 0 && results.length === 0 && !isLoading"
                        class="py-8 text-center"
                    >
                        <p class="text-sm text-fg-muted">{{ __('typeToSearchCommands') }}</p>
                    </div>

                    {{-- Results List --}}
                    <ul
                        x-ref="resultsList"
                        x-show="results.length > 0"
                        class="py-2"
                        role="listbox"
                    >
                        <template x-for="(result, index) in results" :key="result.id">
                            <li
                                @click.stop="$wire.handleResult(result)"
                                @mouseenter="selectResult(index)"
                                @class([
                                    'flex items-center gap-3 mx-2 px-3 py-2.5 cursor-pointer transition-colors group',
                                    $spotlightItemRoundedClass,
                                ])
                                :class="selectedIndex === index
                                    ? 'bg-primary-50 dark:bg-primary-500/10'
                                    : 'hover:bg-hover'"
                                role="option"
                                :aria-selected="selectedIndex === index"
                            >
                                {{-- Icon --}}
                                <div
                                    :class="selectedIndex === index
                                        ? 'bg-primary-100 dark:bg-primary-500/20 text-primary-600 dark:text-primary-400'
                                        : 'bg-surface-inset text-fg-muted group-hover:bg-hover'"
                                    @class([
                                        'shrink-0 size-9 flex items-center justify-center transition-colors',
                                        $spotlightItemRoundedClass,
                                    ])
                                >
                                    <template x-if="result.icon">
                                        <span x-html="getIconSvg(result.icon)" class="size-4"></span>
                                    </template>
                                    <template x-if="!result.icon">
                                        <x-neura::icon name="arrow-right" class="size-4" />
                                    </template>
                                </div>

                                {{-- Content --}}
                                <div class="flex-1 min-w-0">
                                    <div class="flex items-center gap-2">
                                        <span
                                            x-text="result.title"
                                            :class="selectedIndex === index
                                                ? 'text-primary-700 dark:text-primary-300'
                                                : 'text-fg'"
                                            class="text-sm font-medium truncate"
                                        ></span>
                                        <span
                                            x-show="result.badge"
                                            x-text="result.badge"
                                            class="shrink-0 px-1.5 py-0.5 text-micro font-medium rounded bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300"
                                        ></span>
                                    </div>
                                    <p
                                        x-show="result.description"
                                        x-text="result.description"
                                        class="text-xs text-fg-muted truncate mt-0.5"
                                    ></p>
                                </div>

                                {{-- Shortcut & Enter --}}
                                <div class="shrink-0 flex items-center gap-2">
                                    <kbd
                                        x-show="result.shortcut"
                                        x-text="result.shortcut"
                                        class="hidden sm:inline-flex px-1.5 py-0.5 text-micro font-medium text-fg-disabled bg-surface-inset rounded"
                                    ></kbd>
                                    <kbd
                                        x-show="selectedIndex === index"
                                        x-transition
                                        class="inline-flex px-1.5 py-0.5 text-micro font-medium text-primary-600 dark:text-primary-400 bg-primary-100 dark:bg-primary-900/30 rounded"
                                    >↵</kbd>
                                </div>
                            </li>
                        </template>
                    </ul>
                </div>

                {{-- AI Response Area --}}
                <div
                    x-show="isModeAvailable('ai') && mode === 'ai'"
                    x-transition:enter="transition ease-enter duration-standard"
                    x-transition:enter-start="opacity-0"
                    x-transition:enter-end="opacity-100"
                    x-transition:leave="transition ease-standard duration-fast"
                    x-transition:leave-start="opacity-100"
                    x-transition:leave-end="opacity-0"
                    class="col-start-1 row-start-1 max-h-[50vh] overflow-y-auto overscroll-contain"
                >
                    @if($this->aiViewName())
                        {{-- Custom AI View --}}
                        @include($this->aiViewName(), [
                            'aiResponse' => $aiResponse,
                            'isLoading' => $isLoading,
                            'query' => $query,
                        ])
                    @else
                        {{-- Default AI View --}}
                        @include('neura-kit::neura.spotlight-manager.ai-response', [
                            'aiResponse' => $aiResponse,
                            'isLoading' => $isLoading,
                            'query' => $query,
                        ])
                    @endif
                </div>
            </div>

            {{-- Footer --}}
            <div class="flex items-center justify-between px-4 py-2 border-t border-separator bg-surface-inset">
                <div class="flex items-center gap-4 text-mini text-fg-muted">
                    <span class="hidden sm:flex items-center gap-1.5">
                        <kbd class="inline-flex items-center justify-center size-5 bg-surface-inset border border-edge rounded text-micro font-medium shadow-sm">↑</kbd>
                        <kbd class="inline-flex items-center justify-center size-5 bg-surface-inset border border-edge rounded text-micro font-medium shadow-sm">↓</kbd>
                        <span class="ml-0.5">{{ __('navigate') }}</span>
                    </span>
                    <span class="hidden sm:flex items-center gap-1.5">
                        <kbd class="inline-flex items-center justify-center px-1.5 h-5 bg-surface-inset border border-edge rounded text-micro font-medium shadow-sm">↵</kbd>
                        <span class="ml-0.5">{{ __('select') }}</span>
                    </span>
                    <template x-if="getAvailableModes().length > 1">
                        <span class="hidden sm:flex items-center gap-1.5">
                            <kbd class="inline-flex items-center justify-center px-1.5 h-5 bg-surface-inset border border-edge rounded text-micro font-medium shadow-sm">Tab</kbd>
                            <span class="ml-0.5">{{ __('switchMode') }}</span>
                        </span>
                    </template>
                </div>
                
                {{-- Mobile Mode Switcher - Only show if more than 1 mode available --}}
                <template x-if="getAvailableModes().length > 1">
                    <div class="flex sm:hidden items-center gap-1">
                        <template x-for="m in getAvailableModes()" :key="m.value">
                            <button
                                type="button"
                                @click.stop="$wire.setMode(m.value)"
                                :class="mode === m.value ? 'bg-active' : ''"
                                class="p-2 rounded-lg transition-colors"
                            >
                                <span x-html="getIconSvg(m.icon)" class="size-4 text-fg-muted"></span>
                            </button>
                        </template>
                    </div>
                </template>

                <div class="hidden sm:block text-mini text-fg-disabled font-medium">
                    NeuraKit Spotlight
                </div>
            </div>
        </div>
    </div>
</div>
