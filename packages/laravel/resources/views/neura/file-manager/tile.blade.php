{{-- A file in the grid: its picture, or a sheet drawn after its type. Rendered inside `<template x-for="entry in fileEntries">`. --}}
@props([
    'sizes' => [],
    'colors' => [],
    'sprite' => 'nk-fm',
    'selectable' => true,
    'sortable' => true,
    'starrable' => false,
])

<neura::file-manager.card :$colors :$selectable :$sortable :$starrable>
    <neura::file-manager.thumb :$sprite />

    <x-slot:caption>
        <neura::file-manager.name-field />
        <span class="block w-full truncate {{ $sizes['label'] }} font-medium {{ $colors['name'] }}" x-show="!isEditing(entry.id)" x-text="entry.name" :title="entry.name"></span>
        <span class="block truncate {{ $sizes['meta'] }} text-fg-muted" :title="entry.modifiedTitle" x-text="entry.sizeLabel + ' · ' + entry.modifiedLabel"></span>
    </x-slot:caption>
</neura::file-manager.card>
