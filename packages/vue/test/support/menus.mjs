/**
 * The Vue side of the menus' hand-written fixture cases (MarkupFixturesTest::cases()): the
 * dropdown's button and menu and the context menu's content are named slots there and here.
 * The navigation list in a sidebar, collapsed and open, too.
 * The static walk and the live states build them from here.
 */
export function menuCases(C, h, stand) {
    const options = () => h('button', { type: 'button' }, 'Options');
    const rightClick = () => h('div', 'Right click');

    // The sidebar the layouts mark data-collapsed when it is collapsed.
    const sidebar = (collapsed) =>
        h('div', collapsed ? { 'data-collapsed': '' } : null, [
            h('div', { 'data-slot': 'sidebar' }, [h(C.Navlist, { currentUrl: 'http://localhost' }, () => [h(C.NavlistItem, { href: '/inbox', label: 'Inbox', icon: stand(), badge: '3' }), h(C.NavlistItem, { href: '/drafts', label: 'Drafts', icon: stand() })])]),
        ]);

    return {
        'navlist: in a collapsed sidebar': () => sidebar(true),
        'navlist: in an open sidebar': () => sidebar(false),
        'dropdown: default': () => h(C.Dropdown, null, { button: options, menu: () => [h(C.DropdownItem, null, () => 'Rename'), h(C.DropdownItem, null, () => 'Duplicate')] }),
        'dropdown: position, slot attributes, wrapper class': () =>
            h(C.Dropdown, { position: 'top-end', class: 'ml-2', id: 'actions', button: 'Go', buttonProps: { class: 'gap-1' }, menuProps: { class: 'w-60', 'data-test': 'menu' } }, () => 'Hi'),
        'dropdown: odd position': () => h(C.Dropdown, { position: 'middle-odd', button: 'Go' }, () => 'Hi'),
        'dropdown: side only': () => h(C.Dropdown, { position: 'left', button: 'Go' }, () => 'Hi'),
        'dropdown: disabled': () => h(C.Dropdown, { disabled: true, button: 'Go' }, () => h(C.DropdownItem, null, () => 'Rename')),
        'dropdown: disabled false': () => h(C.Dropdown, { disabled: false, button: 'Go' }, () => 'Hi'),
        'dropdown: in a portal': () => h(C.Dropdown, { portal: true, button: 'Go' }, () => h(C.DropdownItem, null, () => 'Rename')),
        'dropdown: everything in the menu': () =>
            h(C.Dropdown, null, {
                button: options,
                default: () => [
                    h(C.DropdownItem, { icon: stand() }, () => 'Rename'),
                    h(C.DropdownItem, { disabled: true }, () => 'Archive'),
                    h(C.DropdownSeparator),
                    h(C.DropdownGroup, { label: 'More' }, () => h(C.DropdownItem, { href: '/x', variant: 'danger' }, () => 'Delete')),
                    h(C.DropdownSubmenu, { label: 'Move', icon: stand() }, () => [h(C.DropdownItem, null, () => 'Inbox'), h(C.DropdownItem, null, () => 'Spam')]),
                ],
            }),
        'context menu: default': () => h(C.ContextMenu, null, { default: rightClick, content: () => h(C.ContextMenuItem, { label: 'Rename' }) }),
        'context menu: everything': () =>
            h(
                C.ContextMenu,
                { class: 'block' },
                {
                    default: rightClick,
                    content: () => [
                        h(C.ContextMenuGroup, { label: 'File' }),
                        h(C.ContextMenuItem, { icon: stand(), label: 'Rename', shortcut: 'F2' }),
                        h(C.ContextMenuSeparator),
                        h(C.ContextMenuItem, { label: 'Delete', variant: 'danger', disabled: true }),
                    ],
                },
            ),
        'context menu: disabled, no content': () => h(C.ContextMenu, { disabled: true }, rightClick),
    };
}
