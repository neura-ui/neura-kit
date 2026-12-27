/**
 * `nativeEditor` — the kit's rich editor.
 *
 * The behaviour is in `./native-factory`, which imports no Alpine, so the
 * React and Vue packages run the same code. This file registers it.
 */


import { onAlpineInit } from '../../../runtime/alpine';
import { nativeEditor } from './native-factory';
import './menubar';

export type { NativeEditorConfig } from './native-factory';

if (typeof window !== 'undefined') {
  onAlpineInit(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const Alpine = (window as any).Alpine as any;

    Alpine.data('nativeEditor', nativeEditor);
  });
}
