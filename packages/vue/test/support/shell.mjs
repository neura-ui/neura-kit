/**
 * The Vue side of the app shell's hand-written fixture cases (MarkupFixturesTest::cases()):
 * <neura::layout>, its header and main pane, <neura::sidebar>, its brand, toggle and spacer.
 * Named slots there are named slots here. The static walk, the shell's live states and its
 * behaviour tests build them from here.
 */
export function shellCases(C, h, stand) {
    const acme = () => h('span', 'Acme');
    const nav = () =>
        h(C.Navlist, { currentUrl: 'http://localhost' }, () => [
            h(C.NavlistItem, { href: '/inbox', label: 'Inbox', icon: stand(), badge: '3' }),
            h(C.NavlistItem, { href: '/drafts', label: 'Drafts', icon: stand() }),
        ]);
    const title = () => h('span', 'Title');
    const body = () => h('p', 'Body');

    return {
        'layout: default': () => h(C.Layout, null, () => 'Hi'),
        'layout: collapsable': () => h(C.Layout, { collapsable: true }, () => 'Hi'),
        'layout: not collapsable': () => h(C.Layout, { collapsable: false }, () => 'Hi'),
        'layout: with a header': () => h(C.Layout, { variant: 'with-sidebar-header', collapsable: true }, () => 'Hi'),
        'layout: with a header, not collapsable': () => h(C.Layout, { variant: 'with-sidebar-header' }, () => 'Hi'),
        'layout: without a sidebar': () => h(C.Layout, { variant: 'without-sidebar', collapsable: true }, () => 'Hi'),
        'layout: full': () => h(C.Layout, { variant: 'full', collapsable: true }, () => 'Hi'),
        'layout: sidebar': () => h(C.Layout, { variant: 'sidebar' }, () => 'Hi'),
        'layout: unknown variant': () => h(C.Layout, { variant: 'floating' }, () => 'Hi'),
        'layout: contrast': () => h(C.Layout, { theme: 'contrast' }, () => 'Hi'),
        'layout: muted': () => h(C.Layout, { theme: 'muted' }, () => 'Hi'),
        'layout: accent': () => h(C.Layout, { theme: 'accent', accentColor: 'rose' }, () => 'Hi'),
        'layout: unknown theme and accent': () => h(C.Layout, { theme: 'neon', accentColor: 'pink' }, () => 'Hi'),
        'layout: class, style and attributes': () => h(C.Layout, { class: 'font-sans', style: 'color: red', id: 'app', 'data-x': 'y' }, () => 'Hi'),
        'layout: an app': () =>
            h(C.Layout, { variant: 'with-sidebar-header', collapsable: true }, () => [
                h(C.LayoutHeader, null, () => title()),
                h(C.Sidebar, null, { brand: acme, default: () => [nav(), h(C.SidebarPush)] }),
                h(C.LayoutMain, null, () => body()),
            ]),
        'layout: an app, sidebar only': () =>
            h(C.Layout, { collapsable: true }, () => [
                h(C.Sidebar, null, { brand: acme, default: () => nav() }),
                h(C.LayoutMain, null, () => [h(C.LayoutHeader, null, () => title()), body()]),
            ]),
        'layout: an app, not collapsable': () => h(C.Layout, null, () => [h(C.Sidebar, null, { brand: acme, default: () => nav() }), h(C.LayoutMain, null, () => body())]),
        'sidebar: default': () => h(C.Sidebar, null, () => 'Menu'),
        'sidebar: brand': () => h(C.Sidebar, null, { brand: acme, default: () => 'Menu' }),
        'sidebar: brand that scrolls': () => h(C.Sidebar, { stickyHeader: false }, { brand: acme, default: () => 'Menu' }),
        'sidebar: not scrollable': () => h(C.Sidebar, { scrollable: false }, () => 'Menu'),
        'sidebar: not collapsable': () => h(C.Sidebar, { collapsable: false }, { brand: acme, default: () => 'Menu' }),
        'sidebar: scroll to the active link': () => h(C.Sidebar, { scrollToActive: true }, () => 'Menu'),
        'sidebar: scroll to the active link, not collapsable': () => h(C.Sidebar, { scrollToActive: true, collapsable: false }, () => 'Menu'),
        'sidebar: class and attributes': () => h(C.Sidebar, { class: 'w-72', id: 'side', 'data-x': 'y' }, () => 'Menu'),
        'sidebar: in a layout': () => h(C.Layout, null, () => h(C.Sidebar, null, { brand: acme, default: () => 'Menu' })),
        'sidebar: in a layout not collapsable': () => h(C.Layout, { collapsable: false }, () => h(C.Sidebar, null, { brand: acme, default: () => 'Menu' })),
        'sidebar brand: default': () => h(C.SidebarBrand, null, () => acme()),
        'sidebar brand: not collapsable': () => h(C.SidebarBrand, { collapsable: false, class: 'px-2' }, () => acme()),
        'sidebar toggle: default': () => h(C.SidebarToggle),
        'sidebar toggle: mobile': () => h(C.SidebarToggle, { mobile: true, tooltip: 'Menu' }),
        'sidebar toggle: class and attributes': () => h(C.SidebarToggle, { class: 'ml-auto', id: 'toggle' }),
        'sidebar push': () => h(C.SidebarPush, { class: 'min-h-4' }),
        'layout header: default': () => h(C.LayoutHeader, null, () => title()),
        'layout header: options': () => h(C.LayoutHeader, { sticky: false, size: 'md', centered: false, direction: 'vertical', class: 'h-20', id: 'top' }, () => title()),
        'layout header: brand and actions': () =>
            h(C.LayoutHeader, { brandProps: { class: 'font-bold' }, actionsProps: { class: 'ms-2' } }, { brand: acme, actions: () => h('button', { type: 'button' }, 'Go'), default: () => title() }),
        'layout header: no toggle, unknown size and direction': () => h(C.LayoutHeader, { withSidebarToggle: false, size: 'huge', direction: 'diagonal' }, () => title()),
        'layout main: default': () => h(C.LayoutMain, null, () => body()),
        'layout main: class and attributes': () => h(C.LayoutMain, { class: 'bg-surface-inset', id: 'main' }, () => body()),
    };
}
