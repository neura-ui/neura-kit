/**
 * The React side of the button groups' hand-written fixture cases (MarkupFixturesTest::cases()):
 * <neura::expanding-button-group> and <neura::button-group>, with their items and actions;
 * `stand()` stands in for an icon of the set.
 * Each takes `on(method)`: the callback for what the view names as a Livewire method, or
 * undefined for a page with no $wire, where the view's script waits 420ms (`stall`). The
 * static walk, the live states and the behaviour tests build them from here.
 */
export function groupCases(kit, h, stand = () => h('svg', null, h('path'))) {
    const { ExpandingButtonGroup: Ebg, ExpandingButtonGroupItem: EbgItem, ButtonGroup: Bg, ButtonGroupItem: BgItem, ButtonGroupAction: BgAction, Button } = kit;
    const stall = () => new Promise((resolve) => setTimeout(resolve, 420));
    const method = (on, name) => on(name) ?? stall;

    return {
        'expanding group: default': () => h(Ebg, { items: [{ id: 'edit', label: 'Edit', icon: stand() }, { id: 'move', label: 'Move to folder', icon: stand() }, { id: 'drop', label: 'Delete', icon: stand() }] }),
        'expanding group: done labels and methods': (on) =>
            h(Ebg, {
                label: 'Message',
                items: [
                    { id: 'read', label: 'Mark read', icon: stand(), onSelect: method(on, 'markRead'), doneLabel: 'Marked' },
                    { id: 'star', label: 'Star', icon: stand(), doneLabel: 'Starred', color: 'warning' },
                    { id: 'drop', label: 'Delete', icon: stand(), onSelect: method(on, 'drop') },
                ],
            }),
        'expanding group: a short confirmation': () => h(Ebg, { confirmDuration: 300, items: [{ id: 'star', label: 'Star', doneLabel: 'Starred' }, { id: 'pin', label: 'Pin', doneLabel: 'Pinned' }] }),
        'expanding group: chosen to start, a disabled item': () => h(Ebg, { defaultExpanded: 'drop', items: [{ id: 'edit', label: 'Edit', icon: stand(), disabled: true }, { id: 'move', label: 'Move', icon: stand() }, { id: 'drop', label: 'Delete', icon: stand() }] }),
        'expanding group: the first enabled item at rest': () => h(Ebg, { items: [{ id: 'edit', label: 'Edit', icon: stand(), disabled: true }, { id: 'move', label: 'Move', icon: stand() }] }),
        'expanding group: a colour and a look': () => h(Ebg, { variant: 'success-solid', size: 'lg', items: [{ id: 'edit', label: 'Edit', icon: stand() }, { id: 'drop', label: 'Delete', color: 'danger' }] }),
        'expanding group: a colour given and a look with another': () => h(Ebg, { color: 'info', variant: 'danger-outline', size: 'xs', items: [{ id: 'edit', label: 'Edit' }] }),
        'expanding group: a dash that is not a look': () => h(Ebg, { variant: 'danger-glow', items: [{ id: 'edit', label: 'Edit' }] }),
        'expanding group: unknown look and size, a bad colour': () => h(Ebg, { variant: 'glass', size: 'huge', color: 'Bad!', items: [{ id: 'edit', label: 'Edit', color: 'Not one' }] }),
        'expanding group: neutral, rounded and shadow': () => h(Ebg, { color: 'neutral', variant: 'ghost', rounded: 'full', shadow: 'lg', items: [{ id: 'edit', label: 'Edit', color: 'neutral' }, { id: 'drop', label: 'Delete', color: 'Danger' }] }),
        'expanding group: items without ids': () => h(Ebg, { items: [{ label: 'Edit', icon: stand() }, { label: 'Move' }, { id: 'drop', label: 'Delete' }] }),
        'expanding group: items in the slot': (on) =>
            h(
                Ebg,
                { label: 'Files' },
                h(EbgItem, { id: 'edit', label: 'Edit', icon: stand(), doneLabel: 'Saved' }),
                h(EbgItem, { id: 'off', label: 'Off', disabled: true }),
                h(EbgItem, { id: 'drop', label: 'Delete', icon: stand(), color: 'danger', onSelect: method(on, 'drop') }),
            ),
        'expanding group: class and attributes': () => h(Ebg, { className: 'mt-2', id: 'tools', 'data-x': 'y', items: [{ id: 'edit', label: 'Edit' }] }),
        'expanding group: empty': () => h(Ebg),
        // <neura::button-group>: a method with no $wire does nothing there (no callback here).
        'button group: default': () => h(Bg, { items: [{ id: 'bold', label: 'Bold', icon: stand() }, { id: 'italic', label: 'Italic', icon: stand() }, { id: 'link', label: 'Link' }] }),
        'button group: icon only, links and disabled items': () =>
            h(Bg, {
                label: 'Files',
                items: [
                    { id: 'archive', label: 'Archive', icon: stand(), iconOnly: true },
                    { id: 'bin', label: 'Bin', icon: stand(), iconOnly: true, disabled: true },
                    { id: 'copy', label: 'Copy', href: '/copy' },
                    { id: 'docs', label: 'Docs', href: '/docs', disabled: true },
                    { label: 'No id' },
                ],
            }),
        'button group: confirm and reserve': (on) =>
            h(Bg, {
                items: [
                    { id: 'save', label: 'Save', icon: stand(), confirm: 'Saved', onSelect: on('save'), resetAfter: 300 },
                    { id: 'send', label: 'Send', reserve: ['Sending', 'Send', 'Sent'], confirm: 'Sent', confirmIcon: stand(), resetAfter: 0 },
                    { id: 'plain', label: 'Plain', confirm: 'Done', iconOnly: true, icon: stand() },
                ],
            }),
        'button group: a menu': (on) =>
            h(Bg, {
                items: [{ id: 'edit', label: 'Edit', icon: stand() }, { id: 'move', label: 'Move' }],
                dropdown: { label: 'More', items: [{ label: 'Rename', icon: stand(), onSelect: on('rename') }, { label: 'Delete', color: 'Danger', onSelect: on('drop') }, { label: 'Off', disabled: true, color: 'Bad!' }, { label: 'Plain' }] },
            }),
        'button group: vertical, a menu with its default label': () => h(Bg, { orientation: 'vertical', items: [{ id: 'edit', label: 'Edit', icon: stand() }, { id: 'move', label: 'Move', icon: stand() }], dropdown: { items: [{ label: 'Rename' }] } }),
        'button group: an unknown orientation': () => h(Bg, { orientation: 'diagonal', items: [{ id: 'edit', label: 'Edit' }] }),
        'button group: a colour and a look': () => h(Bg, { variant: 'danger-soft', items: [{ id: 'edit', label: 'Edit' }] }),
        'button group: a colour alone': () => h(Bg, { variant: 'success', items: [{ id: 'edit', label: 'Edit' }] }),
        'button group: secondary': () => h(Bg, { variant: 'secondary', items: [{ id: 'edit', label: 'Edit' }] }),
        'button group: a look alone': () => h(Bg, { variant: 'ghost', items: [{ id: 'edit', label: 'Edit' }] }),
        'button group: solid with a colour': () => h(Bg, { variant: 'solid', color: 'info', shadow: 'lg', items: [{ id: 'edit', label: 'Edit' }] }),
        'button group: an unknown variant': () => h(Bg, { variant: 'glass', items: [{ id: 'edit', label: 'Edit' }] }),
        'button group: sizes and rounding': () => h(Bg, { size: 'xs', rounded: 'full', shadow: 'lg', items: [{ id: 'edit', label: 'Edit' }] }),
        'button group: an unknown size': () => h(Bg, { size: 'huge', variant: 'dark', items: [{ id: 'edit', label: 'Edit' }] }),
        'button group: disabled, class and attributes': () => h(Bg, { label: 'Text tools', disabled: true, className: 'mt-2', id: 'tools', 'data-x': 'y', items: [{ id: 'bold', label: 'Bold', icon: stand() }], dropdown: { items: [{ label: 'Rename' }] } }),
        'button group: labels kept': () => h(Bg, { collapseLabels: false, items: [{ id: 'bold', label: 'Bold', icon: stand() }] }),
        'button group: items with what only the slot takes': () =>
            h(Bg, {
                items: [
                    { id: 'less', label: 'Less', icon: stand(), iconOnly: true, step: -1, reel: 'qty' },
                    { id: 'qty', label: 'Quantity', content: '3', min: 0, max: 9 },
                    { id: 'level', label: 'Level', content: 'Low', values: ['Low', 'High'] },
                ],
            }),
        'button group: segments in the slot': (on) =>
            h(
                Bg,
                { label: 'Text' },
                h(BgItem, { id: 'bold', label: 'Bold', icon: stand(), onSelect: on('bold') }),
                h(BgItem, { id: 'off', label: 'Off', disabled: true }),
                h(BgItem, { id: 'docs', label: 'Docs', href: '/docs', icon: stand(), confirm: 'Opened', reserve: ['Opening'], resetAfter: 250 }),
            ),
        'button group: a counter': (on) =>
            h(
                Bg,
                { label: 'Quantity' },
                h(BgItem, { id: 'less', label: 'Less', icon: stand(), iconOnly: true, step: -1, reel: 'qty', onSelect: on('setQty') }),
                h(BgItem, { id: 'qty', label: 'Quantity', content: '3', min: 0, max: 12 }),
                h(BgItem, { id: 'more', label: 'More', icon: stand(), iconOnly: true, step: 1, reel: 'qty', onSelect: on('setQty') }),
            ),
        'button group: a counter with a suffix': () =>
            h(
                Bg,
                { label: 'Width' },
                h(BgItem, { id: 'narrow', label: 'Narrower', icon: stand(), iconOnly: true, step: -10, reel: 'width' }),
                h(BgItem, { id: 'width', label: 'Width', content: '98 px', max: 120 }),
                h(BgItem, { id: 'wide', label: 'Wider', icon: stand(), iconOnly: true, step: 10, reel: 'width' }),
            ),
        'button group: a counter of zeros': () => h(Bg, null, h(BgItem, { id: 'up', label: 'Up', step: 1 }), h(BgItem, { id: 'count', label: 'Count', content: '007', min: '' })),
        'button group: values that morph': (on) =>
            h(
                Bg,
                { label: 'Level' },
                h(BgItem, { id: 'down', label: 'Down', icon: stand(), iconOnly: true, step: -1, reel: 'level', onSelect: on('setLevel') }),
                h(BgItem, { id: 'level', label: 'Level', content: 'Medium', values: ['Low', 'Medium', 'High', '', true, false, 3, ['x']] }),
                h(BgItem, { id: 'up', label: 'Up', icon: stand(), iconOnly: true, step: 1, reel: 'level' }),
            ),
        'button group: text that is not a number': () =>
            h(
                Bg,
                null,
                h(BgItem, { id: 'say', label: 'Say', content: 'Ok  wait' }),
                h(BgItem, { id: 'long', label: 'Long', content: '12 apples' }),
                h(BgItem, { id: 'neg', label: 'Neg', content: '-4' }),
                h(BgItem, { id: 'e', label: 'Élan', content: 'Éa / b', values: ['Éa / b', 'Ç'] }),
            ),
        'button group: a menu slot': (on) =>
            h(Bg, {
                items: [{ id: 'edit', label: 'Edit' }],
                menu: [
                    h(BgAction, { key: 'docs', label: 'Docs', href: '/docs', icon: stand(), color: 'info' }),
                    h(BgAction, { key: 'off', label: 'Off', href: '/off', disabled: true }),
                    h(BgAction, { key: 'ping', label: 'Ping', onSelect: on('ping'), className: 'font-bold' }, 'Ping ', h('b', null, 'now')),
                ],
            }),
        'button group: a menu with items and a slot': (on) => h(Bg, { items: [{ id: 'edit', label: 'Edit' }], dropdown: { label: 'Options', items: [{ label: 'Rename', onSelect: on('rename') }] }, menu: h(BgAction, { label: 'Help' }) }),
        'button group: a cluster of buttons': () => h(Bg, null, h(Button, null, 'One'), h(Button, null, 'Two'), h(Button, null, 'Three')),
        'button group: a cluster, vertical and apart': () => h(Bg, { vertical: true, attached: false, className: 'gap-2', id: 'stack' }, h(Button, null, 'One'), h(Button, null, 'Two')),
        'button group: a cluster by orientation': () => h(Bg, { orientation: 'vertical' }, h(Button, null, 'One')),
        'button group: button group action alone': () => h(BgAction, { label: 'Docs', icon: stand(), color: 'success', 'data-x': 'y' }),
        'button group: button group item alone': () => h(BgItem, { id: 'bold', label: 'Bold', icon: stand() }),
        'button group: a disabled group with a link': () => h(Bg, { disabled: true, items: [{ id: 'docs', label: 'Docs', href: '/docs', confirm: 'Opened' }, { id: 'edit', label: 'Edit' }] }),
    };
}
