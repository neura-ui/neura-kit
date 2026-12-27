@props(['documentTitle' => null, 'templates' => true])

{{--
    Document title and the File / Edit / View / Insert / Format / Tools menus.

    Every item maps onto a command the Alpine component already exposes, so the
    menu is a second route to the toolbar rather than a parallel implementation.

    An item may carry `children`, which renders as a nested submenu opening to
    the side — that is how the export formats sit under a single "Download".
--}}

@php
    $t = fn (string $key, string $fallback) => neura_trans('editor'.$key, null, $fallback);

    $exportFormats = collect(config('neura-kit.editor.export_formats', []))
        ->map(fn ($format) => [
            'label' => strtoupper($format),
            'action' => "exportAs('{$format}')",
        ])
        ->all();

    $menus = [
        $t('MenuFile', 'File') => [
            ['label' => $t('Open', 'Open…'), 'action' => 'importDocument()', 'requires' => 'import'],
            [
                'label' => $t('Download', 'Download'),
                'requires' => 'export',
                'children' => $exportFormats,
            ],
            ...($templates ? [['label' => $t('Templates', 'Templates'), 'action' => 'openTemplates()', 'when' => 'hasTemplates']] : []),
            ['label' => $t('Rename', 'Rename…'), 'action' => '$refs.titleInput.select(); $refs.titleInput.focus()'],
            [
                'label' => $t('VersionHistory', 'Version history'),
                'children' => [
                    ['label' => $t('SeeVersionHistory', 'See version history'), 'action' => 'openHistory()'],
                    ['label' => $t('NameCurrentVersion', 'Name current version'), 'action' => 'nameCurrentVersion()'],
                ],
            ],
            ['label' => $t('PageSetup', 'Page setup…'), 'action' => 'showPageSetup = true'],
            ['label' => $t('Print', 'Print'), 'action' => 'print()', 'hint' => 'Ctrl+P'],
        ],
        $t('MenuEdit', 'Edit') => [
            ['label' => $t('Undo', 'Undo'), 'action' => 'undo()', 'hint' => 'Ctrl+Z'],
            ['label' => $t('Redo', 'Redo'), 'action' => 'redo()', 'hint' => 'Ctrl+Y'],
            ['label' => $t('Cut', 'Cut'), 'action' => "clip('cut')", 'hint' => 'Ctrl+X'],
            ['label' => $t('Copy', 'Copy'), 'action' => "clip('copy')", 'hint' => 'Ctrl+C'],
            ['label' => $t('Paste', 'Paste'), 'action' => 'pasteFromMenu()', 'hint' => 'Ctrl+V'],
            ['label' => $t('PastePlain', 'Paste without formatting'), 'action' => 'pasteFromMenu(true)', 'hint' => 'Ctrl+Shift+V'],
            ['label' => $t('SelectAll', 'Select all'), 'action' => 'selectAll()', 'hint' => 'Ctrl+A'],
            ['label' => $t('FindReplace', 'Find and replace'), 'action' => 'openFind(true)', 'hint' => 'Ctrl+H'],
            ['label' => $t('ClearFormatting', 'Clear formatting'), 'action' => 'clearFormatting()', 'hint' => 'Ctrl+\\'],
        ],
        $t('MenuView', 'View') => [
            [
                'label' => $t('Mode', 'Mode'),
                'children' => [
                    ['label' => $t('ModeEditing', 'Editing'), 'action' => "setEditMode('editing')", 'when' => 'canReview', 'checked' => "editMode === 'editing'"],
                    ['label' => $t('ModeSuggesting', 'Suggesting'), 'action' => "setEditMode('suggesting')", 'when' => 'canReview', 'checked' => "editMode === 'suggesting'"],
                    ['label' => $t('ModeViewing', 'Viewing'), 'action' => "setEditMode('viewing')", 'checked' => "editMode === 'viewing'"],
                ],
            ],
            ['label' => $t('ShowOutline', 'Show outline'), 'action' => 'showOutline = !showOutline', 'checked' => 'showOutline'],
            ['label' => $t('ShowRuler', 'Show ruler'), 'action' => 'toggleRuler()', 'when' => 'hasRuler', 'checked' => 'rulerShown'],
            ['label' => $t('ReviewPanel', 'Comments and suggestions'), 'action' => 'toggleReview()'],
            ['label' => $t('TogglePagination', 'Pages or continuous'), 'action' => 'togglePagination()'],
            ['label' => $t('FitWidth', 'Fit to width'), 'action' => "setZoom('fit')"],
            ['label' => $t('Zoom100', 'Zoom to 100%'), 'action' => 'setZoom(100)'],
            ['label' => $t('FullScreen', 'Full screen'), 'action' => 'toggleFullscreen()'],
        ],
        $t('MenuInsert', 'Insert') => [
            ['label' => $t('Image', 'Image…'), 'action' => 'pickImage()'],
            ['label' => $t('Table', 'Table…'), 'action' => 'openTableDialog()'],
            ['label' => $t('Link', 'Link…'), 'action' => 'openLinkDialog()', 'hint' => 'Ctrl+K'],
            ['label' => $t('Checklist', 'Checklist'), 'action' => 'toggleChecklist()', 'hint' => 'Ctrl+Shift+9'],
            ['label' => $t('HorizontalRule', 'Horizontal rule'), 'action' => 'insertRule()'],
            [
                'label' => $t('Break', 'Break'),
                'children' => [
                    ['label' => $t('PageBreak', 'Page break').' · Ctrl+Enter', 'action' => "insertBreak('page')"],
                    ['label' => $t('LineBreak', 'Line break').' · Shift+Enter', 'action' => "insertBreak('line')"],
                    ['label' => $t('BreakOdd', 'Next odd page'), 'action' => "insertBreak('odd')"],
                    ['label' => $t('BreakEven', 'Next even page'), 'action' => "insertBreak('even')"],
                    ['label' => $t('BreakColumn', 'Column break'), 'action' => "insertBreak('column')", 'when' => 'columns > 1'],
                ],
            ],
            ['label' => $t('Mention', 'Person or date'), 'action' => 'startMention()', 'hint' => '@'],
            [
                'label' => $t('Choice', 'Drop-down'),
                'children' => [
                    ['label' => $t('ChoiceProject', 'Project status'), 'action' => "insertChoice('project')"],
                    ['label' => $t('ChoiceReview', 'Review status'), 'action' => "insertChoice('review')"],
                ],
            ],
            [
                'label' => $t('Blocks', 'Ready-made blocks'),
                'children' => [
                    ['label' => $t('BlockMeeting', 'Meeting notes'), 'action' => "insertTemplate('meeting')"],
                    ['label' => $t('BlockTracker', 'Task tracker'), 'action' => "insertTemplate('tracker')"],
                    ['label' => $t('BlockEmail', 'Email draft'), 'action' => "insertTemplate('email')"],
                ],
            ],
            ['label' => $t('Equation', 'Equation…'), 'action' => 'openEquation()'],
            ['label' => $t('SpecialCharactersMenu', 'Special characters…'), 'action' => 'openCharacters()'],
            ['label' => $t('AddComment', 'Add comment'), 'action' => 'startComment()', 'hint' => 'Ctrl+Alt+M'],
            ['label' => $t('Footnote', 'Footnote'), 'action' => 'insertFootnote()', 'hint' => 'Ctrl+Alt+F'],
            [
                'label' => $t('TableOfContents', 'Table of contents'),
                'children' => [
                    ['label' => $t('TocPages', 'With page numbers'), 'action' => "insertToc('pages')"],
                    ['label' => $t('TocLinks', 'With blue links'), 'action' => "insertToc('links')"],
                ],
            ],
            ['label' => $t('Header', 'Header'), 'action' => "editHeaderFooter('header')"],
            ['label' => $t('Footer', 'Footer'), 'action' => "editHeaderFooter('footer')"],
            [
                'label' => $t('Field', 'Field'),
                'children' => [
                    ['label' => $t('FieldPage', 'Page number'), 'action' => "insertField('page')"],
                    ['label' => $t('FieldPages', 'Page count'), 'action' => "insertField('pages')"],
                    ['label' => $t('FieldTitle', 'Document title'), 'action' => "insertField('title')"],
                    ['label' => $t('FieldDate', "Today's date"), 'action' => "insertField('date')"],
                ],
            ],
        ],
        $t('MenuFormat', 'Format') => [
            ['label' => $t('Bold', 'Bold'), 'action' => "toggle('bold')", 'hint' => 'Ctrl+B'],
            ['label' => $t('Italic', 'Italic'), 'action' => "toggle('italic')", 'hint' => 'Ctrl+I'],
            ['label' => $t('Underline', 'Underline'), 'action' => "toggle('underline')", 'hint' => 'Ctrl+U'],
            ['label' => $t('Strike', 'Strikethrough'), 'action' => "toggle('strike')"],
            ['label' => $t('Superscript', 'Superscript'), 'action' => "toggle('superscript')"],
            ['label' => $t('Subscript', 'Subscript'), 'action' => "toggle('subscript')"],
            [
                'label' => $t('TextCase', 'Text case'),
                'children' => [
                    ['label' => $t('CaseLower', 'lowercase'), 'action' => "setCase('lower')"],
                    ['label' => $t('CaseUpper', 'UPPERCASE'), 'action' => "setCase('upper')"],
                    ['label' => $t('CaseTitle', 'Title Case'), 'action' => "setCase('title')"],
                    ['label' => $t('CaseSentence', 'Sentence case'), 'action' => "setCase('sentence')"],
                ],
            ],
            [
                'label' => $t('ParagraphStyles', 'Paragraph styles'),
                'children' => [
                    ['label' => $t('StyleParagraph', 'Normal text'), 'action' => "setStyle('paragraph')", 'checked' => "currentStyle() === 'paragraph'"],
                    ['label' => $t('StyleTitle', 'Title'), 'action' => "setStyle('title')", 'checked' => "currentStyle() === 'title'"],
                    ['label' => $t('StyleSubtitle', 'Subtitle'), 'action' => "setStyle('subtitle')", 'checked' => "currentStyle() === 'subtitle'"],
                    ['label' => $t('StyleHeading1', 'Heading 1'), 'action' => "setStyle('heading1')", 'checked' => "currentStyle() === 'heading1'"],
                    ['label' => $t('StyleHeading2', 'Heading 2'), 'action' => "setStyle('heading2')", 'checked' => "currentStyle() === 'heading2'"],
                    ['label' => $t('StyleHeading3', 'Heading 3'), 'action' => "setStyle('heading3')", 'checked' => "currentStyle() === 'heading3'"],
                ],
            ],
            [
                'label' => $t('AlignIndent', 'Align and indent'),
                'children' => [
                    ['label' => $t('AlignLeft', 'Align left'), 'action' => "setAlign('left')", 'checked' => "currentAlign() === 'left'"],
                    ['label' => $t('AlignCenter', 'Align centre'), 'action' => "setAlign('center')", 'checked' => "currentAlign() === 'center'"],
                    ['label' => $t('AlignRight', 'Align right'), 'action' => "setAlign('right')", 'checked' => "currentAlign() === 'right'"],
                    ['label' => $t('Justify', 'Justify'), 'action' => "setAlign('justify')", 'checked' => "currentAlign() === 'justify'"],
                    ['label' => $t('Indent', 'Increase indent'), 'action' => 'indent()'],
                    ['label' => $t('Outdent', 'Decrease indent'), 'action' => 'outdent()'],
                ],
            ],
            [
                'label' => $t('ParagraphSpacing', 'Line and paragraph spacing'),
                'children' => [
                    ['label' => $t('Single', 'Single'), 'action' => 'setSpacing(1)', 'checked' => 'currentSpacing() === 1'],
                    ['label' => '1.15', 'action' => 'setSpacing(1.15)', 'checked' => 'currentSpacing() === 1.15'],
                    ['label' => '1.5', 'action' => 'setSpacing(1.5)', 'checked' => 'currentSpacing() === 1.5'],
                    ['label' => $t('Double', 'Double'), 'action' => 'setSpacing(2)', 'checked' => 'currentSpacing() === 2'],
                    ['label' => $t('SpaceBefore', 'Space before the paragraph'), 'action' => "toggleRoom('before')", 'checked' => "hasRoom('before')"],
                    ['label' => $t('SpaceAfter', 'Space after the paragraph'), 'action' => "toggleRoom('after')", 'checked' => "hasRoom('after')"],
                ],
            ],
            [
                'label' => $t('NumberingStyle', 'Numbered list style'),
                'children' => [
                    ['label' => '1. a. i.', 'action' => "setNumbering('decimal')"],
                    ['label' => '1) a) i)', 'action' => "setNumbering('paren')"],
                    ['label' => '1. 1.1. 1.1.1.', 'action' => "setNumbering('outline')"],
                    ['label' => 'A. a. i.', 'action' => "setNumbering('upper-alpha')"],
                    ['label' => 'a. i. 1.', 'action' => "setNumbering('lower-alpha')"],
                    ['label' => 'I. A. 1.', 'action' => "setNumbering('upper-roman')"],
                    ['label' => 'i. a. 1.', 'action' => "setNumbering('lower-roman')"],
                ],
            ],
            [
                'label' => $t('Columns', 'Columns'),
                'children' => [
                    ['label' => $t('ColumnsOne', 'One column'), 'action' => 'setColumns(1)', 'checked' => 'columns === 1'],
                    ['label' => $t('ColumnsTwo', 'Two columns'), 'action' => 'setColumns(2)', 'checked' => 'columns === 2'],
                    ['label' => $t('ColumnsThree', 'Three columns'), 'action' => 'setColumns(3)', 'checked' => 'columns === 3'],
                ],
            ],
            ['label' => $t('Quote', 'Quote'), 'action' => "setStyle('blockquote')"],
            ['label' => $t('CodeBlock', 'Code block'), 'action' => "setStyle('codeblock')"],
            ['label' => $t('PaintFormat', 'Paint format'), 'action' => 'togglePainter(false)'],
        ],
        $t('MenuTools', 'Tools') => [
            ['label' => $t('WordCount', 'Word count'), 'action' => 'openWordCount()', 'hint' => 'Ctrl+Shift+C'],
            ['label' => $t('FindReplace', 'Find and replace'), 'action' => 'openFind(true)', 'hint' => 'Ctrl+H'],
            ['label' => $t('ModeSuggesting', 'Suggesting'), 'action' => "setEditMode(editMode === 'suggesting' ? 'editing' : 'suggesting')", 'hint' => 'Ctrl+Alt+Shift+X'],
            ['label' => $t('Autotext', 'Automatic corrections'), 'action' => 'toggleAutotext()', 'checked' => 'autotextOn'],
            ['label' => $t('VoiceTyping', 'Voice typing'), 'action' => 'toggleVoice()', 'hint' => 'Ctrl+Shift+S'],
            ['label' => $t('KeyboardShortcuts', 'Keyboard shortcuts'), 'action' => 'shortcutsOpen = true; shortcutsQuery = \'\'', 'hint' => 'Ctrl+/'],
            ['label' => $t('AcceptAllSuggestions', 'Accept all suggestions'), 'action' => 'settleAll(true)'],
            ['label' => $t('RejectAllSuggestions', 'Reject all suggestions'), 'action' => 'settleAll(false)'],
        ],
    ];

    $itemClasses = 'nk-editor-menu-item disabled:opacity-40';
