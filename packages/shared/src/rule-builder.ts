import { componentDefault, roundedClass, ruleBuilder as ruleBuilderTokens, type NeuraKitStyleConfig } from '@neura-kit/tokens';
import { phpFloatText, phpInt, phpOn, phpTitle, phpTruthy } from './utils';

/**
 * <neura::rule-builder>, for the component packages: what the view
 * (packages/laravel/resources/views/neura/rule-builder) works out in PHP, and its Alpine script
 * (packages/laravel/resources/js/features/data/rule-builder.ts), step for step, outside Alpine. A rule builder
 * edits one value: WHEN, a group of rules and groups joined by "and" or "or", and THEN, the
 * actions to run if it holds and if it does not.
 *
 * As the view does, a new value from the app is drawn and not sent back, a change the user
 * makes is sent once, a press on a second menu's button opens that menu, values alike (1 and
 * '1') each have their chip, and an empty builder takes a rule.
 *
 * Where the components part from the view, on purpose:
 * - new fields, actions, limits and words reach the builder (the view reads them once);
 * - the ids it makes are the same on the server and in the page (the view's are random), so a
 *   page drawn on the server takes them as they are; they skip the ids the value holds, so a
 *   value saved and given back makes none twice.
 * The rows the view keeps for a group's rules past the last level are not drawn: no group
 * reaches that level (a value's deeper groups are dropped, and only the first levels can add
 * one).
 */

export type RuleBuilderCombinator = 'and' | 'or';

export interface RuleBuilderRule {
    id: string;
    kind: 'rule';
    field: string;
    operator: string;
    values: unknown[];
    locked?: boolean;
}

export interface RuleBuilderGroup {
    id: string;
    kind: 'group';
    combinator: RuleBuilderCombinator;
    children: Array<RuleBuilderRule | RuleBuilderGroup>;
    locked?: boolean;
}

export interface RuleBuilderActionNode {
    id: string;
    type: string;
    params: Record<string, unknown>;
}

export interface RuleBuilderValue {
    when: RuleBuilderGroup;
    then: { ifTrue: RuleBuilderActionNode[]; ifFalse: RuleBuilderActionNode[] };
}

export interface RuleBuilderOption {
    value: unknown;
    label: unknown;
    color?: unknown;
    icon?: unknown;
}

/** A field as the app gives it; `key` alone will do. */
export interface RuleBuilderField {
    key: unknown;
    label?: unknown;
    type?: unknown;
    icon?: unknown;
    placeholder?: unknown;
    options?: unknown;
    operators?: unknown;
    defaultOperator?: unknown;
}

/** An action as the app gives it, with its parameters (`text` or `select`). */
export interface RuleBuilderAction {
    key: unknown;
    label?: unknown;
    params?: unknown;
}

interface FieldConfig {
    key: unknown;
    label: unknown;
    type: unknown;
    icon: unknown;
    placeholder: unknown;
    options: Array<{ value: unknown; label: unknown; color: unknown; icon: unknown }>;
    operators: unknown[];
    defaultOperator: unknown;
}

interface ActionParam {
    key: unknown;
    label: unknown;
    type: unknown;
    placeholder: unknown;
    options: Array<{ value: unknown; label: unknown }>;
}

interface ActionDef {
    key: unknown;
    label: unknown;
    params: ActionParam[];
}

export interface RuleBuilderSize {
    row: string;
    control: string;
    icon: string;
    chip: string;
    rail: string;
}

/** The words the view takes from the translations (lang/*.json). */
const LABEL_KEYS = [
    'when', 'then', 'and', 'or', 'addRule', 'addGroup', 'addCondition', 'addAction', 'ifTrue', 'ifFalse', 'groupLabel', 'lockedCondition',
    'selectField', 'selectOperator', 'selectValue', 'selectAction', 'dragToReorder', 'removeRule', 'removeGroup', 'removeAction', 'toggleCombinator', 'addValue', 'removeValue',
] as const;

const OPERATOR_KEYS: Record<string, string> = {
    is: 'is', is_not: 'isNot', is_any_of: 'isAnyOf', is_not_any_of: 'isNotAnyOf', includes_all: 'includesAll', excludes_all: 'excludesAll',
    contains: 'contains', not_contains: 'notContains', starts_with: 'startsWith', ends_with: 'endsWith', greater_than: 'greaterThan', less_than: 'lessThan',
    at_least: 'atLeast', at_most: 'atMost', empty: 'isEmpty', not_empty: 'isNotEmpty',
};

