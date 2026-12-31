# Changelog


All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [4.0.3] - 2026-12-31

A fix release for the one-time code (`otp`), in Laravel, React, Vue and HTML. Nothing to change in an app, unless it published the views of `otp`: publish them again.

### Fixed
- **One-time code: no digit is lost when the keys come fast**, in every version. The focus moved to the next box a frame after each digit, so a key that came sooner reached the box just left, and was dropped; the same went for Backspace, and for what is typed right after a paste
- **One-time code: a whole code that a script sets in one box fills the boxes**, in every version. It emptied the box
- **`Otp`, in React: a digit typed over the same digit goes on to the next box.** The focus stayed, and the digit after it was lost: typing `123456` over `123956` left `123956`
- **One-time code: a click on a box selects its digit even when the box has the focus already**, in every version, so that the next one typed replaces it. After the last digit, a click on its box and another digit did nothing
- **One-time code: Backspace never leaves the boxes without the focus**, in every version. It did when the box before had been erased first

## [4.0.2] - 2026-12-31

A fix release for `@neura-kit/html`. Nothing to change in a page, unless it listens to `change` and names a function with `data-on-change` on the same element: both are called now. Laravel, React and Vue are as in 4.0.1.

### Fixed
- **`data-on-change`, in HTML**: the function it names is called for every component that holds a value. `date-picker`, `calendar`, `tabs`, `tags-input`, `select-searchable`, `autocomplete`, `checkbox-group`, `editor` and others sent their `change` event without calling it
- **`data-on-change` on `number-field`, `emoji-picker`, `filters` and `rule-builder`**: their `change` event is sent once at each change, no longer twice
- **`data-on-input`, in HTML**: its function is no longer called when the page opens, for the first tab that `tabs` chooses by itself

## [4.0.1] - 2026-12-28

A fix release for Livewire apps, above all those that use `wire:navigate`. Nothing to change in an app: update, and build its assets again (`npm run build`). One that published the views of `layout`, `select` or `autocomplete` has to publish them again.

### Fixed
- **Pages that follow one another with `wire:navigate`**: the layout and the spotlight, and `select`, `color-picker` and `emoji-picker` where a page has several, no longer keep listening to the window, the document or the screen's width once their page is left
- **`select`, `color-picker`, `emoji-picker`**: one of several taken off the page, by a Livewire update for instance, no longer stops another from closing when the page is pressed
- **`spotlight`**: the theme command changes the theme once, however many pages were visited with `wire:navigate`
- **`date-reel`**: its reels are drawn once on a page the back button brings back, no longer twice

## [4.0.0] - 2026-12-27