@endphp

<div class="nk-native-menubar nk-doc-bar">
    <span class="nk-doc-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/></svg>
    </span>

    {{--
        The title is a real input so it can be renamed in place, sized to its
        content rather than a fixed width so it reads as text until focused.
    --}}
    <input
        type="text"
        x-ref="titleInput"
        x-model="documentTitle"
        x-on:change="$dispatch('title-change', documentTitle)"
        x-on:keydown.enter.prevent="$event.target.blur()"
        x-bind:size="Math.max(8, Math.min(40, (documentTitle || '').length + 1))"
        class="nk-doc-name"
        aria-label="{{ $t('DocumentName', 'Document name') }}"
        placeholder="{{ $documentTitle ?? $t('Untitled', 'Untitled document') }}"
    >

    {{--
        One panel for every menu: moving to another title slides it there and
        swaps its items, rather than closing one panel and opening another.
    --}}
    <nav
        class="nk-doc-menus"
        aria-label="{{ $t('Menu', 'Menu') }}"
        x-data="nkMenubar"
        x-on:click.outside="menuClose()"
        x-on:keydown="menuKey($event)"
    >
        @foreach(array_keys($menus) as $index => $label)
            <button
                type="button"
                data-menubar-trigger
                class="nk-doc-menu"
                x-on:click="menuToggle({{ $index }})"
                x-on:mouseenter="menuHover({{ $index }})"
                x-bind:aria-expanded="menuAt === {{ $index }} ? 'true' : 'false'"
            >{{ $label }}</button>
        @endforeach

        <div
            x-show="menuAt !== null"
            x-cloak
            data-side="bottom"
            data-align="start"
            x-transition:enter="nk-menu-motion"
            x-transition:enter-start="nk-menu-from"
            x-transition:enter-end="nk-menu-to"
            x-transition:leave="nk-menu-leaving"
            x-transition:leave-start="nk-menu-to"
            x-transition:leave-end="nk-menu-out"
            class="nk-menu-motion nk-editor-menu nk-menubar-frame absolute left-0 top-full z-40 mt-1.5"
        >
            @foreach(array_values($menus) as $menu => $items)
                <div
                    class="nk-menubar-list"
                    data-menubar-list="{{ $menu }}"
                    x-bind:data-at="menuSide({{ $menu }})"
                    x-bind:inert="menuShown !== {{ $menu }}"
                >
                    @foreach($items as $index => $item)
                        @if(isset($item['children']))
                            {{-- Parent row: hovering or clicking reveals the submenu beside it. --}}
                            <div
                                class="relative"
                                x-on:mouseenter="menuSub = {{ $index }}"
                                x-on:mouseleave="menuSub === {{ $index }} && (menuSub = null)"
                                @isset($item['requires'])
                                    x-show="{{ $item['requires'] === 'import' ? 'importAvailable' : 'exportAvailable' }}"
                                @endisset
                            >
                                <button
                                    type="button"
                                    class="{{ $itemClasses }}"
                                    x-on:click="menuSub = menuSub === {{ $index }} ? null : {{ $index }}"
                                    :disabled="busy"
                                    :aria-expanded="menuAt === {{ $menu }} && menuSub === {{ $index }}"
                                >
                                    <span>{{ $item['label'] }}</span>
                                    <svg viewBox="0 0 24 24" class="size-3 shrink-0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                        <path d="m9 18 6-6-6-6"/>
                                    </svg>
                                </button>

                                <div
                                    x-show="menuAt === {{ $menu }} && menuSub === {{ $index }}"
                                    x-cloak
                                    data-side="right"
                                    data-align="start"
                                    x-transition:enter="nk-menu-motion"
                                    x-transition:enter-start="nk-menu-from"
                                    x-transition:enter-end="nk-menu-to"
                                    x-transition:leave="nk-menu-leaving"
                                    x-transition:leave-start="nk-menu-to"
                                    x-transition:leave-end="nk-menu-out"
                                    class="nk-menu-motion nk-editor-menu nk-menubar-sub absolute left-full top-0 z-50 -mt-1 ml-1"
                                >
                                    @foreach($item['children'] as $child)
                                        <button
                                            type="button"
                                            class="{{ $itemClasses }}"
                                            x-on:click="{{ $child['action'] }}; menuClose()"
                                            :disabled="busy"
                                            @isset($child['when']) x-show="{{ $child['when'] }}" @endisset
                                            @isset($child['checked']) x-bind:aria-checked="{{ $child['checked'] }} ? 'true' : 'false'" role="menuitemcheckbox" @endisset
                                        >
                                            <span>{{ $child['label'] }}</span>
                                            @isset($child['checked'])
                                                <svg x-show="{{ $child['checked'] }}" viewBox="0 0 24 24" class="size-3.5 shrink-0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>
                                            @endisset
                                        </button>
                                    @endforeach
                                </div>
                            </div>
                        @else
                            <button
                                type="button"
                                class="{{ $itemClasses }}"
                                x-on:click="{{ $item['action'] }}; menuClose()"
                                @isset($item['when']) x-show="{{ $item['when'] }}" @endisset
                                @isset($item['checked']) x-bind:aria-checked="{{ $item['checked'] }} ? 'true' : 'false'" role="menuitemcheckbox" @endisset
                                @isset($item['requires'])
                                    {{-- Conversion entries only work when Paperdoc is installed. --}}
                                    x-show="{{ $item['requires'] === 'import' ? 'importAvailable' : 'exportAvailable' }}"
                                    :disabled="busy"
                                @endisset
                            >
                                <span>{{ $item['label'] }}</span>
                                @isset($item['hint'])
                                    <span class="text-mini text-fg-muted">{{ $item['hint'] }}</span>
                                @endisset
                                @isset($item['checked'])
                                    <svg x-show="{{ $item['checked'] }}" viewBox="0 0 24 24" class="size-3.5 shrink-0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>
                                @endisset
                            </button>
                        @endif
                    @endforeach
                </div>
            @endforeach
        </div>
    </nav>

    {{-- While editing a header or footer: whether the first page has its own, and the way out. --}}
    <div class="nk-doc-task" x-show="hfMode" x-cloak>
        <label class="flex shrink-0 cursor-pointer items-center gap-1.5 text-xs text-fg-muted">
            <input type="checkbox" class="size-3.5 accent-primary" x-bind:checked="differentFirstPage" x-on:mousedown.prevent x-on:click.prevent="toggleFirstPage()">
            {{ $t('DifferentFirstPage', 'Different first page') }}
        </label>
        <button
            type="button"
            class="nk-editor-btn nk-editor-btn-primary"
            x-on:click="exitHeaderFooter()"
            x-text="hfMode === 'header' ? @js($t('CloseHeader', 'Close header')) : @js($t('CloseFooter', 'Close footer'))"
        ></button>
    </div>

    {{-- What is always at hand: any command by its name, and the whole screen. --}}
    <div class="nk-doc-side">
        <button type="button" class="nk-doc-search" title="{{ $t('SearchMenus', 'Search the menus') }} (Alt+/)" aria-label="{{ $t('SearchMenus', 'Search the menus') }}" x-on:click="openMenuSearch()">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/></svg>
            <span>{{ $t('SearchMenus', 'Search the menus') }}</span>
            <kbd>Alt+/</kbd>
        </button>

        @if ($templates)
            <button type="button" class="nk-tool" title="{{ $t('Templates', 'Templates') }}" x-show="hasTemplates" x-on:click="openTemplates()">
                <svg viewBox="0 0 24 24"><path d="M4 5h7v6H4zM4 14h7v5H4zM14 5h6v5h-6zM14 13h6v6h-6z"/></svg>
                <span class="sr-only">{{ $t('Templates', 'Templates') }}</span>
            </button>
        @endif

        <button type="button" class="nk-tool" title="{{ $t('FullScreen', 'Full screen') }}" x-on:click="toggleFullscreen()">
            <svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>
            <span class="sr-only">{{ $t('FullScreen', 'Full screen') }}</span>
        </button>
    </div>

    {{-- Outline panel, toggled from the View menu. --}}
    <div
        x-show="showOutline"
        x-cloak
        class="nk-editor-menu absolute left-2 top-28 z-30 max-h-80 w-56 overflow-y-auto p-2"
    >
        <div class="mb-1.5 flex items-center justify-between px-1">
            <span class="text-mini font-semibold uppercase tracking-wide text-fg-muted">{{ $t('Outline', 'Outline') }}</span>
            <button type="button" class="rounded px-1 text-xs text-fg-muted hover:bg-hover hover:text-fg" x-on:click="showOutline = false" aria-label="{{ $t('Close', 'Close') }}">×</button>
        </div>

        <template x-if="outline.length === 0">
            <p class="px-1 py-2 text-xs text-fg-muted">{{ $t('OutlineEmpty', 'Headings you add will appear here.') }}</p>
        </template>

        <template x-for="heading in outline" :key="heading.id">
            <button
                type="button"
                class="block w-full truncate rounded-md px-1.5 py-1 text-left text-xs text-fg hover:bg-hover"
                :style="`padding-left: ${(heading.level - 1) * 0.75 + 0.25}rem`"
                x-on:click="scrollToHeading(heading.id)"
                x-text="heading.text"
            ></button>
        </template>
    </div>
</div>