const OPERATOR_SETS: Record<string, string[]> = {
    select: ['is', 'is_not', 'empty', 'not_empty'],
    multiselect: ['is_any_of', 'is_not_any_of', 'includes_all', 'excludes_all', 'empty', 'not_empty'],
    text: ['contains', 'not_contains', 'starts_with', 'ends_with', 'is', 'empty', 'not_empty'],
    number: ['is', 'is_not', 'greater_than', 'less_than', 'empty', 'not_empty'],
    date: ['is', 'is_not', 'greater_than', 'less_than', 'empty', 'not_empty'],
};

const DEFAULT_OPERATORS: Record<string, string> = { select: 'is', multiselect: 'is_any_of', text: 'contains', number: 'is', date: 'is' };

const LIST_OPERATORS = ['is_any_of', 'is_not_any_of', 'includes_all', 'excludes_all'];

/** `$table[$key]` / `table[key]` found, an own entry only. */
const has = (table: object, key: unknown) => (typeof key === 'string' || typeof key === 'number') && Object.prototype.hasOwnProperty.call(table, String(key));

/** An array, or a PHP array's values (collect(...)->values()). */
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : value && typeof value === 'object' ? Object.values(value) : []);

/** (string) $value. */
const phpText = (value: unknown): string => {
    if (value === null || value === undefined || value === false) return '';
    if (value === true) return '1';
    if (typeof value === 'number') return phpFloatText(value);
    return String(value);
};

const field = (raw: unknown): Record<string, unknown> => (raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {});

/** The icons the view draws through <neura::icon> (Heroicons outline, 24×24). */
export const RULE_BUILDER_ICONS = {
    plus: 'M12 4.5V19.5M19.5 12L4.5 12',
    check: 'M4.5 12.75L10.5 18.75L19.5 5.25',
    'x-mark': 'M6 18L18 6M6 6L18 18',
    'chevron-down': 'M19.5 8.25L12 15.75L4.5 8.25',
    'lock-closed':
        'M16.5 10.5V6.75C16.5 4.26472 14.4853 2.25 12 2.25C9.51472 2.25 7.5 4.26472 7.5 6.75V10.5M6.75 21.75H17.25C18.4926 21.75 19.5 20.7426 19.5 19.5V12.75C19.5 11.5074 18.4926 10.5 17.25 10.5H6.75C5.50736 10.5 4.5 11.5074 4.5 12.75V19.5C4.5 20.7426 5.50736 21.75 6.75 21.75Z',
    trash: 'M14.7404 9L14.3942 18M9.60577 18L9.25962 9M19.2276 5.79057C19.5696 5.84221 19.9104 5.89747 20.25 5.95629M19.2276 5.79057L18.1598 19.6726C18.0696 20.8448 17.0921 21.75 15.9164 21.75H8.08357C6.90786 21.75 5.93037 20.8448 5.8402 19.6726L4.77235 5.79057M19.2276 5.79057C18.0812 5.61744 16.9215 5.48485 15.75 5.39432M3.75 5.95629C4.08957 5.89747 4.43037 5.84221 4.77235 5.79057M4.77235 5.79057C5.91878 5.61744 7.07849 5.48485 8.25 5.39432M15.75 5.39432V4.47819C15.75 3.29882 14.8393 2.31423 13.6606 2.27652C13.1092 2.25889 12.5556 2.25 12 2.25C11.4444 2.25 10.8908 2.25889 10.3394 2.27652C9.16065 2.31423 8.25 3.29882 8.25 4.47819V5.39432M15.75 5.39432C14.5126 5.2987 13.262 5.25 12 5.25C10.738 5.25 9.48744 5.2987 8.25 5.39432',
} as const;

export type RuleBuilderIcon = keyof typeof RULE_BUILDER_ICONS;

export interface RuleBuilderProps {
    fields?: unknown;
    actions?: unknown;
    maxDepth?: unknown;
    then?: unknown;
    combinators?: unknown;
    disabled?: unknown;
    size?: unknown;
    rounded?: unknown;
}

