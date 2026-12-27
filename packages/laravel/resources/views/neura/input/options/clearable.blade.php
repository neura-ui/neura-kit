<neura::input.options.button
    x-on:click="
        const input = $el.closest('[data-slot=input-actions]').parentElement.querySelector('input[data-control-id=input]');
        if (input && !input.disabled && !input.readOnly) {
            input.value = '';
            input.dispatchEvent(new Event('input', { bubbles: true }));
        }
    "
    aria-label="{{ neura_trans('clear') }}"
>
    <neura::icon name="x-mark" />
</neura::input.options.button>