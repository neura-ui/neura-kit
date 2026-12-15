/**
 * @neura-kit/vue
 *
 * Neura Kit components for Vue 3 apps, with or without Laravel. The classes come from
 * @neura-kit/tokens (generated from the PHP packs), the behaviour from @neura-kit/core
 * (shared with the Alpine components), and the CSS from @neura-kit/theme:
 *
 *     @import "tailwindcss";
 *     @import "@neura-kit/theme";
 *     @import "@neura-kit/vue/tailwind.css";
 *
 * See packages/README.md for what is ported so far.
 */

export { createNeuraKit, NeuraKitProvider, useNeuraKit } from './provider';
export type { NeuraKitContextValue, NeuraKitOptions } from './provider';

export { Button } from './button';

export { Spinner } from './spinner';
export type { SpinnerSize, SpinnerVariant } from './spinner';

export { ServerToasts, ToastProvider, useServerToasts, useToast } from './toast';
export type { ToastApi, ToastPosition, ToastType } from './toast';
export type { NeuraKitProps, ServerToast } from '../../shared/src/server-toasts';

export { Dialog, Modal, ModalBody, ModalFooter, ModalHeader, useModal } from './modal';
export type { UseModal } from './modal';

export { DialogProvider, useDialog } from './dialog';
export type { DialogApi, DialogOptions, DialogResult, DialogType } from './dialog';

export { Slider } from './slider';
export type { SliderValue } from './slider';

export { OutlineIcon, XMarkIcon } from './icons';

// The JSON of TableData (Laravel) and the query string it reads; no table component yet.
export { nextSort, tableQuery } from '../../shared/src/table';
export type { TableCell, TableCellType, TableColumn, TableFilterValue, TablePagination, TableRequest, TableResponse, TableRow, TableState } from '../../shared/src/table';
