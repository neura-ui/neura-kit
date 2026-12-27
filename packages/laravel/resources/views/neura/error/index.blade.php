@props([
    'name' => null,
    'messages' => [],
])

@php
    $errorMessages = [];

    if ($name && $errors->has($name)) {
        // `documents.*` gives the messages of each file, by its key.
        $errorMessages = array_merge($errorMessages, Arr::flatten($errors->get($name)));
    }

    if (filled($messages)) {
        $errorMessages = array_merge($errorMessages, Arr::wrap($messages));
    }

    $errorMessages = array_values(array_filter(array_unique($errorMessages)));

    $hasSlotContent = ! $slot->isEmpty();
    $hasErrors = ! empty($errorMessages) || $hasSlotContent;

    $classes = [
        '[&>[data-slot=icon]]:!text-red-600 [&>[data-slot=icon]]:dark:!text-red-400',
        'mt-2 text-sm text-red-600 dark:text-red-400',
        'flex items-start gap-2',
        'hidden' => !$hasErrors,
    ];
@endphp

@if ($hasErrors)
    <div
        aria-live="polite"
        role="alert"
        {{ $attributes->merge(['class' => Arr::toCssClasses($classes)]) }}
        data-slot="error"
    >
        <neura::icon name="exclamation-circle" class="w-4 h-4 mt-0.5" />
        <div class="flex-1">
            @if (! empty($errorMessages))
                @if (count($errorMessages) === 1)
                    <span>{{ $errorMessages[0] }}</span>
                @else
                    <ul class="list-disc list-inside space-y-1">
                        @foreach ($errorMessages as $message)
                            <li>{{ $message }}</li>
                        @endforeach
                    </ul>
                @endif
            @else
                {{ $slot }}
            @endif
        </div>
    </div>
@endif