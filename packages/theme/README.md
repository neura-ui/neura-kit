# @neura-kit/theme

The Neura Kit theme for apps without Laravel: the Tailwind 4 source of the kit's CSS, a
compiled stylesheet with every class the components write, and a Vite plugin for colours,
radii and surfaces.

```css
@import "tailwindcss";
@import "@neura-kit/theme";
```

```js
// vite.config.js
import neuraKitTheme from '@neura-kit/theme/vite';

export default { plugins: [neuraKitTheme()] };
```

Fonts are a setting too: `neuraKitTheme({ typography: { preset: 'geist', load: 'files' } })`.

Without a Tailwind build, link `@neura-kit/theme/neura-kit.css` instead: it holds the rules
for every class `@neura-kit/react` and `@neura-kit/vue` write.

For HTML written by hand, link `@neura-kit/theme/html.css`: the same rules, and a short class
for each component (`btn-primary`, `card`, `input`). In a Tailwind build, import
`@neura-kit/theme/classes.css` after the theme. `@neura-kit/theme/icons.css` has the icons as
classes (`icon-check`). The list is in [`@neura-kit/html`](../html#short-classes).

`npm run classes` writes the short classes from the class tables in `packages/shared`, and
`npm run icons` the icons. Run them after a change to either, then `npm run build`.

Full guide: [Theme CSS without Laravel](https://github.com/neura-ui/neura-kit/blob/main/packages/README.md#theme-css-without-laravel-neura-kittheme).
