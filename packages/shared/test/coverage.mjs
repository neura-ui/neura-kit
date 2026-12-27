import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fixture } from './markup.mjs';

/**
 * When the parity cases are enough: every component a package exports is held to a Blade
 * view by some case, and every key of the class tables the components share is reached by a
 * case PHP describes (MarkupFixturesTest::described()) or a live state
 * (tests/fixtures/live-markup.json). A new component or a new key fails here until it has one.
 */

// The tables, from the source the packages bundle: TypeScript run as it is, its
// extensionless imports resolved as Vite does.
await import('../../../tests/js/support/resolve-ts.mjs');
const classes = await import('../src/classes.ts');
const { POSITIONS } = await import('../src/toast-view.ts');

const live = JSON.parse(readFileSync(new URL('../../../tests/fixtures/live-markup.json', import.meta.url), 'utf8'));

/** Each exported component and the Blade view its markup is held to. */
const VIEWS = {
    JsonViewer: 'json-viewer',
    ActivityRings: 'activity-rings',
    Tree: 'tree',
    NumberField: 'number-field',
    TimeDial: 'time-dial',
    RuleBuilder: 'rule-builder',
    DateReel: 'date-reel',
    MentionInput: 'mention-input',
    ThemeSwitcher: 'theme-switcher',
    Orb: 'orb',
    Preloader: 'preloader',
    SignaturePad: 'signature-pad',
    Composer: 'composer',
    ImageGallery: 'image-gallery',
    ModalManagerProvider: 'modal-manager',
    SideoverManagerProvider: 'sideover-manager',
    SideoverHeader: 'sideover.header',
    SideoverBody: 'sideover.body',
    SideoverFooter: 'sideover.footer',
    FloatingWindow: 'floating-window',
    FloatingWindowHeader: 'floating-window.header',
    FloatingWindowBody: 'floating-window.body',
    FloatingWindowFooter: 'floating-window.footer',
    FloatingWindowManagerProvider: 'floating-window-manager',
    FloatButton: 'float-button',
    FloatButtonBackToTop: 'float-button.back-to-top',
    FloatButtonGroup: 'float-button.group',
    FloatButtonItem: 'float-button.item',
    FloatButtonMenu: 'float-button.menu',
    Sheets: 'sheets',
    Slides: 'slides',
    SpotlightProvider: 'spotlight-manager',
    SimpleTable: 'simple-table',
    SimpleTableHead: 'simple-table.head',
    SimpleTableBody: 'simple-table.body',
    SimpleTableRow: 'simple-table.row',
    SimpleTableHeading: 'simple-table.heading',
    SimpleTableCell: 'simple-table.cell',
    ColorPicker: 'color-picker',
    PhoneInput: 'phone-input',
    Autocomplete: 'autocomplete',
    AutocompleteOption: 'autocomplete.option',
    Select: 'select',
    SelectOption: 'select.option',
    SelectAction: 'select.action',
    SelectOptionAction: 'select.option-action',
    SelectPanel: 'select.panel',
    // The palette's own view draws all of it: command.items and command.item are in none.
    Command: 'command',
    CommandInput: 'command',
    CommandItem: 'command',
    CommandItems: 'command',
    TagsInput: 'tags-input',
    Calendar: 'calendar',
    Flow: 'flow',
    EventCalendar: 'event-calendar',
    TimeGrid: 'time-grid',
    TimePicker: 'time-picker',
    TimePickerColumns: 'time-picker.columns',
    DatePicker: 'date-picker',
    Recurrence: 'recurrence',
    Editor: 'editor',
    Dropzone: 'dropzone', FileManager: 'file-manager',
    Table: 'table',
    Kanban: 'kanban', Wizard: 'wizard', WizardNavigation: 'wizard.navigation', WizardStep: 'wizard.step', WizardSteps: 'wizard.steps',
    Alert: 'alerts',
    Callout: 'callout',
    CalloutHeading: 'callout.heading',
    CalloutText: 'callout.text',
    CalloutLink: 'callout.link',
    ErrorMessage: 'error',
    EmptyState: 'empty-state',
    Skeleton: 'skeleton',
    Progress: 'progress',
    Avatar: 'avatar',
    AvatarGroup: 'avatar.group',
    IconStack: 'icon-stack',
    Navbar: 'navbar',
    NavbarItem: 'navbar.item',
    Badge: 'badge',
    Heading: 'heading',
    Text: 'text',
    Description: 'description',
    Kbd: 'kbd',
    Link: 'link',
    Label: 'label',
    Field: 'field',
    Fieldset: 'fieldset',
    Divider: 'divider',
    Separator: 'separator',
    Spacer: 'spacer',
    Container: 'container',
    Section: 'section',
    Card: 'card',
    Box: 'box',
    Stack: 'stack',
    Grid: 'grid',
    Col: 'col',
    Form: 'form',
    Brand: 'brand',
    Bars: 'bars',
    Sparkline: 'sparkline',
    FileDiff: 'file-diff',
    ImageGeneration: 'image-generation',
    ThinkingState: 'thinking-state',
    WebSearch: 'web-search',
    TodoList: 'todo-list',
    ContributionGraph: 'contribution-graph',
    Tooltip: 'tooltip',
    Breadcrumbs: 'breadcrumbs',
    BreadcrumbsItem: 'breadcrumbs.item',
    HoverCard: 'hover-card',
    HoverCardHeader: 'hover-card.header',
    HoverCardStats: 'hover-card.stats',
    HoverCardStat: 'hover-card.stat',
    HoverCardFooter: 'hover-card.footer',
    Popup: 'popup',
    Popover: 'popover',
    PopoverTrigger: 'popover.trigger',
    PopoverOverlay: 'popover.overlay',
    Dropdown: 'dropdown',
    DropdownItem: 'dropdown.item',
    DropdownGroup: 'dropdown.group',
    DropdownSeparator: 'dropdown.separator',
    DropdownSubmenu: 'dropdown.submenu',
    ContextMenu: 'context-menu',
    ContextMenuItem: 'context-menu.item',
    ContextMenuGroup: 'context-menu.group',
    ContextMenuSeparator: 'context-menu.separator',
    Input: 'input',
    Textarea: 'textarea',
    Checkbox: 'checkbox',
    CheckboxGroup: 'checkbox.group',
    RadioGroup: 'radio.group',
    RadioItem: 'radio.item',
    Switch: 'switch',
    Accordion: 'accordion',
    AccordionItem: 'accordion.item',
    AccordionTrigger: 'accordion.trigger',
    AccordionContent: 'accordion.content',
    Tabs: 'tabs',
    TabsList: 'tabs.list',
    TabsTrigger: 'tabs.trigger',
    TabsContent: 'tabs.content',
    Timeline: 'timeline',
    TimelineItem: 'timeline.item',
    Rating: 'rating',
    Otp: 'otp',
    OtpInput: 'otp.input',
    OtpSeparator: 'otp.separator',
    Navlist: 'navlist',
    NavlistItem: 'navlist.item',
    NavlistGroup: 'navlist.group',
    NavlistLabel: 'navlist.label',
    NavlistSeparator: 'navlist.separator',
    Layout: 'layout',
    LayoutHeader: 'layout.header',
    LayoutMain: 'layout.main',
    Sidebar: 'sidebar',
    SidebarBrand: 'sidebar.brand',
    SidebarToggle: 'sidebar.toggle',
    SidebarPush: 'sidebar.push',
    Button: 'button',
    Spinner: 'spinner',
    Slider: 'slider',
    Modal: 'modal',
    ModalHeader: 'modal.header',
    ModalBody: 'modal.body',
    ModalFooter: 'modal.footer',
    Dialog: 'dialog',
    ToastProvider: 'toast',
    DialogProvider: 'dialog-manager',
    ActionButton: 'action-button',
    SplitButton: 'split-button',
    SplitButtonItem: 'split-button.item',
    ConfirmMorph: 'confirm-morph',
    ExpandingButtonGroup: 'expanding-button-group',
    ExpandingButtonGroupItem: 'expanding-button-group.item',
    ButtonGroup: 'button-group',
    ButtonGroupItem: 'button-group.item',
    ButtonGroupAction: 'button-group.action',
    // Vue only, the icons the components draw: the dialog manager's, and the modal
    // header's close button. Compared there, on their class.
    OutlineIcon: 'dialog-manager',
    XMarkIcon: 'modal.header',
    Chart: 'chart',
    Map: 'map',
    NetworkMap: 'network-map',
    Filters: 'filters', EmojiPicker: 'emoji-picker',
};

