@props([
    'title' => null,
    'icon' => null,
    'expandable' => true,
    'closeable' => true,
])

{{-- What moves the window: with a pointer, or with the arrows when it has the focus. --}}
<div {{ $attributes->class('nk-window-bar') }} data-window-bar role="group" tabindex="0" aria-label="{{ neura_trans('windowBar') }}">
    @if (filled($icon))
        <span class="nk-window-icon">
            @if (is_string($icon))
                <neura::icon :name="$icon" />
            @else
                {{ $icon }}
            @endif
        </span>
    @endif

    <div class="nk-window-title">
        @if ($title !== null)
            <span class="nk-window-name" data-window-title>{{ $title }}</span>{{ $slot }}
        @else
            <span class="nk-window-name" data-window-title>{{ $slot }}</span>
        @endif
    </div>

    @if (isset($actions) && $actions->isNotEmpty())
        <div class="nk-window-actions">{{ $actions }}</div>
        @if ($expandable || $closeable)
            <span class="nk-window-divider" aria-hidden="true"></span>
        @endif
    @endif

    @if ($expandable)
        <neura::button icon="arrows-pointing-out" variant="ghost" size="sm" data-window-expand="on" aria-label="{{ neura_trans('windowExpand') }}" />
        <neura::button icon="arrows-pointing-in" variant="ghost" size="sm" data-window-expand="off" aria-label="{{ neura_trans('windowRestore') }}" />
    @endif

    @if ($closeable)
        <neura::button icon="x-mark" variant="ghost" size="sm" data-window-close="" aria-label="{{ neura_trans('close') }}" />
    @endif
</div>
