# @neura-kit/tokens

Neura Kit class lists, defaults and class resolvers, generated from the kit's PHP packs, so
an app or a component library gets the same classes as the Blade views. Runs in any
JavaScript app; the CSS behind the classes is `@neura-kit/theme`.

```js
import { buttonClasses } from '@neura-kit/tokens';

const { class: className } = buttonClasses({ variant: 'danger-outline', size: 'sm' });
```

`badgeClasses()` and `linkClasses()` do the same for the badge and the link.

Full guide: [Using @neura-kit/tokens without Laravel](https://github.com/neura-ui/neura-kit/blob/main/packages/README.md#using-neura-kittokens-without-laravel).