/** What the view works out in PHP: the fields and actions it hands its script, its words and its classes. */
export function ruleBuilderSettings(props: RuleBuilderProps, t: (key: string) => string, config: NeuraKitStyleConfig = {}) {
    const given = (name: keyof RuleBuilderProps, fallback: unknown) => (props[name] === undefined ? fallback : props[name]);
    const disabled = phpOn(given('disabled', false));
    const then = phpOn(given('then', true));
    // (array) $combinators, kept to "and" and "or" in that order.
    const raw = given('combinators', ['and', 'or']);
    const wanted = raw === null || raw === undefined ? [] : Array.isArray(raw) || typeof raw === 'object' ? list(raw) : [raw];
    const kept = (['and', 'or'] as const).filter((combinator) => wanted.some((value) => phpText(value) === combinator));
    const combinators: RuleBuilderCombinator[] = kept.length ? kept : ['and', 'or'];
    let maxDepth = phpInt(props.maxDepth ?? componentDefault('rule-builder', 'max-depth', config) ?? 3);
    if (maxDepth < 1) maxDepth = 3;

    const fields: FieldConfig[] = list(props.fields).map((raw) => {
        const entry = field(raw);
        const type = entry.type ?? 'select';
        const operators = list(entry.operators ?? (has(OPERATOR_SETS, type) ? OPERATOR_SETS[type as string] : OPERATOR_SETS.select));
        const preferred = has(DEFAULT_OPERATORS, type) ? DEFAULT_OPERATORS[type as string] : 'is';
        return {
            key: entry.key,
            label: entry.label ?? phpTitle(phpText(entry.key)),
            type,
            icon: entry.icon ?? null,
            placeholder: entry.placeholder ?? null,
            options: list(entry.options).map((option) => {
                const one = field(option);
                return { value: one.value, label: one.label, color: one.color ?? null, icon: one.icon ?? null };
            }),
            operators,
            // A field that narrows its operators starts on the first of them, unless its type's default is among them.
            defaultOperator: entry.defaultOperator ?? (operators.includes(preferred) ? preferred : (operators[0] ?? 'is')),
        };
    });

    const actions: ActionDef[] = list(props.actions).map((raw) => {
        const entry = field(raw);
        return {
            key: entry.key,
            label: entry.label ?? phpTitle(phpText(entry.key)),
            params: list(entry.params).map((param) => {
                const one = field(param);
                return {
                    key: one.key,
                    label: one.label ?? phpTitle(phpText(one.key)),
                    type: one.type ?? 'text',
                    placeholder: one.placeholder ?? null,
                    options: list(one.options).map((option) => ({ value: field(option).value, label: field(option).label })),
                };
            }),
        };
    });

    const labels = Object.fromEntries(LABEL_KEYS.map((key) => [key, t(key)])) as Record<string, string>;
    const operatorLabels = Object.fromEntries(Object.entries(OPERATOR_KEYS).map(([operator, key]) => [operator, t(key)]));

    // PackResolver::ruleBuilderSize(): the pack's own sizes, `sm` for any other.
    const sizes = ruleBuilderTokens.size as Record<string, RuleBuilderSize>;
    const sizeName = given('size', componentDefault('rule-builder', 'size', config));
    const size = phpTruthy(sizeName) && has(sizes, phpText(sizeName)) ? sizes[phpText(sizeName)] : sizes.sm;
    const rounded = roundedClass((given('rounded', componentDefault('rule-builder', 'rounded', config)) ?? undefined) as string | undefined, config);

    const pill = `${size.control} inline-flex items-center gap-1 rounded-md border border-edge/80 bg-surface-raised/80 text-fg hover:bg-hover disabled:opacity-50`;
    return {
        then,
        maxDepth,
        size,
        rounded,
        classes: {
            pill,
            ghostPill: `${size.control} inline-flex items-center gap-1 rounded-md text-fg-secondary hover:bg-hover hover:text-fg disabled:opacity-50`,
            ghostText: `${size.control} inline-flex items-center gap-1 rounded-md text-fg-secondary`,
            staticValue: `${size.control} inline-flex items-center gap-1 rounded-md border border-edge/80 bg-surface-raised/80 text-fg`,
        },
        machine: { fields, actions, maxDepth, combinators, disabled, labels, operatorLabels } as RuleBuilderMachineConfig,
    };
}

