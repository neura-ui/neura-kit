/**
 * Equations: written as in LaTeX (`\frac{a}{b}`, `x^2`, `\sum_{i=1}^{n}`), drawn
 * by the browser itself from MathML.
 *
 * An equation is a `<span data-math>` the caret steps over. What was written is
 * its attribute; the MathML inside is made here and nowhere else, so a pasted
 * or loaded one is drawn again from what it says and never trusted. Saved with
 * the document, it reads right on any page.
 */

const MATHML = 'http://www.w3.org/1998/Math/MathML';
/** Longer than any equation: a pasted text that is not one. */
export const LONGEST_EQUATION = 2000;

const LETTERS: Record<string, string> = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  infty: '∞', partial: '∂', nabla: '∇', hbar: 'ℏ', ell: 'ℓ', emptyset: '∅', degree: '°', prime: '′', R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ',
};

const OPERATORS: Record<string, string> = {
  times: '×', cdot: '⋅', div: '÷', pm: '±', mp: '∓', ast: '∗', circ: '∘', bullet: '∙',
  leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠', approx: '≈', equiv: '≡', sim: '∼', propto: '∝', ll: '≪', gg: '≫',
  to: '→', rightarrow: '→', leftarrow: '←', leftrightarrow: '↔', Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔', mapsto: '↦',
  in: '∈', notin: '∉', ni: '∋', subset: '⊂', supset: '⊃', subseteq: '⊆', supseteq: '⊇', cup: '∪', cap: '∩', setminus: '∖',
  forall: '∀', exists: '∃', neg: '¬', land: '∧', wedge: '∧', lor: '∨', vee: '∨', perp: '⊥', parallel: '∥', angle: '∠',
  ldots: '…', cdots: '⋯', vdots: '⋮', ddots: '⋱', langle: '⟨', rangle: '⟩', lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉', mid: '∣', '{': '{', '}': '}', '|': '‖', '%': '%', '#': '#', '&': '&', $: '$', _: '_',
};

/** Signs whose bounds sit under and over them when the equation has a line of its own. */
const LARGE: Record<string, string> = { sum: '∑', prod: '∏', int: '∫', iint: '∬', iiint: '∭', oint: '∮', bigcup: '⋃', bigcap: '⋂' };
const NAMES = new Set(['sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh', 'log', 'ln', 'exp', 'det', 'dim', 'ker', 'deg', 'gcd', 'arg', 'lim', 'max', 'min', 'sup', 'inf']);
/** The names that take a bound under them. */
const BOUNDED = new Set(['lim', 'max', 'min', 'sup', 'inf']);
const ACCENTS: Record<string, string> = { hat: '^', widehat: '^', bar: '¯', overline: '¯', vec: '→', dot: '˙', ddot: '¨', tilde: '~', widetilde: '~' };
const SPACES: Record<string, string> = { ',': '0.17em', ':': '0.22em', ';': '0.28em', ' ': '0.28em', '!': '-0.17em', quad: '1em', qquad: '2em' };
const FENCES: Record<string, [string, string]> = { matrix: ['', ''], pmatrix: ['(', ')'], bmatrix: ['[', ']'], Bmatrix: ['{', '}'], vmatrix: ['|', '|'], cases: ['{', ''] };

/** What the button of a dialog writes, by the word that names it. */
export const EQUATION_PARTS: Array<{ id: string; group: 'structure' | 'greek' | 'operator' | 'relation'; insert: string; show: string }> = [
  { id: 'fraction', group: 'structure', insert: '\\frac{|}{}', show: '\\frac{a}{b}' },
  { id: 'power', group: 'structure', insert: '^{|}', show: 'x^2' },
  { id: 'index', group: 'structure', insert: '_{|}', show: 'x_i' },
  { id: 'root', group: 'structure', insert: '\\sqrt{|}', show: '\\sqrt{x}' },
  { id: 'nthRoot', group: 'structure', insert: '\\sqrt[3]{|}', show: '\\sqrt[3]{x}' },
  { id: 'sum', group: 'structure', insert: '\\sum_{|}^{}', show: '\\sum_{i}^{n}' },
  { id: 'integral', group: 'structure', insert: '\\int_{|}^{}', show: '\\int_{a}^{b}' },
  { id: 'limit', group: 'structure', insert: '\\lim_{| \\to \\infty}', show: '\\lim_{x}' },
  { id: 'matrix', group: 'structure', insert: '\\begin{pmatrix} | & \\\\  & \\end{pmatrix}', show: '\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}' },
  { id: 'vector', group: 'structure', insert: '\\vec{|}', show: '\\vec{v}' },
  ...['alpha', 'beta', 'gamma', 'delta', 'theta', 'lambda', 'mu', 'pi', 'sigma', 'phi', 'omega', 'Delta', 'Sigma', 'Omega'].map((id) => ({ id, group: 'greek' as const, insert: `\\${id} `, show: `\\${id}` })),
  ...['times', 'cdot', 'div', 'pm', 'infty', 'partial', 'nabla', 'cup', 'cap'].map((id) => ({ id, group: 'operator' as const, insert: `\\${id} `, show: `\\${id}` })),
  ...['leq', 'geq', 'neq', 'approx', 'equiv', 'in', 'subset', 'to', 'Rightarrow', 'forall', 'exists'].map((id) => ({ id, group: 'relation' as const, insert: `\\${id} `, show: `\\${id}` })),
];

