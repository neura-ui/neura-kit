/** What is around the cells: the menus, the toolbar, the sheets' tabs, the search and the panels. */

import { copyStyles, download, el, FONTS, icon, type IconName, keys, pickFile, type Say } from '../../office/dom';
import { fullScreen, Head } from '../../office/head';
import { joined, type MenuItem, type MenuList, pressTool, toolButton, toolGroup, toolLine, toolMenu } from '../../office/menus';
import { foldTools } from '../../../shared/fold-tools';
import { areaName, areaSize, type Cell, columnName, inArea, parseArea } from './address';
import type { CellCondition, CellStyle, Side } from './book';
import { readRows, separatorOf, writeRows, writeTable } from './exchange';
import { dateFormat, display } from './format';
import { allFunctions, FUNCTIONS, SPECIAL } from './functions';
import { type Hit, pageFont, SIZE } from './grid';
import { type SheetTable, TABLE_COLORS, TABLE_LOOKS, tableStyle } from './table';
import type { Sheets } from './view';

const SIZES = [8, 9, 10, 11, 12, 14, 18, 24, 36];
const USUAL = ['SUM', 'AVERAGE', 'COUNT', 'MAX', 'MIN'];

export class Tools {
  readonly chrome: HTMLElement | null;
  /** The name and the menus. */
  readonly head: Head | null;
  readonly foot: HTMLElement;
  /** Over the cells: the search, and what the browser would not do. */
  readonly floating: HTMLElement;
  private sheets: Sheets;
  private say: Say;
  private toolbar: HTMLElement | null = null;
  private pressed: Array<[HTMLElement, () => boolean]> = [];
  private disabled: Array<[HTMLButtonElement, () => boolean]> = [];
  private said: Array<[HTMLElement, () => string]> = [];
  private tabs: HTMLElement;
  private drawnTabs = '';
  private sum: HTMLButtonElement;
  private measure: 'sum' | 'average' | 'min' | 'max' | 'count' | 'numbers' = 'sum';
  private search: HTMLElement;
  private searched = { query: '', by: '', exact: false, formulas: false, at: 0 };
  private notice: HTMLElement;
  private noticeTimer = 0;
  private watch: ResizeObserver | null = null;

  constructor(sheets: Sheets) {
    this.sheets = sheets;
    this.say = sheets.say;
    const { options } = sheets;
    this.head = options.menubar === false ? null : this.drawHead();
    this.toolbar = options.toolbar === false || !sheets.editable ? null : this.drawToolbar();
    this.chrome = this.head || this.toolbar ? el('div', { class: 'nk-native-chrome nk-office-chrome' }, this.head?.element, this.toolbar) : null;

    this.tabs = el('div', { class: 'nk-sheets-tabs', role: 'tablist', 'aria-label': this.say('sheets') });
    this.sum = el('button', { type: 'button', class: 'nk-sheets-sum', 'aria-haspopup': 'menu', 'aria-expanded': 'false' });
    this.sum.addEventListener('click', () => this.openSummary());
    this.foot = el(
      'div',
      { class: 'nk-sheets-foot' },
      options.tabs === false ? null : sheets.editable ? toolButton('more', this.say('addSheet'), () => sheets.session.addSheet(this.sheetName())) : null,
      options.tabs === false ? null : toolButton('menu', this.say('allSheets'), (button) => sheets.popups.menu(button, sheets.session.book.sheets.map((sheet, at) => ({ label: sheet.name, checked: at === sheets.session.index, run: () => sheets.session.open(at) })))),
      options.tabs === false ? null : this.tabs,
      this.sum,
    );

    this.search = el('div', { class: 'nk-find', role: 'dialog', 'aria-label': this.say('findReplace'), hidden: true });
    this.notice = el('p', { class: 'nk-editor-notice', role: 'status', hidden: true });
    this.floating = el('div', { class: 'nk-office-floating' }, this.search, this.notice);

    if (this.toolbar && typeof ResizeObserver !== 'undefined') {
      const bar = this.toolbar;
      this.watch = new ResizeObserver(() => {
        const folded = foldTools(bar);
        (bar.querySelector('.nk-tools-more') as HTMLElement).hidden = !folded;
        if (!folded) bar.removeAttribute('data-open');
      });
      this.watch.observe(bar);
    }
  }

  destroy(): void {
    this.watch?.disconnect();
    window.clearTimeout(this.noticeTimer);
  }

