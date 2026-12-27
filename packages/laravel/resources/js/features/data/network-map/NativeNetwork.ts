import { arrangeAll, arrangeGroup, bounds, curve, groupKey, memberKey, personKey, type NetworkGroup, type NetworkMember, type NetworkPerson, type Point } from './layout';

/**
 * The native network map: who knows whom, drawn by the kit alone.
 *
 * The members stand in the middle, the groups around them with their people, and a line goes
 * from each member to everyone they are in touch with. The class draws in the viewport it is
 * given: every node is a real button, every line a path of one SVG. It knows nothing of Alpine,
 * React or Vue; what stands around the viewport (legend, zoom, way back) is told of the state.
 */

export type { NetworkGroup, NetworkMember, NetworkPerson, Point };

export interface NetworkStrength {
  id: string;
  label: string;
  /** A palette name (`success`, `orange-600`) or any CSS colour. */
  color: string;
}

export interface NetworkData {
  members: NetworkMember[];
  groups: NetworkGroup[];
  /** The id of the group shown alone, or null for everyone. */
  focused: string | null;
}

export interface NetworkOptions {
  strengths: NetworkStrength[];
  minZoom: number;
  maxZoom: number;
  /** The wheel zooms by itself; without it, with Ctrl or ⌘ only, so that the page still scrolls. */
  scrollZoom: boolean;
  phrases: { contacts: string; people: string };
}

export interface NetworkState {
  /** 1 is a hundred per cent. */
  zoom: number;
  focused: { id: string; name: string } | null;
}

export type NetworkEvent = 'state' | 'select' | 'focus' | 'unfocus';
export type NetworkEmit = (event: NetworkEvent, detail: Record<string, unknown>) => void;

interface View {
  x: number;
  y: number;
  zoom: number;
}

type Kind = 'member' | 'group' | 'person';

interface Node {
  key: string;
  kind: Kind;
  id: string;
  name: string;
  el: HTMLButtonElement;
  label: HTMLElement;
  member?: NetworkMember;
  group?: NetworkGroup;
  person?: NetworkPerson;
}

interface Line {
  from: string;
  to: string;
  /** From a group to its people, not from a member. */
  spoke: boolean;
  el: SVGPathElement;
}

interface Travel {
  start: number | null;
  duration: number;
  view: { from: View; to: View } | null;
  places: { from: Map<string, Point>; to: Map<string, Point> } | null;
}

const SVG = 'http://www.w3.org/2000/svg';
const ZOOM_STEP = 1.35;
const ZOOM_TIME = 240;
const FOCUS_TIME = 480;
const PAN_STEP = 64;
/** How far a pointer goes before it drags the map rather than presses a node. */
const DRAG = 4;
/** Around the nodes when the map is framed, on screen: the names at the edge, the bar at the foot. */
const ROOM = { side: 56, bottom: 96 };
/** The top is the way back's, when a group is alone. Under this width it is the legend's as well. */
const TOP = { all: 36, focused: 64 };
const ACROSS = { all: 80, focused: 124 };
const NARROW = 560;
/** The least zoom at which the groups are named, and the people of all of them. */
const NAMED = { group: 0.36, person: 1 };
/** The members do not shrink past this, as long as they stand clear of each other. */
const LEAST = 0.62;
/** Half of each picture, in pixels at a zoom of 1. */
const HALF: Record<Kind, number> = { member: 20, group: 14, person: 14 };
/** A label on screen, whatever the zoom: the width of a letter, its height, its distance. */
const LETTER = 6.3;
const LINE = 18;
/** A longer name ends in an ellipsis: the frame keeps room for this much. The tooltip has it whole. */
const LONGEST = 128;
/** The colours of who has no picture, as hues: light, deep, and what lies between. */
const HUES = [[75, 10, 40], [215, 300, 260], [285, 5, 345], [110, 40, 75], [180, 255, 220], [340, 275, 310], [120, 215, 165], [50, 330, 10], [215, 150, 185], [250, 340, 300], [90, 340, 25], [300, 215, 255]];

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
const ease = (progress: number): number => 1 - (1 - progress) ** 3;

/** A number for a name, the same one everywhere: whoever has no picture keeps their colours. */
export function mark(name: string): number {
  return [...name].reduce((sum, letter) => (Math.imul(sum, 31) + (letter.codePointAt(0) ?? 0)) >>> 0, 7);
}

/** A palette name as its colour; any other CSS colour as it is. */
export function tone(color: string): string {
  const match = /^([a-z]+)(?:-(\d{2,3}))?$/.exec(color.trim());

  if (!match || ['transparent', 'currentcolor', 'inherit', 'none', 'white', 'black'].includes(match[1])) {
    return color;
  }

  return match[2] ? `var(--color-${match[1]}-${match[2]})` : `var(--color-${match[1]}-500, var(--color-${match[1]}))`;
}

