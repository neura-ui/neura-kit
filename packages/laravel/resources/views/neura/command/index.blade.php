@props([
    'commands' => [],
    'placeholder' => neura_trans('search'),
    'shortcuts' => ['k'],
    'showResultsWithoutInput' => true,
])

@php
    use Illuminate\Support\Facades\Blade;
    use Neura\Kit\Support\PackResolver;

    $commandRoundedClass = PackResolver::rounded(neura_config('command', 'rounded'));
    $commandShadowClass = PackResolver::shadow(neura_config('command', 'shadow'));
    $commandItemRoundedClass = PackResolver::rounded(neura_config('command', 'rounded'));

    $iconCache = [];

    $commands = collect(neura_list($commands))->map(function ($command) use (&$iconCache) {
        $id = $command['id'] ?? neura_id('command', $command['name'] ?? '');
        $icon = $command['icon'] ?? null;

        if ($icon && ! isset($iconCache[$icon])) {
            try {
                $iconCache[$icon] = Blade::render(
                    '<neura::icon name="' . e($icon) . '" class="size-4 shrink-0"></neura::icon>'
                );
            } catch (\Throwable) {
                $iconCache[$icon] = '';
            }
        }

        return [
            'id'          => $id,
            'name'        => (string) ($command['name'] ?? ''),
            'description' => (string) ($command['description'] ?? ''),
            'iconHtml'    => $icon ? $iconCache[$icon] : '',
            'shortcut'    => $command['shortcut'] ?? null,
            'action'      => $command['action'] ?? null,
            'synonyms'    => array_values((array) ($command['synonyms'] ?? [])),
            'href'        => $command['href'] ?? null,
            'navigate'    => (bool) ($command['navigate'] ?? false),
            'wireClick'   => $command['wireClick'] ?? null,
        ];
    })->values()->toArray();

    $shortcutBindings = collect(neura_plain($shortcuts))->map(
        fn ($key) => "@keydown.window.prevent.cmd.$key=\"toggleByKey(\$event)\" @keydown.window.prevent.ctrl.$key=\"toggleByKey(\$event)\""
    )->implode(' ');
@endphp

<div x-data="CommandSpotlight({
        placeholder: @js($placeholder),
        commands: @js($commands),
        showResultsWithoutInput: {{ $showResultsWithoutInput ? 'true' : 'false' }},
    })"
    x-show="isOpen"
    x-cloak
    {!! $shortcutBindings !!}
    @toggle-command.window="toggleOpen()"
    @command-close-all.window="close()"
    {{ $attributes->merge(['class' => 'fixed inset-0 z-9999 flex items-start justify-center px-4 pt-20 sm:pt-28']) }}>
    <div x-show="isOpen" x-transition.opacity class="absolute inset-0 bg-surface-overlay backdrop-blur-sm" @click="close()"></div>

    <div
        x-show="isOpen"
        data-side="bottom"
        data-align="center"
        x-transition:enter="nk-menu-motion"
        x-transition:enter-start="nk-menu-from"
        x-transition:enter-end="nk-menu-to"
        x-transition:leave="nk-menu-leaving"
        x-transition:leave-start="nk-menu-to"
        x-transition:leave-end="nk-menu-out"
        @class([
            'nk-menu-motion',
            'relative w-full max-w-[640px] overflow-hidden bg-surface-raised backdrop-blur-xl border border-edge',
            $commandRoundedClass,
            $commandShadowClass,
        ])>
        <div class="px-4 py-3 border-b border-separator">
            <neura::input
                bindScopeToParent
                x-ref="input"
                x-model="input"
                autocomplete="off"
                leftIcon="magnifying-glass"
                x-bind:placeholder="inputPlaceholder"
                @keydown.enter.prevent.stop="go()"
                @keydown.arrow-up.prevent="selectUp()"
                @keydown.arrow-down.prevent="selectDown()"
                class="border-0! shadow-none! bg-transparent! px-0 py-0 h-auto! focus:ring-0!"/>
        </div>

        <div x-ref="list" x-show="filteredItems().length" class="max-h-96 overflow-y-auto py-2 px-1">
            <template x-for="(item, i) in filteredItems()" :key="item[0].item.id">
                <button
                    type="button"
                    @click="go(item[0].item.id)"
                    @mousemove="activeIndex = i"
                    @class([
                        'w-full flex items-center gap-3 px-4 py-2.5 mb-1 text-left text-sm transition',
                        $commandItemRoundedClass,
                    ])
                    :class="{
                        'bg-active': activeIndex === i,
                        'hover:bg-hover': activeIndex !== i
                    }">
                    <template x-if="item[0].item.iconHtml">
                        <span
                            class="text-fg-muted"
                            x-html="item[0].item.iconHtml"
                        ></span>
                    </template>

                    <div class="flex-1 min-w-0">
                        <neura::text size="sm" class="font-medium truncate" x-text="item[0].item.name"></neura::text>
                        <neura::description class="truncate" x-text="item[0].item.description"></neura::description>
                    </div>

                    <template x-if="item[0].item.shortcut">
                        <div class="flex gap-1 ml-auto">
                            <template x-for="key in item[0].item.shortcut.split('+')">
                                <neura::kbd size="md" x-text="key.trim()"></neura::kbd>
                            </template>
                        </div>
                    </template>
                </button>
            </template>
        </div>

        <div x-show="!filteredItems().length && input.trim().length" class="px-4 py-12 text-center">
            <neura::text class="text-sm text-fg-muted">
                {{ __('No results found') }}
            </neura::text>
        </div>
    </div>
</div>
