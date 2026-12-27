/**
 * The Vue side of the button groups' hand-written fixture cases (MarkupFixturesTest::cases()):
 * <neura::expanding-button-group> and its item, each a render function; `stand()` stands in
 * for an icon of the set. Each takes `on(method)`: the callback for what the view names as a
 * Livewire method, or undefined for a page with no $wire, where the view's script waits 420ms
 * (`stall`). The static walk, the live states and the behaviour tests build them from here.
 */
/** The button groups (shared/test/ssr.mjs checkHydratedGroups()): a render function. */
export function groupsPage(C, h) {
    const { ExpandingButtonGroup, ButtonGroup, ButtonGroupItem, ButtonGroupAction } = C;
    const icon = () => h('svg', { viewBox: '0 0 24 24' }, [h('path', { d: 'M4 4h16' })]);

    return () =>
        h('div', null, [
            h(ExpandingButtonGroup, { id: 'ebg', items: [{ id: 'edit', label: 'Edit', icon: icon() }, { id: 'drop', label: 'Delete', icon: icon(), doneLabel: 'Gone' }] }),
            h(
                ButtonGroup,
                { id: 'bg', label: 'Quantity', dropdown: { items: [{ label: 'Rename' }] } },
                {
                    default: () => [
                        h(ButtonGroupItem, { id: 'less', label: 'Less', icon: icon(), iconOnly: true, step: -1, reel: 'qty' }),
                        h(ButtonGroupItem, { id: 'qty', label: 'Quantity', content: '3', min: 0 }),
                        h(ButtonGroupItem, { id: 'save', label: 'Save', confirm: 'Saved' }),
                    ],
                    menu: () => [h(ButtonGroupAction, { label: 'Help' })],
                },
            ),
        ]);
}

