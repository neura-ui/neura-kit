@props([
    'value' => null,
    'name' => null,
    'title' => null, // Written over the menus, and the name of the page that is printed.
    'label' => null, // For screen readers, when there is no title.
    'height' => null, // A length, or 'fill' for all the room the parent has.
    'menubar' => true,
    'toolbar' => true,
    'strip' => true, // The small slides at the side.
    'notes' => true, // What the speaker says, under the slide.
    'templates' => true, // The ready-made decks offered: true, false, or a list of ids and of ['name', 'text', 'value'].
    'locale' => null, // The language of the ready-made decks.
    'readonly' => false,
    'debounce' => 300,
    'rounded' => null,
    'shadow' => null,
])

{{--
    A deck of slides: texts, shapes, pictures, tables, themes, notes, and the show itself.

        <neura::slides wire:model="deck" title="Launch" />
        <neura::slides :value="[['title' => 'Launch', 'subtitle' => 'May 2027'], ['title' => 'Why', 'body' => ['Faster', 'Simpler']]]" />

    What it holds is an array: `theme`, `ratio` and `slides`. A slide is given by what it says (`title`, `body`, `picture`…)
    and laid out by its `layout`, or thing by thing in `items`, placed on 1280 by 720.
--}}
@php
    use Neura\Kit\Support\PackResolver;
    use Neura\Kit\Support\Words;

    $entangle = isset($__livewire) ? $attributes->whereStartsWith('wire:model')->first() : null;
    $size = $height ?? neura_config('slides', 'height') ?? '42rem';
    $fill = $size === 'fill';
    $config = [
        'words' => Words::of('office', 'slides'),
        'editable' => ! filter_var($readonly, FILTER_VALIDATE_BOOLEAN),
        'menubar' => filter_var($menubar, FILTER_VALIDATE_BOOLEAN),
        'toolbar' => filter_var($toolbar, FILTER_VALIDATE_BOOLEAN),
        'strip' => filter_var($strip, FILTER_VALIDATE_BOOLEAN),
        'notes' => filter_var($notes, FILTER_VALIDATE_BOOLEAN),
        'templates' => $templates,
        'locale' => str_replace('_', '-', (string) ($locale ?? app()->getLocale())),
        'title' => $title,
        'label' => $label,
        'debounce' => (int) $debounce,
    ];
@endphp

<div
    x-data="neuraSlides({
        state: @if ($entangle) @entangle($entangle).live @else @js($value) @endif,
        ...@js($config),
    })"
    wire:ignore
    data-slot="slides"
    role="region"
    aria-label="{{ $label ?? $title ?? neura_trans('slidesTitle') }}"
    {{ $attributes->whereDoesntStartWith('wire:model')->class([
        'nk-office nk-slides not-prose relative flex w-full flex-col overflow-hidden border border-edge bg-surface text-fg',
        'h-full min-h-0' => $fill,
        PackResolver::rounded($rounded ?? neura_config('slides', 'rounded')),
        PackResolver::shadow($shadow ?? neura_config('slides', 'shadow')),
    ])->style(['height: '.(is_numeric($size) ? $size.'px' : $size) => ! $fill]) }}
>
    @if ($name)
        <input type="hidden" name="{{ $name }}" data-value />
    @endif
</div>
