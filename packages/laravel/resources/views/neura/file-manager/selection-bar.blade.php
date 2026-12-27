{{-- The selection's actions, floating at the foot of the files; icons alone where they are narrow. --}}
@props([
    'sizes' => [],
    'sprite' => 'nk-fm',
    'downloadable' => true,
    'deletable' => true,
    'renamable' => true,
])

@php
    $button = 'inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-ui font-medium transition-colors hover:bg-surface/10';
@endphp

<div
    data-fm-selection-bar
    role="toolbar"
    aria-label="{{ neura_trans('selectionActions') }}"
    class="nk-fm-selection-bar"
    x-show="selected.length > 0 && !touchSelect"
    x-cloak
    x-on:click.stop
    x-on:mousedown.stop
>
    <span class="me-1 whitespace-nowrap ps-2 text-ui font-medium">
        <span x-text="selected.length"></span> {{ neura_trans('selected') }}<span class="font-normal opacity-70" x-show="selectionSize !== '0 B'"> · <span x-text="selectionSize"></span></span>
    </span>

    @if ($downloadable)
        <button type="button" class="{{ $button }}" x-on:click="action('download')" aria-label="{{ neura_trans('download') }}" title="{{ neura_trans('download') }}">
            <neura::icon name="arrow-down-tray" class="size-4" />
            <span class="hidden @[36rem]/files:inline">{{ neura_trans('download') }}</span>
        </button>
    @endif

    <button type="button" class="{{ $button }}" x-on:click="movePicker = true" aria-label="{{ neura_trans('move') }}" title="{{ neura_trans('move') }}" :aria-expanded="movePicker.toString()">
        <neura::icon name="folder-arrow-down" class="size-4" />
        <span class="hidden @[36rem]/files:inline">{{ neura_trans('move') }}</span>
    </button>
    <neura::file-manager.move-picker :$sprite />

    @if ($renamable)
        <button type="button" class="{{ $button }}" x-show="selected.length === 1" x-on:click="startRename(selectedEntries[0])" aria-label="{{ neura_trans('rename') }}" title="{{ neura_trans('rename') }}">
            <neura::icon name="pencil-square" class="size-4" />
            <span class="hidden @[36rem]/files:inline">{{ neura_trans('rename') }}</span>
        </button>
    @endif

    @if ($deletable)
        <button type="button" class="{{ $button }} text-red-300 hover:text-red-200 dark:text-red-600 dark:hover:text-red-700" x-on:click="action('delete')" aria-label="{{ neura_trans('delete') }}" title="{{ neura_trans('delete') }}">
            <neura::icon name="trash" class="size-4" />
            <span class="hidden @[36rem]/files:inline">{{ neura_trans('delete') }}</span>
        </button>
    @endif

    <span class="mx-0.5 h-5 w-px bg-surface/20" aria-hidden="true"></span>
    <button type="button" class="inline-flex size-8 items-center justify-center rounded-lg text-surface/70 transition-colors hover:bg-surface/10 hover:text-surface" x-on:click="clearSelection()" aria-label="{{ neura_trans('clearSelection') }}">
        <neura::icon name="x-mark" class="size-4" />
    </button>
</div>