The first stable 4.0: what 4.0.0-beta.1 and 4.0.0-beta.2 brought, and what follows. Coming from 3.x, read [Upgrading from 3.x](#upgrading-from-3x) under 4.0.0-beta.1, then Changed and Security below.

### Added
- **`floating-window`**: a window over the page, moved by its bar, resized by its eight edges and corners, that fills the screen and comes back. The page behind stays usable, several can be open, and the one pressed comes to the front. It opens in a corner or in the middle, stays on the screen when the browser gets smaller, is worked from the keyboard (arrows to move, Shift and the arrows to resize, Escape), and is a sheet at the bottom of a phone. Modals and sideovers open above it
  - **Opened from anywhere, as modals and sideovers are.** Livewire: a `FloatingWindowComponent`, and `$this->floatingWindow(NoteWindow::class)->with('note', $note)->width(440)->open()`. React and Vue: `FloatingWindowManagerProvider` with `useFloatingWindowManager()`. A script: `NeuraKitFloatingWindow.open()`, `close()` and `closeAll()`. Opened again with the same arguments, a window comes to the front with what was typed in it
  - **Or written on the page**: `<neura::floating-window name="help" title="Help">` (Blade alone is enough, with `x-model` and `wire:model`), `<FloatingWindow open onClose title>` in React, `v-model:open` in Vue, and `<div class="floating-window" id="help" title="Help">` with `data-open="help"` in HTML
  - Its sizes, its corner, Escape, its rounding and its shadow have their defaults in `config/neura-kit.php`, under `floating-window`
- **`float-button`, in Laravel, React, Vue and HTML**: a button that stays in a corner of the screen while the page scrolls. It is a `<neura::button>`, with its variants, sizes and loading; `label` names it and is its tooltip, text makes it longer, and `badge` draws a count or a dot
  - **`float-button.menu`** opens on several actions, given as `items` or written as `float-button.item`: up, down or to a side, when pressed or under the mouse too, and from the keyboard
  - **`float-button.back-to-top`** comes once the page, or the box named by `target`, has scrolled; `progress` draws how far down it is. **`float-button.group`** keeps several buttons in one corner
  - **React and Vue**: `FloatButton`, `FloatButtonMenu` (`items` with an `onSelect` or an `href`, held open by `open` and `onOpenChange`, or `v-model:open`), `FloatButtonItem`, `FloatButtonBackToTop` and `FloatButtonGroup`. **HTML**: the classes `float-button`, `float-button-menu`, `float-button-item`, `float-button-back-to-top` and `float-button-group`, with a corner in the class: `float-button-bottom-left`
  - Its corner, its distance and its look have their defaults in `config/neura-kit.php`, under `float-button`, or in the `config` of the packages
- **`sheets`, in Laravel, React, Vue and HTML**: a spreadsheet in your page. `<neura::sheets wire:model="budget" title="Budget" />` keeps the book in a plain array, where each formula has its last value beside it, so that PHP reads the result
  - **155 functions**, by their English or French name, offered as they are typed; results that fill several cells (`SORT`, `UNIQUE`, `FILTER`); cells pointed at with the mouse or the arrows, on another sheet too
  - **Several sheets**, frozen rows and columns, merged cells, borders, number and date formats, conditional looks, notes, tick boxes, drop-down lists, filters, sorting, find and replace, the fill handle, and rows and columns to insert, hide, resize or move
  - **The font of your page**, in the cells, the headers and on paper, its figures in columns; a cell takes another from the toolbar
  - **Copy and paste** with other spreadsheets, `.csv` in and out, printing, undo and redo, and the keyboard for all of it. Only the cells in view are drawn, so long sheets stay quick
  - **Table styles**: six looks for a header and its table, in any color, with shaded rows, a row of totals and a first column in bold. Kept in `tables` and not in the cells, a look is changed at any time, stays in place when the rows are sorted, and takes in the row written under it, with its formulas
  - **Eight workbooks ready to be filled in** (budget, tasks, invoice, week, expenses, stock, sales, timesheet), their formulas working, in English or in French, shown before they are used. `templates` offers some of them, your own, or none
  - `readonly`, `menubar`, `toolbar`, `formula-bar` and `tabs` choose what is around the cells; `sheets-change`, `sheets-select` and `title-change` tell the page; **Alt /** finds any menu item by name. Its height, its currency and its look have their defaults in `config/neura-kit.php`, under `sheets`
  - **React and Vue**: `<Sheets value={book} onChange={setBook} />` and `<Sheets v-model="book" />`; `onSelectionChange`, `onTitleChange`, and a `ref` with `value()` and `flush()`. **HTML**: `<div class="sheets" name="budget">` with the book as JSON, `change` and `NeuraKit.get(id).value`. Its script is loaded when a page has one
- **`slides`, in Laravel, React, Vue and HTML**: a presentation, made and shown in your page. `<neura::slides wire:model="deck" title="Launch" />` keeps the deck in a plain array; a slide is given by what it says (`title`, `body`, `picture`, `quote`, `number`…) or thing by thing
  - **On the slide**: texts, 18 shapes, lines and arrows, pictures from a file, an address, a paste or a drop, and tables. Things are moved, resized and turned with guides, grouped, ordered, aligned and spaced evenly; words have their own font, size, colour, link and lists
  - **Eight themes** whose colours and fonts can be changed, nine layouts, backgrounds, and words that stay readable on whatever they stand on. The slides at the side are added, copied, moved, hidden and removed, several at a time
  - **Eight decks ready to be filled in** (pitch, review, project, lesson, launch, meeting, report, portfolio), in English or in French, every slide shown before one is used: added to the deck in its own colors, or in place of it. `templates` offers some of them, your own, or none
  - **Shown full screen**, with transitions and animations, and a window for whoever speaks with the notes, the next slide and the time. Printed, or kept as a PDF by the browser, one slide a page
  - `readonly`, `menubar`, `toolbar`, `strip` and `notes` choose what is around the slide; `slides-change`, `slides-select` and `title-change` tell the page; **Alt /** finds any menu item by name. Its height and its look have their defaults in `config/neura-kit.php`, under `slides`
  - **React, Vue and HTML**: `Slides` and `<div class="slides">`, with the same value, events and `ref` as `Sheets`
- **Sidebar: a width the visitor sets, in Laravel, React, Vue and HTML.** With `<neura::sidebar resizable>`, off by default, its edge is dragged or moved with the arrows, between `min-width` and `max-width` (`resizable`, `minWidth` and `maxWidth` in React and Vue, `data-resizable` in HTML). The width is remembered; dragged past the least one, a `collapsable` sidebar folds
- **Sideover: two ways to open, in Laravel, React, Vue and HTML.** It pushes the page aside, as before, or opens over it, and the page stays where it is: `$this->sideover(Filters::class)->over()->open()`, `sideoverMode()` on the component, `{ mode: 'over' }` in React and Vue, `data-mode="over"` in HTML. For all of them, `component_defaults.sideover_mode` in `config/neura-kit.php`, under `sideover`, or in the `config` of the packages. In a stack, each does what it says
- **Editor: closer to a word processor, in Laravel, React, Vue and HTML**
  - **Corrected as you type**: curled quotes by the language, dashes, arrows, fractions, and addresses made links. Ctrl Z takes a correction back. `autotext` set to false, or Tools › Automatic corrections, turns it off
  - **Equations**, written in words (`\frac{a}{b}`) or from buttons, drawn in MathML with nothing to load; **drop-downs** for the state of a task or of a review; **ready-made blocks** for meeting notes, tasks and e-mails
  - **Eight documents ready to be filled in** (letter, report, proposal, minutes, résumé, project brief, article, action plan), in English or in French, under File › Templates: put in at the caret, or in place of everything. `templates` offers some of them, your own, or none
  - **A click on a link** shows its address, to open, copy, change or remove it. **Alt /** finds any menu item by name and runs it. A table's rows are **sorted** by the column of the caret
  - **Menus**: cut, copy, paste, paste without formatting, full screen, outline and ruler, paragraph styles, alignment, room before and after a paragraph
  - **A new top**: the name over the menus, a search through them and the full screen always at hand, and the tools on one strip, on a phone too. It is the same over `sheets` and `slides`
  - **The toolbar keeps to one line**: the tools that do not fit are behind a button
  - Every one of its words is new in `lang/`: if you published the kit's translations, publish them again
- **Kanban, in Laravel, React, Vue and HTML**: a card goes where it is dropped, not at the end of the column, and a line shows the place. With the focus on a card, Alt and the arrows move it; its new place is said to screen readers
  - **Cards**: several people (`assignees`), a date (`dueDate`, red with `overdue`), a picture (`logo`) or a color, a badge of any tone (`badgeTone`). Columns: a `color`, and a `limit` written beside the count
  - **Your own cards**: a `card` slot in Blade and in Vue, `renderCard` in React. The card is still dragged, clicked and moved
  - **`maxHeight`**: a long column stops growing and its cards scroll
  - **Livewire: `onCardMove` and `onColumnMove`** name the methods to call when a card or a column moves
- **Event calendar: worked with, in Laravel, React, Vue and HTML.** With `editable`, an event is dragged to another hour, day or week, and stretched by either end; empty hours or days are drawn over to make a new one. Held against a side of the calendar, an event turns the page; near the top or the bottom, the hours scroll. Alt or Ctrl leaves a copy, Escape gives up. On a phone, a finger resting on an event takes it
  - **From the page**: an element with `data-calendar-event='{"title": "…", "duration": 30}'` is dropped on a day or an hour
  - **From the keyboard**: Alt and the arrows move the event that has the focus, with Shift they stretch it, Delete asks for it to be removed, Ctrl Z takes the last change back. Its new place is said to screen readers. In every calendar, `m`, `w`, `d`, `a` and `t` change the view, Page Up and Page Down turn the pages
  - **`details`**: a click on an event opens a card with its dates, its `location` and its `description`; with Edit and Delete where the calendar is `editable`
  - **Your app decides**: `event-moved`, `event-resized`, `event-copied`, `event-dropped`, `event-edit` and `event-delete` tell it (`onEventMove`… in React, `@event-move`… in Vue, `data-on-event-move`… in HTML). `revert()` in the detail puts an event back. `editable: false` on an event keeps it in place, `snap` sets the minutes a drag moves by
- **Map: a country's distant territories beside it.** `<neura::map country="FR" :territories="true" />` draws Guadeloupe, Martinique, French Guiana, Réunion and Mayotte next to mainland France, each in a frame at its own scale, with its cities, colours, markers and clicks; a button puts them back at their real place. Known for ten countries (Alaska and Hawaii, the Canary Islands, the Azores…); `territories="apart"` starts with them at their place, and a list of your own names others. In React and Vue, `<Map country="FR" territories />`; in HTML, `<div class="map" data-country="FR" data-territories></div>`. The event `map-territories` (`onMapTerritories` in React) says whether they are near, and `toggleTerritories()` on the map moves them
- **Layout and text without a tag of your own**: `box`, `stack`, `grid`, `text` and `description` take an `as`, the element to draw: `<neura::stack as="ul">`, `<neura::box as="header">`, `<neura::text as="span">`. In React and Vue too. A div without it, as before
  - **`text` and `description`: `color`** (`fg`, `secondary`, `muted`, `inherit`), and `size="inherit"`. A text drawn as a part of another (a `span`, a `dt`, a `li`) takes the size and the color around it
  - **`stack`: `width`** (`full`, `auto`, `fit`). With `auto` and `fit`, the stack and its children keep the width they need
- **Simple table: a table written by hand, row by row**, for the rows that need no sorting, search or pages: `<neura::simple-table>` with its `head`, `body`, `row`, `heading` and `cell`. `density`, `hover`, `caption`, and a sideways `scroll` on a narrow screen. Any class on a cell wins over the look of the table
  - **React and Vue**: `SimpleTable`, `SimpleTableHead`, `SimpleTableBody`, `SimpleTableRow`, `SimpleTableHeading` and `SimpleTableCell`. `Table` stays the one a server feeds
  - **HTML**: `<table class="simple-table">`, its cells bare, with `simple-table-hover`, `simple-table-compact` and `simple-table-comfortable`
- **HTML: more layout classes in `html.css`**, for whole pages written without a Tailwind build: spacing, columns, order, borders and text sizes from `sm:`, `md:` and `lg:` too. `icon-outline` gives the line drawing of an icon where the filled one is the rule, in a button for example

### Changed
- **Kanban: a new look.** Columns have no background, only the one a card is dragged over; cards have a fine border and one line for each kind of information: people, badge, tags, description. A column's `color` is a dot before its title, no longer a strip. The same tag has the same color on every card. If you published `kanban/index` or `kanban/card`, publish them again
- **Event calendar: a new look.** An event over several days is one bar, not one a day; a month has as many events a day as there is room for, and only the weeks it touches. Hours are quieter, overlapping events lie side by side, and the calendar fits a phone. Your buttons in the toolbar come after the views
  - **It needs the kit's script**: its Alpine is no longer written in the view. Build your assets again; if you published `event-calendar/index`, publish it again
  - `slot-selected` also carries `allDay`
- **Table: a new look, in Laravel, React, Vue and HTML.** Filters and Columns are buttons with their name; each filter in use is shown under the toolbar, with a cross to take it away; a line runs under the toolbar when an answer takes more than 200 ms; the foot always says how many rows there are. A search or a filter that finds nothing offers to clear them. If you published views of the table, publish them again
  - **What can be done to the ticked rows has left the toolbar** for a bar that comes with them, over the foot: how many are ticked, and up to three actions, or two and a menu when there are more. It stays in sight while the table scrolls. On a phone it has its own room under the pages
  - **While an action runs, the others wait.** In React, Vue and HTML, return the promise of your request
  - CSS: `.nk-table-selection` and `.nk-table-filterbtn` are gone. `.nk-table-bar` and `.nk-table-tool` take their place
- **Flow: a new look, in Laravel, React, Vue and HTML.** Steps show their icon on a tint of their own colour; chosen, hovered and dragged ones are told apart; arrows reach their connectors and labels sit on the line; a connection's tools stand beside it. The toolbar reads `− 69% + | fit | delete`, and its percentage goes back to 100%. The map shows the steps in their colours and what is in view. “Running” is blue, no longer the amber of “waiting”. If you published the view of the flow, publish it again
  - **`fitView()`** keeps the steps clear of the toolbar and the map, and never goes over 100%. With a `padding`, it is what it was
- **File manager: a new grid, a new list and a new drag, in Laravel, React, Vue and HTML.** A folder is drawn as a folder, with the first three files it holds showing out of it; a file without a picture is a sheet of paper drawn for its kind. Folders and files share one size, which the slider sets. If you published views of the file manager, publish all of them again
  - **Dragging**: a card follows the pointer, with the number of files and the folder they would go to. Files drop on a folder, on a folder of the path, on the “up” button or on the side panel. Held on a folder, they open it and go on inside; given up, you are back where you started. The list scrolls near its edges, and entries slide to their new places
  - **The list** draws the same folders and files, small, with the type written on the sheet and a picture's own thumbnail. Where it is too narrow for columns, the size and the date go under the name
  - **The side panel** shows the folders the same way, with guides down the open ones. Its first shortcut is the top of your files: drop a file on it to move it there
  - **The details** start with the folder or the file as the grid draws it, then its type, its size, its date and its path
  - **The selection's bar and “Move to”** follow the width of the files, not of the whole file manager; they no longer run off its edge beside the side panel, and are readable in dark mode
  - If you wrote your own pack of sizes (`file-manager.packs.sizes` in the config), it needs `mark`, `head` and `headHeight`; `icon`, `badge` and `badgeIcon` are no longer read
  - **Files of the desktop may be dropped on a folder**: `path`, in the `upload` event and in the `upload` function, is then that folder. The list stays in sight, and a line at its foot says where the files would go
- **Map: a country fills its map, whatever its size.** With `country`, the map opened no closer than zoom 6: Luxembourg, Cyprus, Belgium, Austria, Jamaica… were small in the middle of it, and so were larger countries on a large map. They now take the room there is, up to zoom 12, unless you give `maxZoom`; the visitor goes one step closer
  - A map that changes size, such as on a phone that is turned, is framed again until the visitor moves it
  - The islands of a small country are framed with it some 400 km around, such as Tobago. What lies across the antimeridian is framed too: the east of Fiji, and of Russia
- **Map: a country is framed with the islands close to it.** With `country`, the map opened on the largest piece of land alone: Corsica was cut under France, and a good part of Indonesia, the Philippines, Japan, New Zealand, Italy, the United Kingdom or Canada was out of sight. These countries open further out, with those islands. Far territories stay out of the frame, as before. A country opens with as many cities as before, or more: Japan does on a wide map
  - The map opens on a light outline and takes a finer one as it comes: it is framed again then, once, if that one has more islands and the visitor has not moved the map
- **Dialogs hold the focus, and everything has a name for a screen reader** (below, under Fixed): if you published `modal`, `dialog`, `modal-manager`, `sideover-manager`, `dropdown` (its `item` too), `field` or a form component's view, publish it again; and the kit's translations too, which have new words
- **Build your assets again** (`npm run build`): views and scripts changed together. If you published views of the kit, compare them with the new ones: an old view keeps its old behaviour. If you published some of the `select` views, publish all of them again: `option` calls what `index` now holds
- **Button: it no longer takes the icon of what it sits in.** Inside a callout, an empty state or any component with an `icon`, a button without one drew that same icon (`@aware`), and took its `icon-after`, `icon-variant` and `icon-classes`. It now draws what it is given, as in React, Vue and HTML. If you relied on it, give the button its `icon`
- **A plain `wire:model` waits for the next request**, as Livewire says, on the components that sent one at each change: color picker, emoji picker, phone input, tags input, number field, mention input, signature pad, tree, checkbox group. `.live` sends at once, `.blur` once the field is left. If your page relied on the request, write `wire:model.live`
- **Dropzone: with `wire:model` and `upload-url=""`, the files go through Livewire's own upload.** The component needs `WithFileUploads`. If you called `$wire.upload` yourself on `dropzone:change`, take that call away
- **Table: a column with `hidden()` starts hidden**, and is shown from the columns menu. It was drawn all the same. What such a column holds is still sent to the page: do not keep a secret with it
- **Autocomplete: the app holds what is picked, never what is being typed.** `x-on:input` on the component still hears the typing
- **Select: an option's `class` and attributes reach it**, a `wire:click` included; they were dropped. A value reaches the app as it was given: picked with a key, a number came as text
- **Time picker: a slot added and not timed yet is neither sent nor posted**
- **Editor: words and characters are counted by block and line**; a header repeated from page to page counts once. An editor that leaves the page with unsaved words keeps them in a version
- **Modals opened from code: in a stack, the header button goes back one step** instead of closing them all. If you published `modal-manager` or `sideover-manager`, publish them again. Both managers have a new public property, `opened`
- **Wizard without a server (`:stepProperty="false"`)**: its last step has a Finish button, then Start Over
- **One-time code: a form posts the whole code once**, under its `name`; it posted one digit alone. With a name that ends in `[]`, each box is sent on its own
- **Tree: a move is told to Livewire once**, and a new render's items are drawn. Items your own script changes in it are no longer sent
- **Textarea: its `input` event reaches the elements around it**, as a field's does
- **Preloader: a new look, in Laravel, React, Vue and HTML.** Your logo, or the kit's mark, fills with ink over a field of dots; the rings, the bar and the spaced capitals are gone, and the label is a plain line of text, beside the orb and the spinner too. With motion reduced, the logo stands still and full. Build your assets again; if you published `preloader/index`, publish it again: the old view has no style left

### Security
- **Dropzone: the helpers of `WithDropzone` are protected.** Being public, they could be called from the browser, which then chose the property to empty, and the disk and the folder a file went to. Call them from the component itself, not from a Form object or a `wire:click`
- **Table: a cell is written, and a bulk action run, on the rows its `query()` returns** and no others: the browser names the row, and any id of the table was taken. It can no longer call `data()`, `query()` or `columns()`, which gave whole rows with the columns the table does not show, nor ask for more than 500 rows a page (`maxPerPage()` changes it)
- **Modals and sideovers: the browser cannot choose the component their manager opens**
- **Spotlight: a command that is not shown cannot be run**, a `wire:` action reaches public methods only, a link never runs a script, and what an AI provider answers is written as text. Its errors go to your log; the visitor reads a sentence that says nothing of them
- **Command list and float button's menu: what an item holds is escaped**, its address too
- **File uploads: `allowed_mimes` is checked on the whole file.** Checked on each piece, it refused every large file; and only the first piece says what a file is
- **An app that published the kit's views publishes `command`, `float-button`, `wizard` and `button` again**: its copies keep the former code

### Fixed
- **Editor: a list longer than a page.** It made hundreds of empty pages, and the end of the list could not be seen. It is cut between two items, the one nested too, and its numbers go on
- **Editor: undone, the caret goes to what changed.** It went to the start of the page or was lost, and the next Backspace took the page's own frame away: nothing written after was saved
- **Editor: a value that is plain text, or lines with no paragraph around them, becomes paragraphs.** The first key pressed erased it
- **Editor: what is pasted goes where the caret is.** A word cut its paragraph in three, an item or a cell; several lines are now items in a list and lines in a cell, a table or an image goes after them, and text from other word processors keeps its paragraphs. An address pasted over words makes a link of them, and alone it is a link
- **Editor: a selection over several paragraphs, pages or cells**, deleted, typed over, cut or replaced from a menu, takes its text and nothing else: headers, footers and the cells of a table stay. Backspace and Delete no longer join two cells
- **Editor, suggesting: a deletion over several paragraphs is a suggestion**, one alone, taken or refused at once. The text was really deleted. So are an Enter, a new line and an accent composed over a selection
- **Editor: leaving a list leaves its place.** The text after went to the end of the list, and the items after it changed lists; `# Title` and the other shortcuts keep the caret, and so do the styles, lists and indents chosen from a menu
- **Editor: a highlight keeps the color picked**: every one was the same yellow. The transparent one takes it off
- **Editor: alignment, spacing, indents, Title and Subtitle are read back** from a saved document, so they can be changed again: a centred paragraph could not go back to the left. In HTML a title is an `h1` with `data-style="title"`
- **Editor: a templates window still open closes with the editor**, in React and Vue
- **Links drawn by a button keep every parameter.** `<neura::button :href="$url">`, and `badge`, `dropdown.item` and `float-button`, wrote `&` twice over: a signed address was refused
- **Lists given as collections** (`Team::with('people')->get()`) are drawn as the arrays they hold, in every component that takes one, filters' `value` included
- **Command: an item with an `href` is a link**; it was a button that led nowhere
- **Translations: published to `lang/`**, where your app reads them, and your own `en.json` no longer takes the place of the kit's French. `/neura-kit/lang/*.json` gives the kit's words alone
- **`make-modal`, `make-table` and `make:spotlight` take `admin/user-edit`** and write `Admin\UserEdit`; they made a file PHP could not read. The installer no longer breaks an `import` over several lines
- **Dropzone: emptied by the component, it empties on the page.** After `clearDropzone()` the files stored a moment before stayed in the list. One file is counted `1 file`, not `1 a file`
- **Error: `name="documents.*"` gives the messages of each file**, or of each line of a list; the page broke on it, and on an empty message before another
- **Dropzone: `storeAllAs()` keeps each file's own name**, cleaned, and never replaces a file already there; `getClientOriginalName()` is the name the file was sent with
- **Editor: an image limit in gigabytes is read as such**: `1G` was 1 MB
- **Phone input: a saved number no longer changes by itself**, in Laravel, React, Vue and HTML. One whose dial code is not in the list is shown and sent as it is until the visitor types. A number written as it is dialled inside its country is sent without the prefix dialled first (0 in France, 8 in Russia, 06 in Hungary), and Italy keeps its 0
- **Phone input: a number typed or pasted with its `+` picks its country.** One given whole with `+1` shows Canada or the United States by its area code
- **HTML: a field that has an id sends `input` and `change` once** for each change, with the component's value. It sent them again and again, until the page stopped answering
- **Time picker and date picker: `hourCycle` and `locale` are followed when they change**, in React and Vue
- **Slides: a large table comes back whole**, up to 500 rows and 100 columns; past the former limit its rows were lost. Replacing a word after a letter such as `İ` replaces that word, not the letters beside it
- **Sheets and Slides: a templates window still open closes with them**
- **Event calendar: Alt and the arrows stop at the hours shown**, as the mouse does, and no longer carry an event past midnight
- **Names read aloud**: the days of the calendars carry their month, a filter's value the name of its field, the time grid its own (`timeGridLabel` in the translations), and an `aria-label` given to a time grid is on the grid itself
- **React, Vue and HTML: the radios of a group without a name have ids of their own**; two such groups on a page shared them, and a label chose in the other
- **Time dial and file diff: two colors are easier to read**: the cities at work in the dark, and the count of lines added and removed in the light
- **Calendar, date picker, time picker and time grid: a date object is the day, or the hour, it says.** `:value="$event->starts_at"` or `:min-date="now()"` was read in UTC: a day off in many time zones, and today blocked. Their lists may be collections
- **A list may be what a query without a model gives** (`DB::table(…)->get()`), a generator or enums: the filters, the command palette, the kanban, the activity rings and others drew nothing of it
- **Table: a date or a number emptied in a cell is `null`**, not an empty text the database refuses; and the rows of a grouped query are counted as they are listed
- **Dropzone: a chunk of a type that is not allowed answers 422** and not 500, which was sent again and again; the chunks of an upload given up are cleaned up too
- **`make:spotlight`, `neura-kit:make-modal` and `neura-kit:make-table` refuse a name PHP refuses** (`string`, `2024/report`), and write nothing
- **Phone input: the caret stays where one types.** It went to the end when a digit in the middle was changed. `+33` typed before a number that is there changes its country, `0033…`, `tel:+33…`, `(+33) …` and `+44 (0)7911…` are read, and a `0` alone is no number
- **A form set back (`<button type="reset">`): a number, a color, a phone number and a mention show what they post.** They showed the first value and posted the last one. HTML: every field goes back to its first value
- **HTML: a field in a window keeps its value** when the window is shut and opened again, an element taken out of the page and put back is drawn again, a value set by a script before the kit starts is kept, and the events of a group are heard once
- **Slides: Replace looks again before it writes.** After a change or an undo with the search open, it wrote over other words
- **Sheets: `FIND`, `SEARCH` and `REPLACE` count characters** as `LEN` and `MID` do: an emoji counted for two, and could be cut in half
- **Event calendar: an event partly out of the hours shown keeps its hours** when it is taken to another day: it was moved inside them, or past midnight
- **Time picker: the panel stays open** when the app sorts or rounds what was just picked
- **Date reel: a date from long ago, or far ahead, is kept.** Without a `min` or a `max`, it became 30 days ago, or a year from now
- **Preloader: with no script to take it away, it goes by itself** after 8 seconds. A page whose script had failed stayed behind it
- **Editor: Ctrl+A selects the document.** In Chrome it selected nothing and left the caret between the page and its header: what was typed or pasted next was written outside the document. The browser's own “Select all”, a press on a header or a footer, and the editor entered with Tab did the same. Typing, cutting, pasting or deleting over the whole document now replaces it, its headers and footers kept, and one Ctrl+Z after another gives it back
- **Floating window, in Laravel: one kept while closed** (`destroyOnClose: false`), opened again, takes the size and the options that opening gives
- **Kanban: a `null` among the cards** stopped the board; it is no card
- **Dropzone: its label says it is required** in a `field` that is, as in React and Vue
- **File uploads: the size limit cannot be passed any more.** A file sent in pieces could say it was small and be larger: the pieces are weighed as they come, and one over the limit is refused and taken away. So is a file whose type is not allowed, which stayed on the disk
- **Modal, dialog, sideover, spotlight, gallery: the page scrolls again once they are all closed**, whatever order they are closed in, in Laravel, React, Vue and HTML. Two sideovers closed in the order they were opened left the page stuck
- **Context menu and hover card: over a modal**, in the four versions. They opened behind it
- **Words left in English**: 93 of them, in the event calendar, the flow, the emoji picker, the signature pad, the wizard, the table, the number field, the tree, the phone input… They are in `lang/` in English and in French: if you published the kit's translations, publish them again
- **Easier to read**: a badge, a button and a wizard's step in yellow, amber or lime have dark words where white ones could hardly be read, and the muted grey of the texts is a little stronger, in light and in dark
- **Editor in dark mode: words on a light fill are dark**, in a table's cell and under a highlight. They were white on it
- **Editor: it starts faster**, with a large toolbar above all: it asked the page for the selection once for every button
- **Breadcrumbs, navbar and navlist: one Tab stop for an entry with a badge.** The badge was a button inside the link. `<neura::badge as="span">` draws one that is not pressed, in React and Vue too
- **On a phone**: the presets of a `calendar`, the cards of a horizontal `radio.group` go to the next line, a `box` with a width and a filter's chip stay in the page. They ran off its edge
- **Event calendar: the days the clocks change** have all their hours. That week, an event dragged or stretched took one hour more or less, or went the wrong way; an event written at 02:30 is shown at 02:30, and an hour pressed is the hour told
- **Event calendar: with `views` changed, in React and Vue, it stays drawn**, on the first view offered. It was empty when the one shown was taken away
- **Event calendar: the small month beside it follows** the day the calendar goes to
- **Rule builder: the field of a rule's value has a name**, its rule's. A date had none
- **Modal, dialog, sideover: Tab stays in the one that is open, in Laravel, React, Vue and HTML.** It went on through the page behind, hidden from sight. The focus goes in as it opens, and back to what opened it once it is closed; Escape is for the one in front alone, a question asked over a modal included. A menu or a select drawn out of its modal is reached all the same
- **Modal, dialog, sideover: a screen reader says which one opened**, by its header's title, else by its first heading. Without either, give it an `aria-label`. The name stays after Livewire answers
- **Dropdown: used with the keyboard alone, in Laravel, React, Vue and HTML.** Tab stopped twice, at the button and at the element around it: it stops once, at the button you gave, which tells a screen reader that it opens a menu and whether it is open. The arrows go from the button into the menu, one drawn in the body (`portal`) included. Enter and Space press an item: on a plain row, the default, they did nothing. An item that is a form is one stop too, its button. If you published `dropdown/index` or `dropdown/item`, publish them again
- **A label names the field beside it.** In a `field`, a `label` without `for` was read by nobody: the input, the select, the switch or the editor next to it now has its name, unless you gave it one
- **Controls that had no name have one**, in the four versions: the clear button of a field, the picker of a color and its search, a tag's cross, a rule's remove button, the boxes that tick the rows of a table, the theme switcher, the steps of a wizard, the cells of `sheets`. A `switch` takes your `aria-label` and `aria-labelledby`
  - **Checkbox**: `controlLabel` names a box that shows no label
- **Livewire: what a script had drawn went away at the next answer.** The fill of the chosen days of a `calendar` (white figures on white were left), the wheels of `date-reel`, the arrows of `flow`, the rings of `activity-rings`, the rolling figures of `number-field` and the colored words of `mention-input` stay now. If you published one of these views, publish it again
- **HTML: `data-scroll-to-active` did nothing.** The link of the page being read, marked with `aria-current="page"`, is now brought into view in a long sidebar
- **Layout: the page's own margins apply.** A class such as `p-6` on what is in `layout.main` was dropped for the 8px the layout gives by default. A page that set its own padding there, `padding="none"` on a box included, moves by those 8px
- **HTML: the events of `map` and `network-map` came twice** to a page that listens for them
- **Map: across the antimeridian, land took the colour of the wrong city.** The islands in the east of Fiji went with Nandi, the city furthest to the west, and so did the ends of Russia, New Zealand and Alaska. They now go with the closest one
- **Map: a line cut Fiji and the east of Russia in two** along the antimeridian, where the data cuts them. Their outline is now the coast alone, on every map
- **Map: a wide map of the world stopped at the antimeridian.** It drew what lies across only when its centre was close: the end of Russia was missing, with nothing in its place. All that the map shows is now drawn
- **Map: a small country drew an empty map.** Malta, Singapore, Monaco, Andorra, Mauritius… 62 countries and territories are not in the first outline a map loads: it now looks for them in the next one. A country that would be a dot is drawn closer, up to zoom 12, unless you give `maxZoom`, and an island state such as the Maldives with the islands around
- **Map: the loading mark went on turning** when the data was already in the page's memory
- **Event calendar: the hours open at `scrollTo`** when the week or the day is chosen from another view: they stayed at midnight
- **A component waits for its script on a slow connection.** Those whose element carries a `wire:key` (rating, select, slider…) started without it when it took more than 0.8 s, and wrote errors in the console before they were drawn again
- **Table: a status finds its colour by its value**, then by its label, in Blade and in the JSON of `TableData`. With a `format()`, the JSON looked for the label alone, and the dot stayed grey in React and Vue
- **Table: a page past the last one says “0 of 40”**, no longer “– of 40”
- **Flow: a short connection could not be chosen**, its two ends could not be held, and the dots of the background were not drawn
- **Flow: connections are drawn again about ten times faster** on a heavy page
- **Flow: a saved diagram brings no style of its own.** A colour such as `red;position:fixed` wrote whatever it liked in the step's style, and so did a place, a size or the saved view. A colour that carries more than a colour is left out; the rest is read as numbers
- **Select: the focus stays with the field** when an option is clicked as soon as it is pointed at. It went to the closed list, and Escape no longer closed the menu around it
- **Label: with `for`, a real `<label>`.** It was a `<div>` that ignored it: a click on the text did not go to the field, and screen readers read the field without its name. Give the field an `id`, and the label the same in `for` (`htmlFor` in React)
- **Grid: its columns are in every stylesheet.** The view put its class names together from its props (`lg:grid-cols-{$lg}`), which Tailwind cannot see: a grid stayed on one column unless the app wrote the same classes somewhere, and `neura-kit.css` missed most of them. They are written out in full now, in Blade as in React and Vue
- **Box, stack and grid: a class wins over the prop it answers to.** `w-10` or `absolute` on a box or a stack, `gap-3` or `items-baseline` on a grid lost to the default: they did nothing
- **Grid and col: `2xl` works.** It was read from the attributes it had just been taken out of. In React and Vue it is `xxl`
- **Grid: a list of tracks works** (`cols="200px 1fr"`, `"[200px_1fr]"`, `"repeat(3, 1fr)"`), and so does a grid of more than 12 columns with `:responsive="false"`: they go in the element's style
- **Col: it sits where it is told.** `row-span` never applied, `start` and `end` stopped applying from 640px, and in React and Vue nothing did. In Blade its place came from a script, so it moved once the page was drawn and was lost when Livewire updated it: the view writes it now. With `:responsive="false"`, the span applies on a phone too
- **Alerts: `:icon="false"` draws no icon** nor the space it took
- **Modals and sideovers: one can delete what it shows.** Their manager kept the model a component was opened with (`->with('user', $user)`), so once that model was deleted, nothing opened any more until the page was loaded again (404). It keeps the model's key
- **Context menu: an item with `href` is a link**, in the four versions: it was a button with an `href`, which leads nowhere. `target` and `rel` work with it; a disabled item stays a button
- **HTML: `data-on-open` and `data-on-close` call the function they name**, on a modal, a sideover, a command palette: they never did. `addEventListener('close', …)` worked
- **HTML: a page may empty an element that holds a layout.** Taking away a component with no element of its own around it (`innerHTML`, htmx, Turbo) threw “Cannot read properties of null (reading 'nextSibling')”, and those taken away with it were never let go
- **Tags input: `sort-tags` with `wire:model`**: a tag that had to be sorted into place was shown and never reached the Livewire property
- **Tags input: it no longer calls the server as the page loads**, to give Livewire the tags it had just read from it
- **Editor: two editors without a `name` on a page** had the same ids: the “Link”, “Alt text” and “Change the date” labels of the second led to the fields of the first
- **Checkbox: two boxes with the same label on a page** had the same id, so a screen reader took the second one's name from the first. Each has its own now, the same at each render; so has the description of a card, in React and Vue too
- **Modal, dialog and the dialog manager** tell a screen reader that a window opened: `role="dialog"` (`alertdialog` for the manager's) and `aria-modal`, as in React and Vue
- **Wizard: the panel past the last step** was read "Step 4 of 3", in every version: its label alone is read now
- **Checkbox cards: each is described by its own text.** Two cards with the same label and different descriptions had the same id, so a screen reader read the first one's twice; and a card without a description pointed to one
- **Kanban: the focus follows a card moved by its buttons** in Blade, as it does in React and Vue: it was lost, so a card could not be moved twice from the keyboard without starting over
- **Color picker: a hex can be typed.** `#1a2` was written out at once as `#11AA22`, so `#1a2b3c` could not be entered; with `wire:model`, `value` or `v-model`, the first key even emptied the field, in React and Vue too
- **Color, emoji and phone fields: `x-model` works**: it is read at first and followed, and the app can empty the field. A color picker that is disabled shows its value; a form sent untouched posts it; each change is told once, not twice
- **Emoji picker: Escape shuts it from anywhere in it**, without shutting the modal around, and the focus goes back to the button. `for` a field with no caret (an email) works
- **Phone input: `+1` keeps the country picked** (it always became Canada), and `placeholder` shows
- **Dropzone: a form posts the files it shows.** After a file was removed, or sent again, it still posted what it held before. The rows open and fold away, and the size limit is said as given (`1.5MB`, not `2MB`)
- **File manager: files dropped on a row, a card or a folder of the panel are taken**; they were ignored, and the overlay stayed. By touch, Move shows its folders. The box that ticks everything shows its half state, and `:uploadable="false"` takes no file
- **Table: a link never runs a script** (`javascript:`, `data:`), in a cell or in a row's action. The links of `email()` and `phone()` columns lead to `mailto:` and `tel:`
- **Table: `confirm`, `enabled` and `hoverable` do what they say** on a row's action and on the table: they were ignored
- **Table: a dragged width stays in its column and its table.** The cells of the next column took it, in every table of the page; letting the edge go also sorted the column
- **Table: it is worked from the keyboard.** Headers sort and cells open with Enter and Space, a cell takes the focus back when its field shuts, and Escape in a cell no longer shuts the modal around
- **Table: a date cell opens on its day** when its value has a time, the search has its clear button, the page's box follows the page shown, “every row” ends with a search, a filter or a refresh, and an open field follows its row when the rows are sorted
- **Command palette: the field has the focus as it opens**, and gives it back as it shuts. Escape shuts the palette and not the modal under it, the highlighted command is scrolled into view, and the spotlight's own keys work again once the palette was used
- **Command palette: `href`, `navigate`, `synonyms` and `wireClick` work**: the view dropped them. `wireClick` takes a call too (`remove(3)`), and the palette takes a `class` and an `id`
- **Filters: the focus stays in the bar** from one step to the next, Escape shuts the menu and not the modal around it, text being typed in a filter is no longer replaced by the model's, and accents typed with a composition are not taken as answers
- **Image gallery: a picture opened just after another was shut is shown**: the viewer came up empty. Its buttons work with `keyboardNavigation` off
- **Wizard: `:stepProperty="false"` works.** Each part held its own step, so Next moved nothing else. With a server, a second click on Next while it answers is dropped: it went two steps. The focus follows a button that goes away
- **Chart: no data (`[]`) is an empty chart, and a figure may be text** (`"12.50"`, a decimal column): both stopped its script. Its `class` and `style` apply, and `update()` keeps what the type sets
- **Map: a null value, color or position is nothing**: it read 0, put a marker at 0, 0, or stopped the script. Enter and Space work on markers and cities, new values leave the open popup alone, and a `style` no longer takes the height away
- **Modals and sideovers: a width given alone applies** (`->maxWidth('sm')`, `->width('lg')`)
- **Preloader: shown again by the page, it stays**, and is not taken away by the timer of the first time
- **Composer: text set by the app refits the field**, and Enter sends what the field holds
- **Signature pad: taken away while it is being wiped, it no longer tells the app an empty signature**
- **Orb: with reduced motion, it follows a change of theme**
- **Select: with a search and several choices, the keys walk only what the search shows** after a pick: Enter could take a hidden option. The chosen option is scrolled into view, the focus comes back to the button, Escape shuts the list and not the modal around it, a press on its icons opens it, and a disabled one can no longer be emptied
- **Autocomplete: it follows the app's value and its options** when they change; coming back to the field at once no longer empties it
- **Tags input: a suggestion taken with the mouse adds itself alone** (what was being typed was added too), a paste that ends in a comma makes a tag of each part, and a tag dropped where it was no longer stays faded
- **Editor: a list started at the end of a document** was not saved while it was empty
- **Editor: a JSON document is posted as it is.** Given from the start, it was written twice over in the form's field, and `null` for none
- **Editor: “Fit” fits the page, and the zoom keeps the page's sizes**; renaming a version is told to the app (`editor-version`), the ruler follows the paper at once, and nothing stays listening on the page once the editor is gone
- **Event calendar: with Livewire, it follows new events**, as its documentation says: it read them once
- **Event calendar: `10:30Z` is half past ten**, not ten; two events with the same `id` are both drawn (none was); an event that ends at midnight stays on its day; and the headings line up with the hours
- **Time picker: an `x-model` may be named `time` or `value`** without being taken for the picker's own. A start cannot pass its end, and Escape gives the focus back to the field
- **Calendar: its arrows, Today and Reset say when they are disabled**
- **Flow: once off the page, it no longer takes its keys.** After a `wire:navigate`, Delete and Ctrl+A still worked on the diagram of the page before
- **Flow: each diagram of a page remembers its own zoom**, the lines stay in place under a hovered node, the map follows the size of the frame, a diagram only to look at shows no connector, and a `style` no longer takes the height away
- **Livewire no longer replaces a field at each of its answers.** Fourteen views gave an element a new random `id` at each render: number field, mention input, signature pad, dropzone, file manager, command palette, filters, chart, flow, sparkline, switch, radio group, navigation group and the pull-cord. Livewire took each for another element, so with `wire:model.live` the letters typed while it answered were lost, with the focus. `neura_id()` gives your own views the same
- **A list with a gap in its keys is drawn as a list.** After `unset($items[0])` or `collect($items)->filter()`, PHP hands an object to the page: tags read `[object Object]`, a select of several lost what was chosen at the next pick, and the filters, the event calendar, the kanban, the tree, the file manager, the flow and the image gallery stopped
- **Kanban: the board follows the app's columns**, shows its empty state without a `columns`, and tells the app of a change only when there is one. A drag given up leaves nothing faded, a clickable card opens with Enter, and an action's documented attributes work
- **Checkbox and radio: they follow a value the app changes later**, and send nothing as the page loads
- **Tabs: their values may be numbers.** Accordion: its triggers no longer submit the form around them, and a disabled item stays shut
- **Input: `prefix` and `suffix` may be text**, `invalid` is told to screen readers, and the clear button leaves a disabled or read-only field alone. A copy that failed says so
- **Textarea: a text set by the app refits it**, and `x-model="name"` reaches the app
- **One-time code: it follows a code the app sets**, and its boxes say how many they are
- **Button: `:disabled="false"` no longer tells screen readers it is disabled**
- **Dropdown, submenu, context menu: the focus stays where it went**, a submenu shuts from the keyboard, and a disabled one never opens
- **Tree: a folder dropped in one of its own branches is refused**: it left the tree with all it held. `only-folders` keeps the files, code and plain files have their icon, and a given `id` is kept
- **JSON viewer: `{}` stays an object** and not a list, a key may hold a dot, and its buttons work with Enter and Space
- **Time dial: a form posts the time shown**, not the first one. Split button: Escape shuts its menu, or what is around it once it is shut
- **Timeline and theme switcher: their `class` and attributes are kept.** Layout header: `brand` and `actions` may be text. Popover: `match-width` measures the button each time it opens
- **Modals and sideovers opened from code: closing one of several shows the one under it.** A modal's header button closed them all, and the first came back with the next one closed; `skipPrevious…` and `destroyOnClose` left an empty dialog or brought one back; closing one and opening another at once left the new one empty
- **Sideovers opened from code: the page is no longer left pushed aside** when another opens while it slides back; the page stays still under several, and gets its own margin back
- **Modals and sideovers opened from code: the focus goes back to what opened them**, and stays where it was in the one under. The app's own scroll lock and `inert` are given back
- **Radio: it is worked from the keyboard.** Its inputs were `hidden`, so Tab went past the group. Tab reaches it now, the arrows choose within it (past a disabled item, around its ends, and never in another group of the same name), and a ring shows where the focus is, in the four looks. A click with the mouse shows none
- **Progress: `aria-label` and `aria-labelledby` name the bar.** They were on the element around it, which has no role; without them, its `label` names it. In dark mode its track shows on a surface, and the Blade view no longer writes a `<style>` for every bar: the rules are in the kit's CSS
- **Blade: a part takes `size`, `variant` and the like from its own component only.** In a `container` with a `size`, a select was 56px tall and a checkbox 28px; in a card with a `variant`, tabs and radios took it. What a group, a navlist or a select is given still reaches its own items. If you published the views of `accordion`, `checkbox` or `otp`, publish them again
- **Dropzone: with `required`, its label has its asterisk** in Blade, and so has a `<neura::label required>` alone
- **Textarea: `value` and the slot give it its first text** in Blade; both were lost
- **Link: no space inside it nor after it** in Blade. "privacy policy ." was underlined one space too far
- **One-time code: the separator is a short line** again, in every version: it took the whole width it could
- **Vue: `:badge="null"` draws no badge** on a navbar item, a breadcrumb and an avatar. It showed one that said "null"
- **HTML: the rows of `choice` with a switch and a description** are as tall as in Blade
- **Sparkline: a class that changes its display works** (`hidden sm:block`), in Blade, React and Vue
- **Select: its button has a name.** `id`, `aria-label` and `aria-labelledby` were on the element around it: they are on the button, so a `<label for>` reaches it, and `label` names it otherwise (in React and Vue too, where the prop is new). What is chosen is read as its description. If a script or a style of yours finds a select by its `id`, it now finds the button

## [4.0.0-beta.2] - 2026-12-24

Coming from 3.x, read [Upgrading from 3.x](#upgrading-from-3x) under 4.0.0-beta.1.

### Added
- **`network-map`**: who knows whom. The `team` stands in the middle, the `groups` (companies, clubs, classes) around it with their people, and a curved line goes from each teammate to everyone they are in touch with; the ring around a person is the strength of the relationship. Hovering, focusing or pressing someone lights who they are tied to, and pressing a group shows it alone, with its people and the teammates who know them. It pans, zooms (by its buttons, a list, Ctrl and the wheel, or two fingers), is worked from the keyboard, and fits a phone. Whoever has no picture gets a gradient of their own, always the same for the same name. The same drawing in Blade, React (`NetworkMap`), Vue and HTML (`class="network-map"`), with no dependency
- **Layout: a way to the menu on a phone for `with-sidebar-only`**: the layout had none, so a page without its own button could not open its sidebar. A bar above the page holds it, and hides when the page has a header or a toggle in its main pane
- **Layout header: the fold's button**: in a layout that folds, the header holds it from 768px when the sidebar has no brand row to do so. `with-sidebar-header` had no way to fold on a desktop, nor to unfold on a tablet with a mouse
- **Brand: the first letter of its name in the folded sidebar**, when it has no logo: the rail was empty there
- **Layout: Escape shuts the drawer** and hands the focus back to its button, and the toggles say whether they are open (`aria-expanded`)

### Changed
- **Layout: only a fold made on a desktop is remembered.** Opening a page on a tablet, or narrowing the window, used to write over the visitor's choice. A tablet opens folded, and unfolding it lasts for that page
- **Layout: a layout that is not `collapsable` no longer reads or writes `localStorage`**, nor shows a fold button that did nothing
- **Brand: its name is lighter**, `font-medium` with the headings' letter spacing: at `font-semibold` with none it looked heavier than the titles and the menu beside it
- **Brand: its text is `text-fg`**, as everything else, and follows the layout's theme: it was black on the dark sidebar of `theme="contrast"`
- **Brand: a logo beside a name has an empty `alt`** unless it is given one (it was read as “ Logo”); alone and without one, it is “Logo”

### Fixed
- **Layout: the phone's menu button did nothing in `with-sidebar-header` without `collapsable`**: the layout had no state at all
- **Layout header: no menu button without a sidebar**: `without-sidebar` showed one that opened nothing
- **Sidebar: a finger on a link folded or unfolded it** on a tablet or a touch desktop. Only its empty room does now
- **Sidebar: the folded rail could not be unfolded with the keyboard**, and the fold's button is no longer only for a pointer that hovers
- **Sidebar: the links of a shut drawer were still reached with Tab**
- **Brand and navlist: only the sidebar folds.** A brand in the header lost its name, and a `neura::navlist` in the page its labels, when the sidebar folded
- **Brand: it no longer takes the `name`, `href` or `align` of the component around it**
- **Layout: a tablet drew the sidebar open, then folded it**: it is folded from the first paint

## [4.0.0-beta.1] - 2026-12-23
### Upgrading from 3.x
- **The Laravel package moved to `packages/laravel`**: run `php artisan neura-kit:install`, which corrects the addresses in `vite.config.js`, `resources/css/app.css` and `resources/js/app.js`. By hand, and in any other file: `vendor/neura-ui/neura-kit/resources/…` is now `vendor/neura-ui/neura-kit/packages/laravel/resources/…`, and `…/neura-kit/src/…` is `…/neura-kit/packages/laravel/src/…`. PHP classes, components, config and Artisan commands keep their names
- **If you use Livewire with the kit, require it yourself**: `composer require livewire/livewire`. Nothing else changes for a Blade or Livewire app: `<neura::…>` renders the same markup as in 3.2.3, and the Livewire parts work as before once Livewire is installed
- **If your app uses the kit without Livewire**, start Alpine in `resources/js/app.js` with the plugins the kit's views use: `npm install alpinejs @alpinejs/anchor @alpinejs/collapse @alpinejs/focus @alpinejs/intersect @alpinejs/persist`, then `import Alpine from '../../vendor/neura-ui/neura-kit/packages/laravel/resources/js/alpine.ts'` and `Alpine.start()` (README, quick start step 3)
- **Build your assets again**: the thinking state, web search and to-do list views now hand their data to their scripts in the root's `data-live` (see Fixed), which only the 4.0 scripts read: with scripts built from 3.x, those widgets show nothing until `npm run build` (or the dev server) picks up the kit's new scripts and styles. The mention input's view reads `kind`, `onBlur` and `hover` from the 4.0 script (see Fixed): with a script built from 3.x, its list has no heading, initials or `#`, and the browser console reports Alpine errors
- **If an editor's `header` or `footer` holds more than text and pictures**: `<style>`, forms, frames and any Alpine or Livewire attribute (`x-…`, `@…`, `:…`, `wire:…`) are now taken out of it (see Security). In a `mode="json"` document, a link to anything but `http`, `https`, `mailto`, `tel` or a relative address loses its address, as it already did in HTML
- **If you published the `select` views**, publish all of them again: `option`, `options` and `trigger` now call `optionId()`, which `index` holds
- **If your app read the kit's toasts from `session('notify')`**, read `app(\Neura\Kit\Services\ToastService::class)->pending()` instead (see Changed)

### Removed
- **Livewire is no longer a dependency**: `livewire/livewire` moved from `require` to `suggest`, so a Blade, Inertia, React or Vue app does not install it. These parts need it: the `Table` component, `ModalComponent` and `SideoverComponent`, the modal, sideover and spotlight managers (`@neuraKit` renders them only when Livewire is installed), the chunked uploads of `WithDropzone`, and the props that bind to a Livewire property (`wire:model`, `entangle`, a modal's `name`, a wizard's `step-property`). An app that got Livewire through the kit must now require it

### Added
- **One font service for every component**: a preset (`neura`, `system`, `inter`, `geist`, `source`, `manrope`, `jakarta`, `editorial`) or your own families for the text, the headings, the code and the serif, one scale for every size, the weights, the spacing and the OpenType features. Set it in `vite.config.js` (`neuraKit({ typography: { preset: 'geist', load: 'files' } })`), in `config/neura-kit.php` with `@neuraFonts` in the `<head>`, for one request with the `NeuraFont` facade, or in the page with `NeuraKit.fonts.use('geist')`; without Laravel, in `neuraKitTheme({ typography })` or with `<Fonts>` in React and Vue. `load: 'files'` puts the variable fonts in the app's own build, with their first files asked for early and a stand-in of the same width, so that the text does not jump. Without a setting, nothing is loaded and nothing looks different
- **Four text sizes between Tailwind's**: `text-micro` (10px), `text-mini` (11px), `text-ui` (13px) and `text-lead` (15px), with `font-heading` and `tracking-heading` for titles. The components name these in place of sizes written by hand, so that a setting reaches all of them, the text of the charts and the map included
- **The kit's script runs without Livewire**: the Vite plugin loads a runtime that waits for no Livewire when `vendor/livewire/livewire` is absent (`neuraKit({ livewire })` overrides it), and the app starts Alpine in `resources/js/app.js`, after the kit. `resources/js/alpine.ts` gives it Alpine with the plugins the views use (anchor, collapse, focus, intersect, persist), and `neura-kit:install-deps` installs them. The browser console says when nothing starts Alpine on a page that needs it, or when Alpine started before the kit
- **Plain HTML pages**: `@neura-kit/html` is one script, `<script defer src>` or an ES module that loads the heavier features when the markup uses them. It brings Alpine with its plugins, the kit's runtime and the strings in English and French (by `<html lang>`, with no request), adds the toast region and the dialog manager to a page that has none, and starts Alpine. `snippets/` holds what the Blade tags render, kept current by a test, and `demo.html` shows them. With `@neura-kit/theme`'s stylesheet, no build, Laravel or Livewire is needed
- **Short classes for HTML**: `class="btn-primary"` is the whole button, in light and dark with its states, and so for 602 classes: `badge-success-soft`, `card`, `input`, `alert-info`, `switch`, `navlist`… They are written from the kit's own class tables, in a stylesheet of their own (`@neura-kit/theme/html.css`, or `classes.css` in a Tailwind build), so nothing changes for an app that loads `neura-kit.css`. `icons.css` has the icons as classes (`<i class="icon-check"></i>`). The components that need a script keep their full markup
- **The interactive components by one class, in HTML**: `<input class="date-picker" name="start">`, `<div class="tabs tabs-pills">`, `<div class="kanban">` with its cards in JSON. The script of `@neura-kit/html` finds the class, draws the component with the markup of its Blade view and brings it to life, in what is added to the page later too, and loads its code only when a page has one. Options are classes or `data-` attributes, `data-on-change="fn"` names a function of the page, `data-open` and `data-close` open and close by id, a form sends the values, and `NeuraKit.get('id')` gives a script the value, `open()`, `set()` and `on()`. `data-neura="off"` leaves an element alone
- **React and Vue components**: `@neura-kit/react` (React 18 and 19) and `@neura-kit/vue` (Vue 3.5 and later) port `Button`, `Spinner`, `Slider`, `Modal` (with `ModalHeader`, `ModalBody` and `ModalFooter`) and `Dialog` with the markup and classes of their Blade views. They also bring toasts and confirm, alert and prompt dialogs from code (`useToast()`, `useDialog()`) and the kit's config and strings (`NeuraKitProvider`). They need no Laravel. They also port the views with no Alpine behind them: `Badge`, `Heading`, `Text`, `Description`, `Kbd`, `Link`, `Field`, `Label` (with the asterisk of a required field), `Fieldset`, `Card`, `Container`, `Section`, `Divider`, `Separator` and `Spacer`, then `Alert`, `Callout` (with its heading, text and link), `ErrorMessage` (`<neura::error>`), `EmptyState`, `Skeleton`, `Progress`, `Avatar` (initials and `auto` colour picked as Blade picks them), `AvatarGroup`, `IconStack`, `Navbar` and `NavbarItem`, then `Box`, `Stack`, `Grid`, `Col`, `Form`, `Brand`, `Bars`, `Sparkline`, `FileDiff`, `ImageGeneration` and `ContributionGraph`, their numbers and dates written as PHP writes them. `Tooltip` and `Breadcrumbs` (with `BreadcrumbsItem`) come with their behaviour: the tooltip's delay and skip window, the trail's folding into "…", its menus and its responsive layouts, placed as `x-anchor` places them (both packages now depend on `@floating-ui/dom`). So do the floating panels: `HoverCard` (with `HoverCardHeader`, `HoverCardStats`, `HoverCardStat` and `HoverCardFooter`), whose card goes to the body as Blade teleports it, `Popup`, and `Popover` (with `PopoverTrigger` and `PopoverOverlay`), opened on a click, a hover or, as a tooltip, a focus. So do the menus: `Dropdown` (with `DropdownItem`, `DropdownGroup`, `DropdownSeparator` and `DropdownSubmenu`) and `ContextMenu` (with `ContextMenuItem`, `ContextMenuGroup` and `ContextMenuSeparator`), with Blade's keys and delays and one context menu open at a time. So do the fields: `Input`, with its prefix, suffix and icons and its clear, copy and reveal buttons, and `Textarea`, as tall as its text; they take `value` and `onChange` or `v-model` as a plain field does. So do the choices: `Checkbox` (alone or in a `CheckboxGroup`, as a box, a pill or a card), `RadioGroup` with `RadioItem` and `Switch`, controlled or not, with `onChange` or `v-model`; So do `Accordion` (with `AccordionItem`, `AccordionTrigger` and `AccordionContent`), whose panels slide as x-collapse slides them, `Tabs` (with `TabsList`, `TabsTrigger` and `TabsContent`), whose indicator glides to the chosen tab, with `defaultTab`, `value` and `onChange` or `v-model`, and `Timeline` with `TimelineItem`; their trigger does not submit a form and a disabled item does nothing (Blade's trigger submits the form it is in, and a click on a disabled item shuts the open one). So do `Rating`, which keeps its note to its step as the Alpine one does, previews it under the pointer, takes the keys and draws any note read-only, and `Otp` (with `OtpInput` and `OtpSeparator`), a box per character; a form gets the whole code from one hidden input (Blade names every box, which sends one character), and each box is named "Digit 2 of 6" (Blade's say "of undefined"). So does `Navlist` (with `NavlistItem`, `NavlistGroup`, `NavlistLabel` and `NavlistSeparator`): an item finds the current page as Laravel's `url()` and `url()->current()` do, from `currentUrl` on the server or the page's address once mounted, a group folds as x-collapse folds it, and in a collapsed sidebar an icon shows its label in a tooltip that goes with its item (Blade's stays in the page); the badge is out of the tab order (Blade's is one more tab stop, in the link); a group's look does not replace the list's on its items, and `navlist.size` in the config reaches them (Blade's `@aware` loses both). So does the app shell: `Layout` (with `LayoutHeader` and `LayoutMain`) and `Sidebar` (with `SidebarBrand`, `SidebarToggle` and `SidebarPush`), whose sidebar folds to a rail on a desktop, remembered under the key Blade's pages use, starts folded on a tablet and is a drawer on a phone; on the server the layout writes the view's script, so a served page shows the remembered rail from its first paint, and hydrates without a warning. The header layout opens its drawer on a phone even when it does not fold (Blade's never opens), a sidebar that does not fold does not fold the layout on a touch screen, the rail's tooltips stay away from an open sidebar, and the header's `brand` and `actions` may be text (Blade's crash). So do the action buttons: `ActionButton`, `SplitButton` (with `SplitButtonItem`) and `ConfirmMorph`, whose label morphs letter by letter and whose width springs as the views' scripts do; the views' Livewire methods are callbacks (`onAction`, an action's `onSelect`, `onConfirm`, `onUndo`), a promise holds them pending; a rejection takes the action button and the split button back to rest with the views' `action-error` event, and shows the confirm morph's error and `Retry`. The letters kept slide with the spring (Blade's slide starts two frames late), after a swap the split button's main half runs the action swapped in (Blade's runs its own method), and Escape on a shut split button reaches the page (Blade's swallows it). Their defaults come from the provider's config, as Blade reads `config/neura-kit.php`. So do the button groups: `ExpandingButtonGroup` (with `ExpandingButtonGroupItem`), whose items open their label under the pointer or the focus and show their `doneLabel` once their `onSelect` is done, and `ButtonGroup` (with `ButtonGroupItem` and `ButtonGroupAction`), whose highlight follows the pointer and the focus, whose items confirm, roll a number or morph a text, whose labels fold when room runs out, and whose menu opens in the body; a counter's `content` is its value when drawn and when it changes. A second item done in the expanding group puts the first back at rest (Blade's stays done), and the counters do not remember their value once off the page (Blade's script does). The AI widgets: `ThinkingState`, a shimmering label or its `reasoning` steps shown one by one and folded under "Thought for Ns"; `WebSearch`, its sources pending, loading or done; `TodoList`, its items pending, active or done with a count. Data that changes after the first drawing reaches the views' scripts' `sync()`: the props that changed and, with a new list, the ones that place it (`done`, `revealed`, `current`), as a new render of the Blade view does; `onDone` and the `web-search-done` or `todo-list-done` event come once. The data widgets: `JsonViewer`, a JSON value (or JSON text) as a tree to search, page, copy and walk with the keys, whose new `data` keeps the branches the user opened; `ActivityRings`, up to four goals as rings of ticks, drawn as the view's script draws them, with a legend and the days (`onDayChange`, `onFocusChange`, and the views' events); `Tree`, folders and files to open, select and drag before, after or into a folder (`onSelect`, `onMove`, and the `tree:select` and `tree:move` events). The JSON viewer draws a key with a `.` beside the key whose path it repeats (Blade's draws one of them), lets Enter and Space press its buttons (Blade's shut the selected row instead) and keeps a JSON text's `{}` an object; a goal pointed at dims the other rings too (Blade's rings dim only while they move); the tree draws the code and plain file icons (Blade draws only the image one), refuses to drop a folder into its own branch (Blade loses it), keeps a folder's files when moved with `onlyFolders`, tells the app of a drop once and keeps an `id` given; new `metrics`, `days` and `items` reach the rings and the tree, where Blade takes them once. The form widgets: `NumberField`, a number to step (held, its buttons repeat), type, or scrub from its label, its digits rolling, kept to `min` and `max`, with a moment's hint at a limit; `TimeDial`, UTC minutes on a 24 hour face to drag or step, up to five cities with their time and office hours, "Find overlap" and "Reset" (`onHomeChange`, and the views' `time-dial-change` and `time-dial-home` events); `value` and `onChange` or `v-model`. The app's value is kept to the field's limits and decimals (Blade does this for Livewire only), the app hears the user's changes and not its own value back, the dial's value reaches the app when it changes (the event still goes out each time) and the dial's hidden input holds the app's value too; new limits, steps, cities and hours reach both, where Blade reads them once. The rule builder: `RuleBuilder`, WHEN's rules and groups joined by "and" or "or", with text, number, date, choice and free list values, and THEN's actions if they hold and if they do not, reordered by drag (`value` and `onChange` or `v-model`, and the view's `rule-builder-changed` event). Each value the app gives is drawn and the app hears each change once, never its own value back, as the view now does; new fields, actions and settings reach it, where Blade reads them once. The date reel: `DateReel`, a wheel of days, hours and minutes, of dates, or of the time, each reel flicked, dragged, scrolled or stepped with the keys and typing, with quick picks and the confirm button (`onConfirm`, and the view's `date-reel-change` and `date-reel-confirm` events); `value` and `onChange` or `v-model`, a local `YYYY-MM-DDTHH:mm` string. As the view now does, with no `today` it counts from the browser's day, and the app's value turns the reels and is not sent back; new settings reach it, the reels keeping their value (in `time` mode its time, on today's day) and their focus, where Blade reads them once. The mention input: `MentionInput`, a textarea as tall as its text where `@` and `#` list people and channels at the caret, chosen with the arrows, Enter, Tab or a press, each one a token tinted in the mirror and taken or stepped over whole (`onSubmit` for the view's Livewire `method`, `onMentionAdd`, and the view's `mention-add` and `mention-submit` events); `value` and `onChange` (with its mentions) or `v-model` and `v-model:mentions`. As the view now does, the app's text keeps the mentions it still reads, at their new places, and is not sent back; mentions that do not read as their token are left out; the list shuts when the user presses outside or leaves the field, lists two people with one `id`, makes an option active only under a moving pointer, and fades out as what it listed. It takes new lists while open, where Blade reads its lists once. The theme switcher: `ThemeSwitcher`, light, dark and system as a dropdown, side by side or one toggle, or a cord hung from the top of the page to pull (`variant` `pullcord`, its rope's settings as the view's), each turning the page over through the kit's View Transition from what was pressed (`animation`), the page's theme being the kit's (`localStorage` `theme`, the `dark` class, `theme-changed`, the system's scheme followed); `useTheme()` reads it, `themeStore()` sets it from code, `useDropdownClose()` (Vue: the `menu` slot's `close`) lets a menu item shut its dropdown. Its props reach its root (Blade drops them), its buttons are named "Activate light theme" and the like from the server on, new cord settings restart the rope, and the page hears `theme-changed` once when it mounts (twice on a Blade page). The orb and the preloader: `Orb`, the kit's thinking orb, dots on a canvas in one of six geometries by `state`, drawn frame for frame as the kit's script draws them (the geometries now in `resources/js/features/media/orb-modes.ts`, which both import), or a CSS orb by `variant`, its nodes placed as the view places them; `Button`'s `loadingIndicator="orb"`; `Preloader`, the page's boot overlay, shown at once and faded out once the page is read, driven by `window.NeuraKitPreloader` as on a Blade page. With motion reduced the orb's one frame is painted again when the page turns dark (Blade's keeps its dark dots on the dark page); once the page has shown the preloader again, the boot's last timer does not hide it, and a `show()` soon after a `hide()` keeps it on the page (Blade's hides it again, and removes it). The signature pad: `SignaturePad`, strokes taken from the pointer (with a pen's pressure) and drawn as the view's script draws them (their geometry now in `resources/js/features/forms/signature-geometry.ts`, which both import), three inks and three nibs picked in its toolbar, undo and redo, clear with its wipe, replay, and PNG and SVG files (`onChange` with the SVG, `onSignatureChange`, and the view's `signature-change` event); `value` or `v-model` fills its hidden field, as the view's `x-modelable` does. A pad taken off the page during its wipe stops there (Blade's still clears and sends its event). The composer: `Composer`, a textarea as tall as its text with the view's header, tools, submit and actions, Enter to send (`onComposerSubmit`, and the view's `composer-submit` event); text the app sets fits it and its hint, and Enter sends what the textarea holds (Blade's x-model leaves them, and Enter sends the empty text). The image gallery: `ImageGallery`, a grid of pictures and a viewer in the body to step through with its buttons, the arrows and the page's events, held as the view's `x-trap.inert.noscroll` holds it (both packages now depend on `focus-trap`, which Alpine's trap is built on); its buttons step with the keys off (Blade's are dead), a viewer shut within 15 ms lets the page go (Blade's trap still comes on) and one opened within 300 ms of a shut or of any Escape on the page keeps its picture (Blade's loses it). The color picker: `ColorPicker`, a field that reads a Tailwind token, a hex or an `rgb()`, its swatch, and a palette to search and pick from; what it holds is a hex (`onChange` or `v-model`, and a hidden input under `name`). A short hex typed stays short (Blade's writes it out as it is typed, so a six-digit hex cannot be typed), a disabled picker shows its value, the hidden input holds the value from the start, a color with no token can be picked, a change is sent once (Blade's twice, its `$wire.set` too), the app's value and its changes are read (Blade's x-model is never read), and its listener on the page goes with it. The phone input: `PhoneInput`, a country picker (flag and dial code, searched, with the keys) beside a number field formatted as it is typed and checked on blur; what it holds is the full number (`onChange` or `v-model`, and a hidden input under `name`). Each key is formatted as it comes (Blade's shows it unformatted for a frame), its `placeholder` shows (Blade's is always the country's example), the app emptying its number empties the field, a number the app gives keeps the country picked when it shares its dial code (Blade's reads +1 as Canada), a search of spaces is no search, and a new search starts its highlight at the top (Blade's keeps it past the list, NaN once it was empty). The autocomplete: `Autocomplete` with `AutocompleteOption`s, a field whose options are filtered after the debounce, walked with the arrows and picked with Enter or the mouse, "no results found" when nothing matches; what it holds is the value picked (`onChange` or `v-model`, and a hidden input under `name`). Its options and the app's value are followed (Blade reads both once), only a pick or a clear reaches the app (Blade's x-model gets what is typed, and the value it read goes back to `$wire`), the focus back within the blur's 250 ms keeps the text and the list, a blur drops the debounce, Escape shuts the list when it found nothing, and the highlight scrolls into view (Blade's never does). The tags input: `TagsInput`, tags made with Enter, a split key, the blur or a paste, checked against their rules with the view's messages, suggested, sorted, removed, cleared and dragged (`onChange` or `v-model`). Sorted tags reach the app (Blade never sends them through `wire:model`), a suggestion clicked adds itself alone (Blade's adds what was typed first), the suggestions follow a tag sent with Enter or a split key, a paste ending in a split key makes a tag of each part, a tag dropped on itself is let go, and each message keeps its 3 s. The time picker: `TimePicker`, a read-only field that opens hour, minute and AM / PM lists under it for a time, a From – To range that keeps its length, or several of either, kept to `min` and `max`, and `TimePickerColumns`, the lists alone (`onSelect`, and the view's `time-selected` event); `value` and `onChange` or `v-model`, 24-hour `HH:mm` times, and hidden inputs under `name` as the view posts them. A slot added and not timed yet is neither sent nor posted (Blade sends it when another row is removed), a range's start stops at its end while it has none (Blade's offers every hour), Add and Remove are announced disabled only when they are (Blade's always say so), Escape in the panel puts the focus back on the field (Blade's drops it on the page), and the app's class reaches the picker (Blade drops it). The calendar: `Calendar`, one to four months of days to pick one, several or a range from, with the mouse or the keys, inside `minDate`, `maxDate` and the days off; its discs glide and its tint follows the pointer as Blade's do; presets, month and year menus, Today and Reset, day labels, events, a `footer` and an `aside`, and a field that takes a date in plain words (`natural`), read by the kit's own parser; `value` and `onChange` or `v-model`, `YYYY-MM-DD` days, and hidden inputs under `name` as the view posts them. The app is not sent its own value back, written as days (Blade sends it). Tests hold both to the Blade output, including what Alpine draws (toast cards, the dialog manager's dialogs). The other components (23 of 112) are Blade only for now
- **A React app takes only the components it imports**: the build of `@neura-kit/react` marks each component as one a bundler may leave out. With Vite, `Button` alone brings 57 KB gzipped (without React), not the whole kit (392 KB)
- **The popup motion in React and Vue**: their menu panels grow out of what opened them and shrink back into it, as on a Blade page — the dropdown and its submenus, the context menu, the split button's and the button group's menus, the hover card, the popover and popup, the breadcrumbs' menus and the mention input's list. The components start the kit's own `menu-morph` script once on the page; tooltips do not grow, and nothing moves with reduced motion. Their panels step as Alpine's `x-show` with `x-transition` does: from hidden, a panel shows a frame after its first classes and takes its second classes the frame after, a view's `$nextTick` waiting for them (the mention input is placed then, not in the frame it shows in, and a task after each keystroke, as the view's `$nextTick` places it). The kit's runtime starts the script the same way (`installMenuMorph()`), with no change on a Blade page
- **The date picker and the recurrence editor in React and Vue**: `DatePicker` (a day, several or a range, with a time, in plain words) and `Recurrence` (an RRULE, with its sentence and next dates), with the markup and motion of their Blade views and the same values as their `x-model`. `@neura-kit/tokens` has `recurrenceSize()`.
- **The select and the command palette in React and Vue**: `Select` (one choice or several, searched, emptied, with `SelectAction` buttons and `SelectPanel`s in its popup) and `Command` (opened with Ctrl or Cmd and K, filtered as it is typed, each command with its own shortcut), with the markup and motion of their Blade views. The select posts what Blade's posts. The palette's field takes the focus as it opens, which Blade's does not.
- **Flow in React and Vue**: `Flow` draws the node diagram of `<neura::flow>` and runs the same script: nodes dragged and linked, the view panned and zoomed, the keys, the toolbar and the map. The diagram is `value` and `onChange` or `v-model`, every event is a callback, and the ref has the methods a Blade page calls.
- **React and Vue, modals, sideovers and the spotlight from code**: `useModalManager()` and `useSideoverManager()` open your components one over another and go back, with the markup and motion of `<neura::modal-manager>` and `<neura::sideover-manager>`; `SideoverHeader`, `SideoverBody` and `SideoverFooter` come with them. `useSpotlight()` opens the command palette of `<neura::spotlight-manager>`: your search, your commands, your AI's answers as they stream.
- **Editor in React and Vue**: `Editor` brings the whole of `<neura::editor>` to both packages, run by the same script: pages with ruler, headers and footers, tables, images, footnotes, search, "/" and "@", comments, suggestions and versions. Uploads, import, export, versions and people to mention are functions the app gives.
- **Chart and map in React and Vue**: `Chart` and `Map` draw what `<neura::chart>` and `<neura::map>` draw, with the same classes. New data is drawn in place, the map's events are callbacks, the refs have the methods a Blade page calls, and the map's datasets can be your own files through the provider's `config.map`.
- **The dropzone and the file manager in React and Vue**: `Dropzone` and `FileManager`, with the markup and motion of their Blade views. An `upload` function sends each file, with its progress and a signal to cancel it, in the place of Livewire's upload; the file manager's `file-manager:*` events are props (React) and emits (Vue). `@neura-kit/tokens` has `dropzoneSize()`, `dropzoneVariant()` and `fileManagerSize()`.
- **The table in React and Vue**: `Table` draws the JSON of `TableData` with the markup of the Livewire table: search, filters, sort, pages, ticked rows and bulk actions, row actions, cells edited in place, columns hidden and resized. It asks for its rows itself (`load`) or lets the app do it (`onRequest`). `Checkbox` takes a `controlLabel`, its name for screen readers when it has no text.
- **The event calendar and the time grid in React and Vue**: `EventCalendar` (a month, a week, a day or a list of events, with a callback for each thing clicked and for the days shown) and `TimeGrid` (slots drawn over a week, with levels, blocked hours, keys and touch, run by the same script as `<neura::time-grid>`), with the markup of their Blade views. `@neura-kit/tokens` has `eventCalendarSize()` and `timeGridSize()`.
- **React and Vue, the kanban and the wizard**: `Kanban` moves cards and columns with the pointer, and cards with their buttons, with the markup and motion of `<neura::kanban>`. `Wizard`, `WizardSteps`, `WizardStep` and `WizardNavigation` go through steps as `<neura::wizard>` does; `onNext` and the others wait for your validation and hand its errors to the step.
- **The filters and the emoji picker in React and Vue**: `Filters` (a bar of filters added, changed and removed, over selects, texts, numbers and tags) and `EmojiPicker` (a field or a button alone, its emojis put at the caret, searched, the recent ones kept), with the markup and motion of their Blade views. The emojis are a file apart that only pages with a picker load.
- **npm packages for apps without Laravel**: `@neura-kit/core` (the slider and toast controllers, the kit's strings in English and French), `@neura-kit/tokens` (class lists and resolvers generated from the PHP packs) and `@neura-kit/theme` (the theme CSS, a compiled stylesheet with every class the components write, and a Vite plugin). They carry this version too and are published separately from the Composer package. They install with npm and with Yarn, Plug'n'Play included
- **Toasts from a controller**: `NeuraKit::toast('Saved')->success()` takes the calls of `$this->toast()` (`content()`, `duration()`, the four types), and `NeuraToast::success('Saved')` works statically. Several toasts survive one request; `<neura::toast>` shows each of them
- **Inertia**: the `neura-kit.inertia` middleware (`Neura\Kit\Middleware\ShareWithInertia`) shares `NeuraKit::props()` as the `neuraKit` page prop, lazily and on partial reloads. React and Vue show its toasts once with `useServerToasts()` or `<ServerToasts>`. Without `inertiajs/inertia-laravel` installed, the middleware does nothing
- **Tables as JSON**: `TableData::make($query, $columns)->fromRequest($request)` returns the columns, the rows (each cell's value and the text Blade prints), the search, filter and sort state and the pagination, from a controller or as an Inertia prop. The packages read it with `tableQuery()` and `nextSort()`. Column types JSON cannot carry (HTML, closures that return markup) are refused with the column's name

### Changed
- **Checkbox and radio cards without the thick left edge**: `variant="cards"` has the same thin border on its four sides, checked or not; a checked card keeps its tint and its border colour. In Blade, React and Vue
- **Menus, popovers and pickers open in 240 ms instead of 580**: the time the motion scale gives panels and menus (`duration-standard`), for the fade and for the growth out of the trigger, in Blade, React and Vue. Closing (180 ms) and tooltips are as they were
- **The kit's toasts flash under `neura-kit.toasts`**: `ToastService` (behind `NeuraToast` and `NeuraKit::toast()`) queues a list there instead of one toast under `notify`, which a second toast used to overwrite. A `notify` flash an app writes itself still shows
- **The `NeuraToast` alias is a facade**: it pointed at `Neura\Kit\Services\ToastService` itself, so `NeuraToast::success()` failed. It is now `Neura\Kit\Facades\NeuraToast`; code that resolved the alias to get the service resolves `ToastService::class`
- **The Livewire table's search, filters and sorting run through `TableQuery`**, shared with `TableData`. A table that overrides `applySearch()`, `applyFilters()`, `applyFilter()` or `applySorting()` keeps its override
- **Button classes come from `ButtonStyles`**, which `@neura-kit/tokens` mirrors; the markup is the same

### Security
- **Editor: no script gets in through a link, a header, a footer or a drop**. A `javascript:` address was kept in a JSON document (`mode="json"`), in the link dialog and, written with a tab or a control character, in HTML: it ran when a reader pressed the link in a read-only editor. The HTML of `header`, `footer`, `first-header` and `first-footer` was put in the page as it was, so an `onerror`, an Alpine attribute (`x-init`, `:title`) or a Livewire one ran as the page opened. Text dragged from another page was put in by the browser as it came, Alpine attributes included. Links now keep `http`, `https`, `mailto`, `tel` and relative addresses only, in JSON as in HTML; headers and footers keep the app's HTML, less scripts, style sheets, frames, forms, handlers, Alpine and Livewire attributes, script addresses and SVG animations; what is dropped is cleaned as a paste is. Build your assets again to get it. What the editor saves still comes from a browser: clean it on the server before you print it outside the editor

### Fixed
- **`neura::checkbox` ignored `checked`**: a box on its own now starts ticked with it, and a form sends the box once ticked. With `wire:model`, `x-model` or in a `checkbox.group`, the model or the group says what is ticked
- **A disabled `neura::checkbox` ticked on a click**: beside its box, on its label, a pill or a card. By itself or by its `checkbox.group`, it hears none now, and a form does not send it
- **`neura::tags-input` sent nothing with a form**: `name`, or the model's, names a field for each tag, `name[]`, none while it is disabled. In React and Vue too
- **The tags input's message had one id on every tags input of a page** (`error-message`), so a field could name another's: each has its own, in Blade, React and Vue
- **`neura::tags-input` never read `x-model`**, and a list given in `:value` broke the page: the tags of the app's `x-model` are drawn and each change is sent back, always as a list; `value` (a list, a collection or one tag) gives the tags at first
- **Editor: the button that ends the editing of a header or a footer could not be seen**, white on the bar's own colour, where an app defines no `--color-primary`. In Laravel, React, Vue and HTML
- **Two `neura::select` on a page gave their options the same ids** (`option-0`…), so `aria-activedescendant` could name the other's option: each select's are its own, and an option the search hides has none
- **The context menu flew in from the top-left corner of the page**: a panel drawn at the end of the page grew out of whatever stood before it there. The context menu grows out of the pointer, and near an edge it is in the window from its first frame. The split button's and the button group's menus, the hover card, the table's relation count and a dropdown with `portal` grow out of their own button. In Blade, React and Vue
- **Two clear buttons in a search field**: Chrome and Safari draw their own in `type="search"`, beside the kit's with `clearable`. Only the kit's is left, in the file manager's search too. In Blade, React and Vue
- **A plain HTML page without `<meta charset="utf-8">` lost the whole kit**: the browser then read the script in another encoding and stopped on it (`Range out of order in character class`). `@neura-kit/html` is now written in ASCII, so it runs whatever the page declares
- **Vue: Heroicons' own components lost their place**: Vue hands a function without props only its class, so an icon given as `:left-icon="MagnifyingGlassIcon"` had no `data-slot` and sat over the field's text. Every icon keeps it, by prop, element or slot
- **React and Vue: Heroicons in a dropdown item, a badge, a field's prefix or the theme switcher had no size**: these icon packages write none, so the icon vanished or filled the row. Where the kit's classes give no size, an icon now takes the one its Blade view writes (20px in a menu, 16 in a badge, 24 in a field), unless it has its own
- **Vue: props that refused what they are for in TypeScript**: `JsonViewer`'s `data`, `ButtonGroupItem`'s `values` and `Autocomplete`'s icons. `Alert` takes `:icon="false"` for no icon, as in React
- **Avatars seen through one another in dark mode**: their colours let what is behind show, so two stacked avatars drew a lighter band where they meet. In `avatar.group` or a row with `-space-x-*`, each is opaque. In Blade, React and Vue
- **`NeuraKit.dialog().onConfirm(fn)` never ran `fn`**, nor `onCancel` its own: the dialog manager only knew the methods of a Livewire component. Both run now, and the dialog waits for the promise `fn` returns. While a confirmation runs, Livewire's included, Escape and the backdrop no longer close the dialog, as its Cancel button already did not
- **`neura::icon` lost Alpine's short forms**: `::class="open && 'rotate-180'"` printed `$class` for its value and dropped the icon's own class, and `@click` broke the page. Both now reach the icon, whatever its set
- **Dropzone, `variant="avatar"`: the remove button was bound to `isDisabled`**, a name its script never had, so Alpine logged an error on every page that draws one
- **A panel's opening ran twice**: its blur ended on `blur(0px)`, then went to `none` in a second transition nobody saw, which kept the browser drawing for as long again
- **`php artisan neura-kit:install` run again no longer adds the plugin twice** to a `vite.config.js` that gives it options (`neuraKit({ … })`)
- **The `NeuraKit` facade had no container binding**: any call through it failed
- **Tabs without `default-tab`, outside a Livewire component**: they failed to render with Livewire installed, and printed a raw `@entangle` without it. They now start on their first tab; inside a Livewire component they still follow its `activeTab`
- **Checkbox group outside a Livewire component or without `wire:model`**: it printed a raw `@entangle` or failed. It now keeps its own checked values; `wire:model` inside a Livewire component binds them as before
- **Editor with `wire:model` outside a Livewire component**: it failed to render, and without Livewire installed it failed on `$attributes->wire()`. Outside a Livewire component it now ignores `wire:model`
- **Accordion item with a `trigger`**: its content was escaped, so HTML in it showed as text. It now renders as markup
- **Textarea `name`**: `<neura::textarea name="notes">` wrote no `name` attribute, so a form did not submit the field. The name now goes on the `<textarea>`. A textarea bound with `wire:model` or `x-model` and no `name` gets none, as before
- **Avatar icon**: an avatar with no image, name or initials, or with an `icon`, printed `<neura::icon …>` as a tag the browser does not know, so it showed empty: an `@if` inside the component tag kept Blade from compiling it. It now draws the icon (`user` by default), hidden from screen readers behind an image as before
- **Navbar item icon size**: the icon's `[:where(&)]:size-5` was escaped twice (`&amp;amp;`), so no CSS matched it and the icon drew at 24px. It now gets its 20px size; an `icon:class` of yours still wins
- **Bar titles**: a bar's `title` escaped its label twice, so a tooltip read `R&amp;D: 2` for `R&D`. It now reads `R&D: 2`
- **Breadcrumb labels**: an item's label from its slot was escaped twice where the trail repeats it (the "…" menu, the link back, the tooltip of a cut label), so `R&D` read `R&amp;D` there. It now reads `R&D`
- **Button group text**: an item whose `content` is text, not a number, showed a space after each letter ("M e d i u m") until the text first changed: white space from the view's loop stood between the letters. The letters now touch from the start
- **To-do list auto-play**: a list given labels (or items without a status) with `auto-play` never played: the view gave every item the status `pending`, and the script plays no list whose items carry one. An item now keeps a status only if it came with one
- **Web search, two sources at one address**: only the last was drawn: the list was keyed by address, and Alpine keeps one element per key. It is keyed by position
- **AI widgets under Livewire**: a Livewire update that changed a thinking state's steps, a web search's sources or a to-do list's items did not reach the widget: the data was in `x-data`, and a changed `x-data` makes Alpine build the component again. With Livewire 3.7 and 3.8.3 the page then stayed as it was; with 3.8.15 and 4 the widget started over, undoing what the user had opened or closed. The views now keep that data in the root's `data-live`, which Livewire rewrites; the widget takes only what changed, so what the user opened or closed stays so, and the done event is sent once. A render that changes a setting left in `x-data` (`auto-play`, `loop`, the delays, `max-height`) still builds the widget again
- **Web search done event**: `web-search-done` named the first query, whatever the page showed. It names the query shown
- **Rule builder, an empty builder**: with no value, "Add rule" was disabled, and a group made by "Add group" could not take a condition, switch "and" and "or" or be removed: Alpine writes `disabled` for a bound expression that reads a missing property (`value.when.locked`), and the nodes the script makes had no `locked`. The view now reads `locked` as true or false
- **Rule builder bound to a model, a new value**: a value the app gave after the first reached the model but not the rows, which kept the first one (the list read a copy taken once), and a group's rows kept theirs. The rows now read the value as it is. The builder no longer sends the app's value back to it, with ids and `locked` filled in, once mounted and after each new value: only the changes the user makes are sent
- **Rule builder menus**: with a menu open, a press on another menu's button shut both, and a second press was needed: the open menu took the press as outside it before it was hidden. It now opens the other menu
- **Rule builder, values alike**: values that read the same, 1 and "1", in a free list or a list of choices, drew one chip or none, and an option list drew one of two such options: they were keyed by their text. Each now has its chip and its option
- **Date reel with no `today`**: the script counted the days from 5 October 2026, so "Today" and "Tomorrow" named the wrong days and the default value was 6 October 2026 at 9:00. It counts from the browser's day
- **Date reel bound to a model**: a value given through `x-model` or `wire:model` reached the model's copy but not the reels, which kept the view's `value` (or tomorrow at 9:00), and the first gesture wrote over the app's value from there. The reels now go to the app's value when mounted and each time it changes, without sending it back; what is not a date leaves them as they are
- **Date reel, a value the reels cannot hold**: a value off the minute step or before `min` or after `max` came back to the app as the nearest value the reels hold, with a `date-reel-change`, once the entrance ended or the tab was hidden, though no one had touched the reels. The form now holds that nearest value from the start, and nothing is sent until a gesture; the confirm button sends what the reels hold
- **Date reel, an entry back from past an end**: an entry that went past a reel's end and came back was drawn empty, so after two turns of the AM/PM reel the other half of the day was gone, and the hours or days near an end went blank. They are drawn again
- **Date reel, a spin the tab hides**: a reel still spinning when the tab or the page hid it stopped where it was going, but that value was not sent: the summary showed it while the form and the app kept the old one until the next gesture. It is sent when the reel stops
- **Date reel, a quick pick heard once**: with `paused` or reduced motion, a quick pick turned the reels one by one and each sent a `date-reel-change`, so the app heard values half picked (the new day at the old time, then the new hour) before the one picked. It is now sent once, when every reel is in place; a value the app gives meanwhile wins over the pick
- **Date reel, quick picks alike**: two quick picks with the same label drew one chip: they were keyed by their label. They are keyed by position
- **Calendar, the keys and the days that can't be picked**: an arrow key stopped before a disabled day and never got past it, and past `min-date` or `max-date` it drew a month the arrows refuse and dropped the focus on the page. The keys now go on to the next day that can be picked, or stay
- **Calendar, Page Up and Page Down from a month's last days**: Page Up on 31 May went to 1 May, Page Down to 1 July. They keep to the month asked for, on its last day when it is shorter: 30 April, 30 June
- **Calendar, out of the keyboard's reach**: with today disabled and nothing picked, the one day Tab goes to was today, so the keyboard never entered the days. It is now the first day that can be picked
- **Calendar, Today on a disabled today**: the button picked it all the same, before `min-date` or on a day off. It now shows its month without picking it
- **Calendar, the focus lost with the month**: the month and year menus, a click on a day of the next month and a value from the app drew the month anew, and the focus fell to the page. It stays on the menu, or on the day
- **Calendar, once removed**: its `ResizeObserver` and its listeners on the window stayed after the calendar was gone. They go with it
- **Calendar, its arrows and menus in English**: "Previous month", "Next month", "Month" and "Year" were read in English whatever the app's language. They are translated (`calendarPreviousMonth`, `calendarNextMonth`, `calendarMonth`, `calendarYear`)
- **Time dial, the home city under the cursor**: once the value moved, by a key or a drag, the home city's pin showed again under the cursor, its code drawn over the cursor's sun or moon. The pins' place is bound as an object, so the `display: none` that hides the home city's pin stays
- **To-do list, new items**: new items given with a `current` (from `sync()` or a new render) lost it, worked out again from the statuses, so a list of labels went back to 0. They keep it
- **Mention input bound to a model**: a text given through `x-model`, or `wire:model`'s first value, kept the mentions at their old places, so the field tinted and the hidden `{name}_mentions` sent whatever fell there ("Goo<@u1>ryone<#c2>" for "Good morning everyone", "<#c<@u1>" for an empty text). The mentions the new text still reads keep their new places; the others are dropped, and the app's text is not sent back. A model that holds none (`null`) is an empty field: the view threw on it (`Cannot read properties of null`), and what was then typed did not reach the app
- **Mention input, mentions given**: a mention that did not read as its token (`@Name`, `#name`) where it was said to be was tinted and sent as it was ("Hel<@u1> are y<#c2>g"). It is left out, and of two that overlap the first is kept
- **Mention input suggestions**: the list stayed open over the page after a press outside the field or once the focus went elsewhere. It shuts then; a press on the list keeps it open, and so does the window losing the focus
- **Mention input, two with one id**: two people or channels with the same `id` drew one option: the list was keyed by id. It is keyed by position
- **Mention input, a chosen channel**: as the list faded out after a channel was chosen, its heading turned to "People" and its options to initials. It fades out as channels
- **Mention input, an option under a still pointer**: an option that came under the pointer without it moving became the active one. The list grows out of the field (the kit's popup motion), so with the pointer resting on the field, "See #" and ArrowDown twice made `general` the active channel, not `random`. Only a pointer moved over an option makes it active
- **Web search sources and the keyboard**: a done source was a clickable `<li>`, with no role and no tab stop, so a keyboard or a screen reader could not open it. Its row now holds a link to its page (`target="_blank"`, `rel="noopener noreferrer"`), a tab stop that Enter opens, shown with the browser's focus ring and the arrow and address a hover shows; a source not done, or with no address, has no `href`. A shut list is hidden once it has folded (`visibility: hidden`), so the Tab key skips its links. Nothing else changes in the drawing

## [3.2.3] - 2026-11-22
### Changed
- **Tabs: the underline and the pill glide from tab to tab**: the active tab's underline (`line`) or pill (`pills`) is now one indicator that slides and resizes to the tab picked, on the snappy spring of the calendar's day highlight, and stays under its tab when the list resizes or its fonts load. The next panel fades in from the side of the tab picked, 8px away; the panel left behind goes at once — it used to fade out while the next one was already shown under it, so everything below jumped. Reduced motion keeps the end state without the travel. The indicator's look is a new `indicators` pack (`line`, `pills`), placed from the active tab's box in `--nk-tab-x`, `--nk-tab-y`, `--nk-tab-w` and `--nk-tab-h`; `variants` now only colours the labels. A `variants` pack of your own keeps its active background or border under the indicator: drop them, or set `packs.indicators` to `null` to leave the triggers as they were

### Fixed
- **Tabs: `variant` on `neura::tabs` did not reach its list and triggers**: `variant="pills"` on the tabs left them in `line`. They now take it from the tabs, and the list follows `config('neura-kit.tabs.default.variant')` as the triggers did
- **Tabs: every tabs on a Livewire page switched together**: the tabs followed the component's `activeTab` even with `defaultTab`, which was then ignored, so a click on one moved them all — and outside a Livewire component they did not render. With `defaultTab` they now keep their own tab; to follow `activeTab`, leave `defaultTab` out
- **Tabs: every panel showed before Alpine started**: with `defaultTab`, the other panels are hidden and the default tab marked active in the HTML itself

## [3.2.2] - 2026-11-10
### Fixed
- **Recurrence: the end not chosen looked chosen**: "Pick a date" and the count (`10 times`) showed at full strength while the rule never ended, so the count read as part of the rule. The date and count of the end not chosen are now dimmed; picking a date or stepping the count still chooses that end, and hovering or focusing them brings them back
- **Layout: an absolute element could lengthen the page behind the layout**: `neura::layout.main` scrolls but was not positioned, so an absolute descendant whose own parents are not positioned either (the recurrence editor's screen-reader label, for one) took the page as its frame and escaped the pane's scroll — the window then scrolled past the layout onto an empty background. The pane is now `relative`

## [3.2.1] - 2026-11-09
### Fixed
- **Translations with an apostrophe broke Alpine expressions**: the spotlight's label ("Demander à l'IA"), the flow's output port and activate / deactivate titles, the emoji picker's "No selection" and the event calendar's view names were echoed between single quotes in a script string; the browser turns Blade's `&#039;` back into `'` before Alpine reads the attribute, so the string ended early — "Uncaught SyntaxError: Unexpected identifier 'IA'" on every page with `@neuraKit`, in French. They now go through `@js()`, and a test keeps translations out of quoted script strings in the kit's views

## [3.2.0] - 2026-11-09
### Added
- **File manager: a fresher look**: each type in a tinted badge (a picture shows itself in it), a Type column (sortable), dates said the way people say them ("5 minutes ago", "yesterday", "Nov 3", the year when it is not this one) with the full date on hover, a "…" button on each row for its menu, and a details panel to match. The selection, focus, drop cues, chips and progress use an accent colour: `color`, from `config('neura-kit.file-manager.default.color')` or the prop, the theme's `primary` by default (`info`, `success`… or any kit colour); type badges keep their own hues. The toolbar's labels and controls follow the file manager's own width, not the screen's
- **File manager: grid with previews**: folders first, as compact cards; files as cards showing their `thumbnail` (a picture's own `url` otherwise), a video's still with a play mark and its `duration`, or a tile tinted by the type with its extension. A slider sets the card size (`thumb-size`, 1 to 5, `file-manager:thumb-size`); arrow keys move through the folders, then the files. Thumbnails load lazily
- **File manager: quick look**: Space, a double-click or Enter on a file opens it over the file manager — pictures with zoom (buttons, + / −, Ctrl + wheel) and drag, videos and sounds in the browser's player, PDFs in its viewer, text and code read from `url` (the first 512 KB), "No preview" otherwise — with its type, size, dimensions (`width` / `height`) and date, Download and Open, ← / → and a strip of the folder's files. `file-manager:preview` (`item`, `path`) for each file shown; focus stays in the viewer and comes back to the list. `:preview="false"` keeps `open` on double-click and Enter
- **File manager: rename and create in place**: F2, Rename in the menu or the selection bar turn the name into a field, the part before the extension selected; empty names, slashes and names already in the folder are refused on the spot. The new name shows at once and `file-manager:rename` gains `name` and `path`. New folder adds a row being named; Enter dispatches `file-manager:new-folder` with `name`, and the row stays, dimmed, until the app's items come back. `:inline-create="false"` keeps the immediate `new-folder`
- **File manager: uploads with progress**: Upload opens the browser's file picker (`:upload-picker="false"` keeps `upload-request`); picked or dropped files get an id each and `file-manager:upload` gains `uploads` (`[{ id, name, size, file }]`). A panel lists them; the app reports back with `file-manager:progress` (`{ id, progress }`), `file-manager:uploaded` and `file-manager:failed` (`{ id, message }`) on `window` — each file manager only hears its own ids. Cancel and Retry dispatch `upload-cancel` and `upload-retry` (with the `file`); the panel closes once nothing is still going
- **File manager: side panel**: `sidebar` adds the app's `shortcuts` (`[['id', 'label', 'icon']]`, `file-manager:shortcut`, the crumb named after the one shown) and the folder tree — unfolding, the open folder marked and its parents unfolded, a drop target for moving files. Narrow, it becomes a drawer
- **File manager: selection**: a floating bar of actions (Download, Move to a folder picked from the tree, Rename, Delete), a lasso with the mouse from an empty spot (Ctrl / ⌘ adds; never by touch), Ctrl / ⌘ + C, X and V — a cut moves to the open folder (`move`), a copy dispatches `file-manager:copy` (`items`, `target`) — acting only in the focused file manager. The menu gains Preview, Copy, Cut and Paste
- **File manager: type filters**: chips for the kinds of file the open folder holds (Folders, Images, Documents, Videos, Audio, Archives, Code), `file-manager:filter`, back to All in another folder; `:filters="false"` hides them. The search says where it looks in words (In this folder / Everywhere) while it is used
- **File manager: narrow and touch**: rows sized for a finger, "…" always shown, the search folded into an icon, a + button for New folder and Upload; by touch a tap opens and a long press starts selecting, the selection's actions on top. `starrable` adds stars to files and the menu (`starred` on nodes, `file-manager:star` with `item` and `starred`)
- **Editor: find and replace**: `Ctrl+F` / `Ctrl+H` (Edit › Find and replace) opens a panel over the pages. Matches are highlighted as you type with the CSS Custom Highlight API, so the document, its history and the page flow never change during a search; a counter, Enter / Shift+Enter to step, match case, whole words (any script) and regular expressions with `$1` in the replacement. Replace and Replace all (one undo step). Closing leaves the current match selected
- **Editor: "/" menu**: a slash at the start of a line or after a space opens an insert menu — paragraph styles, bulleted, numbered and check lists, quote, code block, table, image, link, rule, page break, today's date — filtered as you type (accents aside, by label or keyword in either language), arrows and Enter or Tab to pick, Escape to keep the slash as text. The typed `/query` is removed before the command runs
- **Editor: checklists**: toolbar button, Insert menu, `Ctrl+Shift+9`, the "/" menu or `[ ]` / `[x]` then Space. A press in an item's box ticks it; ticked items are struck through; Enter adds an unticked item. Saved as `<ul data-checklist><li data-checked="true">` in HTML and `taskList` / `taskItem` (`checked`) in JSON mode, kept by the sanitizer
- **Editor: text case, paint format, word count**: Format › Text case (lowercase, UPPERCASE, Title Case, Sentence case) changes only text, keeping every mark. The paint-format brush copies the formatting at the caret onto the next selection or word (double-click to keep painting, Escape to stop). Tools › Word count (`Ctrl+Shift+C`, or a click on the status bar) shows pages, words, characters with and without spaces and reading time, for the selection as well
- **Editor: images load under a spinner**: an inserted, dropped or replaced image shows at once from the file itself, veiled with a spinner while it is uploaded, then takes its uploaded address (undo never brings back the preview); an image still downloading shows the same spinner until it arrives
- **Editor: version history**: versions are recorded as you write — a pause (`idle`, 20 s) saves the document, and a stretch of editing within `interval` (5 min) stays one version. File › Version history (`Ctrl+Alt+Shift+H`, or "Last version" in the status bar) opens them over the editor, by day (Today, Yesterday, then the date) with their authors: each version is drawn with what it added in green and what it removed struck in red against the one before (Show changes), versions can be named (named ones are never overwritten nor pruned) and filtered on, and Restore makes one the document again — what was there stays a version, and Undo takes the restore back. Comments travel with each version. Kept in the browser (IndexedDB) under `history-key` (the `wire:model` or `name` by default), or by the app through `versions-url` / `config('neura-kit.editor.history.url')` and a small JSON API (`GET`, `GET {id}`, `POST`, `PUT {id}`, `PATCH {id}`); `config('neura-kit.editor.history')` sets `interval`, `idle` and `limit` (100 unnamed versions), `:history="false"` turns it off. `editor-version` events (`add`, `update`, `rename`, `restore`), `editor-history-failed` when the store cannot be reached
- **Editor: comments**: select text and press `Ctrl+Alt+M` — or the button that appears beside a selection, the toolbar or Insert › Add comment (a caret alone comments on its word) — to open a comment on it. Comments live in a panel beside the pages (over them when the editor is narrower than 1000px): reply, resolve, reopen, delete; the caret in commented text opens its thread, a click on a card shows its text. Signed by `author` (a name or `['name', 'avatar']`, else the signed-in user, else "You"); each change dispatches `editor-comment` (`add`, `reply`, `resolve`, `reopen`, `delete`, with the thread). Threads travel with the document and its undo history: `<span data-comment>` around the text, the threads in a hidden `<aside data-comments>` after the HTML (`comments` in JSON mode, `comment` marks on the text), checked on load
- **Editor: suggesting mode**: a mode switch at the end of the toolbar — Editing, Suggesting, Viewing (`Ctrl+Alt+Shift+Z / X / C`, `editor-mode` event). In Suggesting, typed text becomes `<ins data-suggest>` and deleted text `<del data-suggest>` (with author and time) instead of changing the document, typing over a selection is one replacement, deleting one's own suggestion removes it, and paste or an input method's text (accents, other scripts) is suggested too. Each suggestion has a card to accept or reject it; the panel and Tools accept or reject them all. Formatting, paragraph looks and paragraph breaks are suggested too (see below); lists, tables, images and links apply directly. `insertion` / `deletion` marks in JSON mode. Viewing is read-only
- **Editor: smart chips**: `@` (at the start of a line or after a space, or Insert › Person or date) opens a menu of people and dates. People come from `mentions` (`id`, `name`, `email`, `avatar`) and are also searched as you type at `mentions-url` (or `config('neura-kit.editor.mentions_url')`: `GET ?q=` answering a JSON list or `{ data: [...] }`); dates offer today, tomorrow and yesterday and read the query in plain words, French or English ("demain", "24 décembre", "next friday"). The pick becomes a chip the caret steps over: `<span data-chip="person" data-id data-email>@Name</span>` or `<span data-chip="date" data-date="YYYY-MM-DD">`, a `mention` node in JSON mode. A click on a chip opens its card — email the person, change the date, remove it. Each mention dispatches `editor-mention` (`{ id, name, email }`). The date parser loads on its own, only when "@" is used
- **Editor: table of contents**: Insert › Table of contents, with page numbers (dotted leaders) or as blue links, also in the "/" menu. It lists the headings (1 to 4, title and subtitle aside) and follows them as you write; headings get a stable `id` (`h-…`) to link to, kept when they are reworded. A click on an entry goes to its heading; a click beside the entries picks the table to change its style or delete it. Saved as `<nav data-toc>` with its links, `tableOfContents` in JSON mode
- **Editor: footnotes**: Insert › Footnote, `Ctrl+Alt+F` or the "/" menu put a numbered marker at the caret and take you to its note at the foot of the page, which gives up the room the notes need — text moves on to the next page as they grow, and a note follows its marker from page to page. Markers renumber themselves; Escape returns after the marker, a click on a marker or a note opens it again. Saved as `<sup data-footnote>` links and an `<ol data-footnotes>` list of the notes at the end, read back on load; `footnote` nodes (`id`, `note`) in JSON mode
- **Editor: images**: a click picks an image — a frame with four corner handles to resize it (its width kept as a share of the page) and its own toolbar: text wrap (in line, wrapped with the image on the left or the right), 25 / 50 / 75 / 100 % or its own size, a caption (with a hint while empty; Enter in it starts a paragraph below), alt text, replace (upload or inline, like an insert) and delete. Delete removes the picked image, any other key carries on below it. Saved as `<figure data-wrap="left" style="width: 40%">`, written out with its float, margins and a full-width image so it reads the same outside the editor; `wrap` and `width` on `figure` in JSON mode
- **Editor: tables**: drag across cells or Shift+click to select several (Delete empties them), then merge them (their text kept line by line) and unmerge; inserting and deleting rows and columns works around merged cells, which grow, shrink or move instead of being cut. Cell colour, table border (none, thin, medium, thick) and border colour; drag a column border to resize the two columns beside it (kept as a `<colgroup>` in percent), Distribute columns to even them out. The right-click menu and the toolbar's table menu share these actions, and the right-click menu stays inside the editor. Saved with real `rowspan` / `colspan`, cell backgrounds and inline cell borders (`data-border`, `data-border-color` on the table); JSON mode gains `colspan`, `rowspan`, `background` on cells and `widths`, `border`, `borderColor` on tables
- **Editor: images can be moved, cropped, turned and bordered**: hold a picked image and drag it — a line shows where it lands, between two paragraphs on any page (Escape stays put, Undo takes it back). Crop from its toolbar or with a double-click: the whole picture shows, dimmed outside the part kept, with eight handles and the framed part itself to slide, on a rule of thirds; Enter or Done keeps it, Escape leaves it. Rotate left / right by quarter turns, the crop turning with the picture, and Reset image goes back to the original. Cropping and turning draw a new picture (JPEG stays JPEG, PNG otherwise), uploaded like any other, while the `img` keeps `data-original`, `data-crop` (what is taken off each side) and `data-rotate`, so it can be cropped again without loss; an image from a site that does not allow it (no CORS) says it cannot be edited. A border (thin, medium, thick) in a colour, `data-border` / `data-border-color` on the figure, written out as a real border on the image. JSON mode gains `original`, `crop`, `rotate` on images and `border`, `borderColor` on figures; the sanitizer checks them all
- **Editor: tables across pages**: a table longer than the room left on a page goes on over the next ones, cut between rows (never through a merged cell), its header row shown again, read-only, at the top of each part. Typing, Tab, selecting cells, inserting or deleting rows and columns, merging, borders and column widths all work across the parts; the table is saved, undone and exported as one
- **Editor: kinds of break**: Insert › Break offers a page break (`Ctrl+Enter`), a line break (`Shift+Enter`), and a break to the next odd or even page, leaving a blank page when the next one is the wrong side. Each shows its kind on the page; Backspace at the start of the next line removes it. Saved as `<div data-break="page|odd|even" style="break-before: page|right|left">`, which prints the same way, and `pageBreak` with a `kind` in JSON mode
- **Editor: special characters and emoji**: Insert › Special characters… (also in the "/" menu) — symbols, punctuation, currencies, maths, arrows, accented letters, Greek and emoji, by group or found by name in English or French ("euro", "flèche droite", "coeur"); the last ones used come first, remembered in the browser
- **Editor: voice typing**: Tools › Voice typing (`Ctrl+Shift+S`) writes what is said at the caret through the browser's speech recognition (Chrome, Edge, Safari), in French or English — following the editor's language, changeable in the panel. Punctuation can be said ("virgule", "point d'interrogation", "ouvrez les guillemets", "comma", "question mark") as can "à la ligne" / "new line" and "nouveau paragraphe" / "new paragraph"; French gets its thin spaces before ? ! : ; and inside « », and sentences start with a capital. In Suggesting mode, what is said is suggested. A clear message when the browser or the microphone says no
- **Editor: keyboard shortcuts help**: `Ctrl+/` (Tools › Keyboard shortcuts) lists every shortcut by group, searchable, with ⌘ / ⌥ on a Mac
- **Editor menus slide from one to the next**: File, Edit, View, Insert, Format and Tools share one panel. With a menu open, a click on another title, the pointer passing over it or the left / right arrows slide the same frame under it, resized to the new menu, while only the items change — the old ones fading out one way, the new ones in from the other. Escape closes and gives focus back to the title. Still the usual popup motion when opening from shut and closing
- **Editor: paste an image**: a picture on the clipboard — a screenshot, an image copied from a page or another app — is pasted as an image, shown at once under its spinner and uploaded like a dropped one (named after the time, alt text left to write). A paste that carries text as well — cells copied from a spreadsheet come with a picture of themselves — pastes the text
- **Editor: comments can be changed, deleted, and mention people**: one's own comments show Edit and Delete on hover; an edited comment reads "(edited)", deleting the first comment deletes the thread, deleting a reply dispatches `editor-comment` `remove`, editing `edit`. Typing `@` in a new comment, a reply or a comment being edited lists the people from `mentions` and `mentions-url` (arrows, Enter or Tab, Escape); a picked person goes in as "@Name", drawn as a chip, kept with the comment (`mentions`: `id`, `name`, `email`) and announced once with `editor-mention` (`{ id, name, email, comment: { thread, text } }`) so the app can tell them
- **Editor: suggesting mode follows formatting and paragraphs**: while Suggesting, bold, italic, underline, strikethrough, code, superscript, subscript, highlight, colour, font and size on selected text become a suggestion — the text shows its new look with a dotted green line, and rejecting puts back exactly what each piece had (the earlier colour, not none); changing it again adds to the same suggestion, changing it back takes it away. A paragraph's style, alignment, line spacing or indent is suggested the same way (the block framed in green, rejecting brings back its look before). Enter suggests a new paragraph (a green ¶; rejected, the two join again) and Backspace or Delete between paragraphs suggests joining them (a struck red ¶; accepted, they become one) — taking back one's own new paragraph just joins it. Cards say what changes ("Format: Bold, Text colour #cc0000", "Paragraph: Heading 1", "New paragraph", "Join paragraphs"), Accept all / Reject all included. Saved as `<span data-suggest data-format>` and `data-suggest-split` / `data-suggest-join` / `data-suggest-style` on the block, checked when read back; `formatChange` marks and `suggestSplit` / `suggestJoin` / `suggestStyle` block attributes in JSON mode
- **Editor: text in columns**: Format › Columns or Page setup lays the text out in one, two or three columns on every page, each filling to the foot of the page before the next; the flow engine measures what runs past the last column and carries it on to the next page, cutting paragraphs and tables there as it does at the foot of a single column. Insert › Break › Column break starts the next column (`<div data-break="column" style="break-before: column">`, `pageBreak` of kind `column` in JSON). `columns` prop (1 to 3), and `page-setup-change` (`{ size, orientation, margins, columns }`) after Page setup or Format › Columns
- **Editor: numbered list styles**: Format › Numbered list style — 1. a. i., 1) a) i), 1. 1.1. 1.1.1., A. a. i., a. i. 1., I. A. 1., i. a. 1. — for the list at the caret (a paragraph becomes a numbered list), three levels deep. Saved as `data-numbering` on the `<ol>` with `list-style-type` on each level for other readers (1) and 1.1 read as 1. elsewhere), `numbering` on `orderedList` in JSON mode
- **Editor: a different first page**: "Different first page", ticked while editing a header or footer or in Page setup, gives page 1 a header and footer of its own — empty to start with, as a cover wants; page 1's margin edits those, any other page's the ones of the rest. `different-first-page`, `first-header` and `first-footer` props; `header-footer-change` now carries `differentFirstPage`, `firstHeader` and `firstFooter`
- **Editor in French**: every word of the editor — menus, toolbar, dialogs, ruler, status bar, header and footer hints, style names, the "/" menu and find results — goes through the kit's strings and follows the app locale (EN / FR). Dates use the locale too
- **Breadcrumbs, rebuilt**: `neura::breadcrumbs` is now a `nav` list whose last item is the current page (`aria-current`, or `current` on an item). Six `variant`s — `default`, `ghost` (soft background on hover), `pills` (chips, the current one filled), `steps` (arrow-shaped segments), `contained` (a bar with an `actions` slot), `underline` — and `separator` `chevron`, `slash`, `dot`, `arrow`, `pipe` or any icon name, drawn by the trail (an item keeps its own `separator`, icon or slot). `size`, `color` of the current page, `tinted`. Items take an `icon`, an avatar (`initials` / `src` / `color`), a status `dot`, a `badge`, and `options`: a switcher listing neighbours (advertisers, campaigns) to jump to, with a search past six and a `footer` slot. `max-items` folds the middle into "…" with a menu of the hidden levels (`items-before`, `items-after`); `responsive` (on by default) measures the trail and folds it, then keeps only a back link to the parent, when it no longer fits. `truncate` cuts long labels, shown in full in a tooltip only when cut. The existing `item` props (`href`, `icon`, `icon-variant`, `separator`) keep working. EN / FR strings
- **Breadcrumbs config**: `config('neura-kit.breadcrumbs')` (`Config::breadcrumbs()`) with `variant`, `separator`, `size` (pack `Packs\Breadcrumbs\Size`: text, gap, icon, chip height), `color`, `rounded` (global), `maxItems`, `itemsBefore`, `itemsAfter` and `responsive`, resolved by `PackResolver::breadcrumbsSize()`
- **Tooltip on cut text**: `overflow` on `neura::tooltip` opens it only when the trigger's text is cut short
- **Recurrence editor**: New `neura::recurrence` — how an event repeats, bound as an RRULE string (RFC 5545, without DTSTART): `FREQ=WEEKLY;BYDAY=MO,TH;BYHOUR=9;BYMINUTE=0`. Type it in plain words, French or English ("tous les lundis et jeudis à 9h", "the last friday of every month", "une semaine sur deux le mardi jusqu'au 31 décembre"), pick a suggestion, or set it with the controls: frequency (`frequencies`), interval, weekdays from the locale's first day, a monthly day or nth weekday, a yearly date, a time (nested time picker, `time`), and an end by date (nested date picker) or by count (`ends`). Beside the editor (below it when narrow, by container query): the rule said back as a sentence, the next dates (`preview`) and the RRULE (`show-rule`). An empty value takes the default rule unless `optional` adds a None choice. `start`, `suggestions`, `max-interval`, `hour-cycle`, `locale`, `name`, `disabled`. Reading an RRULE accepts an `RRULE:` line, DTSTART blocks, BYSETPOS and any case. EN / FR strings
- **Recurrence config**: `config('neura-kit.recurrence')` (`Config::recurrence()`) with `size` (pack `Packs\Recurrence\Size`: text, control height, weekday toggle, nested picker size), `rounded` (global by default), `natural` and `preview`, resolved by `PackResolver::recurrenceSize()`
- **Slider**: New `neura::slider` — a value, or a range with `range` (`[from, to]`, `min-gap`), on a linear scale (`min`, `max`, `step`) or a list of `steps` spaced evenly (0,10 / 0,25 / 0,5 / 1 / 2 / 5 €, the value being the listed number). `marks` (a tick per step, a list, or value => label), a value `bubble` (`active`, `always`, `none`), synced number fields (`input`), a `histogram` behind the track coloured inside the selection, `label`, `description`, `prefix` / `suffix` / `decimals` with the locale's digits, `live`, `name`. The thumbs are native range inputs (keyboard, screen readers, touch); a press on the rail moves the nearest thumb. The value is written on release unless `live`
- **Rating**: New `neura::rating` — stars to give a note (`max`, `half` points, `clearable`, `labels` for a word per note, `show-value`), driven from the keyboard as a slider (arrows, Home, End, digits). `readonly` draws any value, 4.3 included, without a script, with a `count` of reviews. `icon` star, heart or circle. EN / FR strings
- **Slider and rating config**: `config('neura-kit.slider')` (`size` — pack `Packs\Slider\Size`: track, thumb, text, number field —, `rounded` full by default for the rail and the thumbs, `color`) and `config('neura-kit.rating')` (`size` — pack `Packs\Rating\Size` —, `color` amber, `icon`), resolved by `PackResolver::sliderSize()` and `ratingSize()`
- **Tooltip**: New `neura::tooltip` around any trigger: `content` (or a `content` slot), keyboard keys (`kbd="⌘ K"`), `position` with alignment, an arrow that follows the side when the tip flips for lack of room, `variant` dark or light. Opens on hover after `delay` and on keyboard focus, never on a click; it shares the skip window, so the next tooltips of a toolbar open at once. The trigger is described by it for screen readers
- **Hover card**: New `neura::hover-card` — a card of details over a link or a name (`trigger` slot), on hover after `delay` and on keyboard focus; it stays open while the pointer is on the trigger or the card, and closes on Escape. The card moves to the body, so it can sit inside a sentence or a table cell. Parts: `hover-card.header` (avatar, title, subtitle, aside), `hover-card.stats` / `hover-card.stat`, `hover-card.footer`
- **Tooltip and hover card config**: `config('neura-kit.tooltip')` (`variant`, `position`, `arrow`, `delay`, `rounded`) and `config('neura-kit.hover-card')` (`size` — pack `Packs\HoverCard\Size`: width, padding, gap —, `rounded`, `shadow`, `position`, `delay`, `closeDelay`), resolved by `PackResolver::hoverCardSize()`. The shared `.nk-tooltip` takes its radius from `--nk-tooltip-radius`
- **Calendar and date picker in natural language**: `natural` adds a field above the months where a date is typed in plain words, English or French after the `locale`: "tomorrow", "next Friday", "in 2 weeks", "le 24 décembre", "14/02", "March 3-7", "du lundi au vendredi", "next week", "ce week-end", "next 7 days", "Monday and Wednesday", "3, 5 et 9 décembre", "every Friday in December". What was understood is said back and outlined in the months (which move to show it) as you type; Enter or Apply selects it the way a preset does, fitted to the mode (a range in a multiple calendar selects its days, a list in a range calendar spans it). Dates the calendar won't allow are refused. In the date picker (`natural`, forwarded to its calendar), "tomorrow at 3pm" / "demain à 15h" fills the time as well. `natural-placeholder` sets the hint; `Config::calendar()` (`config('neura-kit.calendar.default.natural')`) turns it on everywhere. The parser loads only with the field. EN / FR strings
- **Time grid**: New `neura::time-grid` — a typical week of time cells where ranges are drawn with the mouse, the keyboard or a finger, for dayparts, opening hours and availability. Drag a rectangle (Mon – Fri, 09:00 – 18:00 in one stroke) or `selection="paint"` cell by cell. Starting on a filled cell erases, and a click on a day or an hour fills or clears its whole line. The value is a list of `{ day, start, end }` ranges, like `time-picker range multiple` with a `day` key, or `format="days"` for `{ mon: [{ start, end }], … }`. `days` (weekday keys, or a free list such as rooms with `column` in the value), `first-day` (from the locale), `start` / `end`, `step` (60, 30, 15), `orientation` (`auto` turns days into columns past 24 cells), `levels` (several brushes with their own colours, adding `level` to the value), `disabled` (blocked ranges, hatched over their value; `true` locks the whole grid), `readonly`, `hour-cycle`, `locale`, `clearable`, `name` (hidden inputs). Ranges off the step, outside the hours or in a hidden column are kept untouched. The cells survive Livewire renders. Arrow keys with Shift draw a rectangle, Space applies it. On touch screens the page still scrolls: a tap toggles a cell, a long press then a drag selects. The script loads only on pages that show a grid. EN / FR strings
- **Flow node pipelines**: Hovering a node lights its pipeline — every node it is fed by and feeds, with their connections — and dims the rest; `:trace="false"` turns it off. Not while a node is dragged or a connection drawn
- **Flow node shapes**: Horizontal cards stay the default; nodes can take the shape of what they do — `node` (n8n-style square tile, icon inside, name below; `shape="node"` makes it the flow's default), `trigger` (rounded on its left, no input, a bolt marks the start; among cards a trigger stays a card with the bolt), `agent` (wide tile with sub-connectors underneath: chat model, memory, tool, or `data.inputs`), `sub` (round, plugs into an agent from below with a dashed, arrowless connection), `note` (sticky note, never connected) and `card` (the former horizontal card). Set by the node type or `data.shape`, default from `shape` / config. A connection only joins connectors of the same kind: a step's output never lands on a trigger, a sub-node only on an agent
- **Flow tables and row lineage**: A `table` node lists its rows — columns, fields — from `data.rows` (names, or `id`, `label`, `type` and `key` `pk` / `fk`, marked with a key or a link). Every row has its own connectors, so edges link row to row (`sourceHandle` / `targetHandle` are row ids): a foreign key to its primary key, a column to the column it feeds; the table's header keeps the node's own connectors. Hovering a row lights its lineage through the whole pipeline, upstream and downstream, and dims the rest. The table grows with its rows (`Packs\Flow\Shape` sets its width), in the classic and signal themes
- **Flow card styles**: `variant` (`elevated`, `outline`, `soft` tinted with the node's colour, `solid` filled with it) for every node, `data.variant` for one. Node colours take design-system names (`violet`, `success-600`) as well as any CSS colour
- **Flow themes**: `theme="classic"` (default: cards, or tiles with `shape="node"`) or `theme="signal"` — capsules with a status light (its own default shape unless `shape` is set), circuit-like traces with rounded corners and no arrowheads, monospaced details, and data dots travelling along connections that run (`animated` or `status: running`; still under reduced motion). `edge-type` now defaults to the theme's (bezier in classic, smoothstep in signal). An agent's `data.steps` show as chips
- **Flow execution states**: `data.status` `success`, `error`, `running` or `waiting` colours the node and marks its corner (classic) or its light (signal); `data.disabled` greys it out. Edges take a `status` and their `label` (the "12 items" pill) is now drawn
- **Flow hover actions and events**: run, deactivate and delete over a hovered node (`node-actions`), insert and delete over a hovered connection, double-click to open a node. New events `flow-node-run`, `flow-node-toggle`, `flow-node-open` and `flow-edge-insert`. `data.icon` takes kit icon names (rendered once by the kit, `icons` for nodes added later) besides glyphs, `data.image` a logo
- **Flow config**: `config('neura-kit.flow')` gains `theme`, `shape` and `variant`, with the packs `Packs\Flow\Theme` (class, connection drawing, shape sizes per theme), `Packs\Flow\Shape` (default size per shape) and `Packs\Flow\Variant` (class per card style), resolved by `PackResolver::flowTheme()`, `flowShape()`, `flowVariant()`, `flowThemes()`, `flowShapes()` and `flowVariants()`. The flow now hands the script one JSON config
- **Time grid config**: `config('neura-kit.time-grid')` (`Config::timeGrid()`) with `size` (sm, md, lg — pack `Packs\TimeGrid\Size`: header text, cell height, gap), `rounded` (global by default) and `color` (`primary`, the first level's colour), resolved by `PackResolver::timeGridSize()`


### Changed
- **File manager**: Space now previews the focused file (Ctrl / ⌘ + Space ticks it, as Space did; a folder still ticks); the selection's actions moved from the strip under the toolbar to a bar floating at the foot of the files; Rename edits the name in place before `rename` is dispatched; dates read relatively ("yesterday"), the full date on hover

### Fixed
- **Editor: headers and footers could only be edited from the first page**: pages after the first are cloned from a template with no double-click handler, so a double-click in their margin did nothing. A double-click in any page's header or footer now edits it
- **Editor: page breaks were lost when saving and on undo**: a page break was kept as an editor-only marker that the saved HTML, the JSON tree and the undo history dropped, so it disappeared after an undo, a reload or a save. It is now kept everywhere, in a form other tools read too
- **Editor: text typed after inserting an image went above it**: an image, table, rule, page break or table of contents went after the caret's paragraph but the caret stayed in it, so what was typed next — and the style chosen for it — landed in the paragraph above. Objects now go where the caret is (before an empty line, between the two halves of a paragraph cut at the caret) and writing carries on just after them; in a new table, in its first cell
- **Editor: paragraph styles and lists broke tables and images**: a heading, Clear formatting, a list or a checklist applied in a table cell replaced the cell itself (an `<h1>` or a `<ul>` in the row), and applied to a picked image wrapped it in one. They now only change paragraphs, headings, quotes, code blocks and list items
- **Editor right-click menu flew in from the corner of the window**: the table's right-click menu (and the link editor) grew out of the first earlier element with a button — a hidden dialog sitting at the window's top-left — so it swept across the page, then jumped to fit, and stayed behind when the pages scrolled. It now grows out of the pointer, opens below it or above it when there is no room, closes when the pages scroll, and is half as tall: cell colour and borders unfold on demand
- **Editor pages clipped their last lines when zoomed out**: at a zoom under 100% — which fit-to-width picks on any screen narrower than the page — the flow engine compared on-screen (zoomed) positions with the page's unzoomed height, so each page took up to a sixth more text than it could show and `overflow: hidden` cut the rest out of sight. Pages are now measured in one unit and break where they end
- **Editor: a trailing table or rule could vanish from the saved HTML**: a table with empty cells or a horizontal rule at the very end was taken for a blank paragraph and dropped
- **Editor: Enter in a table cell** split the cell in two, adding a stray cell to its row. It now starts a new line inside the cell
- **Editor: caret after a line break**: the caret was kept as a character offset, which cannot tell the two sides of a line break apart, so after a Shift+Enter (or Enter in a cell) the next edit put it back at the end of the line before. A saved caret now counts the breaks it sits after. Cells, list items and captions loaded from a value also get their own block id, so a caret in an empty cell is no longer kept relative to the whole table
- **Editor JSON mode dropped table rows**: rows inside `tbody` / `thead` were left out of the JSON tree. They are now kept
- **Editor menus showing while closed**: the "/" menu and the table's right-click menu bound their position as a whole `style` string, which could wipe the `display: none` that hides them. They now set only their position
- **Editor props through `<neura::editor>`**: `document-title`, `page-size`, `orientation`, `zoom`, `paginated`, `menubar`, `toolbar`, `ruler`, `statusbar`, `header` and `footer` given to `<neura::editor>` were forwarded in kebab-case and never reached the editor (the title stayed "Untitled document"). The wrapper now declares them and hands them down by name

## [3.1.8] - 2026-10-29
### Fixed
- **Date and time picker placement**: The popups always opened below their field, past the bottom of the window when there was no room. They are now anchored like the dropdown: below the field, or above it when the window has no room left below, and kept inside it sideways

## [3.1.7] - 2026-10-28
### Added

- **Date picker with time**: `time` puts a time column next to the calendar, in the same popup: hours, minutes and, on a 12-hour clock, AM / PM. The value is a local `YYYY-MM-DDTHH:mm` string, like the date reel. `hour-cycle` (12, 24, or the locale's by default), `minute-step` (1, 5, 10, 15, 30) and `default-time` (HH:mm). Picking a date first fills in `default-time`, else the current time rounded up to the step; picking a time first lands on today. A `min-date` / `max-date` with a time also limits the hours of its own day. Arrow keys, Home and End move through a column. Range and multiple stay date-only. A date-only value coming in is shown as is and never rewritten on load
- **Time picker**: New `neura::time-picker` — hour and minute columns (AM / PM on a 12-hour clock) in a popup. A single time (`'09:00'`), `range` for From – To in one field (`['start' => …, 'end' => …]`), `multiple` for several times, and `range multiple` for several slots (opening hours, shifts) added and removed in the same field. To never goes before From, and moving From keeps the slot's length. Other keys of a slot (a weekday, an id) are kept, so row objects bind as they are. `HH:mm:ss` values are read as `HH:mm` and never rewritten on load. `hour-cycle`, `minute-step`, `min`, `max`, `locale`, `name` (hidden inputs), EN / FR strings
- **Time picker config**: `config('neura-kit.time-picker')` (`Config::timePicker()`) with `size` (sm, md, lg — pack `Packs\TimePicker\Size`: field size, option height, column width, list height), `rounded` and `shadow` (global by default). The date picker's time side shares the columns and their size
- **Calendar aside slot**: `<x-slot:aside>` renders beside the months inside the calendar card (below them on narrow screens), filling the calendar's height without adding to it

### Fixed

- **Calendar month on external values**: A value set after init (`wire:model`, `x-model`) left the calendar on the current month, so a picker bound to next month's date opened with nothing selected. The calendar now shows the month of a value set from outside; its own picks never move the view
- **Calendar selection after opening**: The selected-day highlight was measured while the popup scaled open and stayed small and off its day. Positions are now taken in layout pixels
- **Calendar min / max with a time**: `min-date="2026-10-27T09:30"` disabled the 27th itself (string comparison). Bounds are compared by day
- **Signature pad colors**: The pad had its own palette (a cream paper, a stone ink, raw hex blue and violet, a glass gradient) and its own shadow, which also overrode the shadow pack. It now uses the design tokens: the pad is a field (surface, edge, hover edge, the inputs' focus border and ring), the toolbar follows the rounded token with the button group's highlight, ghost tools and outline export buttons, and muted text uses `fg-muted`. Black ink is the foreground and blue / violet come from the palette. Strokes are colored by ink name in CSS instead of a fixed `fill`, so a signature drawn in light mode stays readable after switching to dark. Exports keep their print inks
- **Popup open motion origin**: A popup grew out of the first button inside the element before it, so the color picker unfolded from its swatch icon at the right end of the field (and the emoji picker from its icon). A field now opens its popup from the whole field, and `data-menu-trigger` names the trigger explicitly when it matters: the color picker's field, the phone input's country button
- **Date picker popup width**: The popup shrank to the input's container and squeezed the calendar inside narrow fields. It now takes its own width

## [3.1.6] - 2026-10-23

### Added

- **Rule builder, conditions only**: `:then="false"` leaves the "Then" section out (and the "When" title with it), for a list of conditions alone. `:combinators="['and']"` (or `['or']`) fixes how conditions combine: groups keep that combinator and its chip no longer toggles. With `:max-depth="1"` the "Add group" button is gone
- **At least, at most**: Two operators, `at_least` (≥) and `at_most` (≤), for the rule builder and the filters, labelled in English and French. A field opts in through its `operators`
- **Free lists of values**: A `text` or `number` field of the rule builder under a list operator (`is_any_of`, `is_not_any_of`, `includes_all`, `excludes_all`) takes its values as chips: typed then Enter, a comma or a semicolon, or pasted (split on commas, semicolons and lines); Backspace in the empty field removes the last one
- **Filters, number and tags fields**: The filters take a `number` field (a numeric input; operators `is`, `is_not`, `at_least`, `at_most`, `empty`, `not_empty`) and a `tags` field, a free list of values typed or pasted in its panel (operators `is_any_of`, `is_not_any_of`, `empty`, `not_empty`); the chip shows the values, or their count past two

### Fixed

- **Rule builder bound to a model**: With `x-model` or `wire:model`, a change in the builder (a rule added, a field or an operator picked) was undone at once: the effect that reads the bound value ran before the change was published, found the old value and put it back. The builder now takes the bound value only when the model itself changes
- **Typing inside filters or a rule builder bound to a model**: The `input` event of a field inside the component (a text or number value, a search) bubbled up to its root, where `x-model` and `wire:model` listen, and replaced the bound value with that field's text. Those events now stop at the field, as they do in the tags input
- **Default operator of a narrowed field**: A field that lists its own `operators` still started on its type's default (`contains` for text, `is` for a number) even when that one was not in its list. It now starts on the first operator of its list unless it sets `defaultOperator`

## [3.1.5] - 2026-10-22

### Added

- **Native map**: New `neura::map` component, drawn by the kit itself with no map library and no tile provider. Only open data comes from outside: Natural Earth (public domain) by default, through config `map.datasets`, which may point at files the application serves. The map draws the water, the land, the lakes, the graticule and the country labels (placed with Natural Earth's label points and ranks, none overlapping), and fetches the finer resolution of a dataset once the zoom asks for it (1:110m, then 1:50m from `map.detail_zoom`). Pan by dragging (with inertia), zoom with the wheel, a double click, a pinch or the keyboard; zoom buttons and a credit sit over it
- **Map looks**: Six looks the map paints itself (`map-style`): `standard` (follows the kit's tokens, light and dark), `dark`, `atlas`, `blueprint`, `paper` and `dots` (the land as a dot pattern). `:map-styles` offers a switcher between several. Each look carries its own `label` and stronger `ink` colours on its own `halo`, so country and city names stay legible on dark looks and on a page in dark mode, and the Natural Earth credit is drawn in the look's colours. Looks are a pack (`Packs\Map\Style`), so an application adds its own
- **Map data**: `:values` colours the countries by value (joined on `ISO_A2_EH`, then `ISO_A2`…), with a tooltip; `:markers` places markers with a popup (markers and city dots are placed with `translate`, so their hover `scale` never moves them); `geojson` draws a GeoJSON or TopoJSON overlay (TopoJSON decoded natively); `fit` frames the data. The markers and values travel in a `data-map` attribute, so a Livewire update redraws them without touching the map. Events: `map-click`, `map-feature-click`, `map-marker-click`, `map-city-click`, `map-move`, `map-style`
- **One country and its cities**: `country="FR"` draws that country alone, framed on its mainland, with its cities from Natural Earth's populated places (1:50m, then 1:10m from zoom 6): each city in its own colour (spread by the golden angle) and sized by its population, or coloured by `:city-values` keyed by city name (accents and case aside). City names sit beside their dot, on its left when the right has no room. The country is split into the zones of its cities, the part of it closer to each (a Voronoi diagram computed by the map, clipped to the country's shape, islands included), each zone in a lighter shade of its city or coloured by its value, with lines between them; `:zones="false"` keeps the dots alone

### Changed

- **Modal manager motion**: Opening a modal over another one hid the first, waited 180ms on the bare backdrop, then zoomed the next one in; going back did the same. Stacked panels now cross at once: the current panel slides out to one side while the next slides in from the other, and going back plays it in reverse (`data-stack="forward|back"` on the dialog, `nk-modal-step-*` classes). The panel leaving is centred over the one arriving, so the dialog never jumps
- **Modal open and close**: The backdrop appeared and vanished at once, and a panel zoomed twice on open (the dialog and the panel both scaled). The backdrop now fades in and out (`nk-modal-fade-*`), the dialog alone zooms in on the first open and out on the last close (`nk-modal-zoom-*`), and the manager tears down after that motion (260ms)
- **Panels removed mid-motion**: The server destroys a closed modal, and the next render removed its panel while it was still sliding or zooming out. A panel that is leaving is now kept until its motion has ended (Livewire `morph.removing`). With reduced motion, the panels only fade

- **Sideover manager motion**: The same as modals: opening a sideover over another one no longer waits 180ms with the backdrop blinking. The next panel slides in from its edge over the current one, which eases back toward the page and fades, and going back plays it in reverse (`nk-sideover-*` classes, `data-stack` on the manager). The last panel slides back out to its edge without being cut: the manager holds until the slide has ended, and a panel the server removes mid-slide is kept until it has ended

### Fixed

- **Modal and sideover stacks after going back**: When the server confirmed the previous modal or sideover before the 180ms wait ended, the manager took it for a new one and pushed the closed one onto the stack, so a later close went back to a destroyed one. Going back now switches at once, and the confirmation finds the previous one already active

## [3.1.4] - 2026-10-22

### Fixed

- **Switch and wire:model**: A switch bound with `wire:model` or `x-model` always started off, because its Alpine state took the `checked` prop and never read the bound value: a form defaulting to `true`, or a record saved as `true`, showed the switch off. The switch is now `x-modelable` on `checked`, like the other bindable inputs, so it starts from the bound value and writes back to it

## [3.1.2] - 2026-10-22

### Fixed

- **Table filters**: A `select` filter matched part of the value, whatever its case (`LOWER(column) LIKE '%value%'`), so "Active" also kept the "Inactive" rows, and on PostgreSQL a filter on a boolean column failed (`lower(boolean)` does not exist). A `select` filter now keeps the rows holding exactly the chosen option, a `boolean` filter the rows matching "1" or "0", and a `date` filter the rows of that day. Only a `text` filter still matches part of the value. A column's own filter query (`filterable('select', $options, fn ($query, $value, $key) => …)`) still takes precedence
- **Table filter menu**: Filterable columns had no field to filter with since the table redesign: `table.parts.filter-input` was rendered nowhere. The toolbar has a filter menu again (funnel button next to the columns menu) with one field per filterable column, the number of active filters on the button, and a "Clear filters" action
- **Table active filters**: A boolean filter set to "0" did not count as active, because the count used `array_filter()`. `activeFilterCount()` counts every filter holding a value, and `hasActiveFilters()` reads it
- **Boolean filter labels**: A `boolean` filter takes its options from the column (`filterable('boolean', ['1' => 'Media buyer', '0' => 'Publisher'])`) and falls back to Yes / No. Its placeholder and "All" option use the package translations

## [3.1.1] - 2026-10-22

### Fixed

- **Select and Livewire morphs**: The trigger's label is written by the component, but the server renders the placeholder there, so every Livewire update of the parent put "Select" back over the chosen value until the options were rebuilt. The label (and the chips of a multiple select) are now `wire:ignore`: the morph leaves them to the component
- **Select colour**: A chosen value kept the placeholder's muted colour, because `x-bind:class` in string form only added `text-fg` next to the static `text-fg-muted`. The binding is now an object, which removes the muted class once a value is chosen
- **Select listeners**: Each select registered a Livewire `commit` hook that was never removed (and ran before the morph, so it rebuilt nothing useful), and its document `click` and window `resize` listeners were never removed either. The options are now watched by a `MutationObserver` that also sees relabelled options, and `destroy()` removes the observer and the listeners

## [3.1.0] - 2026-10-21

### Fixed

- **Feature loader and Livewire responses**: A component that first appeared in a Livewire response (lazy component, `@if` branch, card opened in place) started without its script: `neuraActionButton is not defined`, then `state` / `run is not defined`. The loader now scans each response's HTML in Livewire's `payload.intercept` hook (Livewire 3 and 4, including v4 island fragments) and loads the missing features before the response is morphed in
- **Feature loader guard**: A component Alpine reaches before its chunk has landed is held like `x-ignore` and started once its factory exists, instead of throwing. Elements carrying `wire:` attributes cannot be held safely; they are rebuilt when their feature arrives, and a Livewire component root is never torn down
- **Feature loader repair**: The late-load repair no longer runs `destroyTree` on every col, grid, stack and box (that feature is not Alpine-driven), which destroyed nested Livewire components. Factory names match whole identifiers, so `contextMenu` no longer matches `contextMenuOpen`
- **Sidebar**: The brand sat above a child that was already as tall as the sidebar, so the sidebar overflowed by one header and showed a scrollbar. The sidebar is a column that stretches to its grid row: the brand stays in place and only the menu scrolls. The brand row shows the sidebar's background instead of painting `bg-surface` over a custom one. `scroll-to-active` scrolls the box that actually scrolls
- **Collapsed rail**: The brand is centred over the icons instead of stretching full width, and hovering the brand row swaps the mark for the expand button in the same place
- **Dropdown radius**: Items used `calc(var(--dropdown-radius) - …)` with a variable that was never set, so they rendered square. The panel now defines `--dropdown-radius` from its rounded token. The unused 64px backdrop blur on the opaque panel is gone
- **Menu morph**: The open motion copied the trigger's radius, and a pill reports `calc(infinity * 1px)`, so the panel stayed a capsule until the end. The start radius is the one the trigger actually paints. A square trigger no longer animates from a pill
- **Layout themes**: A menu that was not teleported out of a contrast sidebar or header got the header's light text on the page's light surface. Floating panels keep the page palette under every layout theme, in light and dark

## [3.0.0] - 2026-10-05

### Added

- **Action button**: New `neura::action-button` — the label morphs through idle, pending, and success (`pending-label`, `success-label`, `reset-after`, `method`, `delay`). Size, variant, color, rounded, and shadow follow the button packs. Loading uses the ring spinner
- **Split button**: New `neura::split-button` — a primary action plus a menu. Each menu item accepts the same `pending-label`, `success-label`, `done-label`, and `reset-after` as the main button. Color is set per action
- **Button group**: New `neura::button-group` — segmented control with a sliding indicator. A numeric value scales; other labels crossfade. Items, a more-menu, or slot buttons. `orientation`, `attached`, size, variant, color, and rounded
- **Expanding button group**: New `neura::expanding-button-group` — a collapsed label that opens into actions, with `confirm-duration`. Inner buttons use the same size, variant, color, and rounded packs
- **Confirm morph**: New `neura::confirm-morph` — inline confirm, pending, done, error, retry, and undo (`confirm-timeout`, `result-timeout`, `undo-method`). The progress bar sits on the bottom edge of the control
- **Number field**: New `neura::number-field` — stepper and optional scrub, `min` / `max` / `step` / `large-step`, prefix and suffix, plural `suffix-one` / `suffix-many`, and a limit hint
- **Mention input**: New `neura::mention-input` — `@` for people and channels, a suggestion list (`placement`, `max-suggestions`), auto-grow rows, and `submit-on-enter`
- **Signature pad**: New `neura::signature-pad` — canvas signature with `ink`, `nib`, signer name, and a PNG download
- **Time dial**: New `neura::time-dial` — a clock face for up to five cities, a working-hours arc, and 12- or 24-hour labels. Only the cursor moves. Noon stays at the top, 6 at the left, 18 at the right, and midnight at the bottom. City marks sit on the face
- **Date reel**: New `neura::date-reel` — scrolling columns for `datetime`, `date`, or `time`, with `minute-step`, presets, and an optional confirm
- **Activity rings**: New `neura::activity-rings` — up to four goal rings and a day scrubber (`metrics`, `days`, `focused`)
- **JSON viewer**: New `neura::json-viewer` — collapsible tree, search that opens matching branches (capped at 2000), paging (`page-size`), copy value or path, and keyboard navigation (arrows, Enter, `/`, Escape). Strings longer than 40 characters ellipsize. Config key `json-viewer` (rounded follows the global style)
- **Chart types**: The native canvas chart accepts `donut` (doughnut with a hover lift), `waffle` (10×10, one cell is 1%, filled column by column from the bottom-left), and `slope` (exactly two moments, start and end labels, rank beside the end, one highlighted series). `rows`, `columns`, `start-label`, `end-label`, and `unit` are forwarded as options
- **Motion**: Shared tokens in `resources/css/motion.css` and `motion-tokens.ts` — `duration-fast` (160ms), `duration-standard` (240ms), `duration-considered` (480ms), `duration-spring` (580ms), `ease-standard`, `ease-enter`, and `ease-spring`. `prefersReducedMotion()` drops travel and keeps the end state for scripted motion
- **Appearance**: `neuraKit({ appearance })` builds the light and dark surface ramp from one hue. `style` is `neutral` (gray), `muted`, `tint`, or `vivid`. `light` (0–1, stock 1) and `dark` (0–1, stock 0.7) shift the whole ramp together, so borders and text stay in step with the canvas. `color` defaults to primary
- **i18n**: EN / FR strings for the JSON viewer and the new form and action controls

### Changed

- **Release**: Package version is 3.0.0, MIT, with no license key. Install with `composer require neura-ui/neura-kit:^3.0`
- **Installer**: `php artisan neura-kit:install` patches the first config it finds — `vite.config.js`, `.mjs`, `.ts`, or `.mts` — then adds the Tailwind `@source` line to `resources/css/app.css`. `app.js` stays untouched
- **Popups**: Dialog, modal, popover, dropdown, context menu, select, command, and the filters “add filter” panel open with the same morph (`menu-morph`)
- **Tooltip**: Travel is short and comes in from the opposite side of the trigger. Reduced motion skips the travel
- **Toast**: Stacked from the bottom, three visible with a peek and a scale step, drag to dismiss, optional progress. The factory registers through `onAlpineInit`
- **Select**: The highlighted option and multi-select chips animate. Multiple selection stays on `neura::select`; there is no separate multi-select component
- **Calendar and date picker**: The selected day uses the button-group indicator, on both axes
- **Dropzone**: Dashed frame, inset tile, and a preview that follows the surface tokens. The avatar variant is unchanged
- **Table**: Toolbar, rows, cells, and pagination use the surface tokens. The search field has no fill and no border, including while focused
- **Filters**: The value segment keeps the width from the size pack (`w-28` through `w-44`), so choosing another parameter does not resize the chip
- **Flow**: The canvas uses the shared surface, edge, and type colors
- **Kanban**: Board, columns, and cards use the surface tokens. Moving a card runs a FLIP
- **Spinner**: Buttons and action controls use the ring spinner as the loading indicator
- **Orb**: Variants that disappeared on a neutral canvas were retuned so the glyph stays readable in light and dark
- **Native editor**: Syntax colors follow the shared highlight palette in light and dark
- **Button group radius**: The sliding highlight uses the same radius as the segment, at rest and on hover
- **Reduced motion**: The global CSS rule still collapses `animation-duration` and `transition-duration`. `element.animate()` is not affected by that rule, so scripted motion checks `prefersReducedMotion()` itself

### Fixed

- **Rule builder drag**: Reordering a rule or an action did not move the node. Drag now reorders within the parent list and writes the new order back
- **Button spinner**: The loading mark inside a button did not paint. The ring spinner is rendered in the indicator slot
- **Time dial focus**: A focus ring stayed on the face after the pointer left, and the selected time sat on top of the cursor. The face does not keep that outline, and the readout clears the hand
- **Confirm morph progress**: The progress bar was offset from the bottom edge. It is flush with the control
- **Button group slots**: Buttons passed through the slot did not share the segment height, radius, or indicator. Slot buttons use the same metrics as `items`
- **Waffle colors**: A single `backgroundColor` painted every cell the same color. Category colors use the array only when it contains more than one distinct color; otherwise they fall back to the palette
- **Slope labels**: Start values were drawn on top of the lines, the legend collided with the first column, and end ranks overlapped. Names and start values sit left of the dot, the legend is off, overlapping labels spread, and the y scale follows the data instead of being forced through zero
- **Toast boot**: After the stack restyle the factory could miss Alpine’s first walk. It now registers on `onAlpineInit`, including when Alpine has already started

## [2.1.10] - 2026-09-21

### Fixed

- **Date picker / calendar selection sync**: Input label and calendar highlight could disagree (e.g. input “Sep 17” while day 20 looked selected). `displayValue` no longer uses `new Date('YYYY-MM-DD')` (UTC parse); dates are normalized to `YYYY-MM-DD`; calendar binds via `x-modelable` instead of `$wire.set` / fragile `x-effect` sync

## [2.1.9] - 2026-09-21

### Fixed

- **Select nested Livewire binding**: `neura::select` no longer strips `wire:model` / `x-model` and syncs via `this.$wire.set()` — that could resolve `$wire` to the parent `modal-manager` inside nested modals (`PublicPropertyNotFoundException`). Binding now uses `x-modelable="state"` with native `wire:model` / `x-model` on the root so Livewire attaches to the owning component

## [2.1.8] - 2026-09-15

### Fixed

- **Event Calendar mini-calendar locale**: The sidebar `neura::calendar` now receives the parent `locale` prop (previously only `value` / `first-day-of-week` were forwarded, so the mini stayed in English while the main grid respected `fr`)
- **Translations merge**: `neura_load_translations()` now merges package + app JSON files (package en → package locale → `resource_path` → `lang_path`) instead of returning the first file found — a partial app `fr.json` no longer shadows kit keys such as `contributionsInLastYear` / `weekdayMon`
- **Contribution Graph i18n / weekdays**: Month headers and cell tooltips use Carbon `translatedFormat` with the app locale; weekday label column widened (`w-9`) and no longer uses `size-*` on the text (that clipped `Lun`/`Mer`/`Ven` into the cell square)

## [2.1.7] - 2026-08-17

### Fixed

- **Rule Builder Alpine errors**: The rule and group branches were rendered with `x-show`, which only hides the markup via CSS while Alpine still evaluates both branches' expressions — `countConditions(item)` on a rule (no `children`) and `item.values.map(...)` on a group both threw `can't access property Symbol.iterator`. Switched both blocks to `x-if` so only the matching branch is evaluated

## [2.1.6] - 2026-08-17

### Added

- **Rule Builder single-option fields**: When a `select` / `multiselect` field has exactly one option, the value is auto-selected on rule creation, on field change, and on operator switch; the value renders as a static pill (no dropdown) for `select`, and the add-chip button is hidden for `multiselect`

## [2.1.5] - 2026-08-17

### Added

- **Rule Builder numeric operators**: New `greater_than` and `less_than` operators available on `number` and `date` fields (in addition to `is` / `is_not` / `empty` / `not_empty`), with default operator `is`
- **Rule Builder number / date fields**: Two new field types — `number` renders a numeric input (`step="any"`, decimal-friendly) and `date` renders a native date picker, both backed by the shared `text` value editor so values stay untouched in `rule.values`
- **i18n**: EN / FR labels for `greaterThan` (“is greater than” / « est supérieur à ») and `lessThan` (“is less than” / « est inférieur à »)

## [2.1.4] - 2026-08-17

### Added

- **Dropzone variants**: New `variant` prop on `neura::dropzone` — `default` / `solid` / `card` / `minimal` / `cover`. Backed by `Packs\Dropzone\Variant`, `PackResolver::dropzoneVariant()`, and a `neura-kit.dropzone.default.variant` config default. Each variant can override the area rounding, shadow, and hide the icon tile (`minimal`)
- **Select size**: `size` prop on `neura::select` (`xs` / `sm` / `md` / `lg` / `xl`), sharing the `Input\Size` pack so the trigger matches the `neura::input` height and padding; options follow the size
- **Filters variants**: New `variant` prop on `neura::filters` — `default` / `solid` / `card` / `minimal`. Backed by `Packs\Filters\Variant` and `PackResolver::filtersVariant()`; variants control the chip surface, panel surface, and shadow
- **Filters colors**: New `color` prop on `neura::filters` — `primary` / `secondary` / `danger` / `success` / `warning` / `info` plus any Tailwind color. The tint applies to the add-filter and clear-all buttons only; the active filter chips keep their neutral structural surface
- **Dropzone avatar variant**: New `avatar` variant on `neura::dropzone` — a circular profile-photo picker. The picked image fills the circle (`object-cover`), a camera overlay appears on hover, and a small remove button sits on the corner when a photo is set. Text is hidden, the preview list is skipped, and the default icon switches to a camera

### Changed

- **Dropzone style**: Aligned with the ReUI file-upload look — 1px dashed frame, hover now tints only the border (no background flash), drag shows a soft `bg-primary/5` veil (no scale/shadow), and the icon sits in a circular `rounded-full bg-muted` tile that turns `primary` while dragging. Transition narrowed to `transition-colors`
- **Dropzone packs**: `Packs\Dropzone\Color` no longer sets the resting surface (`area.base`) — surfaces are owned by the variants — and its state classes were recalibrated (border-only hover, `primary/5` drag, circular tile states)

## [2.1.3] - 2026-08-16

### Fixed

- **Navlist stacking**: Dropped `isolate` / unconditional `relative` on items so Select popups are no longer covered by later nav links
- **Select open state**: Root gets `z-50` while open so the options panel stacks above following sidebar content

## [2.1.2] - 2026-08-16

### Added

- **Navlist variants**: Item styles `default` / `ghost` / `soft` / `rail` — set on `neura::navlist` and inherited by items via `@aware` (per-item override still works)
- **Navlist group variants**: Layout variants `default` / `compact` / `separated` / `card` (independent from item styles); shared `group.label` partial

### Changed

- **Navlist group**: Label accepts a prop or `<x-slot:label>` for custom content; clearer spacing between groups, labels, and items; default variant no longer draws a left border rail

## [2.1.1] - 2026-08-15

### Changed

- **Button loading orb**: Uses CSS `orbVariant` (default `S3`) instead of canvas `orbState`; drop `orbState` from the button API

## [2.1.0] - 2026-08-15

### Added

- **Thinking State**: New `neura::thinking-state` — collapsible “thinking” indicator with optional reasoning steps, progressive reveal, sizes, and Alpine `neuraThinkingState`
- **Web Search**: New `neura::web-search` — streaming search UI with query label, source list states (`pending` / `loading` / `done`), autoplay / loop, and Alpine `neuraWebSearch`
- **Todo List**: New `neura::todo-list` — agent-style checklist with pending / active / done statuses, autoplay stepping, collapse, and Alpine `neuraTodoList`
- **File Diff**: New `neura::file-diff` — compact unified diff card (add / del / ctx rows, file header, +/- counts)
- **Image Generation**: New `neura::image-generation` — generating / done card with prompt, aspect presets, and resolution label
- **Orb CSS engine**: Pure-CSS orb variants (Lattice S1–S5, Lens B1–B5, Ring C1–C5, Helix G1–G5, Morph M1–M5) via `variant`, optional `pill` / `label`, backed by `OrbCssGeometry` and `neura::orb.css`
- **Button loading orb**: `loadingIndicator="orb"` (or config `button.loadingIndicator`) replaces the spinner with a CSS orb variant; `orbVariant` (default `S3`), `orbSize`, `orbColor` with size-aware defaults
- **i18n**: EN / FR strings for thinking, web search, todos, file diff, and image generation

### Changed

- **Vite plugin imports**: Relative TypeScript imports in the config-loaded plugin graph now use explicit `.ts` extensions for future Vite `configLoader: 'native'` compatibility
- **Feature loader**: Registers lazy Alpine features for thinking-state, web-search, and todo-list

## [2.0.16] - 2026-08-05

### Added

- **Rule Builder**: New `neura::rule-builder` — nested WHEN / THEN editor with AND/OR groups, locked conditions, multi-select chips, drag-reorder, and If true / If false action branches
- **Rule Builder fields**: Same field schema as Filters (`select` / `multiselect` / `text` + operators) for consistent filter/rule configs
- **Rule Builder actions**: Configurable THEN actions with typed params (`select` / `text`) and live binding via `wire:model` / `x-model` / `rule-builder-changed`
- **Rule Builder packs**: Size pack + `NeuraKitConfig::ruleBuilder()` / `PackResolver::ruleBuilderSize()`; i18n keys (en/fr) for when/then, combinators, and actions
- **Docs**: Atom page + Data nav entry (`docs.atoms.rule-builder`, premium) with expense-style demo

### Fixed

- **Rule Builder rail**: Connector used `flex-1 bg-edge` in a row flex and painted empty grey squares beside AND badges; replaced with a 1px dashed rail
- **Rule Builder Alpine**: Nested `x-if` shells left blank bordered rows; switched primary rule/group toggles to `x-show`
- **Rule Builder boot**: Eager-register `neuraRuleBuilder` so SPA / first paint no longer throws `neuraRuleBuilder is not defined`

## [2.0.15] - 2026-07-30

### Added

- **Emoji Picker**: New `neura::emoji-picker` — native text input with search, categories, recent picks, and insert-at-cursor; `variant="button"` trigger for composers (`for` target id, `emoji-select` event, `popupAlign` / `popupPlacement`, `closeOnSelect`)
- **Emoji data**: Bundled category catalog (`emoji-data`) with localStorage recents; lazy Alpine feature `neuraEmojiPicker` in the forms chunk
- **Wizard**: Compound API with `@aware` inheritance — set `steps`, `stepProperty`, `totalSteps`, `linear`, `color`, and `size` once on `neura::wizard`
- **Wizard steps**: `default` / `tabs` / `pills` indicators, linear furthest-step locking, keyboard tablist navigation, optional vertical `heading` / `subheading`
- **Wizard navigation**: Client-only mode (`:stepProperty="false"`), `showCounter`, and Alpine fallbacks when no Livewire binding is present
- **Wizard support**: `Support\Wizard\State` for step normalization, size tokens, and shared furthest-step scope keys

### Changed

- **Composer**: Reworked shell with `header` / `tools` / `submit` / `actions` slots, primary focus ring, auto-grow textarea, `submitOnEnter`, and quieter tool-button styling (pairs with emoji-picker button variant)
- **Spotlight manager**: Layout and AI response markup refresh for clearer command results and streaming replies
- **Orb**: Eager-loaded with the preloader (no longer a lazy widgets chunk) so the boot canvas paints on first frame
- **Feature loader**: Boot budget (~800ms) so hung lazy chunks cannot block Livewire/Alpine; late arrivals reinitialise themselves

### Fixed

- **Wizard (vertical)**: Replaced `1fr` grid rows with `auto` so intrinsically sized wizards no longer inflate page height / trigger a second document scrollbar
- **Preloader**: `maxWait` hard cap (default 2.5s) so a hung `window` load cannot leave the overlay up forever; hides after DOM is interactive + min duration
- **Orb**: Synchronous first paint before `requestAnimationFrame` so the preloader is never a blank canvas on boot

## [2.0.14] - 2026-07-29

### Added

- **Theme switcher `pullcord` variant**: `neura::theme-switcher variant="pullcord"` — Verlet hanging-cord toggle; pull past the detent (or click / Enter / Space) to flip light ↔ dark
- **PullCord options**: `embedded` (absolute inside a relative preview), `noEntrance`, `ariaLabel`, and physics overrides (`gravity`, `damping`, `iterations`, `stretchMax`)
- **PullCord CSS vars**: Position and ink via `--nk-pullcord-top`, `--nk-pullcord-right`, `--nk-pullcord-z`, `--nk-pullcord-ink` on any ancestor
- **Theme switch animations**: View Transition reveal when toggling light / dark / system — `circle`, `blur-circle`, `qr-scan`, `polygon`, `polygon-gradient`, `gif`, or `none` (inspired by [react-theme-switch-animation](https://github.com/MinhOmega/react-theme-switch-animation)); ignored for the pullcord variant
- **`neura::theme-switcher` `animation` prop**: Per-instance animation via `data-nk-theme-animation` (default `circle`); works with `dropdown`, `stacked`, and `inline` variants
- **`$theme` API**: Pass a click `$event` (or element / coordinates) so the reveal originates from the control — `$theme.toggle($event)`, `$theme.dark($event)`, `$theme.light($event)`, `$theme.system($event)`
- **`$theme.configure()`**: Kit-wide defaults (`animationType`, `duration`, `easing`, `blurAmount`, `gifUrl`, …); `$theme.animation()` reads the active config
- **System preference**: When stored theme is `system`, OS light/dark changes animate through the same View Transition path

### Changed

- **JS runtime**: Reorganized `resources/js/globals/` into `features/` (system, overlays, forms, data, media, chart, editor, flow) with a `runtime/loader` that detects Alpine factories on the page and lazy-loads only what is rendered
- **Vite chunks**: Collapses lazy features into five named bundles — `neura-forms`, `neura-widgets`, `neura-overlays`, `neura-editor`, `neura-flow` — instead of one tiny file per component
- **Eager surface**: Theme, toast, clipboard, translations, icons, preloader, and the `@neuraKit` overlay managers (modal / sideover / spotlight) stay in the entry chunk
- **Editor**: Replaced Tiptap and Editor.js with the kit’s dependency-free **native editor** (`neura::editor` / `nativeEditor`) — A4 pages, toolbar, uploads, and optional Paperdoc export/import
- **Chart**: Replaced Chart.js with the kit’s dependency-free **native chart** (`neura::chart` / `chartComponent`) — line, bar, pie, and doughnut on canvas
- **Plugin entry**: `resources/js/index.ts` exports the Vite plugin and presets only — it no longer side-imports the browser runtime (avoids `window is not defined` when Vite loads the config)

### Removed

- **Lottie**: `neura::lottie` component and `lottie-web` integration removed
- **Tiptap**: Editor variant, Blade views, and related JS removed
- **Editor.js**: Editor variant, Blade views, `editorjs` theme CSS, and related JS removed
- **Chart.js**: Chart.js adapter and third-party chart dependency removed

### Fixed

- **Boot race**: Top-level `await boot()` does not delay `DOMContentLoaded`; Livewire’s classic script would start Alpine before feature factories registered. `Livewire.start` is now wrapped so Alpine walks the DOM only after needed chunks have loaded
- **Late SPA features**: Feature modules register via `onAlpineInit` so factories still attach after Alpine has already started (e.g. Livewire navigate)
- **Color picker**: Removed `$wire` from the Alpine data object — `JSON.stringify` of the Alpine scope was hitting Livewire’s `$wire` proxy and requesting a non-existent `toJSON` component method

## [2.0.13] - 2026-07-28

### Added

- **Contribution Graph**: New `neura::contribution-graph` GitHub-style year heatmap (`data` as `Y-m-d => count` or `{ date, count }`), with month / weekday labels, Less→More legend, `color` (`green` / `primary` / `emerald`), `size` (`sm` / `md` / `lg`), `from` / `to`, custom `thresholds`, and `ContributionGraphBuilder`
- **Preloader**: New `neura::preloader` full-page boot overlay with brand, orb or spinner indicator, optional auto-dismiss after window load, and manual `NeuraKitPreloader.show()` / `hide()` control
- **File Manager sortable**: Drag to reorder siblings or drop onto a folder to move; `sortable` prop (default `true`), `sort="manual"` for custom order, and `file-manager:reorder` / `file-manager:move` events
- **i18n**: Contribution graph strings (total / per-day tooltips, weekday labels, Less / More) and file manager manual-order / moved / reordered labels (EN + FR)

### Improved

- **File Manager (grid)**: Folder drop targets treat most of the tile as `inside` (thin left/right edges only for sibling reorder), matching Finder / Explorer icon-view behaviour

### Changed

- **Support layout**: `ContributionGraphBuilder` → `Support/ContributionGraph/`; `ChunkedTemporaryFile` → `Support/Dropzone/` (namespaces updated accordingly)

## [2.0.12] - 2026-07-28

### Added

- **File Manager**: New `neura::file-manager` browser with list / grid views, breadcrumbs, local or remote search (folder or whole-tree scope), selection, details panel, upload / create / download / delete / rename affordances, and size / color / rounded / shadow packs
- **Dropzone packs**: Size and color packs (`Packs\Dropzone`) plus `PackResolver::dropzoneSize()` / `dropzoneColor()` so dropzone density and ink follow config
- **Dropzone previews**: Split list (`dropzone.item`) and grid (`dropzone.tile`) partials with `previewMode` (`list` / `grid`; grid by default for multiple image uploads)
- **i18n**: English and French strings for file manager and dropzone (upload status, ETA, empty folder, search scope, selection, sort / view labels, …)

### Improved

- **Dropzone**: Reworked Alpine controller — chunked upload with retry, concurrency, cancel / retry actions, duplicate / empty / max-files guards, progress + ETA messaging, and clearer accept / max-files hints
- **Layout header**: Tighter mobile padding and gaps, `min-w-0` / overflow handling so brand and actions no longer crowd the bar
- **Sidebar toggle**: Resolves `toggle()` from the nearest `[data-slot=layout]` Alpine scope (works when the button is outside the layout `x-data`), with `type="button"` and `aria-label`
- **Tokens**: Lighter `--nk-surface-inset` and stronger `--nk-separator` so recessed panels stay bright while hairline dividers remain readable on white

### Fixed

- **Layout main**: Dropped `max-h-screen` so nested scroll regions (e.g. docs) are not clipped to the viewport
- **Sidebar**: Uses `min-h-0 h-full` instead of `min-h-[calc(100vh-var(--header-height))]` for correct flex height inside the layout grid
- **Layout data attributes**: `data-in-mobile` / `data-in-tablet` / `data-collapsed` / `data-sidebar-open` bind to `null` when false so CSS attribute selectors match only active states

## [2.0.11] - 2026-07-24

### Added

- **Orb**: New `neura::orb` canvas “thinking” indicator with six states (`working`, `searching`, `solving`, `listening`, `composing`, `shaping`), configurable `size` / `speed`, and a semantic `color` prop (`foreground`, `primary`, `success`, `danger`, …) driven by `currentColor` so ink follows light and dark themes live
- **Icon set (Neura)**: First-party SVG icon set (`neura::icons.*`) with line / fill variants, optional `set="neura"`, and auto-resolve when the name is unique to Neura
- **Icon animations**: Presets via `animate` + `trigger` (`spin`, `pulse`, `ring`, `float`, `blink`, `beat`, `bounce`, `nudge`, `open`, `wiggle`, `shake`, `pop`, `swing`, `draw`) with loop / hover / once triggers; draw-on plays once when the icon enters the viewport (`NeuraKitIcons`)
- **Icon stack**: New `neura::icon-stack` isometric stacked-panel frame with size and color packs for decorative empty states
- **Event calendar**: New `neura::event-calendar` with month / week / day / agenda views, mini calendar, configurable hours, and size / rounded / shadow packs

### Improved

- **Orb**: Theme switches update ink every frame (no longer stuck on the color read at init)
- **Icons**: Animation CSS gated with `data-play` / triggers so draw-on and loop presets behave predictably across builds

## [2.0.7] - 2026-07-20

### Added

- **Filters**: New `neura::filters` component for building multi-condition filter bars (select, multiselect, and text fields with operators, search, and clear-all)
- **Select actions & panels**: `neura::select.action`, `neura::select.panel`, and `neura::select.option-action` for trigger actions, nested option panels, and per-option actions
- **Select options**: Prefix / suffix slots on options for icons and inline actions
- **Calendar**: Multi-month layout (`months`), caption dropdowns, date presets, per-day labels, event markers, and optional Today / Reset controls (`showToday`, `showReset`)
- **Spotlight AI**: `SpotlightAiContext` helper for streaming replies, suggesting actions, and building chat messages from query history
- **PackResolver**: `roundedToken()`, `roundedSides()`, `otpInputRounded()`, and `otpGroupRounded()` — complete Tailwind class literals for directional / OTP rounding
- **i18n**: English and French strings for filter operators (`is`, `contains`, `startsWith`, …), `today`, `reset`, `clearAll`, and `selectedCount`

### Improved

- **Calendar**: Loading skeletons for presets and grid while data settles; clearer Today / Reset and preset affordances
- **Select (multiple)**: Keeps the search query after each pick so users can continue filtering without retyping
- **Select trigger**: Server-rendered placeholder text and muted styling until a value is selected (avoids empty flash before Alpine hydrates)

### Fixed

- **Autocomplete**: No longer opens with the full unfiltered list during the debounce window — filters (or closes) before showing results
- **Input**: `wire:` / `x-` bindings stay on the inner `<input>` instead of being merged onto the wrapper
- **OTP**: Rounded corners on first/last cells and separator neighbors resolve via PackResolver (Tailwind-scannable classes)
- **Phone input**: Country selector and number field use full rounded token + `rounded-*-none` instead of brittle string replacement on the class name

## [2.0.6] - 2026-07-05

### Fixed

- **Select / Input / Textarea**: `rounded` and `shadow` now read from `config/neura-kit.php` via `PackResolver` — previously hardcoded so global `style.rounded` / `style.shadow` were ignored
- **Card / Dropdown / Modal**: same fix for `rounded` and `shadow` defaults (`card`, `dropdown`, `modal-manager` included)
- **Tags input / Phone input / Color picker / Checkbox**: form controls now inherit `input` or component config for `rounded` and `shadow`
- **Avatar / Popup / OTP**: `rounded` and `shadow` now read from component config (`avatar`, `popup`, `otp`)
- **Button**: `shadow` now reads from config (`global` by default); ghost/soft variants stay flat
- **Select options**: tighter checkbox-to-label spacing (2-column layout, smaller checkbox, reduced padding/gap)
- **Autocomplete / Calendar / Rich Editor / Dropzone / Fieldset**: `rounded` and `shadow` now read from config (`popup`, `rich-editor`, `dropzone`, `fieldset`, or `input` aliases)
- **Phone / Tags / Color picker popups**, **Input prefix/suffix**, **Switch thumb**, **Radio cards/segmented**: wired to `popup`, `input`, or `toggle` config
- **Alert / Callout / Toast / Dialog / Empty State / Sideover**: `rounded` and `shadow` now read from component config; **Popover** uses `popup` config; **Progress** bar radius reads from `progress` config (default `full`)
- **Skeleton / Lottie**: skeleton `rounded` reads from config for `button`, `card`, and `image` variants (circles stay `full`); lottie SVG drop-shadow reads from `lottie` config
- **Table / Chart / Tree / Flow / Kanban / Image Gallery / Tabs**: `rounded` and `shadow` now read from component config; table defaults inherit global style; table relation-count popover uses `popup` config
- **Badge**: removed hardcoded `md` fallback — uses config default (`global`)
- **Command / Spotlight / Composer / Context Menu**: `rounded` and `shadow` now read from component config; **Context Menu** aliases `dropdown` config; **Button** hardcoded `lg` rounded fallback removed
- **Badge / Alert / Navlist / Avatar config**: default `rounded` (and `shadow` for avatar) is now `global` instead of a fixed size
- **Input / Card / Dropdown config**: default `shadow` is now `global` (inherits `style.shadow`) instead of a fixed value

## [2.0.5] - 2026-06-28

### Added

- **Wizard navigation**: `cancelVariant`, `previousVariant`, `nextVariant`, `finishVariant`, and `completeVariant` props to customize button styles (`ghost`, `soft`, `outline`, `primary`, `primary-soft`, etc.)

## [2.0.4] - 2026-06-29

### Fixed

- **Wizard**: Replaced Alpine `x-if` with `x-show` on `wizard.steps` and `wizard.navigation`, and added `wire:ignore` — prevents duplicated back buttons and step checkmarks after Livewire re-renders (e.g. clicking Continue)

## [2.0.3] - 2026-06-29

### Fixed

- **Table (Livewire)**: `variant()`, `rounded()`, `shadow()`, and `density()` now read defaults from `config/neura-kit.php` via `PackResolver::componentDefault()` — previously hardcoded to `default` / `xl` / `sm` / `normal`, so global table config (e.g. `variant => minimal`) was ignored

## [2.0.2] - 2026-06-29

### Added

- **Dynamic style packs** for components previously hardcoded outside `config/neura-kit.php`:
  - **Navlist**: `sizes`, `colors`, `variants`, and `rounders` packs with config defaults
  - **Navbar**: `items` pack for active/hover/icon styling
  - **Tabs**: `variants` pack (`line`, `pills`)
  - **Link**: `variants` pack (`default`, `ghost`, `soft`)
  - **Callout**: `colors` pack aligned with semantic variants
  - **Table** and **Wizard**: packs registered in config; table reads packs from config via `PackResolver`
- **`PackResolver` helpers**: `navlistSize`, `navlistColor`, `navlistVariant`, `navbarItem`, `tabsVariant`, `linkVariant`, `calloutColor`, `tablePack`
- **Global helpers**: `neura_navlist_size`, `neura_navlist_color`, `neura_tabs_variant`, `neura_callout_color`

### Changed

- **Navlist**, **navbar**, **tabs**, **link**, and **callout** Blade views now resolve styles from config packs and `neura_config()` defaults
- **Wizard** step colors default from `neura-kit.wizard` config

## [2.0.1] - 2026-06-28

### Fixed

- **Error component**: Slot content (e.g. `<neura::error>Message</neura::error>`) now renders inside the error wrapper with red styling and `data-slot="error"` — previously only `name` and `messages` props triggered display, so field documentation examples showed no styled error text

## [2.0.0] - 2026-05-21

**Open source release.** Neura Kit is now distributed under the [MIT license](LICENSE). No license key, activation command, or vendor dashboard is required — install via Composer and use all components out of the box.

### Removed

- **License system**: Removed activation flow, license API client, `neura-kit:activate`, `neura-kit:license:status`, and related helpers (`neura_license`, `neura_is_activated`)
- **Dependencies**: Removed unused `lorisleiva/laravel-actions` requirement

### Changed

- **Distribution**: Package is open source (MIT); `composer.json` license aligned with `LICENSE`
- **Boot**: Neura Kit always boots fully without license checks or first-party bypass
- **Install**: `neura-kit:install` and `neura-kit:install-dependencies` no longer require or mention license activation

### Added

- `Neura\Kit\Support\Security\SafeUrlValidator`, `UploadMimeValidator`, `LivewireMethodName`
- Editor.js toast bridge (`notifier-bridge.ts`) routing notifications to `NeuraKitToast`

### Fixed

- **Editor.js**: Upload/error notifications now use Neura Kit toasts instead of native Editor.js notifier styling
- **Editor.js**: Fixed 401 on image upload when used on public pages (docs) — route middleware defaults to `web` instead of `web,auth`; fetch sends session cookies (`credentials: 'same-origin'`)
- **Editor.js**: Invalid image blocks from failed uploads are stripped on load to prevent "Block image skipped" errors

### Security

- **Routes**: Upload and editor utility routes use configurable middleware + throttle (`NEURA_KIT_ROUTE_MIDDLEWARE`, default `web`; set `web,auth` when routes must require authentication)
- **Editor.js**: Remote image download disabled by default (`NEURA_KIT_EDITOR_ALLOW_REMOTE_IMAGES`); SSRF protections via `SafeUrlValidator` and HTTP client when enabled
- **Chunk uploads**: Optional server-side MIME allowlist (`NEURA_KIT_UPLOAD_ALLOWED_MIMES`) validated per chunk and on assembled files
- **XSS**: Select option labels and tags-input suffix now escaped; Spotlight AI markdown output sanitized (HTML escape + safe link URLs)
- **Clipboard**: Livewire callback method names validated before JS injection
- **Image storage**: Filename extension derived from detected MIME instead of client extension only

## [1.1.17] - 2026-04-07

### Added
- **Laravel 13 support**: Added `^13.0` constraint for `illuminate/support` and `illuminate/view`
- **orchestra/testbench**: Added `^11.0` constraint for Laravel 13 compatibility

## [1.1.16] - 2026-03-06

### Fixed
- **ActivateCommand**: License key not found despite being set in `.env`
  - Replaced `getenv('NEURA_KIT_LICENSE_KEY')` with `env() ?: getenv()` — Laravel's Dotenv uses immutable mode by default and does not populate `getenv()`, so the key was invisible to the command
- **ActivationClient**: Same `getenv()` fix for `NEURA_LICENSE_TOKEN`, `COMPOSER_HOME`, `HOME`, and `COMPOSER_AUTH`
- **DomainDetector**: Same `getenv()` fix for `NEURA_KIT_DOMAINS`

## [1.1.15] - 2026-03-06

### Improved
- **Clipboard**: Focus-trap-aware fallback so copy works inside sideovers and modals
  - `copyToClipboard()` now detects the active dialog (`[role="dialog"][aria-modal="true"]`) and appends the fallback textarea inside it so the focus trap does not steal focus; falls back to `document.body` if needed
  - Fallback uses `execCopyInContainer(text, container)` with high z-index and `pointer-events:none` for reliable `execCommand('copy')` in all contexts
  - iOS handling preserved (range/selection); same success/error events (`clipboard:copied`, `clipboard:error`)
- **ClipboardCall (PHP)**: Single uniform API for all copy use cases
  - `$this->clipboard()->copy($text)` works from pages, modals, and sideovers via injected `window.Clipboard?.copy()`; JS module handles context automatically
  - DocBlocks and code cleanup for `copy()`, `copyWithCallback()`, `copyWithErrorHandling()`

### Fixed
- **Clipboard**: Copy in sideovers no longer fails when Clipboard API is unavailable or user activation has expired — fallback now runs inside the dialog container so focus trap allows the copy to succeed

## [1.1.14] - 2026-03-01

### Fixed
- **Table**: Bulk actions dropdown and bulk selection banner now react correctly to row selection
  - Toolbar: use `$this->selected` instead of `$selected` so the bulk actions button is enabled when rows are selected
  - Bulk banner: use `$this->selected`, `$this->selectAll`, `$this->selectPage` so the selection banner and "Select all" link display correctly

## [1.1.13] - 2026-03-01

### Improved
- **Design tokens**: Coherent semantic color system
  - Documented logic in `resources/css/app.css`: surface (base), surface-inset (recessed, always darker than surface), surface-raised (elevated), edge/separator (borders and soft dividers), hover/active (interactive states)
  - Light mode: aligned luminance scale (surface 1 → separator 0.96 → hover 0.97 → active 0.95 → surface-inset 0.94 → edge 0.88)
  - Dark mode: surface 0.13, surface-inset 0.10 (recessed), surface-raised 0.17, edge/separator as opacity steps
- **Divider**: Uses `bg-edge` instead of `bg-surface-inset` for horizontal/vertical lines so divider color matches navlist timeline
- **Timeline**: Vertical and horizontal variants use `bg-edge` instead of `bg-surface-inset` for consistent line color with navlist and divider
- **Editor (Tiptap toolbar)**: Vertical separators between icon groups use `bg-edge` instead of `bg-surface-inset` for visual consistency

## [1.1.12] - 2026-02-27

### Improved
- **Layout**: Header, main, and layout variants now use array-based class binding with `$attributes->class()`
  - Header: sticky and backdrop classes are conditional via `'sticky top-0 bg-surface backdrop-blur-xl' => $sticky` for correct merging with consumer classes
  - Main: class list split into array for consistency
  - Layout index: theme classes applied via `$attributes->class($themeClasses)` before merging style
  - Variants (`with-sidebar-header`, `with-sidebar-only`, `without-sidebar`): long class strings refactored into multi-line arrays for readability and easier maintenance; same behavior, cleaner templates

## [1.1.11] - 2026-02-27

### Improved
- **Blade components**: All neura view components now use `$attributes->merge(['class' => '...'])` instead of `$attributes->class([...])`
  - Enables proper class merging: parent `class` passed to components (e.g. `<neura::sideover.header class="custom">`) is merged with default classes for easier style overrides
  - Affects sideover (header, body, footer), modal parts, and all other neura Blade components (accordion, badge, box, button, callout, calendar, checkbox, command, container, divider, empty-state, field, grid, heading, icon, input, label, layout, link, navlist, navbar, sidebar, tabs, tree, wizard, etc.)

## [1.1.10] - 2026-02-24

### Added
- **Kanban**: Card click handler via `onCardClick` prop
  - Pass a Livewire method name (e.g. `onCardClick="openCard"`) to call when a card is clicked
  - Method receives `(card, columnIndex, cardIndex)` — card data, column index, and card index
  - Uses `$wire.call()` when available (inside Livewire component with `wire:model`), falls back to `$dispatch('kanban-card-clicked')` for non-Livewire contexts
  - Clicks after drag-and-drop are ignored via `justDragged` flag
  - Adds `cursor-pointer` when `onCardClick` is set and `draggable` is false

## [1.1.9] - 2026-02-24

### Added
- **Layout**: Theme variants via `theme` prop
  - `default` — global design tokens
  - `contrast` — dark sidebar & header, light main (strong separation)
  - `muted` — light sidebar & header frame, darker main content well (inset effect)
  - `accent` — colored sidebar & header with customizable tint via `accentColor` prop
  - CSS variables overridden on `[data-slot="sidebar"]`, `[data-slot="header"]`, and `[data-slot="main"]` for each theme
- **Layout**: Accent color customization via `accentColor` prop
  - Supports: `blue`, `indigo`, `purple`, `rose`, `red`, `orange`, `green`, `teal`, `cyan`
  - Light mode: sidebar & header use light tinted backgrounds (`oklch(0.97 0.012 hue)`)
  - Dark mode: sidebar & header use dark tinted backgrounds (`oklch(0.16 0.025 hue)`)
  - Dynamically injects `--nk-accent-surface`, `--nk-accent-surface-dark`, `--nk-accent-separator` CSS variables

### Improved
- **Design tokens**: Dark mode darker and opaque
  - `--nk-surface`, `--nk-surface-raised`, `--nk-surface-inset` use solid oklch values (no transparency)
  - Edge and separator opacities slightly increased for better visibility
- **Table**: Variant pack uses semantic design tokens
  - All variants (default, striped, minimal, flat, bordered, elevated) use `bg-surface`, `border-edge`, `border-separator`, `bg-surface-inset`, `bg-hover`, `bg-active` instead of hardcoded colors
  - Ensures table styling follows theme and dark mode automatically
- **Layout**: Main content area uses `bg-surface` for consistent theming
- **Layout**: Header adapts to all themes (contrast, muted, accent)
  - Contrast theme: header uses same dark background as sidebar
  - Muted theme: header uses same light background as sidebar
  - Accent theme: header uses same tinted background as sidebar in both light and dark modes
- **Layout**: Simplified accent color system
  - Reduced from 5 CSS variables to 3 (`--nk-accent-surface`, `--nk-accent-surface-dark`, `--nk-accent-separator`)
  - Header and sidebar now share the same accent color values for visual consistency

### Fixed
- **Layout**: CSS cascade issue with theme token overrides
  - Theme CSS rules now directly override `--color-*` tokens instead of `--nk-*` tokens
  - Prevents eager resolution of `var()` references that broke descendant theme overrides
- **Layout**: Muted theme dark mode text colors
  - Added explicit `--color-fg`, `--color-fg-secondary`, `--color-fg-muted` overrides for light text on dark sidebar/header backgrounds

## [1.1.8] - 2026-02-24

### Fixed
- **Table**: Dark mode backgrounds now opaque
  - Variant pack (default, striped, flat, bordered, elevated) uses solid `dark:bg-neutral-900` for wrapper/toolbar/footer and `dark:bg-neutral-800/60` for thead instead of transparent `dark:bg-white/[0.02]`

### Added
- **Table**: Full-height mode via `fullHeight()` method
  - Override `fullHeight()` to return `true` so the table fills available height without exceeding the viewport
  - Wrapper uses `flex flex-col h-full`; table body uses `flex-1 overflow-auto` for internal scroll (toolbar and footer stay fixed)
  - Parent container must have a defined height (e.g. `h-screen`, `min-h-0` in a flex layout)

## [1.1.7] - 2026-02-24

### Fixed
- **Table**: Column visibility and bulk action dropdowns no longer clipped by table container
  - Removed `overflow-hidden` from wrapper; toolbar uses `z-20` to stack above sticky `<thead>` (`z-10`)
  - Table scroll area uses `overflow-x-auto overflow-y-visible` to allow horizontal scroll without clipping dropdowns
- **Dropdown**: `handleFocusInOut` guarded with `!this.open` and null checks on `$refs` to prevent Alpine errors

### Added
- **Table**: Borderless mode via `bordered()` method
  - Override `bordered()` to return `false` in your table class to remove all borders (wrapper, rows, toolbar, footer)
  - Works with any variant; keeps background and hover styles intact

## [1.1.6] - 2026-02-23

### Improved
- **Chart**: Modern UI aligned with neura-kit design system
  - Tooltip: glass-style background (light/dark), subtle border, rounded corners, theme-aware text colors
  - Legend: point-style circles, Inter font, improved spacing and alignment
  - Axes: no axis borders, subtle grid (Y only), tick colors follow theme
  - Points: hidden by default, appear on hover with larger hit area; line charts use smooth curves
  - Bar/arc: rounded corners, arc border and hover offset for pie/doughnut
  - Variant styling: compound shadows and borders consistent with Card component
- **Flow**: Node drag-to-move and edge recalculation
  - Nodes can be dragged to reposition; pointer capture bypasses library’s event stop
  - Drag is zoom-aware (delta divided by zoom level for correct placement)
  - Edge paths (Bézier) recalculate in real time while dragging
  - Cursor: grab / grabbing; selected nodes show subtle outline
  - Flow CSS: removed `pointer-events-none` on nodes container; added grab cursor and node selection styles

## [1.1.5] - 2026-02-23

### Added
- **Table Style Packs**: Composable design tokens for table appearance
  - `Variant` pack: default, striped, minimal, flat, bordered, elevated
  - `Rounded` pack: none, sm, md, lg, xl, 2xl
  - `Shadow` pack: none, xs, sm, md, lg, xl
  - `Density` pack: compact, normal, comfortable (padding and text size)
  - Override `variant()`, `rounded()`, `shadow()`, `density()` in your table class
- **Table Enums**: Type-safe style configuration via `Neura\Kit\Enum\Table\*`
  - `Variant`, `Rounded`, `Shadow`, `Density` enums for IDE autocompletion
  - Methods accept `string|Enum`; plain strings still supported for backward compatibility

### Improved
- **Table Structure**: Modular sub-components in `table/parts/`
  - `toolbar`, `header`, `row`, `cell`, `bulk-banner`, `empty`, `pagination`, `filter-input`, `action`
  - Main `index.blade.php` acts as orchestrator; cleaner separation of concerns
  - References updated: `neura::table.toolbar` → `neura::table.parts.toolbar`, etc.

## [1.1.4] - 2026-02-23

### Improved
- **Translations API**: Efficient cache lifetimes and ETag support
  - `Cache-Control: public, max-age=86400, stale-while-revalidate=604800` (1 day cache, 7 days revalidate)
  - ETag header for conditional requests; responds with `304 Not Modified` when unchanged (saves bandwidth)
- **Build**: Vendor chunk splitting for better browser caching
  - Separate chunks for TipTap, EditorJS, Chart.js, Lottie, Flow, Highlight.js (smaller main bundle, cacheable vendors)
  - `data-nk-*` markers on component views (chart, flow, editor, dropzone, color-picker, phone-input, tree, lottie) for future optimizations

## [1.1.3] - 2026-02-23

### Improved
- **Dropdown**: Panel and items aligned with neura-kit design system
  - Panel: subtle borders (`border-black/[0.06]` / `dark:border-white/[0.08]`), compound shadows, increased padding and min-width
  - Items: semantic colors (`text-fg`, `hover:bg-hover`), smaller text (`text-[13px] leading-snug`), `text-fg-muted` for icons
  - Separator uses opacity-based neutrals for consistency
- **Dropdown submenu**: Same styling as main dropdown; trigger and chevron use design tokens
- **Context menu**: Matching panel borders/shadows, item text size and colors, separator styling

## [1.1.2] - 2026-02-23

### Fixed
- **Table**: Columns no longer overflow the container when there are many columns
  - Wrapper uses `overflow-x-auto` for horizontal scrolling
  - Table uses `min-w-max` so column widths are preserved and scrollbar appears when needed

## [1.1.1] - 2026-02-23

### Improved
- **Card**: Border and shadow refinements
  - Compound shadows with separate light/dark opacity for cleaner depth
  - Subtle borders using opacity-based neutrals (`border-black/[0.06]`, `ring-1` for crispness)
  - Outline variant uses dashed border to distinguish from solid bordered look
  - Flat variant uses subtle tinted background (`bg-neutral-50` / `dark:bg-white/[0.03]`) vs ghost (transparent)
- **Sidebar Toggle**: Twenty CRM–style and behavior
  - Desktop: chevron icon with rotation when collapsed, subtle hover (opacity, scale), appears on sidebar brand hover
  - Mobile: hamburger icon in header, compact rounded button
  - Toggle hidden when layout is not collapsable

### Removed
- **Card**: `bordered` variant removed to simplify API; use `default` or `outline` instead. Existing `variant="bordered"` falls back to default styling.

## [1.1.0] - 2026-02-23

### Added
- **Table Inline Editing**: Editable columns for inline data modification (inspired by Twenty CRM)
  - `Column::editable()` fluent method with support for `text`, `number`, `date`, `select`, `textarea`, and `boolean` types
  - `Table::updateField()` server-side method for persisting changes (Eloquent & Query Builder)
  - Alpine.js-powered editing UX: click to edit, Enter to save, Escape to cancel, blur to save
  - Pencil icon indicator on row hover for editable cells
  - Boolean columns toggle on click without entering edit mode
  - Select columns with configurable options via `editableOptions`
- **Flow Connectable Nodes**: Interactive edge creation via click-to-connect handles
  - Source (bottom) and target (top) circular handles on each node
  - Click-based connection workflow: click source → click target → edge created
  - Visual feedback during connection: pulsing target handles, highlighted source node
  - Escape key to cancel in-progress connections
  - Duplicate edge prevention
- **Navlist**: New `label` and `separator` subcomponents
- **Sideover**: Header, footer, body, and close subcomponents

### Improved
- **Theme**: Fixed flash of dark mode (FOUC) on page refresh in light mode
  - Set `document.documentElement.style.colorScheme` in inline script before CSS loads
  - Synced `color-scheme` on dynamic theme changes in `theme.ts`
- **Sideover**: Multiple improvements
  - Header height synchronized with layout header (`h-16` / 4rem)
  - Fixed missing enter transition on open (staggered state with `requestAnimationFrame`)
  - Mobile responsive: full-width on small screens, backdrop overlay with blur, safe area padding in footer
  - Push-content mode improvements
- **Flow Component**: Visual overhaul for light and dark modes
  - Opaque node cards (override transparent `bg-surface` with explicit colors)
  - Improved edge paths with hover effects, color transitions, and arrowhead markers
  - Custom background dot pattern for light/dark modes
  - Connection handle animations (scale, glow, pulse)
- **Spotlight / Command Priority**: Keyboard shortcut conflict resolution
  - Command palette takes priority over spotlight when both share the same shortcut (e.g. `Ctrl+K`)
  - `window.__nkCmdHandled` flag prevents spotlight from opening when a command palette already handled the shortcut
  - Spotlight dispatches `command-close-all` to close any open command palette when no conflict
- **Component Styling**: Broad UI refinements across 100+ component views
  - Refactored color packs for Avatar, Badge, Button, Input, and Wizard with explicit Tailwind classes
  - Updated Blade views for consistency: Accordion, Box, Calendar, Card, Chart, Checkbox, Color Picker, Command, Composer, Context Menu, Dialog, Divider, Dropdown, Dropzone, Editor, Empty State, Fieldset, Image Gallery, Input, Kanban, KBD, Layout, Modal, Navlist, OTP, Phone Input, Popup, Progress, Radio, Section, Select, Sidebar, Skeleton, Switch, Table columns, Tabs, Tags Input, Textarea, Theme Switcher, Timeline, Tree, Wizard
  - EditorJS theme CSS refactored

### Fixed
- **Theme**: Browser `color-scheme` now set immediately, preventing native dark scrollbars/backgrounds flash
- **Sideover**: Enter transition now works reliably (DOM renders before animation starts)
- **Spotlight + Command**: Both no longer open simultaneously on `Ctrl+K` when a command palette is present
- **Table**: Fixed `@js()` parse error in Blade (replaced with `Js::from()`)

## [1.0.48] - 2026-02-19

### Added
- **Sideover**: Full sideover (drawer) panel system
  - `SideoverManager` Livewire component for managing sideover lifecycle and stack
  - `SideoverComponent` base class with configurable side, width, close behavior, and stack navigation
  - `SideoverCall` fluent API (like `ModalCall`) for opening sideovers from Livewire components
  - `sideover()` method added to `InteractsWithNeuraKit` trait — chain `->side()`, `->width()`, `->with()`, `->open()`
  - `SideoverComponent` contract interface
  - Alpine.js `sideoverManager` data component with stack, transitions, focus trap, and loading state
  - `NeuraKitSideover` global JS API (`open`, `close`, `goBack`)
  - Sideover config section in `neura-kit.php` with component defaults (side, width, close behaviors)
  - Sideover manager Blade view with backdrop, slide transitions, and dynamic width classes
  - Registered `neura-kit.sideover-manager` Livewire component in service provider
  - Added `@livewire('neura-kit.sideover-manager')` to `neura-kit-managers` Blade
- **Flow**: Alpine Flow integration for workflow/flowchart UI
  - Added `@copyfactory/alpine-flow` dependency
  - Flow CSS theme and JS global import

### Fixed
- **SideoverManager**: Width override now properly recalculates `widthClass` when `width` attribute is passed at open time
- **ActivateCommand**: Added error logging on unexpected activation failures

### Improved
- **EditorJS theme**: Refactored inline color overrides to Tailwind `@apply` directives

## [1.0.47] - 2026-02-06

### Improved
- **Table**: Notion/Twenty-style UI overhaul
  - Flattened container with subtle border and rounded corners
  - Sticky header with backdrop blur, uppercase text, and wider tracking
  - Subtle row dividers and hover effects for better readability
  - Refined column resizer (thinner, rounded, hover-activated)
  - Improved empty state with centered icon
  - Compact pagination with minimalist page buttons and icon-only arrows
- **Table Columns**: Enhanced default column with dash placeholder, alignment, truncate, and hover-copyable support
- **Table Actions**: Color variants now properly applied (primary, danger, success, warning, info, ghost, secondary)
  - Icon-only compact buttons with variant-aware hover colors
  - Popover-based tooltips using `variant="tooltip"` for clean, compact display
  - Actions fade in on row hover for a cleaner table look
- **Popover**: Improved hover behavior and UI
  - Hover delay (75ms show, 150ms hide) to prevent flickering
  - Overlay stays open when mouse moves from trigger to overlay
  - `matchWidth` prop to match overlay min-width with trigger width
  - `inline-flex` trigger for correct width adaptation
- **Popup**: Enhanced visual styling
  - New `tooltip` variant for small, dark tooltips
  - Smoother transitions with subtle scale animation (`scale-[0.97]`)
  - Added `ring-1` for extra crispness and refined dark mode shadows
  - Custom scrollbar styling

## [1.0.46] - 2026-02-06

### Improved
- **Spotlight**: Modes are now dynamic — only modes with registered providers/commands are shown
  - Search tab hidden when no search providers or commands are registered
  - Command tab hidden when no commands are registered
  - AI tab hidden when no AI providers are registered
  - Mode tabs, keyboard shortcuts, and footer hints adapt automatically
  - `nextMode()` cycles only through available modes
  - `setMode()` rejects unavailable modes
  - `open()` falls back to first available mode
- **Clipboard**: Enhanced module with better reliability and feedback
  - Added `Clipboard.read()` for reading from clipboard (with permission handling)
  - Added `clipboard:copied` and `clipboard:error` custom events on `document` for UI feedback
  - Prevented double Alpine registration with guard flag
  - Improved `x-clipboard` directive validation (null/empty check)
  - All code properly encapsulated inside environment guard
  - Added `on()` method to LivewireAPI type definition

## [1.0.45] - 2026-02-06

### Added
- **Spotlight**: AI providers system for streaming AI responses
  - `SpotlightAiProvider` base class and `Contracts\SpotlightAiProvider` interface
  - `registerAiProvider()` / `registerAiProviders()` on `SpotlightRegistry`
  - AI response streaming with `spotlight:stream` and `spotlight:ai-complete` events
  - Custom AI view support via `SpotlightConfig::$aiView`
  - Dedicated AI response Blade partial (`ai-response.blade.php`)
- **Spotlight**: Search providers system for custom search sources
  - `SpotlightSearchProvider` base class and `Contracts\SpotlightSearchProvider` interface
  - `registerSearchProviderClass()` / `registerSearchProviderClasses()` on `SpotlightRegistry`
  - Priority-based provider sorting and `canHandle()` filtering
- **Spotlight**: `make:spotlight` artisan command to generate commands, search providers and AI providers
- **Spotlight**: `SpotlightConfig` configuration class with full panel customization
  - Panel position (`top` / `center`), panel size (`sm` to `xl`)
  - Per-mode placeholders, enabled modes/groups, keyboard shortcuts
  - Recent searches, debounce, max results settings
- **Spotlight**: `SpotlightResult` factory methods — `url()`, `action()`, `event()`, `livewire()`, `command()`, `copy()`, `modal()`, `javascript()`
- **Spotlight**: Enums for `SpotlightActionType`, `SpotlightGroup`, `SpotlightMode`
- **Spotlight**: `SpotlightCommand` enhanced with `matches()`, `getMatchScore()`, `toResult()`, group/icon/shortcut support
- **Spotlight**: `SpotlightCall` fluent API — `search()`, `command()`, `ai()`, `placeholder()`, `query()`, `open()`, `toggle()`, `close()`

### Improved
- **Spotlight**: TypeScript rewrite with typed interfaces and icon SVG map
- **Spotlight**: Grouped results with `groupedResults` computed property
- Updated translations (en/fr) with all spotlight-related strings

## [1.0.44] - 2026-01-26

### Fixed
- **Spotlight**: Fixed mode not switching when using `open({ mode: 'command' })` or `open({ mode: 'ai' })`
  - Mode now properly changes when explicitly specified in open options
  - Added Livewire synchronization when mode changes
  - Results and AI response now reset when mode changes

## [1.0.43] - 2026-01-26

### Added
- **Spotlight**: New command palette and search component with multiple modes
  - **Search Mode**: Global search across your application (Cmd+K)
  - **Command Mode**: Quick actions and commands (Cmd+P)
  - **AI Mode**: Ask questions with streaming AI responses
  - Keyboard navigation with arrow keys, Tab to switch modes, Enter to select
  - Mode persistence - remembers last used mode
  - Customizable placeholder and initial query
  - Server-side via `SpotlightCall` class with fluent API
  - Client-side via global `NeuraKitSpotlight` JavaScript API
  - Extensible command system with `SpotlightCommand` base class
  - Search providers for custom result sources
  - `SpotlightResult` class with factory methods for URL, action, and event results
  - Full Livewire integration with event dispatching

### Fixed
- **Spotlight**: Mode no longer resets when toggling with keyboard shortcuts
  - Opening with same shortcut twice now properly closes instead of resetting mode
  - Toggle behavior improved: same mode = close, different mode = switch

### Usage
```blade
{{-- Keyboard shortcuts --}}
Cmd+K → Open Search
Cmd+P → Open Commands
Tab → Switch mode
Esc → Close

{{-- JavaScript API --}}
<button x-on:click="NeuraKitSpotlight.open()">Search</button>
<button x-on:click="NeuraKitSpotlight.open({ mode: 'ai' })">AI</button>
<button x-on:click="NeuraKitSpotlight.toggle({ mode: 'command' })">Commands</button>

{{-- From Livewire PHP --}}
$this->spotlight()->search()->open();
$this->spotlight()->ai()->placeholder('Ask anything...')->open();
$this->spotlight()->command()->open('theme');
```

## [1.0.42] - 2026-01-27

### Improved
- **Clipboard**: Enhanced Alpine integration and reliability
  - Added `$clipboard('text')` Alpine magic function for safe clipboard operations
  - Added `x-clipboard="expression"` directive for click-to-copy functionality
  - Added global `copyToClipboard('text')` function for direct use
  - Multiple registration approaches for better Alpine compatibility
  - Fixed "Cannot read properties of undefined (reading 'writeText')" error

### Usage
```blade
{{-- Alpine Magic --}}
<button @click="$clipboard('Text to copy')">Copy</button>

{{-- Alpine Directive --}}
<button x-clipboard="myVariable">Copy Variable</button>

{{-- From Livewire PHP --}}
$this->clipboard()->copy('Text to copy');
```

## [1.0.41] - 2026-01-27

### Improved
- **Dropdown Submenu**: Complete redesign for better UX
  - Added chevron arrow icon to indicate submenu presence
  - Added open/close delay timers to prevent accidental closing
  - Improved hover behavior with `keepOpen()` function
  - Added `icon` and `iconVariant` props to submenu trigger
  - Added `position` prop (default: `right-start`) for flexible positioning
  - Added slide animation (`translate-x`) instead of scale
  - Better accessibility with `aria-haspopup` and `aria-expanded`
  - Added backdrop blur effect
  - Higher z-index (60) to ensure submenu appears above parent

- **Dropdown Menu**: Custom class merging now works properly
  - Menu slot now uses `$menu->attributes->merge()` for proper class merging
  - Custom classes passed to `<x-slot:menu class="...">` are now correctly applied
  - Added `shadow-lg` for better visual depth
  - Added `role="menu"` for accessibility

### Example Usage
```blade
<neura::dropdown>
    <x-slot:button>Open</x-slot:button>
    <x-slot:menu class="w-64 bg-neutral-50 dark:bg-neutral-800">
        <neura::dropdown.item>Item 1</neura::dropdown.item>
        <neura::dropdown.submenu label="More Options" icon="cog-6-tooth">
            <neura::dropdown.item>Sub Item 1</neura::dropdown.item>
            <neura::dropdown.item>Sub Item 2</neura::dropdown.item>
        </neura::dropdown.submenu>
    </x-slot:menu>
</neura::dropdown>
```

## [1.0.40] - 2026-01-27

### Fixed
- **Clipboard**: Fixed copy not working on Mac/Safari
  - Improved fallback mechanism when Clipboard API fails (common on Safari without user gesture)
  - Added iOS/iPad detection for proper selection handling
  - Textarea element now properly styled for Safari compatibility
  - Added `contentEditable` and `readOnly` attributes required for iOS
  - Removed console.log statements for cleaner production output

## [1.0.39] - 2026-01-27

### Fixed
- **Badge Component**: Fixed Tailwind colors not working (red, orange, amber, yellow, lime, green, etc.)
  - Replaced dynamic template strings `bg-${color}-500` with explicit class names
  - All 17 Tailwind colors now work correctly with all variants (solid, outline, soft)
  - Classes are properly detected by Tailwind CSS v4 during build
  - Colors: red, orange, amber, yellow, lime, green, emerald, teal, cyan, sky, blue, indigo, violet, purple, fuchsia, pink, rose

## [1.0.38] - 2026-01-27

### Fixed
- **Separator Component**: Fixed class merging not working properly
  - Changed from `$attributes->class()` to `$attributes->merge(['class' => ...])` 
  - Inner line divs now properly merge custom classes using `$attributes->only('class')`
  - Custom classes like `bg-neutral-100 dark:bg-neutral-950` now work correctly
  - Applies to both labeled and unlabeled separators, horizontal and vertical orientations

## [1.0.37] - 2026-01-27

### Fixed
- **Phone Input**: Enhanced fix for dial code duplication during typing
  - Added `skipSync` parameter to `parseFullNumber()` to prevent re-sync loops
  - When parsing from Livewire watcher, `_lastSyncedValue` is now updated immediately
  - Prevents the dial code from being duplicated with each keystroke (e.g., `3 33 37 51 303017`)
  - User can now type normally without dial code interference

## [1.0.36] - 2026-01-27

### Fixed
- **Phone Input**: Complete fix for dial code duplication bug
  - Replaced `_syncing` flag with `_lastSyncedValue` tracking for more reliable loop prevention
  - Watcher now compares cleaned digit values instead of full strings
  - `syncToWire()` only sends updates when value actually changed
  - Prevents the dial code (e.g., `+33`) from being repeatedly added to the number

## [1.0.35] - 2026-01-27

### Fixed
- **License Service**: Fixed excessive "Token refresh failed" log spam
  - Added 5-minute cooldown mechanism after failed refresh attempts
  - Changed log level from WARNING to DEBUG for repeated failures
  - Added `getCooldownRemaining()` and `resetCooldown()` methods for manual control
  - Prevents spamming the license server and log files

## [1.0.34] - 2026-01-26

### Fixed
- **Phone Input**: Fixed dial code duplication bug causing infinite sync loop with Livewire
  - Added `_syncing` flag to prevent recursive synchronization between component and Livewire
  - Dial code (e.g., `+33` for France) no longer gets duplicated multiple times
  - Watcher now skips updates when the component itself triggered the change

## [1.0.33] - 2026-01-26

### Fixed
- **Tree Component**: Fixed `window is not defined` error during Vite build
  - Tree component was accessing `window` at module level, causing build failure in Node.js environment
  - Wrapped browser-only code in `if (typeof window !== 'undefined')` check
  - Build now works correctly when NeuraKit plugin is imported in `vite.config.js`

## [1.0.32] - 2026-01-25

### Fixed
- **Tree Component**: Fixed `neuraTree is not defined` error when using tree component in modals
  - Moved Alpine component registration from inline script to global TypeScript file
  - Tree component now loads globally and works with dynamically loaded content (modals, Livewire)

### Changed
- **Tree Component**: Improved TypeScript types for tree component

## [1.0.31] - 2026-01-25

### Fixed
- **ModalManager**: Fixed `closeModal()` not properly going back to previous modal in stack
  - Modal components are now destroyed by default when closed (`destroyOnClose` defaults to `true`)
  - Added `closeModal` to ModalManager listeners to receive events from modal components
  - Fixed logic to correctly activate the previous modal when closing current one

### Added
- **ModalComponent**: Added `goBack()` method for clearer semantics when navigating modal stack
  - `$this->goBack()` - Closes current modal and returns to previous one
  - Forces destruction to ensure clean state transition
- **JavaScript**: Added `NeuraKitModal.goBack()` method
  - Can be called from anywhere: `NeuraKitModal.goBack()`

### Usage Example
```php
// In your modal component
class EditUserModal extends ModalComponent
{
    public function save()
    {
        // Save logic...
        
        // Go back to the previous modal
        $this->goBack();
    }
    
    public function cancel()
    {
        // Simply go back without saving
        $this->goBack();
    }
}
```

```javascript
// From JavaScript
NeuraKitModal.goBack();
```

## [1.0.30] - 2026-01-25

### Changed
- **Structure**: Improved organization of dropzone-related classes
  - Moved `DropzoneFiles` from `src/Support/` to `src/Support/Dropzone/`
  - Updated namespace from `Neura\Kit\Support` to `Neura\Kit\Support\Dropzone`
  - Better organization following the same pattern as other features (Modal, Table, Toast, etc.)
  - **Breaking**: Update imports from `use Neura\Kit\Support\DropzoneFiles;` to `use Neura\Kit\Support\Dropzone\DropzoneFiles;`

## [1.0.29] - 2026-01-25

### Changed
- **Structure**: Moved `WithDropzone` trait from `src/Traits/` to `src/Concerns/` to follow project conventions
  - Updated namespace from `Neura\Kit\Traits` to `Neura\Kit\Concerns`
  - All traits are now consistently located in the `Concerns` folder
  - **Breaking**: Update imports from `use Neura\Kit\Traits\WithDropzone;` to `use Neura\Kit\Concerns\WithDropzone;`

### Added
- **WithDropzone Trait**: New trait for Livewire components to simplify dropzone file handling
  - `getDropzoneFiles($property)` - Get files as TemporaryUploadedFile collection
  - `getDropzoneFile($property)` - Get single file as TemporaryUploadedFile
  - `storeDropzoneFiles($property, $path, $disk)` - Store all files directly
  - `storeDropzoneFile($property, $path, $disk)` - Store single file directly
  - `clearDropzone($property)` - Clear dropzone after processing

- **DropzoneFiles Collection**: New collection class extending Laravel Collection
  - `DropzoneFiles::from($data)` - Create from dropzone data
  - `storeAll($path, $disk)` - Store all files and return paths
  - `storeAllAs($path, $disk)` - Store all files with original names

- **ChunkedTemporaryFile**: Improved helper methods
  - `fromDropzone($data)` - Create from single dropzone data array
  - `fromDropzoneMultiple($dataArray)` - Create from multiple dropzone data arrays
  - Now accepts both UUID strings and dropzone data arrays

### Usage Example
```php
use Neura\Kit\Concerns\WithDropzone;

class DocumentUploader extends Component
{
    use WithDropzone;
    
    public $documents = [];
    
    public function save()
    {
        // Store all files directly
        $paths = $this->storeDropzoneFiles('documents', 'uploads');
        
        // Or get files for manual processing
        $files = $this->getDropzoneFiles('documents');
        foreach ($files as $file) {
            $file->store('documents');
        }
        
        $this->clearDropzone('documents');
    }
}
```

## [1.0.28] - 2026-01-25

### Fixed
- **Dropzone Component**: Fixed Livewire validation error state not displaying correctly
  - Now uses hybrid Blade + Alpine approach for reliable error state detection
  - Blade `@class` directive applies error styles during server-side render
  - Alpine `:class` handles dynamic states (dragging, client-side errors)
  - Error state (red border, background, icon) now shows immediately after Livewire validation
  - Works correctly with `wire:model` and array validation (`documents.*`)

### Changed
- **Dropzone Component**: Improved error state styling architecture
  - Static error classes from Blade using `$errors->has()` for server-side detection
  - Dynamic error classes from Alpine for client-side state management
  - Uses CSS `!important` modifiers to ensure Alpine classes override Blade classes when needed

### Added
- **Translations**: Added French translations for dropzone component
  - `dropFilesHere`: "Déposez les fichiers ici"
  - `uploading`: "Téléversement..."
  - `complete`: "Terminé"
  - `failed`: "Échoué"
  - `pending`: "En attente"
  - `invalidFileType`: "Type de fichier invalide"

### Technical
- Refactored dropzone template to use `@class` Blade directive for conditional classes
- Added `$isInvalid` computed variable in Blade for cleaner error detection
- Simplified JavaScript validation sync logic
- Removed debug logging from production code

## [1.0.27] - 2026-01-25

### Fixed
- **Dropzone Component**: Fixed validation error state not updating reactively
  - Changed `invalid` from a static property to a computed getter
  - Now automatically reacts to Livewire validation state changes
  - Border color updates immediately when validation runs
  - Properly detects errors for both single fields and array fields (e.g., `documents.*`, `documents.0`)
  - No longer requires manual watchers or effects

### Changed
- **Dropzone Component**: Internationalization improvements
  - All user-facing text now uses the translation system (`window.t`)
  - Error messages are translatable (HTTP errors, network errors, upload failures)
  - Status messages support localization
  - Fallback to English if translations are not available
  - Added 14 new translation keys for better i18n support

### Technical
- Refactored `invalid` property to use getter pattern for reactivity
- Added `_invalid` private property to store initial validation state
- Improved error message extraction with translation support
- Fixed operator precedence issue with `||` and `??` operators

## [1.0.26] - 2026-01-25

### Changed
- **Dropzone Component**: Complete UI modernization with improved validation error display
  - Redesigned borders with subtle ring effects on error and drag states
  - Larger, rounded icon container (14x14) with smooth hover animations
  - Icon scales up and changes color on drag/error/hover
  - Dynamic text colors that adapt to component state
  - "Drop files here" message appears during drag
  - Modernized file preview cards with status-based styling (success=green, error=red)
  - Smoother progress bar with rounded corners and better transitions
  - Error messages now display inline in preview cards
  - Remove button style adapts to file status
  - Overall cleaner, more polished modern appearance

### Fixed
- **Dropzone Component**: Complete fix for validation error display
  - Properly extracts field name from `wire:model` attribute
  - Checks for array validation errors (e.g., `documents`, `documents.*`, `documents.0`)
  - Uses `red-` colors instead of `danger-` for proper Tailwind compatibility
  - Visual feedback on error: red border, red background, red icon
  - Icon container and upload icon change to red on validation error
  - Works correctly with Livewire validation for single and multiple file uploads
  - Removed internal error display - use external `<neura::error>` component instead

## [1.0.25] - 2026-01-25

### Added
- **Tree View Component**: Modern, minimalist hierarchical tree component inspired by Notion and shadcn/ui
  - Clean, professional UI design with smooth animations
  - 3 variants: `default`, `ghost`, `bordered` (minimalist styles)
  - 3 sizes: `sm`, `md`, `lg`
  - Advanced drag & drop with visual feedback (before/after/inside positions)
  - Smart drop indicators showing where items will land
  - Single and multi-select with Ctrl/Cmd support
  - Full Livewire integration with `wire-model` prop for two-way binding
  - Folders only mode to filter out files
  - Expand all option
  - Modern outline SVG icons (folder, file, image, code)
  - Notion-style badges for counts/status
  - Events: `tree:select`, `tree:move`
  - Comprehensive documentation with real-world examples

### Fixed
- Alpine.js initialization issues with proper event listener registration
- **Dropzone Component**: Error state styling now properly displays when validation fails
  - Added reactive `hasError` computed property
  - Danger border and background colors now show when files have errors
  - Fixed static validation state not updating dynamically

## [1.0.24] - 2026-01-25

### Added
- **Spinner Component**: New loading spinner component with multiple variants and styles
  - 7 variants: `default`, `ring`, `dual-ring`, `dots`, `pulse`, `bars`, `square`
  - 7 sizes: `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`
  - 9 colors: `primary`, `secondary`, `success`, `danger`, `warning`, `info`, `white`, `black`, `current`
  - Labels with 4 positions: `top`, `bottom`, `left`, `right`
  - 3 animation speeds: `slow`, `normal`, `fast`
  - Comprehensive documentation with use case examples

- **Progress Component**: New progress bar component for showing completion status
  - 3 variants: `default`, `soft`, `bordered`
  - 6 sizes: `xs`, `sm`, `md`, `lg`, `xl`, `2xl`
  - 10 colors including 5 gradient options
  - Value display with 3 positions: `top`, `bottom`, `right`
  - Labels for describing progress
  - 5 border radius options: `none`, `sm`, `md`, `lg`, `full`
  - Animated transitions
  - Striped pattern option
  - Indeterminate mode for unknown progress
  - Comprehensive documentation with use case examples

## [1.0.23] - 2026-01-25

### Fixed
- **Select Component**: Fixed default value not being detected when passed as HTML attribute
  - When `value` was passed as HTML attribute (e.g., `value="{{ Auth::user()->company_id }}"`), it wasn't being extracted correctly
  - Now extracts value from `$attributes->get('value')` before filtering attributes
  - Default value now works correctly whether passed as Blade prop (`:value="..."`) or HTML attribute (`value="..."`)
  - Fixes issue where adding custom classes would break default value selection

## [1.0.22] - 2026-01-25

### Fixed
- **Select Component**: Fixed bug when adding custom classes
  - Component props (wire:model, x-model, value, etc.) were being passed to the root div element
  - Now using `whereDoesntStartWith()` to exclude component props from being rendered as HTML attributes
  - Custom classes can now be added without conflicts
  - All component-specific props are properly filtered out

## [1.0.21] - 2026-01-25

### Added
- **Select Component**: Added `value` prop for default option selection
  - New `value` prop allows setting a default selected option without `wire:model` or `x-model`
  - Works for both single and multiple selects
  - For single selects: pass a string value (e.g., `value="option2"`)
  - For multiple selects: pass an array of values (e.g., `:value="['option1', 'option3']"`)
  - Default value is used as fallback when no value is set in `wire:model` or `x-model`
  - Updated documentation with examples for default value usage

## [1.0.20] - 2026-01-25

### Added
- **Card Component**: Enhanced with multiple variants and styling options
  - New `variant` prop: `default`, `outline`, `soft`, `elevated`, `flat`, `bordered`, `ghost`
  - New `color` prop: `primary`, `secondary`, `success`, `danger`, `warning`, `info`
  - New `padding` prop: `none`, `xs`, `sm`, `normal`, `md`, `lg`, `xl`
  - New `shadow` prop: `none`, `xs`, `sm`, `md`, `lg`, `xl`, `2xl`, `inner`
  - New `rounded` prop: `none`, `sm`, `md`, `lg`, `xl`, `2xl`, `3xl`, `full`
  - Extended `size` prop: Added `3xl`, `4xl`, `5xl`, `6xl`, `7xl` options
  - Color variants work seamlessly with all style variants
  - All properties can be combined for custom card designs
  - Comprehensive documentation with examples for all properties

## [1.0.19] - 2026-01-24

### Changed
- **Modal**: Refactored Modal classes for better maintainability
  - Extracted max-width map to public constant `ModalComponent::MAX_WIDTH_CLASSES`
  - Added utility methods `getMaxWidthClass()` and `isValidSize()` for reusability
  - `ModalCall` now uses centralized `ModalComponent::getMaxWidthClass()` instead of duplicating the map
  - Added DocBlocks for all public methods in `ModalCall`
  - Extracted `buildOpenJs()` method to eliminate code duplication in `open()`
  - Added `declare(strict_types=1)` to `Contracts/ModalComponent` interface
  - Improved type hints and return types across all Modal classes

## [1.0.18] - 2026-01-24

### Fixed
- **Modal Manager**: Fixed attribute priority logic for `maxWidth` and `maxWidthClass`
  - `maxWidthClass` now has absolute priority and correctly overrides `maxWidth`
  - Improved conditional logic to prevent conflicts between the two attributes

### Changed
- **ModalCall**: Auto-sync `maxWidthClass` when using `maxWidth()` method
  - When calling `->maxWidth('lg')`, automatically sets `maxWidthClass` to `'max-w-lg'`
  - For predefined sizes (xs, sm, md, lg, xl, 2xl, etc.), both attributes are synchronized
  - For custom values (600px, 80%, etc.), `maxWidthClass` is removed to use inline styles
  - Provides better developer experience with automatic class mapping

## [1.0.17] - 2026-01-24

### Fixed
- **Modal Component**: Replaced responsive maxWidth classes with simple fixed classes
  - Changed from complex responsive classes (`sm:max-w-md md:max-w-xl`) to simple classes (`max-w-lg`, `max-w-xl`)
  - Ensures consistent modal widths across all screen sizes
  - Simplified `ModalComponent::$maxWidths` array for better maintainability
- **Modal**: Fixed `maxWidth` prop handling for custom values
  - Predefined sizes (xs, sm, md, lg, xl, 2xl, etc.) now properly use Tailwind classes
  - Custom values (e.g., "600px", "80%", "50rem") now use inline styles instead of broken dynamic classes
  - Removed non-functional `max-w-[{$maxWidth}]` pattern that wasn't being compiled by Tailwind

## [1.0.16] - 2026-01-24

### Fixed
- **Modal Manager**: Fixed `maxWidth` handling to support both predefined sizes and custom values
  - Predefined sizes (xs, sm, md, lg, xl, 2xl, etc.) now use optimized Tailwind classes
  - Custom values (e.g., "600px", "80%", "50rem") use inline styles
  - Support for `maxWidthClass` override with custom Tailwind classes

### Added
- **Phone Input**: National prefix handling for phone validation
  - Automatically removes leading "0" for France and similar countries
  - Added `nationalPrefix` field to Country interface
  - Updated validation logic to handle national prefixes correctly

## [1.0.15] - 2026-01-24

### Added
- **Phone Input**: New comprehensive phone number input component
  - Country selector with 70+ countries and flag emojis
  - Automatic formatting based on country-specific patterns
  - Built-in validation with country-specific regex patterns
  - Preferred countries shown at top of dropdown
  - Filter countries with `onlyCountries` or `excludeCountries` props
  - Searchable country dropdown
  - Full Livewire `wire:model` integration
  - Sizes: `sm`, `md`, `lg`
  - JavaScript API for programmatic access (`getFullNumber()`, `isValidNumber()`, etc.)

## [1.0.14] - 2026-01-24

### Added
- **Wizard Steps**: Added `size` prop for default variant
  - Available sizes: `sm`, `md` (default), `lg`
  - Dynamic sizing for circles, icons, labels, and connector lines
- **Wizard Steps**: Added `color` prop for customizable step colors
  - Built-in colors: `neutral` (default), `primary`, `secondary`, `success`, `danger`, `warning`, `info`
  - Support for all Tailwind colors (red, blue, green, etc.)

### Changed
- **Wizard Steps**: Improved default variant UI
  - Cleaner, more modern design inspired by shadcn/ui
  - Simplified connector lines with proper alignment
  - Better responsive spacing and typography
  - Removed excessive shadows and effects for a subtler look

## [1.0.13] - 2026-01-24

### Added
- **Wizard Navigation**: Added complete step button support
  - New `showCompleteButton` prop to display a button after all steps are completed
  - New `completeLabel` prop to customize the button label
  - New `completeUrl` prop to redirect to a URL when clicked (renders as link)
  - If no `completeUrl`, button calls `wire:click="restart"` to restart the wizard
  - Added i18n support with `__()` for default labels

## [1.0.12] - 2026-01-24

### Fixed
- **Color Picker**: Fixed Livewire `wire:model` binding not working
  - Added direct integration with `$wire.get()` and `$wire.set()` for proper Livewire synchronization
  - Initial value from `wire:model` is now correctly displayed
  - Color changes are synced to Livewire in real-time
  - Added `$watch` to detect external Livewire value changes
  - Fixed wire:model attributes not being passed correctly to hidden input

## [1.0.11] - 2026-01-24

### Added
- **Modal Manager**: Added nested modals support with stack navigation
  - Modals can now be opened from within other modals
  - Previous modal is preserved in a stack and restored on close
  - Added smooth fade transition between modals (fade-out → fade-in)
  - Focus is properly restored when navigating back to previous modal
  - Stack is cleared when all modals are closed

### Changed
- **Modal Manager**: Improved transition animations
  - Added scale and opacity transitions for modal enter/leave
  - Modals now fade out completely before the next one fades in
  - Configurable transition delay (180ms default)

## [1.0.10] - 2026-01-24

### Fixed
- **Color Picker**: Fixed Alpine.js error "$disabled is not defined"
  - Replaced Blade variable `$disabled` with Alpine variable `isDisabled` in button binding
  - Increased popup z-index to `z-[100]` for better visibility in modals

## [1.0.9] - 2026-01-24

### Fixed
- **Select Component**: Fixed click-away behavior not closing the dropdown
  - Added global click handler for reliable close on outside click
  - Menu now properly closes when clicking anywhere outside the component
  - Improved cleanup of event listeners to prevent memory leaks

- **Color Picker**: Fixed click-away behavior not closing the popup
  - Replaced unreliable `@click.away` directive with global click handler
  - Menu now properly closes when clicking outside the component
  - Added proper event listener cleanup on component destroy

## [1.0.8] - 2026-01-23

### Added
- **Empty State Component**: New component for displaying helpful messages when there's no content
  - Supports icon, image, or custom illustration
  - Configurable title and description
  - Multiple size variants: sm, md, lg
  - Multiple style variants: default, bordered, card, ghost
  - Action buttons slot for primary CTAs
  - Footer slot for additional information
  - Compact mode option for full-width display
  - Dark mode support with proper contrast
  - Responsive design for all screen sizes

## [1.0.7] - 2026-01-23

### Fixed
- **Context Menu**: Complete refactoring with Singleton Manager pattern
  - Fixed issue where multiple context menus could be open simultaneously
  - Menus now properly close when clicking outside
  - Menus close when right-clicking to open another context menu
  - Added proper event listener cleanup to prevent memory leaks
  - Fixed timing issues with teleported menu elements

- **Color Picker**: Improved menu behavior
  - Menu now properly closes after selecting a color
  - Menu can be reopened by clicking on input or swatch icon
  - Added click handler on input for better UX
  - Swatch icon now toggles menu open/close
  - Fixed click propagation issues

### Changed
- **Context Menu Architecture**: Refactored to use ContextMenuManager singleton
  - Centralized management of all context menu instances
  - Public `isClickInsideAnyMenu()` method for proper encapsulation
  - Global mousedown and contextmenu handlers for reliable close behavior

## [1.0.6] - 2026-01-23

### Changed
- **Enhanced Popover Styling**: Improved ce-popover with modern Notion-style design
  - Rounded corners with backdrop blur effect
  - Better padding and spacing for items
  - Smooth hover effects with proper transitions
  - Active state highlighting with blue accent
  - Icon and label alignment improvements
  - Support for search input, dividers, and headers
  - Secondary labels for keyboard shortcuts
  - Enhanced dark mode with proper opacity
  - Removed all unwanted bullets/dots from UI elements

### Added
- **EditorJS Notion-style Theme**: Complete redesign of EditorJS with Notion-inspired styling
  - Clean, modern typography with improved readability
  - Notion-style headers with proper hierarchy (H1-H4)
  - Elegant paragraph spacing and line height
  - Beautiful quote blocks with gradient backgrounds
  - Refined code blocks with syntax highlighting support
  - Inline code with distinctive red accent styling
  - Smooth hover effects and transitions
  - Enhanced image blocks with rounded corners and shadows
  - Notion-style link previews and markers
  - Clean table styling with proper borders
  - Floating toolbar with modern icons
  - Selection toolbar with dark theme
  - Improved drag handles and block selection
  - Responsive typography for mobile devices
- **Dark Mode Support**: Full dark mode support for EditorJS
  - Automatic theme switching based on system preference
  - Dark mode optimized colors for all components
  - Proper contrast ratios for accessibility
  - Smooth transitions between light and dark modes
  - Custom scrollbar styling for both themes
  - Dark mode support for all toolbars and popovers
- **Enhanced Editor Container**: Improved editor wrapper styling
  - Rounded corners with subtle shadows
  - Focus ring with blue accent color
  - Hover effects for better interactivity
  - Increased padding for better content breathing room
  - Smooth transitions for all interactive states

### Fixed
- **Inline Toolbar Dot Issue**: Fixed unwanted dot/bullet appearing in ce-inline-toolbar by default
  - Removed all `::before` and `::after` pseudo-elements causing dots
  - Added explicit `list-style: none` to all editor UI elements
  - Preserved list styles for actual content lists (cdx-list)
  - Improved inline tool button styling with proper padding and alignment
- **Editor.js Synchronization**: Fixed "There is no block at index" error by clearing editor before rendering new content
- **Image Upload Reliability**: Major improvements to handle intermittent failures
  - **Retry Logic**: Automatic retry with exponential backoff (3 attempts: 1s, 2s, 4s delays)
  - **Timeout Handling**: 60-second timeout with AbortController to prevent hanging requests
  - **Network Error Detection**: Better detection and messaging for network failures
  - **Client-side Validation**: File size (10MB max) and type validation before upload
  - **Server-side Retry**: File storage retry logic with exponential backoff
  - **PHP Limits Check**: Validates against PHP upload_max_filesize and post_max_size
  - **File Validation**: Checks file validity and permissions before storage
  - **Better Error Messages**: More descriptive error messages for different failure types
- **Upload Logging**: Comprehensive logging in `EditorImageController` and `ImageStorageService`
  - Log upload attempts with detailed file info (size, type, name, validity)
  - Log successful uploads with URL, path, dimensions, and duration
  - Log validation failures with error details
  - Log runtime errors with stack traces (in debug mode)
  - Track upload duration for performance monitoring
- **HTTP Headers**: Added `Accept: application/json` header to ensure JSON responses
- **Editor Initialization**: Added `onReady` callback for better initialization tracking

### Changed
- Editor.js now clears content before rendering to prevent block index conflicts
- Image uploader validates files before sending to server
- Error handling improved with more descriptive messages and proper error classification
- Upload process now includes automatic retries for transient failures
- File storage includes directory creation and permission checks

## [1.0.5] - 2026-01-22

### Added
- **Editor Multi-Variant System**: Modular architecture to support multiple editor types
  - `variants/` structure with Tiptap and Editor.js support
  - `EditorImageController`: Handles image uploads and URL metadata for Editor.js
  - `ImageStorageService`: Service for image storage (S3, local, public) with URL generation and dimensions
  - `UrlMetadataService`: Service to extract metadata (title, description, image) from URLs
  - Integrated routes: `/neura-kit/editor/upload-image` and `/neura-kit/editor/fetch-url`
  - Configuration: `neura-kit.editor.default_variant`, `image_disk`, `image_path`, `max_image_size`
  - Comprehensive tests: 50 tests with 178 assertions for controllers and services
- **Editor.js Variant**: Block-styled editor with structured JSON output
  - Full tool support: Header, List, Quote, Code, Image, InlineCode, Link, Marker, Delimiter, Table
  - Integrated image upload with preview and dimensions
  - Automatic metadata fetching for links
  - Custom CSS styles with dark mode support
  - Dynamic imports to avoid SSR issues
- **Tiptap Variant**: WYSIWYG editor with HTML output
  - Custom toolbar with all formatting tools
  - Support for headings, lists, blockquotes, alignment, links, images
  - HTML and JSON modes
- Editor.js dependencies added to `InstallDependenciesCommand.php`
- Complete editor documentation with examples of both variants

### Changed
- **Editor Component**: Complete refactoring to support variants
  - `variant` prop to choose between 'tiptap' (default) and 'editorjs'
  - JSON mode enforced for Editor.js
  - Modular architecture with separate views per variant
- **ChunkController**: Renamed from `ChunkUploadController` for simplification
  - Business logic delegated to services
  - Better error handling with appropriate HTTP codes (413 for oversized files)
- **Services Architecture**: Clear separation of responsibilities
  - `Editor/ImageStorageService`: Image storage and management
  - `Editor/UrlMetadataService`: Web metadata extraction
  - `Upload/ChunkAssemblerService`: Chunk assembly
  - `Upload/FileNameSanitizerService`: Filename sanitization
- Tests refactored to use controllers instead of Laravel Actions
- `ToastServiceTest` and `LicenseValidatorTest` fixed and all tests passing

### Removed
- Obsolete files: `button.blade.php` and `toolbar.blade.php` at `editor/` root
- Old controllers renamed for consistency

### Fixed
- TypeScript errors in `editorjs.ts`: Replaced `EditorJS` (namespace) with `EditorJSInstance` (type)
- Editor.js toolbox now visible with appropriate CSS styles
- Signing secret configuration in license tests
- `add()` method replaced with `flash()` in ToastService
- All unit and feature tests passing (50 tests, 178 assertions)

### Security
- Strict MIME type validation for images (jpeg, png, gif, webp, svg)
- Configurable maximum size for image uploads
- URL sanitization for metadata fetching
- Storage disk existence verification before upload

## [1.0.4] - 2026-01-21

### Added
- **Chunk Upload System**: Integrated and secure chunk upload system
  - `ChunkUploadController`: Controller with validation, sanitization and automatic assembly
  - `ChunkedTemporaryFile`: Helper to convert chunk uploads to Livewire `TemporaryUploadedFile`
  - Integrated routes: `/neura-kit/upload/chunks` and `/neura-kit/upload/file/{uuid}`
  - Configuration: `neura-kit.upload.max_size` and `neura-kit.upload.chunk_size`
  - Comprehensive tests: 23 tests with 84 assertions (100% coverage of critical features)
- Enhanced Alert component with 13 color variants (blue, green, yellow, orange, red, purple, pink, teal, neutral)
- New Color Variants section in Alert documentation with visual examples
- Advanced Color Usage examples in Alert documentation
- Comprehensive Color & Type Reference table in Alert documentation
- New `merge` utility for Tailwind class merging
- Color Picker documentation completely rewritten (Tailwind palette, token/hex/rgb input, Livewire/Alpine examples, hex normalization)

### Changed
- **Dropzone**: Automatic integration with chunk upload system
  - Automatic upload by default if no `wire:model`
  - Automatic CSRF token in headers
  - `upload:success` and `upload:error` events with complete metadata
  - Complete documentation with Livewire examples, events, and backend configuration
- **TestCase**: Improved test configuration (encryption key, automatic route loading)
- Alert component now supports both `type` (legacy) and `color` props for better flexibility
- Improved Alert documentation with expanded property descriptions
- Updated autocomplete component to use attribute merging instead of class binding
- Enhanced autocomplete options UI with better visual feedback and spacing
- Improved empty state design in autocomplete with proper icon component
- Popup component UI updated to match Notion/shadcn style (rounded-xl, shadow-xl, modern padding, smooth transitions)
- Popup now uses `merge` utility instead of `class` for class merging

### Input
- Improved input component structure and slot support
- Added extra-slot support for advanced customization
- Refactored input options (button, clearable, copyable, revealable) for better composability
- Unified border, focus, and invalid state styles for all input-like components

### Checkbox, Radio & Switch
- Unified border, background, and focus ring colors to match Input component style
- Improved focus and checked states for better accessibility and visual consistency
- Refactored Radio and Checkbox components to use PackResolver for dynamic theming
- Switch component now uses the same color pack logic as Input, Checkbox, and Radio for track and thumb
- Improved Switch accessibility and keyboard support
- Updated Switch, Checkbox, and Radio to have consistent active, hover, and disabled states in both light and dark mode

### OTP (One-Time Password)
- OTP input fields now use the same border, focus, and invalid styles as main input fields
- Improved error display and accessibility for OTP input
- Unified transition and background for OTP fields in all themes

### Avatar & Badge
- Avatar badge now uses PackResolver::badgeColor and badgeSize for unified color and sizing logic
- Fixed avatar badge to always be small and fully rounded for consistent appearance
- Avatar badge rendering now matches badge component logic for color, variant, and size
- Fixed TypeErrors for badgeColor and badgeSize argument types in avatar component
- Improved badge positioning and appearance for avatar

### Fixed
- Documentation inconsistencies in Alert component examples
- Minor styling issues in autocomplete dropdown options
- Fixed border/focus inconsistencies between input, checkbox, radio, switch, and OTP fields
- Improved error and invalid state handling for all form components
- Fixed parse errors and TypeErrors in avatar component after refactor
- Ensured all badge and avatar logic uses correct argument types and defaults
- Color Picker refactor: logic extracted to global TypeScript, UI aligned with Input/Popup, dynamic placeholder, systematic hex normalization (token/hex/rgb), `wire:model`/`x-model` support

### Security
- Protection against directory traversal in filenames
- Automatic filename sanitization (special characters, max length 255)
- Strict file size validation
- Secure storage in Livewire temporary folder

## [1.0.0] - 2024-12-19

### Added
- Initial release of Neura Kit component library
- All atoms components migrated from main project
- Service provider for automatic component registration
- Configuration file for customization
- Publishing support for views and config
- 60+ UI components including forms, layout, feedback, navigation, data, and display components
- Modal system with ModalComponent base class
- Toast notification system
- Dialog confirmation system
- Theme management with dark mode support
- Vite plugin integration
- JavaScript API for modals, toasts, and dialogs
- Artisan commands for modal creation and dependency installation
