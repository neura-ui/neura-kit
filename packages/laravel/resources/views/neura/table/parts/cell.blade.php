@props([
    'column',
    'row',
    'cellValue' => null,
    'rowId' => null,
    'tdPadding' => 'px-3 py-2',
    'tdWidth' => null,
    'lead' => false,
])

@php
    $isEditable = $column->editable ?? false;
    $editType = $column->editableType ?? 'text';
    $draft = $isEditable && $editType !== 'boolean' ? (string) ($cellValue ?? '') : '';
    // A date field shows a day: the time of the value is left out.
    if ($editType === 'date' && preg_match('/^\d{4}-\d{2}-\d{2}(?=[T ]|$)/', $draft, $day)) {
        $draft = $day[0];
    }
@endphp

<td class="{{ $isEditable ? 'p-0' : $tdPadding }} whitespace-nowrap"
    @if ($lead) data-lead @endif
    @if($tdWidth) style="width: {{ $tdWidth }}px; min-width: {{ $tdWidth }}px;" @endif
>
    @if ($isEditable && $editType === 'boolean')
        <div class="{{ $tdPadding }} cursor-pointer select-none hover:bg-hover transition-colors flex items-center justify-between gap-2"
            wire:click="updateField({{ Js::from($rowId) }}, '{{ $column->key }}', {{ $cellValue ? 'false' : 'true' }})"
            wire:keydown.enter.self.prevent="updateField({{ Js::from($rowId) }}, '{{ $column->key }}', {{ $cellValue ? 'false' : 'true' }})"
            wire:keydown.space.self.prevent="updateField({{ Js::from($rowId) }}, '{{ $column->key }}', {{ $cellValue ? 'false' : 'true' }})"
            tabindex="0"
        >
            <x-dynamic-component
                :component="$column->component"
                :value="$cellValue"
                :row="$row"
                :column="$column"
                :format="$column->format"
                :formatUsing="$column->formatUsing"
                :html="$column->html"
                :extraAttributes="$column->extraAttributes"
            />
            <neura::icon name="pencil-square" variant="micro" class="size-3 shrink-0 text-fg-disabled opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>
    @elseif ($isEditable)
        <div x-data="{
            editing: false,
            draft: {{ Js::from($draft) }},
            original: {{ Js::from($draft) }},
            {{-- `byKey`: the field shut from the keyboard, the cell takes the focus back. --}}
            save(byKey = false) {
                {{-- A field that shuts is left too: it has been saved, or not, already. --}}
                if (!this.editing) return;
                if (this.draft !== this.original) {
                    $wire.updateField({{ Js::from($rowId) }}, '{{ $column->key }}', this.draft);
                    this.original = this.draft;
                }
                this.leave(byKey);
            },
            cancel() {
                this.draft = this.original;
                this.leave(true);
            },
            leave(byKey) {
                this.editing = false;
                if (byKey) this.$nextTick(() => this.$refs.shown?.focus());
            },
            start() {
                this.editing = true;
                this.$nextTick(() => {
                    this.$refs.editInput?.focus();
                    if (this.$refs.editInput?.select) this.$refs.editInput.select();
                });
            }
        }">
            <div x-show="!editing"
                x-ref="shown"
                tabindex="0"
                @click="start()"
                @keydown.enter.self.prevent="start()"
                @keydown.space.self.prevent="start()"
                class="{{ $tdPadding }} cursor-text rounded-sm hover:bg-hover transition-colors flex items-center justify-between gap-2"
            >
                <x-dynamic-component
                    :component="$column->component"
                    :value="$cellValue"
                    :row="$row"
                    :column="$column"
                    :format="$column->format"
                    :formatUsing="$column->formatUsing"
                    :html="$column->html"
                    :extraAttributes="$column->extraAttributes"
                />
                <neura::icon name="pencil-square" variant="micro" class="size-3 shrink-0 text-fg-disabled opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>

            <div x-show="editing" x-cloak class="px-1.5 py-1">
                @if ($editType === 'select')
                    <select
                        x-ref="editInput"
                        x-model="draft"
                        @change="save(true)"
                        @keydown.escape.prevent.stop="cancel()"
                        @blur="save()"
                        aria-label="{{ $column->label }}"
                        class="nk-table-editor"
                    >
                        @foreach ($column->editableOptions ?? [] as $optVal => $optLabel)
                            <option value="{{ $optVal }}">{{ $optLabel }}</option>
                        @endforeach
                    </select>
                @elseif ($editType === 'textarea')
                    <textarea
                        x-ref="editInput"
                        x-model="draft"
                        @keydown.escape.prevent.stop="cancel()"
                        @blur="save()"
                        rows="2"
                        aria-label="{{ $column->label }}"
                        class="nk-table-editor resize-none"
                    ></textarea>
                @else
                    <input
                        x-ref="editInput"
                        type="{{ $editType === 'number' ? 'number' : ($editType === 'date' ? 'date' : 'text') }}"
                        x-model="draft"
                        @keydown.enter.prevent="save(true)"
                        @keydown.escape.prevent.stop="cancel()"
                        @blur="save()"
                        aria-label="{{ $column->label }}"
                        class="nk-table-editor"
                    />
                @endif
            </div>
        </div>
    @else
        <x-dynamic-component
            :component="$column->component"
            :value="$cellValue"
            :row="$row"
            :column="$column"
            :format="$column->format"
            :formatUsing="$column->formatUsing"
            :html="$column->html"
            :extraAttributes="$column->extraAttributes"
        />
    @endif
</td>
