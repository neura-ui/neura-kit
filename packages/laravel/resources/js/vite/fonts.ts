import { existsSync } from 'fs';
import { join, resolve } from 'path';
import { typographyPackages, type NeuraKitTypography } from '../core/typography.ts';

/**
 * The `@import`s of the font files, with `typography: { load: 'files' }`. They come from npm
 * packages the app installs, so the build puts them beside its own assets and no page asks
 * another host for them. One that is missing is said once, and left out: the text stays in
 * the next font of its list.
 */
export function fontImports(typography: NeuraKitTypography | undefined, root: string = process.cwd()): string {
  const packages = typographyPackages(typography);
  const missing = packages.filter((name) => !installed(name, root));

  if (missing.length) {
    console.warn(`⚠️  NeuraKit: these fonts are not installed. Run: npm install ${missing.join(' ')}`);
  }

  return packages.filter((name) => !missing.includes(name)).map((name) => `@import '${name}';\n`).join('');
}

/** Whether a node_modules, from the app's root up, holds the package. */
function installed(name: string, root: string): boolean {
  for (let folder = resolve(root); ; folder = resolve(folder, '..')) {
    if (existsSync(join(folder, 'node_modules', name, 'package.json'))) return true;
    if (resolve(folder, '..') === folder) return false;
  }
}

/** The files the first screen draws: the text's and the headings', in Latin. */
export function isFirstFont(file: string, families: readonly string[]): boolean {
  return families.some((family) => new RegExp(`(^|/)${family}-latin-wght-normal[^/]*\\.woff2$`).test(file));
}
