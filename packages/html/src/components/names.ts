/**
 * The classes the script draws a component for: `<div class="date-picker">`. Each name is
 * followed by the options that also stand on their own (`tabs-pills` is a whole `tabs`).
 * This list is in the main script; the components it names are loaded when a page has one.
 *
 * The components that CSS alone draws (btn-primary, card, input…) are not here: they are in
 * packages/theme/scripts/classes/spec.mjs, and no name is in both (test/names.test.mjs).
 */
export const NAMES: Record<string, string> = {
    // Actions
    'action-button': '',
    'split-button': '',
    'split-button-item': '',
    'button-group': '',
    'button-group-item': '',
    'button-group-action': '',
    'expanding-button-group': '',
    'expanding-button-group-item': '',
    'confirm-morph': '',
    'float-button': '',
    'float-button-menu': '',
    'float-button-item': '',
    'float-button-group': '',
    'float-button-back-to-top': '',
    dropdown: '',
    'dropdown-item': '',
    'dropdown-group': '',
    'dropdown-separator': '',
    'dropdown-submenu': '',
    'context-menu': '',
    'context-menu-item': '',
    'context-menu-group': '',
    'context-menu-separator': '',

    // Fields
    'select-menu': '',
    'select-searchable': '',
    'select-multiple': '',
    'select-clearable': '',
    'select-option': '',
    'select-action': '',
    'select-option-action': '',
    'select-panel': '',
    'input-clearable': '',
    'input-copyable': '',
    'input-revealable': '',
    autocomplete: '',
    'autocomplete-option': '',
    'checkbox-group': 'pills cards',
    'checkbox-item': '',
    'radio-group': 'segmented pills cards',
    'radio-item': '',
    'tags-input': '',
    'number-field': '',
    'phone-input': '',
    'mention-input': '',
    composer: 'inline',
    otp: '',
    'otp-input': '',
    'otp-separator': '',
    rating: '',
    slider: 'range',
    dropzone: 'avatar card cover minimal solid',
    'signature-pad': '',
    'rule-builder': '',
    filters: 'card minimal solid',
    'switch-icons': '',

    // Pickers
    calendar: 'range multiple',
    'date-picker': 'range multiple time',
    'time-picker': 'range multiple',
    'date-reel': '',
    'time-dial': '',
    'time-grid': '',
    'color-picker': '',
    'emoji-picker': 'button',
    recurrence: '',

    // Overlays
    modal: '',
    'modal-header': '',
    'modal-body': '',
    'modal-footer': '',
    dialog: '',
    sideover: 'left right',
    'sideover-header': '',
    'sideover-body': '',
    'sideover-footer': '',
    'floating-window': '',
    'floating-window-header': '',
    'floating-window-body': '',
    'floating-window-footer': '',
    spotlight: '',
    popover: '',
    'popover-trigger': '',
    'popover-overlay': '',
    'hover-card': '',
    'hover-card-header': '',
    'hover-card-stats': '',
    'hover-card-stat': '',
    'hover-card-footer': '',
    tooltip: 'light',

    // Navigation
    tabs: 'pills',
    'tabs-list': 'pills',
    'tabs-trigger': 'pills',
    'tabs-content': '',
    wizard: 'vertical',
    'wizard-steps': 'pills tabs',
    'wizard-step': '',
    'wizard-navigation': '',
    'breadcrumbs-menu': 'contained pills steps',
    'breadcrumbs-item': '',
    'navlist-group': 'card compact separated',
    tree: 'bordered ghost',
    command: '',
    'command-input': '',
    'command-items': '',
    'command-item': '',

    // Layout
    layout: '',
    'layout-header': '',
    'layout-main': '',
    sidebar: '',
    'sidebar-brand': '',
    'sidebar-push': '',
    'sidebar-toggle': '',

    // Data
    kanban: 'compact flat outlined colorful',
    'data-table': '',
    'event-calendar': '',
    'file-manager': '',
    'image-gallery': '',
    'json-viewer': '',
    'file-diff': '',
    flow: '',
    chart: 'minimal',
    map: '',
    'network-map': '',
    bars: '',
    sparkline: '',
    'contribution-graph': '',
    'activity-rings': '',
    sheets: '',
    slides: '',
    editor: '',

    // AI and the rest
    'spinner-dots': '',
    'spinner-pulse': '',
    'spinner-bars': '',
    'spinner-square': '',
    'spinner-dual-ring': '',
    'thinking-state': '',
    'todo-list': '',
    'web-search': '',
    'image-generation': '',
    orb: '',
    preloader: '',
    'theme-switcher': 'inline stacked pullcord',
    'icon-stack': '',
};

/** `data-neura="off"`: an element whose class is not the kit's. */
export const OFF = 'data-neura';

const known = new Map<string, string>();

for (const [name, options] of Object.entries(NAMES)) {
    for (const option of options.split(' ')) if (option) known.set(`${name}-${option}`, name);
}
// Last, so that a component's own name wins over another's option.
for (const name of Object.keys(NAMES)) known.set(name, name);

/** The component a class names, if any. */
export const componentOf = (token: string): string | undefined => known.get(token);

/** The component an element stands for, or null. `data-neura="off"` keeps an element as it is. */
export function nameOf(element: Element): string | null {
    const names = element.getAttribute('class');
    // Markup Blade rendered (snippets/) is Alpine's, whatever its classes are.
    if (!names || element.getAttribute(OFF) === 'off' || element.hasAttribute('x-data')) return null;
    let found: string | null = null;

    for (const token of names.split(/\s+/)) {
        const name = known.get(token);
        // `select-searchable select-multiple`: one component. Two different ones: the first.
        if (name && !found) found = name;
    }

    return found;
}

/** The elements under a root that stand for a component, the outermost only. */
export function outermost(root: ParentNode): Element[] {
    const found: Element[] = [];

    for (const element of root.querySelectorAll('[class]')) {
        if (found.length && found[found.length - 1].contains(element)) continue;
        if (nameOf(element)) found.push(element);
    }

    return found;
}
