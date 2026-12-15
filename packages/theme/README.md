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

Without a Tailwind build, link `@neura-kit/theme/neura-kit.css` instead: it holds the rules
for every class `@neura-kit/react` and `@neura-kit/vue` write.

Full guide: [Theme CSS without Laravel](https://github.com/neura-ui/neura-kit/blob/main/packages/README.md#theme-css-without-laravel-neura-kittheme).
