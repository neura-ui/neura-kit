@props([
    'columns' => [],
    'toolbarClass' => '',
])

@php
    $filterable = $this->getFilterableColumns();
    $activeFilterCount = $this->activeFilterCount();
@endphp

<div class="{{ $toolbarClass }}">
    @if ($this->hasSearchableColumns())
        <label class="nk-table-search">
            <neura::icon name="magnifying-glass" class="size-4 shrink-0" />
            <input
                type="text"
                wire:model.live.debounce.300ms="search"
                placeholder="{{ neura_trans('search') }}..."
                aria-label="{{ neura_trans('search') }}"
            />
            @if($this->search !== '')
                <button type="button" wire:click="$set('search', '')" x-on:click="$el.parentElement.querySelector('input').focus()" class="nk-table-iconbtn shrink-0" aria-label="{{ neura_trans('clearSearch') }}">
                    <neura::icon name="x-mark" class="size-3.5" />
                </button>
            @endif
        </label>
    @endif

    <div class="nk-table-tools">
        @if ($filterable !== [])
            <neura::dropdown position="bottom-end">
                <x-slot:button>
                    <button type="button" class="nk-table-tool" aria-label="{{ neura_trans('filters') }}">
                        <neura::icon name="funnel" class="size-4" />
                        <span class="nk-table-tool-word">{{ neura_trans('filters') }}</span>
                        @if ($activeFilterCount > 0)
                            <span class="nk-table-filtercount">{{ $activeFilterCount }}</span>
                        @endif
                    </button>
                </x-slot:button>

                <x-slot:menu class="min-w-64!">
                    <div class="grid gap-3 p-2">
                        @foreach ($filterable as $column)
                            <div class="grid gap-1.5">
                                <span class="nk-table-filterlabel">{{ $column->label }}</span>
                                <neura::table.parts.filter-input :column="$column" />
                            </div>
                        @endforeach

                        @if ($activeFilterCount > 0)
                            <neura::button wire:click="clearFilters" variant="ghost" size="sm" class="w-full justify-center">
                                {{ neura_trans('clearFilters') }}
                            </neura::button>
                        @endif
                    </div>
                </x-slot:menu>
            </neura::dropdown>
        @endif

        @if (count($this->columns()) > 1)
            <neura::dropdown position="bottom-end">
                <x-slot:button>
                    <button type="button" class="nk-table-tool" aria-label="{{ neura_trans('columns') }}">
                        <neura::icon name="view-columns" class="size-4" />
                        <span class="nk-table-tool-word">{{ neura_trans('columns') }}</span>
                    </button>
                </x-slot:button>

                <x-slot:menu>
                    @foreach ($this->columns() as $column)
                        @if (!isset($column->key)) @continue @endif
                        {{-- The box is what Tab stops at, not its row too. --}}
                        <neura::dropdown.item class="flex items-center gap-2" role="none" :tabindex="null">
                            <neura::checkbox
                                mode="boolean"
                                wire:model.live="visibleColumns.{{ $column->key }}"
                                size="sm"
                                label="{{ $column->label }}"
                            />
                        </neura::dropdown.item>
                    @endforeach
                </x-slot:menu>
            </neura::dropdown>
        @endif

        @foreach ($this->actions() as $action)
            {!! is_string($action) ? $action : $action->render() !!}
        @endforeach
    </div>

    {{-- What is filtered, each with its own way out. --}}
    @if ($activeFilterCount > 0)
        <div class="nk-table-chips">
            @foreach ($filterable as $column)
                @php
                    $chosen = data_get($this->filters, $column->key);
                    if (blank($chosen) || ! is_scalar($chosen)) continue;
                    $options = $column->filterOptions ?: (($column->filterType ?? null) === 'boolean' ? ['1' => neura_trans('yes'), '0' => neura_trans('no')] : []);
                @endphp
                <span class="nk-table-filterchip" wire:key="filter-{{ $column->key }}">
                    <span class="nk-table-filterchip-name">{{ $column->label }}</span>
                    <span class="truncate">{{ $options[$chosen] ?? $chosen }}</span>
                    <button type="button" wire:click="$set('filters.{{ $column->key }}', '')" aria-label="{{ neura_trans('removeFilter', ['name' => $column->label]) }}">
                        <neura::icon name="x-mark" variant="micro" class="size-3" />
                    </button>
                </span>
            @endforeach
            <button type="button" wire:click="clearFilters" class="nk-table-clear">{{ neura_trans('clearFilters') }}</button>
        </div>
    @endif

    <span class="nk-table-progress" wire:loading.delay aria-hidden="true"></span>
</div>
