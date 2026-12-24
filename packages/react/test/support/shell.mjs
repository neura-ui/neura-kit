/**
 * The React side of the app shell's hand-written fixture cases (MarkupFixturesTest::cases()):
 * <neura::layout>, its header and main pane, <neura::sidebar>, its brand, toggle and spacer.
 * The static walk, the shell's live states and its behaviour tests build them from here.
 */
export function shellCases(kit, h, stand) {
    const { Layout, LayoutHeader, LayoutMain, Navlist, NavlistItem, Sidebar, SidebarBrand, SidebarPush, SidebarToggle } = kit;
    const acme = () => h('span', null, 'Acme');
    const nav = () =>
        h(Navlist, { key: 'nav', currentUrl: 'http://localhost' },
            h(NavlistItem, { key: 1, href: '/inbox', label: 'Inbox', icon: stand(), badge: '3' }),
            h(NavlistItem, { key: 2, href: '/drafts', label: 'Drafts', icon: stand() }),
        );
    const title = () => h('span', null, 'Title');
    const body = () => h('p', null, 'Body');

    return {
        'layout: default': () => h(Layout, null, 'Hi'),
        'layout: collapsable': () => h(Layout, { collapsable: true }, 'Hi'),
        'layout: not collapsable': () => h(Layout, { collapsable: false }, 'Hi'),
        'layout: with a header': () => h(Layout, { variant: 'with-sidebar-header', collapsable: true }, 'Hi'),
        'layout: with a header, not collapsable': () => h(Layout, { variant: 'with-sidebar-header' }, 'Hi'),
        'layout: without a sidebar': () => h(Layout, { variant: 'without-sidebar', collapsable: true }, 'Hi'),
        'layout: full': () => h(Layout, { variant: 'full', collapsable: true }, 'Hi'),
        'layout: sidebar': () => h(Layout, { variant: 'sidebar' }, 'Hi'),
        'layout: unknown variant': () => h(Layout, { variant: 'floating' }, 'Hi'),
        'layout: contrast': () => h(Layout, { theme: 'contrast' }, 'Hi'),
        'layout: muted': () => h(Layout, { theme: 'muted' }, 'Hi'),
        'layout: accent': () => h(Layout, { theme: 'accent', accentColor: 'rose' }, 'Hi'),
        'layout: unknown theme and accent': () => h(Layout, { theme: 'neon', accentColor: 'pink' }, 'Hi'),
        'layout: class, style and attributes': () => h(Layout, { className: 'font-sans', style: { color: 'red' }, id: 'app', 'data-x': 'y' }, 'Hi'),
        'layout: an app': () =>
            h(Layout, { variant: 'with-sidebar-header', collapsable: true },
                h(LayoutHeader, { key: 'h' }, title()),
                h(Sidebar, { key: 's', brand: acme() }, nav(), h(SidebarPush, { key: 'push' })),
                h(LayoutMain, { key: 'm' }, body()),
            ),
        'layout: an app, sidebar only': () =>
            h(Layout, { collapsable: true },
                h(Sidebar, { key: 's', brand: acme() }, nav()),
                h(LayoutMain, { key: 'm' }, h(LayoutHeader, { key: 'h' }, title()), body()),
            ),
        'layout: an app, not collapsable': () => h(Layout, null, h(Sidebar, { key: 's', brand: acme() }, nav()), h(LayoutMain, { key: 'm' }, body())),
        'sidebar: default': () => h(Sidebar, null, 'Menu'),
        'sidebar: brand': () => h(Sidebar, { brand: acme() }, 'Menu'),
        'sidebar: brand that scrolls': () => h(Sidebar, { stickyHeader: false, brand: acme() }, 'Menu'),
        'sidebar: not scrollable': () => h(Sidebar, { scrollable: false }, 'Menu'),
        'sidebar: not collapsable': () => h(Sidebar, { collapsable: false, brand: acme() }, 'Menu'),
        'sidebar: scroll to the active link': () => h(Sidebar, { scrollToActive: true }, 'Menu'),
        'sidebar: scroll to the active link, not collapsable': () => h(Sidebar, { scrollToActive: true, collapsable: false }, 'Menu'),
        'sidebar: class and attributes': () => h(Sidebar, { className: 'w-72', id: 'side', 'data-x': 'y' }, 'Menu'),
        'sidebar: in a layout': () => h(Layout, null, h(Sidebar, { brand: acme() }, 'Menu')),
        'sidebar: in a layout not collapsable': () => h(Layout, { collapsable: false }, h(Sidebar, { brand: acme() }, 'Menu')),
        'sidebar brand: default': () => h(SidebarBrand, null, acme()),
        'sidebar brand: not collapsable': () => h(SidebarBrand, { collapsable: false, className: 'px-2' }, acme()),
        'sidebar toggle: default': () => h(SidebarToggle),
        'sidebar toggle: mobile': () => h(SidebarToggle, { mobile: true, tooltip: 'Menu' }),
        'sidebar toggle: class and attributes': () => h(SidebarToggle, { className: 'ml-auto', id: 'toggle' }),
        'sidebar push': () => h(SidebarPush, { className: 'min-h-4' }),
        'layout header: default': () => h(LayoutHeader, null, title()),
        'layout header: options': () => h(LayoutHeader, { sticky: false, size: 'md', centered: false, direction: 'vertical', className: 'h-20', id: 'top' }, title()),
        'layout header: brand and actions': () =>
            h(LayoutHeader, { brand: acme(), brandProps: { className: 'font-bold' }, actions: h('button', { type: 'button' }, 'Go'), actionsProps: { className: 'ms-2' } }, title()),
        'layout header: no toggle, unknown size and direction': () => h(LayoutHeader, { withSidebarToggle: false, size: 'huge', direction: 'diagonal' }, title()),
        'layout main: default': () => h(LayoutMain, null, body()),
        'layout main: class and attributes': () => h(LayoutMain, { className: 'bg-surface-inset', id: 'main' }, body()),
    };
}
