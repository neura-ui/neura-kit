@props([
    'variant' => 'default',
    'draggable' => true,
    'onCardClick' => null,
])

@php
    $cardStyles = match ($variant) {
        'compact' => 'rounded-lg border border-black/[0.06] dark:border-white/[0.08] bg-surface p-3 shadow-[0_1px_2px_rgb(0_0_0/0.04)] dark:shadow-[0_1px_2px_rgb(0_0_0/0.25)] ring-1 ring-black/[0.02] dark:ring-white/[0.03]',
        'flat' => 'rounded-xl border border-edge bg-surface-raised p-4',
        'outlined' => 'rounded-xl border border-edge bg-surface p-4 shadow-sm',
        default => 'rounded-2xl border border-black/[0.06] dark:border-white/[0.08] bg-surface p-4 shadow-[0_1px_3px_rgb(0_0_0/0.04),0_1px_2px_-1px_rgb(0_0_0/0.03)] dark:shadow-[0_1px_3px_rgb(0_0_0/0.3)] ring-1 ring-black/[0.02] dark:ring-white/[0.03]',
    };
@endphp

<article
    :draggable="@js($draggable)"
    x-on:dragstart="handleDragStart(columnIndex, cardIndex, $event)"
    x-on:dragend="handleDragEnd($event)"
    x-on:dragover.prevent="handleCardDragOver(columnIndex, cardIndex, $event)"
    x-on:dragleave="handleCardDragLeave(columnIndex, cardIndex)"
    x-on:drop="handleCardDrop(columnIndex, cardIndex, $event)"
    x-on:click.stop="if (@js($onCardClick) && !justDragged) { if (typeof $wire !== 'undefined' && $wire) { $wire.call(@js($onCardClick), card, columnIndex, cardIndex) } else { $dispatch('kanban-card-clicked', { card, columnIndex, cardIndex }) } }"
    :class="[
        'group relative flex flex-col gap-2.5 {{ $cardStyles }} transition-all duration-200',
        draggedFromColumn === columnIndex && draggedFromIndex === cardIndex
            ? 'opacity-40 scale-[0.98] ring-2 ring-primary-500/40 shadow-lg'
            : 'hover:border-edge-hover hover:shadow-md hover:-translate-y-0.5',
        isCardDropTarget(columnIndex, cardIndex, 'before') ? 'before:absolute before:inset-x-0 before:-top-1.5 before:h-0.5 before:rounded-full before:bg-primary-500 before:content-[\'\']' : '',
        isCardDropTarget(columnIndex, cardIndex, 'after') ? 'after:absolute after:inset-x-0 after:-bottom-1.5 after:h-0.5 after:rounded-full after:bg-primary-500 after:content-[\'\']' : '',
        @js($draggable) ? 'cursor-grab active:cursor-grabbing' : (@js($onCardClick) ? 'cursor-pointer' : '')
    ]"
>
    <template x-if="card.cover || card.color">
        <div class="absolute inset-y-3 left-0 w-1 rounded-full" :style="{ backgroundColor: card.cover || card.color }"></div>
    </template>

    <div class="flex items-start justify-between gap-3" :class="(card.cover || card.color) ? 'pl-2' : ''">
        <div class="min-w-0 space-y-1">
            <p class="text-sm font-semibold text-fg leading-snug" x-text="card.title || ''"></p>
            <template x-if="card.subtitle">
                <p class="text-xs text-fg-muted truncate" x-text="card.subtitle"></p>
            </template>
        </div>
        <template x-if="card.badge">
            <span
                class="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                :class="badgeTone(card.badge)"
                x-text="card.badge"
            ></span>
        </template>
    </div>

    <template x-if="card.description">
        <p class="text-xs leading-relaxed text-fg-muted line-clamp-3" x-text="card.description"></p>
    </template>

    <template x-if="card.meta && (Array.isArray(card.meta) ? card.meta.length : card.meta)">
        <div class="flex flex-wrap gap-1.5">
            <template x-for="(metaItem, metaIndex) in (Array.isArray(card.meta) ? card.meta : [card.meta])" :key="metaIndex">
                <span class="rounded-md bg-surface-inset px-2 py-0.5 text-[11px] font-medium text-fg-muted" x-text="metaItem"></span>
            </template>
        </div>
    </template>

    <template x-if="card.assignees && card.assignees.length || card.dueDate">
        <div class="flex items-center justify-between gap-2 pt-0.5">
            <template x-if="card.assignees && card.assignees.length">
                <div class="flex -space-x-2">
                    <template x-for="(assignee, assigneeIndex) in card.assignees.slice(0, 4)" :key="assigneeIndex">
                        <span
                            class="inline-flex size-6 items-center justify-center rounded-full border-2 border-surface bg-surface-inset text-[10px] font-semibold text-fg-secondary"
                            :title="typeof assignee === 'string' ? assignee : (assignee.name || '')"
                            x-text="assigneeInitials(assignee)"
                        ></span>
                    </template>
                </div>
            </template>
            <template x-if="card.dueDate">
                <span
                    class="inline-flex items-center gap-1 text-[11px] font-medium text-fg-muted"
                    :class="!(card.assignees && card.assignees.length) ? 'ml-auto' : ''"
                >
                    <neura::icon name="calendar-days" class="size-3.5 opacity-70" />
                    <span x-text="card.dueDate"></span>
                </span>
            </template>
        </div>
    </template>

    <template x-if="card.footer">
        <div class="border-t border-edge/60 pt-2 text-[11px] text-fg-disabled" x-text="card.footer"></div>
    </template>
</article>
