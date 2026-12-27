<?php

use Neura\Kit\Enum\Packs;
use Neura\Kit\NeuraKitConfig as Config;

return [

    /*
    |--------------------------------------------------------------------------
    | Component Prefix
    |--------------------------------------------------------------------------
    |
    | This option controls the prefix for NeuraKit components.
    | By default, components are accessed via x-neura:component-name
    |
    */

    'component_prefix' => 'neura',

    /*
    |--------------------------------------------------------------------------
    | Global Styles
    |--------------------------------------------------------------------------
    |
    | This option controls the global styles for NeuraKit components.
    | These values will be used as defaults when 'global' is specified.
    |
    */

    'style' => [
        'shadow' => Packs\Shadow::SM,
        'rounded' => Packs\Rounded::LG,
        'color' => Packs\Color::PRIMARY,
    ],

    /*
    |--------------------------------------------------------------------------
    | Fonts
    |--------------------------------------------------------------------------
    |
    | The fonts of every component, written by `@neuraFonts` in the page's <head>.
    | They win over those the assets were built with (`neuraKit({ typography })` in
    | vite.config.js), and `NeuraFont::set()` changes them for one request.
    |
    | 'preset' => 'neura', 'system', 'inter', 'geist', 'source', 'manrope', 'jakarta'
    |             or 'editorial'
    | 'sans', 'heading', 'mono', 'serif' => a family of the kit's ('geist'), 'system'
    |             or a CSS list ("'Brand', sans-serif")
    | 'scale' => 0.95 makes every text smaller, 1.05 larger
    | 'load' => 'bunny' links the files from fonts.bunny.net
    |
    */

    'typography' => [],

    /*
    |--------------------------------------------------------------------------
    | Component Configuration
    |--------------------------------------------------------------------------
    |
    | Configure defaults and packs for each component type.
    | You can override default values and swap pack classes.
    |
    */

    'button' => Config::button(),

    'split-button' => Config::splitButton(),

    'button-group' => Config::buttonGroup(),

    'expanding-button-group' => Config::expandingButtonGroup(),

    'float-button' => Config::floatButton(),

    'confirm-morph' => Config::confirmMorph(),

    'badge' => Config::badge(),

    'alert' => Config::alert(),

    'avatar' => Config::avatar(),

    'icon-stack' => Config::iconStack(),

    'icon' => Config::icon(),

    'orb' => Config::orb(),

    'preloader' => Config::preloader(),

    'contribution-graph' => Config::contributionGraph(),

    'input' => Config::input(),

    'number-field' => Config::numberField(),

    'mention-input' => Config::mentionInput(),

    'signature-pad' => Config::signaturePad(),

    'filters' => Config::filters(),

    'rule-builder' => Config::ruleBuilder(),

    'textarea' => Config::input(),

    'select' => Config::input(),

    'otp' => Config::input(),

    'autocomplete' => Config::input(),

    'rich-editor' => Config::input(),

    'dropzone' => Config::dropzone(),

    'file-manager' => Config::fileManager(),

    'fieldset' => Config::fieldset(),

    'popup' => Config::popup(),

    'modal' => Config::modal(),

    'sideover' => Config::sideover(),
    'floating-window' => Config::floatingWindow(),

    'card' => Config::card(),

    'dropdown' => Config::dropdown(),

    'context-menu' => Config::dropdown(),

    'command' => Config::command(),

    'spotlight' => Config::spotlight(),

    'composer' => Config::composer(),

    'checkbox' => Config::checkbox(),

    'radio' => Config::radio(),

    'toggle' => Config::toggle(),

    'navlist' => Config::navlist(),

    'navbar' => Config::navbar(),

    'breadcrumbs' => Config::breadcrumbs(),

    'tabs' => Config::tabs(),

    'link' => Config::link(),

    'callout' => Config::callout(),

    'dialog' => Config::dialog(),

    'toast' => Config::toast(),

    'empty-state' => Config::emptyState(),

    'progress' => Config::progress(),

    'skeleton' => Config::skeleton(),

    'chart' => Config::chart(),

    'map' => Config::map(),

    'network-map' => Config::networkMap(),

    'sparkline' => Config::sparkline(),

    'bars' => Config::bars(),

    'tree' => Config::tree(),

    'json-viewer' => Config::jsonViewer(),

    'flow' => Config::flow(),

    'kanban' => Config::kanban(),

    'sheets' => Config::sheets(),

    'slides' => Config::slides(),

    'time-dial' => Config::timeDial(),

    'date-reel' => Config::dateReel(),

    'calendar' => Config::calendar(),

    'time-picker' => Config::timePicker(),

    'time-grid' => Config::timeGrid(),

    'recurrence' => Config::recurrence(),

    'slider' => Config::slider(),

    'rating' => Config::rating(),

    'activity-rings' => Config::activityRings(),

    'event-calendar' => Config::eventCalendar(),

    'image-gallery' => Config::imageGallery(),

    'popover' => Config::popup(),

    'tooltip' => Config::tooltip(),

    'hover-card' => Config::hoverCard(),

    'table' => Config::table(),

    'wizard' => Config::wizard(),

    /*
    |--------------------------------------------------------------------------
    | HTTP Routes (uploads, editor)
    |--------------------------------------------------------------------------
    |
    | Middleware applied to Neura Kit utility routes. Defaults require an
    | authenticated session. Override in your app if a route must stay public.
    |
    | Default is web-only (CSRF + session) so demos and docs work without login.
    | For production back office, set: NEURA_KIT_ROUTE_MIDDLEWARE=web,auth
    |
    | Example: NEURA_KIT_ROUTE_MIDDLEWARE=web,auth,throttle:uploads
    |
    */

    'routes' => [
        'middleware' => array_values(array_filter(array_map(
            'trim',
            explode(',', (string) env('NEURA_KIT_ROUTE_MIDDLEWARE', 'web'))
        ))),
        'throttle' => env('NEURA_KIT_ROUTE_THROTTLE', '60,1'),
    ],

    'upload' => [
        'max_size' => env('NEURA_KIT_UPLOAD_MAX_SIZE', 100), // MB
        'chunk_size' => env('NEURA_KIT_UPLOAD_CHUNK_SIZE', 1), // MB
        'disk' => env('LIVEWIRE_DISK', 'local'),
        /*
         * Server-side MIME allowlist for assembled chunk uploads.
         * null = no MIME enforcement (client accept only).
         * Example: image/jpeg,image/png,application/pdf
         */
        'allowed_mimes' => env('NEURA_KIT_UPLOAD_ALLOWED_MIMES')
            ? array_values(array_filter(array_map('trim', explode(',', (string) env('NEURA_KIT_UPLOAD_ALLOWED_MIMES')))))
            : null,
    ],

    /*
    |--------------------------------------------------------------------------
    | Editor Configuration
    |--------------------------------------------------------------------------
    |
    | The editor is a paginated, word-processor style component with no
    | third-party editor dependency. Pages auto-flow, so the page settings
    | below define the sheet content is measured against.
    |
    */

    'editor' => [
        // Paper the document flows onto.
        'page_size' => env('NEURA_KIT_EDITOR_PAGE_SIZE', 'a4'), // 'a4', 'letter' or 'legal'
        'orientation' => env('NEURA_KIT_EDITOR_ORIENTATION', 'portrait'), // 'portrait' or 'landscape'

        // Put right what is typed: curled quotes, dashes, arrows, fractions, and addresses made links.
        'autotext' => (bool) env('NEURA_KIT_EDITOR_AUTOTEXT', true),

        // Image uploads.
        'max_image_size' => env('NEURA_KIT_EDITOR_MAX_IMAGE_SIZE', 10240), // KB (10MB default)
        'image_disk' => env('NEURA_KIT_EDITOR_IMAGE_DISK', 'public'), // 'public', 'local', 's3', etc.
        'image_path' => env('NEURA_KIT_EDITOR_IMAGE_PATH', 'editor/images'),

        /*
         * Document conversion via paperdoc-dev/paperdoc-lib (optional).
         * Export renders the editor's HTML with its current page setup;
         * import parses an uploaded file back into editable HTML.
         */
        'export_formats' => ['pdf', 'docx', 'html', 'md'],
        'import_formats' => ['docx', 'html', 'md', 'txt', 'csv', 'pdf'],
        'max_export_bytes' => (int) env('NEURA_KIT_EDITOR_MAX_EXPORT_BYTES', 5_242_880), // 5 MB of HTML
        'max_import_kilobytes' => (int) env('NEURA_KIT_EDITOR_MAX_IMPORT_KB', 20_480), // 20 MB upload

        /*
         * People "@" can mention, searched as you type: GET {url}?q=…, answering a
         * JSON list (or { data: [...] }) of { id, name, email?, avatar? }. The
         * `mentions` prop gives people up front; `mentions-url` overrides this.
         */
        'mentions_url' => env('NEURA_KIT_EDITOR_MENTIONS_URL'),

        /*
         * Version history. Versions are kept in the browser (IndexedDB) unless
         * `url` names an endpoint of the app (see the editor docs for its JSON
         * API). A stretch of editing within `interval` seconds is one version;
         * a pause of `idle` seconds records it; `limit` unnamed versions stay
         * (named ones always do).
         */
        'history' => [
            'enabled' => (bool) env('NEURA_KIT_EDITOR_HISTORY', true),
            'url' => env('NEURA_KIT_EDITOR_VERSIONS_URL'),
            'interval' => 300,
            'idle' => 20,
            'limit' => 100,
        ],
    ],
];
