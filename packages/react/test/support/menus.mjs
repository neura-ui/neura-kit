/**
 * The React side of the menus' hand-written fixture cases (MarkupFixturesTest::cases()): the
 * dropdown's button and menu and the context menu's content are named slots there, props here.
 * The navigation list in a sidebar, collapsed and open, too.
 * The static walk and the live states build them from here.
 */
export function menuCases(kit, h, stand) {
    const { ContextMenu, ContextMenuGroup, ContextMenuItem, ContextMenuSeparator, Dropdown, DropdownGroup, DropdownItem, DropdownSeparator, DropdownSubmenu } = kit;
    const options = () => h('button', { type: 'button' }, 'Options');
    const rightClick = () => h('div', null, 'Right click');

    const { Navlist, NavlistItem } = kit;
    // The sidebar the layouts mark data-collapsed when it is collapsed.
    const sidebar = (collapsed) =>
        h(
            'div',
            collapsed ? { 'data-collapsed': '' } : null,
            h('div', { 'data-slot': 'sidebar' }, h(Navlist, { currentUrl: 'http://localhost' }, h(NavlistItem, { key: 1, href: '/inbox', label: 'Inbox', icon: stand(), badge: '3' }), h(NavlistItem, { key: 2, href: '/drafts', label: 'Drafts', icon: stand() }))),
        );

    return {
        'navlist: in a collapsed sidebar': () => sidebar(true),
        'navlist: in an open sidebar': () => sidebar(false),
        'dropdown: default': () => h(Dropdown, { button: options() }, h(DropdownItem, { key: 1 }, 'Rename'), h(DropdownItem, { key: 2 }, 'Duplicate')),
        'dropdown: position, slot attributes, wrapper class': () =>
            h(Dropdown, { position: 'top-end', className: 'ml-2', id: 'actions', button: 'Go', buttonProps: { className: 'gap-1' }, menuProps: { className: 'w-60', 'data-test': 'menu' } }, 'Hi'),
        'dropdown: odd position': () => h(Dropdown, { position: 'middle-odd', button: 'Go' }, 'Hi'),
        'dropdown: side only': () => h(Dropdown, { position: 'left', button: 'Go' }, 'Hi'),
        'dropdown: disabled': () => h(Dropdown, { disabled: true, button: 'Go' }, h(DropdownItem, null, 'Rename')),
        'dropdown: disabled false': () => h(Dropdown, { disabled: false, button: 'Go' }, 'Hi'),
        'dropdown: in a portal': () => h(Dropdown, { portal: true, button: 'Go' }, h(DropdownItem, null, 'Rename')),
        'dropdown: everything in the menu': () =>
            h(
                Dropdown,
                { button: options() },
                h(DropdownItem, { key: 'a', icon: stand() }, 'Rename'),
                h(DropdownItem, { key: 'b', disabled: true }, 'Archive'),
                h(DropdownSeparator, { key: 'c' }),
                h(DropdownGroup, { key: 'd', label: 'More' }, h(DropdownItem, { href: '/x', variant: 'danger' }, 'Delete')),
                h(DropdownSubmenu, { key: 'e', label: 'Move', icon: stand() }, h(DropdownItem, { key: 1 }, 'Inbox'), h(DropdownItem, { key: 2 }, 'Spam')),
            ),
        'context menu: default': () => h(ContextMenu, { content: h(ContextMenuItem, { label: 'Rename' }) }, rightClick()),
        'context menu: everything': () =>
            h(
                ContextMenu,
                {
                    className: 'block',
                    content: [
                        h(ContextMenuGroup, { key: 1, label: 'File' }),
                        h(ContextMenuItem, { key: 2, icon: stand(), label: 'Rename', shortcut: 'F2' }),
                        h(ContextMenuSeparator, { key: 3 }),
                        h(ContextMenuItem, { key: 4, label: 'Delete', variant: 'danger', disabled: true }),
                    ],
                },
                rightClick(),
            ),
        'context menu: disabled, no content': () => h(ContextMenu, { disabled: true }, rightClick()),
    };
}
