import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

/**
 * The dropzone's and the file manager's engines (packages/shared/src/{dropzone,file-manager}.ts)
 * hold their scripts' members, in their order and word for word: a member changed in
 * packages/laravel/resources/js fails here until its twin follows. What differs on purpose is named, with why.
 */

interface Pair {
    script: string;
    factory: string;
    engine: string;
    component: string;
    /** Members the engine writes otherwise. */
    differs: Record<string, string>;
    /** Members of the script the engine does without. */
    dropped: Record<string, string>;
    /** Members of the engine alone. */
    added: Record<string, string>;
    /** Constants of the script the engine does without. */
    constants?: string[];
}

const PAIRS: Pair[] = [
    {
        script: 'packages/laravel/resources/js/features/forms/dropzone.ts',
        factory: 'neuraDropzone',
        engine: 'packages/shared/src/dropzone.ts',
        component: 'dropzoneComponent',
        differs: {
            maxSize: 'the settings name it so',
            fieldName: 'the settings name it so',
            serverInvalid: 'the settings name it so',
            concurrency: 'the settings bound it',
            maxRetries: 'the view does not offer it',
            init: 'the validity mark is a prop, not an element Livewire morphs',
            destroy: 'the same',
            addFiles: "`upload` in the place of an address; a file held is its own result",
            enterRow: "the script waits for the first rows' list, which x-show shows a moment later",
            uploadOne: "the app's `upload`",
            uploadAll: "the app's `upload`",
            syncModel: 'onChange or v-model in the place of $wire.set',
            syncHiddenInputs: 'a file held is not posted; an id is posted as it is',
        },
        dropped: {
            chunkSize: "the app's `upload` sends the file whole",
            uploadUrl: '`upload`',
            uploadHeaders: '`upload`',
            wireModel: 'onChange, v-model',
            wireModelLive: 'onChange, v-model',
            wireUploads: 'files held are the value themselves',
            followModel: "the app's `value`, followed by the component",
            _wired: "Livewire's own upload",
            syncWired: "Livewire's own upload",
            _observer: 'the validity mark is a prop',
        },
        added: { uploads: 'whether there is an `upload`' },
        // What a server's status means: the app's `upload` says its own errors.
        constants: ['STATUS_MESSAGES'],
    },
    {
        script: 'packages/laravel/resources/js/features/forms/file-manager.ts',
        factory: 'neuraFileManager',
        engine: 'packages/shared/src/file-manager.ts',
        component: 'fileManagerComponent',
        differs: {},
        dropped: {},
        added: {},
    },
];

/** The members of the object a factory returns, or keeps in `component`: their name and their text, comments and spaces aside. */
function members(file: string, factory: string): Map<string, string> {
    const source = ts.createSourceFile(file, readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8'), ts.ScriptTarget.Latest, true);
    let body: ts.ObjectLiteralExpression | undefined;
    const visit = (node: ts.Node) => {
        if (ts.isFunctionDeclaration(node) && node.name?.text === factory) {
            for (const statement of node.body!.statements) {
                if (ts.isReturnStatement(statement) && statement.expression) body ??= statement.expression as ts.ObjectLiteralExpression;
                const [kept] = ts.isVariableStatement(statement) ? statement.declarationList.declarations : [];
                if (kept?.name.getText(source) === 'component') body = kept.initializer as ts.ObjectLiteralExpression;
            }
        }
        ts.forEachChild(node, visit);
    };
    visit(source);
    assert.ok(body && ts.isObjectLiteralExpression(body), `${factory} returns an object in ${file}`);
    const printer = ts.createPrinter({ removeComments: true });

    return new Map(body.properties.map((member) => [member.name!.getText(source), printer.printNode(ts.EmitHint.Unspecified, member, source).replace(/\s+/g, ' ')]));
}

/** The constants a file keeps for its members (a limit, a list of words), in capitals. */
function constants(file: string): Map<string, string> {
    const source = ts.createSourceFile(file, readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8'), ts.ScriptTarget.Latest, true);
    const printer = ts.createPrinter({ removeComments: true });
    const found = source.statements.flatMap((statement) => (ts.isVariableStatement(statement) ? [...statement.declarationList.declarations] : []));

    return new Map(found.filter((one) => /^[A-Z_]+$/.test(one.name.getText(source))).map((one) => [one.name.getText(source), printer.printNode(ts.EmitHint.Unspecified, one, source).replace(/\s+/g, ' ')]));
}

for (const pair of PAIRS) {
    test(`${pair.engine} counts as ${pair.script} does`, () => {
        const engine = constants(pair.engine);
        const script = constants(pair.script);
        assert.deepEqual([...script.keys()].filter((name) => !engine.has(name)), pair.constants ?? [], 'every constant of the script');
        for (const [name, text] of script) if (engine.has(name)) assert.equal(engine.get(name), text, name);
    });

    test(`${pair.engine} holds ${pair.script}, word for word`, () => {
        const script = members(pair.script, pair.factory);
        const engine = members(pair.engine, pair.component);
        const shared = [...script.keys()].filter((name) => !(name in pair.dropped));
        assert.deepEqual([...engine.keys()].filter((name) => !(name in pair.added)), shared, 'the same members, in the same order');
        for (const name of [...Object.keys(pair.dropped), ...Object.keys(pair.differs)]) assert.ok(script.has(name), `${name} is in the script`);
        for (const name of shared) {
            if (name in pair.differs) assert.notEqual(engine.get(name), script.get(name), `${name}: the same as the script's: take it off the list`);
            else assert.equal(engine.get(name), script.get(name), `${name}: not the script's`);
        }
    });
}
