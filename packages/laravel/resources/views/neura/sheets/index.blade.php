@props([
    'value' => null,
    'name' => null,
    'title' => null, // Written over the menus, and the name of the files taken from it.
    'label' => null, // For screen readers, when there is no title.
    'height' => null, // A length, or 'fill' for all the room the parent has.
    'menubar' => true,
    'toolbar' => true,
    'formulaBar' => true,
    'tabs' => true,
    'templates' => true, // The ready-made workbooks offered: true, false, or a list of ids and of ['name', 'text', 'value'].
    'readonly' => false,
    'currency' => null,
    'locale' => null,
    'debounce' => 300,
    'rounded' => null,
    'shadow' => null,
])

{{--
    A spreadsheet: sheets, formulas, formats, filters, drop-down lists.

        <neura::sheets wire:model="budget" title="Budget" />
        <neura::sheets :value="['data' => [['Item', 'Price'], ['Desk', 240]]]" name="quote" />

    What it holds is an array: `sheets`, each with a `name` and its cells by their place, or `data`, plain rows.
    A cell worked out by a formula keeps its last value, so that PHP reads it without working it out.
--}}
@php
    use Neura\Kit\Support\PackResolver;
    use Neura\Kit\Support\Words;

    $entangle = isset($__livewire) ? $attributes->whereStartsWith('wire:model')->first() : null;
    $size = $height ?? neura_config('sheets', 'height') ?? '36rem';
    $fill = $size === 'fill';
    $config = [
        'words' => Words::of('office', 'sheets'),
        'locale' => str_replace('_', '-', (string) ($locale ?? app()->getLocale())),
        'currency' => (string) ($currency ?? neura_config('sheets', 'currency') ?? '$'),
        'editable' => ! filter_var($readonly, FILTER_VALIDATE_BOOLEAN),
        'menubar' => filter_var($menubar, FILTER_VALIDATE_BOOLEAN),
        'toolbar' => filter_var($toolbar, FILTER_VALIDATE_BOOLEAN),
        'formulaBar' => filter_var($formulaBar, FILTER_VALIDATE_BOOLEAN),
        'tabs' => filter_var($tabs, FILTER_VALIDATE_BOOLEAN),
        'templates' => $templates,
        'title' => $title,
        'label' => $label,
        'debounce' => (int) $debounce,
    ];
@endphp

<div
    x-data="neuraSheets({
        state: @if ($entangle) @entangle($entangle).live @else @js($value) @endif,
        ...@js($config),
    })"
    wire:ignore
    data-slot="sheets"
    {{ $attributes->whereDoesntStartWith('wire:model')->class([
        'nk-office nk-sheets not-prose relative flex w-full flex-col overflow-hidden border border-edge bg-surface text-fg',
        'h-full min-h-0' => $fill,
        PackResolver::rounded($rounded ?? neura_config('sheets', 'rounded')),
        PackResolver::shadow($shadow ?? neura_config('sheets', 'shadow')),
    ])->style(['height: '.(is_numeric($size) ? $size.'px' : $size) => ! $fill]) }}
>
    @if ($name)
        <input type="hidden" name="{{ $name }}" data-value />
    @endif
</div>
