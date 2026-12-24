/** The page of packages/shared/test/boards-ssr.mjs. Run by itself, it prints it as a server renders it (no DOM). */
export function boardsPage(kit, h, heard = () => {}) {
    const wizard = (props, steps, panel, more) =>
        h(kit.Wizard, props, () => [h(kit.WizardSteps, more), ...steps.map((_, index) => h(kit.WizardStep, { key: index, step: index + 1 }, () => panel(index + 1))), h(kit.WizardNavigation)]);
    const steps = ['Account', { label: 'Team', description: 'Who' }, 'Review'];

    return () =>
        h('div', [
            h(kit.Kanban, { id: 'board', defaultValue: [{ title: 'To do', cards: [{ id: 1, title: 'Plan' }, { id: 2, title: 'Write' }] }, { title: 'Done', cards: [] }] }),
            h(kit.Kanban, { id: 'none' }),
            wizard({ id: 'setup', steps, 'onUpdate:modelValue': heard }, steps, (step) => `One ${step}`, { variant: 'default' }),
            wizard({ steps: ['A', 'B'], modelValue: 2 }, ['A', 'B'], (step) => `Two ${step}`),
        ]);
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
    const { createSSRApp, h } = await import('vue');
    const { renderToString } = await import('vue/server-renderer');
    process.stdout.write(await renderToString(createSSRApp({ render: boardsPage(await import('../../dist/index.js'), h) })));
}
