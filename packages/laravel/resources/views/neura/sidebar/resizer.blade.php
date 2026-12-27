@props([
    'width' => 256,
    'min' => 200,
    'max' => 420,
])

{{-- The edge of a `resizable` sidebar. Drag it, or use the arrows; double-click it to go back to the first width. --}}
@php
    $min = max(64, (int) $min);
    $max = max($min, (int) $max);
    $width = min($max, max($min, (int) $width));
@endphp

<div
    x-data="neuraSidebarResizer({{ Illuminate\Support\Js::from(['width' => $width, 'min' => $min, 'max' => $max]) }})"
    x-on:pointerdown="sidebarGrab($event)"
    x-on:dblclick="sidebarReset()"
    x-on:click.stop
    x-on:keydown="sidebarKey($event)"
    x-bind:aria-valuenow="sidebarSize"
    class="nk-sidebar-resizer"
    data-slot="sidebar-resizer"
    role="separator"
    tabindex="0"
    aria-orientation="vertical"
    aria-label="{{ neura_trans('resizeSidebar') }}"
    aria-valuemin="{{ $min }}"
    aria-valuemax="{{ $max }}"
    aria-valuenow="{{ $width }}"
></div>
<script>
    // Before the first paint: the page does not move when its scripts come.
    (function () {
        var kept = NaN;
        try { kept = parseFloat(localStorage.getItem('_x_sidebarWidth')); } catch (e) {}
        document.documentElement.style.setProperty('--nk-sidebar-size', Math.min({{ $max }}, Math.max({{ $min }}, isNaN(kept) ? {{ $width }} : kept)) + 'px');
    })();
</script>
