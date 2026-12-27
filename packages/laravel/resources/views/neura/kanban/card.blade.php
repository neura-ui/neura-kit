{{--
    A card of neura::kanban, drawn for each card of its columns: the board's script gives it `card`,
    `column`, `columnIndex` and `cardIndex`. What is put in it takes the place of what it draws; the card
    is still the board's, dragged and moved by its buttons.
--}}
@props([
    'draggable' => true,
    'onCardClick' => null,
])

<article
    :data-kb-card="cardKey(card)"
    :draggable="@js($draggable)"
    @if ($draggable || $onCardClick) tabindex="0" @endif
    @if ($draggable) aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown Alt+ArrowLeft Alt+ArrowRight" @endif
    x-on:dragstart="handleDragStart(columnIndex, cardIndex, $event)"
    x-on:dragend="handleDragEnd()"
    x-on:click.stop="cardClicked(card, columnIndex, cardIndex)"
    x-on:keydown.enter.self="cardClicked(card, columnIndex, cardIndex)"
    x-on:keydown="moveWithKeys(columnIndex, cardIndex, $event)"
    {{ $attributes->class(['nk-kanban-card', 'is-draggable' => $draggable, 'is-clickable' => $onCardClick]) }}
    :class="[
        draggedFromColumn === columnIndex && draggedFromIndex === cardIndex ? 'is-dragging' : '',
        dropLine(columnIndex, cardIndex)
    ]"
>
    @if ($slot->isNotEmpty())
        {{ $slot }}
    @else
        <div class="nk-kanban-card-top">
            <span class="nk-kanban-tile">
                <template x-if="card.logo">
                    <img :src="card.logo" alt="" draggable="false" />
                </template>
                <template x-if="!card.logo">
                    <span class="nk-kanban-icon" data-icon="record" :style="{ color: card.color || '' }"></span>
                </template>
            </span>
            <div class="nk-kanban-card-copy">
                <p class="nk-kanban-card-title" x-text="card.title || ''"></p>
                <template x-if="card.subtitle">
                    <p class="nk-kanban-sub" x-text="card.subtitle"></p>
                </template>
            </div>
        </div>
        <template x-if="people(card).length">
            <div class="nk-kanban-row">
                <span class="nk-kanban-icon" data-icon="person"></span>
                <div class="nk-kanban-values">
                    <template x-for="(person, personIndex) in people(card).slice(0, 3)" :key="personIndex">
                        <span class="nk-kanban-person">
                            <span class="nk-kanban-avatar" :data-tone="personTone(person)">
                                <template x-if="person.src">
                                    <img :src="person.src" alt="" draggable="false" />
                                </template>
                                <template x-if="!person.src">
                                    <span aria-hidden="true" x-text="personInitials(person)"></span>
                                </template>
                            </span>
                            <span class="nk-kanban-person-name" x-text="personName(person)"></span>
                        </span>
                    </template>
                    <template x-if="people(card).length > 3">
                        <span class="nk-kanban-person" :title="people(card).slice(3).map((person) => personName(person)).join(', ')">
                            <span aria-hidden="true" x-text="'+' + (people(card).length - 3)"></span>
                            <span class="nk-kanban-said" x-text="people(card).slice(3).map((person) => personName(person)).join(', ')"></span>
                        </span>
                    </template>
                </div>
            </div>
        </template>
        <template x-if="card.badge">
            <div class="nk-kanban-row">
                <span class="nk-kanban-icon" data-icon="flag"></span>
                <div class="nk-kanban-values">
                    <span class="nk-kanban-badge" :data-tone="String(card.badgeTone || card.badge).toLowerCase()" x-text="card.badge"></span>
                </div>
            </div>
        </template>
        <template x-if="card.meta">
            <div class="nk-kanban-row">
                <span class="nk-kanban-icon" data-icon="tag"></span>
                <div class="nk-kanban-values">
                    <template x-for="(metaItem, metaIndex) in (Array.isArray(card.meta) ? card.meta : [card.meta])" :key="metaIndex">
                        <span class="nk-kanban-chip" :data-tone="toneOf(metaItem)" x-text="metaItem"></span>
                    </template>
                </div>
            </div>
        </template>
        <template x-if="card.description">
            <div class="nk-kanban-row">
                <span class="nk-kanban-icon" data-icon="text"></span>
                <p class="nk-kanban-body" x-text="card.description"></p>
            </div>
        </template>
        <template x-if="card.footer || card.dueDate">
            <div class="nk-kanban-foot">
                <template x-if="card.footer">
                    <p class="nk-kanban-footer" x-text="card.footer"></p>
                </template>
                <template x-if="card.dueDate">
                    <span class="nk-kanban-due" :data-late="card.overdue ? 'true' : null">
                        <span class="nk-kanban-icon" data-icon="date"></span>
                        <span x-text="card.dueDate"></span>
                        <template x-if="card.overdue">
                            <span class="nk-kanban-said">{{ neura_trans('overdue', null, 'Overdue') }}</span>
                        </template>
                    </span>
                </template>
            </div>
        </template>
    @endif
    <div class="nk-kanban-moves" x-show="columns.length > 1">
        <template x-if="columnIndex > 0">
            <button
                type="button"
                class="nk-kanban-move"
                :aria-label="moveLabel(columnIndex - 1)"
                x-on:click.stop="moveCard(columnIndex, cardIndex, columnIndex - 1)"
            >
                <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M10 3.5 5.5 8 10 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            </button>
        </template>
        <template x-if="columnIndex < columns.length - 1">
            <button
                type="button"
                class="nk-kanban-move"
                :aria-label="moveLabel(columnIndex + 1)"
                x-on:click.stop="moveCard(columnIndex, cardIndex, columnIndex + 1)"
            >
                <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            </button>
        </template>
    </div>
</article>
