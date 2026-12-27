{{-- A file's picture, or a sheet drawn after its type. --}}
@props(['sprite' => 'nk-fm'])

<span class="nk-fm-thumb" :data-picture="entry.preview.src ? true : null">
    <template x-if="entry.preview.src">
        <img :src="entry.preview.src" alt="" loading="lazy" decoding="async" draggable="false" />
    </template>
    <template x-if="!entry.preview.src">
        <span class="nk-fm-sheet" aria-hidden="true">
            <svg><use :href="`#{{ $sprite }}-sheet-${entry.kind}`" /></svg>
            <span class="nk-fm-tile-label" x-show="entry.badge" x-text="entry.badge"></span>
        </span>
    </template>
    <template x-if="entry.preview.kind === 'video'">
        <span class="absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <span class="flex size-10 items-center justify-center rounded-full bg-white/90 text-neutral-900 shadow">
                <svg viewBox="0 0 24 24" class="ms-0.5 size-4" fill="currentColor"><path d="M8 5v14l11-7Z" /></svg>
            </span>
        </span>
    </template>
    <span
        class="absolute bottom-1.5 end-1.5 rounded-md bg-black/70 px-1.5 py-0.5 text-mini font-medium tabular-nums text-white"
        x-show="entry.preview.duration"
        x-text="entry.preview.duration"
    ></span>
</span>