/** Exported components with no markup of their own. */
const NO_MARKUP = {
    NeuraKitProvider: 'provides the config and the strings',
    ServerToasts: 'hands the server toasts to the ToastProvider',
    Fonts: 'writes the style sheet of the font settings, as `@neuraFonts` does',
};

/** The Blade views the fixture cases render, tags inside a case included. */
const rendered = new Set(fixture.flatMap((entry) => [...entry.blade.matchAll(/<x-neura::([\w.-]+)/g)].map((match) => match[1])));
// Its view draws only in its Livewire component: the HTML PHP drew is in its own fixture (SpotlightTranscriptTest), checked at rest and in every state.
if (JSON.parse(readFileSync(new URL('../../../tests/fixtures/spotlight-states.json', import.meta.url), 'utf8')).length) rendered.add('spotlight-manager');
// No tag draws the table, a Livewire component: its states are in a fixture of their own.
if (JSON.parse(readFileSync(new URL('../../../tests/fixtures/table-markup.json', import.meta.url), 'utf8')).cases.length) rendered.add('table');

/** The values a described case gives `prop` on `component`, or `fallback` where it gives none. */
const given = (component, prop, fallback) =>
    new Set(fixture.filter((entry) => entry.component === component).map((entry) => entry.props[prop] ?? fallback));