type Token = { kind: 'command' | 'open' | 'close' | 'sup' | 'sub' | 'cell' | 'row' | 'number' | 'letter' | 'sign'; text: string };

function read(source: string): Token[] {
  const tokens: Token[] = [];
  let at = 0;
  while (at < source.length) {
    const char = source[at];
    if (/\s/.test(char)) {
      at += 1;
    } else if (char === '\\') {
      if (source[at + 1] === '\\') {
        tokens.push({ kind: 'row', text: '\\\\' });
        at += 2;
        continue;
      }
      const name = /^[a-zA-Z]+/.exec(source.slice(at + 1))?.[0] ?? source[at + 1] ?? '';
      at += 1 + name.length;
      // The words of \text are kept as they are, spaces too.
      const words = name === 'text' || name === 'mathrm' || name === 'operatorname' ? /^\s*\{([^{}]*)\}/.exec(source.slice(at)) : null;
      tokens.push({ kind: 'command', text: words ? `${name}:${words[1]}` : name });
      if (words) at += words[0].length;
      if (!name) break;
    } else {
      const number = /^\d+(?:[.,]\d+)?/.exec(source.slice(at))?.[0];
      const kind = ({ '{': 'open', '}': 'close', '^': 'sup', _: 'sub', '&': 'cell' } as Record<string, Token['kind']>)[char];
      const text = number ?? String.fromCodePoint(source.codePointAt(at)!);
      tokens.push({ kind: kind ?? (number ? 'number' : /\p{L}/u.test(text) ? 'letter' : 'sign'), text });
      at += text.length;
    }
  }
  return tokens;
}

