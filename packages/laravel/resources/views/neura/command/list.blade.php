@props([
    'commands' => [],
])

@php
    $commands = neura_list(is_string($commands) ? json_decode($commands, true) : $commands);
@endphp

<neura::command.items>
    @foreach($commands as $command)
        @php
            $label = $command['label'] ?? '';
            $icon = $command['icon'] ?? null;
            $kbd = $command['kbd'] ?? null;
            $action = $command['action'] ?? null;
            $wireClick = $command['wire:click'] ?? null;
            $href = $action || $wireClick ? null : $command['href'] ?? null;
            
            $attributes = new \Illuminate\View\ComponentAttributeBag();
            if ($action) {
                $attributes = $attributes->merge(['x-on:click' => $action]);
            } elseif ($wireClick) {
                $attributes = $attributes->merge(['wire:click' => $wireClick]);
            }
        @endphp
        
        <neura::command.item 
            :icon="$icon" 
            :kbd="$kbd"
            :href="$href"
            {{ $attributes }}
        >
            {{ $label }}
        </neura::command.item>
    @endforeach
</neura::command.items>