const html = <Tag extends keyof HTMLElementTagNameMap>(tag: Tag, className: string, text?: string): HTMLElementTagNameMap[Tag] => {
  const el = document.createElement(tag);
  el.className = className;

  if (text !== undefined) {
    el.textContent = text;
  }

  return el;
};

export class NativeNetwork {
  private readonly viewport: HTMLElement;
  private options: NetworkOptions;
  private readonly emit: NetworkEmit;
  private data: NetworkData = { members: [], groups: [], focused: null };
  private readonly world = html('div', 'nk-network-world');
  private readonly svg = document.createElementNS(SVG, 'svg');
  private readonly tooltip = html('div', 'nk-network-tooltip');
  private nodes = new Map<string, Node>();
  private lines: Line[] = [];
  private places = new Map<string, Point>();
  private view: View = { x: 0, y: 0, zoom: 1 };
  private focused: string | null = null;
  /** What lights the map: the pointer first, the keyboard next, then the node last pressed. */
  private hovered: string | null = null;
  private reached: string | null = null;
  private pinned: string | null = null;
  private travel: Travel | null = null;
  private frame = 0;
  /** How much larger than the rest the members are drawn, and the room there is for it. */
  private grown = 1;
  /** The zoom they were last scaled for. */
  private scaled = 0;
  private apart = Infinity;
  /** The last word on the view was "all of it": a new size frames it again. */
  private framed = true;
  private pointers = new Map<number, Point>();
  private pressing = false;
  private dragged = false;
  private origin: Point = { x: 0, y: 0 };
  private size = { width: 0, height: 0 };
  /** The last state told, and the zoom the names were placed at. */
  private said = '';
  private percent = 0;
  /** The people drawn, as text. */
  private print = '';
  /** The names are to be placed again: the zoom changed, or someone moved. */
  private stale = true;
  private readonly observer: ResizeObserver | null;
  private readonly off = new AbortController();

