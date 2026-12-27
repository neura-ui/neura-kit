/**
 * @neura-kit/react
 *
 * Neura Kit components for React apps, with or without Laravel. The classes come from
 * @neura-kit/tokens (generated from the PHP packs), the behaviour from @neura-kit/core
 * (shared with the Alpine components), and the CSS from @neura-kit/theme:
 *
 *     @import "tailwindcss";
 *     @import "@neura-kit/theme";
 *     @import "@neura-kit/react/tailwind.css";
 *
 * See packages/README.md for what is ported so far.
 */

export { NeuraKitProvider, useNeuraKit } from './provider';
export { Fonts, type FontsProps, type FontFace, type FontFamilyName, type FontPresetName, type NeuraKitTypography } from './fonts';
export type { NeuraKitContextValue, NeuraKitProviderProps } from './provider';

export { Button } from './button';
export type { ButtonProps } from './button';

export { Badge } from './badge';
export type { BadgeProps } from './badge';

export { Description, Heading, Kbd, Link, Text } from './typography';
export type { HeadingProps, KbdProps, LinkProps, TextProps } from './typography';

export { Field, Fieldset, Label } from './form';
export type { FieldProps, FieldsetProps, LabelProps } from './form';

export { Input, Textarea } from './input';
export { Checkbox, CheckboxGroup, RadioGroup, RadioItem, Switch } from './choice';
export type { CheckboxGroupProps, CheckboxProps, RadioGroupProps, RadioItemProps, SwitchProps } from './choice';
export type { InputProps, TextareaProps } from './input';
export { Accordion, AccordionContent, AccordionItem, AccordionTrigger, Tabs, TabsContent, TabsList, TabsTrigger, Timeline, TimelineItem } from './disclosure';
export type {
    AccordionContentProps,
    AccordionItemProps,
    AccordionProps,
    AccordionTriggerProps,
    TabsContentProps,
    TabsListProps,
    TabsProps,
    TabsTriggerProps,
    TimelineItemProps,
    TimelineProps,
} from './disclosure';

export { Card, Container, Divider, Section, Separator, Spacer } from './layout';
export type { CardProps, ContainerProps, DividerProps, SectionProps, SeparatorProps, SpacerProps } from './layout';

export { Alert, Callout, CalloutHeading, CalloutLink, CalloutText, EmptyState, ErrorMessage, Progress, Skeleton } from './feedback';
export type { AlertProps, CalloutHeadingProps, CalloutProps, EmptyStateProps, ErrorMessageProps, ProgressProps, SkeletonProps } from './feedback';

export { Avatar, AvatarGroup, IconStack } from './avatar';
export type { AvatarProps, IconStackProps } from './avatar';

export { Navbar, NavbarItem } from './navbar';
export type { NavbarItemProps } from './navbar';
export { Navlist, NavlistGroup, NavlistItem, NavlistLabel, NavlistSeparator } from './navlist';
export { Layout, LayoutHeader, LayoutMain, Sidebar, SidebarBrand, SidebarPush, SidebarToggle, useLayout } from './shell';
export type { LayoutHeaderProps, LayoutMainProps, LayoutProps, SidebarBrandProps, SidebarProps, SidebarPushProps, SidebarToggleProps } from './shell';
export { ActionButton, ConfirmMorph, SplitButton, SplitButtonItem } from './actions';
export type { ActionButtonProps, ConfirmMorphProps, SplitButtonAction, SplitButtonItemProps, SplitButtonProps } from './actions';
export { ButtonGroup, ButtonGroupAction, ButtonGroupItem, ExpandingButtonGroup, ExpandingButtonGroupItem } from './groups';
export type { ButtonGroupActionProps, ButtonGroupItemData, ButtonGroupItemProps, ButtonGroupMenuItem, ButtonGroupProps, ExpandingButtonGroupItemData, ExpandingButtonGroupItemProps, ExpandingButtonGroupProps } from './groups';
export type { NavlistGroupProps, NavlistItemProps, NavlistLabelProps, NavlistProps } from './navlist';
export { Box, Brand, Col, Form, Grid, Stack } from './blocks';
export type { BoxProps, BrandProps, ColProps, FormProps, GridProps, StackProps } from './blocks';
export { Bars, ContributionGraph, FileDiff, ImageGeneration, Sparkline } from './charts';
export type { BarsProps, ContributionGraphProps, FileDiffProps, ImageGenerationProps, SparklineProps } from './charts';

