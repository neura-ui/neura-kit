{{-- What a folder and a file of the grid share: selecting, dragging, the star and the "…" button. --}}
@props([
    'colors' => [],
    'selectable' => true,
    'sortable' => true,
    'starrable' => false,
])

@php
    $hoverAction = 'inline-flex size-7 items-center justify-center rounded-lg bg-surface/95 text-fg shadow-sm ring-1 ring-edge transition-opacity opacity-0 group-hover/entry:opacity-100 focus-visible:opacity-100 group-data-[selected]/entry:opacity-100';
@endphp

<li
    :data-entry="entry.id"
    :data-kind="entry.kind"
    :data-selected="isSelected(entry.id) || null"
    :data-focused="focusId === entry.id || null"
    :data-dragging="isDragged(entry.id) || null"
    :data-drop="dropHint(entry.id)"
    :data-pending="entry.id === '__new__' || null"
    :data-cut="isCut(entry.id) || null"
    :aria-selected="isSelected(entry.id).toString()"
    role="option"
    class="nk-fm-card group/entry"
    @if ($sortable)
        :draggable="canSortEntries && !editing"
        x-on:dragstart="onItemDragStart($event, entry)"
        x-on:dragend="onItemDragEnd()"
        {{-- Files of the desktop go on to the file manager's own drop. --}}
        x-on:drop.prevent="drag.active && onItemDrop($event, entry)"
    @endif
    x-on:dragover.prevent="onItemDragOver($event, entry)"
    x-on:dragleave="onItemDragLeave($event, entry)"
    x-on:pointerdown="onPressStart($event, entry)"
    x-on:click="select(entry, $event)"
    x-on:dblclick="open(entry)"
    x-on:contextmenu.prevent.stop="openMenu($event, entry)"
>
    <span class="nk-fm-card-art">
        {{ $slot }}

        @if ($selectable)
            <input
                type="checkbox"
                class="absolute start-1.5 top-1.5 z-10 size-4 rounded border-edge accent-[var(--nk-fm-accent)] transition-opacity"
                :class="isSelected(entry.id) ? '' : 'opacity-0 group-hover/entry:opacity-100 focus:opacity-100'"
                :checked="isSelected(entry.id)"
                x-on:click.stop
                x-on:change="toggle(entry)"
                :aria-label="entry.name"
            />
        @endif

        <span class="absolute end-1.5 top-1.5 z-10 flex gap-1">
            @if ($starrable)
                <button type="button" class="{{ $hoverAction }}" :class="entry.starred && '!opacity-100 text-amber-500'" x-on:click.stop="toggleStar(entry)"
                    :aria-pressed="(!!entry.starred).toString()"
                    :aria-label="(entry.starred ? @js(neura_trans('removeFromFavorites')) : @js(neura_trans('addToFavorites'))) + ' — ' + entry.name">
                    <neura::icon name="star" variant="solid" class="size-4" x-show="entry.starred" />
                    <neura::icon name="star" class="size-4" x-show="!entry.starred" />
                </button>
            @endif
            <button type="button" data-more class="{{ $hoverAction }}" x-on:click.stop="openMenuAt(entry, $el)"
                :aria-label="@js(neura_trans('moreActions')) + ' — ' + entry.name" title="{{ neura_trans('moreActions') }}">
                <neura::icon name="ellipsis-horizontal" class="size-4" />
            </button>
        </span>
    </span>

    <span class="nk-fm-card-caption">{{ $caption }}</span>
</li>
