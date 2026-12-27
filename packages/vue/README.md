# @neura-kit/vue

Neura Kit components for Vue 3.5 and later, with or without Laravel: the markup and classes
of the kit's Blade views, held to them by tests.

```bash
npm install @neura-kit/vue @neura-kit/theme
# or: yarn add @neura-kit/vue @neura-kit/theme
```

```vue
<script setup>
import { NeuraKitProvider, ToastProvider, Button, useToast } from '@neura-kit/vue';
</script>

<template>
    <NeuraKitProvider>
        <ToastProvider>
            <App />
        </ToastProvider>
    </NeuraKitProvider>
</template>
```

Inside, `const toast = useToast()` and `<Button @click="toast.success('Saved')">Save</Button>`.

- **Components:** `Button`, `Spinner`, `Slider` (`v-model`), `Modal` (with `ModalHeader`,
  `ModalBody` and `ModalFooter`) and `Dialog`.
- **Text, form and layout:** `Badge`, `Heading`, `Text`, `Description`, `Kbd`, `Link`, `Field`, `Label`, `Fieldset`, `Card`, `Container`, `Section`, `Divider`, `Separator` and `Spacer`. A `Label` inside a
  `required` `Field` shows the asterisk.
- **Feedback and people:** `Alert`, `Callout` (with `CalloutHeading`, `CalloutText` and
  `CalloutLink`), `ErrorMessage` (`<neura::error>`), `EmptyState`, `Skeleton`, `Progress`,
  `Avatar`, `AvatarGroup`, `IconStack`, `Navbar` and `NavbarItem`. Icons come from any set.
- **Building blocks and data:** `Box`, `Stack`, `Grid`, `Col`, `Form`, `Brand`, then `Bars`,
  `Sparkline`, `FileDiff`, `ImageGeneration` and `ContributionGraph`. Numbers and dates are
  written as PHP writes them, so the markup is Blade's.
- **Tooltips and trails:** `Tooltip` and `Breadcrumbs` (with `BreadcrumbsItem`), placed and
  timed as Alpine places and times them: the same skip window, folding and menus.
- **Floating panels:** `HoverCard` (with `HoverCardHeader`, `HoverCardStats`, `HoverCardStat`
  and `HoverCardFooter`), `Popup`, and `Popover` (with `PopoverTrigger` and `PopoverOverlay`):
  the card goes to the body as Blade teleports it, and the popover opens on a click, a hover
  or, as a tooltip, a focus, with the same timing.
- **Menus:** `Dropdown` (with `DropdownItem`, `DropdownGroup`, `DropdownSeparator` and
  `DropdownSubmenu`) and `ContextMenu` (with `ContextMenuItem`, `ContextMenuGroup` and
  `ContextMenuSeparator`), with Blade's keys and delays. One context menu is open at a time,
  and a dropdown in a `portal` or a context menu goes to the body as Blade teleports it.
- **Fields:** `Input` (a prefix and a suffix, icons inside and beside it, and the clear, copy
  and reveal buttons) and `Textarea` (as tall as its text), both with `v-model`. The class
  goes on the wrapper and every other attribute and listener on the native field.
- **Choices:** `Checkbox` (default, `pills` or `cards`, alone or in a `CheckboxGroup`),
  `RadioGroup` with `RadioItem` (default, `segmented`, `cards` or `pills`) and `Switch`, all
  with `v-model` (or `defaultChecked`, `defaultValue`). Attributes go on the root.
- **Disclosure:** `Accordion` (with `AccordionItem`, `AccordionTrigger` and
  `AccordionContent`), `Tabs` (with `TabsList`, `TabsTrigger` and `TabsContent`) and
  `Timeline` with `TimelineItem`. The accordion slides its panels as x-collapse does; the tabs
  slide their indicator and take `defaultTab` or `v-model`.
- **Rating and code:** `Rating` (stars, hearts or circles, `half`, its words and a count of
  reviews, or read-only) and `Otp` (a box per character, or your `OtpInput` and
  `OtpSeparator`); both take `defaultValue` or `v-model`, and with `name` a hidden input
  holds the note or the whole code.