// The AI widgets: thinking state, web search, to-do list.
export { ThinkingState, TodoList, WebSearch } from './ai';
export type { ThinkingStateProps, TodoListDoneDetail, TodoListProps, WebSearchDoneDetail, WebSearchProps } from './ai';
export { JsonViewer } from './data';
export type { JsonViewerProps } from './data';
export { ActivityRings } from './rings';
export type { ActivityRingsDayDetail, ActivityRingsFocusDetail, ActivityRingsProps } from './rings';
export { Tree } from './tree';
export { NumberField } from './number-field';
export type { NumberFieldProps } from './number-field';
export { TimeDial } from './time-dial';
export type { TimeDialProps } from './time-dial';
export { DateReel } from './date-reel';
export type { DateReelProps } from './date-reel';
export type { DateReelPreset } from '../../shared/src/date-reel';
export { MentionInput } from './mention-input';
export { ThemeSwitcher, useTheme } from './theme-switcher';
export type { ThemeSwitcherProps } from './theme-switcher';
export { themeStore } from '../../shared/src/theme';
export type { ThemeAnimationConfig, ThemeAnimationType, ThemeChoice, ThemeMode, ThemeState, ThemeStore } from '../../shared/src/theme';
export type { MentionInputProps } from './mention-input';
export type { Mention, MentionChannel, MentionKind, MentionPerson, MentionSubmit } from '../../shared/src/mention-input';
export type { TimeDialCity, TimeDialDetail } from '../../shared/src/time-dial';
export type { TreeItem, TreeMoveDetail, TreeProps, TreeSelectDetail } from './tree';

export { Orb, Preloader } from './orb';
export type { OrbProps, PreloaderProps } from './orb';
export { SignaturePad } from './signature-pad';
export { Composer } from './composer';
export type { ComposerProps } from './composer';
export { ImageGallery } from './image-gallery';
export type { ImageGalleryProps } from './image-gallery';
export { ColorPicker } from './color-picker';
export type { ColorPickerProps } from './color-picker';
export { PhoneInput } from './phone-input';
export type { PhoneInputProps } from './phone-input';
export { Autocomplete, AutocompleteOption } from './autocomplete';
export type { AutocompleteOptionProps, AutocompleteProps } from './autocomplete';
export { TagsInput } from './tags-input';
export type { TagsInputProps } from './tags-input';
export { Calendar } from './calendar';
export type { CalendarPreset, CalendarProps, CalendarRange, CalendarView, CalendarValue } from './calendar';
export { TimePicker, TimePickerColumns } from './time-picker';
export type { TimeBounds, TimePickerColumnsProps, TimePickerProps, TimePickerValue, TimeSlot } from './time-picker';
export { DatePicker } from './date-picker';
export type { DatePickerProps, DatePickerValue } from './date-picker';
export { Recurrence } from './recurrence';
export type { RecurrenceProps } from './recurrence';
export { Kanban } from './kanban';
export type { KanbanAction, KanbanAssignee, KanbanCard, KanbanCardMove, KanbanCardPlace, KanbanColumn, KanbanColumnMove, KanbanProps } from './kanban';
export { Wizard, WizardNavigation, WizardStep, WizardSteps, useWizard } from './wizard';
export type { WizardNavigationProps, WizardProps, WizardStepProps, WizardStepsProps, WizardAction, WizardAnswer, WizardErrors, WizardOrientation, WizardScope, WizardStepItem, WizardStepScope } from './wizard';
export type { SignaturePadProps } from './signature-pad';
export { Spinner } from './spinner';
export type { SpinnerProps, SpinnerSize, SpinnerVariant } from './spinner';

export { ServerToasts, ToastProvider, useServerToasts, useToast } from './toast';
export type { ToastApi, ToastPosition, ToastProviderProps, ToastType } from './toast';
export type { NeuraKitProps, ServerToast } from '../../shared/src/server-toasts';

export { Dialog, Modal, ModalBody, ModalFooter, ModalHeader, useModal } from './modal';
export type { DialogProps, ModalBodyProps, ModalFooterProps, ModalHeaderProps, ModalProps, UseModal } from './modal';

export { DialogProvider, useDialog } from './dialog';
export type { DialogApi, DialogOptions, DialogResult, DialogType } from './dialog';

export { Slider } from './slider';
export { Rating } from './rating';
export type { RatingProps } from './rating';
export { Otp, OtpInput, OtpSeparator } from './otp';
export type { OtpInputProps, OtpProps } from './otp';
export type { SliderProps, SliderValue } from './slider';

