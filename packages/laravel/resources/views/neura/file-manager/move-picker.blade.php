{{-- "Move to": the folders of the tree, the top one first. `touch`: on its own, the selection's bar being hidden. --}}
@props([
    'touch' => false,
    'sprite' => 'nk-fm',
])

<div
    data-fm-move-picker
    role="dialog"
    aria-label="{{ neura_trans('moveTo') }}"
    class="absolute bottom-full inset-x-0 z-40 mx-auto mb-2 flex max-h-72 w-60 flex-col overflow-hidden rounded-xl border border-edge bg-surface text-fg shadow-xl"
    @if ($touch)
        style="bottom: 0.875rem; margin-bottom: 0"
        x-on:click.stop
        x-on:mousedown.stop
    @else
        x-show="movePicker"
        x-cloak
    @endif
    x-on:click.outside="movePicker = false"
    x-on:keydown.escape.stop="movePicker = false"
>
    <p class="border-b border-edge px-3 py-2 text-mini font-semibold uppercase tracking-wide text-fg-muted">{{ neura_trans('moveTo') }}</p>
    <ul class="flex flex-col gap-px overflow-y-auto p-1">
        <li>
            <button type="button" class="nk-fm-tree-row w-full" :disabled="path.length === 0" x-on:click="moveTo(null)">
                <neura::icon name="home" class="mx-0.5 size-4 shrink-0" />
                <span class="truncate" x-text="rootLabel"></span>
            </button>
        </li>
        <template x-for="row in moveRows" :key="row.path.join('/')">
            <li>
                <button
                    type="button"
                    class="nk-fm-tree-row w-full disabled:opacity-40"
                    :style="{ '--nk-fm-depth': row.depth }"
                    :disabled="!canMoveTo(row.id)"
                    x-on:click="moveTo(row.id)"
                >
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
</div>