/** The same for a component drawn in another's slot. */
const within = (slot, component, prop) => (Array.isArray(slot) ? slot : []).flatMap(([name, props, inner]) => [...(name === component && props[prop] ? [props[prop]] : []), ...within(inner, component, prop)]);
const nested = (parent, component, prop) => new Set(fixture.filter((entry) => entry.component === parent).flatMap((entry) => within(entry.slot, component, prop)));

const dialogs = live.filter((state) => state.options);
const union = (...sets) => new Set(sets.flatMap((set) => [...set]));
const reached = {
    SPINNER_SIZES: given('spinner', 'size', 'md'),
    SPINNER_LABEL_SIZES: new Set(fixture.filter((entry) => entry.component === 'spinner' && entry.props.label).map((entry) => entry.props.size ?? 'md')),
    SPINNER_DOT_SIZES: new Set(fixture.filter((entry) => entry.component === 'spinner' && entry.props.variant === 'dots').map((entry) => entry.props.size ?? 'md')),
    SPINNER_BAR_WIDTHS: new Set(fixture.filter((entry) => entry.component === 'spinner' && entry.props.variant === 'bars').map((entry) => entry.props.size ?? 'md')),
    SPINNER_COLORS: given('spinner', 'color', 'primary'),
    SPINNER_SPEEDS: given('spinner', 'speed', 'normal'),
    SPINNER_CONTAINERS: new Set(fixture.filter((entry) => entry.component === 'spinner' && entry.props.label).map((entry) => entry.props.labelPosition ?? 'right')),
    MODAL_WIDTHS: given('modal', 'size', 'md'),
    MODAL_ALIGN: given('modal.footer', 'align', 'right'),
    DIALOG_SIZES: new Set(dialogs.map((state) => state.options.size ?? 'md')),
    DIALOG_TYPES: new Set(dialogs.map((state) => state.options.type ?? 'info')),
    HEADING_SIZES: given('heading', 'size', 'sm'),
    HEADING_ALIGN: given('heading', 'align', null),
    TEXT_SIZES: union(given('text', 'size', 'md'), given('description', 'size', 'md')),
    TEXT_ALIGN: union(given('text', 'align', null), given('description', 'align', null)),
    TEXT_COLORS: union(given('text', 'color', null), given('description', 'color', null)),
    SIMPLE_TABLE_DENSITIES: given('simple-table', 'density', 'normal'),
    SIMPLE_TABLE_ALIGN: nested('simple-table', 'simple-table.cell', 'align'),
    KBD_VARIANTS: given('kbd', 'variant', 'default'),
    KBD_SIZES: given('kbd', 'size', 'md'),
    DIVIDER_ORIENTATIONS: given('divider', 'orientation', 'horizontal'),
    SPACER_SIZES: given('spacer', 'size', 'default'),
    CONTAINER_SIZES: given('container', 'size', 'default'),
    CONTAINER_DIRECTIONS: given('container', 'direction', 'none'),
    SECTION_SPACING: given('section', 'spacing', 'default'),
    SECTION_VARIANTS: given('section', 'variant', 'default'),
    CARD_SIZES: given('card', 'size', 'full'),
    CARD_PADDING: given('card', 'padding', 'normal'),
    CARD_ROUNDED: given('card', 'rounded', 'lg'),
    CARD_SHADOWS: given('card', 'shadow', 'sm'),
    CARD_VARIANTS: given('card', 'variant', 'default'),
    CARD_COLORS: given('card', 'color', null),
    // The callout's heading and link, one hand-written case per variant (@aware).
    CALLOUT_HEADING_ICON: new Set(fixture.map((entry) => /^callout: (\w+) heading and link$/.exec(entry.name)?.[1]).filter(Boolean)),
    AVATAR_BADGE_POSITIONS: given('avatar', 'badgePosition', 'bottom right'),
    EMPTY_STATE_SIZES: given('empty-state', 'size', 'md'),
    EMPTY_STATE_VARIANTS: given('empty-state', 'variant', 'default'),
    SKELETON_VARIANTS: given('skeleton', 'variant', 'text'),
    SKELETON_WIDTHS: given('skeleton', 'width', null),
    SKELETON_HEIGHTS: given('skeleton', 'height', null),
    SKELETON_ROUND_SIZES: new Set(fixture.filter((entry) => entry.component === 'skeleton' && ['avatar', 'circle'].includes(entry.props.variant)).map((entry) => entry.props.height ?? 'md')),
    PROGRESS_SIZES: given('progress', 'size', 'md'),
    PROGRESS_ROUNDED: given('progress', 'rounded', 'full'),
    PROGRESS_TRACKS: given('progress', 'variant', 'default'),
    PROGRESS_BARS: given('progress', 'color', 'primary'),
    LAYOUT_POSITIONS: union(given('box', 'position', 'static'), given('stack', 'position', 'static')),
    LAYOUT_ROUNDED: union(given('box', 'rounded', null), given('stack', 'rounded', null)),
    BOX_GAPS: given('box', 'gap', 'default'),
    BOX_PADDING: given('box', 'padding', 'default'),
    BOX_VARIANTS: given('box', 'variant', 'default'),
    BOX_WIDTHS: given('box', 'width', 'auto'),
    BOX_DISPLAYS: given('box', 'display', 'block'),
    STACK_DISPLAYS: given('stack', 'display', 'flex'),
    STACK_GAPS: given('stack', 'gap', 'md'),
    STACK_PADDING: given('stack', 'padding', null),
    STACK_MARGIN: given('stack', 'margin', null),
    STACK_ALIGN: given('stack', 'align', 'center'),
    STACK_JUSTIFY: given('stack', 'justify', null),
    GRID_GAPS: given('grid', 'gap', 'md'),
    GRID_ALIGN: given('grid', 'align', 'stretch'),
    GRID_JUSTIFY: given('grid', 'justify', 'stretch'),
    BRAND_ALIGN: given('brand', 'align', 'left'),
    BARS_GAPS: given('bars', 'gap', 'sm'),
    BARS_ROUNDED: given('bars', 'rounded', 'sm'),
    BARS_SOLID: new Set(fixture.filter((entry) => entry.component === 'bars' && entry.props.variant !== 'soft').map((entry) => entry.props.color ?? 'primary')),
    BARS_SOFT: new Set(fixture.filter((entry) => entry.component === 'bars' && entry.props.variant === 'soft').map((entry) => entry.props.color ?? 'primary')),
    SPARK_STROKES: given('sparkline', 'color', 'primary'),
    SPARK_DOTS: new Set(fixture.filter((entry) => entry.component === 'sparkline' && entry.props.showDots).map((entry) => entry.props.color ?? 'primary')),
    SPARK_TONES: given('sparkline', 'color', 'primary'),
    DIFF_ROW_CLASSES: new Set(fixture.filter((entry) => entry.component === 'file-diff').flatMap((entry) => (entry.props.rows ?? []).map((row) => row.type))),
    IMAGE_BOXES: given('image-generation', 'aspect', 'square'),
    GRAPH_CELLS: given('contribution-graph', 'size', 'md'),
    GRAPH_LEVELS: given('contribution-graph', 'color', 'green'),
    POPUP_SIZES: given('popup', 'size', 'md'),
    PROGRESS_VALUE_COLORS: new Set(fixture.filter((entry) => entry.component === 'progress' && entry.props.showValue).map((entry) => entry.props.color ?? 'primary')),
};
// Bar heights take the same sizes as bar widths.
reached.SPINNER_BAR_HEIGHTS = reached.SPINNER_BAR_WIDTHS;
// The link takes the callout's variant as the heading does, in the same cases.
reached.CALLOUT_LINK = reached.CALLOUT_HEADING_ICON;
// The sign follows the row's type, as its class does; the weekday rows and the gaps follow the cell size.
reached.DIFF_SIGNS = reached.DIFF_ROW_CLASSES;
reached.GRAPH_WEEKDAY_ROWS = reached.GRAPH_CELLS;
reached.GRAPH_GAPS = reached.GRAPH_CELLS;
// The value's text size follows the bar's size, in the cases that show it.
reached.PROGRESS_TEXT_SIZES = new Set(fixture.filter((entry) => entry.component === 'progress' && entry.props.showValue).map((entry) => entry.props.size ?? 'md'));

