/**
 * The React side of the action buttons' hand-written fixture cases (MarkupFixturesTest::cases()):
 * <neura::action-button>, <neura::split-button> and its item, <neura::confirm-morph>; `stand()` stands in for an icon of the set. Each takes `on(method)`: the callback for what the view names as a
 * Livewire method (`wire:click`, `method`), or undefined for a page with no $wire. The static
 * walk, the live states and the behaviour tests build them from here.
 */
export function actionCases(kit, h, stand = () => h('svg', null, h('path'))) {
    const { ActionButton, ConfirmMorph, SplitButton, SplitButtonItem } = kit;
    const stall = () => new Promise((resolve) => setTimeout(resolve, 700));

    return {
        'action button: default': () => h(ActionButton),
        'action button: labels and timings': () => h(ActionButton, { label: 'Publish', pendingLabel: 'Publishing', successLabel: 'Published', resetAfter: 0, delay: 5 }),
        'action button: wire:click names the method': (on) => h(ActionButton, { onAction: on('save') }),
        // Livewire runs `save(1)` itself: to the button, no action.
        'action button: wire:click with arguments is left alone': () => h(ActionButton),
        'action button: method': (on) => h(ActionButton, { onAction: on('publish') }),
        'action button: look': () => h(ActionButton, { variant: 'outline', size: 'lg', color: 'danger', rounded: 'full', shadow: 'none' }),
        'action button: class and attributes': () => h(ActionButton, { className: 'w-40', id: 'go', 'data-x': 'y' }),
        'action button: disabled': () => h(ActionButton, { disabled: true }),
        'action button: a quick round': () => h(ActionButton, { label: 'Send', pendingLabel: 'Sending', successLabel: 'Delivered', delay: 5, resetAfter: 150 }),
        'action button: a kept suffix': (on) => h(ActionButton, { onAction: on('mark'), label: 'Mark as read', pendingLabel: 'Marking as read', successLabel: 'Moved', resetAfter: 0 }),
        'action button: a long label': () => h(ActionButton, { label: 'Save every change made today' }),

        'split button: default': () => h(SplitButton),
        'split button: actions': (on) =>
            h(SplitButton, {
                label: 'Merge',
                icon: stand(),
                actions: [
                    { label: 'Squash', icon: stand(), pendingLabel: 'Squashing', successLabel: 'Squashed', resetAfter: 0 },
                    { label: 'Rebase', swap: false, color: 'danger', onSelect: on('rebase') },
                    'Plain',
                    { label: 'Off', disabled: true, color: 'Bad!' },
                ],
            }),
        'split button: items in the slot': () =>
            h(
                SplitButton,
                { label: 'Merge' },
                h(SplitButtonItem, { label: 'Squash', icon: stand(), color: 'success', pendingLabel: 'Squashing', doneLabel: 'Squashed', resetAfter: 0 }),
                h(SplitButtonItem, { label: 'Off', disabled: true }),
                h(SplitButtonItem, { label: 'Rebase', swap: false, className: 'font-bold' }, h('b', null, 'Rebase'), ' now'),
            ),
        'split button: a menu slot': () => h(SplitButton, { label: 'Merge', menu: h('a', { href: '/docs', role: 'menuitem', className: 'nk-menu-item' }, 'Docs') }),
        'split button: a leading slot': () => h(SplitButton, { label: 'Merge', actions: ['Squash'], leading: h('svg', { className: 'size-4' }) }),
        'split button: a colour and a look': () => h(SplitButton, { variant: 'danger-outline', actions: ['Squash'] }),
        'split button: a colour alone': () => h(SplitButton, { variant: 'success', actions: ['Squash'] }),
        'split button: a look alone': () => h(SplitButton, { variant: 'soft', actions: ['Squash'] }),
        'split button: secondary': () => h(SplitButton, { variant: 'secondary', actions: ['Squash'] }),
        'split button: an unknown variant': () => h(SplitButton, { variant: 'glass', actions: ['Squash'] }),
        'split button: sizes': () => h(SplitButton, { size: 'xs', rounded: 'full', shadow: 'lg', actions: ['Squash'] }),
        'split button: large': () => h(SplitButton, { size: 'lg', variant: 'ghost', actions: ['Squash'] }),
        'split button: wire:click and labels': (on) => h(SplitButton, { onAction: on('merge'), pendingLabel: 'Merging', doneLabel: 'Merged', resetAfter: 0, delay: 5, actions: ['Squash'] }),
        'split button: disabled, class and attributes': () => h(SplitButton, { disabled: true, className: 'w-60', id: 'merge', 'data-x': 'y', actions: ['Squash'] }),
        'split button: an action with a method and its labels': (on) => h(SplitButton, { delay: 5, actions: [{ label: 'Squash', onSelect: on('squash'), pendingLabel: 'Squashing', successLabel: 'Squashed', resetAfter: 300 }] }),
        'split button: swap with methods': (on) => h(SplitButton, { onAction: on('merge'), delay: 5, resetAfter: 0, actions: [{ label: 'Squash', onSelect: on('squash') }] }),
        'split button item: alone': () => h(SplitButtonItem, { label: 'Squash', icon: stand(), color: 'success', className: 'px-4', 'data-x': 'y' }),
        'confirm morph: default': () => h(ConfirmMorph),
        'confirm morph: icon, prompt and labels': () =>
            h(ConfirmMorph, {
                label: 'Archive',
                icon: stand(),
                prompt: 'Archive all?',
                confirmLabel: 'Archive',
                cancelLabel: 'Keep',
                pendingLabel: 'Archiving',
                doneLabel: 'Archived',
                errorLabel: 'Failed',
                retryLabel: 'Again',
                undoLabel: 'Restore',
                undoingLabel: 'Restoring…',
            }),
        // A method on a page with no $wire waits 700ms, as the view's script does.
        'confirm morph: undo': (on) => h(ConfirmMorph, { onConfirm: on('destroy') ?? stall, onUndo: on('restore') ?? stall, confirmTimeout: 0, resultTimeout: 0 }),
        'confirm morph: method with clocks': (on) => h(ConfirmMorph, { onConfirm: on('destroy') ?? stall, onUndo: on('restore') ?? stall }),
        'confirm morph: a colour and a look': () => h(ConfirmMorph, { variant: 'warning-soft', size: 'sm' }),
        'confirm morph: unknown size and look': () => h(ConfirmMorph, { variant: 'glass', size: 'huge' }),
        'confirm morph: neutral': () => h(ConfirmMorph, { color: 'neutral', variant: 'solid' }),
        'confirm morph: a bad colour': () => h(ConfirmMorph, { color: 'Bad Colour!', variant: 'ghost' }),
        'confirm morph: rounded, shadow, disabled': () => h(ConfirmMorph, { rounded: 'full', shadow: 'lg', disabled: true }),
        'confirm morph: soft with a shadow': () => h(ConfirmMorph, { variant: 'soft', shadow: 'lg' }),
        'confirm morph: empty labels': (on) => h(ConfirmMorph, { onConfirm: on('destroy') ?? stall, pendingLabel: '', doneLabel: '' }),
        'confirm morph: class and attributes': () => h(ConfirmMorph, { className: 'mt-2', id: 'del', 'data-x': 'y' }),
    };
}

