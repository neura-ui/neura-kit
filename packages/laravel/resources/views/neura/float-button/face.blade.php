{{-- The button with its tooltip: what a float button and a menu share. --}}
@if (filled($hint) || filled($kbd ?? null))
    <neura::tooltip :content="$hint" :kbd="$kbd ?? null" :position="$side" :offset="10">
        @include('neura::float-button.pressed')
    </neura::tooltip>
@else
    @include('neura::float-button.pressed')
@endif
