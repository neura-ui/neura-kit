{{-- A folder, its first files showing out of it. --}}
@props(['sprite' => 'nk-fm'])

<span class="nk-fm-folder" aria-hidden="true">
    <svg class="nk-fm-folder-back"><use href="#{{ $sprite }}-folder-back" /></svg>
    <template x-for="(file, index) in entry.peek" :key="index">
        <span class="nk-fm-peek" :data-kind="file.kind" :data-at="index">
            <template x-if="file.src"><img :src="file.src" alt="" loading="lazy" decoding="async" draggable="false" /></template>
            <template x-if="!file.src"><svg><use :href="`#{{ $sprite }}-sheet-${file.kind}`" /></svg></template>
        </span>
    </template>
    <span class="nk-fm-folder-front"></span>
</span>
