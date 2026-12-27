@props([
    'href' => null,
    'as' => null,
])

@php
    $type = match (true) {
        $as === 'form' => 'form',
        $as === 'div' && !$href => 'div',
        $as === 'span' && !$href => 'span',
        $as === 'a' || $href => 'a',
        default => 'button',
    };
@endphp

@switch($type)
    @case('form')
        <form {{ $attributes }}>
            {{ $slot }}
        </form>
        @break

    @case('div')
        <div {{ $attributes }}>
            {{ $slot }}
        </div>
        @break

    {{-- Inside a link or a button, where another one has no place. --}}
    @case('span')
        <span {{ $attributes }}>
            {{ $slot }}
        </span>
        @break

    @case('a')
        {{-- Out of the attributes of a button, it comes escaped: once is enough. --}}
        <a href="{!! e($href, false) !!}" {{ $attributes }}>
            {{ $slot }}
        </a>
        @break

    @default
        <button {{ $attributes->merge(['type' => 'button']) }}>
            {{ $slot }}
        </button>
@endswitch
