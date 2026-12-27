/**
 * Where each component of names.ts comes from, and what HTML cannot say of it by itself.
 * They are the components of @neura-kit/vue, which has the markup, classes and motion of the
 * Blade views; the page's author never meets Vue.
 */

import type { Component } from 'vue';

export type Module = Record<string, Component>;

export interface Entry {
    load: () => Promise<unknown>;
    /** The component's name in its module. */
    name: string;
    /** The prop a `<script type="application/json">`, a list or a `value` fills, when it is not the component's value. */
    data?: string;
    /** The function props that only tell what happened: always listened to, each sends an event. */
    tells?: string[];
    /** The events its element sends of itself, under the name the page listens to: not sent twice. */
    sends?: string[];
    /** The slot of the first element that is no part of the component: what opens it. */
    trigger?: string;
    /** Props a class or the element itself gives. */
    props?: Record<string, unknown>;
    /** The option a class stands for, when it is not the variant: `orb-listening`. */
    option?: string;
    /** What its options' classes begin with, when it is not its own: `select-searchable`. */
    base?: string;
    /** The option the element's own text gives: `<li class="select-option">France</li>`. */
    says?: string;
    /** Its data names its icons, which it draws itself: they stay names. */
    names?: boolean;
    /** Its icons are the filled ones, as in Blade. */
    mini?: boolean;
    /** Its value is always a list: `value="new, sale"` is two tags. */
    lists?: boolean;
    /** On a button, a link or a field, the element is the component's content rather than its frame. */
    wraps?: boolean;
}

const actions = () => import('../../../vue/src/actions');
const ai = () => import('../../../vue/src/ai');
const autocomplete = () => import('../../../vue/src/autocomplete');
const breadcrumbs = () => import('../../../vue/src/breadcrumbs');
const charts = () => import('../../../vue/src/charts');
const choice = () => import('../../../vue/src/choice');
const command = () => import('../../../vue/src/command');
const disclosure = () => import('../../../vue/src/disclosure');
const floatingWindow = () => import('../../../vue/src/floating-window');
const floating = () => import('../../../vue/src/floating');
const floatButton = () => import('../../../vue/src/float-button');
const groups = () => import('../../../vue/src/groups');
const input = () => import('../../../vue/src/input');
const menus = () => import('../../../vue/src/menus');
const modal = () => import('../../../vue/src/modal');
const office = () => import('../../../vue/src/office');
const otp = () => import('../../../vue/src/otp');
const spinner = () => import('../../../vue/src/spinner');
const select = () => import('../../../vue/src/select');
const shell = () => import('../../../vue/src/shell');
const overlays = () => import('./overlays');
const managers = () => import('../../../vue/src/overlay-managers');
const wizard = () => import('../../../vue/src/wizard');

