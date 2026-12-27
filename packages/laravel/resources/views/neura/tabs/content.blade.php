@neuraAware('tabs', ['defaultTab' => null])

@props([
    'value' => null,
])

@php
    $hidden = filled($defaultTab) && (string) $value !== (string) $defaultTab;
@endphp

{{--
    No leave transition: the panel going away would hold its place while the
    next one fades in under it, and the page would jump when it finally left.
--}}
<div
    x-show="String(activeTab ?? '') === @js((string) $value)"
    x-transition:enter="transition-[opacity,translate] duration-standard ease-enter motion-reduce:transition-none"
    x-transition:enter-start="opacity-0 translate-x-[calc(var(--nk-tab-dir,1)*0.5rem)]"
    x-transition:enter-end="opacity-100 translate-x-0"
    role="tabpanel"
    :aria-hidden="String(activeTab ?? '') !== @js((string) $value)"
    {{ $attributes->merge(['class' => 'mt-6', 'style' => $hidden ? 'display: none;' : null]) }}
    data-slot="tab-content"
>
    {{ $slot }}
</div>
