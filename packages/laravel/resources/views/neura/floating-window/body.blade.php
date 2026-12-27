@props([
    'padding' => true,
])

<div {{ $attributes->class(['nk-window-body', 'px-4 py-4' => $padding]) }}>
    {{ $slot }}
</div>
