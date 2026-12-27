/**
 * The Vue side of the action buttons' hand-written fixture cases (MarkupFixturesTest::cases()):
 * <neura::action-button>, <neura::split-button> and its item, <neura::confirm-morph>, each a render function; `stand()`
 * stands in for an icon of the set. Each takes `on(method)`: the callback for
 * what the view names as a Livewire method (`wire:click`, `method`), or undefined for a page
 * with no $wire. The static walk, the live states and the behaviour tests build them from here.
 */
export function actionCases(C, h, stand = () => h('svg', null, [h('path')])) {
    const { ActionButton, ConfirmMorph, SplitButton, SplitButtonItem } = C;
    const confirm = (props = {}) => () => h(ConfirmMorph, props);
    const stall = () => new Promise((resolve) => setTimeout(resolve, 700));
    const button = (props = {}) => () => h(ActionButton, props);
    const split = (props = {}, slots) => () => h(SplitButton, props, slots);

    return {
        'action button: default': () => button(),
        'action button: labels and timings': () => button({ label: 'Publish', pendingLabel: 'Publishing', successLabel: 'Published', resetAfter: 0, delay: 5 }),
        'action button: wire:click names the method': (on) => button({ onAction: on('save') }),
        // Livewire runs `save(1)` itself: to the button, no action.
        'action button: wire:click with arguments is left alone': () => button(),
        'action button: method': (on) => button({ onAction: on('publish') }),
        'action button: look': () => button({ variant: 'outline', size: 'lg', color: 'danger', rounded: 'full', shadow: 'none' }),
        'action button: class and attributes': () => button({ class: 'w-40', id: 'go', 'data-x': 'y' }),
        'action button: disabled': () => button({ disabled: true }),
        'action button: a quick round': () => button({ label: 'Send', pendingLabel: 'Sending', successLabel: 'Delivered', delay: 5, resetAfter: 150 }),
        'action button: a kept suffix': (on) => button({ onAction: on('mark'), label: 'Mark as read', pendingLabel: 'Marking as read', successLabel: 'Moved', resetAfter: 0 }),
        'action button: a long label': () => button({ label: 'Save every change made today' }),

        'split button: default': () => split(),
        'split button: actions': (on) =>
            split({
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
            split(
                { label: 'Merge' },
                {
                    default: () => [
                        h(SplitButtonItem, { label: 'Squash', icon: stand(), color: 'success', pendingLabel: 'Squashing', doneLabel: 'Squashed', resetAfter: 0 }),
                        h(SplitButtonItem, { label: 'Off', disabled: true }),
                        h(SplitButtonItem, { label: 'Rebase', swap: false, class: 'font-bold' }, () => [h('b', 'Rebase'), ' now']),
                    ],
                },
            ),
        'split button: a menu slot': () => split({ label: 'Merge' }, { menu: () => h('a', { href: '/docs', role: 'menuitem', class: 'nk-menu-item' }, 'Docs') }),
        'split button: a leading slot': () => split({ label: 'Merge', actions: ['Squash'] }, { leading: () => h('svg', { class: 'size-4' }) }),
        'split button: a colour and a look': () => split({ variant: 'danger-outline', actions: ['Squash'] }),
        'split button: a colour alone': () => split({ variant: 'success', actions: ['Squash'] }),
        'split button: a look alone': () => split({ variant: 'soft', actions: ['Squash'] }),
        'split button: secondary': () => split({ variant: 'secondary', actions: ['Squash'] }),
        'split button: an unknown variant': () => split({ variant: 'glass', actions: ['Squash'] }),
        'split button: sizes': () => split({ size: 'xs', rounded: 'full', shadow: 'lg', actions: ['Squash'] }),
        'split button: large': () => split({ size: 'lg', variant: 'ghost', actions: ['Squash'] }),
        'split button: wire:click and labels': (on) => split({ onAction: on('merge'), pendingLabel: 'Merging', doneLabel: 'Merged', resetAfter: 0, delay: 5, actions: ['Squash'] }),
        'split button: disabled, class and attributes': () => split({ disabled: true, class: 'w-60', id: 'merge', 'data-x': 'y', actions: ['Squash'] }),
        'split button: an action with a method and its labels': (on) => split({ delay: 5, actions: [{ label: 'Squash', onSelect: on('squash'), pendingLabel: 'Squashing', successLabel: 'Squashed', resetAfter: 300 }] }),
        'split button: swap with methods': (on) => split({ onAction: on('merge'), delay: 5, resetAfter: 0, actions: [{ label: 'Squash', onSelect: on('squash') }] }),
        'split button item: alone': () => () => h(SplitButtonItem, { label: 'Squash', icon: stand(), color: 'success', class: 'px-4', 'data-x': 'y' }),
        'confirm morph: default': () => confirm(),
        'confirm morph: icon, prompt and labels': () =>
            confirm({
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
        'confirm morph: undo': (on) => confirm({ onConfirm: on('destroy') ?? stall, onUndo: on('restore') ?? stall, confirmTimeout: 0, resultTimeout: 0 }),
        'confirm morph: method with clocks': (on) => confirm({ onConfirm: on('destroy') ?? stall, onUndo: on('restore') ?? stall }),
        'confirm morph: a colour and a look': () => confirm({ variant: 'warning-soft', size: 'sm' }),
        'confirm morph: unknown size and look': () => confirm({ variant: 'glass', size: 'huge' }),
        'confirm morph: neutral': () => confirm({ color: 'neutral', variant: 'solid' }),
        'confirm morph: a bad colour': () => confirm({ color: 'Bad Colour!', variant: 'ghost' }),
        'confirm morph: rounded, shadow, disabled': () => confirm({ rounded: 'full', shadow: 'lg', disabled: true }),
        'confirm morph: soft with a shadow': () => confirm({ variant: 'soft', shadow: 'lg' }),
        'confirm morph: empty labels': (on) => confirm({ onConfirm: on('destroy') ?? stall, pendingLabel: '', doneLabel: '' }),
        'confirm morph: class and attributes': () => confirm({ class: 'mt-2', id: 'del', 'data-x': 'y' }),
    };
}

/** The page the server and the hydration tests share: an action button that holds, a split button with a menu, a confirm morph that can undo. */
export function actionsPage(C, h) {
    const { ActionButton, ConfirmMorph, SplitButton, SplitButtonItem } = C;
    const icon = () => h('svg', { viewBox: '0 0 24 24' }, [h('path', { d: 'M4 4h16' })]);
    const hold = () => new Promise(() => {});

    return () =>
        h('div', null, [
            h(ActionButton, { id: 'save', onAction: hold }),
            h(SplitButton, { id: 'merge', icon: icon(), actions: [{ label: 'Squash', icon: icon(), swap: true }, 'Rebase'] }, { menu: () => [h(SplitButtonItem, { label: 'Close', icon: icon() })] }),
            h(ConfirmMorph, { id: 'drop', label: 'Drop all', icon: icon(), onConfirm: hold, onUndo: hold }),
        ]);
}
