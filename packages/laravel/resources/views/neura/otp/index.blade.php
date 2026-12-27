@props([
    'name' => null,
    'length' => 4,
    'type' => 'text',
    'allowedPattern' => '[0-9]',
    'autofocus' => false,
    'invalid' => null,
    'error' => null,
])

@php
    use Neura\Kit\Support\PackResolver;

    $model = $attributes->whereStartsWith(['wire:model', 'x-model']);
    $field = $name ?? $model->first();
    // The boxes are red when told so, as those written in the slot are
    $boxesInvalid = $invalid;
    $invalid ??= $field && $errors->has($field);
    $error ??= $field ? $errors->first($field) : null;
    // One field holds the code; with a name such as "code[]", each box is sent on its own.
    $sendsCode = $name && ! str_ends_with($name, '[]');
    [$otpBeforeSepRounded, $otpAfterSepRounded] = PackResolver::otpGroupRounded(neura_config('otp', 'rounded'));
@endphp

<div x-data="{
    state: '',
    inputs: [],
    invalid: @js($invalid),
    allowedPattern: @js($allowedPattern),
    autofocus: @js($autofocus),
    init() {
        $nextTick(() => {
            this.inputs = Array.from(this.$el.querySelectorAll('[data-slot=otp-input]'));

            this.inputs.forEach((input, index) => {
                input.setAttribute('data-order', index);
                input.setAttribute('aria-label', `${window.t('digit')} ${index + 1} ${window.t('of')} ${this.inputs.length}`);
                input.disabled = true;
            });

            // handle the case wwhere the bounded external state has initial value
            this.fill();

            // focus the last empty box
            let lastEmptyInputBox = this.code().length;

            if (this.inputs[lastEmptyInputBox]) {
                this.inputs[lastEmptyInputBox].disabled = false;
                if (this.autofocus) {
                    this.inputs[lastEmptyInputBox].focus()
                }
            }

        });
        // x-modelable binds the state to x-model or wire:model: a code the app sets fills the boxes
        this.$watch('state', () => this.fill());
    },
    code() {
        return this.inputs.map(input => input.value || '').join('');
    },
    fill() {
        const chars = Array.from(String(this.state ?? '')).slice(0, this.inputs.length);

        if (chars.join('') === this.code()) return;

        // As when first drawn: the boxes of the code open, and the one after them.
        this.inputs.forEach((input, index) => {
            input.value = chars[index] ?? '';
            input.disabled = index > chars.length;
        });
    },
    handleInput(el) {
        const index = parseInt(el.dataset.order);
        const value = el.value;

        const regex = new RegExp(`^${this.allowedPattern}$`);
        if (!regex.test(value)) {
            el.value = '';
            this.syncState();
            return;
        }

        this.syncState();

        const next = this.inputs[index + 1];
        if (next) {
            this.focusAndSelect(next);
        }
    },
    handlePaste(e) {
        const pasted = e.clipboardData.getData('text');

        const regex = new RegExp(this.allowedPattern);

        const validChars = Array.from(pasted).filter(char => regex.test(char));

        const startIndex = parseInt(e.target.dataset.order);

        validChars.forEach((char, offset) => this.enableAndFill(char, offset + startIndex));

        // Need to focus the input immediately after the last filled one,
        // but we defer it with $nextTick() to leet the current Js callstack complete,
        // This ensures all synchronous DOM property updatess (like input.value = char) are applied in the JS engine,
        // so the focus action sees the correct, updated state.
        $nextTick(() => {
            const nextIndex = startIndex + validChars.length;
            const next = this.inputs[nextIndex];

            if (next) {
                this.focusAndSelect(next)
            }
        });

        this.syncState();
    },
    enableAndFill(char, index) {
        const input = this.inputs[index];
        if (!input) return;

        input.disabled = false;
        input.value = char;
    },
    focusAndSelect(el) {
        if (!el) return;
        el.disabled = false;
        requestAnimationFrame(() => {
            el.focus();
            el.select();
        });
    },
    handleBackspace(e) {
        const input = e.target;
        const index = parseInt(input.dataset.order);

        input.value = '';

        if (index !== 0) { // prevent disabling the first input
            input.disabled = true;
        }

        const prev = this.inputs[index - 1];
        if (prev) {
            requestAnimationFrame(() => prev.focus());
        }

        e.preventDefault();
        this.syncState();
    },
    syncState() {
        this.state = this.code();
    },

}" x-modelable="state" class="contents" {{ $model }}>
    <div x-ref="inputsWrapper" role="group" x-bind:aria-label="window.t('oneTimePasswordInput')"
        {{ $attributes->whereDoesntStartWith(['wire:model', 'x-model'])->merge(['class' => 'text-start']) }}>
        <div @class([
            'flex items-center -space-x-px',
            $otpBeforeSepRounded,
            $otpAfterSepRounded,
        ])>
            @if ($slot->isNotEmpty())

                {{ $slot }}
            @else
                @for ($column = 1; $column <= $length; $column++)
                    <neura::otp.input :type="$type" :name="$sendsCode ? null : $name" :invalid="$boxesInvalid" />
                @endfor
            @endif
        </div>

        @if ($error)
            <p class="text-sm text-danger-500 mt-2 font-medium">
                {{ $error }}
            </p>
        @endif

        @if ($sendsCode)
            <input type="hidden" name="{{ $name }}" x-bind:value="state">
        @endif
    </div>
</div>
