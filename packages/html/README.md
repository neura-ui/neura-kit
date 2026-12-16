# @neura-kit/html

Neura Kit on a plain HTML page: no build step, no Laravel, no Livewire. One script brings
Alpine with the plugins the kit's markup uses, the kit's runtime and its strings. The CSS
is [`@neura-kit/theme`](../theme), and the markup comes from `snippets/`, which Blade
rendered for each component.

Not on npm yet. Until then, build the tarballs in a clone of the repository:

```sh
npm install && npm run build
npm pack -w packages/tokens -w packages/theme -w packages/html
```

then install the three files from your project:

```sh
npm install path/to/neura-kit/neura-kit-tokens-4.0.0.tgz path/to/neura-kit/neura-kit-theme-4.0.0.tgz path/to/neura-kit/neura-kit-html-4.0.0.tgz
```

## A page

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <link rel="stylesheet" href="node_modules/@neura-kit/theme/dist/neura-kit.css">
    <script defer src="node_modules/@neura-kit/html/dist/neura-kit.global.js"></script>
</head>
<body>
    <!-- paste a snippet here, e.g. node_modules/@neura-kit/html/snippets/tabs.html -->
    <button type="button" onclick="NeuraKit.toast('Saved').success()">Save</button>
</body>
</html>
```

`demo.html`, in the package, is that page with every snippet on it: open it from the
installed package, over HTTP or straight from disk.

Once the packages are published, the same two files will come from a CDN:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@neura-kit/theme@4.0.0/dist/neura-kit.css">
<script defer src="https://cdn.jsdelivr.net/npm/@neura-kit/html@4.0.0/dist/neura-kit.global.js"></script>
```

## The two builds

| File | Load it with | Size (minified, gzip) |
| --- | --- | --- |
| `dist/neura-kit.global.js` | `<script defer src>` (or without `defer`, in `<head>` or `<body>`) | 829 kB, 255 kB: everything in one file, so it also works from `file://` |
| `dist/neura-kit.js` | `<script type="module" src>` | 245 kB, 77 kB, then the heavier features (editor, file manager, flow, charts…) from `dist/chunks/` when the page's markup uses them. Needs HTTP |

Load one of them, once. The bundle brings its own Alpine: a page that also loads Alpine
gets a warning in the console. Remove the other script.

## What the bundle does

1. Waits for the page to be parsed, so it can sit anywhere in the page.
2. Adds the toast region and the dialog manager if the page has none. `NeuraKit.toast()`
   and `NeuraKit.dialog()` then work on any page. To place them yourself, paste
   `snippets/managers.html`.
3. Registers the features the page's markup uses, loading their code first in the
   module build.
4. Starts Alpine, once.

Your own Alpine components register on `alpine:init`, as with Alpine's own CDN build. Put
this script before the bundle:

```html
<script>
    document.addEventListener('alpine:init', () => {
        Alpine.data('counter', () => ({ count: 0 }));
    });
</script>
```

The strings come with the bundle, in English and French, chosen by `<html lang>` (then the
browser's language). Nothing is requested from a server.

## Snippets

Each file in `snippets/` is what a Blade tag renders, with that tag in a comment at the top.
Copy it as is. `tests/Feature/HtmlSnippetsTest.php` fails when a view no longer renders its
snippet; `NEURA_KIT_UPDATE_FIXTURES=1` rewrites them and `demo.html`.

These were run in Chromium with the bundle alone, both builds: button, spinner, tabs,
dropdown, accordion, select, slider, checkbox group, textarea, and toasts and dialogs from
JavaScript. Other components render without Blade too, but have not been tried this way.
Some cannot work on a static page: whatever binds to Livewire (`wire:model`, `entangle`, the
Livewire table, the modal, sideover and spotlight managers), and the components that talk
to a server endpoint, such as the editor's uploads, the dropzone and the file manager.

Text the snippets carry is English: the labels written in the Blade tag, and two
`aria-label`s Blade wrote (`Notifications` on the toast region, `Value` on the slider).
Edit them on the page. What the components draw from code (dialog buttons, toast labels)
follows `<html lang>`.
