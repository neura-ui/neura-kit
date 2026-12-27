<?php

namespace Neura\Kit\Packs\EventCalendar;

use Neura\Kit\Packs\BasePack;

class Size extends BasePack
{
    /**
     * Density tokens for the event calendar.
     *
     * Every branch lists complete class literals so Tailwind can scan them.
     * `hourHeight`, `barHeight` (an event of the month) and `dayHead` (the top of its days)
     * are plain pixel values, for the script and the style sheet.
     */
    public static function default(): array
    {
        return [
            'sm' => [
                'hourHeight' => 44,
                'barHeight' => 18,
                'dayHead' => 26,
                'toolbar' => 'px-2.5 py-2 sm:px-3',
                'title' => 'text-sm sm:text-base',
                'weekday' => 'px-1.5 py-1.5 text-mini',
                'monthCell' => 'p-1 gap-0.5',
                'dayNumber' => 'size-5 text-mini',
                'event' => 'px-1.5 text-mini',
                'eventDot' => 'size-1.5',
                'eventTime' => 'text-micro',
                'colHeader' => 'py-1.5',
                'colHeaderDay' => 'size-6 text-xs',
                'gutter' => 'w-12 sm:w-14',
                'hourLabel' => 'text-micro',
                'timedEvent' => 'px-1 py-0.5 text-mini',
                'agendaRow' => 'gap-2 px-2 py-1.5 sm:gap-4 sm:px-3',
                'agendaDate' => 'w-14 sm:w-16',
                'agendaDayNum' => 'size-7 text-sm',
            ],
            'md' => [
                'hourHeight' => 56,
                'barHeight' => 21,
                'dayHead' => 30,
                'toolbar' => 'px-3 py-2.5 sm:px-4',
                'title' => 'text-base sm:text-lg',
                'weekday' => 'px-2 py-2 text-xs',
                'monthCell' => 'p-1.5 gap-1',
                'dayNumber' => 'size-6 text-xs',
                'event' => 'px-1.5 text-xs',
                'eventDot' => 'size-1.5',
                'eventTime' => 'text-mini',
                'colHeader' => 'py-2',
                'colHeaderDay' => 'size-7 text-sm',
                'gutter' => 'w-14 sm:w-16',
                'hourLabel' => 'text-mini',
                'timedEvent' => 'px-1.5 py-1 text-xs',
                'agendaRow' => 'gap-3 px-2.5 py-2 sm:gap-6 sm:px-4',
                'agendaDate' => 'w-16 sm:w-20',
                'agendaDayNum' => 'size-8 text-base',
            ],
            'lg' => [
                'hourHeight' => 72,
                'barHeight' => 24,
                'dayHead' => 36,
                'toolbar' => 'px-4 py-3 sm:px-5',
                'title' => 'text-lg sm:text-xl',
                'weekday' => 'px-2.5 py-2.5 text-sm',
                'monthCell' => 'p-2 gap-1.5',
                'dayNumber' => 'size-7 text-sm',
                'event' => 'px-2 text-sm',
                'eventDot' => 'size-2',
                'eventTime' => 'text-xs',
                'colHeader' => 'py-2.5',
                'colHeaderDay' => 'size-8 text-base',
                'gutter' => 'w-16 sm:w-20',
                'hourLabel' => 'text-xs',
                'timedEvent' => 'px-2 py-1.5 text-sm',
                'agendaRow' => 'gap-4 px-3 py-2.5 sm:gap-8 sm:px-5',
                'agendaDate' => 'w-20 sm:w-24',
                'agendaDayNum' => 'size-9 text-lg',
            ],
        ];
    }
}