export interface RuleBuilderMachineConfig {
    fields: FieldConfig[];
    actions: ActionDef[];
    maxDepth: number;
    combinators: RuleBuilderCombinator[];
    disabled: boolean;
    labels: Record<string, string>;
    operatorLabels: Record<string, string>;
}

type DragKind = 'when' | 'then-true' | 'then-false';
type Branch = 'ifTrue' | 'ifFalse';
type Node = RuleBuilderRule | RuleBuilderGroup;

/**
 * Ids the same wherever they are made: the instance's seed and a count, hashed (FNV-1a). An id
 * the value already holds is skipped (`taken`): a value saved and given back to a builder with
 * the same seed holds the ids it made then.
 */
function idMaker(seed: string, taken: Set<string>) {
    let count = 0;
    return (prefix: string) => {
        for (;;) {
            let hash = 0x811c9dc5;
            for (const char of `${seed}:${count++}`) {
                hash ^= char.charCodeAt(0);
                hash = Math.imul(hash, 0x01000193) >>> 0;
            }
            const id = prefix + hash.toString(36).padStart(8, '0');
            if (!taken.has(id)) {
                taken.add(id);
                return id;
            }
        }
    };
}

/** The ids a value from the app holds, in WHEN's nodes and THEN's actions. */
function holdIds(raw: unknown, taken: Set<string>) {
    const node = (one: unknown): void => {
        if (!one || typeof one !== 'object') return;
        const { id, children } = one as { id?: unknown; children?: unknown };
        if (typeof id === 'string') taken.add(id);
        if (Array.isArray(children)) children.forEach(node);
    };
    if (!raw || typeof raw !== 'object') return;
    const { when, then } = raw as { when?: unknown; then?: { ifTrue?: unknown; ifFalse?: unknown } };
    node(when);
    for (const branch of [then?.ifTrue, then?.ifFalse]) if (Array.isArray(branch)) branch.forEach(node);
}

function allowedCombinator(wanted: unknown, combinators: RuleBuilderCombinator[]): RuleBuilderCombinator {
    if ((wanted === 'and' || wanted === 'or') && combinators.includes(wanted)) return wanted;
    return combinators.includes('and') ? 'and' : (combinators[0] ?? 'and');
}

function singleOptionValue(config: FieldConfig | null | undefined): unknown {
    if (!config) return null;
    if (config.type !== 'select' && config.type !== 'multiselect') return null;
    if (config.options.length !== 1) return null;
    return config.options[0].value;
}