// The JSON of TableData (Laravel) and the query string it reads; Table draws it.
export { nextSort, tableQuery } from '../../shared/src/table';
export type { TableCell, TableCellType, TableColumn, TableFilterValue, TablePagination, TableRequest, TableResponse, TableRow, TableState } from '../../shared/src/table';
export {
    RuleBuilder,
    type RuleBuilderAction,
    type RuleBuilderActionNode,
    type RuleBuilderCombinator,
    type RuleBuilderField,
    type RuleBuilderGroup,
    type RuleBuilderProps,
    type RuleBuilderRule,
    type RuleBuilderValue,
} from './rule-builder';
export { Tooltip, type TooltipProps } from './tooltip';
export { Breadcrumbs, BreadcrumbsItem, type BreadcrumbsItemOption, type BreadcrumbsItemProps, type BreadcrumbsProps } from './breadcrumbs';
export {
    HoverCard,
    HoverCardFooter,
    HoverCardHeader,
    HoverCardStat,
    HoverCardStats,
    Popover,
    PopoverOverlay,
    PopoverTrigger,
    Popup,
    type HoverCardHeaderProps,
    type HoverCardProps,
    type HoverCardStatProps,
    type HoverCardStatsProps,
    type PopoverOverlayProps,
    type PopoverProps,
    type PopoverTriggerProps,
    type PopupProps,
} from './floating';
export {
    ContextMenu,
    ContextMenuGroup,
    ContextMenuItem,
    ContextMenuSeparator,
    Dropdown,
    useDropdownClose,
    DropdownGroup,
    DropdownItem,
    DropdownSeparator,
    DropdownSubmenu,
    type ContextMenuGroupProps,
    type ContextMenuItemProps,
    type ContextMenuProps,
    type DropdownGroupProps,
    type DropdownItemProps,
    type DropdownProps,
    type DropdownSubmenuProps,
} from './menus';
export { Select, SelectAction, SelectOption, SelectOptionAction, SelectPanel, type SelectButtonProps, type SelectManyProps, type SelectOneProps, type SelectOptionProps, type SelectPanelProps, type SelectProps } from './select';
export type { SelectOptionValue } from '../../shared/src/select';
export {
    Command,
    CommandInput,
    CommandItem,
    CommandItems,
    type CommandEntry,
    type CommandInputProps,
    type CommandItemProps,
    type CommandItemsProps,
    type CommandProps,
} from './command';
export { Flow, type FlowProps } from './flow';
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
    type ManagerProviderProps,
    type ModalAttributes,
    type ModalManagerApi,
    type SideoverAttributes,
    type SideoverBodyProps,
    type SideoverFooterProps,
    type SideoverHeaderProps,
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
    type FloatingWindowBodyProps,
    type FloatingWindowFooterProps,
    type FloatingWindowHeaderProps,
    type FloatingWindowManagerApi,
    type FloatingWindowManagerProviderProps,
    type FloatingWindowOptions,
    type FloatingWindowProps,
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
    type SpotlightProviderProps,
    type SpotlightResult,
    type SpotlightSize,
} from './spotlight';
export { Editor, type EditorProps } from './editor';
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
export { Chart, type ChartData, type ChartDataset, type ChartHandle, type ChartInstance, type ChartOptions, type ChartProps, type ChartType } from './chart';
export { NeuraMap as Map, type MapDetail, type MapDrilled, type MapEvents, type MapGeoData, type MapHandle, type MapListeners, type MapMarker, type MapProps, type MapSource, type MapTerritory, type MapView } from './map';
export { NetworkMap, type NetworkCompany, type NetworkContact, type NetworkEvents, type NetworkMapHandle, type NetworkMapListeners, type NetworkMapProps, type NetworkScale, type NetworkTeamMember } from './network-map';
export { Dropzone, type DropzoneProps } from './dropzone';
export type { DropzoneFile, DropzoneResult, DropzoneUpload, DropzoneUploadOptions, DropzoneValue } from '../../shared/src/dropzone';
export { FileManager, type FileManagerEvents, type FileManagerProps, type FileManagerShortcut } from './file-manager';
export type { FileManagerEntry, FileManagerMatcher, FileManagerNode, FileManagerSort, FileManagerUpload, FileManagerUploadOptions } from '../../shared/src/file-manager';
export { SimpleTable, SimpleTableBody, SimpleTableCell, SimpleTableHead, SimpleTableHeading, SimpleTableRow } from './simple-table';
export type { SimpleTableCellProps, SimpleTableHeadingProps, SimpleTableProps } from './simple-table';
export { Table } from './table';
export type { TableAction, TableBulkAction, TableCellRenderer, TableEmpty, TableIcons, TableProps, TableToolbarAction } from './table';
export type { TableBulkRows, TableColumnOptions, TableConfirm, TableEditor, TableEditorType } from '../../shared/src/table-view';
export { EventCalendar, type EventCalendarProps } from './event-calendar';
export type { EventCalendarChange, EventCalendarEvent, EventCalendarEvents, EventCalendarPlace, EventCalendarViewName } from '../../shared/src/event-calendar';
export { TimeGrid, type TimeGridProps } from './time-grid';
export type { TimeGridDays, TimeGridLevel, TimeGridRange, TimeGridSlot, TimeGridValue, TimeGridWeekday } from '../../shared/src/time-grid';
export { Filters, type FiltersField, type FiltersFilter, type FiltersInput, type FiltersOption, type FiltersProps } from './filters';
export { EmojiPicker, type EmojiPickerProps } from './emoji-picker';
export {
    FloatButton,
    FloatButtonBackToTop,
    FloatButtonGroup,
    FloatButtonItem,
    FloatButtonMenu,
    type FloatButtonBackToTopProps,
    type FloatButtonGroupProps,
    type FloatButtonItemProps,
    type FloatButtonMenuItem,
    type FloatButtonMenuProps,
    type FloatButtonProps,
} from './float-button';
export type { FloatBadge, FloatDirection, FloatPosition } from '../../shared/src/float-button';
export { Sheets, Slides, type SheetsProps, type SlidesProps } from './office';
export type { OfficeDocument, OfficeEngine, OfficeHandle, OfficeTemplates, OfficeValue, SheetsSelection, SlidesSelection } from '../../shared/src/office';
