@props([
    'row',
    'columns' => [],
    'columnWidths' => [],
    'rowClass' => '',
    'tdPadding' => 'px-3 py-2',
])

@php
    $rowId = $row->{$this->getRowKey()};
    $isSelected = $this->hasBulkActions() && in_array((string) $rowId, array_map('strval', $this->selected), true);

    // What its box is named by: its first text, else its key.
    $rowName = $rowId;
    foreach ($this->hasBulkActions() ? $columns : [] as $column) {
        $text = $row->{$column->key ?? ''} ?? data_get($row, $column->key ?? '');
        if (is_scalar($text) && filled($text)) {
            $rowName = $text;
            break;
        }
    }
@endphp

<tr wire:key="{{ $rowId }}" class="{{ $rowClass }} {{ $isSelected ? 'is-selected' : '' }}">
    @if ($this->hasBulkActions())
        <td class="pl-3 pr-1 py-1.5">
            <neura::checkbox.group wire:model.live="selected">
                <neura::checkbox value="{{ $rowId }}" size="sm" :control-label="neura_trans('select').' '.$rowName" />
            </neura::checkbox.group>
        </td>
    @endif

    @foreach ($columns as $column)
        @php
            $tdWidth = $columnWidths[$column->key] ?? $column->width ?? ($column->resizable ?? false ? 150 : null);
            $cellValue = $row->{$column->key} ?? data_get($row, $column->key);
        @endphp

        <neura::table.parts.cell
            :column="$column"
            :row="$row"
            :cellValue="$cellValue"
            :lead="$loop->first"
            :rowId="$rowId"
            :tdPadding="$tdPadding"
            :tdWidth="$tdWidth"
        />
    @endforeach
</tr>