/** The script's own functions, on a value: what it keeps of what the app gives, and how it fills the gaps. */
function normalizer(uid: (prefix: string) => string) {
    const emptyValue = (combinators: RuleBuilderCombinator[]): RuleBuilderValue => ({
        when: { id: uid('g'), kind: 'group', combinator: allowedCombinator('and', combinators), children: [] },
        then: { ifTrue: [], ifFalse: [] },
    });

    const rule = (raw: Partial<RuleBuilderRule> | null | undefined, fields: Record<string, FieldConfig>): RuleBuilderRule => {
        const name = raw?.field ?? Object.keys(fields)[0] ?? '';
        const config = fields[name];
        const operator = raw?.operator ?? (config?.defaultOperator as string | undefined) ?? 'is';
        let values = Array.isArray(raw?.values) ? [...raw!.values!] : [];
        if (values.length === 0 && operator !== 'empty' && operator !== 'not_empty') {
            const single = singleOptionValue(config);
            if (single !== null) values = [single];
        }
        return { id: raw?.id ?? uid('r'), kind: 'rule', field: name, operator, values, locked: Boolean(raw?.locked) };
    };

    const group = (
        raw: Partial<RuleBuilderGroup> | null | undefined,
        fields: Record<string, FieldConfig>,
        depth: number,
        maxDepth: number,
        combinators: RuleBuilderCombinator[],
    ): RuleBuilderGroup => {
        const children = Array.isArray(raw?.children)
            ? (raw!.children!.map((child) => {
                  if (child && (child as RuleBuilderGroup).kind === 'group') {
                      if (depth + 1 >= maxDepth) return null;
                      return group(child as RuleBuilderGroup, fields, depth + 1, maxDepth, combinators);
                  }
                  return rule(child as RuleBuilderRule, fields);
              }).filter(Boolean) as Node[])
            : [];
        return { id: raw?.id ?? uid('g'), kind: 'group', combinator: allowedCombinator(raw?.combinator, combinators), children, locked: Boolean(raw?.locked) };
    };

    const action = (raw: Partial<RuleBuilderActionNode> | null | undefined, actions: ActionDef[]): RuleBuilderActionNode => {
        const type = raw?.type ?? (actions[0]?.key as string | undefined) ?? '';
        const def = actions.find((a) => a.key === type);
        const params: Record<string, unknown> = { ...(raw?.params ?? {}) };
        for (const param of def?.params ?? []) {
            if (!((param.key as string) in params)) params[param.key as string] = param.type === 'select' ? (param.options?.[0]?.value ?? '') : '';
        }
        return { id: raw?.id ?? uid('a'), type, params };
    };

    const value = (raw: unknown, fields: Record<string, FieldConfig>, actions: ActionDef[], maxDepth: number, combinators: RuleBuilderCombinator[]): RuleBuilderValue => {
        if (!raw || typeof raw !== 'object') return emptyValue(combinators);
        const given = raw as Partial<RuleBuilderValue>;
        return {
            when: group(given.when ?? emptyValue(combinators).when, fields, 0, maxDepth, combinators),
            then: {
                ifTrue: Array.isArray(given.then?.ifTrue) ? given.then!.ifTrue!.map((a) => action(a, actions)) : [],
                ifFalse: Array.isArray(given.then?.ifFalse) ? given.then!.ifFalse!.map((a) => action(a, actions)) : [],
            },
        };
    };

    return { rule, action, value };
}

export interface RuleBuilderHost {
    /** The view's `rule-builder-changed` event, from the root. */
    emit(value: RuleBuilderValue): void;
    /** The app's onChange / v-model. */
    changed(value: RuleBuilderValue): void;
}

/**
 * The view's script: the value, the menu open, the drafts of the free lists and the drag. Each
 * gesture that changes the value tells the app once, as the script's deep watch does.
 */
