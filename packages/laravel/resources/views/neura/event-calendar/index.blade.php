@props([
    'events' => [],
    'view' => 'month',
    'views' => ['month', 'week', 'day', 'agenda'],
    'date' => null,
    'locale' => 'en',
    'firstDayOfWeek' => 0,
    'showOutsideDays' => true,
    'hourStart' => 0,
    'hourEnd' => 24,
    'scrollTo' => 7,
    'showMiniCalendar' => false,
    'editable' => false,
    'snap' => 15,
    'details' => false,
    'height' => '40rem',
    'rounded' => null,
    'shadow' => null,
    'size' => null,
])

@php
    use Illuminate\Support\Js;
    use Neura\Kit\Support\PackResolver;

    $on = fn ($value) => filled($value) && $value;
    $editable = $on($editable);
    $details = $on($details);
    $showMiniCalendar = $on($showMiniCalendar);

    $allowedViews = ['month', 'week', 'day', 'agenda'];
    $views = array_values(array_intersect($allowedViews, (array) $views)) ?: ['month'];
    $view = in_array($view, $views, true) ? $view : $views[0];

    $hourStart = max(0, min(23, (int) $hourStart));
    $hourEnd = max($hourStart + 1, min(24, (int) $hourEnd));
    $scrollTo = max($hourStart, min($hourEnd - 1, (int) $scrollTo));

    $initialKey = $date ? \Illuminate\Support\Carbon::parse($date)->toDateString() : now()->toDateString();

    $rounded = PackResolver::rounded($rounded ?? neura_config('event-calendar', 'rounded'));
    $shadow = PackResolver::shadow($shadow ?? neura_config('event-calendar', 'shadow'));
    $s = PackResolver::eventCalendarSize($size ?? neura_config('event-calendar', 'size'));

    // A size of the app's own may not say them.
    $barHeight = $s['barHeight'] ?? 24;
    $dayHead = $s['dayHead'] ?? 32;

    $viewLabels = ['month' => __('Month'), 'week' => __('Week'), 'day' => __('Day'), 'agenda' => __('Agenda')];
    $viewIcons = ['month' => 'squares-2x2', 'week' => 'view-columns', 'day' => 'bars-3', 'agenda' => 'list-bullet'];

    $config = [
        'events' => neura_list($events),
        'view' => $view,
        'views' => $views,
        'date' => $initialKey,
        'locale' => $locale,
        'firstDayOfWeek' => (int) $firstDayOfWeek,
        'hourStart' => $hourStart,
        'hourEnd' => $hourEnd,
        'scrollTo' => $scrollTo,
        'hourHeight' => (int) $s['hourHeight'],
        'barHeight' => (int) $barHeight,
        'dayHead' => (int) $dayHead,
        'editable' => $editable,
        'snap' => (int) $snap,
        'details' => $details,
        'words' => ['untitled' => __('Untitled'), 'allDay' => __('All day'), 'more' => __('+ :count more')],
    ];
@endphp

<div
    data-slot="event-calendar"
    x-data="neuraEventCalendar({{ Js::from($config) }})"
    wire:ignore.self
    x-on:keydown="onKey($event)"
    x-bind:data-dragging="drag ? drag.kind : null"
    {{ $attributes->class(['nk-event-calendar flex flex-col overflow-hidden border border-edge text-fg', $rounded, $shadow])->style(['height: '.$height, "--nk-ec-bar: {$barHeight}px", "--nk-ec-head: {$dayHead}px", '--nk-ec-hour: '.$s['hourHeight'].'px']) }}
