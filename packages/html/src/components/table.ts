/**
 * The table, its actions written in JSON: `"onClick": "remove"` names a function of the page,
 * and `"href": "/users/{key}"` takes the row's key, or the text of one of its cells.
 */

import { defineComponent, h, provide, type Component } from 'vue';
import type { TableRow } from '../../../shared/src/table';
import type { TableConfirm } from '../../../shared/src/table-view';
import { DialogKey, type DialogApi } from '../../../vue/src/dialog';
import { Table } from '../../../vue/src/table';
import { named } from './read';

type Written = Record<string, unknown>;

const filled = (text: string, row: TableRow) => text.replace(/\{([\w.-]+)\}/g, (whole, key: string) => (key === 'key' ? encodeURIComponent(row.key) : encodeURIComponent(String(row.cells[key]?.text ?? whole))));

/** One action, or a menu of them. */
function action(written: Written, ofRow: boolean): Written {
    const { onClick, href } = written;

    return {
        ...written,
        ...(typeof onClick === 'string' ? { onClick: named(onClick, document.body) } : {}),
        ...(ofRow && typeof href === 'string' && href.includes('{') ? { href: (row: TableRow) => filled(href, row) } : {}),
    };
}

const list = (actions: unknown, ofRow: boolean) => (Array.isArray(actions) ? actions.map((one: Written) => action(one, ofRow)) : actions);

/** `confirm` is asked in the dialog the script puts in the page, as NeuraKit.dialog() is. */
const dialog = {
    confirm: ({ title = '', message, confirmText, cancelText, type }: TableConfirm) =>
        new Promise<boolean>((resolve) => {
            const box = window.NeuraKit!.dialog(title);
            if (message) box.message(message);
            if (confirmText) box.confirmText(confirmText);
            if (cancelText) box.cancelText(cancelText);
            if (type) box[type]();
            box.onConfirm(() => resolve(true)).onCancel(() => resolve(false)).show();
        }),
};

const { props, emits } = Table as unknown as { props: Record<string, never>; emits: Record<string, never> };

export const DataTable = defineComponent({
    name: 'NeuraDataTable',
    props,
    emits,
    setup(given: Written, { slots }) {
        provide(DialogKey, dialog as unknown as DialogApi);

        return () => h(Table as Component, { ...given, actions: list(given.actions, true), toolbarActions: list(given.toolbarActions, false) }, slots);
    },
});
