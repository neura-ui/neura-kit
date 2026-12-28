# Neura Kit

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-4.0.1-green.svg)](CHANGELOG.md)

Open-source UI component library for **Laravel** (Blade, Livewire, Inertia), **Alpine.js**, **React** and **Vue**: forms, tables, modals, toasts, dark mode, and over 100 Blade components with a consistent design system.

| Resource | URL |
|----------|-----|
| **Documentation** | [docs.neuraui.dev](https://docs.neuraui.dev/) |
| **Website** | [neuraui.dev](https://neuraui.dev/) |
| **Changelog** | [CHANGELOG.md](CHANGELOG.md) |

> **4.0** makes Livewire optional and adds React and Vue packages: see [Where it runs](#where-it-runs) and [Upgrading to 4.0](#upgrading-to-40). The kit is open source (MIT): no license key, activation, or vendor dashboard.

---

## Documentation

The README covers a quick start. For installation steps, component props, layouts, theming, and live examples, use the official docs:

**[https://docs.neuraui.dev/](https://docs.neuraui.dev/)**

| Section | What you will find |
|---------|-------------------|
| [Getting started](https://docs.neuraui.dev/getting-started/installation) | Installation, Vite, `@neuraKit`, first components |
| [React](https://docs.neuraui.dev/getting-started/react), [Vue](https://docs.neuraui.dev/getting-started/vue), [plain HTML](https://docs.neuraui.dev/getting-started/html) | The same components without Laravel |
| [Usage](https://docs.neuraui.dev/getting-started/usage) | Blade syntax, with Livewire or without it |
| [Fonts](https://docs.neuraui.dev/getting-started/fonts) | Presets, your own files, one setting for every text |
| [Dark mode & theming](https://docs.neuraui.dev/getting-started/dark-mode) | Theme tokens and customization |
| [Components](https://docs.neuraui.dev/atoms) | Every atom with examples (Button, Table, Modal, Editor, …) |

---

## Requirements

- PHP 8.2+
- Laravel 11, 12, or 13
- Tailwind CSS 4+
- Alpine.js 3+
- Livewire 3 or 4, only for the Livewire parts (see [Where it runs](#where-it-runs))

---

## Where it runs

| Target | What works | Read |
|--------|-----------|------|
| **Blade** (Laravel, no Livewire) | Every `<neura::…>` component, interactive once the app starts Alpine ([step 3](#3-without-livewire-start-alpine)), toasts and confirm dialogs from JavaScript (`window.NeuraKit`), and toasts from a controller (`NeuraToast::success()`) | [Quick start](#quick-start) |
| **Livewire** | All of the above, plus the `Table` component, `ModalComponent`, `SideoverComponent` and `FloatingWindowComponent` with their managers, the spotlight, chunked uploads (`WithDropzone`), `$this->toast()` and `$this->dialog()`, and the props that bind to a property (`wire:model`, `entangle`, a modal's `name`, a wizard's `step-property`) | [Modals (Livewire)](#modals-livewire) |
| **Inertia** (React or Vue on Laravel) | Toasts from a controller shown by React or Vue (`neura-kit.inertia` middleware), tables as JSON (`TableData`), and the React and Vue components below | [packages/README.md](packages/README.md#from-a-laravel-server-toasts-and-tables) |
| **React** or **Vue**, without Laravel | Every component of the kit, from `Button` to the `Table`, the `Editor` and the `FileManager`, with Blade's markup, classes and motion, held to them by tests. Toasts, dialogs, modals, sideovers, floating windows and the spotlight open from code. What a Livewire component does on the server (validate, upload, search, save) is a function your app gives. The theme and the kit's strings (English, French) need no PHP | [React](packages/README.md#react-without-laravel-neura-kitreact), [Vue](packages/README.md#vue-without-laravel-neura-kitvue) |
| **Plain HTML** | `@neura-kit/html`: one script (Alpine, the kit's runtime and strings) and the markup Blade renders, to copy. With the compiled stylesheet of `@neura-kit/theme`. Tried with button, spinner, tabs, dropdown, accordion, select, slider, checkbox group, textarea, toasts and dialogs; not what needs Livewire or a server endpoint | [@neura-kit/html](packages/html/README.md) |

The kit's icons (`<neura::icon>`) stay in Blade: the React and Vue components take icons from any set. An icon-only React or Vue `Button` needs an `aria-label` from the app: Blade names it after its Heroicon, but the packages take any icon.

The npm packages (`@neura-kit/core`, `tokens`, `theme`, `react`, `vue`, `html`) carry the kit's version: `npm install @neura-kit/react @neura-kit/theme`, or `yarn add`.

---

## Upgrading to 4.0

- **The Laravel package moved to `packages/laravel`.** Run `php artisan neura-kit:install` again: it corrects the addresses in your Vite config, `app.css` and `app.js`. Then build your assets again.
- **Using Livewire with the kit?** Require it yourself: `composer require livewire/livewire`. 4.0 no longer installs it.
- **Using the kit without Livewire?** Start Alpine in `resources/js/app.js`, with five plugins: see [step 3](#3-without-livewire-start-alpine).
- **Reading the kit's toasts from `session('notify')`?** They are a list under `neura-kit.toasts` now: read `app(\Neura\Kit\Services\ToastService::class)->pending()`.
- **Published some of the kit's views?** Publish them again: views and scripts changed together, and several components have a new look (kanban, event calendar, table, flow, file manager, preloader).
- **A plain `wire:model` waits for the next request**, as Livewire says, on the fields that sent one at each change: write `wire:model.live` where you rely on it.
- Your `<neura::…>` tags stay as they are. The [upgrade guide](https://docs.neuraui.dev/getting-started/upgrade) goes step by step, and the [changelog](CHANGELOG.md) lists every change.

---

## Quick start

### 1. Install the package

```bash
composer require neura-ui/neura-kit:^4.0
composer require livewire/livewire   # only for the Livewire parts
```

### 2. Register the Vite plugin

In `vite.config.js`:

```js
import neuraKit from './vendor/neura-ui/neura-kit/packages/laravel/resources/js/index.ts';

export default defineConfig({
    plugins: [
        laravel({ input: ['resources/css/app.css', 'resources/js/app.js'] }),
        neuraKit(),
    ],
});
```

Import Neura Kit styles in your main CSS (see [Installation](https://docs.neuraui.dev/getting-started/installation) for the full `app.css` setup).

### 3. Without Livewire: start Alpine

With Livewire, skip this step: Livewire starts Alpine, with the plugins the kit uses.

Without it, the app starts Alpine. Install it with the plugins the kit's views use (or run `php artisan neura-kit:install-deps`, which installs the same):

```bash
npm install alpinejs @alpinejs/anchor @alpinejs/collapse @alpinejs/focus @alpinejs/intersect @alpinejs/persist
```

Then start it in `resources/js/app.js`. `alpine.ts` registers the plugins and sets `window.Alpine`:

```js
import Alpine from '../../vendor/neura-ui/neura-kit/packages/laravel/resources/js/alpine.ts';

// Register your own Alpine.data(), stores and plugins here.

Alpine.start();
```

An `app.js` that already starts Alpine, like Breeze's, works too: it just needs the five plugins. The Vite plugin puts the kit's script first in `app.js`, so the kit is ready before Alpine starts. Start Alpine in `app.js` rather than in `bootstrap.js` or a `<script>` tag, which run before the kit: the browser console says so if it happens, and also if nothing starts Alpine on a page that needs it.

The Vite plugin chooses by looking for `vendor/livewire/livewire`. To choose yourself, pass `neuraKit({ livewire: true })` or `neuraKit({ livewire: false })`: do so when the build cannot see `vendor/`, such as a Docker stage that copies only part of it. A Livewire page built without it still works, since the kit hands the start to the Livewire it finds on the page.

### 4. Enable managers in your layout

Add `@neuraKit` before `</body>` so modals, sideovers, floating windows and the spotlight work globally:

```blade
<body>
    {{ $slot }}

    @neuraKit
</body>
```

### 5. Use components

```blade
<neura::button variant="primary">Save</neura::button>

<neura::input type="email" wire:model="email" placeholder="Email" />

<neura::card>
    <neura::heading size="lg">Dashboard</neura::heading>
    <neura::text>Build faster with Neura Kit.</neura::text>
</neura::card>
```

Run `npm run dev` (or `npm run build`) after changing Vite or CSS.

---

## What is included

| Area | Highlights |
|------|------------|
| **Forms** | Input, Select, Checkbox, Radio, Switch, OTP, DatePicker, Dropzone, Editor.js, TagsInput, … |
| **Layout** | Container, Grid, Stack, Card, Sidebar patterns |
| **Feedback** | Toast, Dialog, Modal, Sideover, Floating window, Alert, Callout |
| **Data** | Table (Livewire), Chart, Kanban, Event calendar, Map, Tree, Flow |
| **Office** | Rich text editor, Sheets (a spreadsheet), Slides (presentations) |
| **UX** | Command palette, Spotlight, Float button, dark mode, theme switcher |

Browse the full list with interactive examples on **[docs.neuraui.dev](https://docs.neuraui.dev/)**.

---

## Modals (Livewire)

Create a modal component:

```bash
php artisan neura-kit:make-modal UserEdit
```

```php
use Neura\Kit\Support\Modal\ModalComponent;
use Neura\Kit\Concerns\InteractsWithNeuraKit;

class UserEdit extends ModalComponent
{
    use InteractsWithNeuraKit;

    public User $user;

    public function save(): void
    {
        $this->user->save();
        $this->toast('User saved!')->success();
        $this->closeModal();
    }

    public static function modalMaxWidth(): string
    {
        return 'lg';
    }

    public function render()
    {
        return view('livewire.user-edit');
    }
}
```

Open from another component:

```php
$this->openModal(UserEdit::class, ['user' => $user]);

// or fluent API
$this->modal(UserEdit::class)->with('user', $user)->maxWidth('xl')->open();
```

From JavaScript:

```html
<button @click="NeuraKit.modal('user-edit').with({ userId: 1 }).open()">
    Edit
</button>
```

Details: [Modal component docs](https://docs.neuraui.dev/atoms/modal).

---

## Toasts & dialogs

### Toasts (PHP)

```php
$this->toast('Saved!')->success();
$this->toast('Something went wrong')->error();
$this->toast('Processing…')->duration(6000)->info();
```

### Toasts from a controller

Outside Livewire, the toast goes to the session and the next page shows it (`@neuraKit` in
Blade; the `ShareWithInertia` middleware for React and Vue pages, see
[packages/README.md](packages/README.md#from-a-laravel-server-toasts-and-tables)):

```php
use Neura\Kit\Facades\NeuraKit;
use Neura\Kit\Facades\NeuraToast;

NeuraKit::toast('Saved!')->success();
NeuraToast::error('Something went wrong');
```

### Toasts (JavaScript)

```html
<button @click="NeuraKit.toast('Saved!').success()">Save</button>
```

### Confirm dialogs (PHP)

```php
$this->dialog('Delete user?')
    ->danger()
    ->message('This action cannot be undone.')
    ->confirmText('Delete')
    ->onConfirm('deleteUser', $userId)
    ->show();
```

### Confirm dialogs (JavaScript)

```js
NeuraKit.dialog('Delete user?')
    .danger()
    .message('This action cannot be undone.')
    .onConfirm(() => axios.delete('/users/7'))
    .show();
```

`onConfirm` and `onCancel` take a function. The dialog stays open, busy, until the promise it returns settles.
Laravel asks for its CSRF token on such a request: axios sends it from the `XSRF-TOKEN` cookie, `fetch` does not.

See [Toast](https://docs.neuraui.dev/atoms/toast) and [Dialog](https://docs.neuraui.dev/atoms/dialog) on the docs site.

---

## Dark mode

```html
<button @click="$theme.toggle()">Toggle theme</button>
<button @click="$theme.dark()">Dark</button>
<button @click="$theme.light()">Light</button>
<button @click="$theme.system()">System</button>
```

---

## Fonts

Every text of the kit takes its family, size and weight from one place. Without a setting,
nothing changes and nothing is loaded.

```js
// vite.config.js — the fonts of the whole app, in its own build
neuraKit({ typography: { preset: 'geist', load: 'files' } })
```

The build names the packages to install when they are missing
(`npm install @fontsource-variable/geist @fontsource-variable/geist-mono`). Put `@neuraFonts`
in the `<head>`: it asks for the first files early, and writes what the config and the request set.

```blade
<head>
    @neuraFonts
    @vite(['resources/css/app.css', 'resources/js/app.js'])
</head>
```

```php
// config/neura-kit.php — over those of vite.config.js, with no build
'typography' => ['preset' => 'editorial', 'scale' => 1.05, 'load' => 'bunny'],

// for one request: a tenant, a user's own setting
NeuraFont::use('inter')->set(['scale' => $user->text_scale]);
```

```js
// in the page
NeuraKit.fonts.use('geist').set({ scale: 0.95 });
NeuraKit.fonts.reset();
```

| Setting | What it takes |
| --- | --- |
| `preset` | `neura` (Instrument Sans), `system`, `inter`, `geist`, `source`, `manrope`, `jakarta`, `editorial` (Inter, headings in Newsreader) |
| `sans`, `heading`, `mono`, `serif` | A family of the kit's (`'geist'`), `'system'`, or a CSS list (`"'Brand', sans-serif"`) |
| `scale` | 0.75 to 1.5: every size at once, spacing apart |
| `sizes`, `weights` | One step: `{ ui: '0.8rem' }`, `{ medium: 450 }` |
| `tracking`, `headingTracking`, `features`, `smoothing` | Letter spacing, OpenType features (`"'cv11'"`), `'antialiased'` |
| `faces` | Your own files: `[{ family: 'Brand', src: '/fonts/brand.woff2', weight: '100 900' }]` |
| `load` | `'files'` (in vite.config.js), `'bunny'` (linked from fonts.bunny.net), or nothing |

In your own views, `text-micro`, `text-mini`, `text-ui`, `text-lead`, `font-heading` and
`tracking-heading` follow the same settings. The documents written in the editor keep their own font.

## Configuration

Publish and customize defaults:

```bash
php artisan vendor:publish --tag=neura-config
```

```php
// config/neura-kit.php
return [
    'component_prefix' => 'neura',

    'routes' => [
        // Default `web` works for public pages (e.g. documentation).
        // Use `web,auth` when upload/editor routes must require login.
        'middleware' => explode(',', env('NEURA_KIT_ROUTE_MIDDLEWARE', 'web')),
        'throttle' => env('NEURA_KIT_ROUTE_THROTTLE'),
    ],

    'upload' => [
        'max_size' => (int) env('NEURA_KIT_UPLOAD_MAX_SIZE', 100),
        'allowed_mimes' => env('NEURA_KIT_UPLOAD_ALLOWED_MIMES'),
    ],

    'editor' => [
        'allow_remote_image_download' => (bool) env('NEURA_KIT_EDITOR_ALLOW_REMOTE_IMAGES', false),
    ],
];
```

### Publish assets

```bash
php artisan vendor:publish --tag=neura-config   # config
php artisan vendor:publish --tag=neura-views    # Blade overrides
php artisan vendor:publish --tag=neura-assets   # JS/CSS into resources/
php artisan vendor:publish --tag=neura-lang     # translations, into lang/
```

---

## PHP & JavaScript helpers

Use the `InteractsWithNeuraKit` trait on Livewire components for `toast()`, `modal()`, `dialog()`, and `openModal()`.

| PHP | JavaScript |
|-----|------------|
| `$this->toast('…')->success()` | `NeuraKit.toast('…').success()` |
| `$this->modal(Class::class)->with('key', $value)->open()` | `NeuraKit.modal('name').with({…}).open()` |
| `$this->dialog('Title')->danger()->show()` | `NeuraKit.dialog('Title').danger().show()` |

In your own Blade components:

- `neura_id('my-field', $name)`: an `id` that stays the same at each render of a Livewire component. With a random one, Livewire replaces the element at each answer, with what is being typed in it.
- `neura_list($items)`: a list without gaps in its keys, to hand to a script. After `unset()` or `filter()`, `@js($items)` writes an object.

---

## Development

```bash
composer install
./vendor/bin/phpunit
```

---

## License

MIT License — see [LICENSE](LICENSE).
