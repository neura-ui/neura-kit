{{-- Side panel: the app's shortcuts (Recent, Starred…) and the folder tree. --}}
@props([
    'sizes' => [],
    'shortcuts' => [],
    'sprite' => 'nk-fm',
    'sortable' => true,
])

@php
    // The first button is the top of the files: it takes what is dropped on it.
    $takes = $sortable ? new Illuminate\View\ComponentAttributeBag([
        ':data-drop' => '(drag.crumb === null && atHome) || null',
        'x-on:dragover' => 'atHome && onCrumbDragOver($event, null)',
        'x-on:dragleave' => 'atHome && onCrumbDragLeave(null)',
        'x-on:drop' => 'atHome && onCrumbDrop($event, null)',
    ]) : null;
@endphp

<aside
    data-fm-sidebar
    class="nk-fm-sidebar flex shrink-0 flex-col gap-0.5 overflow-y-auto border-e border-edge bg-surface-raised/50 p-2 {{ $sizes['sidebar'] }}"
    :data-open="sidebarOpen || null"
    aria-label="{{ neura_trans('foldersTree') }}"
    x-on:keydown.escape.stop="sidebarOpen = false"
>
    @forelse ($shortcuts as $index => $shortcut)
        <button
            type="button"
            class="nk-fm-side-item"
            :aria-current="activeShortcut === @js((string) $shortcut['id']) && !(atHome && path.length > 0) ? 'page' : null"
            x-on:click="pickShortcut(@js((string) $shortcut['id']))"
            {{ $index === 0 ? $takes : '' }}
        >
            <neura::icon :name="$shortcut['icon'] ?? ($index === 0 ? 'home' : 'folder')" class="size-4 shrink-0" />
            <span class="truncate">{{ $shortcut['label'] ?? $shortcut['id'] }}</span>
        </button>
    @empty
        <button type="button" class="nk-fm-side-item" :aria-current="path.length === 0 ? 'page' : null" x-on:click="goTo(null); sidebarOpen = false" {{ $takes }}>
            <neura::icon name="home" class="size-4 shrink-0" />
            <span class="truncate">{{ neura_trans('home') }}</span>
        </button>
    @endforelse

    <p class="mx-2.5 mb-1 mt-5 text-mini font-semibold uppercase tracking-wide text-fg-muted" x-show="treeRows.length > 0">{{ neura_trans('folders') }}</p>

    <ul role="tree" aria-label="{{ neura_trans('foldersTree') }}" class="flex flex-col gap-px">
        <template x-for="row in treeRows" :key="row.path.join('/')">
            <li
                role="treeitem"
                :aria-expanded="row.hasChildren ? row.expanded.toString() : null"
                :aria-selected="isOpenFolder(row).toString()"
                class="nk-fm-tree-row"
                :data-current="isOpenFolder(row) || null"
                :data-drop="treeDrop === row.id || null"
                :style="{ '--nk-fm-depth': row.depth }"
                x-on:dragover="onTreeDragOver($event, row)"
                x-on:dragleave="treeDrop === row.id && (treeDrop = null)"
                x-on:drop.prevent="if (drag.active) { $event.stopPropagation(); onTreeDrop($event, row) }"
            >
                <button
                    type="button"
                    class="inline-flex size-5 shrink-0 items-center justify-center rounded text-fg-muted hover:text-fg"
                    :class="row.hasChildren ? '' : 'invisible'"
                    x-on:click.stop="toggleFolder(row.id)"
                    :aria-label="row.expanded ? @js(neura_trans('collapse')) : @js(neura_trans('expand'))"
                >
                    <span class="inline-flex transition-transform" :class="row.expanded && 'rotate-90'">
                        <neura::icon name="chevron-right" class="size-3.5" />
                    </span>
                </button>
                <button type="button" class="flex min-w-0 flex-1 items-center gap-2 text-start" x-on:click="openFolder(row.path)">
                    <span class="nk-fm-mark size-5" aria-hidden="true">
                        <span class="nk-fm-folder">
                            <svg class="nk-fm-folder-back"><use href="#{{ $sprite }}-folder-back" /></svg>
                            <span class="nk-fm-folder-front"></span>
                        </span>
                    </span>
                    <span class="truncate" x-text="row.name"></span>
                </button>
            </li>
        </template>
    </ul>
</aside>
