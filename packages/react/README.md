# @neura-kit/react

Neura Kit components for React 18 and 19, without Laravel: the markup and classes of the
kit's Blade views, held to them by tests.

```bash
npm install @neura-kit/react   # brings @neura-kit/core, @neura-kit/tokens and @neura-kit/theme
```

```jsx
import { NeuraKitProvider, ToastProvider, Button, useToast } from '@neura-kit/react';

<NeuraKitProvider>
    <ToastProvider>
        <App />
    </ToastProvider>
</NeuraKitProvider>

function App() {
    const toast = useToast();

    return <Button onClick={() => toast.success('Saved')}>Save</Button>;
}
```

- **Components:** `Button`, `Spinner`, `Slider`, `Modal` (with `ModalHeader`, `ModalBody` and
  `ModalFooter`) and `Dialog`.
- **Toasts and dialogs from code:** `ToastProvider` with `useToast()`, and `DialogProvider`
  with `useDialog()` (`confirm`, `alert` and `prompt`, all promises).
- **Config and strings:** `NeuraKitProvider` takes them. English is built in; French is
  `@neura-kit/core/lang/fr`.
- **From a Laravel server:** `useServerToasts()` and `<ServerToasts>` show the toasts the
  server queued, and `tableQuery()` and `nextSort()` work with `TableData` JSON.
- **CSS:** `@neura-kit/theme`, with its Vite plugin or its compiled sheet.

The rest of the kit's components are Blade only for now: there is no table component yet.

Full guide: [React without Laravel](https://github.com/neura-ui/neura-kit/blob/main/packages/README.md#react-without-laravel-neura-kitreact).
