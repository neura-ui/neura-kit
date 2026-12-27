/**
 * @neura-kit/vue
 *
 * Neura Kit components for Vue 3 apps, with or without Laravel. The classes come from
 * @neura-kit/tokens (generated from the PHP packs), the behaviour from @neura-kit/core
 * (shared with the Alpine components), and the CSS from @neura-kit/theme:
 *
 *     @import "tailwindcss";
 *     @import "@neura-kit/theme";
 *     @import "@neura-kit/vue/tailwind.css";
 *
 * See packages/README.md for what is ported so far.
 */

export { createNeuraKit, NeuraKitProvider, useNeuraKit } from './provider';
export { Fonts, type FontFace, type FontFamilyName, type FontPresetName, type NeuraKitTypography } from './fonts';
export type { NeuraKitContextValue, NeuraKitOptions } from './provider';

export { Button } from './button';

export { Badge } from './badge';
export { Description, Heading, Kbd, Link, Text } from './typography';
export { Field, Fieldset, Label } from './form';
export { Input, Textarea } from './input';
export { Checkbox, CheckboxGroup, RadioGroup, RadioItem, Switch } from './choice';
export { Accordion, AccordionContent, AccordionItem, AccordionTrigger, Tabs, TabsContent, TabsList, TabsTrigger, Timeline, TimelineItem } from './disclosure';
export { Card, Container, Divider, Section, Separator, Spacer } from './layout';
export { Alert, Callout, CalloutHeading, CalloutLink, CalloutText, EmptyState, ErrorMessage, Progress, Skeleton } from './feedback';
export { Avatar, AvatarGroup, IconStack } from './avatar';
export { Navbar, NavbarItem } from './navbar';
export { Navlist, NavlistGroup, NavlistItem, NavlistLabel, NavlistSeparator } from './navlist';
export { Layout, LayoutHeader, LayoutMain, Sidebar, SidebarBrand, SidebarPush, SidebarToggle, useLayout } from './shell';
export { ActionButton, ConfirmMorph, SplitButton, SplitButtonItem } from './actions';
export type { SplitButtonAction } from './actions';
export { ButtonGroup, ButtonGroupAction, ButtonGroupItem, ExpandingButtonGroup, ExpandingButtonGroupItem } from './groups';
export type { ButtonGroupItemData, ButtonGroupMenuItem, ExpandingButtonGroupItemData } from './groups';
export { Box, Brand, Col, Form, Grid, Stack } from './blocks';
export { Bars, ContributionGraph, FileDiff, ImageGeneration, Sparkline } from './charts';

// The AI widgets: thinking state, web search, to-do list.
export { ThinkingState, TodoList, WebSearch } from './ai';
export { JsonViewer } from './data';
export { ActivityRings } from './rings';
export { Tree } from './tree';
export { NumberField } from './number-field';
export { TimeDial } from './time-dial';
export { DateReel } from './date-reel';
export type { DateReelPreset } from '../../shared/src/date-reel';
export { MentionInput } from './mention-input';
export { ThemeSwitcher, useTheme } from './theme-switcher';
export { themeStore } from '../../shared/src/theme';
export type { ThemeAnimationConfig, ThemeAnimationType, ThemeChoice, ThemeMode, ThemeState, ThemeStore } from '../../shared/src/theme';
export type { Mention, MentionChannel, MentionKind, MentionPerson, MentionSubmit } from '../../shared/src/mention-input';
export type { TimeDialCity, TimeDialDetail } from '../../shared/src/time-dial';
export type { TreeItem, TreeMoveDetail, TreeSelectDetail } from '../../shared/src/tree';
export type { TodoListDoneDetail, WebSearchDoneDetail } from './ai';
export { Orb, Preloader } from './orb';
export { SignaturePad } from './signature-pad';
export { Composer } from './composer';
export { ImageGallery } from './image-gallery';
export { ColorPicker } from './color-picker';
export { PhoneInput } from './phone-input';
export { Autocomplete, AutocompleteOption } from './autocomplete';
export { TagsInput } from './tags-input';
export { Calendar } from './calendar';
export type { CalendarPreset, CalendarRange, CalendarValue } from '../../shared/src/calendar';
export { TimePicker, TimePickerColumns } from './time-picker';
export { DatePicker } from './date-picker';
export type { DatePickerValue } from '../../shared/src/date-picker';
export { Recurrence } from './recurrence';
export { Kanban } from './kanban';
export type { KanbanAction, KanbanAssignee, KanbanCard, KanbanCardMove, KanbanColumn, KanbanColumnMove } from './kanban';
export { Wizard, WizardNavigation, WizardStep, WizardSteps, useWizard } from './wizard';
export type { WizardAction, WizardAnswer, WizardErrors, WizardOrientation, WizardScope, WizardStepItem, WizardStepScope } from './wizard';
export { Spinner } from './spinner';
export type { SpinnerSize, SpinnerVariant } from './spinner';

