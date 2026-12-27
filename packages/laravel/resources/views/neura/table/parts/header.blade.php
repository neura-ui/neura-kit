@props([
    'columns' => [],
    'rows',
    'sortBy' => '',
    'sortDirection' => 'asc',
    'columnWidths' => [],
    'theadBgClass' => '',
    'thPadding' => '',
])

<thead class="sticky top-0 z-10">
    <tr class="border-b border-separator">
        @if ($this->hasBulkActions() && $rows->total() > 0)
            <th scope="col" class="w-10 pl-3 pr-1 py-2 {{ $theadBgClass }}">
                <neura::checkbox wire:model.live="selectPage" size="sm" :control-label="neura_trans('selectAll')" />
            </th>
        @endif

        @foreach ($columns as $index => $column)
            @php
                $isSortable = $column->sortable ?? false;
                $isResizable = $column->resizable ?? false;
                $isCurrentSort = $sortBy === $column->key;
                $isActions = $column->component === 'neura::table.columns.actions';
                $width = $columnWidths[$column->key] ?? $column->width ?? ($isResizable ? 150 : null);
            @endphp

            <th scope="col" @if($width) style="width: {{ $width }}px; min-width: {{ $width }}px;" @endif
                class="{{ $thPadding }} text-start font-medium whitespace-nowrap relative group select-none {{ $theadBgClass }} {{ $isSortable ? 'cursor-pointer' : '' }}"
                @if($isSortable)
                    wire:click="sort('{{ $column->key }}')"
                    wire:keydown.enter.self.prevent="sort('{{ $column->key }}')"
                    wire:keydown.space.self.prevent="sort('{{ $column->key }}')"
                    tabindex="0"
                    aria-sort="{{ $isCurrentSort ? ($sortDirection === 'asc' ? 'ascending' : 'descending') : 'none' }}"
                @endif
            >
                <div class="flex items-center gap-1">
                    <span @class(['sr-only' => $isActions])>{{ $column->label }}</span>
                    @if($isSortable)
                        <neura::icon
                            name="chevron-up"
                            class="nk-table-sort {{ $isCurrentSort ? 'is-on' : '' }} {{ $isCurrentSort && $sortDirection === 'desc' ? 'is-desc' : '' }}"
                        />
                    @endif
                </div>

                @if($isResizable && !$loop->last)
                    {{-- The header and the cells under it, of this table alone, follow the pointer. --}}
                    <div
                        class="nk-table-resize"
                        x-data="{
                            letGo: null,
                            destroy() { this.letGo?.(); },
                            grab(event, key, minWidth) {
                                this.letGo?.();
                                const th = this.$el.parentElement;
                                const headers = [...th.parentElement.children];
                                const index = headers.indexOf(th);
                                const cells = [...th.closest('table').querySelectorAll(':scope > tbody > tr')]
                                    .filter((row) => row.children.length === headers.length)
                                    .map((row) => row.children[index]);
                                const startWidth = th.offsetWidth;
                                const write = (width) => [th, ...cells].forEach((cell) => {
                                    cell.style.width = cell.style.minWidth = width + 'px';
                                });
                                let moved = false;
                                const move = (e) => {
                                    moved = true;
                                    write(Math.max(minWidth, startWidth + e.clientX - event.clientX));
                                };
                                const end = () => {
                                    this.letGo();
                                    // The click a browser sends once the edge is let go, over the header: no sort.
                                    const quiet = (e) => e.stopImmediatePropagation();
                                    th.addEventListener('click', quiet, true);
                                    setTimeout(() => th.removeEventListener('click', quiet, true));
                                    if (! moved) return;
                                    const width = Math.max(50, Math.round(th.offsetWidth));
                                    write(width);
                                    this.$wire.resizeColumn(key, width);
                                };
                                this.letGo = () => {
                                    this.letGo = null;
                                    document.body.style.cursor = '';
                                    document.body.style.userSelect = '';
                                    document.removeEventListener('mousemove', move);
                                    document.removeEventListener('mouseup', end);
                                };
                                document.body.style.cursor = 'col-resize';
                                document.body.style.userSelect = 'none';
                                document.addEventListener('mousemove', move);
                                document.addEventListener('mouseup', end);
                            },
                        }"
                        x-on:mousedown.stop.prevent="$event.button === 0 && grab($event, '{{ $column->key }}', {{ $column->minWidth ?? 50 }})"
                    ></div>
                @endif
            </th>
        @endforeach
    </tr>
</thead>
