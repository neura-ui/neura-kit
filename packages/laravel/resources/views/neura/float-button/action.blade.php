{{-- An action as it is drawn: with its name above or below the button, as an icon and a tooltip beside it. --}}
@php
    use Neura\Kit\Support\FloatButton;

    $tone = strtolower((string) $color);
    $tone = preg_match('/^[a-z0-9-]+$/', $tone) && $tone !== 'neutral' ? $tone : '';
    $count = FloatButton::count($badge);
    $href = $action->get('href');

    $action = $action->except('href')->class('nk-fab-action')->merge([
        'role' => 'menuitem',
        'tabindex' => '-1',
        ...($tone !== '' ? ['style' => "--nk-fab-tone: var(--color-{$tone}-600); --nk-fab-tone-dark: var(--color-{$tone}-400);", 'data-tone' => ''] : []),
        ...($upright ? [] : ['aria-label' => filled($count) ? "{$label}, {$count}" : $label]),
        ...($disabled ? ['disabled' => true, 'aria-disabled' => 'true'] : []),
    ]);
@endphp

@if ($upright)
    <neura::button.abstract :href="$disabled ? null : $href" :attributes="$action">
        @if (filled($icon))
            <neura::icon :name="$icon" variant="mini" class="size-4 shrink-0" />
        @endif
        <span class="nk-fab-name">{{ $label }}</span>
        @if (filled($count))
            <span class="nk-fab-tally">{{ $count }}</span>
        @elseif ($count === '')
            <span class="nk-fab-tally" data-dot aria-hidden="true"></span>
        @endif
    </neura::button.abstract>
@else
    <neura::tooltip :content="$label" :position="$hintSide" :offset="8">
        <neura::button.abstract :href="$disabled ? null : $href" :attributes="$action" data-square>
            <neura::icon :name="$icon ?: 'ellipsis-horizontal'" variant="mini" class="size-4 shrink-0" />
        </neura::button.abstract>
    </neura::tooltip>
@endif