  /** Something the visitor should know, for a few seconds. */
  tell(message: string): void {
    this.notice.textContent = message;
    this.notice.hidden = false;
    window.clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => (this.notice.hidden = true), 6000);
  }

  private sheetName(): string {
    return `${this.say('sheet')} ${this.sheets.session.book.sheets.length + 1}`;
  }
  private get style(): CellStyle {
    return this.sheets.session.worn();
  }
  private get currency(): string {
    const sign = this.sheets.options.currency ?? '$';
    return (this.sheets.options.locale ?? 'en').startsWith('en') ? `"${sign}"#,##0.00` : `#,##0.00 "${sign}"`;
  }

  /* ------------------------------------------------------------------ what is on, what can be done */

  refresh(): void {
    for (const [tool, on] of this.pressed) tool.setAttribute('aria-pressed', String(on()));
    for (const [tool, off] of this.disabled) tool.disabled = off();
    for (const [place, text] of this.said) {
      const now = text();
      if (place.textContent !== now) place.textContent = now;
    }
    this.drawTabs();
    this.drawSum();
  }

  /* ------------------------------------------------------------------ the toolbar */

  private drawToolbar(): HTMLElement {
    const { sheets, say } = this;
    const { session, popups } = sheets;
    const on = (tool: HTMLButtonElement, state: () => boolean) => {
      this.pressed.push([tool, state]);
      return tool;
    };
    const off = (tool: HTMLButtonElement, state: () => boolean) => {
      this.disabled.push([tool, state]);
      return tool;
    };
    const saying = (className: string, text: () => string) => {
      const place = el('span', { class: className });
      this.said.push([place, text]);
      return place;
    };
    const paint = toolButton('paint', say('paintFormat'), () => sheets.paintFormat());
    paint.addEventListener('dblclick', () => sheets.paintFormat(true));
    const more = toolButton('dots', say('moreTools'), () => {
      const open = this.toolbar!.toggleAttribute('data-open');
      more.setAttribute('aria-expanded', String(open));
    });
    more.classList.add('nk-tools-more');
    more.hidden = true;
    const color = (name: IconName, label: string, what: 'color' | 'fill', none: string) => {
      const button = toolButton(name, label, () => popups.colors(button, this.style[what], none, (picked) => session.setStyle({ [what]: picked })));
      button.classList.add('nk-office-ink');
      button.append(saying('nk-office-swatch', () => {
        (button.lastElementChild as HTMLElement).style.background = this.style[what] ?? 'transparent';
        return '';
      }));
      return button;
    };
    const aligned = () => this.style.align ?? (typeof session.value(session.active.row, session.active.column) === 'number' ? 'right' : 'left');

    return el(
      'div',
      { class: 'nk-native-toolbar', role: 'toolbar', 'aria-label': say('tools') },
      toolGroup(
        off(toolButton('undo', say('undo'), () => session.undo(), keys('Ctrl+Z')), () => !session.canUndo),
        off(toolButton('redo', say('redo'), () => session.redo(), keys('Ctrl+Y')), () => !session.canRedo),
        on(paint, () => sheets.painter !== null),
      ),
      toolLine(),
      toolGroup(
        this.textTool(sheets.options.currency ?? '$', say('formatCurrency'), () => session.setStyle({ format: this.currency })),
        this.textTool('%', say('formatPercent'), () => session.setStyle({ format: '0.00%' })),
        this.textTool('.0', say('lessDecimals'), () => session.decimals(-1)),
        this.textTool('.00', say('moreDecimals'), () => session.decimals(1)),
        toolMenu('123', say('numberFormat'), (button) => popups.menu(button, this.formats())),
      ),
      toolLine(),
      toolMenu(saying('nk-office-name', () => FONTS.find(({ value }) => value === this.style.font)?.label ?? say('formatAuto')), say('font'), (button) => popups.menu(button, this.fonts()), 'is-font'),
      toolLine(),
      joined(toolGroup(
        toolButton('less', say('fontSmaller'), () => session.setStyle({ size: Math.max(6, (this.style.size ?? SIZE) - 1) })),
        this.sizeField(),
        toolButton('more', say('fontLarger'), () => session.setStyle({ size: Math.min(96, (this.style.size ?? SIZE) + 1) })),
      ), 'size'),
      toolLine(),
      toolGroup(
        on(toolButton('bold', say('bold'), () => session.toggleStyle('bold'), keys('Ctrl+B')), () => Boolean(this.style.bold)),
        on(toolButton('italic', say('italic'), () => session.toggleStyle('italic'), keys('Ctrl+I')), () => Boolean(this.style.italic)),
        on(toolButton('strike', say('strike'), () => session.toggleStyle('strike'), keys('Alt+Shift+5')), () => Boolean(this.style.strike)),
        color('color', say('textColor'), 'color', say('noColor')),
      ),
      toolLine(),
      toolGroup(
        color('fill', say('fillColor'), 'fill', say('noFill')),
        toolButton('borders', say('borders'), (button) => this.openBorders(button)),
        on(toolButton('header', say('tableLook'), (button) => this.openTable(button)), () => session.tableAt() !== undefined),
        on(toolButton('merge', say('merge'), () => session.merge()), () => session.merged),
      ),
      toolLine(),
      toolGroup(
        this.iconMenu(() => ({ left: 'alignLeft', center: 'alignCenter', right: 'alignRight' } as const)[aligned()], say('align'), () => this.aligns()),
        this.iconMenu(() => this.style.valign ?? 'bottom', say('valign'), () => this.valigns()),
        this.iconMenu(() => this.style.wrap ?? 'overflow', say('wrapping'), () => this.wraps()),
      ),
      toolLine(),
      toolGroup(
        toolButton('note', say('note'), () => this.openNote()),
        on(toolButton('filter', say('filter'), () => session.toggleFilter()), () => session.sheet.filter !== null),
        this.iconMenu(() => 'sum', say('functions'), () => this.functions()),
      ),
      more,
    );
  }
  private textTool(text: string, label: string, run: () => void): HTMLButtonElement {
    const button = el('button', { type: 'button', class: 'nk-tool nk-office-text', title: label, 'aria-label': label, text });
    button.addEventListener('pointerdown', (event) => event.preventDefault());
    button.addEventListener('click', run);
    return button;
  }
  /** A tool whose drawing says what is on. */
  private iconMenu(name: () => IconName, label: string, items: () => MenuList): HTMLButtonElement {
    const place = el('span', { class: 'nk-office-icon' });
    let drawn = '';
    this.said.push([el('i'), () => {
      const now = name();
      if (now !== drawn) place.replaceChildren(icon(now));
      drawn = now;
      return '';
    }]);
    return toolMenu(place, label, (button) => this.sheets.popups.menu(button, items()));
  }
  private sizeField(): HTMLElement {
    const { session, popups } = this.sheets;
    const field = el('input', { class: 'nk-tool-value', type: 'text', inputmode: 'numeric', 'aria-label': this.say('fontSize'), title: this.say('fontSize') });
    this.said.push([el('i'), () => {
      if (document.activeElement !== field) field.value = String(this.style.size ?? SIZE);
      return '';
    }]);
    const set = () => {
      const size = Math.round(Number(field.value));
      if (size >= 6 && size <= 96) session.setStyle({ size: size === SIZE ? null : size });
      popups.close(false);
      this.sheets.focus();
    };
    field.addEventListener('focus', () => {
      field.select();
      popups.menu(field, SIZES.map((size) => ({ label: String(size), checked: size === (this.style.size ?? SIZE), run: () => session.setStyle({ size: size === SIZE ? null : size }) })), { quiet: true });
    });
    field.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key === 'Enter') {
        event.preventDefault();
        set();
      }
      if (event.key === 'Escape') {
        popups.close(false);
        this.sheets.focus();
      }
    });
    return field;
  }

  /* ------------------------------------------------------------------ lists the menus and the tools share */

  private formats(): MenuList {
    const { session, options } = this.sheets;
    const { row, column } = session.active;
    const locale = options.locale ?? 'en';
    const now = this.style.format ?? '';
    const value = session.value(row, column);
    const day = dateFormat(locale);
    const item = (label: string, format: string, like: number): MenuItem => ({ label, hint: display(typeof value === 'number' && format !== '@' && !/[dmyh]/i.test(format) ? value : like, format, locale), checked: now === format, run: () => session.setStyle({ format: format || null }) });
    return [
      { ...item(this.say('formatAuto'), '', 0), hint: undefined }, { ...item(this.say('formatText'), '@', 0), hint: undefined }, '-',
      item(this.say('formatNumber'), '#,##0.00', 1000.12), item(this.say('formatPercent'), '0.00%', 0.1012), item(this.say('formatScientific'), '0.00E+00', 1012), '-',
      item(this.say('formatCurrency'), this.currency, 1000.12), item(this.say('formatRounded'), this.currency.replace('.00', ''), 1000), '-',
      item(this.say('formatDate'), day, 46291), item(this.say('formatLongDate'), locale.startsWith('en') ? 'mmmm d, yyyy' : 'd mmmm yyyy', 46291), item(this.say('formatTime'), 'h:mm:ss', 46291.6684), item(this.say('formatDateTime'), `${day} h:mm`, 46291.6684), item(this.say('formatDuration'), '[h]:mm:ss', 1.0025),
    ];
  }
  private fonts(): MenuList {
    const { font } = this.style;
    const item = (label: string, value: string | null): MenuItem => ({ label, style: value ? { 'font-family': value } : undefined, checked: (font ?? null) === value, run: () => this.sheets.session.setStyle({ font: value }) });
    // First, that of the page.
    return [item(this.say('formatAuto'), null), '-', ...FONTS.map(({ label, value }) => item(label, value))];
  }
  private aligns(): MenuList {
    return ([['left', 'alignLeft'], ['center', 'alignCenter'], ['right', 'alignRight']] as const).map(([align, name]) => ({ label: this.say(name), icon: name, checked: this.style.align === align, run: () => this.sheets.session.setStyle({ align: this.style.align === align ? null : align }) }));
  }
  private valigns(): MenuList {
    return (['top', 'middle', 'bottom'] as const).map((valign) => ({ label: this.say(valign), icon: valign, checked: (this.style.valign ?? 'bottom') === valign, run: () => this.sheets.session.setStyle({ valign: valign === 'bottom' ? null : valign }) }));
  }
  private wraps(): MenuList {
    return (['overflow', 'wrap', 'clip'] as const).map((wrap) => ({ label: this.say(wrap), icon: wrap, checked: (this.style.wrap ?? 'overflow') === wrap, run: () => this.sheets.session.setStyle({ wrap: wrap === 'overflow' ? null : wrap }) }));
  }
  private functions(): MenuList {
    return [...USUAL.map((name) => ({ label: name, run: () => this.insertFunction(name) })), '-' as const, { label: this.say('allFunctions'), items: () => allFunctions().map((name) => ({ label: name, hint: (FUNCTIONS[name] ?? SPECIAL[name]).usage.replace(/^[^(]*/, ''), run: () => this.insertFunction(name) })) }];
  }
  private merges(): MenuList {
    const { session } = this.sheets;
    return (['all', 'columns', 'rows', 'none'] as const).map((how) => ({ label: this.say(`merge${how[0].toUpperCase()}${how.slice(1)}`), disabled: how === 'none' ? !session.merged : areaSize(session.range) === 1, run: () => session.merge(how) }));
  }

  /** The function, over the numbers just above or before when there are some. */
  private insertFunction(name: string): void {
    const { session } = this.sheets;
    const { row, column } = session.active;
    if (USUAL.includes(name) && areaSize(session.range) > 1 && session.ranges.length === 1) {
      // Under what is picked, or after it when that is one row.
      const { range } = session;
      const across = range.top === range.bottom;
      const place = across ? { row: range.top, column: range.right + 1 } : { row: range.bottom + 1, column: range.left };
      if (place.row < session.sheet.rows && place.column < session.sheet.columns) {
        session.selectCell(place);
        return session.type(`=${name}(${areaName(across ? range : { ...range, right: range.left })})`);
      }
    }
    const run = (down: number, across: number): number => {
      let count = 0;
      while (row - down * (count + 1) >= 0 && column - across * (count + 1) >= 0 && typeof session.value(row - down * (count + 1), column - across * (count + 1)) === 'number') count += 1;
      return count;
    };
    const [above, before] = [run(1, 0), run(0, 1)];
    const area = above ? { top: row - above, bottom: row - 1, left: column, right: column } : before ? { top: row, bottom: row, left: column - before, right: column - 1 } : null;
    this.sheets.write(`=${name}(${USUAL.includes(name) && area ? areaName(area) : ''}`);
  }

  /* ------------------------------------------------------------------ the menus */

  private drawHead(): Head {
    const { sheets, say } = this;
    const { session, popups, editable, options } = sheets;
    const { host } = sheets;
    const only = (list: MenuList): MenuList => (editable ? list : []);
    const lines = (axis: 'row' | 'column') => { const { range } = session; return axis === 'row' ? range.bottom - range.top + 1 : range.right - range.left + 1; };
    const picked = (axis: 'row' | 'column') => { const { range } = session; const count = lines(axis); const name = (at: number) => (axis === 'row' ? String(at + 1) : columnName(at)); return count > 1 ? `${name(axis === 'row' ? range.top : range.left)}-${name(axis === 'row' ? range.bottom : range.right)}` : name(axis === 'row' ? range.top : range.left); };

    const menus = [
      {
        label: say('menuFile'),
        items: (): MenuList => [
          ...(this.head?.named ? [{ label: say('rename'), icon: 'pen' as const, run: () => this.head!.rename() }] : []),
          ...(sheets.hasTemplates ? [{ label: say('templates'), icon: 'templates' as const, run: () => void sheets.openTemplates() }] : []),
          ...only([{ label: say('importCsv'), run: () => void this.importCsv() }]),
          { label: say('exportCsv'), run: () => this.exportCsv() },
          '-',
          { label: say('print'), icon: 'print', run: () => void this.print() },
        ],
      },
      {
        label: say('menuEdit'),
        items: (): MenuList => [
          ...only([
            { label: say('undo'), icon: 'undo', hint: keys('Ctrl+Z'), disabled: !session.canUndo, run: () => session.undo() },
            { label: say('redo'), icon: 'redo', hint: keys('Ctrl+Y'), disabled: !session.canRedo, run: () => session.redo() }, '-',
            { label: say('cut'), hint: keys('Ctrl+X'), run: () => sheets.clip('cut') },
          ]),
          { label: say('copy'), icon: 'copy', hint: keys('Ctrl+C'), run: () => sheets.clip('copy') },
          ...only([
            { label: say('paste'), hint: keys('Ctrl+V'), run: () => void sheets.pasteFrom('all') },
            { label: say('pasteValues'), hint: keys('Ctrl+Shift+V'), run: () => void sheets.pasteFrom('values') },
            { label: say('pasteStyle'), run: () => void sheets.pasteFrom('style') }, '-',
          ]),
          { label: say('findReplace'), icon: 'search', hint: keys('Ctrl+H'), run: () => this.openFind(true) },
          ...only([
            '-',
            { label: say('clearContent'), hint: keys('Delete'), run: () => session.clear() },
            { label: say('deleteRows', { lines: picked('row') }), run: () => session.deleteLines('row') },
            { label: say('deleteColumns', { lines: picked('column') }), run: () => session.deleteLines('column') },
          ]),
        ],
      },
      {
        label: say('menuView'),
        items: (): MenuList => {
          const { frozen } = session.sheet;
          const { row, column } = session.active;
          const freeze = (label: string, rows: number, columns: number): MenuItem => ({ label, checked: frozen.rows === rows && frozen.columns === columns, run: () => session.freeze(rows, columns) });
          return [
            { label: say('gridLines'), checked: sheets.lines, run: () => { sheets.lines = !sheets.lines; session.redraw(); sheets.refresh(); } },
            { label: say('showFormulas'), checked: session.showFormulas, run: () => { session.showFormulas = !session.showFormulas; session.redraw(); sheets.refresh(); } },
            ...(options.formulaBar === false ? [] : [{ label: say('formulaBar'), checked: !host.hasAttribute('data-no-bar'), run: () => void host.toggleAttribute('data-no-bar') }]),
            ...only(['-', { label: say('freeze'), items: () => [freeze(say('freezeNone'), 0, 0), freeze(say('freezeRow'), 1, frozen.columns), freeze(say('freezeColumn'), frozen.rows, 1), '-', freeze(say('freezeTo', { lines: `${row + 1}` }), row + 1, frozen.columns), freeze(say('freezeTo', { lines: columnName(column) }), frozen.rows, column + 1)] }]),
            '-',
            { label: say('fullScreen'), icon: 'full', checked: document.fullscreenElement === host, run: () => fullScreen(host) },
          ];
        },
      },
      ...(editable ? [
        {
          label: say('menuInsert'),
          items: (): MenuList => [
            { label: say('rowsAbove', { count: lines('row') }), run: () => session.insertLines('row', 'before') },
            { label: say('rowsBelow', { count: lines('row') }), run: () => session.insertLines('row', 'after') },
            { label: say('columnsBefore', { count: lines('column') }), run: () => session.insertLines('column', 'before') },
            { label: say('columnsAfter', { count: lines('column') }), run: () => session.insertLines('column', 'after') }, '-',
            { label: say('functions'), icon: 'sum', items: () => this.functions() },
            { label: say('checkbox'), run: () => session.setRule({ type: 'checkbox' }) },
            { label: say('dropDown'), run: () => this.openRule() },
            { label: say('note'), icon: 'note', run: () => this.openNote() }, '-',
            { label: say('addSheet'), run: () => session.addSheet(this.sheetName()) },
          ],
        },
        {
          label: say('menuFormat'),
          items: (): MenuList => [
            { label: say('numberFormat'), items: () => this.formats() },
            { label: say('text'), items: () => [
              { label: say('bold'), icon: 'bold', hint: keys('Ctrl+B'), checked: Boolean(this.style.bold), run: () => session.toggleStyle('bold') },
              { label: say('italic'), icon: 'italic', hint: keys('Ctrl+I'), checked: Boolean(this.style.italic), run: () => session.toggleStyle('italic') },
              { label: say('underline'), icon: 'underline', hint: keys('Ctrl+U'), checked: Boolean(this.style.underline), run: () => session.toggleStyle('underline') },
              { label: say('strike'), icon: 'strike', hint: keys('Alt+Shift+5'), checked: Boolean(this.style.strike), run: () => session.toggleStyle('strike') },
            ] },
            { label: say('align'), items: () => [...this.aligns(), '-', ...this.valigns()] },
            { label: say('wrapping'), items: () => this.wraps() },
            { label: say('font'), items: () => this.fonts() },
            ...(this.toolbar ? ([['color', 'textColor'], ['fill', 'fillColor'], ['borders', 'borders']] as const).map(([name, key]) => ({ label: say(key), icon: name, run: () => pressTool(this.toolbar, say(key)) })) : []), '-',
            { label: say('merge'), items: () => this.merges() },
            { label: say('tableLook'), icon: 'header', run: () => this.openTable() },
            { label: say('conditions'), run: () => this.openConditions() }, '-',
            { label: say('clearStyle'), icon: 'clear', hint: keys('Ctrl+\\'), run: () => session.clear('style') },
          ],
        },
        {
          label: say('menuData'),
          items: (): MenuList => {
            const column = columnName(session.active.column);
            return [
              { label: say('sortUp', { column }), run: () => session.sort(true) },
              { label: say('sortDown', { column }), run: () => session.sort(false) }, '-',
              { label: session.sheet.filter ? say('removeFilter') : say('filter'), icon: 'filter', run: () => session.toggleFilter() },
              { label: say('dropDown'), run: () => this.openRule() }, '-',
              { label: say('splitText'), run: () => this.openSplit() },
              { label: say('removeDuplicates'), run: () => this.tell(say('duplicatesGone', { count: session.removeDuplicates() })) },
            ];
          },
        },
      ] : []),
    ];
    return new Head({ icon: 'table', title: options.title, editable, host, say, popups, menus, onTitle: (title) => sheets.renamed(title), templates: sheets.hasTemplates ? () => void sheets.openTemplates() : null });
  }

  openContext(event: MouseEvent, hit: Hit): void {
    const { sheets, say } = this;
    const { session, popups, editable } = sheets;
    const axis = hit.zone === 'rows' ? 'row' : hit.zone === 'columns' ? 'column' : null;
    // A click out of what is picked picks what is under it.
    if (axis && !session.ranges.some((area) => (axis === 'row' ? area.left === 0 && area.right === session.sheet.columns - 1 && hit.row >= area.top && hit.row <= area.bottom : area.top === 0 && area.bottom === session.sheet.rows - 1 && hit.column >= area.left && hit.column <= area.right))) session.selectLines(axis, hit[axis], hit[axis]);
    else if (hit.zone === 'cells' && !session.ranges.some((area) => inArea(area, hit.row, hit.column))) session.selectCell(session.cornerOf(hit));
    const { range } = session;
    const count = { row: range.bottom - range.top + 1, column: range.right - range.left + 1 };
    const copy: MenuItem = { label: say('copy'), icon: 'copy', hint: keys('Ctrl+C'), run: () => sheets.clip('copy') };
    if (!editable) return popups.menu({ x: event.clientX, y: event.clientY }, [copy]);
    const rows: MenuList = [
      { label: say('rowsAbove', { count: count.row }), run: () => session.insertLines('row', 'before') },
      { label: say('rowsBelow', { count: count.row }), run: () => session.insertLines('row', 'after') },
      { label: say('deleteRows', { lines: count.row > 1 ? `${range.top + 1}-${range.bottom + 1}` : range.top + 1 }), icon: 'trash', run: () => session.deleteLines('row') },
    ];
    const columns: MenuList = [
      { label: say('columnsBefore', { count: count.column }), run: () => session.insertLines('column', 'before') },
      { label: say('columnsAfter', { count: count.column }), run: () => session.insertLines('column', 'after') },
      { label: say('deleteColumns', { lines: count.column > 1 ? `${columnName(range.left)}-${columnName(range.right)}` : columnName(range.left) }), icon: 'trash', run: () => session.deleteLines('column') },
    ];
    const items: MenuList = [
      { label: say('cut'), hint: keys('Ctrl+X'), run: () => sheets.clip('cut') }, copy,
      { label: say('paste'), hint: keys('Ctrl+V'), run: () => void sheets.pasteFrom('all') },
      { label: say('pasteSpecial'), items: () => [{ label: say('pasteValues'), hint: keys('Ctrl+Shift+V'), run: () => void sheets.pasteFrom('values') }, { label: say('pasteStyle'), run: () => void sheets.pasteFrom('style') }] }, '-',
    ];
    if (axis) {
      const hidden = session.hiddenLines(axis).length > 0;
      items.push(
        ...(axis === 'row' ? rows : columns), { label: say('clearContent'), run: () => session.clear() }, '-',
        { label: say(axis === 'row' ? 'hideRows' : 'hideColumns'), run: () => session.hideLines(axis) },
        ...(hidden ? [{ label: say(axis === 'row' ? 'showRows' : 'showColumns'), run: () => session.showLines(axis) }] : []),
        { label: say(axis === 'row' ? 'rowHeight' : 'columnWidth'), run: () => this.openSize(axis) },
        { label: say('fitContent'), run: () => session.fitLines(axis) }, '-',
        ...(axis === 'column' ? [{ label: say('sortUp', { column: columnName(range.left) }), run: () => session.sort(true, range.left) }, { label: say('sortDown', { column: columnName(range.left) }), run: () => session.sort(false, range.left) }] : [{ label: say('freezeTo', { lines: range.bottom + 1 }), run: () => session.freeze(range.bottom + 1, session.sheet.frozen.columns) }]),
      );
    } else items.push(...rows.slice(0, 2), ...columns.slice(0, 2), '-', rows[2], columns[2], '-', { label: say('merge'), items: () => this.merges() }, { label: say('tableLook'), icon: 'header', run: () => this.openTable() }, { label: say('conditions'), run: () => this.openConditions() }, { label: say('dropDown'), run: () => this.openRule() }, { label: say('note'), icon: 'note', run: () => this.openNote() });
    popups.menu({ x: event.clientX, y: event.clientY }, items);
  }

  /* ------------------------------------------------------------------ the sheets */

  private drawTabs(): void {
    const { sheets, say } = this;
    const { session, popups, editable } = sheets;
    const now = JSON.stringify([session.index, session.book.sheets.map(({ id, name, color }) => [id, name, color])]);
    if (now === this.drawnTabs) return;
    this.drawnTabs = now;
    this.tabs.replaceChildren(...session.book.sheets.map((sheet, at) => {
      const current = at === session.index;
      const tab = el('button', { type: 'button', class: 'nk-sheets-tab', role: 'tab', 'aria-selected': String(current), tabindex: current ? '0' : '-1', style: sheet.color ? { '--nk-tab': sheet.color } : undefined }, el('span', { text: sheet.name }));
      const menu = (anchor: HTMLElement | { x: number; y: number }) => popups.menu(anchor, [
        { label: say('rename'), run: () => this.rename(at) },
        { label: say('duplicate'), icon: 'copy', run: () => session.copySheet(at, say('copyOf', { name: sheet.name })) },
        { label: say('color'), icon: 'palette', run: () => popups.colors(this.tabs.children[at] as HTMLElement, sheet.color, say('noColor'), (color) => session.colorSheet(at, color)) }, '-',
        { label: say('moveLeft'), disabled: at === 0, run: () => session.moveSheet(at, at - 1) },
        { label: say('moveRight'), disabled: at === session.book.sheets.length - 1, run: () => session.moveSheet(at, at + 1) }, '-',
        { label: say('removeSheet'), icon: 'trash', danger: true, disabled: session.book.sheets.length < 2, run: () => session.removeSheet(at) },
      ]);
      tab.addEventListener('click', () => {
        if (at === session.index) return;
        // A formula being written may point at another sheet.
        if (!sheets.isWriting || !sheets.input.value.startsWith('=')) sheets.finish();
        session.open(at);
        sheets.focus();
      });
      tab.addEventListener('pointerdown', (event) => event.preventDefault());
      if (editable) {
        tab.addEventListener('dblclick', () => this.rename(at));
        tab.addEventListener('contextmenu', (event) => {
          event.preventDefault();
          if (!current) session.open(at);
          menu({ x: event.clientX, y: event.clientY });
        });
        if (current) {
          const arrow = el('span', { class: 'nk-sheets-tabmenu', role: 'button', 'aria-label': say('sheetMenu') }, icon('down'));
          arrow.addEventListener('click', (event) => {
            event.stopPropagation();
            menu(tab);
          });
          tab.append(arrow);
        }
      }
      tab.addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        event.stopPropagation();
        session.open(Math.max(0, Math.min(session.book.sheets.length - 1, at + (event.key === 'ArrowRight' ? 1 : -1))));
        this.tabs.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
      });
      return tab;
    }));
    this.reveal();
  }
  /** The tab opened, in the room of the tabs: the page itself does not move. */
  private reveal(): void {
    const tab = this.tabs.querySelector('[aria-selected="true"]')?.getBoundingClientRect();
    const room = this.tabs.getBoundingClientRect();
    if (!tab) return;
    if (tab.left < room.left) this.tabs.scrollLeft -= room.left - tab.left;
    else if (tab.right > room.right) this.tabs.scrollLeft += tab.right - room.right;
  }
  private rename(at: number): void {
    const { session } = this.sheets;
    const tab = this.tabs.children[at] as HTMLElement | undefined;
    if (!tab) return;
    const name = session.book.sheets[at].name;
    const field = el('input', { class: 'nk-sheets-rename', type: 'text', value: name, 'aria-label': this.say('rename'), maxlength: '100', style: { width: `${tab.offsetWidth + 12}px` } });
    let done = false;
    const end = (keep: boolean) => {
      if (done) return;
      done = true;
      this.drawnTabs = '';
      if (keep && field.value.trim() && field.value.trim() !== name) session.renameSheet(at, field.value.trim());
      else this.drawTabs();
      this.sheets.focus();
    };
    field.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key !== 'Enter' && event.key !== 'Escape') return;
      event.preventDefault();
      end(event.key === 'Enter');
    });
    field.addEventListener('blur', () => end(true));
    tab.replaceWith(field);
    field.focus();
    field.select();
  }

  private drawSum(): void {
    const { session, options } = this.sheets;
    const summary = session.summary();
    this.sum.hidden = !summary;
    if (!summary) return;
    const measure = summary.numbers ? this.measure : 'count';
    this.sum.textContent = `${this.say(measure)}: ${this.written(summary[measure], options.locale)}`;
  }
  private written(value: number, locale = 'en'): string {
    const format = this.style.format;
    return display(Number(value.toPrecision(12)), format && !/[dmyh@]/i.test(format) ? format : '#,##0.####', locale).replace(/[.,]$/, '');
  }
  private openSummary(): void {
    const summary = this.sheets.session.summary();
    if (!summary) return;
    const names = summary.numbers ? (['sum', 'average', 'min', 'max', 'count', 'numbers'] as const) : (['count'] as const);
    this.sheets.popups.menu(this.sum, names.map((name) => ({ label: `${this.say(name)}: ${name === 'count' || name === 'numbers' ? summary[name] : this.written(summary[name], this.sheets.options.locale)}`, checked: name === this.measure, run: () => { this.measure = name; this.drawSum(); } })), { align: 'end' });
  }

  /* ------------------------------------------------------------------ panels */

  private openBorders(anchor: HTMLElement): void {
    const { session, popups } = this.sheets;
    const names = ['all', 'inner', 'horizontal', 'vertical', 'outer', 'left', 'top', 'right', 'bottom', 'none'] as const;
    // Each drawn as the lines it puts.
    const drawing = (name: (typeof names)[number]) => {
      const heavy = { all: 'M4 4h16v16H4zM12 4v16M4 12h16', inner: 'M12 4v16M4 12h16', horizontal: 'M4 12h16', vertical: 'M12 4v16', outer: 'M4 4h16v16H4z', left: 'M4 4v16', top: 'M4 4h16', right: 'M20 4v16', bottom: 'M4 20h16', none: '' }[name];
      const svg = icon('borders');
      svg.querySelector('path')!.setAttribute('opacity', '0.25');
      const line = svg.querySelector('path')!.cloneNode() as SVGPathElement;
      line.setAttribute('d', heavy);
      line.setAttribute('opacity', '1');
      svg.append(line);
      return svg;
    };
    let line = 'thin';
    let color = '#000000';
    const styles = (['thin', 'medium', 'thick', 'dashed', 'double'] as const).map((weight) => el('button', { type: 'button', class: 'nk-sheets-weight', 'aria-label': this.say(`line${weight[0].toUpperCase()}${weight.slice(1)}`), title: this.say(`line${weight[0].toUpperCase()}${weight.slice(1)}`), 'aria-pressed': String(weight === line), 'data-weight': weight, on: { click: () => {
      line = weight;
      for (const one of styles) one.setAttribute('aria-pressed', String(one.dataset.weight === weight));
    } } }, el('i')));
    popups.show(anchor, el(
      'div',
      { role: 'dialog' },
      el('div', { class: 'nk-sheets-borders' }, ...names.map((name) => el('button', { type: 'button', class: 'nk-tool', 'aria-label': this.say(`border${name[0].toUpperCase()}${name.slice(1)}`), title: this.say(`border${name[0].toUpperCase()}${name.slice(1)}`), on: { click: () => session.setBorders(name as Side, `${line} ${color}`) } }, drawing(name)))),
      el('div', { class: 'nk-sheets-weights' }, ...styles, el('input', { type: 'color', value: color, 'aria-label': this.say('ownColor'), on: { input: (event) => (color = event.target.value) } })),
    ), { label: this.say('borders') });
  }

  openList(point: { x: number; y: number }, cell: Cell): void {
    const { session, popups, editable } = this.sheets;
    const rule = session.ruleAt(cell.row, cell.column);
    if (!editable || !rule?.options) return;
    const now = session.shown(cell.row, cell.column);
    popups.menu(point, [...rule.options.map((option) => ({ label: option, checked: option === now, run: () => session.type(option) })), ...(now ? ['-' as const, { label: this.say('clearContent'), run: () => session.clear() }] : [])], { align: 'end' });
  }

  openFilter(point: { x: number; y: number }, column: number): void {
    const { session, popups, editable } = this.sheets;
    const values = session.filterValues(column);
    const hidden = new Set(values.filter(({ shown }) => !shown).map(({ text }) => text));
    const list = el('div', { class: 'nk-sheets-values' });
    const draw = (query = '') => {
      const wanted = values.filter(({ text }) => text.toLowerCase().includes(query.toLowerCase()));
      list.replaceChildren(...wanted.slice(0, 500).map(({ text, count }) => {
        const box = el('input', { type: 'checkbox', on: { change: () => (box.checked ? hidden.delete(text) : hidden.add(text)) } });
        box.checked = !hidden.has(text);
        return el('label', { class: 'nk-editor-menu-item' }, el('span', { class: 'nk-office-label' }, box, el('span', { text: text || this.say('emptyCells') })), el('span', { class: 'nk-office-hint', text: String(count) }));
      }));
    };
    draw();
    const search = el('input', { type: 'search', class: 'nk-editor-field', placeholder: this.say('searchValues'), 'aria-label': this.say('searchValues'), on: { input: () => draw(search.value) } });
    const sort = (up: boolean) => el('button', { type: 'button', class: 'nk-editor-menu-item', text: this.say(up ? 'sortAz' : 'sortZa'), on: { click: () => { popups.close(); session.sort(up, column, session.sheet.filter!.area); } } });
    const all = (on: boolean) => el('button', { type: 'button', class: 'nk-sheets-link', text: this.say(on ? 'all' : 'none'), on: { click: () => { for (const { text } of values) if (on) hidden.delete(text); else hidden.add(text); draw(search.value); } } });
    const panel = el(
      'div',
      { role: 'dialog', class: 'nk-sheets-filter' },
      editable ? sort(true) : null, editable ? sort(false) : null, editable ? el('div', { class: 'nk-office-rule' }) : null,
      el('div', { class: 'nk-sheets-links' }, all(true), all(false)), search, list,
      el('div', { class: 'nk-office-actions' }, el('button', { type: 'button', class: 'nk-editor-btn nk-editor-btn-ghost', text: this.say('cancel'), on: { click: () => popups.close() } }), el('button', { type: 'button', class: 'nk-editor-btn nk-editor-btn-primary', text: this.say('apply'), on: { click: () => { popups.close(); session.setFilter(column, [...hidden]); } } })),
    );
    panel.addEventListener('keydown', (event) => event.key === 'Escape' && popups.close());
    popups.show(point, panel, { align: 'end', label: this.say('filter') });
  }

  private openNote(): void {
    const { session, popups } = this.sheets;
    const { row, column } = session.active;
    const field = el('textarea', { class: 'nk-editor-field', rows: '4', 'aria-label': this.say('note') });
    field.value = session.sheet.cells.get(row * 16384 + column)?.note ?? '';
    popups.dialog(this.say('note'), [field], [{ label: this.say('apply'), run: () => session.setNote(field.value) }]);
  }
  private openSize(axis: 'row' | 'column'): void {
    const { session, popups } = this.sheets;
    const { range } = session;
    const [first, last] = axis === 'row' ? [range.top, range.bottom] : [range.left, range.right];
    const field = el('input', { type: 'number', class: 'nk-editor-field', min: '18', max: '2000', value: String((axis === 'row' ? session.rows : session.columns).size(first)), 'aria-label': this.say('pixels') });
    popups.dialog(this.say(axis === 'row' ? 'rowHeight' : 'columnWidth'), [el('label', { class: 'nk-office-field' }, this.say('pixels'), field)], [{ label: this.say('apply'), run: () => { if (!Number(field.value)) return false; session.resizeLines(axis, Array.from({ length: Math.min(20_000, last - first + 1) }, (_, at) => first + at), Number(field.value)); } }]);
  }
  private openSplit(): void {
    const { session, popups } = this.sheets;
    const field = el('select', { class: 'nk-editor-field', 'aria-label': this.say('separator') }, ...([[',', 'comma'], [';', 'semicolon'], [' ', 'space'], ['.', 'point'], ['|', 'bar']] as const).map(([value, name]) => el('option', { value, text: this.say(name) })));
    popups.dialog(this.say('splitText'), [el('label', { class: 'nk-office-field' }, this.say('separator'), field)], [{ label: this.say('apply'), run: () => session.splitText(field.value) }]);
  }
  private openRule(): void {
    const { session, popups } = this.sheets;
    const { row, column } = session.active;
    const now = session.ruleAt(row, column);
    const field = el('textarea', { class: 'nk-editor-field', rows: '6', 'aria-label': this.say('choices') });
    field.value = (now?.options ?? []).join('\n');
    const read = () => [...new Set(field.value.split('\n').map((line) => line.trim()).filter(Boolean))];
    const shut = popups.dialog(this.say('dropDown'), [
      el('label', { class: 'nk-office-field' }, this.say('choices'), field),
      now ? el('button', { type: 'button', class: 'nk-sheets-link', text: this.say('removeRule'), on: { click: () => { shut(); session.setRule(null); } } }) : null,
    ], [{ label: this.say('apply'), run: () => { const options = read(); if (!options.length) return false; session.setRule({ type: 'list', options }); } }]);
  }

  /** The header and the look of the table the cell picked is in: each choice shows at once. */
  private openTable(anchor?: HTMLElement): void {
    const { sheets, say } = this;
    const { session, popups } = sheets;
    const box = el('div', { role: 'dialog', class: 'nk-sheets-tablelook' });
    const named = (look: string) => say(`table${look[0].toUpperCase()}${look.slice(1)}`);
    const small = (table: SheetTable): HTMLElement => {
      const area = { top: 0, left: 0, bottom: 4, right: 2 };
      return el('span', { class: 'nk-sheets-mini' }, ...Array.from({ length: 15 }, (_, at) => {
        const style = tableStyle({ ...table, area }, Math.floor(at / 3), at % 3) ?? {};
        const cell = el('i', { style: { background: style.fill ?? '', color: style.color ?? '', '--nk-heavy': style.bold ? '1' : '' } });
        for (const [side, line] of Object.entries(style.borders ?? {}) as Array<[Side, string]>) {
          const [weight, color] = line.split(' ');
          cell.style.setProperty(`border-${side}`, `${weight === 'thin' ? 1 : 2}px solid ${color === '#000000' ? 'var(--nk-sheet-ink)' : color}`);
        }
        return cell;
      }));
    };
    const draw = () => {
      const { table, own } = session.tableHere;
      const { area } = table;
      const key = (document.activeElement as HTMLElement | null)?.dataset.key;
      const set = (change: Parameters<typeof session.setTable>[0]) => () => {
        session.setTable(change);
        draw();
      };
      if (area.top === area.bottom) return box.replaceChildren(el('p', { class: 'nk-office-note', text: say('tablePick') }));
      const check = (name: string, label: string, on: boolean, run: () => void) => el('label', {}, el('input', { type: 'checkbox', checked: on, 'data-key': name, on: { change: run } }), el('span', { text: label }));
      const kept = session.sheet.frozen.rows === area.top + 1;
      const filtered = session.sheet.filter !== null;
      box.replaceChildren(
        el('header', {}, el('b', { text: say('tableLook') }), el('span', { text: areaName(area) })),
        el('div', { class: 'nk-sheets-looklist' }, ...TABLE_LOOKS.map((look) => el('button', { type: 'button', class: 'nk-slides-pick', 'data-key': look, 'aria-pressed': String(own && table.look === look), on: { click: set({ look }) } }, small({ ...table, look }), el('span', { text: named(look) })))),
        el('div', { class: 'nk-sheets-lookcolors', role: 'group', 'aria-label': say('color') },
          ...TABLE_COLORS.map((color) => el('button', { type: 'button', 'data-key': color, 'aria-label': color, 'aria-pressed': String(own && table.color === color), style: { background: color }, on: { click: set({ color }) } })),
          el('label', { title: say('ownColor'), 'data-on': own && !TABLE_COLORS.includes(table.color) }, el('input', { type: 'color', value: table.color, 'aria-label': say('ownColor'), 'data-key': 'own', on: { change: (event) => set({ color: event.target.value })() } }))),
        el('div', { class: 'nk-sheets-lookchecks' },
          check('bands', say('tableBands'), table.bands, set({ bands: !table.bands })),
          check('total', say('tableTotal'), table.total, set({ total: !table.total })),
          check('first', say('tableFirst'), table.first, set({ first: !table.first })),
          check('kept', say('tableKeep'), kept, () => { session.freeze(kept ? 0 : area.top + 1, session.sheet.frozen.columns); draw(); }),
          check('filter', say('tableFilter'), filtered, () => { session.toggleFilter(); draw(); })),
        el('button', { type: 'button', class: 'nk-editor-btn nk-editor-btn-ghost', 'data-key': 'remove', disabled: !own, text: say('tableRemove'), on: { click: set(null) } }),
      );
      if (key) box.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)?.focus();
    };
    draw();
    const from = anchor ?? this.toolbar?.querySelector<HTMLElement>(`.nk-tool[aria-label="${CSS.escape(say('tableLook'))}"]`);
    // Its tool folded away, it opens at the other end: the table is seen changing beside it.
    if (from?.offsetParent) popups.show(from, box, { label: say('tableLook') });
    else popups.show(this.toolbar ?? this.head?.element ?? sheets.host, box, { label: say('tableLook'), align: 'end' });
  }
  private openConditions(): void {
    const { session, popups } = this.sheets;
    let list = session.sheet.conditions;
    const looks: Array<{ style?: CellCondition['style']; colors?: string[] }> = [{ style: { fill: '#b7e1cd' } }, { style: { fill: '#fce8b2' } }, { style: { fill: '#f4c7c3' } }, { style: { fill: '#c9daf8' } }, { style: { color: '#cc0000', bold: true } }, { style: { color: '#0b8043', bold: true } }];
    const scales = [['#ffffff', '#57bb8a'], ['#ffffff', '#e67c73'], ['#e67c73', '#ffffff', '#57bb8a'], ['#57bb8a', '#ffd666', '#e67c73']];
    let picked = 0;
    const area = el('input', { type: 'text', class: 'nk-editor-field', value: areaName(session.range), 'aria-label': this.say('area') });
    const when = el('select', { class: 'nk-editor-field', 'aria-label': this.say('when') }, ...(['filled', 'empty', 'contains', 'equal', 'greater', 'less', 'between', 'scale'] as const).map((value) => el('option', { value, text: this.say(`when${value[0].toUpperCase()}${value.slice(1)}`) })));
    when.value = 'greater';
    const value = el('input', { type: 'text', class: 'nk-editor-field', 'aria-label': this.say('value') });
    const and = el('input', { type: 'text', class: 'nk-editor-field', 'aria-label': this.say('valueTo') });
    const choices = el('div', { class: 'nk-sheets-looks' });
    const known = el('div', { class: 'nk-sheets-known' });
    const draw = () => {
      const scale = when.value === 'scale';
      value.hidden = ['filled', 'empty', 'scale'].includes(when.value);
      and.hidden = when.value !== 'between';
      choices.replaceChildren(...(scale ? scales : looks).map((look, at) => el('button', { type: 'button', class: 'nk-sheets-lookone', 'aria-pressed': String(at === picked), style: Array.isArray(look) ? { background: `linear-gradient(90deg, ${look.join(', ')})` } : { background: look.style?.fill ?? '', color: look.style?.color ?? '', 'font-weight': look.style?.bold ? '700' : '' }, text: Array.isArray(look) ? '' : '123', 'aria-label': `${this.say('look')} ${at + 1}`, on: { click: () => { picked = at; draw(); } } })));
      known.replaceChildren(...list.map((condition, at) => el('div', { class: 'nk-sheets-knownone' }, el('span', { style: { background: condition.colors ? `linear-gradient(90deg, ${condition.colors.join(', ')})` : (condition.style?.fill ?? ''), color: condition.style?.color ?? '' }, text: areaName(condition.area) }), el('small', { text: `${this.say(`when${condition.when[0].toUpperCase()}${condition.when.slice(1)}`)} ${condition.value ?? ''}${condition.and ? ` – ${condition.and}` : ''}` }), el('button', { type: 'button', class: 'nk-tool', 'aria-label': this.say('removeRule'), on: { click: () => { list = list.filter((_, other) => other !== at); session.setConditions(list); draw(); } } }, icon('close')))));
    };
    when.addEventListener('change', () => { picked = 0; draw(); });
    draw();
    popups.dialog(this.say('conditions'), [known, el('label', { class: 'nk-office-field' }, this.say('area'), area), el('div', { class: 'nk-office-field' }, this.say('when'), when, value, and), choices], [{ label: this.say('add'), run: () => {
      const place = parseArea(area.value.trim());
      const { rows, columns } = session.sheet;
      if (!place || place.top >= rows || place.left >= columns) return false;
      if (!value.hidden && !value.value.trim()) return false;
      const scale = when.value === 'scale';
      session.setConditions([...list, { area: { ...place, bottom: Math.min(place.bottom, rows - 1), right: Math.min(place.right, columns - 1) }, when: when.value as CellCondition['when'], ...(value.hidden ? {} : { value: value.value }), ...(and.hidden ? {} : { and: and.value }), ...(scale ? { colors: scales[picked] } : looks[picked]) }]);
    } }]);
  }

  /* ------------------------------------------------------------------ the search */

  openFind(replace: boolean): void {
    const { sheets, say, searched } = this;
    const { editable } = sheets;
    const count = el('span', { class: 'nk-find-count', 'aria-live': 'polite' });
    const run = (first = true) => {
      sheets.found = sheets.session.find(searched.query, searched);
      if (first) searched.at = Math.max(0, sheets.found.findIndex(({ row, column }) => row > sheets.session.active.row || (row === sheets.session.active.row && column >= sheets.session.active.column)));
      searched.at = Math.min(searched.at, Math.max(0, sheets.found.length - 1));
      count.textContent = searched.query ? (sheets.found.length ? `${searched.at + 1} / ${sheets.found.length}` : say('nothingFound')) : '';
      if (sheets.found[searched.at]) show();
      else sheets.refresh();
    };
    const show = () => {
      const cell = sheets.found[searched.at];
      if (!cell) return;
      sheets.session.selectCell(cell);
      sheets.reveal();
      count.textContent = `${searched.at + 1} / ${sheets.found.length}`;
    };
    const go = (by: number) => {
      if (!sheets.found.length) return;
      searched.at = (searched.at + by + sheets.found.length) % sheets.found.length;
      show();
    };
    const query = el('input', { type: 'text', value: searched.query, placeholder: say('find'), 'aria-label': say('find'), autocomplete: 'off', spellcheck: 'false', on: { input: () => { searched.query = query.value; run(); } } });
    const by = el('input', { type: 'text', value: searched.by, placeholder: say('replaceWith'), 'aria-label': say('replaceWith'), autocomplete: 'off', spellcheck: 'false', on: { input: () => (searched.by = by.value) } });
    const option = (name: 'exact' | 'formulas') => {
      const box = el('input', { type: 'checkbox', on: { change: () => { searched[name] = box.checked; run(); } } });
      box.checked = searched[name];
      return el('label', {}, box, say(name));
    };
    const change = (all: boolean) => {
      const cells = all ? sheets.found : sheets.found.slice(searched.at, searched.at + 1);
      const changed = sheets.session.replace(cells, searched.query, searched.by, searched.exact);
      if (all) this.tell(say('replaced', { count: changed }));
      run(false);
    };
    const button = (label: string, act: () => void) => el('button', { type: 'button', class: 'nk-editor-btn nk-editor-btn-ghost', text: label, on: { click: act } });
    this.search.replaceChildren(
      el('div', { class: 'nk-find-row' }, el('label', { class: 'nk-find-field' }, icon('search'), query, count), toolButton('up', say('previous'), () => go(-1)), toolButton('down', say('next'), () => go(1)), toolButton('close', say('close'), () => this.closeFind(true))),
      ...(replace && editable ? [el('div', { class: 'nk-find-row' }, el('label', { class: 'nk-find-field' }, icon('replace'), by), button(say('replace'), () => change(false)), button(say('replaceAll'), () => change(true)))] : []),
      el('div', { class: 'nk-find-options' }, option('exact'), option('formulas')),
    );
    this.search.onkeydown = (event) => {
      event.stopPropagation();
      if (event.key === 'Escape') this.closeFind(true);
      if (event.key === 'Enter' && (event.target as HTMLElement).tagName === 'INPUT') {
        event.preventDefault();
        if (event.target === by) change(false);
        else go(event.shiftKey ? -1 : 1);
      }
    };
    this.search.hidden = false;
    query.focus();
    query.select();
    if (searched.query) run();
  }
  closeFind(focus = false): void {
    if (this.search.hidden) return;
    this.search.hidden = true;
    this.sheets.found = [];
    this.sheets.refresh();
    if (focus) this.sheets.focus();
  }

  /* ------------------------------------------------------------------ files */

  private get fileName(): string {
    return `${this.sheets.title ?? this.say('title')} - ${this.sheets.session.sheet.name}`.replace(/[\\/:*?"<>|]+/g, '-');
  }
  private async importCsv(): Promise<void> {
    const file = await pickFile('.csv,.tsv,.txt,text/csv', 'text');
    if (!file) return;
    const { session } = this.sheets;
    session.addSheet(file.name.replace(/\.\w+$/, '').slice(0, 100) || this.sheetName());
    session.pasteCells(readRows(file.content, separatorOf(file.content)).map((row) => row.map((text) => ({ text }))));
    session.selectCell({ row: 0, column: 0 });
  }
  csv(): string {
    const { session } = this.sheets;
    const { sheet } = session;
    let [bottom, right] = [0, 0];
    for (const key of sheet.cells.keys()) [bottom, right] = [Math.max(bottom, Math.floor(key / 16384)), Math.max(right, key % 16384)];
    // Where a comma parts the decimals, a semicolon parts the cells.
    const separator = /,/.test(display(1.5, '0.0', this.sheets.options.locale)) ? ';' : ',';
    return writeRows(session.taken({ top: 0, left: 0, bottom, right }).rows, separator);
  }
  private exportCsv(): void {
    // The mark at the start tells spreadsheets the accents are UTF-8.
    download(`${this.fileName}.csv`, `\ufeff${this.csv()}`, 'text/csv;charset=utf-8');
  }
  private async print(): Promise<void> {
    const { session } = this.sheets;
    let [bottom, right] = [0, 0];
    for (const key of session.sheet.cells.keys()) [bottom, right] = [Math.max(bottom, Math.floor(key / 16384)), Math.max(right, key % 16384)];
    const frame = el('iframe', { style: { position: 'fixed', width: '0', height: '0', border: '0', left: '-9999px' }, 'aria-hidden': 'true' });
    document.body.append(frame);
    const page = frame.contentDocument!;
    page.title = this.fileName;
    // With the fonts of this one, on white.
    await copyStyles(page);
    page.documentElement.classList.remove('dark');
    page.head.append(Object.assign(page.createElement('style'), { textContent: `body{font:10pt ${pageFont()};font-variant-numeric:tabular-nums;margin:0;color:#000;background:#fff}table{border-collapse:collapse}td{border:1px solid #ddd;padding:2px 5px;white-space:pre-wrap;vertical-align:bottom}@page{margin:12mm}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}` }));
    page.body.innerHTML = writeTable(session.taken({ top: 0, left: 0, bottom, right }).cells);
    // Laid out, it asks for its fonts.
    void page.body.offsetHeight;
    await page.fonts?.ready;
    frame.contentWindow!.onafterprint = () => frame.remove();
    frame.contentWindow!.focus();
    frame.contentWindow!.print();
  }
}