- **Navigation list:** `Navlist` with `NavlistItem`, `NavlistGroup` (folding with
  `collapsable`; `default`, `compact`, `separated` or `card`; a `label` slot), `NavlistLabel`
  and `NavlistSeparator`. An item marks the current page with `active`, or works it out from
  `currentUrl` (a router's address) or, once mounted, the page's; in a sidebar marked
  `data-collapsed` its icon shows its label in a tooltip.
- **App shell:** `Layout` (with a sidebar, a sidebar and a header, or neither; `collapsable`,
  `theme`, `accentColor`), `LayoutHeader`, `LayoutMain`, `Sidebar` (a `brand` prop or slot,
  `scrollToActive`), `SidebarBrand`, `SidebarToggle` and `SidebarPush`. The sidebar folds to
  a rail on a desktop, remembered as Blade's pages remember it, starts folded on a tablet and
  is a drawer on a phone; `useLayout()` gives the state, `toggle` and `closeSidebar`.
- **Action buttons:** `ActionButton`, `SplitButton` (with `SplitButtonItem`) and
  `ConfirmMorph`: the label morphs letter by letter and the width springs as the views'
  scripts do; `onAction`, an action's `onSelect`, `onConfirm` and `onUndo` are what
  they run. A promise holds them pending; on a rejection the action button and the split
  button go back to rest and dispatch `action-error` (and call `onActionError`), and the
  confirm morph shows its error and `Retry`. The menu and an icon may be slots.
- **Button groups:** `ExpandingButtonGroup` (with `ExpandingButtonGroupItem`) and
  `ButtonGroup` (with `ButtonGroupItem` and `ButtonGroupAction`): the expanding group opens
  an item's label under the pointer or the focus and shows its `doneLabel` once its
  `onSelect` is done; the button group's highlight follows the pointer and the focus, a
  `confirm` shows a check, a `step` rolls a number or morphs a text, the labels fold when
  room runs out, and a menu opens behind the chevron. The app's own handlers come first; the
  items and the menu may be slots.
- **AI widgets:** `ThinkingState`, `WebSearch` and `TodoList`: a thinking label (or the
  default slot) or its reasoning steps, folded once done; a search's sources, each pending,
  loading or done; a to-do list with its count. New data is new props; `onDone` (`@done`,
  and the `web-search-done` or `todo-list-done` event) comes once.
- **Data widgets:** `JsonViewer`, a JSON value as a tree to search, page, copy and walk with
  the keys (data changed in place reaches it), and `ActivityRings`, up to four goals as rings
  of ticks with a legend and the days (`onDayChange`, `onFocusChange`), and `Tree`, folders
  and files to open, select and drag (`onSelect`, `onMove`).
- **Form widgets:** `NumberField`, a number to step, type or scrub, its digits rolling, kept
  to its limits (`v-model`), and `TimeDial`, UTC minutes on a 24 hour face with up to five
  cities, their office hours and the time most of them are at work (`v-model`,
  `onHomeChange`).
- **Rule builder:** `RuleBuilder`, rules and groups of rules joined by "and" or "or", and
  the actions to run if they hold and if they do not (`v-model`; a value changed in place
  reaches it).
- **Date reel:** `DateReel`, a wheel of days, hours and minutes (or dates, or the time) to
  flick, drag, scroll or step, with quick picks and a confirm button (`v-model`, `onConfirm`).
- **Mention input:** `MentionInput`, a textarea where `@` and `#` list people and channels at
  the caret, each chosen one a token taken or stepped over whole (`v-model` and `v-model:mentions`, `onSubmit`,
  `onMentionAdd`).
- **Theme switcher:** `ThemeSwitcher`, light, dark and system as a dropdown, side by side,
  one toggle or a cord to pull, the page turned over through the kit's View Transition.
  `useTheme()` reads the page's theme (refs) and `themeStore()` sets it from code.
- **Orb and preloader:** `Orb`, the kit's thinking orb (dots on a canvas by `state`, or a
  CSS orb by `variant`), `Button`'s `loadingIndicator="orb"`, and `Preloader`, the page's
  boot overlay, hidden once the page is read (`window.NeuraKitPreloader` drives it, as on a
  Blade page).
- **Signature pad:** `SignaturePad`, a pad to sign with a pointer, in three inks and three
  nibs, with undo and redo, clear, replay and PNG or SVG files; `v-model` (the SVG,
  sent with a form under `name`) and `onSignatureChange`.
- **Composer:** `Composer`, a textarea as tall as its text with the view's header, tools,
  submit and actions slots, Enter to send (`onComposerSubmit` gets the text); `v-model`.
- **Image gallery:** `ImageGallery`, a grid of pictures and a viewer to step through them,
  held as Alpine's `x-trap` holds it (the `focus-trap` library, now a dependency).
- **Color picker:** `ColorPicker`, a field that reads a Tailwind token, a hex or an `rgb()`,
  with its swatch and a palette to pick from; `v-model` hold the hex.
- **Phone input:** `PhoneInput`, a country picker beside a number field that formats it as it
  is typed and checks it on blur; `v-model` hold the full number (+33612345678).
- **Autocomplete:** `Autocomplete` with `AutocompleteOption`s in its slot, a field whose
  options are filtered as it is typed, walked with the arrows and picked; `v-model` holds the
  value picked.
- **Tags input:** `TagsInput`, a field that makes tags of what is typed or pasted, checks them
  against its rules, suggests, sorts and drags them; `v-model` holds the tags.
- **Calendar:** `Calendar`, months of days in the page, to pick one, several or a range from,
  with the mouse, the keys, presets or a date written in plain words; `v-model` holds
  `YYYY-MM-DD` days.
- **Time picker:** `TimePicker`, a field that opens hour, minute and AM / PM lists for a time,
  a From – To range or several of either, and `TimePickerColumns`, the lists alone; `v-model`
  holds 24-hour `HH:mm` times.
- **Date picker:** `DatePicker`, a field that opens a calendar to pick a day, several or a
  range from, with a time beside it or in plain words when asked; `v-model` holds
  `YYYY-MM-DD` days, or `YYYY-MM-DDTHH:mm` with `time`.
