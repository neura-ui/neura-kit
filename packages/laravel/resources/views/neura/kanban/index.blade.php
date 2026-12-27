@props([
    'columns' => [],
    'emptyState' => null,
    'draggable' => true,
    'draggableColumns' => true,
    'onCardMove' => null,
    'onColumnMove' => null,
    'onCardClick' => null,
    'showCount' => true,
    'maxHeight' => null,
    'variant' => 'default',
])

@php
    use Illuminate\Support\Arr;
    use Neura\Kit\Support\PackResolver;

    $boardColumns = collect(neura_list($columns))->map(fn ($column) => isset($column['cards'])
        ? [...$column, 'cards' => collect($column['cards'])->filter()->values()->all()]
        : $column);
    $startsEmpty = $boardColumns->isEmpty();
    $emptyStateLabel = $emptyState ?? neura_trans('noCardsYet');

    $kanbanRoundedClass = PackResolver::rounded(neura_config('kanban', 'rounded'));
    $kanbanShadowClass = PackResolver::shadow(neura_config('kanban', 'shadow'));
    $kanbanVariant = in_array($variant, ['default', 'compact', 'flat', 'outlined', 'colorful'], true) ? $variant : 'default';
@endphp

<div
    data-variant="{{ $kanbanVariant }}"
    x-data="{
        columns: @js($boardColumns->all()),
        shared: null,
        draggedCard: null,
        draggedFromColumn: null,
        draggedFromIndex: null,
        dragOverColumn: null,
        dropIndex: null,
        draggedColumnIndex: null,
        dragOverColumnIndex: null,
        justDragged: false,
        status: '',
        moveToTemplate: @js(neura_trans('moveToColumn', null, 'Move to {column}')),
        movedTemplate: @js(neura_trans('cardMovedTo', null, '{title} moved to {column}, {position} of {total}')),
        
        init() {
            const wireModel = this.$root.getAttributeNames().find((name) => name.startsWith('wire:model'));
            const prop = wireModel && this.$wire ? this.$root.getAttribute(wireModel) : null;
            const held = () => (prop ? this.$wire.get(prop) : this.$root?._x_model?.get());

            this.$nextTick(() => {
                const columns = held();
                if (columns && typeof columns === 'object') this.follow(columns);
                this.$watch(held, (value) => this.follow(value));
            });

            this.$watch('columns', (value) => {
                const json = JSON.stringify(value);
                if (json === this.shared) return;
                this.shared = json;

                const columns = this.copyColumns(value);
                this.$root?._x_model?.set(columns);
                if (prop) this.$wire.set(prop, columns, wireModel.includes('.live'));

                if (this.onCardMove && typeof this.onCardMove === 'function') {
                    this.onCardMove(value);
                }
            });
        },

        /** The app's columns, drawn unless they are the last ones the board and the app shared. */
        follow(held) {
            if (typeof (held ?? []) !== 'object') return;
            // Object.values: a PHP list with a gap in its keys (unset, filter) comes as an object
            const columns = this.copyColumns(Object.values(held ?? []));
            const json = JSON.stringify(columns);
            if (json === this.shared) return;
            this.shared = json;
            if (json === JSON.stringify(this.columns)) return;

            this.followDrag(columns);
            this.columns = columns;
        },

        /** The lists are the board's own, the cards in them stay the app's; a null among them is no card. */
        copyColumns(columns) {
            return columns.map((column) => ({ ...column, cards: column?.cards ? Object.values(column.cards).filter(Boolean) : column?.cards }));
        },

        /** What is dragged as the app changes its columns is found again in the new ones; gone, its drag is over. */
        followDrag(columns) {
            if (this.draggedCard === null && this.draggedColumnIndex === null) return;

            // A card drawn anew in another column hears no dragend. No pointer event is sent
            // during a drag: the first one says it is over.
            ['pointermove', 'pointerdown'].forEach((name) => {
                window.addEventListener(name, () => this.handleDragEnd(), { capture: true, once: true });
            });

            if (this.draggedColumnIndex !== null) {
                const dragged = this.columns[this.draggedColumnIndex];
                const same = (column) => (dragged.id != null ? column.id === dragged.id : column.title === dragged.title);
                const here = columns[this.draggedColumnIndex];
                const index = here && same(here) ? this.draggedColumnIndex : columns.findIndex(same);
                if (index < 0) this.handleDragEnd();
                else this.draggedColumnIndex = index;
                return;
            }

            const dragged = this.columns[this.draggedFromColumn].cards[this.draggedFromIndex];
            const same = (card) => (dragged.id != null && String(dragged.id) !== '' ? card?.id === dragged.id : JSON.stringify(card) === JSON.stringify(dragged));
            if (same(columns[this.draggedFromColumn]?.cards?.[this.draggedFromIndex])) return;

            const column = columns.findIndex((candidate) => (candidate.cards || []).some(same));
            if (column < 0) return this.handleDragEnd();
            this.draggedFromColumn = column;
            this.draggedFromIndex = columns[column].cards.findIndex(same);
        },

        get isEmpty() {
            return Object.keys(this.columns || {}).length === 0;
        },

        /** Dropped, given up or gone: nothing stays faded or lit. */
        handleDragEnd() {
            this.draggedCard = null;
            this.draggedFromColumn = null;
            this.draggedFromIndex = null;
            this.dragOverColumn = null;
            this.dropIndex = null;
            this.draggedColumnIndex = null;
            this.dragOverColumnIndex = null;
        },

        handleDragStart(columnIndex, cardIndex, event) {
            if (!@js($draggable)) return;
            
            this.handleDragEnd();
            this.draggedCard = { ...this.columns[columnIndex].cards[cardIndex] };
            this.draggedFromColumn = columnIndex;
            this.draggedFromIndex = cardIndex;
            
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('text/plain', this.draggedCard.title ?? '');
        },
        
        handleDragOver(columnIndex, event) {
            if (!@js($draggable)) return;
            
            if (this.draggedColumnIndex !== null) return;
            
            event.preventDefault();
            event.dataTransfer.dropEffect = 'move';
            this.dragOverColumn = columnIndex;
            this.dropIndex = this.draggedCard === null ? null : this.dropPlace(columnIndex, event);
        },
        
        handleDragLeave(event) {
            if (event.currentTarget && event.relatedTarget && event.currentTarget.contains(event.relatedTarget)) return;
            this.dragOverColumn = null;
            this.dropIndex = null;
        },

        /** Where the card would land among the others of the column: before the first whose middle is under the pointer, else last. */
        dropPlace(columnIndex, event) {
            const others = [...event.currentTarget.querySelectorAll('[data-kb-card]')]
                .filter((card, index) => columnIndex !== this.draggedFromColumn || index !== this.draggedFromIndex);
            const index = others.findIndex((card) => {
                const { top, height } = card.getBoundingClientRect();
                return event.clientY < top + height / 2;
            });
            return index < 0 ? others.length : index;
        },

        /** The line that shows it, on the card after the place or, at the end, on the last. None where the card is already. */
        dropLine(columnIndex, cardIndex) {
            if (this.dropIndex === null || this.dragOverColumn !== columnIndex) return '';
            const own = columnIndex === this.draggedFromColumn;
            if (own && (this.dropIndex === this.draggedFromIndex || cardIndex === this.draggedFromIndex)) return '';
            const count = this.columns[columnIndex].cards.length - (own ? 1 : 0);
            const place = own && cardIndex > this.draggedFromIndex ? cardIndex - 1 : cardIndex;
            if (place === this.dropIndex) return 'is-before';
            return place === count - 1 && this.dropIndex === count ? 'is-after' : '';
        },
        
        handleDrop(columnIndex, event) {
            if (!@js($draggable)) return;
            
            event.preventDefault();
            
            if (this.draggedCard === null || this.draggedFromColumn === null) return this.handleDragEnd();
            
            const index = this.dropPlace(columnIndex, event);
            if (columnIndex === this.draggedFromColumn && index === this.draggedFromIndex) return this.handleDragEnd();

            this.placeCard(this.draggedFromColumn, this.draggedFromIndex, columnIndex, index);
        },

        /** Alt and an arrow, on a card or in it: up and down its column, or to the next one. */
        moveWithKeys(columnIndex, cardIndex, event) {
            const step = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[event.key];
            if (!step || !event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !@js($draggable)) return;
            if (event.target.closest('input, textarea, select, [contenteditable]')) return;

            // At an edge too: Alt and the left arrow is the browser's way back.
            event.preventDefault();
            const column = columnIndex + step[0];
            const index = cardIndex + step[1];
            const past = column === columnIndex && index >= this.columns[column].cards.length;
            if (!this.columns[column] || index < 0 || past) return;
            this.placeCard(columnIndex, cardIndex, column, index, true);
        },

        moveCard(fromColumn, fromIndex, toColumn) {
            if (toColumn < 0 || toColumn >= this.columns.length || toColumn === fromColumn) return;
            const insertAt = (this.columns[toColumn].cards || []).length;
            this.placeCard(fromColumn, fromIndex, toColumn, insertAt);
        },

        placeCard(sourceColumn, sourceIndex, targetColumn, insertIndex, focusCard = false) {
            const before = this.captureCards();
            const followFocus = this.holdFocus(sourceColumn, sourceIndex, targetColumn, focusCard);
            const tell = this.teller(@js($onCardMove));
            let movedCard = null;
            let movedTo = 0;

            Alpine.mutateDom(() => {
                const updatedColumns = this.columns.map((col) => ({ ...col, cards: [...(col.cards || [])] }));
                const card = updatedColumns[sourceColumn].cards[sourceIndex];
                if (!card) return;

                updatedColumns[sourceColumn].cards.splice(sourceIndex, 1);

                if (!updatedColumns[targetColumn].cards) {
                    updatedColumns[targetColumn].cards = [];
                }

                const index = Math.max(0, Math.min(insertIndex, updatedColumns[targetColumn].cards.length));
                updatedColumns[targetColumn].cards.splice(index, 0, card);
                movedCard = card;
                movedTo = index;
                followFocus(index);
                this.columns = updatedColumns;

                this.$dispatch('kanban:card-moved', {
                    card: card,
                    fromColumn: sourceColumn,
                    toColumn: targetColumn,
                    fromIndex: sourceIndex,
                    toIndex: index,
                    columns: this.columns
                });
                tell(card, sourceColumn, targetColumn, sourceIndex, index);
            });

            if (movedCard) this.announce(movedCard, targetColumn, movedTo);
            this.handleDragEnd();
            this.justDragged = true;
            this.$nextTick(() => { this.justDragged = false; });
            this.playCards(before);
        },

        /** Tells a method of the Livewire component of a move, once the columns it holds are the new ones. */
        teller(method) {
            // Read now: a card's button leaves the page with it.
            const wire = method ? this.$wire : null;
            return (...given) => {
                if (wire) Alpine.nextTick(() => wire.call(method, ...given));
            };
        },

        cardKey(card) {
            if (card && card.id != null && String(card.id) !== '') return 'id:' + card.id;
            if (!this.$root._kbKeys) this.$root._kbKeys = new WeakMap();
            if (!this.$root._kbSeq) this.$root._kbSeq = 1;
            const map = this.$root._kbKeys;
            if (!map.has(card)) map.set(card, 'k' + (this.$root._kbSeq++));
            return map.get(card);
        },

        /** The card is drawn anew where it goes: the focus it had, or its button, goes with it. */
        holdFocus(fromColumn, fromIndex, toColumn, focusCard) {
            // Read now: the button leaves the page with its card, and leads to no board after.
            const board = this.$root;
            const cardsIn = (column) => [...(board.querySelectorAll('.nk-kanban-col')[column]?.querySelectorAll('[data-kb-card]') || [])];
            const from = cardsIn(fromColumn)[fromIndex];
            if (!from || !from.contains(document.activeElement)) return () => {};
            const held = focusCard ? from : document.activeElement;
            // In its own column the card stays, and only changes place.
            if (toColumn === fromColumn) return () => this.$nextTick(() => held.focus());

            return (toIndex) => {
                const attempt = (tries) => {
                    const card = cardsIn(toColumn)[toIndex];
                    const buttons = card && card !== from && card.getAttribute('data-kb-card') === from.getAttribute('data-kb-card')
                        ? [...card.querySelectorAll('.nk-kanban-move')]
                        : [];
                    // The same button, or the only one left in a column at the end.
                    if (buttons.length && held === from) card.focus();
                    else if (buttons.length) buttons[toColumn < fromColumn ? 0 : buttons.length - 1].focus();
                    else if (tries < 10) requestAnimationFrame(() => attempt(tries + 1));
                };
                this.$nextTick(() => attempt(0));
            };
        },

        captureCards() {
            const map = new Map();
            this.$root.querySelectorAll('[data-kb-card]').forEach((el) => {
                map.set(el.getAttribute('data-kb-card'), el.getBoundingClientRect());
            });
            return map;
        },

        playCards(before) {
            // Read now: a card's own button leaves the page with it, and leads to no board after.
            const board = this.$root;
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            const ease = 'cubic-bezier(0.16, 1, 0.3, 1)';
            const attempt = (tries) => {
                const els = [...board.querySelectorAll('[data-kb-card]')];
                const ready = els.some((el) => {
                    const first = before.get(el.getAttribute('data-kb-card'));
                    if (!first) return true;
                    const last = el.getBoundingClientRect();
                    return Math.abs(first.left - last.left) > 1 || Math.abs(first.top - last.top) > 1;
                });
                if (!ready && tries < 10) {
                    requestAnimationFrame(() => attempt(tries + 1));
                    return;
                }
                els.forEach((el) => {
                    const key = el.getAttribute('data-kb-card');
                    const first = before.get(key);
                    el.getAnimations().forEach((animation) => animation.cancel());
                    if (!first) {
                        el.animate(
                            [{ opacity: 0, transform: 'scale(0.98)' }, { opacity: 1, transform: 'scale(1)' }],
                            { duration: 180, easing: ease }
                        );
                        return;
                    }
                    const last = el.getBoundingClientRect();
                    const dx = first.left - last.left;
                    const dy = first.top - last.top;
                    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
                    el.animate(
                        [{ transform: 'translate(' + dx + 'px, ' + dy + 'px)' }, { transform: 'translate(0px, 0px)' }],
                        { duration: 320, easing: ease }
                    );
                });
            };
            this.$nextTick(() => requestAnimationFrame(() => attempt(0)));
        },

        announce(card, toColumn, toIndex) {
            const title = (card && card.title) || '';
            const column = (this.columns[toColumn] && this.columns[toColumn].title) || '';
            const total = String(((this.columns[toColumn] && this.columns[toColumn].cards) || []).length);
            this.status = this.fill(this.movedTemplate, { title, column, position: String(toIndex + 1), total });
        },

        moveLabel(columnIndex) {
            const column = (this.columns[columnIndex] && this.columns[columnIndex].title) || '';
            return this.fill(this.moveToTemplate, { column });
        },

        /** Each name once, and as it is: a title may hold `$&` or `{column}`. */
        fill(template, names) {
            return template.replace(/\{(\w+)\}/g, (whole, name) => names[name] ?? whole);
        },

        /** The people of a card: `assignees`, or its one `assignee`. */
        people(card) {
            const people = card?.assignees ? Object.values(card.assignees) : [card?.assignee];
            return people.filter((person) => this.personName(person));
        },

        personName(person) {
            if (!person) return '';
            if (typeof person === 'string') return person;
            return person.name || person.initials || '';
        },

        personInitials(person) {
            // Whole letters: one may be written on two UTF-16 units.
            const letters = (word, count) => Array.from(word).slice(0, count).join('');
            if (typeof person === 'object' && person.initials) return letters(String(person.initials), 2).toUpperCase();
            const name = this.personName(person).trim();
            const parts = name.split(/\s+/).filter(Boolean);
            if (parts.length > 1) return (letters(parts[0], 1) + letters(parts[1], 1)).toUpperCase();
            return letters(name, 2).toUpperCase();
        },

        personTone(person) {
            return this.toneOf(this.personName(person));
        },

        /** One of five colors, the same for the same words. */
        toneOf(words) {
            const seed = String(words);
            let hash = 0;
            for (let i = 0; i < seed.length; i++) hash = (hash + seed.charCodeAt(i)) % 5;
            return String(hash);
        },

        /** The cards of a column, and how many it should hold at most. */
        countText(column) {
            const count = (column.cards || []).length;
            return column.limit > 0 ? count + '/' + column.limit : String(count);
        },

        isOverLimit(column) {
            return column.limit > 0 && (column.cards || []).length > column.limit;
        },

        cardClicked(card, columnIndex, cardIndex) {
            const method = @js($onCardClick);
            if (!method || this.justDragged) return;
            if (this.$wire) this.$wire.call(method, card, columnIndex, cardIndex);
            else this.$dispatch('kanban-card-clicked', { card, columnIndex, cardIndex });
        },

        /** An action's attributes on its button, which another column's take when columns move. */
        writeAttributes(button, attributes) {
            const written = Object.entries(attributes || {}).filter(([name, value]) =>
                name !== 'class' && value !== null && value !== undefined && (value !== false || /^(aria|data)-/i.test(name)));

            // Once the button is drawn: Alpine and Livewire hear a wire:click or an x-on:click written after that.
            queueMicrotask(() => {
                (button._kbWritten || []).forEach((name) => {
                    if (written.some(([kept]) => kept === name)) return;
                    if (name === 'type') button.setAttribute('type', 'button');
                    else button.removeAttribute(name);
                });
                written.forEach(([name, value]) => {
                    if (button.getAttribute(name) !== String(value)) button.setAttribute(name, value);
                });
                button._kbWritten = written.map(([name]) => name);
            });
        },
        
        handleColumnDragStart(columnIndex, event) {
            if (!@js($draggableColumns)) return;
            
            this.handleDragEnd();
            this.draggedColumnIndex = columnIndex;
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('text/plain', this.columns[columnIndex].title ?? '');
        },
        
        handleColumnDragOver(columnIndex, event) {
            if (!@js($draggableColumns)) return;
            
            if (this.draggedCard !== null) return;
            
            event.preventDefault();
            event.stopPropagation();
            event.dataTransfer.dropEffect = 'move';
            this.dragOverColumnIndex = columnIndex;
        },
        
        handleColumnDragLeave() {
            this.dragOverColumnIndex = null;
        },
        
        handleColumnDrop(columnIndex, event) {
            if (!@js($draggableColumns)) return;
            
            if (this.draggedCard !== null) return;
            
            event.preventDefault();
            event.stopPropagation();
            
            if (this.draggedColumnIndex === null || this.draggedColumnIndex === columnIndex) return this.handleDragEnd();
            
            const before = this.captureCards();
            const tell = this.teller(@js($onColumnMove));
            Alpine.mutateDom(() => {
                const updatedColumns = [...this.columns];
                const [movedColumn] = updatedColumns.splice(this.draggedColumnIndex, 1);
                updatedColumns.splice(columnIndex, 0, movedColumn);
                
                this.columns = updatedColumns;
                
                this.$dispatch('kanban:column-moved', {
                    column: movedColumn,
                    fromIndex: this.draggedColumnIndex,
                    toIndex: columnIndex,
                    columns: this.columns
                });
                tell(movedColumn, this.draggedColumnIndex, columnIndex);
            });
            
            this.handleDragEnd();
            this.playCards(before);
        }
    }"
    @if ($maxHeight) data-scroll @endif
    {{ $attributes->merge(['class' => 'nk-kanban', 'style' => $maxHeight ? '--kb-max: '.(is_numeric($maxHeight) ? $maxHeight.'px' : $maxHeight).';' : null]) }}
