{{-- The card that follows the pointer while files are dragged, saying where they would go. --}}
@props(['sprite' => 'nk-fm'])

<div class="nk-fm-carried" x-ref="carried" popover="manual" aria-hidden="true">
    <div class="nk-fm-carried-card" :data-count="carried ? Math.min(carried.count, 3) : null">
        <template x-for="entry in (carried ? [carried.entry] : [])" :key="entry.id">
            <span class="contents" :data-kind="entry.kind">
                <neura::file-manager.mark :sizes="['mark' => 'size-8']" :$sprite />
                <span class="min-w-0 truncate" x-text="entry.name"></span>
            </span>
        </template>
        <span class="nk-fm-carried-count" x-show="carried?.count > 1" x-text="carried?.count"></span>
    </div>
    <div class="nk-fm-carried-place" x-show="dropLabel" x-text="dropLabel"></div>
</div>
