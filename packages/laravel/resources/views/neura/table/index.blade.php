@php
    use Illuminate\Support\Arr;

    $rows = $this->data();
    $columns = $this->visibleColumns();
    $sortBy = $this->sortBy ?? '';
    $sortDirection = $this->sortDirection ?? 'asc';
    $columnWidths = $this->columnWidths ?? [];

    $styles = $this->getTableStyles();
    $v = $styles['variant'];
    $r = $styles['rounded'];
    $s = $styles['shadow'];
    $d = $styles['density'];
    $isBordered = $styles['bordered'];
    $isFullHeight = $styles['fullHeight'];

    $wrapperClass = Arr::toCssClasses([
        'nk-table w-full',
        $isFullHeight ? 'flex flex-col h-full' : '',
        $v['wrapper'],
        !$isBordered ? '!border-transparent !ring-0' : '',
        $r['wrapper'],
        $s,
    ]);

    $toolbarClass = Arr::toCssClasses([
        'relative z-20 flex flex-wrap items-center gap-x-3 gap-y-2',
        $d['toolbar'],
        $v['toolbar'],
        !$isBordered ? '!border-transparent' : '',
        $r['toolbar'],
    ]);

    $theadBgClass = $v['thead'];

    $rowClass = Arr::toCssClasses([
        'group last:border-b-0 transition-colors duration-fast ease-standard',
        $styles['hoverable'] ? $v['row'] : preg_replace('/(?<!\S)hover:\S+\s*/', '', $v['row']),
        !$isBordered ? '!border-transparent' : '',
    ]);

    $footerClass = Arr::toCssClasses([
        $d['footer'],
        $v['footer'],
        !$isBordered ? '!border-transparent' : '',
        $r['footer'],
    ]);

    $thPadding = $d['th'];
    $tdPadding = $d['td'];
    $textSize = $d['text'];
    $colspan = count($columns) + ($this->hasBulkActions() ? 1 : 0);
@endphp

<div class="{{ $wrapperClass }}">

    <neura::table.parts.toolbar
        :columns="$columns"
        :toolbarClass="$toolbarClass"
    />

    <div class="{{ $isFullHeight ? 'flex-1 overflow-auto' : 'overflow-x-auto overflow-y-visible' }}">
        <table class="w-full {{ $textSize }} min-w-max">

            <neura::table.parts.header
                :columns="$columns"
                :rows="$rows"
                :sortBy="$sortBy"
                :sortDirection="$sortDirection"
                :columnWidths="$columnWidths"
                :theadBgClass="$theadBgClass"
                :thPadding="$thPadding"
            />

            <tbody>
                @forelse ($rows as $row)
                    <neura::table.parts.row
                        :row="$row"
                        :columns="$columns"
                        :columnWidths="$columnWidths"
                        :rowClass="$rowClass"
                        :tdPadding="$tdPadding"
                    />
                @empty
                    <neura::table.parts.empty :colspan="$colspan" />
                @endforelse
            </tbody>
        </table>
    </div>

    @if ($rows->total() > 0)
        <div class="{{ $footerClass }}">
            {{ $rows->links('neura::table.parts.pagination') }}
        </div>
    @endif

    <neura::table.parts.bulk-banner />
</div>
