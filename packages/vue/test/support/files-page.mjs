/**
 * The dropzone's and the file manager's pages for the hydration tests (../files-ssr.test.mjs).
 * Run as a script, it prints one as a server renders it: in plain Node, with no window.
 */
export function dropzonePage(h, kit, heard = () => {}) {
    return h('div', null, [
        h(kit.Dropzone, { id: 'docs', name: 'docs', accept: '*', multiple: true, defaultValue: [{ filename: 'plan.pdf', size: 2048 }], 'onUpdate:modelValue': heard }),
        h(kit.Dropzone, { id: 'face', variant: 'avatar' }),
    ]);
}

const TREE = [
    { id: 'docs', name: 'Documents', type: 'folder', children: [{ id: 'notes', name: 'notes.txt', size: 5 }] },
    { id: 'report', name: 'report.pdf', size: 100, modified: '2026-05-01T08:00:00' },
];
export function fileManagerPage(h, kit, heard = () => {}) {
    return h('div', null, [
        h(kit.FileManager, { id: 'files', items: TREE, sidebar: true, shortcuts: [{ id: 'home', label: 'My files' }], onNavigate: heard }),
        h(kit.FileManager, { id: 'cards', items: TREE, view: 'grid', starrable: true }),
    ]);
}

export const PAGES = { dropzone: dropzonePage, fileManager: fileManagerPage };

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    const kit = await import('../../dist/index.js');
    process.stdout.write(await renderToString(createSSRApp({ render: () => PAGES[process.argv[2]](h, kit) })));
}