>
    <p class="nk-kanban-status" role="status" x-text="status"></p>
    {{-- The server draws the board or its empty state; Alpine draws the other when the app's columns ask for it. --}}
    @if (! $startsEmpty)
        <template x-if="isEmpty">
    @endif
        <div @class(['nk-kanban-board-empty', $kanbanRoundedClass]) @if ($startsEmpty) x-show="isEmpty" @endif>
            {{ $emptyStateLabel }}
        </div>
    @if (! $startsEmpty)
        </template>
    @endif
    @if ($startsEmpty)
        <template x-if="!isEmpty">
    @endif
        <div class="nk-kanban-scroll" @if (! $startsEmpty) x-show="!isEmpty" @endif>
            <div class="nk-kanban-board">
                <template x-for="(column, columnIndex) in columns" :key="columnIndex">
                    <section
                        :class="[
                            'nk-kanban-col {{ $kanbanRoundedClass }}',
                            dragOverColumn === columnIndex ? 'is-over' : '',
                            dragOverColumnIndex === columnIndex && @js($draggableColumns) ? 'is-col-over' : '',
                            draggedColumnIndex === columnIndex && @js($draggableColumns) ? 'is-dragging' : '',
                            column.class || ''
                        ]"
                        :style="{ '--kb-tone': column.color || '' }"
                        x-on:dragover.prevent="handleDragOver(columnIndex, $event)"
                        x-on:dragleave="handleDragLeave($event)"
                        x-on:drop="handleDrop(columnIndex, $event)"
                    >
                        <div
                            class="nk-kanban-head"
                            :class="@js($draggableColumns) ? 'is-handle' : ''"
                            :draggable="@js($draggableColumns)"
                            x-on:dragstart="handleColumnDragStart(columnIndex, $event)"
                            x-on:dragend="handleDragEnd()"
                            x-on:dragover.prevent="handleColumnDragOver(columnIndex, $event)"
                            x-on:dragleave="handleColumnDragLeave()"
                            x-on:drop="handleColumnDrop(columnIndex, $event)"
                        >
                            <div class="nk-kanban-heading">
                                <span class="nk-kanban-dot"></span>
                                <p class="nk-kanban-title" x-text="column.title || ''"></p>
                                <template x-if="@js($showCount)">
                                    <span class="nk-kanban-count" :data-over="isOverLimit(column) ? 'true' : null" x-text="countText(column)"></span>
                                </template>
                            </div>
                            <template x-if="column.description">
                                <p class="nk-kanban-desc" x-text="column.description"></p>
                            </template>
                        </div>

                        <div class="nk-kanban-cards">
                            <template x-for="(card, cardIndex) in (column.cards || [])" :key="cardKey(card)">
                                <neura::kanban.card :draggable="$draggable" :on-card-click="$onCardClick" class="{{ $kanbanRoundedClass }} {{ $kanbanShadowClass }}">{{ $card ?? '' }}</neura::kanban.card>
                            </template>
                            <template x-if="!column.cards || column.cards.length === 0">
                                <p class="nk-kanban-empty" x-text="column.emptyState || @js($emptyStateLabel)"></p>
                            </template>
                        </div>

                        <template x-if="column.action && column.action.label">
                            <button
                                type="button"
                                class="nk-kanban-add"
                                :class="[column.action.class || '', (column.action.attributes && column.action.attributes.class) || '']"
                                x-effect="writeAttributes($el, column.action?.attributes)"
                            >
                                <template x-if="column.action.icon">
                                    <svg fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path>
                                    </svg>
                                </template>
                                <span x-text="column.action.label"></span>
                            </button>
                        </template>
                    </section>
                </template>
            </div>
        </div>
    @if ($startsEmpty)
        </template>
    @endif
</div>

