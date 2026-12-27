@props([
    'colspan' => 1,
])

@php
    $narrowed = $this->hasActiveFilters() || filled($this->search);
@endphp

<tr>
    <td colspan="{{ $colspan }}">
        <div class="nk-table-empty">
            <div class="nk-table-empty-mark">
                <neura::icon name="{{ $narrowed ? 'magnifying-glass' : 'inbox' }}" class="size-5" />
            </div>
            <div class="nk-table-empty-text">
                {!! $this->emptyStateHtml() !!}
            </div>
            @if ($narrowed)
                <neura::button variant="outline" size="sm" class="mt-3" wire:click="clearFilters">{{ neura_trans('clearFilters') }}</neura::button>
            @endif
        </div>
    </td>
</tr>