- **Recurrence:** `Recurrence`, an editor for a repetition (how often, which days, the time,
  the end), or in plain words, with its sentence and next dates; `v-model` holds
  an RRULE.
- **Select:** `Select` with `SelectOption`s, one choice or several, searched, emptied, with
  buttons and panels of its own; `v-model` holds the value picked, or a list.
- **Command palette:** `Command`, opened with Ctrl or Cmd and K, that filters its commands and
  runs one; `commands` lists them, or `CommandItem`s in its slot.
- **Flow:** `Flow`, a node diagram to drag, link, pan and zoom, with a toolbar and a map;
  `v-model` holds `{ nodes, edges, viewport }`, and its ref has `addNode()`,
  `fitView()` and the rest.
- **Modals, sideovers and the spotlight from code:** `ModalManagerProvider` with
  `useModalManager()`, `SideoverManagerProvider` with `useSideoverManager()`, and
  `SpotlightProvider` with `useSpotlight()`.
- **Floating windows:** `FloatingWindow` (`v-model:open`), moved by its bar and resized by its
  edges over a page that stays usable. `FloatingWindowManagerProvider` with
  `useFloatingWindowManager()` opens any component in one, several at once.
- `Editor`: the word processor, with pages, menus, comments, suggestions and versions. `v-model` in HTML, or a tree with `mode="json"`; a template ref gives its commands (`EditorHandle`).
- **Chart, map:** `Chart`, seven kinds of chart on a canvas from `{ labels, datasets }`; `Map`, a
  world, a country or its regions from open data, coloured by `values`, with `markers` and
  `onMapFeatureClick` (`import { Map as WorldMap }` keeps JavaScript's own `Map`). `territories`
  brings a country's distant islands beside it.
- **Network map:** `NetworkMap`, who knows whom: the `team` in the middle, the `groups` around it
  with their people, a line for each of their `links`, a ring for the `strength`. Pressing a
  group shows it alone; `@network-select` says what was pressed.
- **Dropzone:** `Dropzone`, files picked or dropped, sent by your `upload` function with their
  progress; `v-model` holds what it resolved with, or the files without it.
- **File manager:** `FileManager`, files and folders in a list or a grid; `items` is the tree,
  and `@move`, `@rename`, `@delete`, `@new-folder`… tell what the user did.
- **Table:** `Table`, drawn from the JSON of Laravel's `TableData`: search, filters, sort,
  pages, ticked rows with bulk actions, row actions, cells edited in place, columns hidden and
  resized; `load` asks for the rows, or `data` and `onRequest` when the app does.
- **Simple table:** `SimpleTable` (with `SimpleTableHead`, `SimpleTableBody`, `SimpleTableRow`,
  `SimpleTableHeading` and `SimpleTableCell`), rows written by hand: `density`, `hover`, a
  `caption` for screen readers, a sideways scroll on a narrow screen.
- **Event calendar:** `EventCalendar`, the app's events by month, week, day or as a list;
  `@event-click`, `@day-select` and `@slot-select` say what was clicked, `@range-change` which
  days to load. With `editable`, events are dragged, stretched, copied and drawn: `@event-move`,
  `@event-resize`, `@event-copy` and `@event-drop` tell; `details` opens a card about one.
- **Time grid:** `TimeGrid`, a week of time cells to fill by dragging, with the keys or a
  finger; `v-model` holds `[{ day, start, end }]`.
- **Kanban and wizard:** `Kanban`, a board of cards to drag or to move with Alt and the arrows, drawn by your app with its `card` slot; `Wizard`, `WizardSteps`,
  `WizardStep` and `WizardNavigation`, a form in steps, each checked by your own async
  function.
- **Filters:** `Filters`, a bar of filters by `fields`: each a field, an operator and its values;
  `v-model` holds them.
- **Emoji picker:** `EmojiPicker`, a field with a button that opens the emojis, or the button alone,
  which puts them in the field `for` names; `@select` hears each pick.
- **Toasts and dialogs from code:** `ToastProvider` with `useToast()`, and `DialogProvider`
  with `useDialog()` (`confirm`, `alert` and `prompt`, all promises).
- **Fonts:** `<Fonts preset="geist" load="bunny" />`, once near the root, sets the families, the
  sizes and the weights of every component; for fonts in the app's own build, use the theme's
  Vite plugin.
- **Config and strings:** `NeuraKitProvider`, or the `createNeuraKit()` plugin, takes them.
  English is built in; French is `@neura-kit/core/lang/fr`.
- **From a Laravel server:** `useServerToasts()` and `<ServerToasts>` show the toasts the
  server queued, and `tableQuery()` and `nextSort()` work with `TableData` JSON.
- **CSS:** `@neura-kit/theme`, with its Vite plugin or its compiled sheet.

That is every Blade component of the kit but `<neura::icon>`: icons come from any set.

Full guide: [Vue without Laravel](https://github.com/neura-ui/neura-kit/blob/main/packages/README.md#vue-without-laravel-neura-kitvue).