  constructor(viewport: HTMLElement, options: NetworkOptions, emit: NetworkEmit) {
    this.viewport = viewport;
    this.options = options;
    this.emit = emit;
    this.svg.setAttribute('class', 'nk-network-lines');
    this.svg.setAttribute('aria-hidden', 'true');
    this.tooltip.setAttribute('aria-hidden', 'true');
    this.tooltip.hidden = true;
    this.world.append(this.svg);
    this.viewport.append(this.world, this.tooltip);
    this.listen();
    this.measure();
    this.observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.resized());
    this.observer?.observe(this.viewport);
  }

  /**
   * Other data: who is still there keeps their button, and glides to their new place. The same
   * people again move nothing, and a view the visitor chose stays theirs.
   */
  setData(data: NetworkData): void {
    const print = JSON.stringify([data.members, data.groups, this.options.strengths, this.options.phrases]);
    const first = this.print === '';
    const asked = data.focused !== this.data.focused || first ? data.focused : this.focused;
    const before = this.focused;

    this.data = data;
    this.focused = this.group(asked) ? asked : null;

    if (print === this.print && this.focused === before) {
      return;
    }

    if (print !== this.print) {
      this.print = print;
      this.build();
    }

    if (this.focused !== before) {
      this.hovered = this.pinned = null;
    }

    for (const slot of ['hovered', 'reached', 'pinned'] as const) {
      if (this[slot] && !this.nodes.has(this[slot] as string)) {
        this[slot] = null;
      }
    }

    this.arrange(!first, !first && this.focused === before && !this.framed);
  }

  setOptions(options: NetworkOptions): void {
    this.options = options;
    this.setData(this.data);
  }

  get state(): NetworkState {
    const group = this.group(this.focused);

    return { zoom: this.view.zoom, focused: group ? { id: group.id, name: group.name } : null };
  }

  zoomIn(): void {
    this.zoomTo(this.target().zoom * ZOOM_STEP);
  }

  zoomOut(): void {
    this.zoomTo(this.target().zoom / ZOOM_STEP);
  }

  /** Another zoom, around the middle of the frame. */
  zoomTo(zoom: number): void {
    this.framed = false;
    this.go(this.zoomAt(zoom, { x: this.size.width / 2, y: this.size.height / 2 }), ZOOM_TIME);
  }

  /** Frame everyone shown. */
  fit(): void {
    this.framed = true;
    this.go(this.whole(this.shownPlaces()), ZOOM_TIME);
  }

  /** Everyone again, from a button that is about to go: the keyboard goes back to the map. */
  leave(): void {
    this.focusOn(null);
    this.viewport.focus({ preventScroll: true });
  }

  /** One group alone, with its people and the members in touch with them; null, everyone. */
  focusOn(id: string | null): void {
    const group = this.group(id);

    if ((group?.id ?? null) === this.focused) {
      return;
    }

    this.focused = group?.id ?? null;
    this.hovered = this.pinned = this.reached = null;
    this.arrange(true);
    this.emit(group ? 'focus' : 'unfocus', group ? { id: group.id, name: group.name } : {});
  }

  destroy(): void {
    this.off.abort();
    this.observer?.disconnect();
    cancelAnimationFrame(this.frame);
    this.travel = null;
    this.world.remove();
    this.tooltip.remove();
  }

  // ---------------------------------------------------------------- nodes and lines

  private group(id: string | null): NetworkGroup | undefined {
    return id === null ? undefined : this.data.groups.find((group) => group.id === id);
  }

  private build(): void {
    const before = this.nodes;
    const order: Node[] = [];

    this.nodes = new Map();

    const add = (key: string, kind: Kind, item: NetworkMember | NetworkGroup | NetworkPerson, rest: Partial<Node>): void => {
      if (this.nodes.has(key)) {
        return;
      }

      const node = before.get(key) ?? this.make(key, kind);

      before.delete(key);
      Object.assign(node, { id: item.id, name: item.name }, rest);
      this.dress(node);
      this.nodes.set(key, node);
      order.push(node);
    };

    this.data.members.forEach((member) => add(memberKey(member.id), 'member', member, { member }));
    this.data.groups.forEach((group) => {
      add(groupKey(group.id), 'group', group, { group });
      group.people.forEach((person) => add(personKey(group.id, person.id), 'person', person, { person, group }));
    });

    before.forEach((node) => {
      node.el.remove();
      this.places.delete(node.key);
    });

    // In the order they are read: moving a button would take the focus from it.
    let after: Element = this.svg;
    order.forEach(({ el }) => {
      if (after.nextElementSibling !== el) {
        after.after(el);
      }

      after = el;
    });

    this.lines = [];
    this.data.groups.forEach((group) => {
      group.people.forEach((person) => {
        const to = personKey(group.id, person.id);

        this.line(groupKey(group.id), to, true);
        new Set(person.links).forEach((id) => {
          if (this.nodes.has(memberKey(id))) {
            this.line(memberKey(id), to, false);
          }
        });
      });
    });
    this.svg.replaceChildren(...this.lines.map(({ el }) => el));
  }

  private line(from: string, to: string, spoke: boolean): void {
    const el = document.createElementNS(SVG, 'path');

    el.setAttribute('class', spoke ? 'nk-network-spoke' : 'nk-network-link');
    this.lines.push({ from, to, spoke, el });
  }

  private make(key: string, kind: Kind): Node {
    const el = html('button', `nk-network-node nk-network-${kind}`);
    const label = html('span', 'nk-network-label');

    el.type = 'button';
    el.dataset.key = key;
    el.append(html('span', 'nk-network-face'), label);

    return { key, kind, id: '', name: '', el, label };
  }

  private dress(node: Node): void {
    const item = (node.member ?? node.person ?? node.group) as NetworkMember & NetworkPerson & NetworkGroup;
    const face = node.el.firstElementChild as HTMLElement;
    const picture = item.avatar || (node.kind === 'group' ? item.logo : null);
    const shown = face.firstElementChild as HTMLImageElement | null;

    if (!picture) {
      face.replaceChildren();
    } else if (shown?.getAttribute('src') !== picture) {
      const image = html('img', '');

      image.src = picture;
      image.alt = '';
      image.draggable = false;
      // A picture that does not come leaves the colours under it.
      image.addEventListener('error', () => image.remove(), { once: true });
      face.replaceChildren(image);
    }

    const strength = this.strength(node.person);
    const paint = (name: string, value: string | null | undefined): void => {
      if (value) {
        node.el.style.setProperty(name, value);
      } else {
        node.el.style.removeProperty(name);
      }
    };
    // Those of the team stand side by side: one colour each, before any is used twice.
    const own = mark(node.name);
    const hues = HUES[(node.member ? this.data.members.indexOf(node.member) : own) % HUES.length];

    ['light', 'deep', 'base'].forEach((name, index) => paint(`--nk-network-${name}`, String(hues[index])));
    paint('--nk-network-x', own & 16 ? '78%' : '22%');
    paint('--nk-network-y', own & 32 ? '82%' : '18%');
    paint('--nk-network-color', item.color && tone(item.color));
    paint('--nk-network-tone', strength && tone(strength.color));
    node.el.toggleAttribute('data-colored', Boolean(item.color));
  }

  private strength(person?: NetworkPerson): NetworkStrength | undefined {
    return person?.strength ? this.options.strengths.find(({ id }) => id === person.strength) : undefined;
  }

  /** What each button says: a member's count is that of the people shown. */
  private name(node: Node): void {
    const { phrases } = this.options;

    if (node.kind === 'member') {
      const count = this.contacts(node.key);
      const text = node.member?.short || node.name.trim().split(/\s+/)[0] || node.name;

      node.label.replaceChildren(text, html('span', 'nk-network-count', String(count)));
      node.el.setAttribute('aria-label', `${node.name}, ${phrases.contacts.replace('{count}', String(count))}`);
    } else if (node.kind === 'group') {
      node.label.textContent = node.name;
      node.el.setAttribute('aria-label', `${node.name}, ${phrases.people.replace('{count}', String(node.group?.people.length ?? 0))}`);
    } else {
      node.label.textContent = node.name;
      node.el.setAttribute('aria-label', [node.name, node.person?.role, node.group?.name, this.strength(node.person)?.label, node.person?.note].filter(Boolean).join(', '));
    }
  }

  private contacts(key: string): number {
    return this.lines.filter((line) => !line.spoke && line.from === key && this.shown(line.to)).length;
  }

  // ---------------------------------------------------------------- where everyone stands

  /** On the map as it is: everyone, or the group shown alone and those around it. */
  private shown(key: string): boolean {
    const node = this.nodes.get(key);

    if (!node || this.focused === null) {
      return node !== undefined;
    }

    return node.kind === 'member'
      ? this.lines.some((line) => !line.spoke && line.from === key && this.nodes.get(line.to)?.group?.id === this.focused)
      : node.group?.id === this.focused;
  }

  private shownPlaces(): Point[] {
    const places = this.travel?.places?.to ?? this.places;

    return [...places].filter(([key]) => this.shown(key)).map(([, place]) => place);
  }

  private arrange(moving: boolean, keep = false): void {
    const group = this.group(this.focused);
    const tall = this.tall();
    const next = group ? arrangeGroup(this.data.members, group, tall) : arrangeAll(this.data.members, this.data.groups, tall);
    const shown = new Set([...this.nodes.keys()].filter((key) => this.shown(key)));
    const everyone = group ? arrangeAll(this.data.members, this.data.groups, tall) : next;

    // Whoever leaves the map fades where they stand; whoever is new comes in at their own place.
    this.nodes.forEach((node, key) => {
      const away = !shown.has(key);

      node.el.classList.toggle('is-away', away);
      node.el.toggleAttribute('inert', away);

      if (away) {
        next.set(key, this.places.get(key) ?? (everyone.get(key) as Point));
      }

      this.name(node);
    });
    this.lines.forEach(({ from, to, el }) => el.classList.toggle('is-away', !shown.has(from) || !shown.has(to)));
    this.viewport.toggleAttribute('data-focused', group !== undefined);

    const members = this.data.members.map(({ id }) => memberKey(id)).filter((key) => shown.has(key)).map((key) => next.get(key) as Point);

    this.apart = Math.min(...members.flatMap((from, index) => members.slice(index + 1).map((to) => Math.hypot(from.x - to.x, from.y - to.y))));

    const from = new Map([...next].map(([key, place]) => [key, this.places.get(key) ?? place]));
    const view = keep ? this.target() : this.whole([...shown].map((key) => next.get(key) as Point));

    this.framed = !keep;
    this.light();

    if (!moving) {
      this.finish();
      this.places = next;
      this.view = view;
      this.drawPlaces();
      this.drawView();

      return;
    }

    this.go(view, FOCUS_TIME, { from, to: next });
  }

  private tall(): boolean {
    return this.size.height > this.size.width && this.size.width > 0;
  }

  private measure(): void {
    this.size = { width: this.viewport.clientWidth, height: this.viewport.clientHeight };
  }

  private resized(): void {
    const before = this.size;
    const tall = this.tall();

    this.measure();

    if (before.width === this.size.width && before.height === this.size.height) {
      return;
    }

    this.finish();
    this.stale = true;

    if (this.tall() !== tall) {
      this.arrange(false);

      return;
    }

    if (this.framed || before.width === 0) {
      this.view = this.whole(this.shownPlaces());
    } else {
      this.view = { ...this.view, x: this.view.x + (this.size.width - before.width) / 2, y: this.view.y + (this.size.height - before.height) / 2 };
    }

    this.drawView();
  }

  /** The view that holds these places, never closer than life size. */
  private whole(places: Point[]): View {
    const box = bounds(places, HALF.member);
    const { width, height } = this.size;

    if (!box || width === 0 || height === 0) {
      return { x: width / 2, y: height / 2, zoom: clamp(1, this.options.minZoom, this.options.maxZoom) };
    }

    // A crowd may need less than the least zoom: seeing everyone comes first.
    const top = (width < NARROW ? ACROSS : TOP)[this.focused === null ? 'all' : 'focused'];
    const inside = { width: width - ROOM.side * 2, height: Math.max(height / 2, height - top - ROOM.bottom) };
    const zoom = Math.min(1, this.options.maxZoom, inside.width / box.width, inside.height / box.height);
    // In the middle of the frame, moved up only as far as the bar asks for it.
    const middle = Math.min(height / 2, Math.max(top + (box.height * zoom) / 2, height - ROOM.bottom - (box.height * zoom) / 2));

    return { x: width / 2 - (box.x + box.width / 2) * zoom, y: middle - (box.y + box.height / 2) * zoom, zoom };
  }

  // ---------------------------------------------------------------- movement

  private target(): View {
    return this.travel?.view?.to ?? this.view;
  }

  private still(): boolean {
    return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  private go(view: View, duration: number, places: Travel['places'] = this.travel?.places ? { from: new Map(this.places), to: this.travel.places.to } : null): void {
    cancelAnimationFrame(this.frame);
    this.travel = { start: null, duration, view: { from: { ...this.view }, to: view }, places };

    if (this.still()) {
      this.finish();

      return;
    }

    const step = (now: number): void => {
      const travel = this.travel;

      if (!travel) {
        return;
      }

      travel.start ??= now;
      const progress = clamp((now - travel.start) / travel.duration, 0, 1);

      if (progress >= 1) {
        this.finish();

        return;
      }

      const part = ease(progress);
      const between = (from: number, to: number): number => from + (to - from) * part;

      if (travel.places) {
        const { from, to } = travel.places;

        this.places = new Map([...to].map(([key, place]) => {
          const start = from.get(key) ?? place;

          return [key, { x: between(start.x, place.x), y: between(start.y, place.y) }];
        }));
        this.drawPlaces();
      }

      if (travel.view) {
        const { from, to } = travel.view;

        this.view = { x: between(from.x, to.x), y: between(from.y, to.y), zoom: between(from.zoom, to.zoom) };
      }

      this.drawView();
      this.frame = requestAnimationFrame(step);
    };

    this.frame = requestAnimationFrame(step);
  }

  /** The visitor takes the map in hand: it stops where it is, unless its people are on their way. */
  private take(): void {
    if (this.travel?.places) {
      this.finish();
    } else {
      cancelAnimationFrame(this.frame);
      this.travel = null;
    }
  }

  /** To the end of the way at once. */
  private finish(): void {
    const travel = this.travel;

    cancelAnimationFrame(this.frame);
    this.travel = null;

    if (!travel) {
      return;
    }

    if (travel.places) {
      this.places = travel.places.to;
      this.drawPlaces();
    }

    if (travel.view) {
      this.view = travel.view.to;
    }

    this.drawView();
  }

  private zoomAt(zoom: number, point: Point): View {
    const from = this.target();
    const least = Math.min(this.options.minZoom, this.whole(this.shownPlaces()).zoom);
    const next = clamp(zoom, least, this.options.maxZoom);
    const ratio = next / from.zoom;

    return { x: point.x - (point.x - from.x) * ratio, y: point.y - (point.y - from.y) * ratio, zoom: next };
  }

  private pan(x: number, y: number): void {
    const from = this.target();

    this.framed = false;
    this.go({ ...from, x: from.x + x, y: from.y + y }, ZOOM_TIME);
  }

  // ---------------------------------------------------------------- drawing

  private drawPlaces(): void {
    this.nodes.forEach(({ el, key }) => {
      const place = this.places.get(key);

      if (place) {
        el.style.translate = `${Math.round(place.x * 10) / 10}px ${Math.round(place.y * 10) / 10}px`;
      }
    });
    this.lines.forEach(({ from, to, spoke, el }) => {
      const [start, end] = [this.places.get(from), this.places.get(to)];

      if (start && end) {
        el.setAttribute('d', spoke ? `M${start.x} ${start.y}L${end.x} ${end.y}` : curve(start, end));
      }
    });
    this.stale = true;
  }

  private drawView(): void {
    const { x, y, zoom } = this.view;
    const at = (value: number): number => Math.round(value * 100) / 100;
    // The dots keep their distance: each time they are twice as close, every other one goes.
    let dots = 24 * zoom;

    while (dots < 10) {
      dots *= 2;
    }

    while (dots > 20) {
      dots /= 2;
    }

    // What is scaled back follows by small steps while the map moves: each one styles every node again.
    if (!this.travel || Math.abs(this.scaled / zoom - 1) > 0.06) {
      this.scale(zoom);
    }

    this.world.style.transform = `translate(${at(x)}px, ${at(y)}px) scale(${Math.round(zoom * 1e4) / 1e4})`;
    this.viewport.style.backgroundSize = `${at(dots)}px ${at(dots)}px`;
    this.viewport.style.backgroundPosition = `${at(x % dots)}px ${at(y % dots)}px`;

    const percent = Math.round(zoom * 100);

    if (percent !== this.percent || this.stale) {
      this.percent = percent;
      this.stale = false;
      this.drawLabels();
    }

    const said = `${zoom} ${this.focused}`;

    if (said !== this.said) {
      this.said = said;
      this.emit('state', { ...this.state });
    }

    this.placeTooltip();
  }

  /** The names, the rings and the members, the same on screen at this zoom. */
  private scale(zoom: number): void {
    const grown = Math.round(Math.max(1, Math.min(LEAST / zoom, this.apart / (HALF.member * 2 + 4))) * 1e3) / 1e3;

    if (zoom !== this.scaled) {
      this.viewport.style.setProperty('--nk-network-zoom', String(Math.round(zoom * 1e4) / 1e4));
    }

    if (grown !== this.grown || this.scaled === 0) {
      this.viewport.style.setProperty('--nk-network-grown', String(grown));
    }

    this.scaled = zoom;
    this.grown = grown;
  }

  /**
   * Names where there is room for them, the same size at every zoom: the members first, then, from
   * near enough, the groups, the largest first, then the people. A name that would cover a node or
   * another name waits for the map to come closer; the tooltip has it meanwhile.
   */
  private drawLabels(): void {
    const { zoom } = this.view;
    const taken: { left: number; top: number; right: number; bottom: number }[] = [];
    const members: typeof taken = [];
    const shown = [...this.nodes.values()].filter((node) => !node.el.classList.contains('is-away'));
    const spot = (node: Node): Point => this.places.get(node.key) ?? { x: 0, y: 0 };
    const large = (node: Node): number => HALF[node.kind] * (node.kind === 'member' ? this.grown : 1);

    shown.forEach((node) => {
      const { x, y } = spot(node);
      const half = large(node) * zoom;

      const box = { left: x * zoom - half, top: y * zoom - half, right: x * zoom + half, bottom: y * zoom + half };

      taken.push(box);

      if (node.kind === 'member') {
        members.push(box);
      }
    });

    const rank: Kind[] = ['member', 'group', 'person'];

    shown
      .sort((a, b) => rank.indexOf(a.kind) - rank.indexOf(b.kind) || (b.group?.people.length ?? 0) - (a.group?.people.length ?? 0))
      .forEach((node) => {
        const { x, y } = spot(node);
        const half = large(node) * zoom + (node.kind === 'group' && this.focused !== null ? 12 : 6);
        const letters = (node.label.textContent?.length ?? 0) * LETTER + (node.kind === 'person' ? 6 : 18);
        const width = node.kind === 'member' ? letters : Math.min(LONGEST, letters);
        const middle = x * zoom;
        const near = node.kind === 'member' || this.focused !== null || zoom >= NAMED[node.kind];
        // A member's only waits for another member, or their name.
        const others = node.kind === 'member' ? members : taken;
        const choices = this.sides(node, y).map(([side, past]) => {
          const line = y * zoom + (side === 'top' ? -1 : 1) * (half + past * zoom + LINE / 2);

          return { side, past, left: middle - width / 2, top: line - LINE / 2, right: middle + width / 2, bottom: line + LINE / 2 };
        });
        const free = near ? choices.find((box) => !others.some((other) => box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top)) : undefined;
        const { side, past } = free ?? choices[0];

        node.el.dataset.side = side;
        node.el.toggleAttribute('data-named', free !== undefined);

        if (past) {
          node.label.style.setProperty('--past', `${Math.round(past)}px`);
        } else {
          node.label.style.removeProperty('--past');
        }

        if (free) {
          taken.push(free);

          if (node.kind === 'member') {
            members.push(free);
          }
        }
      });
  }

  /**
   * Where a name may stand, the best first, and how far past its node: a group's goes away from the
   * middle, against it, else past its people, above or under them.
   */
  private sides(node: Node, y: number): ['top' | 'bottom', number][] {
    if (node.kind !== 'group' || this.focused !== null) {
      return [['bottom', 0]];
    }

    const people = (node.group?.people ?? []).map(({ id }) => (this.places.get(personKey(node.id, id))?.y ?? y) - y);
    const reach = HALF.person - HALF.group;
    const above: ['top', number] = ['top', Math.max(0, reach - Math.min(0, ...people))];
    const under: ['bottom', number] = ['bottom', Math.max(0, reach + Math.max(0, ...people))];

    return y < 0 ? [['top', 0], above, under] : [['bottom', 0], under, above];
  }

  // ---------------------------------------------------------------- light and words

  private active(): string | null {
    return this.hovered ?? this.reached ?? this.pinned;
  }

  /** Light the active node and everyone it is tied to; the rest of the map steps back. */
  private light(): void {
    const key = this.active();
    const node = key ? this.nodes.get(key) : undefined;
    const on = new Set<string>();

    if (node) {
      on.add(node.key);

      if (node.kind === 'group') {
        node.group?.people.forEach((person) => on.add(personKey(node.id, person.id)));
      } else if (node.kind === 'person' && node.group) {
        on.add(groupKey(node.group.id));
      }
    }

    const centres = new Set(on);

    this.lines.forEach((line) => {
      const lit = node !== undefined && (line.spoke
        ? on.has(line.from) && on.has(line.to)
        : node.kind === 'member' ? line.from === node.key : centres.has(line.to));

      line.el.classList.toggle('is-on', lit);

      if (lit) {
        on.add(line.from).add(line.to);
      }
    });
    this.nodes.forEach(({ el, key: own, kind }) => {
      el.classList.toggle('is-on', on.has(own));
      el.setAttribute('aria-pressed', String(kind === 'group' ? own === (this.focused === null ? '' : groupKey(this.focused)) : own === this.pinned));
    });
    this.viewport.classList.toggle('is-lit', node !== undefined);
    this.describe(node);
  }

  private describe(node: Node | undefined): void {
    this.tooltip.hidden = node === undefined;

    if (!node) {
      return;
    }

    const { phrases } = this.options;
    const strength = this.strength(node.person);
    const count = node.kind === 'member' ? phrases.contacts.replace('{count}', String(this.contacts(node.key))) : phrases.people.replace('{count}', String(node.group?.people.length ?? 0));
    const under = node.kind === 'person' ? [node.person?.role, node.group?.name].filter(Boolean).join(' · ') : count;
    const rows = [html('div', 'nk-network-tooltip-name', node.name), html('div', 'nk-network-tooltip-line', under)];

    if (strength || node.person?.note) {
      const row = html('div', 'nk-network-tooltip-line');

      if (strength) {
        const dot = html('span', 'nk-network-dot');

        dot.style.setProperty('--nk-network-tone', tone(strength.color));
        row.append(dot);
      }

      row.append([strength?.label, node.person?.note].filter(Boolean).join(' · '));
      rows.push(row);
    }

    this.tooltip.replaceChildren(...rows);
    this.placeTooltip();
  }

  private placeTooltip(): void {
    const node = this.active() ? this.nodes.get(this.active() as string) : undefined;
    const place = node ? this.places.get(node.key) : undefined;

    if (!node || !place) {
      return;
    }

    const { x, y, zoom } = this.view;
    const half = HALF[node.kind] * zoom * (node.kind === 'member' ? this.grown : 1) + 10;
    const { offsetWidth: width, offsetHeight: height } = this.tooltip;
    const left = clamp(x + place.x * zoom - width / 2, 8, Math.max(8, this.size.width - width - 8));
    const above = y + place.y * zoom - half - height;
    const top = above < 8 ? y + place.y * zoom + half + (node.kind === 'member' ? LINE + 8 : 0) : above;

    this.tooltip.style.translate = `${Math.round(left)}px ${Math.round(top)}px`;
  }

  // ---------------------------------------------------------------- the visitor

  private keyOf(target: EventTarget | null): string | null {
    return (target as Element | null)?.closest?.<HTMLElement>('.nk-network-node')?.dataset.key ?? null;
  }

  private listen(): void {
    const on = <Name extends keyof HTMLElementEventMap>(name: Name, does: (event: HTMLElementEventMap[Name]) => void, options: AddEventListenerOptions = {}): void =>
      this.viewport.addEventListener(name, does, { ...options, signal: this.off.signal });

    on('pointerover', (event) => {
      if (event.pointerType !== 'touch' && !this.dragged) {
        this.hover(this.keyOf(event.target));
      }
    });
    on('pointerleave', () => this.hover(null));
    on('focusin', (event) => {
      // The focus a press brings lights nothing: the press does what it does.
      if (!this.pressing) {
        this.reach(this.keyOf(event.target));
      }
    });
    on('focusout', () => this.reach(null));
    on('pointerdown', (event) => this.press(event));
    on('pointermove', (event) => this.move(event));
    on('pointerup', (event) => this.release(event));
    on('pointercancel', (event) => this.release(event));
    on('click', (event) => this.click(event));
    on('keydown', (event) => this.key(event));
    on('wheel', (event) => this.wheel(event), { passive: false });
    // A button reached with Tab outside the frame makes the browser scroll what does not scroll.
    on('scroll', () => this.viewport.scrollTo?.(0, 0));
  }

  private hover(key: string | null): void {
    if (key !== this.hovered) {
      this.hovered = key;
      this.light();
    }
  }

  private reach(key: string | null): void {
    if (key === this.reached) {
      return;
    }

    this.reached = key;
    this.light();

    const place = key ? (this.travel?.places?.to ?? this.places).get(key) : undefined;

    if (!place || this.size.width === 0) {
      return;
    }

    // Reached with Tab outside the frame: the map comes to it.
    const { x, y, zoom } = this.target();
    const [left, top] = [x + place.x * zoom, y + place.y * zoom];
    const by = { x: clamp(left, 48, Math.max(48, this.size.width - 48)) - left, y: clamp(top, 48, Math.max(48, this.size.height - 64)) - top };

    if (by.x || by.y) {
      this.pan(by.x, by.y);
    }
  }

  private pin(key: string | null): void {
    if (key !== this.pinned) {
      this.pinned = key;
      this.light();
    }
  }

  private spot(event: MouseEvent): Point {
    const box = this.viewport.getBoundingClientRect();

    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  private press(event: PointerEvent): void {
    if (event.button > 0) {
      return;
    }

    if (this.pointers.size === 0) {
      this.dragged = false;
    }

    this.pressing = true;
    this.pointers.set(event.pointerId, this.spot(event));
    this.origin = this.spot(event);
  }

  private move(event: PointerEvent): void {
    const last = this.pointers.get(event.pointerId);

    if (!last) {
      return;
    }

    const now = this.spot(event);

    if (!this.dragged) {
      if (this.pointers.size < 2 && Math.hypot(now.x - this.origin.x, now.y - this.origin.y) < DRAG) {
        return;
      }

      this.dragged = true;
      this.take();
      this.hover(null);
      this.viewport.classList.add('is-dragging');
      this.pointers.forEach((_, id) => this.viewport.setPointerCapture?.(id));
    }

    this.framed = false;

    if (this.pointers.size > 1) {
      const other = [...this.pointers].find(([id]) => id !== event.pointerId)?.[1] as Point;
      const spread = (point: Point): number => Math.max(1, Math.hypot(point.x - other.x, point.y - other.y));
      const middle = (point: Point): Point => ({ x: (point.x + other.x) / 2, y: (point.y + other.y) / 2 });
      const [was, is] = [middle(last), middle(now)];

      this.view = this.zoomAt((this.view.zoom * spread(now)) / spread(last), was);
      this.view = { ...this.view, x: this.view.x + is.x - was.x, y: this.view.y + is.y - was.y };
    } else {
      this.view = { ...this.view, x: this.view.x + now.x - last.x, y: this.view.y + now.y - last.y };
    }

    this.pointers.set(event.pointerId, now);
    this.drawView();
  }

  private release(event: PointerEvent): void {
    this.pointers.delete(event.pointerId);

    if (this.pointers.size === 0) {
      this.pressing = false;
      this.viewport.classList.remove('is-dragging');
    }
  }

  private click(event: MouseEvent): void {
    // The end of a drag is no press.
    if (this.dragged) {
      this.dragged = false;

      return;
    }

    const node = this.nodes.get(this.keyOf(event.target) ?? '');

    if (!node) {
      this.pin(null);

      return;
    }

    if (node.kind === 'group') {
      this.select(node);
      this.focusOn(this.focused === node.id ? null : node.id);

      return;
    }

    this.pin(this.pinned === node.key ? null : node.key);

    if (this.pinned) {
      this.select(node);
    }
  }

  private select(node: Node): void {
    this.emit('select', { kind: node.kind, id: node.id, name: node.name, ...(node.kind === 'person' ? { group: node.group?.id } : {}) });
  }

  private key(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }

    const does: Record<string, () => void> = {
      '+': () => this.zoomIn(),
      '=': () => this.zoomIn(),
      '-': () => this.zoomOut(),
      '0': () => this.fit(),
      ArrowLeft: () => this.pan(PAN_STEP, 0),
      ArrowRight: () => this.pan(-PAN_STEP, 0),
      ArrowUp: () => this.pan(0, PAN_STEP),
      ArrowDown: () => this.pan(0, -PAN_STEP),
      // First the light, then the group alone; with neither, the key is the page's.
      ...(this.pinned ? { Escape: () => this.pin(null) } : this.focused !== null ? { Escape: () => this.focusOn(null) } : {}),
    };

    if (Object.hasOwn(does, event.key)) {
      event.preventDefault();
      event.stopPropagation();
      does[event.key]();
    }
  }

  private wheel(event: WheelEvent): void {
    if (!this.options.scrollZoom && !event.ctrlKey && !event.metaKey) {
      return;
    }

    event.preventDefault();
    this.take();
    this.framed = false;

    // A pinch on a trackpad comes as small turns of the wheel with Ctrl; a wheel's are large.
    const turn = clamp(event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY, -60, 60);

    this.view = this.zoomAt(this.view.zoom * Math.exp(-turn * 0.008), this.spot(event));
    this.drawView();
  }
}
