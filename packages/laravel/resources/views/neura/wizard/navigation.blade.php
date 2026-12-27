@neuraAware('wizard', [
    'steps' => null,
    'stepProperty' => null,
    'totalSteps' => null,
    'currentStep' => null,
    'id' => null,
])

@props([
    'showPrevious' => true,
    'showNext' => true,
    'previousLabel' => 'Back',
    'nextLabel' => 'Next',
    'finishLabel' => 'Finish',
    'steps' => [],
    'totalSteps' => null,
    'stepProperty' => 'step',
    'currentStep' => 1,
    'id' => null,
    'showCancel' => false,
    'cancelUrl' => null,
    'cancelLabel' => 'Cancel',
    'showCompleteButton' => true,
    'showCounter' => false,
    'completeLabel' => null,
    'completeUrl' => null,
    'cancelVariant' => 'ghost',
    'previousVariant' => 'outline',
    'nextVariant' => 'primary',
    'finishVariant' => 'primary',
    'completeVariant' => null,
    'previousAction' => 'previous',
    'nextAction' => 'next',
    'completeAction' => 'complete',
    'restartAction' => 'restart',
])

@php
    use Illuminate\View\ComponentAttributeBag;
    use Neura\Kit\Support\Wizard\State;

    $completeVariant ??= $finishVariant;
    $total = $totalSteps ?? (count(neura_list($steps)) ?: 4);

    // Without a Livewire binding there is no server to call, so navigation
    // is handled entirely in Alpine.
    $clientOnly = ! $stepProperty;

    // Directives cannot appear inside a component tag's attribute list, so the
    // server-action vs. client-only choice is resolved into an attribute bag.
    // A bag prints its values as they are, hence the escape.
    $trigger = fn (?string $action, string $fallback) => new ComponentAttributeBag(
        $action && ! $clientOnly ? ['wire:click' => e($action)] : ['x-on:click' => $fallback],
    );

    $previousTrigger = $trigger($previousAction, 'previous()');
    $nextTrigger = $trigger($nextAction, 'next()');
    $restartTrigger = $trigger($restartAction, 'step = 1');
    $panel = ($id ?: 'neura-wizard') . '-panel-';
@endphp

<div
    {{ $attributes->merge(['class' => 'flex items-center justify-between gap-4 pt-6']) }}
    data-slot="wizard-navigation"
    x-on:click.capture="press($event)"
    x-on:focusout="release($event)"
    x-data="{
        @if ($stepProperty) step: @entangle($stepProperty).live, @else {{ State::clientStep($currentStep) }} @endif

        total: {{ $total }},
        {{-- the button last pressed, while the focus is its own --}}
        pressed: null,
        asked: 0,
        unwatch: null,
        init() {
            this.$watch('step', () => {
                this.asked = 0;
                {{-- a frame later: the panel and the buttons of the new step are shown --}}
                this.$nextTick(() => requestAnimationFrame(() => this.follow()));
            });
            {{-- Finish is disabled while the server answers, and loses the focus --}}
            const observer = new MutationObserver(() => this.isShown(this.pressed) && ! this.pressed.disabled && this.follow());
            observer.observe(this.$root, { subtree: true, attributeFilter: ['disabled'] });
            this.unwatch = () => observer.disconnect();
        },
        destroy() {
            this.unwatch?.();
        },
        isShown(button) {
            return !! button?.isConnected && button.style.display !== 'none';
        },
        press(event) {
            const button = event.target.closest('button');
            if (! button) return;

            if (button.hasAttribute('wire:click')) {
                {{-- one answer at a time; wire:loading only shows some ms after the click --}}
                if (this.$root.querySelector('[data-loading]') || Date.now() - this.asked < 50) return event.stopPropagation();
                this.asked = Date.now();
            }

            this.pressed = button.contains(document.activeElement) ? button : null;
        },
        {{-- the focus taken elsewhere, not lost with a button hidden or disabled --}}
        release(event) {
            if (event.target !== this.pressed || document.activeElement === this.pressed) return;
            if (this.isShown(this.pressed) && ! this.pressed.disabled) this.pressed = null;
        },
        {{-- to the button pressed if it is still there, else to the panel, else to the last button --}}
        follow() {
            const button = this.pressed;
            const active = document.activeElement;
            if (! button) return;
            if (this.isShown(button) && [button, document.body, null].includes(active)) return button.focus();

            this.pressed = null;
            if (active && active !== document.body && active !== button) return;

            const wizard = this.$root.closest('[data-slot=wizard]') ?? document;
            const panel = Array.from(wizard.querySelectorAll('[data-slot=wizard-step]')).find((one) => one.id === @js($panel) + this.current);
            const buttons = Array.from(this.$root.querySelectorAll('[data-slot=button]')).filter((one) => this.isShown(one));
            (panel ?? buttons.pop())?.focus();
        },
        get current() {
            const value = Number(this.step);

            return Number.isFinite(value) && value >= 1 ? value : 1;
        },
        get isComplete() {
            return this.current > this.total;
        },
        next() {
            if (this.current <= this.total) this.step = this.current + 1;
        },
        previous() {
            if (this.current > 1) this.step = this.current - 1;
        },
    }"