/** Draw an equation. What it cannot read it writes as it is: a half-typed equation still shows. */
export function drawEquation(doc: Document, source: string, display = false): Element {
  const tokens = read(source.slice(0, LONGEST_EQUATION));
  let at = 0;
  let depth = 0;

  const make = (name: string, ...children: Array<Node | string>): Element => {
    const element = doc.createElementNS(MATHML, name);
    element.append(...children);
    return element;
  };
  const sign = (text: string, attributes: Record<string, string> = {}): Element => {
    const element = make('mo', text);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    return element;
  };
  const row = (nodes: Element[]): Element => (nodes.length === 1 ? nodes[0] : make('mrow', ...nodes));

  /** One argument: a group in braces, or the next sign. */
  const argument = (): Element => {
    const next = tokens[at];
    if (!next || next.kind === 'close' || next.kind === 'cell' || next.kind === 'row') return make('mrow');
    if (next.kind === 'open') {
      at += 1;
      const nodes = sequence(() => tokens[at]?.kind === 'close');
      if (tokens[at]?.kind === 'close') at += 1;
      return row(nodes);
    }
    return atom().node;
  };

  const optional = (): Element | null => {
    if (tokens[at]?.text !== '[' || tokens[at]?.kind !== 'sign') return null;
    at += 1;
    const nodes = sequence(() => tokens[at]?.text === ']');
    if (tokens[at]?.text === ']') at += 1;
    return row(nodes);
  };

  const fence = (): string => {
    const next = tokens[at];
    if (!next) return '';
    at += 1;
    if (next.text === '.') return '';
    return next.kind === 'command' ? (OPERATORS[next.text] ?? '') : next.text;
  };

  const table = (name: string): Element => {
    const rows: Element[] = [];
    const [open, close] = FENCES[name] ?? ['', ''];
    const ends = () => tokens[at]?.kind === 'command' && tokens[at].text === 'end';
    while (at < tokens.length && !ends()) {
      const cells: Element[] = [];
      do {
        if (tokens[at]?.kind === 'cell') at += 1;
        cells.push(make('mtd', ...sequence(() => ends() || tokens[at]?.kind === 'cell' || tokens[at]?.kind === 'row')));
      } while (tokens[at]?.kind === 'cell');
      rows.push(make('mtr', ...cells));
      if (tokens[at]?.kind === 'row') at += 1;
    }
    if (ends()) {
      at += 1;
      environment();
    }
    const grid = make('mtable', ...rows);
    if (name === 'cases') grid.setAttribute('columnalign', 'left');
    return make('mrow', ...(open ? [sign(open, { fence: 'true', stretchy: 'true' })] : []), grid, ...(close ? [sign(close, { fence: 'true', stretchy: 'true' })] : []));
  };

  /** The name in braces after \begin or \end. */
  const environment = (): string => {
    if (tokens[at]?.kind !== 'open') return '';
    let name = '';
    at += 1;
    while (at < tokens.length && tokens[at].kind !== 'close') name += tokens[at++].text;
    at += 1;
    return name;
  };

  const atom = (): { node: Element; limits?: boolean } => {
    const token = tokens[at++];
    if (token.kind === 'number') return { node: make('mn', token.text) };
    if (token.kind === 'letter') return { node: make('mi', token.text) };
    if (token.kind === 'open') {
      at -= 1;
      return { node: argument() };
    }
    if (token.kind !== 'command') {
      const text = token.text === '-' ? '−' : token.text === '*' ? '∗' : token.text === "'" ? '′' : token.text;
      return { node: /^[()[\]|/]$/.test(text) ? sign(text, { stretchy: 'false' }) : sign(text) };
    }

    const name = token.text;
    if (name.includes(':') && name.length > 1) {
      const [kind, ...words] = name.split(':');
      const node = make(kind === 'text' ? 'mtext' : 'mi', words.join(':').replace(/ /g, '\u00a0'));
      if (kind !== 'text') node.setAttribute('mathvariant', 'normal');
      return { node };
    }
    if (name === 'frac' || name === 'dfrac' || name === 'tfrac') return { node: make('mfrac', argument(), argument()) };
    if (name === 'binom') {
      const pair = make('mfrac', argument(), argument());
      pair.setAttribute('linethickness', '0');
      return { node: make('mrow', sign('('), pair, sign(')')) };
    }
    if (name === 'sqrt') {
      const degree = optional();
      return { node: degree ? make('mroot', argument(), degree) : make('msqrt', argument()) };
    }
    if (name in LARGE) return { node: sign(LARGE[name], { largeop: 'true' }), limits: !name.endsWith('int') };
    if (name in ACCENTS) {
      const over = make('mover', argument(), sign(ACCENTS[name], { stretchy: /^(over|wide)|vec/.test(name) ? 'true' : 'false' }));
      over.setAttribute('accent', 'true');
      return { node: over };
    }
    if (name === 'underline') return { node: make('munder', argument(), sign('_', { stretchy: 'true' })) };
    if (name === 'left') {
      const open = fence();
      const inner = sequence(() => tokens[at]?.kind === 'command' && tokens[at].text === 'right');
      const closed = tokens[at]?.text === 'right';
      if (closed) at += 1;
      const close = closed ? fence() : '';
      const edge = (text: string) => (text ? [sign(text, { fence: 'true', stretchy: 'true' })] : []);
      return { node: make('mrow', ...edge(open), ...inner, ...edge(close)) };
    }
    if (name === 'begin') return { node: table(environment()) };
    if (name in SPACES) {
      const space = make('mspace');
      space.setAttribute('width', SPACES[name]);
      return { node: space };
    }
    if (NAMES.has(name)) return { node: make('mi', name), limits: BOUNDED.has(name) };
    if (name in LETTERS) return { node: make('mi', LETTERS[name]) };
    if (name in OPERATORS) return { node: sign(OPERATORS[name]) };
    return { node: make('mtext', `\\${name}`) };
  };

  const sequence = (ends: () => boolean): Element[] => {
    const nodes: Element[] = [];
    depth += 1;
    while (at < tokens.length && !ends()) {
      // Braces nested past reason, or one closed too many: written as they are.
      if (depth > 40 || tokens[at].kind === 'close' || tokens[at].kind === 'cell' || tokens[at].kind === 'row') {
        nodes.push(make('mtext', tokens[at++].text));
        continue;
      }
      let base: { node: Element; limits?: boolean };
      if (tokens[at].kind === 'sup' || tokens[at].kind === 'sub') base = { node: make('mrow') };
      else base = atom();

      let under: Element | null = null;
      let over: Element | null = null;
      while (tokens[at]?.kind === 'sup' || tokens[at]?.kind === 'sub') {
        const kind = tokens[at++].kind;
        const value = argument();
        if (kind === 'sup') over = over ? row([over, value]) : value;
        else under = under ? row([under, value]) : value;
      }
      const stacked = base.limits && display;
      if (under && over) nodes.push(make(stacked ? 'munderover' : 'msubsup', base.node, under, over));
      else if (under) nodes.push(make(stacked ? 'munder' : 'msub', base.node, under));
      else if (over) nodes.push(make(stacked ? 'mover' : 'msup', base.node, over));
      else nodes.push(base.node);
    }
    depth -= 1;
    return nodes;
  };

  const math = make('math', make('mrow', ...sequence(() => false)));
  if (display) math.setAttribute('display', 'block');
  return math;
}

/** Draw an equation's span from what it says; one that says nothing is taken away. */
export function paintEquation(span: HTMLElement): void {
  const source = (span.getAttribute('data-math') ?? '').trim().slice(0, LONGEST_EQUATION);
  if (!source) {
    span.remove();
    return;
  }
  span.setAttribute('data-math', source);
  const display = span.hasAttribute('data-math-block');
  if (display) span.setAttribute('data-math-block', '');
  span.replaceChildren(drawEquation(span.ownerDocument, source, display));
}

export function makeEquation(doc: Document, source: string, display = false): HTMLElement {
  const span = doc.createElement('span');
  span.setAttribute('data-math', source);
  if (display) span.setAttribute('data-math-block', '');
  paintEquation(span);
  return span;
}
