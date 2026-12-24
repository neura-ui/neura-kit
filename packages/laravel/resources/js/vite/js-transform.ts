import { resolve } from 'path';
import { existsSync } from 'fs';
import type { TransformResult } from '../core/types.ts';

export interface TransformJsOptions {
  /**
   * Whether the app runs Livewire. With it, the kit's runtime lets Livewire start Alpine
   * (app.ts); without it, the app starts Alpine (standalone.ts).
   */
  livewire: boolean;
  /** The app's root, where vendor/ and neura-kit/ are looked up. */
  root?: string;
}

const ENTRIES = ['app.ts', 'standalone.ts'];

/** Whether Livewire is installed in the app: its Composer package is in vendor/. */
export function livewireInstalled(root: string = process.cwd()): boolean {
  return existsSync(resolve(root, 'vendor/livewire/livewire'));
}

export function transformJs(code: string, options: TransformJsOptions): TransformResult | null {
  if (ENTRIES.some((entry) => code.includes(`neura-kit/packages/laravel/resources/js/${entry}`))) {
    return null;
  }

  const root = options.root ?? process.cwd();
  const entry = options.livewire ? 'app.ts' : 'standalone.ts';

  const vendorPath = resolve(root, `vendor/neura-ui/neura-kit/packages/laravel/resources/js/${entry}`);
  const localPath = resolve(root, `neura-kit/packages/laravel/resources/js/${entry}`);

  let importPath: string;

  if (existsSync(localPath)) {
    importPath = `../../neura-kit/packages/laravel/resources/js/${entry}`;
  } else if (existsSync(vendorPath)) {
    importPath = `../../vendor/neura-ui/neura-kit/packages/laravel/resources/js/${entry}`;
  } else {
    importPath = `neura-ui/neura-kit/packages/laravel/resources/js/${entry}`;
  }

  const bootstrap = "import './bootstrap'";
  const idx = code.indexOf(bootstrap);

  if (idx !== -1) {
    const pos = code.indexOf('\n', idx) + 1;
    return {
      code:
        code.slice(0, pos) +
        `import '${importPath}';\n` +
        code.slice(pos),
      map: null,
    };
  }

  return {
    code: `import '${importPath}';\n${code}`,
    map: null,
  };
}
