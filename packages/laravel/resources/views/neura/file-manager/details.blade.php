{{-- Side panel describing the focused entry. --}}
@props([
    'sizes' => [],
    'colors' => [],
    'sprite' => 'nk-fm',
    'downloadable' => true,
])

<aside
    x-show="detailsOpen"
    x-cloak
    class="hidden shrink-0 flex-col border-s border-edge bg-surface-raised/40 lg:flex {{ $sizes['panel'] }}"
    aria-label="{{ neura_trans('details') }}"
>
    <div class="flex shrink-0 box-content items-center justify-between border-b border-edge ps-4 pe-2 {{ $sizes['headHeight'] }}">
        <p class="{{ $sizes['meta'] }} font-medium text-fg">
            {{ neura_trans('details') }}
        </p>
        <button
            type="button"
            class="inline-flex size-6 items-center justify-center rounded-md text-fg-muted transition-colors hover:bg-active hover:text-fg"
            x-on:click="detailsOpen = false"
            :aria-label="@js(neura_trans('close'))"
        >
            <neura::icon name="x-mark" class="size-3.5" />
        </button>
    </div>

    <div class="min-h-0 flex-1 overflow-y-auto p-3">
        <template x-if="!detailed">
            <p class="{{ $sizes['meta'] }} py-8 text-center text-fg-muted">
                {{ neura_trans('selectItemForDetails') }}
            </p>
        </template>

        <template x-for="entry in (detailed ? [detailed] : [])" :key="entry.id">
            <div class="flex flex-col gap-4">
                <div class="nk-fm-details-art" :data-kind="entry.kind">
                    <template x-if="entry.isFolder"><neura::file-manager.folder :$sprite /></template>
                    <template x-if="!entry.isFolder"><neura::file-manager.thumb :$sprite /></template>
                </div>

                <div class="flex flex-col gap-0.5 px-1">
                    <p class="break-words {{ $sizes['label'] }} font-semibold text-fg" x-text="entry.name"></p>
                    <p class="{{ $sizes['meta'] }} text-fg-muted" x-text="entry.typeLabel + ' · ' + entry.sizeLabel"></p>
                </div>

                <dl class="divide-y divide-edge border-y border-edge px-1">
                    <div class="flex items-baseline justify-between gap-4 py-2">
                        <dt class="{{ $sizes['meta'] }} shrink-0 text-fg-muted">{{ neura_trans('modified') }}</dt>
                        <dd class="{{ $sizes['meta'] }} min-w-0 text-end text-fg" x-text="entry.modifiedTitle || entry.modifiedLabel"></dd>
                    </div>
                    <div class="flex items-baseline justify-between gap-4 py-2">
                        <dt class="{{ $sizes['meta'] }} shrink-0 text-fg-muted">{{ neura_trans('path') }}</dt>
                        <dd class="{{ $sizes['meta'] }} min-w-0 break-words text-end text-fg" x-text="trail.map((crumb) => crumb.name).join(' / ')"></dd>
                    </div>
                </dl>

                <div class="flex gap-2">
                    <button
                        type="button"
                        class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-edge bg-surface px-2 py-2 {{ $sizes['meta'] }} font-medium text-fg-secondary transition-colors hover:bg-hover hover:text-fg"
                        x-on:click="open(entry)"
                    >
                        <neura::icon name="folder-open" class="size-3.5" x-show="entry.isFolder" />
                        <neura::icon name="eye" class="size-3.5" x-show="!entry.isFolder" />
                        {{ neura_trans('open') }}
                    </button>

                    @if ($downloadable)
                        <button
                            type="button"
                            class="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-edge bg-surface px-2 py-2 {{ $sizes['meta'] }} font-medium text-fg-secondary transition-colors hover:bg-hover hover:text-fg"
                            x-show="!entry.isFolder"
                            x-on:click="action('download', entry)"
                        >
                            <neura::icon name="arrow-down-tray" class="size-3.5" />
                            {{ neura_trans('download') }}
                        </button>
                    @endif
                </div>
            </div>
        </template>
    </div>
</aside>
