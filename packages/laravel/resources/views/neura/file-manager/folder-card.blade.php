{{-- A folder in the grid, its first files showing out of it. Rendered inside `<template x-for="entry in folderEntries">`. --}}
@props([
    'sizes' => [],
    'colors' => [],
    'sprite' => 'nk-fm',
    'selectable' => true,
    'sortable' => true,
    'starrable' => false,
])

<neura::file-manager.card :$colors :$selectable :$sortable :$starrable>
    <neura::file-manager.folder :$sprite />

    <x-slot:caption>
        <neura::file-manager.name-field />
        <span class="block w-full truncate {{ $sizes['label'] }} font-medium {{ $colors['name'] }}" x-show="!isEditing(entry.id)" x-text="entry.name" :title="entry.name"></span>
        <span class="block truncate {{ $sizes['meta'] }} text-fg-muted" x-text="entry.sizeLabel"></span>
    </x-slot:caption>
</neura::file-manager.card>
