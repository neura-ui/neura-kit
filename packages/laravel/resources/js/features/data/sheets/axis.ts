/** Where the rows, or the columns, of a sheet stand: a usual size, and those that have their own. */
export class Axis {
  readonly count: number;
  readonly usual: number;
  private lines: number[];
  /** What the lines before each of `lines` add to the usual size. */
  private added: number[];
  private own: Map<number, number>;

  /** `own`: the sizes that differ; zero for a line that is hidden. */
  constructor(count: number, usual: number, own: Map<number, number>) {
    this.count = count;
    this.usual = usual;
    this.own = own;
    this.lines = [...own.keys()].filter((line) => line < count).sort((a, b) => a - b);
    this.added = [0];
    for (const line of this.lines) this.added.push(this.added[this.added.length - 1] + own.get(line)! - usual);
  }

  size(line: number): number {
    return line < 0 || line >= this.count ? 0 : (this.own.get(line) ?? this.usual);
  }

  start(line: number): number {
    let [low, high] = [0, this.lines.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (this.lines[middle] < line) low = middle + 1;
      else high = middle;
    }
    return line * this.usual + this.added[low];
  }

  get total(): number {
    return this.start(this.count);
  }

  /** The line under an offset, the last one past the end. */
  at(offset: number): number {
    let [low, high] = [0, this.count - 1];
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (this.start(middle) <= offset) low = middle;
      else high = middle - 1;
    }
    return this.size(low) ? low : this.next(low, -1);
  }

  /** The next line that shows, `by` 1 or -1; the same one when there is none. */
  next(line: number, by: 1 | -1): number {
    for (let to = line + by; to >= 0 && to < this.count; to += by) if (this.size(to)) return to;
    return line;
  }
}
