import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Against the built package, the way an app would use it. The generator is read from
// packages/laravel/resources/js/core (Node 24 strips the types) to check the build used it unchanged.
import { mkdirSync } from 'node:fs';
import { componentSources, neuraKitTheme, themeCSS } from '../dist/vite.js';
import { generateColorScale } from '../../laravel/resources/js/core/colors.ts';
import { generateThemeCSS } from '../../laravel/resources/js/core/theme.ts';

const here = dirname(fileURLToPath(import.meta.url));
const dist = resolve(here, '../dist');
const kit = resolve(here, '../../..');
const read = (file) => readFileSync(join(dist, file), 'utf8');

/** The L, C and H of `--name` in compiled CSS, whatever notation the minifier chose. */
function oklch(css, name) {
    const match = new RegExp(`${name}:\\s*oklch\\(([^)]*)\\)`).exec(css);
    if (!match) return null;
    return match[1].trim().split(/\s+/).slice(0, 3).map((part) => (part.endsWith('%') ? parseFloat(part) / 100 : parseFloat(part)));
}

function sameColor(css, name, expected) {
    const got = oklch(css, name);
    const want = oklch(`${name}: ${expected}`, name);
    return !!got && got.every((value, i) => Math.abs(value - want[i]) < 0.002 || (i === 2 && want[1] === 0));
}

function files(dir) {
    return readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => relative(dir, join(entry.parentPath, entry.name)))
        .sort();
}

test('dist/css is packages/laravel/resources/css as it was at build time', () => {
    const source = join(kit, 'packages/laravel/resources/css');
    assert.deepEqual(files(join(dist, 'css')), files(source));
    for (const file of files(source)) {
        assert.equal(read(join('css', file)), readFileSync(join(source, file), 'utf8'), file);
    }
});

test('the stock theme is the generator run with no config', () => {
    assert.ok(read('theme.css').endsWith(generateThemeCSS({})));
    assert.match(read('index.css'), /@import "\.\/theme\.css";\s*@import "\.\/base\.css";\s*@source "\.\.\/\.\.\/tokens\/dist";/);
    assert.match(read('base.css'), /@import "\.\/css\/app\.css";[\s\S]*@custom-variant dark/);
});

