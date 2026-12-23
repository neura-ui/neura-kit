import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';
import { pathToFileURL } from 'url';
import type { NeuraKitConfig } from './types.ts';
import { mergeTypography } from './typography.ts';

const CONFIG_FILES = [
  'neura-kit.config.js',
  'neura-kit.config.mjs',
  'neura-kit.config.json',
] as const;

/** Reads neura-kit.config.{js,mjs,json} from `root` (the working directory by default). */
export async function loadNeuraConfig(root: string = process.cwd()): Promise<NeuraKitConfig> {
  for (const file of CONFIG_FILES) {
    const path = resolve(root, file);
    if (!existsSync(path)) continue;

    try {
      if (file.endsWith('.json')) {
        const content = JSON.parse(readFileSync(path, 'utf8'));
        return content as NeuraKitConfig;
      }

      const mod = await import(pathToFileURL(path).href + `?t=${Date.now()}`);
      return (mod.default ?? mod) as NeuraKitConfig;
    } catch (error) {
      console.warn(`⚠️  NeuraKit: Error loading config from ${file}:`, error);
      continue;
    }
  }

  return {};
}

/** The config file's values, overridden by the ones passed to the plugin. */
export function mergeNeuraConfig(fileConfig: NeuraKitConfig, userConfig: NeuraKitConfig): NeuraKitConfig {
  const hasAppearance = fileConfig.appearance !== undefined || userConfig.appearance !== undefined;

  return {
    ...fileConfig,
    ...userConfig,
    colors: { ...fileConfig.colors, ...userConfig.colors },
    radius: { ...fileConfig.radius, ...userConfig.radius },
    font: { ...fileConfig.font, ...userConfig.font },
    ...(fileConfig.typography || userConfig.typography ? { typography: mergeTypography(fileConfig.typography, userConfig.typography) } : {}),
    ...(hasAppearance
      ? { appearance: { ...fileConfig.appearance, ...userConfig.appearance } }
      : {}),
  };
}