export function groupCases(C, h, stand = () => h('svg', null, [h('path')])) {
    const { ExpandingButtonGroup: Ebg, ExpandingButtonGroupItem: EbgItem, ButtonGroup: Bg, ButtonGroupItem: BgItem, ButtonGroupAction: BgAction, Button } = C;
    const stall = () => new Promise((resolve) => setTimeout(resolve, 420));
    const method = (on, name) => on(name) ?? stall;
    const ebg = (props = {}, slots) => () => h(Ebg, props, slots);
    const bg = (props = {}, slots) => () => h(Bg, props, slots);

    return {
        'expanding group: default': () => ebg({ items: [{ id: 'edit', label: 'Edit', icon: stand() }, { id: 'move', label: 'Move to folder', icon: stand() }, { id: 'drop', label: 'Delete', icon: stand() }] }),
        'expanding group: done labels and methods': (on) =>
            ebg({
                label: 'Message',
                items: [
                    { id: 'read', label: 'Mark read', icon: stand(), onSelect: method(on, 'markRead'), doneLabel: 'Marked' },
                    { id: 'star', label: 'Star', icon: stand(), doneLabel: 'Starred', color: 'warning' },
                    { id: 'drop', label: 'Delete', icon: stand(), onSelect: method(on, 'drop') },
                ],
            }),
        'expanding group: a short confirmation': () => ebg({ confirmDuration: 300, items: [{ id: 'star', label: 'Star', doneLabel: 'Starred' }, { id: 'pin', label: 'Pin', doneLabel: 'Pinned' }] }),
        'expanding group: chosen to start, a disabled item': () => ebg({ defaultExpanded: 'drop', items: [{ id: 'edit', label: 'Edit', icon: stand(), disabled: true }, { id: 'move', label: 'Move', icon: stand() }, { id: 'drop', label: 'Delete', icon: stand() }] }),
        'expanding group: the first enabled item at rest': () => ebg({ items: [{ id: 'edit', label: 'Edit', icon: stand(), disabled: true }, { id: 'move', label: 'Move', icon: stand() }] }),
        'expanding group: a colour and a look': () => ebg({ variant: 'success-solid', size: 'lg', items: [{ id: 'edit', label: 'Edit', icon: stand() }, { id: 'drop', label: 'Delete', color: 'danger' }] }),
        'expanding group: a colour given and a look with another': () => ebg({ color: 'info', variant: 'danger-outline', size: 'xs', items: [{ id: 'edit', label: 'Edit' }] }),
        'expanding group: a dash that is not a look': () => ebg({ variant: 'danger-glow', items: [{ id: 'edit', label: 'Edit' }] }),
        'expanding group: unknown look and size, a bad colour': () => ebg({ variant: 'glass', size: 'huge', color: 'Bad!', items: [{ id: 'edit', label: 'Edit', color: 'Not one' }] }),
        'expanding group: neutral, rounded and shadow': () => ebg({ color: 'neutral', variant: 'ghost', rounded: 'full', shadow: 'lg', items: [{ id: 'edit', label: 'Edit', color: 'neutral' }, { id: 'drop', label: 'Delete', color: 'Danger' }] }),
        'expanding group: items without ids': () => ebg({ items: [{ label: 'Edit', icon: stand() }, { label: 'Move' }, { id: 'drop', label: 'Delete' }] }),
        'expanding group: items in the slot': (on) =>
            ebg(
                { label: 'Files' },
                {
                    default: () => [
                        h(EbgItem, { id: 'edit', label: 'Edit', icon: stand(), doneLabel: 'Saved' }),
                        h(EbgItem, { id: 'off', label: 'Off', disabled: true }),
                        h(EbgItem, { id: 'drop', label: 'Delete', icon: stand(), color: 'danger', onSelect: method(on, 'drop') }),
                    ],
                },
            ),
        'expanding group: class and attributes': () => ebg({ class: 'mt-2', id: 'tools', 'data-x': 'y', items: [{ id: 'edit', label: 'Edit' }] }),
        'expanding group: empty': () => ebg(),
        // <neura::button-group>: a method with no $wire does nothing there (no callback here).
        'button group: default': () => bg({ items: [{ id: 'bold', label: 'Bold', icon: stand() }, { id: 'italic', label: 'Italic', icon: stand() }, { id: 'link', label: 'Link' }] }),
        'button group: icon only, links and disabled items': () =>
            bg({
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
            bg({
                items: [
                    { id: 'save', label: 'Save', icon: stand(), confirm: 'Saved', onSelect: on('save'), resetAfter: 300 },
                    { id: 'send', label: 'Send', reserve: ['Sending', 'Send', 'Sent'], confirm: 'Sent', confirmIcon: stand(), resetAfter: 0 },
                    { id: 'plain', label: 'Plain', confirm: 'Done', iconOnly: true, icon: stand() },
                ],
            }),
        'button group: a menu': (on) =>
            bg({
                items: [{ id: 'edit', label: 'Edit', icon: stand() }, { id: 'move', label: 'Move' }],
                dropdown: { label: 'More', items: [{ label: 'Rename', icon: stand(), onSelect: on('rename') }, { label: 'Delete', color: 'Danger', onSelect: on('drop') }, { label: 'Off', disabled: true, color: 'Bad!' }, { label: 'Plain' }] },
            }),
        'button group: vertical, a menu with its default label': () => bg({ orientation: 'vertical', items: [{ id: 'edit', label: 'Edit', icon: stand() }, { id: 'move', label: 'Move', icon: stand() }], dropdown: { items: [{ label: 'Rename' }] } }),
        'button group: an unknown orientation': () => bg({ orientation: 'diagonal', items: [{ id: 'edit', label: 'Edit' }] }),
        'button group: a colour and a look': () => bg({ variant: 'danger-soft', items: [{ id: 'edit', label: 'Edit' }] }),
        'button group: a colour alone': () => bg({ variant: 'success', items: [{ id: 'edit', label: 'Edit' }] }),
        'button group: secondary': () => bg({ variant: 'secondary', items: [{ id: 'edit', label: 'Edit' }] }),
        'button group: a look alone': () => bg({ variant: 'ghost', items: [{ id: 'edit', label: 'Edit' }] }),
        'button group: solid with a colour': () => bg({ variant: 'solid', color: 'info', shadow: 'lg', items: [{ id: 'edit', label: 'Edit' }] }),
        'button group: an unknown variant': () => bg({ variant: 'glass', items: [{ id: 'edit', label: 'Edit' }] }),
        'button group: sizes and rounding': () => bg({ size: 'xs', rounded: 'full', shadow: 'lg', items: [{ id: 'edit', label: 'Edit' }] }),
        'button group: an unknown size': () => bg({ size: 'huge', variant: 'dark', items: [{ id: 'edit', label: 'Edit' }] }),
        'button group: disabled, class and attributes': () => bg({ label: 'Text tools', disabled: true, class: 'mt-2', id: 'tools', 'data-x': 'y', items: [{ id: 'bold', label: 'Bold', icon: stand() }], dropdown: { items: [{ label: 'Rename' }] } }),
        'button group: labels kept': () => bg({ collapseLabels: false, items: [{ id: 'bold', label: 'Bold', icon: stand() }] }),
        'button group: items with what only the slot takes': () =>
            bg({
                items: [
                    { id: 'less', label: 'Less', icon: stand(), iconOnly: true, step: -1, reel: 'qty' },
                    { id: 'qty', label: 'Quantity', content: '3', min: 0, max: 9 },
                    { id: 'level', label: 'Level', content: 'Low', values: ['Low', 'High'] },
                ],
            }),
        'button group: segments in the slot': (on) =>
            bg(
                { label: 'Text' },
                {
                    default: () => [
                        h(BgItem, { id: 'bold', label: 'Bold', icon: stand(), onSelect: on('bold') }),
                        h(BgItem, { id: 'off', label: 'Off', disabled: true }),
                        h(BgItem, { id: 'docs', label: 'Docs', href: '/docs', icon: stand(), confirm: 'Opened', reserve: ['Opening'], resetAfter: 250 }),
                    ],
                },
            ),
        'button group: a counter': (on) =>
            bg(
                { label: 'Quantity' },
                {
                    default: () => [
                        h(BgItem, { id: 'less', label: 'Less', icon: stand(), iconOnly: true, step: -1, reel: 'qty', onSelect: on('setQty') }),
                        h(BgItem, { id: 'qty', label: 'Quantity', content: '3', min: 0, max: 12 }),
                        h(BgItem, { id: 'more', label: 'More', icon: stand(), iconOnly: true, step: 1, reel: 'qty', onSelect: on('setQty') }),
                    ],
                },
            ),
        'button group: a counter with a suffix': () =>
            bg(
                { label: 'Width' },
                {
                    default: () => [
                        h(BgItem, { id: 'narrow', label: 'Narrower', icon: stand(), iconOnly: true, step: -10, reel: 'width' }),
                        h(BgItem, { id: 'width', label: 'Width', content: '98 px', max: 120 }),
                        h(BgItem, { id: 'wide', label: 'Wider', icon: stand(), iconOnly: true, step: 10, reel: 'width' }),
                    ],
                },
            ),
        'button group: a counter of zeros': () => bg({}, { default: () => [h(BgItem, { id: 'up', label: 'Up', step: 1 }), h(BgItem, { id: 'count', label: 'Count', content: '007', min: '' })] }),
        'button group: values that morph': (on) =>
            bg(
                { label: 'Level' },
                {
                    default: () => [
                        h(BgItem, { id: 'down', label: 'Down', icon: stand(), iconOnly: true, step: -1, reel: 'level', onSelect: on('setLevel') }),
                        h(BgItem, { id: 'level', label: 'Level', content: 'Medium', values: ['Low', 'Medium', 'High', '', true, false, 3, ['x']] }),
                        h(BgItem, { id: 'up', label: 'Up', icon: stand(), iconOnly: true, step: 1, reel: 'level' }),
                    ],
                },
            ),
        'button group: text that is not a number': () =>
            bg(
                {},
                {
                    default: () => [
                        h(BgItem, { id: 'say', label: 'Say', content: 'Ok  wait' }),
                        h(BgItem, { id: 'long', label: 'Long', content: '12 apples' }),
                        h(BgItem, { id: 'neg', label: 'Neg', content: '-4' }),
                        h(BgItem, { id: 'e', label: 'Élan', content: 'Éa / b', values: ['Éa / b', 'Ç'] }),
                    ],
                },
            ),
        'button group: a menu slot': (on) =>
            bg(
                { items: [{ id: 'edit', label: 'Edit' }] },
                {
                    menu: () => [
                        h(BgAction, { label: 'Docs', href: '/docs', icon: stand(), color: 'info' }),
                        h(BgAction, { label: 'Off', href: '/off', disabled: true }),
                        h(BgAction, { label: 'Ping', onSelect: on('ping'), class: 'font-bold' }, { default: () => ['Ping ', h('b', 'now')] }),
                    ],
                },
            ),
        'button group: a menu with items and a slot': (on) => bg({ items: [{ id: 'edit', label: 'Edit' }], dropdown: { label: 'Options', items: [{ label: 'Rename', onSelect: on('rename') }] } }, { menu: () => [h(BgAction, { label: 'Help' })] }),
        'button group: a cluster of buttons': () => bg({}, { default: () => [h(Button, null, { default: () => 'One' }), h(Button, null, { default: () => 'Two' }), h(Button, null, { default: () => 'Three' })] }),
        'button group: a cluster, vertical and apart': () => bg({ vertical: true, attached: false, class: 'gap-2', id: 'stack' }, { default: () => [h(Button, null, { default: () => 'One' }), h(Button, null, { default: () => 'Two' })] }),
        'button group: a cluster by orientation': () => bg({ orientation: 'vertical' }, { default: () => [h(Button, null, { default: () => 'One' })] }),
        'button group: button group action alone': () => () => h(BgAction, { label: 'Docs', icon: stand(), color: 'success', 'data-x': 'y' }),
        'button group: button group item alone': () => () => h(BgItem, { id: 'bold', label: 'Bold', icon: stand() }),
        'button group: a disabled group with a link': () => bg({ disabled: true, items: [{ id: 'docs', label: 'Docs', href: '/docs', confirm: 'Opened' }, { id: 'edit', label: 'Edit' }] }),
    };
}