test('the compiled sheet carries the theme, the kit CSS, its utilities and the token classes', () => {
    const css = read('neura-kit.css');
    assert.ok(sameColor(css, '--color-primary-900', generateColorScale('neutral')[900]), 'stock primary scale');
    assert.match(css, /\.nk-slider\{/, 'kit component CSS');
    assert.match(css, /\.duration-fast\{/, 'kit @utility');
    assert.match(css, /\.bg-primary-900\{/, 'a class the button tokens hand out');
    assert.ok(css.includes(':where(.dark,.dark *)'), 'the dark variant');
    assert.match(css, /\.rounded-lg\{/, 'Tailwind utilities');
});

test('the progress bar CSS is the <style> the view writes, and the compiled sheet has it', () => {
    const squash = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim();
    const view = readFileSync(join(kit, 'packages/laravel/resources/views/neura/progress/index.blade.php'), 'utf8');
    const inline = /<style>([\s\S]*?)<\/style>/.exec(view)[1];
    assert.equal(squash(readFileSync(join(kit, 'packages/laravel/resources/css/themes/progress.css'), 'utf8')), squash(inline));
    const css = read('neura-kit.css');
    assert.match(css, /\.bg-stripes\{[^}]*linear-gradient/, 'the striped bar');
    assert.match(css, /@keyframes progress-stripes\{/, 'its animation');
    assert.match(css, /@keyframes progress-indeterminate\{/, 'the indeterminate bar');
});

test('themeCSS follows the config and leaves surfaces out until appearance is set', () => {
    const css = themeCSS({ colors: { primary: 'violet' }, radius: { button: 'full' } }, { tokens: '/srv/app/node_modules/@neura-kit/tokens/dist' });
    const violet = generateColorScale('violet');

    assert.ok(css.startsWith('@import "@neura-kit/theme/base.css";'));
    assert.ok(css.includes(`--color-primary-500: ${violet[500]};`));
    assert.ok(css.includes('--radius-button: var(--radius-full);'));
    assert.ok(!css.includes('surfaces'));
    assert.ok(css.endsWith('@source "/srv/app/node_modules/@neura-kit/tokens/dist";\n'));

    const tinted = themeCSS({ appearance: { style: 'tint', color: 'teal' } }, { tokens: null });
    assert.match(tinted, /surfaces, generated from appearance/);
    assert.ok(!tinted.includes('@source'));
});

test('the plugin swaps the theme import, in either quotes, and nothing else', async () => {
    const plugin = neuraKitTheme({ configFile: false, colors: { primary: 'rose' } });
    await plugin.configResolved({ root: here });
    const run = (code, id = '/app/src/style.css') => plugin.transform.handler(code, id)?.code ?? null;
    assert.equal(plugin.transform.order, 'pre', 'runs before Tailwind wherever it is listed');
    const rose = generateColorScale('rose')[600];

    for (const line of ['@import "@neura-kit/theme";', "@import '@neura-kit/theme';", '@import "@neura-kit/theme/index.css";']) {
        const out = run(`@import "tailwindcss";\n${line}\n.app { color: red; }\n`);
        assert.ok(out, line);
        assert.ok(out.includes(`--color-primary-600: ${rose};`), line);
        assert.ok(out.includes('@import "@neura-kit/theme/base.css";'), line);
        assert.ok(!out.includes(line), line);
        assert.ok(out.endsWith('.app { color: red; }\n'), line);
    }

    assert.match(run('@import "@neura-kit/theme";'), /@source "\/.+\/tokens\/dist";/, 'the tokens, found from the plugin');
    assert.equal(run('@import "@neura-kit/theme/neura-kit.css";'), null, 'the compiled sheet is left alone');
    assert.equal(run('@import "tailwindcss";'), null);
    assert.equal(run('@import "@neura-kit/theme";', '/app/src/main.js'), null);
});

test('the component packages an app installs become sources, found from its root', () => {
    const root = mkdtempSync(join(tmpdir(), 'neura-kit-app-'));
    try {
        assert.deepEqual(componentSources(root), [], 'none installed');
        const react = join(root, 'node_modules/@neura-kit/react');
        mkdirSync(react, { recursive: true });
        writeFileSync(join(react, 'package.json'), JSON.stringify({ name: '@neura-kit/react', exports: { './package.json': './package.json' } }));
        assert.deepEqual(componentSources(root), [join(react, 'dist')]);
        const vue = join(root, 'node_modules/@neura-kit/vue');
        mkdirSync(vue, { recursive: true });
        writeFileSync(join(vue, 'package.json'), JSON.stringify({ name: '@neura-kit/vue', exports: { './package.json': './package.json' } }));
        assert.deepEqual(componentSources(root), [join(react, 'dist'), join(vue, 'dist')], 'React and Vue, when both are there');

        const css = themeCSS({}, { tokens: '/t', sources: componentSources(root) });
        assert.ok(css.includes('@source "/t";'));
        assert.ok(css.includes(`@source "${join(react, 'dist')}";`));
        assert.ok(css.includes(`@source "${join(vue, 'dist')}";`));
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

test('the plugin adds the React source when the app has the package', async () => {
    const root = mkdtempSync(join(tmpdir(), 'neura-kit-app-'));
    try {
        const run = async () => {
            const plugin = neuraKitTheme({ configFile: false });
            await plugin.configResolved({ root });
            return plugin.transform.handler('@import "@neura-kit/theme";', '/app/style.css').code;
        };
        const source = `@source "${join(root, 'node_modules/@neura-kit/react/dist').replace(/\\/g, '/')}";`;
        assert.ok(!(await run()).includes(source), 'not installed: no source');

        const react = join(root, 'node_modules/@neura-kit/react');
        mkdirSync(react, { recursive: true });
        writeFileSync(join(react, 'package.json'), JSON.stringify({ name: '@neura-kit/react', exports: { './package.json': './package.json' } }));
        const out = await run();
        assert.ok(out.includes(source), 'installed: its dist is scanned');
        assert.match(out, /@source "\/.+\/tokens\/dist";/, 'the tokens are still scanned');
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

test('neura-kit.config.json in the Vite root is read, and the options win', async () => {
    const root = mkdtempSync(join(tmpdir(), 'neura-kit-config-'));
    try {
        writeFileSync(join(root, 'neura-kit.config.json'), JSON.stringify({ colors: { primary: 'teal', danger: 'orange' }, style: { rounded: 'xl' } }));
        const plugin = neuraKitTheme({ colors: { danger: 'pink' } });
        await plugin.configResolved({ root });
        const out = plugin.transform.handler('@import "@neura-kit/theme";', '/app/style.css').code;

        assert.ok(out.includes(`--color-primary-500: ${generateColorScale('teal')[500]};`), 'from the file');
        assert.ok(out.includes(`--color-danger-500: ${generateColorScale('pink')[500]};`), 'the option over the file');
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

async function viteBuild(plugins, tailwindFirst = false) {
    const { build } = await import('vite');
    const tailwind = (await import('@tailwindcss/vite')).default;
    const out = mkdtempSync(join(tmpdir(), 'neura-kit-theme-'));
    try {
        await build({
            root: join(here, 'fixture'),
            configFile: false,
            logLevel: 'silent',
            plugins: tailwindFirst ? [tailwind(), ...plugins] : [...plugins, tailwind()],
            build: { outDir: out, emptyOutDir: true, minify: false },
        });
        const assets = join(out, 'assets');
        const sheet = readdirSync(assets).find((file) => file.endsWith('.css'));
        return readFileSync(join(assets, sheet), 'utf8');
    } finally {
        rmSync(out, { recursive: true, force: true });
    }
}

test('typography: the files right after the theme, the settings last, the first files asked for with the page', async () => {
    const root = mkdtempSync(join(tmpdir(), 'neura-theme-'));

    try {
        for (const name of ['inter', 'newsreader', 'jetbrains-mono']) {
            mkdirSync(join(root, 'node_modules/@fontsource-variable', name), { recursive: true });
            writeFileSync(join(root, 'node_modules/@fontsource-variable', name, 'package.json'), '{}');
        }
        const plugin = neuraKitTheme({ configFile: false, typography: { preset: 'editorial', load: 'files' } });
        await plugin.configResolved({ root, base: '/app/' });
        const out = plugin.transform.handler("@import 'tailwindcss';\n@import '@neura-kit/theme';\n@theme { --font-sans: 'Mine'; }\n", '/app/style.css').code;

        assert.match(out, /^@import 'tailwindcss';\n@import '@fontsource-variable\/inter';/);
        assert.ok(out.lastIndexOf('--font-sans: "Inter Variable"') > out.indexOf("--font-sans: 'Mine'"));
        assert.equal(out.match(/font-family: "Inter Fallback"/g).length, 1);

        const bundle = Object.fromEntries(['inter-latin-wght-normal-1', 'inter-latin-ext-wght-normal-2', 'newsreader-latin-wght-normal-3', 'jetbrains-mono-latin-wght-normal-4'].map((name) => [`assets/${name}.woff2`, {}]));
        const files = (context) => plugin.transformIndexHtml('', context).map(({ attrs }) => attrs.href);
        assert.deepEqual(files({ bundle }), ['/app/assets/inter-latin-wght-normal-1.woff2', '/app/assets/newsreader-latin-wght-normal-3.woff2']);
        assert.deepEqual(files({}), [], 'nothing is built while Vite serves');
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

test('a Vite + Tailwind app without the plugin gets the stock theme', async () => {
    const css = await viteBuild([]);

    assert.ok(sameColor(css, '--color-primary-900', generateColorScale('neutral')[900]));
    assert.match(css, /\.nk-slider \{/);
    assert.match(css, /\.bg-primary-900 \{/, 'the button classes from @neura-kit/tokens');
    assert.match(css, /\.duration-fast \{/);
});

/** The last `--nk-surface` set in rules for `selector`: the one that wins. */
function lastSurface(css, selector) {
    const blocks = css.split(`${selector} {`).slice(1).map((rest) => rest.slice(0, rest.indexOf('}')));
    return blocks.flatMap((block) => [...block.matchAll(/--nk-surface:\s*([^;]+);/g)].map((decl) => decl[1])).at(-1) ?? null;
}

for (const tailwindFirst of [false, true]) {
    test(`with the plugin (${tailwindFirst ? 'Tailwind listed first' : 'listed first'}), the config reaches the CSS`, async () => {
        const theme = neuraKitTheme({ configFile: false, colors: { primary: 'violet' }, appearance: { style: 'tint' } });
        const css = await viteBuild([theme], tailwindFirst);

        assert.ok(sameColor(css, '--color-primary-900', generateColorScale('violet')[900]));
        assert.ok(!sameColor(css, '--color-primary-900', generateColorScale('neutral')[900]));
        assert.match(css, /\.bg-primary-900 \{/);
        assert.match(css, /\.nk-slider \{/);
        assert.match(lastSurface(css, 'html:root') ?? '', / 290\)$/, 'light surfaces take the hue');
        assert.match(lastSurface(css, ':root.dark, html.dark') ?? '', / 290\)$/, 'dark surfaces take the hue');
    });
}