export const REGISTRY: Record<string, Entry> = {
    'action-button': { load: actions, name: 'ActionButton', says: 'label' },
    'split-button': { load: actions, name: 'SplitButton', says: 'label', data: 'actions' },
    'split-button-item': { load: actions, name: 'SplitButtonItem', says: 'label', tells: ['onSelect'] },
    'confirm-morph': { load: actions, name: 'ConfirmMorph', says: 'label' },
    'button-group': { load: groups, name: 'ButtonGroup', data: 'items' },
    'button-group-item': { load: groups, name: 'ButtonGroupItem', says: 'label', tells: ['onSelect'] },
    'button-group-action': { load: groups, name: 'ButtonGroupAction', says: 'label', tells: ['onSelect'] },
    'expanding-button-group': { load: groups, name: 'ExpandingButtonGroup', data: 'items' },
    'expanding-button-group-item': { load: groups, name: 'ExpandingButtonGroupItem', says: 'label', tells: ['onSelect'] },
    'float-button': { load: floatButton, name: 'FloatButton' },
    'float-button-menu': { load: floatButton, name: 'FloatButtonMenu', data: 'items', mini: true },
    'float-button-item': { load: floatButton, name: 'FloatButtonItem', says: 'label', mini: true },
    'float-button-group': { load: floatButton, name: 'FloatButtonGroup' },
    'float-button-back-to-top': { load: floatButton, name: 'FloatButtonBackToTop' },
    dropdown: { load: menus, name: 'Dropdown', trigger: 'button' },
    'dropdown-item': { load: menus, name: 'DropdownItem', mini: true },
    'dropdown-group': { load: menus, name: 'DropdownGroup' },
    'dropdown-separator': { load: menus, name: 'DropdownSeparator' },
    'dropdown-submenu': { load: menus, name: 'DropdownSubmenu', mini: true },
    'context-menu': { load: menus, name: 'ContextMenu' },
    'context-menu-item': { load: menus, name: 'ContextMenuItem', says: 'label' },
    'context-menu-group': { load: menus, name: 'ContextMenuGroup' },
    'context-menu-separator': { load: menus, name: 'ContextMenuSeparator' },

    'select-menu': { load: select, name: 'Select', base: 'select' },
    'select-searchable': { load: select, name: 'Select', base: 'select', props: { searchable: true } },
    'select-multiple': { load: select, name: 'Select', base: 'select', props: { multiple: true } },
    'select-clearable': { load: select, name: 'Select', base: 'select', props: { clearable: true } },
    'select-option': { load: select, name: 'SelectOption', says: 'label' },
    'select-action': { load: select, name: 'SelectAction' },
    'select-option-action': { load: select, name: 'SelectOptionAction', mini: true },
    'select-panel': { load: select, name: 'SelectPanel' },
    'input-clearable': { load: input, name: 'Input', base: 'input', props: { clearable: true } },
    'input-copyable': { load: input, name: 'Input', base: 'input', props: { copyable: true } },
    'input-revealable': { load: input, name: 'Input', base: 'input', props: { revealable: true, type: 'password' } },
    autocomplete: { load: autocomplete, name: 'Autocomplete' },
    'autocomplete-option': { load: autocomplete, name: 'AutocompleteOption', says: 'label' },
    'checkbox-group': { load: choice, name: 'CheckboxGroup' },
    'checkbox-item': { load: choice, name: 'Checkbox', says: 'label' },
    'radio-group': { load: choice, name: 'RadioGroup' },
    'radio-item': { load: choice, name: 'RadioItem', says: 'label' },
    'tags-input': { load: () => import('../../../vue/src/tags-input'), name: 'TagsInput', lists: true },
    'number-field': { load: () => import('../../../vue/src/number-field'), name: 'NumberField' },
    'phone-input': { load: () => import('../../../vue/src/phone-input'), name: 'PhoneInput' },
    'mention-input': { load: () => import('../../../vue/src/mention-input'), name: 'MentionInput', data: 'people', tells: ['onMentionAdd', 'onSubmit'] },
    composer: { load: () => import('../../../vue/src/composer'), name: 'Composer', tells: ['onComposerSubmit'] },
    otp: { load: otp, name: 'Otp' },
    'otp-input': { load: otp, name: 'OtpInput' },
    'otp-separator': { load: otp, name: 'OtpSeparator' },
    rating: { load: () => import('../../../vue/src/rating'), name: 'Rating' },
    slider: { load: () => import('../../../vue/src/slider'), name: 'Slider' },
    dropzone: { load: () => import('../../../vue/src/dropzone'), name: 'Dropzone' },
    'signature-pad': { load: () => import('../../../vue/src/signature-pad'), name: 'SignaturePad', tells: ['onSignatureChange'] },
    'rule-builder': { load: () => import('../../../vue/src/rule-builder'), name: 'RuleBuilder', data: 'fields' },
    'switch-icons': { load: choice, name: 'Switch', base: 'switch' },
    filters: { load: () => import('../../../vue/src/filters'), name: 'Filters', data: 'fields', mini: true },

    calendar: { load: () => import('../../../vue/src/calendar'), name: 'Calendar' },
    'date-picker': { load: () => import('../../../vue/src/date-picker'), name: 'DatePicker' },
    'time-picker': { load: () => import('../../../vue/src/time-picker'), name: 'TimePicker' },
    'date-reel': { load: () => import('../../../vue/src/date-reel'), name: 'DateReel', tells: ['onConfirm'] },
    'time-dial': { load: () => import('../../../vue/src/time-dial'), name: 'TimeDial', data: 'cities', tells: ['onHomeChange'] },
    'time-grid': { load: () => import('../../../vue/src/time-grid'), name: 'TimeGrid' },
    'color-picker': { load: () => import('../../../vue/src/color-picker'), name: 'ColorPicker' },
    'emoji-picker': { load: () => import('../../../vue/src/emoji-picker'), name: 'EmojiPicker', tells: ['onSelect'] },
    recurrence: { load: () => import('../../../vue/src/recurrence'), name: 'Recurrence' },

    modal: { load: modal, name: 'Modal' },
    'modal-header': { load: modal, name: 'ModalHeader' },
    'modal-body': { load: modal, name: 'ModalBody' },
    'modal-footer': { load: modal, name: 'ModalFooter' },
    dialog: { load: modal, name: 'Dialog' },
    sideover: { load: overlays, name: 'Sideover', option: 'side' },
    'sideover-header': { load: managers, name: 'SideoverHeader' },
    'sideover-body': { load: managers, name: 'SideoverBody' },
    'sideover-footer': { load: managers, name: 'SideoverFooter' },
    'floating-window': { load: floatingWindow, name: 'FloatingWindow' },
    'floating-window-header': { load: floatingWindow, name: 'FloatingWindowHeader' },
    'floating-window-body': { load: floatingWindow, name: 'FloatingWindowBody' },
    'floating-window-footer': { load: floatingWindow, name: 'FloatingWindowFooter' },
    spotlight: { load: overlays, name: 'Spotlight', data: 'commands', names: true },
    popover: { load: floating, name: 'Popover' },
    'popover-trigger': { load: floating, name: 'PopoverTrigger' },
    'popover-overlay': { load: floating, name: 'PopoverOverlay' },
    'hover-card': { load: floating, name: 'HoverCard', trigger: 'trigger' },
    'hover-card-header': { load: floating, name: 'HoverCardHeader' },
    'hover-card-stats': { load: floating, name: 'HoverCardStats' },
    'hover-card-stat': { load: floating, name: 'HoverCardStat' },
    'hover-card-footer': { load: floating, name: 'HoverCardFooter' },
    tooltip: { load: () => import('../../../vue/src/tooltip'), name: 'Tooltip', wraps: true },

    tabs: { load: disclosure, name: 'Tabs' },
    'tabs-list': { load: disclosure, name: 'TabsList' },
    'tabs-trigger': { load: disclosure, name: 'TabsTrigger' },
    'tabs-content': { load: disclosure, name: 'TabsContent' },
    wizard: { load: wizard, name: 'Wizard', data: 'steps', option: 'orientation' },
    'wizard-steps': { load: wizard, name: 'WizardSteps', data: 'steps' },
    'wizard-step': { load: wizard, name: 'WizardStep' },
    'wizard-navigation': { load: wizard, name: 'WizardNavigation' },
    'breadcrumbs-menu': { load: breadcrumbs, name: 'Breadcrumbs', mini: true },
    'breadcrumbs-item': { load: breadcrumbs, name: 'BreadcrumbsItem', mini: true },
    'navlist-group': { load: () => import('../../../vue/src/navlist'), name: 'NavlistGroup' },
    tree: { load: () => import('../../../vue/src/tree'), name: 'Tree', data: 'items', names: true, tells: ['onSelect', 'onMove'] },
    command: { load: command, name: 'Command', data: 'commands' },
    'command-input': { load: command, name: 'CommandInput' },
    'command-items': { load: command, name: 'CommandItems' },
    'command-item': { load: command, name: 'CommandItem', says: 'name' },

    layout: { load: shell, name: 'Layout' },
    'layout-header': { load: shell, name: 'LayoutHeader' },
    'layout-main': { load: shell, name: 'LayoutMain' },
    sidebar: { load: shell, name: 'Sidebar' },
    'sidebar-brand': { load: shell, name: 'SidebarBrand' },
    'sidebar-push': { load: shell, name: 'SidebarPush' },
    'sidebar-toggle': { load: shell, name: 'SidebarToggle' },

    kanban: { load: () => import('../../../vue/src/kanban'), name: 'Kanban', tells: ['onCardMove', 'onColumnMove'] },
    'data-table': { load: () => import('./table'), name: 'DataTable', data: 'data' },
    'event-calendar': { load: () => import('../../../vue/src/event-calendar'), name: 'EventCalendar', data: 'events', sends: ['event-edit', 'event-delete'] },
    'file-manager': { load: () => import('../../../vue/src/file-manager'), name: 'FileManager', data: 'items' },
    'image-gallery': { load: () => import('../../../vue/src/image-gallery'), name: 'ImageGallery', data: 'images' },
    'json-viewer': { load: () => import('../../../vue/src/data'), name: 'JsonViewer', data: 'data' },
    'file-diff': { load: charts, name: 'FileDiff', data: 'rows' },
    flow: { load: () => import('../../../vue/src/flow'), name: 'Flow', names: true },
    chart: { load: () => import('../../../vue/src/chart'), name: 'Chart', data: 'data' },
    map: { load: () => import('../../../vue/src/map'), name: 'NeuraMap', data: 'markers', sends: ['map-busy', 'map-error', 'map-move', 'map-click', 'map-marker-click', 'map-city-click', 'map-feature-click', 'map-division-click', 'map-drill', 'map-undrill', 'map-style', 'map-territories'] },
    'network-map': { load: () => import('../../../vue/src/network-map'), name: 'NetworkMap', data: 'groups', sends: ['network-select', 'network-focus', 'network-unfocus'] },
    bars: { load: charts, name: 'Bars', data: 'data' },
    sparkline: { load: charts, name: 'Sparkline', data: 'data' },
    'contribution-graph': { load: charts, name: 'ContributionGraph', data: 'data' },
    'activity-rings': { load: () => import('../../../vue/src/rings'), name: 'ActivityRings', data: 'metrics', tells: ['onDayChange', 'onFocusChange'] },
    sheets: { load: office, name: 'Sheets' },
    slides: { load: office, name: 'Slides' },
    editor: { load: () => import('../../../vue/src/editor'), name: 'Editor' },

    'spinner-dots': { load: spinner, name: 'Spinner', base: 'spinner', props: { variant: 'dots' } },
    'spinner-pulse': { load: spinner, name: 'Spinner', base: 'spinner', props: { variant: 'pulse' } },
    'spinner-bars': { load: spinner, name: 'Spinner', base: 'spinner', props: { variant: 'bars' } },
    'spinner-square': { load: spinner, name: 'Spinner', base: 'spinner', props: { variant: 'square' } },
    'spinner-dual-ring': { load: spinner, name: 'Spinner', base: 'spinner', props: { variant: 'dual-ring' } },
    'thinking-state': { load: ai, name: 'ThinkingState', data: 'reasoning' },
    'todo-list': { load: ai, name: 'TodoList', data: 'items', tells: ['onDone'] },
    'web-search': { load: ai, name: 'WebSearch', says: 'query', data: 'sources', tells: ['onDone'] },
    'image-generation': { load: charts, name: 'ImageGeneration', says: 'prompt' },
    orb: { load: () => import('../../../vue/src/orb'), name: 'Orb', option: 'state' },
    preloader: { load: () => import('../../../vue/src/orb'), name: 'Preloader' },
    'theme-switcher': { load: () => import('../../../vue/src/theme-switcher'), name: 'ThemeSwitcher', mini: true },
    'icon-stack': { load: () => import('../../../vue/src/avatar'), name: 'IconStack' },
};
