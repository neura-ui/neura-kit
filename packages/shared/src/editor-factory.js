/**
 * The editor's own scripts, as they are: its behaviour (nativeEditor), its menus (nkMenubar) and
 * what they read and write a document with. They are the files Blade's pages run.
 *
 * A door of its own, with its types beside it (editor-factory.d.ts): one of the kit's modules
 * behind it (native/images.ts) does not pass a strict type check, so the packages' own check
 * stops here.
 */
export { nativeEditor } from '../../laravel/resources/js/features/editor/variants/native-factory';
export { nkMenubar } from '../../laravel/resources/js/features/editor/variants/menubar-panel';
export { toHtml, toJson } from '../../laravel/resources/js/features/editor/native/serialize';
