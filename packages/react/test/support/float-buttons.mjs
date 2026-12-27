/** The React side of the float button's, the spreadsheet's and the deck's hand-written fixture cases (MarkupFixturesTest::cases()). */
export function cornerCases(kit, h, stand) {
    const { FloatButton, FloatButtonBackToTop, FloatButtonGroup, FloatButtonItem, FloatButtonMenu, Fragment, Layout, LayoutMain, Sheets, Sidebar, Slides } = kit;

    return {
        'sidebar: resizable': () => h(Layout, { collapsable: true }, h(Sidebar, { key: 's', resizable: true, width: 280, minWidth: 220, maxWidth: 400 }, 'Menu'), h(LayoutMain, { key: 'm' }, 'Page')),
        'sheets: with a title': () => h(Sheets, { defaultValue: { data: [['a', 1]] }, title: 'Budget', name: 'budget', className: 'mt-4' }),
        'sheets: read only, bare': () => h(Sheets, { label: 'Prices', height: 'fill', readOnly: true, menubar: false, toolbar: false, formulaBar: false, tabs: false, currency: '€', rounded: 'none', shadow: 'none' }),
        'slides: with a title': () => h(Slides, { defaultValue: [{ title: 'Launch', subtitle: 'May' }], title: 'Launch', name: 'deck', className: 'mt-4' }),
        'slides: read only, bare': () => h(Slides, { label: 'Launch', height: 'fill', readOnly: true, menubar: false, toolbar: false, strip: false, notes: false, rounded: 'none', shadow: 'none' }),
        'float button: an icon': () => h(FloatButton, { icon: stand(), label: 'Inbox', badge: '3', className: 'lg:hidden', id: 'inbox' }),
        'float button: text, look and place': () => h(FloatButton, { icon: stand(), variant: 'danger-soft', size: 'md', rounded: 'xl', shadow: 'sm', position: 'top-left', offset: 12, offsetY: '4rem', badge: true, contained: true }, 'Compose'),
        'float button: a link, loading, no tooltip': () =>
            h(Fragment, null,
                h(FloatButton, { icon: stand(), label: 'Files', kbd: '⌘ F', href: '/files', loading: true }),
                h(FloatButton, { icon: stand(), label: 'Bin', tooltip: false, disabled: true }),
            ),
        'float menu: its actions': () =>
            h(FloatButtonMenu, {
                label: 'Create',
                badge: '2',
                items: [
                    { label: 'Document', icon: stand(), onSelect: () => {} },
                    { label: 'Folder', icon: stand(), href: '/folders/new', badge: 4 },
                    { label: 'Bin', icon: stand(), color: 'danger', disabled: true },
                ],
            }, h(FloatButtonItem, { label: 'Import', icon: stand(), onClick: () => {} })),
        'float menu: side by side, on hover': () =>
            h(FloatButtonMenu, { label: 'Share', trigger: 'hover', direction: 'left', extended: true, tooltip: 'Share it', icon: stand(), openIcon: stand(), items: [{ label: 'Mail', icon: stand() }, { label: 'Copy', icon: stand(), badge: true }] }),
        'float group: back to top and a button': () =>
            h(FloatButtonGroup, { position: 'bottom-left', label: 'Tools' },
                h(FloatButtonBackToTop, { key: 'top', after: 200, progress: true, variant: 'outline' }),
                h(FloatButton, { key: 'inbox', icon: stand(), label: 'Inbox' }),
            ),
    };
}
