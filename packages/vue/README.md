# @neura-kit/vue

Neura Kit components for Vue 3.5 and later, with or without Laravel: the markup and classes
of the kit's Blade views, held to them by tests.

```bash
npm install @neura-kit/vue   # brings @neura-kit/core, @neura-kit/tokens and @neura-kit/theme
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
- **Toasts and dialogs from code:** `ToastProvider` with `useToast()`, and `DialogProvider`
  with `useDialog()` (`confirm`, `alert` and `prompt`, all promises).
- **Config and strings:** `NeuraKitProvider`, or the `createNeuraKit()` plugin, takes them.
  English is built in; French is `@neura-kit/core/lang/fr`.
- **From a Laravel server:** `useServerToasts()` and `<ServerToasts>` show the toasts the
  server queued, and `tableQuery()` and `nextSort()` work with `TableData` JSON.
- **CSS:** `@neura-kit/theme`, with its Vite plugin or its compiled sheet.

The rest of the kit's components are Blade only for now: there is no table component yet.

Full guide: [Vue without Laravel](https://github.com/neura-ui/neura-kit/blob/main/packages/README.md#vue-without-laravel-neura-kitvue).