export function coverage(test, kit, framework) {
    test(`every ${framework} component is held to a Blade view`, () => {
        const components = Object.keys(kit).filter((name) => /^[A-Z]/.test(name));
        for (const name of components) {
            assert.ok(VIEWS[name] || NO_MARKUP[name], `${name}: say which Blade view it renders (VIEWS), or that it renders none (NO_MARKUP)`);
        }
        for (const [name, view] of Object.entries(VIEWS)) {
            if (!components.includes(name)) continue;
            assert.ok(rendered.has(view), `${name}: no fixture case renders <x-neura::${view}>`);
        }
        assert.ok(live.some((state) => state.toasts), 'no live toast card');
        assert.ok(dialogs.length, 'no live dialog');
    });

    test('every key of the shared class tables has a case', () => {
        const tables = Object.entries(classes).filter(([, value]) => value && typeof value === 'object' && !Array.isArray(value));
        const missing = {};
        for (const [name, table] of tables) {
            const keys = reached[name] ? Object.keys(table).filter((key) => !reached[name].has(key)) : ['(say which cases reach its keys, in coverage.mjs)'];
            if (keys.length) missing[name] = keys;
        }
        assert.deepEqual(missing, {}, 'class table keys without a case');
        const positions = given('toast', 'position', 'bottom-right');
        assert.deepEqual(POSITIONS.filter((position) => !positions.has(position)), [], 'toast positions without a case');
    });
}