>
    @if (isset($__livewire))
        <template x-ref="events" data-events="{{ json_encode(neura_list($events)) }}"></template>
    @endif

    {{-- ================= Toolbar ================= --}}
    <div class="nk-ec-toolbar flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-edge {{ $s['toolbar'] }}">
        <div class="flex items-center gap-0.5">
            <neura::button variant="ghost" size="sm" icon="chevron-left" aria-label="{{ __('Previous') }}" x-on:click="goPrev" />
            <neura::button variant="ghost" size="sm" icon="chevron-right" aria-label="{{ __('Next') }}" x-on:click="goNext" />
        </div>

        <h2 class="min-w-0 flex-1 truncate font-heading font-semibold tracking-tight text-fg {{ $s['title'] }}" x-text="title" aria-live="polite"></h2>

        <div class="flex items-center gap-2">
            <neura::button variant="outline" size="sm" x-on:click="goToday">{{ __('Today') }}</neura::button>

            @if (count($views) > 1)
                <div class="hidden items-center gap-0.5 rounded-lg bg-surface-inset p-0.5 sm:flex" role="tablist" aria-label="{{ __('Calendar view') }}">
                    @foreach ($views as $v)
                        <button
                            type="button"
                            role="tab"
                            x-on:click="setView('{{ $v }}')"
                            x-bind:aria-selected="view === '{{ $v }}'"
                            class="rounded-md px-2.5 py-1 text-ui font-medium text-fg-secondary transition-colors hover:text-fg aria-selected:bg-surface-raised aria-selected:text-fg aria-selected:shadow-sm"
                        >{{ $viewLabels[$v] }}</button>
                    @endforeach
                </div>

                {{-- Narrow: the views in a menu. --}}
                <div class="sm:hidden">
                    <neura::dropdown>
                        <x-slot:button>
                            <neura::button variant="outline" size="sm" iconAfter="chevron-down">
                                <span x-text="{{ Js::from($viewLabels) }}[view]"></span>
                            </neura::button>
                        </x-slot:button>
                        <x-slot:menu>
                            @foreach ($views as $v)
                                <neura::dropdown.item icon="{{ $viewIcons[$v] }}" x-on:click="setView('{{ $v }}')">{{ $viewLabels[$v] }}</neura::dropdown.item>
                            @endforeach
                        </x-slot:menu>
                    </neura::dropdown>
                </div>
            @endif

            @if ($slot->isNotEmpty())
                {{ $slot }}
            @endif
        </div>
    </div>

    <div class="flex min-h-0 flex-1">
        @if ($showMiniCalendar)
            <div class="hidden w-72 shrink-0 flex-col gap-4 overflow-y-auto border-e border-edge p-3 lg:flex">
                <div class="flex justify-center" x-on:date-selected="goToDate($event.detail.date)">
                    <neura::calendar
                        :value="$initialKey"
                        :locale="$locale"
                        :first-day-of-week="$firstDayOfWeek"
                        class="[&>div]:border-0 [&>div]:bg-transparent [&>div]:p-0 [&>div]:shadow-none"
                    />
                </div>

                @isset($sidebar)
                    <div class="border-t border-separator pt-4">{{ $sidebar }}</div>
                @endisset
            </div>
        @endif

        <div class="nk-ec-stage relative flex min-w-0 flex-1 flex-col" x-ref="stage">
            {{-- ================= Month ================= --}}
            @if (in_array('month', $views, true))
                <div x-show="view === 'month'" data-view="month" class="flex min-h-0 flex-1 flex-col" x-cloak>
                    <div class="grid grid-cols-7 border-b border-separator">
                        <template x-for="(wd, i) in weekDays" :key="i">
                            <div class="nk-ec-weekday {{ $s['weekday'] }}">
                                <span class="hidden sm:inline" x-text="wd.short"></span>
                                <span class="sm:hidden" x-text="wd.narrow"></span>
                            </div>
                        </template>
                    </div>

                    <div class="grid min-h-0 flex-1 auto-rows-fr" x-ref="weeks" @if ($editable) x-on:pointerdown="takeEmpty($event, 'days')" @endif>
                        <template x-for="week in monthWeeks" :key="week.key">
                            <div class="nk-ec-week">
                                <template x-for="cell in week.days" :key="cell.key">
                                    <div
                                        data-cell
                                        class="nk-ec-day"
                                        :data-outside="!cell.inMonth || null"
                                        :data-today="cell.isToday || null"
                                        :data-chosen="cell.chosen || null"
                                        x-on:click="selectDay(cell.key, $event)"
                                    >
                                        <span class="nk-ec-date {{ $s['dayNumber'] }}" x-text="cell.date" :aria-label="cell.label"></span>
                                    </div>
                                </template>

                                <template x-for="bar in week.bars" :key="bar.ev.id">
                                    <neura::event-calendar.bar :$s :$editable />
                                </template>

                                <template x-for="day in week.more" :key="day.key">
                                    <button
                                        type="button"
                                        data-event
                                        class="nk-ec-more {{ $s['eventTime'] }}"
                                        :style="{ '--at': day.column, '--lane': monthCap - 1 }"
                                        x-on:click.stop="showMore(day.key, $event)"
                                    :aria-label="moreText(day.count)"
                                    ><span class="nk-ec-more-full" x-text="moreText(day.count)"></span><span class="nk-ec-more-short" x-text="'+' + day.count"></span></button>
                                </template>
                            </div>
                        </template>
                    </div>
                </div>
            @endif

            {{-- ================= Week and day ================= --}}
            @if (array_intersect(['week', 'day'], $views))
                <div x-show="view === 'week' || view === 'day'" :data-view="view === 'day' ? 'day' : 'week'" class="flex min-h-0 flex-1 flex-col" x-cloak>
                    <div class="flex border-b border-separator" x-bind:style="{ 'padding-inline-end': scrollbar ? scrollbar + 'px' : null }">
                        <div class="shrink-0 {{ $s['gutter'] }}"></div>
                        <template x-for="column in columns" :key="column.key">
                            <button type="button" class="nk-ec-heading {{ $s['colHeader'] }}" :data-today="column.isToday || null" x-on:click="goToDate(column.key, 'day')">
                                <span x-text="column.weekday"></span>
                                <span class="nk-ec-date {{ $s['colHeaderDay'] }}" x-text="column.day"></span>
                            </button>
                        </template>
                    </div>

                    {{-- What lasts all day, or several days. --}}
                    <div x-show="allDayRow.lines > 0" class="flex border-b border-edge" x-cloak x-bind:style="{ 'padding-inline-end': scrollbar ? scrollbar + 'px' : null }">
                        <div class="flex shrink-0 items-start justify-end pe-2 pt-1.5 text-fg-secondary {{ $s['hourLabel'] }} {{ $s['gutter'] }}">{{ __('All day') }}</div>
                        <div class="nk-ec-allday" :style="{ '--days': columns.length, '--lines': allDayRow.lines }">
                            <template x-for="bar in allDayRow.bars" :key="bar.ev.id">
                                <neura::event-calendar.bar :$s :$editable />
                            </template>
                        </div>
                    </div>

                    <div x-ref="gridScroll" class="relative min-h-0 flex-1 overflow-y-auto">
                        <div class="flex" x-bind:style="{ height: gridHeight + 'px' }">
                            <div class="relative shrink-0 {{ $s['gutter'] }}">
                                <template x-for="(hour, i) in hours" :key="hour">
                                    <span x-show="hourShown(i)" class="nk-ec-hour {{ $s['hourLabel'] }}" :style="{ top: i * hourHeight + 'px' }" x-text="formatHour(hour)"></span>
                                </template>
                                <template x-if="nowVisible">
                                    <span class="nk-ec-now-time {{ $s['hourLabel'] }}" :style="{ top: nowTop + 'px' }" x-text="formatTime(now)"></span>
                                </template>
                            </div>

                            <div class="nk-ec-columns" x-ref="columns" @if ($editable) x-on:pointerdown="takeEmpty($event, 'hours')" @endif>
                                <template x-for="column in columns" :key="column.key">
                                    <div class="nk-ec-column" :data-today="column.isToday || null">
                                        <template x-for="hour in hours" :key="hour">
                                            <div class="nk-ec-slot" x-on:click="selectSlot(column.date, hour, $event)"></div>
                                        </template>

                                        <template x-for="block in column.blocks" :key="block.id">
                                            <button
                                                type="button"
                                                data-event
                                                class="nk-ec-block {{ $s['timedEvent'] }}"
                                                :data-event-id="block.id"
                                                :data-color="block.color"
                                                :data-held="block.held || null"
                                                :data-short="block.endMin - block.startMin < 40 || null"
                                                :data-tall="block.endMin - block.startMin >= 60 || null"
                                                @if ($editable) :data-editable="block.editable || null" x-on:pointerdown="takeEvent($event, block)" x-on:keydown="onEventKey($event, block)" @endif
                                                :style="blockStyle(block)"
                                                :aria-label="block.title + ', ' + formatWhen(block)"
                                                x-on:click.stop="openEvent(block, $event)"
                                            >
                                                <span class="nk-ec-title" x-text="block.title"></span>
                                                <span class="nk-ec-meta" x-show="view === 'day' || block.endMin - block.startMin >= 40" x-text="formatRange(block)"></span>
                                                <span class="nk-ec-meta" x-show="block.location && block.endMin - block.startMin >= 75" x-text="block.location"></span>
                                                @if ($editable)
                                                    <span class="nk-ec-grip" data-end="start" x-show="block.editable" x-on:pointerdown="takeEvent($event, block, 'start')"></span>
                                                    <span class="nk-ec-grip" data-end="end" x-show="block.editable" x-on:pointerdown="takeEvent($event, block, 'end')"></span>
                                                @endif
                                            </button>
                                        </template>

                                        <template x-if="column.slot">
                                            <div class="nk-ec-new {{ $s['timedEvent'] }}" :style="blockStyle(column.slot)">
                                                <span class="nk-ec-title">{{ __('New event') }}</span>
                                                <span class="nk-ec-meta" x-text="formatRange(column.slot)"></span>
                                            </div>
                                        </template>

                                        <template x-if="nowVisible && column.isToday">
                                            <div class="nk-ec-now" :style="{ top: nowTop + 'px' }"></div>
                                        </template>
                                    </div>
                                </template>
                            </div>
                        </div>
                    </div>
                </div>
            @endif

            {{-- ================= Agenda ================= --}}
            @if (in_array('agenda', $views, true))
                <div x-show="view === 'agenda'" data-view="agenda" class="min-h-0 flex-1 overflow-y-auto" x-cloak>
                    <template x-if="agendaGroups.length === 0">
                        <div class="flex h-full flex-col items-center justify-center gap-2 py-16 text-center">
                            <neura::icon name="calendar" class="size-8 text-fg-disabled" />
                            <p class="text-ui text-fg-muted">{{ __('No events this month') }}</p>
                        </div>
                    </template>

                    <template x-for="group in agendaGroups" :key="group.key">
                        <section class="nk-ec-agenda-day {{ $s['agendaRow'] }}" :data-today="group.isToday || null" :aria-label="group.label">
                            <div class="flex shrink-0 items-baseline gap-2 {{ $s['agendaDate'] }}">
                                <span class="nk-ec-date {{ $s['agendaDayNum'] }}" x-text="group.day"></span>
                                <span class="text-xs text-fg-secondary" x-text="group.weekday"></span>
                            </div>
                            <div class="flex min-w-0 flex-1 flex-col gap-0.5">
                                <template x-for="ev in group.entries" :key="ev.id + group.key">
                                    <button type="button" data-event class="nk-ec-row nk-ec-agenda-row" :data-event-id="ev.id" :data-color="ev.color" x-on:click.stop="openEvent(ev, $event)" @if ($editable) x-on:keydown="onEventKey($event, ev)" @endif>
                                        <span class="nk-ec-dot"></span>
                                        <span class="nk-ec-row-time" x-text="ev.allDay ? @js(__('All day')) : formatRange(ev)"></span>
                                        <span class="min-w-0 truncate text-ui font-medium text-fg" x-text="ev.title"></span>
                                        <span class="nk-ec-row-place" x-text="ev.location" x-show="ev.location"></span>
                                    </button>
                                </template>
                            </div>
                        </section>
                    </template>
                </div>
            @endif

            {{-- ================= Every event of a day ================= --}}
            <template x-if="moreDay">
                <div>
                    <div class="absolute inset-0 z-30" x-on:click="moreDay = null"></div>
                    <div
                        class="nk-ec-card nk-menu-motion w-64 p-1.5"
                        data-side="bottom"
                        data-align="start"
                        role="dialog"
                        :aria-label="moreDay.label"
                        x-bind:style="{ left: Math.max(8, Math.min(moreDay.x, $refs.stage.clientWidth - 264)) + 'px', top: Math.max(8, Math.min(moreDay.y, $refs.stage.clientHeight - 268)) + 'px' }"
                    >
                        <div class="flex items-center justify-between ps-2 pb-1">
                            <span class="text-ui font-semibold text-fg" x-text="moreDay.label"></span>
                            <neura::button variant="ghost" size="xs" icon="x-mark" x-on:click="moreDay = null" aria-label="{{ __('Close') }}" />
                        </div>
                        <div class="flex max-h-56 flex-col gap-px overflow-y-auto">
                            <template x-for="ev in dayEntries(moreDay.key)" :key="ev.id">
                                <button
                                    type="button"
                                    data-event
                                    class="nk-ec-row"
                                    :data-color="ev.color"
                                    x-on:click.stop="openEvent(ev, $event)"
                                    @if ($editable) x-on:pointerdown="takeEvent($event, ev, 'move', moreDay.key)" @endif
                                >
                                    <span class="nk-ec-dot"></span>
                                    <span class="min-w-0 flex-1 truncate text-ui text-fg" x-text="ev.title"></span>
                                    <span class="shrink-0 text-xs tabular-nums text-fg-secondary" x-show="!ev.long" x-text="formatTime(ev.start)"></span>
                                </button>
                            </template>
                        </div>
                    </div>
                </div>
            </template>

            {{-- ================= About one event ================= --}}
            @if ($details)
                <template x-for="ev in (shownEntry ? [shownEntry] : [])" :key="ev.id">
                    <div>
                        <div class="absolute inset-0 z-30" x-on:click="shown = null"></div>
                        <div
                            class="nk-ec-card nk-menu-motion w-72"
                            role="dialog"
                            tabindex="-1"
                            x-init="$el.focus({ preventScroll: true })"
                            :aria-label="ev.title"
                            :data-side="shown?.above ? 'top' : 'bottom'"
                            data-align="start"
                            :data-color="ev.color"
                            x-bind:style="{ left: Math.max(8, Math.min(shown?.x ?? 0, $refs.stage.clientWidth - 296)) + 'px', [shown?.above ? 'bottom' : 'top']: (shown?.y ?? 0) + 6 + 'px' }"
                        >
                            <div class="flex items-start gap-2.5 p-3 pb-2.5">
                                <span class="nk-ec-dot mt-1.5"></span>
                                <div class="min-w-0 flex-1">
                                    <p class="break-words text-sm font-semibold leading-snug text-fg" x-text="ev.title"></p>
                                    <p class="mt-0.5 text-xs tabular-nums text-fg-secondary" x-text="formatWhen(ev)"></p>
                                </div>
                                <neura::button variant="ghost" size="xs" icon="x-mark" class="-me-1 -mt-1" x-on:click="shown = null" aria-label="{{ __('Close') }}" />
                            </div>
                            <div class="flex flex-col gap-1.5 px-3 pb-3 text-xs text-fg-secondary" x-show="ev.location || ev.description">
                                <p class="flex items-center gap-2.5" x-show="ev.location"><neura::icon name="map-pin" class="size-3.5 shrink-0 text-fg-muted" /><span class="min-w-0 truncate" x-text="ev.location"></span></p>
                                <p class="flex gap-2.5" x-show="ev.description"><neura::icon name="bars-3-bottom-left" class="mt-px size-3.5 shrink-0 text-fg-muted" /><span class="line-clamp-4 min-w-0 whitespace-pre-line" x-text="ev.description"></span></p>
                            </div>
                            @if ($editable)
                                <div class="flex gap-1.5 border-t border-separator p-1.5" x-show="ev.editable">
                                    <neura::button variant="ghost" size="sm" icon="pencil-square" x-on:click="ask('event-edit', ev)">{{ __('Edit') }}</neura::button>
                                    <neura::button variant="danger-ghost" size="sm" icon="trash" class="ms-auto" x-on:click="ask('event-delete', ev)">{{ __('Delete') }}</neura::button>
                                </div>
                            @endif
                        </div>
                    </div>
                </template>
            @endif
        </div>
    </div>

    {{-- What is dragged over days, under the pointer. --}}
    <div class="nk-ec-carried" x-ref="carried" popover="manual" aria-hidden="true" x-show="carriedText" :data-away="drag?.away || null">
        <div class="nk-ec-carried-card" :data-color="carriedText ? carriedText.color : null">
            <span class="nk-ec-dot"></span>
            <span class="min-w-0 truncate" x-text="carriedText?.title"></span>
            <span class="nk-ec-carried-copy" x-show="carriedText?.copy">+</span>
        </div>
        <span class="nk-ec-carried-place" x-show="carriedText?.place" x-text="carriedText?.place"></span>
    </div>
    <span class="sr-only" role="status" x-text="announcement"></span>
</div>