export function ruleBuilderMachine(config: RuleBuilderMachineConfig, given: unknown, seed: string, host: RuleBuilderHost, notify: () => void) {
    const taken = new Set<string>();
    holdIds(given, taken);
    const uid = idMaker(seed, taken);
    const normal = normalizer(uid);
    let settings = config;
    let fieldConfigs: Record<string, FieldConfig> = {};
    let actionMap: Record<string, ActionDef> = {};
    const index = () => {
        fieldConfigs = Object.fromEntries(settings.fields.map((f) => [f.key as string, f]));
        actionMap = Object.fromEntries(settings.actions.map((a) => [a.key as string, a]));
    };
    index();
    // The value as last given or sent to the app: a value the app gives again is no news.
    let lastModelJson: string | null = given === undefined || given === null ? null : JSON.stringify(given);
    let touched = false;
    const touch = () => {
        touched = true;
    };

    const findGroup = (id: string, root: RuleBuilderGroup = m.value.when): RuleBuilderGroup | null => {
        if (root.id === id) return root;
        for (const child of root.children) {
            if (child.kind === 'group') {
                const found = findGroup(id, child);
                if (found) return found;
            }
        }
        return null;
    };
    const findParent = (nodeId: string, root: RuleBuilderGroup = m.value.when): RuleBuilderGroup | null => {
        for (const child of root.children) {
            if (child.id === nodeId) return root;
            if (child.kind === 'group') {
                const found = findParent(nodeId, child);
                if (found) return found;
            }
        }
        return null;
    };
    const depthOf = (groupId: string, root: RuleBuilderGroup = m.value.when, depth = 0): number => {
        if (root.id === groupId) return depth;
        for (const child of root.children) {
            if (child.kind === 'group') {
                const d = depthOf(groupId, child, depth + 1);
                if (d >= 0) return d;
            }
        }
        return -1;
    };
    /** The rule a gesture may change: found, a rule, not locked. */
    const openRule = (ruleId: string): RuleBuilderRule | null => {
        if (m.isDisabled) return null;
        const rule = findParent(ruleId)?.children.find((c) => c.id === ruleId);
        return rule && rule.kind === 'rule' && !rule.locked ? rule : null;
    };
    /** An assignment, told as Alpine's reactivity tells it: a new array or object always, a primitive when it differs. */
    const set = <T extends object, K extends keyof T>(target: T, key: K, next: T[K]) => {
        if (typeof next === 'object' && next !== null) touch();
        else if (target[key] !== next) touch();
        target[key] = next;
    };
    const defaultRule = () => normal.rule({ field: (settings.fields[0]?.key as string | undefined) ?? '' }, fieldConfigs);

    /** One gesture: what it changed goes to the app once, then the view is drawn again. */
    const gesture = <A extends unknown[]>(run: (...args: A) => void) => (...args: A) => {
        touched = false;
        run(...args);
        if (touched) {
            touched = false;
            const snapshot = JSON.parse(JSON.stringify(m.value)) as RuleBuilderValue;
            lastModelJson = JSON.stringify(snapshot);
            host.emit(snapshot);
            host.changed(JSON.parse(lastModelJson));
        }
        notify();
    };

    const m = {
        value: normal.value(given, fieldConfigs, settings.actions, settings.maxDepth, settings.combinators),
        open: null as string | null,
        chipDraft: {} as Record<string, string>,
        drag: { kind: null as DragKind | null, parentId: null as string | null, nodeId: null as string | null, overId: null as string | null },

        get isDisabled() {
            return settings.disabled;
        },
        get maxDepth() {
            return settings.maxDepth;
        },
        get actions() {
            return settings.actions;
        },
        get fieldsList() {
            return settings.fields.map((f) => ({ key: f.key, label: f.label, icon: f.icon ?? null }));
        },

        /** New props: the fields, actions and words; the value stays. */
        configure(next: RuleBuilderMachineConfig) {
            settings = next;
            index();
        },

        /** A value from the app (syncFromModel): drawn when it is new, not sent back. */
        receive(next: unknown) {
            if (next === undefined || next === null) return;
            const nextJson = JSON.stringify(next);
            if (nextJson === lastModelJson) return;
            lastModelJson = nextJson;
            if (nextJson === JSON.stringify(m.value)) return;
            holdIds(next, taken);
            m.value = normal.value(next, fieldConfigs, settings.actions, settings.maxDepth, settings.combinators);
            notify();
        },

        label(key: string, replacements: Record<string, string | number> = {}): string {
            let text = settings.labels[key] ?? key;
            for (const [k, v] of Object.entries(replacements)) text = text.replace(`{${k}}`, String(v));
            return text;
        },
        operatorLabel: (op: unknown): string => (has(settings.operatorLabels, op) ? settings.operatorLabels[String(op)] : String(op)),
        fieldConfig: (key: unknown): FieldConfig | null => (has(fieldConfigs, key) ? fieldConfigs[String(key)] : null),
        operatorsFor: (key: unknown): unknown[] => m.fieldConfig(key)?.operators ?? [],
        optionsFor: (key: unknown) => m.fieldConfig(key)?.options ?? [],
        actionDef: (type: unknown): ActionDef | null => (has(actionMap, type) ? actionMap[String(type)] : null),
        countConditions(group: RuleBuilderGroup): number {
            let n = 0;
            for (const child of group.children) n += child.kind === 'rule' ? 1 : m.countConditions(child);
            return n;
        },
        canAddGroup(parentId: string): boolean {
            const depth = depthOf(parentId);
            return depth >= 0 && depth + 1 < settings.maxDepth;
        },
        combinatorFixed: () => settings.combinators.length < 2,
        optionLabel(fieldKey: unknown, value: unknown): string {
            const option = m.fieldConfig(fieldKey)?.options.find((o) => o.value === value);
            return String(option?.label ?? String(value ?? ''));
        },
        needsValue: (operator: unknown) => operator !== 'empty' && operator !== 'not_empty',
        isListOperator: (operator: unknown) => LIST_OPERATORS.includes(operator as string),
        isDragging: (nodeId: string) => m.drag.nodeId === nodeId,
        isDragOver: (nodeId: string) => m.drag.overId === nodeId,

        addRule: gesture((parentId: string) => {
            if (m.isDisabled) return;
            const parent = findGroup(parentId);
            if (!parent || parent.locked) return;
            parent.children.push(defaultRule());
            touch();
        }),
        addGroup: gesture((parentId: string) => {
            if (m.isDisabled || !m.canAddGroup(parentId)) return;
            const parent = findGroup(parentId);
            if (!parent || parent.locked) return;
            parent.children.push({ id: uid('g'), kind: 'group', combinator: allowedCombinator('or', settings.combinators), children: [defaultRule()] });
            touch();
        }),
        removeNode: gesture((nodeId: string) => {
            if (m.isDisabled) return;
            const parent = findParent(nodeId);
            if (!parent || parent.locked) return;
            const node = parent.children.find((c) => c.id === nodeId);
            if (!node || node.locked) return;
            set(parent, 'children', parent.children.filter((c) => c.id !== nodeId));
        }),
        toggleCombinator: gesture((groupId: string) => {
            if (m.isDisabled) return;
            const group = findGroup(groupId);
            if (!group || group.locked || m.combinatorFixed()) return;
            set(group, 'combinator', group.combinator === 'and' ? 'or' : 'and');
        }),
        /** A field picked from the menu: its default operator, and its one option if it has one. */
        pickField: gesture((ruleId: string, key: unknown) => {
            m.open = null;
            const rule = openRule(ruleId);
            if (!rule) return;
            const config = m.fieldConfig(key);
            set(rule, 'field', key as string);
            set(rule, 'operator', (config?.defaultOperator as string | undefined) ?? 'is');
            const single = singleOptionValue(config);
            set(rule, 'values', single !== null ? [single] : []);
        }),
        pickOperator: gesture((ruleId: string, operator: string) => {
            m.open = null;
            const rule = openRule(ruleId);
            if (!rule) return;
            set(rule, 'operator', operator);
            if (operator === 'empty' || operator === 'not_empty') set(rule, 'values', []);
            else if (!m.isListOperator(operator) && rule.values.length > 1) set(rule, 'values', rule.values.slice(0, 1));
            else if (rule.values.length === 0) {
                const single = singleOptionValue(m.fieldConfig(rule.field));
                if (single !== null) set(rule, 'values', [single]);
            }
        }),
        /** A text, number or date typed (setTextValue). */
        typeValue: gesture((ruleId: string, text: string) => {
            const rule = openRule(ruleId);
            if (rule) set(rule, 'values', text === '' ? [] : [text]);
        }),
        /** An option picked from a select field's menu (setSelectValue). */
        pickValue: gesture((ruleId: string, value: unknown) => {
            m.open = null;
            const rule = openRule(ruleId);
            if (rule) set(rule, 'values', value === '' || value === null || value === undefined ? [] : [value]);
        }),
        toggleMultiValue: gesture((ruleId: string, value: unknown) => {
            const rule = openRule(ruleId);
            if (rule) set(rule, 'values', rule.values.includes(value) ? rule.values.filter((v) => v !== value) : [...rule.values, value]);
        }),
        removeMultiValue: gesture((ruleId: string, value: unknown) => {
            const rule = openRule(ruleId);
            if (rule) set(rule, 'values', rule.values.filter((v) => v !== value));
        }),
        /** What is typed in a free list, before it becomes chips. */
        draft: gesture((ruleId: string, text: string) => {
            m.chipDraft[ruleId] = text;
        }),
        /** The values typed or pasted in a free list, split on commas, semicolons or lines. */
        addListValues: gesture((ruleId: string, raw: unknown) => {
            const rule = openRule(ruleId);
            if (!rule) return;
            const added = String(raw ?? '')
                .split(/[,;\n]/)
                .map((part) => part.trim())
                .filter((part) => part !== '' && !rule.values.includes(part));
            if (added.length) set(rule, 'values', [...rule.values, ...new Set(added)]);
            m.chipDraft[ruleId] = '';
        }),
        /** A key in a free list: Enter, a comma or a semicolon adds what is typed; Backspace on nothing takes the last chip. True when it took the text. */
        listKey(ruleId: string, key: string, text: string): boolean {
            if (key === 'Enter' || key === ',' || key === ';') {
                m.addListValues(ruleId, text);
                return true;
            }
            if (key === 'Backspace' && text === '') {
                const rule = findParent(ruleId)?.children.find((c) => c.id === ruleId);
                if (rule && rule.kind === 'rule' && rule.values.length) m.removeMultiValue(ruleId, rule.values[rule.values.length - 1]);
            }
            return false;
        },
        addAction: gesture((branch: Branch) => {
            if (m.isDisabled) return;
            m.value.then[branch].push(normal.action({}, settings.actions));
            touch();
        }),
        removeAction: gesture((branch: Branch, actionId: string) => {
            if (m.isDisabled) return;
            set(m.value.then, branch, m.value.then[branch].filter((a) => a.id !== actionId));
        }),
        pickActionType: gesture((branch: Branch, actionId: string, type: unknown) => {
            m.open = null;
            if (m.isDisabled) return;
            const action = m.value.then[branch].find((a) => a.id === actionId);
            if (!action) return;
            const next = normal.action({ id: action.id, type: type as string, params: {} }, settings.actions);
            set(action, 'type', next.type);
            set(action, 'params', next.params);
        }),
        /** A parameter typed, or picked from its menu. */
        setActionParam: gesture((branch: Branch, actionId: string, key: unknown, value: unknown, close = false) => {
            if (close) m.open = null;
            if (m.isDisabled) return;
            const action = m.value.then[branch].find((a) => a.id === actionId);
            if (action) set(action, 'params', { ...action.params, [key as string]: value });
        }),

        // Drag and drop: rows reordered among their siblings.
        dragStart(kind: DragKind, parentId: string, nodeId: string, event: { dataTransfer?: DataTransfer | null }) {
            if (m.isDisabled) return;
            m.drag = { kind, parentId, nodeId, overId: null };
            if (event.dataTransfer) {
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', nodeId);
            }
            notify();
        },
        dragEnd() {
            m.drag = { kind: null, parentId: null, nodeId: null, overId: null };
            notify();
        },
        /** Over a row: true when the row takes the drag (the event's default is then prevented). */
        dragOver(kind: DragKind, parentId: string, overId: string, event: { dataTransfer?: DataTransfer | null; preventDefault(): void }): void {
            if (!m.drag.nodeId || m.drag.kind !== kind || m.drag.parentId !== parentId) return;
            event.preventDefault();
            if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
            if (m.drag.nodeId === overId) return;
            if (m.drag.overId !== overId) {
                m.drag.overId = overId;
                notify();
            }
        },
        drop: gesture((kind: DragKind, parentId: string, overId: string, event: { preventDefault(): void; stopPropagation(): void }) => {
            if (!m.drag.nodeId || m.drag.kind !== kind || m.drag.parentId !== parentId) return;
            event.preventDefault();
            event.stopPropagation();
            const end = () => {
                m.drag = { kind: null, parentId: null, nodeId: null, overId: null };
            };
            if (m.drag.nodeId === overId) return end();
            if (kind === 'when') {
                const parent = findGroup(parentId);
                if (!parent || parent.locked) return end();
                const from = parent.children.findIndex((c) => c.id === m.drag.nodeId);
                const to = parent.children.findIndex((c) => c.id === overId);
                if (from < 0 || to < 0) return end();
                const moving = parent.children[from];
                if (moving.locked) return end();
                parent.children.splice(from, 1);
                parent.children.splice(to, 0, moving);
            } else {
                const items = m.value.then[kind === 'then-true' ? 'ifTrue' : 'ifFalse'];
                const from = items.findIndex((a) => a.id === m.drag.nodeId);
                const to = items.findIndex((a) => a.id === overId);
                if (from < 0 || to < 0) return end();
                const moving = items[from];
                items.splice(from, 1);
                items.splice(to, 0, moving);
            }
            touch();
            end();
        }),

        toggleOpen(key: string) {
            if (m.isDisabled) return;
            m.open = m.open === key ? null : key;
            notify();
        },
        closeOpen() {
            if (m.open === null) return;
            m.open = null;
            notify();
        },
    };

    return m;
}

export type RuleBuilderMachine = ReturnType<typeof ruleBuilderMachine>;
