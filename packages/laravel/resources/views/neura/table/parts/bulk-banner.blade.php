@php
    $actions = $this->hasBulkActions() ? $this->getNormalizedBulkActions() : [];
    $tone = fn (array $action) => in_array($action['variant'] ?? 'soft', ['danger', 'danger-soft', 'danger-ghost'], true) ? 'danger' : 'default';
@endphp

{{-- Over the foot of the table, and of the window while the table goes on under it. --}}
@if ($actions !== [] && !empty($this->selected))
    <div class="nk-table-bar-place" wire:key="bulk-bar">
        <div class="nk-table-bar" role="toolbar" aria-label="{{ neura_trans('bulkActions') }}">
            <span class="nk-table-bar-count" role="status">
                @if ($this->selectAll)
                    {{ neura_trans('allRowsSelected', ['count' => $this->totalRows]) }}
                @else
                    {{ $this->selectedCount }} {{ $this->selectedCount === 1 ? neura_trans('rowSelected') : neura_trans('rowsSelected') }}
                @endif
            </span>

            @if (!$this->selectAll && $this->selectedCount < $this->totalRows && $this->selectPage)
                <button type="button" class="nk-table-clear" wire:click="selectAllRows">
                    {{ neura_trans('selectAllRows', ['count' => $this->totalRows]) }}
                </button>
            @endif

            <span class="nk-table-bar-rule"></span>

            @foreach (array_slice($actions, 0, count($actions) > 3 ? 2 : 3) as $action)
                <button type="button" class="nk-table-bar-action" data-tone="{{ $tone($action) }}" wire:click="runBulkAction('{{ $action['key'] }}')" wire:loading.attr="disabled">
                    @if (filled($action['icon'] ?? null))
                        <neura::icon :name="$action['icon']" class="size-4" />
                    @endif
                    <span>{{ $action['label'] }}</span>
                </button>
            @endforeach

            @if (count($actions) > 3)
                <neura::dropdown position="top-end">
                    <x-slot:button>
                        <button type="button" class="nk-table-iconbtn" aria-label="{{ neura_trans('bulkActions') }}">
                            <neura::icon name="ellipsis-horizontal" class="size-4" />
                        </button>
                    </x-slot:button>
                    <x-slot:menu>
                        @foreach (array_slice($actions, 2) as $action)
                            <neura::dropdown.item wire:click="runBulkAction('{{ $action['key'] }}')" variant="{{ $tone($action) === 'danger' ? 'danger' : 'soft' }}" icon="{{ $action['icon'] ?? '' }}">
                                {{ $action['label'] }}
                            </neura::dropdown.item>
                        @endforeach
                    </x-slot:menu>
                </neura::dropdown>
            @endif

            <button type="button" class="nk-table-iconbtn" wire:click="deselectAllRows" aria-label="{{ neura_trans('deselectAll') }}">
                <neura::icon name="x-mark" class="size-4" />
            </button>
        </div>
    </div>
@endif
