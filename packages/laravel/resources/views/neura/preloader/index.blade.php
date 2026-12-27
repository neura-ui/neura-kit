@props([
    'label' => null,
    'indicator' => null,
    'orbState' => null,
    'orbSize' => null,
    'spinnerVariant' => 'ring',
    'logo' => null,
    'logoLight' => null,
    'logoDark' => null,
    'brand' => null,
    'autoHide' => null,
    'minDuration' => null,
    'zIndex' => 100,
    'overlay' => null,
])

@php
    use Illuminate\Support\Arr;

    $indicator = $indicator ?: (neura_config('preloader', 'indicator') ?: 'mark');
    $orbState = $orbState ?: (neura_config('preloader', 'orbState') ?: 'working');
    $orbSize = $orbSize ?: (neura_config('preloader', 'orbSize') ?: 72);
    $minDuration = $minDuration !== null
        ? (int) $minDuration
        : (int) (neura_config('preloader', 'minDuration') ?: 400);
    $autoHide = $autoHide !== null
        ? filter_var($autoHide, FILTER_VALIDATE_BOOLEAN)
        : (bool) (neura_config('preloader', 'autoHide') ?? true);
    $overlay = $overlay !== null
        ? filter_var($overlay, FILTER_VALIDATE_BOOLEAN)
        : true;
    $label = $label ?? neura_trans('loading');

    $hasBrand = filled($brand) || filled($logo) || filled($logoLight) || filled($logoDark);
    $markLight = $logoLight ?: $logo;
    $markDark = $logoDark ?: $logo ?: $logoLight;

    $shellClasses = Arr::toCssClasses([
        'nk-preloader flex flex-col items-center justify-center gap-6',
        'bg-surface text-fg',
        'transition-opacity duration-standard ease-enter motion-reduce:transition-none',
        'fixed inset-0 overflow-hidden' => $overlay,
        'relative min-h-72 w-full overflow-hidden rounded-2xl border border-dashed border-edge' => ! $overlay,
    ]);
@endphp

<div
    data-slot="preloader"
    data-nk-preloader
    data-indicator="{{ $indicator }}"
    role="status"
    aria-live="polite"
    aria-busy="true"
    x-data="neuraPreloader({
        autoHide: @js($autoHide),
        minDuration: @js($minDuration),
        remove: @js($overlay),
    })"
    x-show="visible"
    x-transition:leave="transition ease-standard duration-standard motion-reduce:transition-none"
    x-transition:leave-start="opacity-100"
    x-transition:leave-end="opacity-0"
    {{ $attributes->class([$shellClasses])->merge($overlay ? ['style' => "z-index: {$zIndex}"] : []) }}
>
    @if ($indicator === 'mark')
        <div class="nk-preloader-scene">
            <div class="nk-preloader-stage">
                <span class="nk-preloader-field" aria-hidden="true"></span>
                {{-- The mark twice: pale, and the ink that fills it. --}}
                <div class="nk-preloader-mark">
                    @foreach (['ghost', 'ink'] as $layer)
                        <span class="nk-preloader-{{ $layer }}" aria-hidden="true">
                            <span>
                                @if ($markLight || $markDark)
                                    @if ($markLight)
                                        <img src="{{ $markLight }}" alt="" class="nk-preloader-logo dark:hidden">
                                    @endif
                                    @if ($markDark)
                                        <img src="{{ $markDark }}" alt="" class="nk-preloader-logo hidden dark:block">
                                    @endif
                                @else
                                    <svg class="nk-preloader-logo" viewBox="0 0 64 68" fill="none">
                                        <path d="M1 58V14L15 1l17 12L49 1l14 11v46l-14 9-17-11-17 11Z" />
                                        <path d="M49 1v25l14 11V12Z M15 1 1 14l62 44V37Z M15 67V47l17 9Z" fill="currentColor" />
                                    </svg>
                                @endif
                            </span>
                        </span>
                    @endforeach
                </div>
            </div>

            @if (filled($brand))
                <p class="nk-preloader-word">{{ $brand }}</p>
            @endif

            @if (filled($label))
                <p class="nk-preloader-label">{{ $label }}</p>
            @endif
        </div>
    @else
        @if ($hasBrand)
            <div class="shrink-0">
                <neura::brand
                    :name="$brand"
                    :logo="$logo"
                    :logoLight="$logoLight"
                    :logoDark="$logoDark"
                    class="justify-center"
                />
            </div>
        @endif

        <div class="flex flex-col items-center gap-4">
            @if ($indicator === 'orb')
                <neura::orb state="{{ $orbState }}" :size="(int) $orbSize" color="muted" />
            @elseif ($indicator === 'spinner')
                <neura::spinner variant="{{ $spinnerVariant }}" size="xl" color="primary" />
            @endif

            @if (filled($label))
                <p class="nk-preloader-label">{{ $label }}</p>
            @endif
        </div>
    @endif

    {{ $slot }}
</div>
