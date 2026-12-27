{{-- What an entry of the list is, drawn small as the grid draws it: a folder, its picture, or a sheet with its type on it. --}}
@props([
    'sizes' => [],
    'sprite' => 'nk-fm',
])

<span class="nk-fm-mark {{ $sizes['mark'] }}" aria-hidden="true">
    <template x-if="entry.isFolder">
        <span class="nk-fm-folder">
            <svg class="nk-fm-folder-back"><use href="#{{ $sprite }}-folder-back" /></svg>
            {{-- Paper shows out of a folder that holds something. --}}
            <span class="nk-fm-peek" x-show="entry.peek.length > 0"></span>
            <span class="nk-fm-folder-front"></span>
        </span>
    </template>
    <template x-if="!entry.isFolder && entry.preview.src">
        <span class="nk-fm-mark-picture">
            <img :src="entry.preview.src" alt="" loading="lazy" decoding="async" draggable="false" />
            <svg viewBox="0 0 24 24" fill="currentColor" x-show="entry.preview.kind === 'video'"><path d="M8 5v14l11-7Z" /></svg>
        </span>
    </template>
    <template x-if="!entry.isFolder && !entry.preview.src">
        <span class="nk-fm-sheet">
            <svg><use href="#{{ $sprite }}-sheet-blank" /></svg>
            <svg class="nk-fm-mark-icon" x-show="!entry.badge"><use :href="`#{{ $sprite }}-${icon(entry)}`" /></svg>
            <span class="nk-fm-mark-label" x-show="entry.badge" x-text="entry.badge"></span>
        </span>
    </template>
</span>
