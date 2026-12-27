<neura::input.options.button
    x-data="{
        copied: false,
        async doCopy() {
            try {
                const value = $el.closest('[data-slot=input-actions]').parentElement.querySelector('input[data-control-id=input]')?.value;
                if (!value) return;

                // copy() answers false when nothing was copied: it does not throw.
                if (! await window.Clipboard.copy(value)) throw new Error('The text could not be copied');

                // Dispatch event Livewire (optionnel - pour analytics)
                $dispatch('clipboard:copied', { value });

                this.copied = true;
                setTimeout(() => this.copied = false, 2000);
            } catch (error) {
                console.warn('Failed to copy to clipboard:', error);
                $dispatch('clipboard:error', { error: error.message });
            }
        }
    }"
    x-on:click="doCopy()"
    x-bind:data-slot-copied="copied"
    x-bind:aria-label="copied ? window.t('copied') : window.t('copyToClipboard')"
    x-bind:title="copied ? window.t('copied') : window.t('copyToClipboard')"
>
    <neura::icon
        name="clipboard-document-check"
        class="hidden [[data-slot-copied]>&]:inline-flex"
        aria-hidden="true"
    />
    <neura::icon
        name="clipboard-document"
        class="inline-flex [[data-slot-copied]>&]:hidden"
        aria-hidden="true"
    />
</neura::input.options.button>