export { ServerToasts, ToastProvider, useServerToasts, useToast } from './toast';
export type { ToastApi, ToastPosition, ToastType } from './toast';
export type { NeuraKitProps, ServerToast } from '../../shared/src/server-toasts';

export { Dialog, Modal, ModalBody, ModalFooter, ModalHeader, useModal } from './modal';
export type { UseModal } from './modal';

export { DialogProvider, useDialog } from './dialog';
export type { DialogApi, DialogOptions, DialogResult, DialogType } from './dialog';

export { Slider } from './slider';
export { Rating } from './rating';
export { Otp, OtpInput, OtpSeparator } from './otp';
export type { SliderValue } from './slider';

export { OutlineIcon, XMarkIcon } from './icons';

// The JSON of TableData (Laravel) and the query string it reads; Table draws it.
export { nextSort, tableQuery } from '../../shared/src/table';
export type { TableCell, TableCellType, TableColumn, TableFilterValue, TablePagination, TableRequest, TableResponse, TableRow, TableState } from '../../shared/src/table';
export { RuleBuilder, type RuleBuilderAction, type RuleBuilderActionNode, type RuleBuilderCombinator, type RuleBuilderField, type RuleBuilderGroup, type RuleBuilderRule, type RuleBuilderValue } from './rule-builder';
export { Tooltip } from './tooltip';
export { Breadcrumbs, BreadcrumbsItem, type BreadcrumbsItemOption } from './breadcrumbs';
export { HoverCard, HoverCardFooter, HoverCardHeader, HoverCardStat, HoverCardStats, Popover, PopoverOverlay, PopoverTrigger, Popup } from './floating';
export { ContextMenu, ContextMenuGroup, ContextMenuItem, ContextMenuSeparator, Dropdown, DropdownGroup, DropdownItem, DropdownSeparator, DropdownSubmenu, useDropdownClose } from './menus';
export { Select, SelectAction, SelectOption, SelectOptionAction, SelectPanel } from './select';
export { Command, CommandInput, CommandItem, CommandItems, type CommandEntry } from './command';
export { Flow } from './flow';
export type { FlowEdge, FlowEdgeInput, FlowEventDetails, FlowHandle, FlowNode, FlowNodeData, FlowNodeInput, FlowPoint, FlowSnapshot, FlowValue, FlowViewport } from '../../shared/src/flow';
export {
    ModalManagerProvider,
    SideoverBody,
    SideoverFooter,
    SideoverHeader,
    SideoverManagerProvider,
    useModalManager,
    useSideoverManager,
    type CloseOptions,
    type ModalAttributes,
    type ModalManagerApi,
    type SideoverAttributes,
    type SideoverManagerApi,
} from './overlay-managers';
export {
    FloatingWindow,
    FloatingWindowBody,
    FloatingWindowFooter,
    FloatingWindowHeader,
    FloatingWindowManagerProvider,
    useFloatingWindow,
    useFloatingWindowManager,
    type FloatingWindowAttributes,
    type FloatingWindowManagerApi,
    type FloatingWindowOptions,
    type WindowPlacement,
} from './floating-window';
export {
    SpotlightProvider,
    useSpotlight,
    type SpotlightAction,
    type SpotlightActionEvent,
    type SpotlightActionType,
    type SpotlightAnswer,
    type SpotlightAskContext,
    type SpotlightCommand,
    type SpotlightHandle,
    type SpotlightMessage,
    type SpotlightMode,
    type SpotlightOpenOptions,
    type SpotlightParams,
    type SpotlightResult,
    type SpotlightSize,
} from './spotlight';
export { Editor } from './editor';
export type {
    EditorAuthor,
    EditorCommentEvent,
    EditorExport,
    EditorHandle,
    EditorHeaderFooter,
    EditorImport,
    EditorJson,
    EditorMargins,
    EditorMentionEvent,
    EditorMentionSearch,
    EditorMode,
    EditorOrientation,
    EditorPageSetup,
    EditorPageSize,
    EditorPerson,
    EditorTemplates,
    EditorThread,
    EditorValue,
    EditorVersion,
    EditorVersionEvent,
    EditorVersionMeta,
    EditorVersionStore,
} from '../../shared/src/editor';
export { Chart, type ChartData, type ChartDataset, type ChartHandle, type ChartInstance, type ChartOptions, type ChartType } from './chart';
export { NeuraMap as Map, type MapDetail, type MapDrilled, type MapEvents, type MapGeoData, type MapHandle, type MapMarker, type MapSource, type MapTerritory, type MapView } from './map';
export { NetworkMap, type NetworkCompany, type NetworkContact, type NetworkEvents, type NetworkMapHandle, type NetworkScale, type NetworkTeamMember } from './network-map';
export { Dropzone } from './dropzone';
export type { DropzoneFile, DropzoneResult, DropzoneUpload, DropzoneUploadOptions, DropzoneValue } from '../../shared/src/dropzone';
export { FileManager, type FileManagerShortcut } from './file-manager';
export type { FileManagerEntry, FileManagerMatcher, FileManagerNode, FileManagerSort, FileManagerUpload, FileManagerUploadOptions } from '../../shared/src/file-manager';
export { SimpleTable, SimpleTableBody, SimpleTableCell, SimpleTableHead, SimpleTableHeading, SimpleTableRow } from './simple-table';
export { Table } from './table';
export type { TableAction, TableBulkAction, TableEmpty, TableIcons, TableToolbarAction } from './table';
export type { TableBulkRows, TableColumnOptions, TableConfirm, TableEditor, TableEditorType } from '../../shared/src/table-view';
export { EventCalendar } from './event-calendar';
export type { EventCalendarChange, EventCalendarEvent, EventCalendarEvents, EventCalendarPlace, EventCalendarViewName } from '../../shared/src/event-calendar';
export { TimeGrid } from './time-grid';
export type { TimeGridDays, TimeGridLevel, TimeGridRange, TimeGridSlot, TimeGridValue, TimeGridWeekday } from '../../shared/src/time-grid';
export { Filters, type FiltersField, type FiltersFilter, type FiltersInput, type FiltersOption } from './filters';
export { EmojiPicker } from './emoji-picker';
export { FloatButton, FloatButtonBackToTop, FloatButtonGroup, FloatButtonItem, FloatButtonMenu, type FloatButtonMenuItem } from './float-button';
export type { FloatBadge, FloatDirection, FloatPosition } from '../../shared/src/float-button';
export { Sheets, Slides } from './office';
export type { OfficeDocument, OfficeEngine, OfficeHandle, OfficeTemplates, OfficeValue, SheetsSelection, SlidesSelection } from '../../shared/src/office';
