/** The Vue side of the float button's, the spreadsheet's and the deck's hand-written fixture cases (MarkupFixturesTest::cases()). */
export function cornerCases(C, h, stand) {
    return {
        'sidebar: resizable': () => h(C.Layout, { collapsable: true }, () => [h(C.Sidebar, { resizable: true, width: 280, minWidth: 220, maxWidth: 400 }, () => 'Menu'), h(C.LayoutMain, null, () => 'Page')]),
        'sheets: with a title': () => h(C.Sheets, { defaultValue: { data: [['a', 1]] }, title: 'Budget', name: 'budget', class: 'mt-4' }),
        'sheets: read only, bare': () => h(C.Sheets, { label: 'Prices', height: 'fill', readonly: true, menubar: false, toolbar: false, formulaBar: false, tabs: false, currency: '€', rounded: 'none', shadow: 'none' }),
        'slides: with a title': () => h(C.Slides, { defaultValue: [{ title: 'Launch', subtitle: 'May' }], title: 'Launch', name: 'deck', class: 'mt-4' }),
        'slides: read only, bare': () => h(C.Slides, { label: 'Launch', height: 'fill', readonly: true, menubar: false, toolbar: false, strip: false, notes: false, rounded: 'none', shadow: 'none' }),
        'float button: an icon': () => h(C.FloatButton, { icon: stand(), label: 'Inbox', badge: '3', class: 'lg:hidden', id: 'inbox' }),
        'float button: text, look and place': () => h(C.FloatButton, { icon: stand(), variant: 'danger-soft', size: 'md', rounded: 'xl', shadow: 'sm', position: 'top-left', offset: 12, offsetY: '4rem', badge: true, contained: true }, () => 'Compose'),
        'float button: a link, loading, no tooltip': () => [
            h(C.FloatButton, { icon: stand(), label: 'Files', kbd: '⌘ F', href: '/files', loading: true }),
            h(C.FloatButton, { icon: stand(), label: 'Bin', tooltip: false, disabled: true }),
        ],
        'float menu: its actions': () =>
            h(C.FloatButtonMenu, {
                label: 'Create',
                badge: '2',
                items: [
                    { label: 'Document', icon: stand(), onSelect: () => {} },
                    { label: 'Folder', icon: stand(), href: '/folders/new', badge: 4 },
                    { label: 'Bin', icon: stand(), color: 'danger', disabled: true },
                ],
            }, () => [h(C.FloatButtonItem, { label: 'Import', icon: stand(), onClick: () => {} })]),
        'float menu: side by side, on hover': () =>
            h(C.FloatButtonMenu, { label: 'Share', trigger: 'hover', direction: 'left', extended: true, tooltip: 'Share it', icon: stand(), openIcon: stand(), items: [{ label: 'Mail', icon: stand() }, { label: 'Copy', icon: stand(), badge: true }] }),
        'float group: back to top and a button': () =>
            h(C.FloatButtonGroup, { position: 'bottom-left', label: 'Tools' }, () => [
                h(C.FloatButtonBackToTop, { after: 200, progress: true, variant: 'outline' }),
                h(C.FloatButton, { icon: stand(), label: 'Inbox' }),
            ]),
    };
}