>
    <div class="flex items-center gap-3">
        @if ($showCancel && $cancelUrl)
            <neura::button
                :variant="$cancelVariant"
                as="a"
                :href="$cancelUrl"
                x-show="! isComplete"
                x-cloak
            >
                {{ $cancelLabel }}
            </neura::button>
        @endif

        @if ($showPrevious)
            <neura::button
                type="button"
                :variant="$previousVariant"
                icon="chevron-left"
                :attributes="$previousTrigger"
                x-show="current > 1 && ! isComplete"
                x-cloak
            >
                {{ $previousLabel }}
            </neura::button>
        @endif
    </div>

    <div class="flex items-center gap-3">
        @if ($showCounter)
            <neura::text
                size="sm"
                class="text-fg-muted tabular-nums"
                x-show="! isComplete"
                x-cloak
            >
                {{ __('Step') }} <span x-text="current"></span> {{ __('of') }} {{ $total }}
            </neura::text>
        @endif

        @if ($showNext)
            <neura::button
                type="button"
                :variant="$nextVariant"
                icon-after="chevron-right"
                :attributes="$nextTrigger"
                x-show="current < total"
                x-cloak
            >
                {{ $nextLabel }}
            </neura::button>
        @endif

        @if ($clientOnly)
            <neura::button
                type="button"
                :variant="$finishVariant"
                x-on:click="step = total + 1"
                x-show="current === total"
                x-cloak
            >
                {{ $finishLabel }}
            </neura::button>
        @else
            <neura::button
                type="button"
                :variant="$finishVariant"
                wire:click="{{ $completeAction }}"
                wire:loading.attr="disabled"
                wire:target="{{ $completeAction }}"
                x-show="current === total"
                x-cloak
            >
                <span wire:loading.remove wire:target="{{ $completeAction }}">
                    {{ $finishLabel }}
                </span>
                <span wire:loading wire:target="{{ $completeAction }}">
                    {{ __('Processing...') }}
                </span>
            </neura::button>
        @endif

        @if ($showCompleteButton)
            @if ($completeUrl)
                <neura::button
                    :variant="$completeVariant"
                    as="a"
                    :href="$completeUrl"
                    x-show="isComplete"
                    x-cloak
                >
                    {{ $completeLabel ?? __('Done') }}
                </neura::button>
            @else
                <neura::button
                    type="button"
                    :variant="$completeVariant"
                    :attributes="$restartTrigger"
                    x-show="isComplete"
                    x-cloak
                >
                    {{ $completeLabel ?? __('Start Over') }}
                </neura::button>
            @endif
        @endif
    </div>

    {{-- Announce step changes to assistive tech without moving focus. --}}
    <span class="sr-only" aria-live="polite" aria-atomic="true">
        <template x-if="! isComplete">
            <span>{{ __('Step') }} <span x-text="current"></span> {{ __('of') }} {{ $total }}</span>
        </template>
    </span>
</div>
