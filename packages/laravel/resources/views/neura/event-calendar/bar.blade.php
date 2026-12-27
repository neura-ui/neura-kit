{{-- An event over days: in a week of the month, or above the hours. --}}
@props([
    's' => [],
    'editable' => false,
])

<button
    type="button"
    data-event
    class="nk-ec-bar {{ $s['event'] }}"
    :data-event-id="bar.ev.id"
    :data-color="bar.ev.color"
    :data-long="bar.ev.long || null"
    :data-held="bar.ev.held || null"
    :data-before="bar.before || null"
    :data-after="bar.after || null"
    @if ($editable) :data-editable="bar.ev.editable || null" x-on:pointerdown="takeEvent($event, bar.ev)" x-on:keydown="onEventKey($event, bar.ev)" @endif
    :style="barStyle(bar)"
    :aria-label="bar.ev.title + ', ' + formatWhen(bar.ev)"
    x-on:click.stop="openEvent(bar.ev, $event)"
>
    <span class="nk-ec-dot" x-show="!bar.ev.long"></span>
    <span class="nk-ec-title" x-text="bar.ev.title"></span>
    <span class="nk-ec-time {{ $s['eventTime'] }}" x-show="!bar.ev.allDay" x-text="formatTime(bar.ev.start)"></span>
    @if ($editable)
        <span class="nk-ec-grip" data-end="start" x-show="bar.ev.editable && bar.ev.long && !bar.before" x-on:pointerdown="takeEvent($event, bar.ev, 'start')"></span>
        <span class="nk-ec-grip" data-end="end" x-show="bar.ev.editable && bar.ev.long && !bar.after" x-on:pointerdown="takeEvent($event, bar.ev, 'end')"></span>
    @endif
</button>
