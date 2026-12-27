/** The ready-made workbooks: what they hold is there to be written over, their formulas work. Read by the spreadsheet like any other value. */

import { speak } from './words';

type Given = Record<string, unknown>;
export interface Workbook {
  id: string;
  name: string;
  text: string;
  value: { sheets: Given[] };
}

const letter = (column: number): string => String.fromCharCode(65 + column);
/** Rows from a cell on, each column with its look; the first may be a header, which has only its side. */
function rows(from: string, lines: unknown[][], looks: Array<Given | null> = [], header = true): Given {
  const [column, row] = [from.charCodeAt(0) - 65, Number(from.slice(1))];
  const cells: Given = {};
  lines.forEach((line, down) => line.forEach((value, across) => {
    const style = down || !header ? looks[across] : looks[across]?.align ? { align: looks[across]!.align } : null;
    if (value === null && !style) return;
    cells[`${letter(column + across)}${row + down}`] = { ...(typeof value === 'string' && value.startsWith('=') ? { formula: value } : value === null ? {} : { value }), ...(style ? { style } : {}) };
  }));
  return cells;
}
const cell = (value: unknown, style: Given = {}): Given => ({ ...(typeof value === 'string' && value.startsWith('=') ? { formula: value } : { value }), style });
const heading = (text: string): Given => cell(text, { bold: true, size: 18 });
const quiet = (text: unknown, more: Given = {}): Given => cell(text, { color: '#6b7280', ...more });
const table = (area: string, look: string, color: string, more: Given = {}): Given => ({ area, look, color, bands: true, total: false, first: false, ...more });
/** A sentence of a sheet: the words a cell may take, each with its shade. */
const shades = (area: string, words: Array<[string, string]>): Given[] => words.map(([value, fill]) => ({ area, when: 'equal', value, style: { fill, color: '#1f2937' } }));
const GREEN = '#bbf7d0';
const AMBER = '#fde68a';
const RED = '#fecaca';
const BLUE = '#bfdbfe';
const GRAY = '#e5e7eb';

export function books(language: string, currency = '$', now = new Date()): Workbook[] {
  const _ = speak(language);
  const english = language.startsWith('en');
  const money = english ? `"${currency}"#,##0.00` : `#,##0.00 "${currency}"`;
  const round = english ? `"${currency}"#,##0` : `#,##0 "${currency}"`;
  const day = /^en(-US)?$/.test(language) ? 'm/d/yyyy' : 'dd/mm/yyyy';
  /** The days a sheet speaks of are around the one it is made. */
  const today = Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(1899, 11, 30)) / 86_400_000);
  const monday = today - ((now.getDay() + 6) % 7);
  const first = today - now.getDate() + 1;
  const price: Given = { format: money };
  const date: Given = { format: day, align: 'left' };
  const percent: Given = { format: '0%' };
  const center: Given = { align: 'center' };

  const kinds = [_('Rent', 'Loyer'), _('Food', 'Courses'), _('Transport', 'Transport'), _('Leisure', 'Loisirs'), _('Health', 'Sant\u00e9'), _('Savings', '\u00c9pargne')];
  const planned = [950, 480, 160, 200, 80, 300];
  const [spending, plan] = [_('Spending', 'D\u00e9penses'), _('Budget', 'Budget')];
  const moves: Array<[number, string, number, number]> = [
    [0, _('Rent of the month', 'Loyer du mois'), 0, 950], [1, _('Market', 'March\u00e9'), 1, 64.2], [2, _('Train pass', 'Abonnement train'), 2, 86.4], [4, _('Cinema', 'Cin\u00e9ma'), 3, 23], [6, _('Supermarket', 'Supermarch\u00e9'), 1, 112.75],
    [8, _('Pharmacy', 'Pharmacie'), 4, 18.9], [10, _('To the savings account', 'Vers le livret'), 5, 300], [12, _('Fuel', 'Carburant'), 2, 58.3], [15, _('Restaurant', 'Restaurant'), 3, 47.5], [17, _('Supermarket', 'Supermarch\u00e9'), 1, 96.1],
  ];
  const states = [_('To do', '\u00c0 faire'), _('In progress', 'En cours'), _('Done', 'Termin\u00e9'), _('Blocked', 'Bloqu\u00e9')];
  const weights = [_('High', 'Haute'), _('Medium', 'Moyenne'), _('Low', 'Basse')];
  const week = [_('Monday', 'Lundi'), _('Tuesday', 'Mardi'), _('Wednesday', 'Mercredi'), _('Thursday', 'Jeudi'), _('Friday', 'Vendredi')];
  const costs = [_('Travel', 'Transport'), _('Meal', 'Repas'), _('Hotel', 'H\u00f4tel'), _('Supplies', 'Fournitures')];
  const stages = [_('Contact', 'Contact'), _('Meeting', 'Rendez-vous'), _('Quote', 'Devis'), _('Won', 'Gagn\u00e9'), _('Lost', 'Perdu')];

  return [
    {
      id: 'budget', name: _('Monthly budget', 'Budget mensuel'), text: _('What was planned, what was spent, what is left', 'Ce qui \u00e9tait pr\u00e9vu, d\u00e9pens\u00e9, et ce qui reste'),
      value: { sheets: [
        {
          name: plan, widths: { A: 170, B: 110, C: 110, D: 110, E: 90 }, heights: { 1: 34 },
          cells: {
            A1: heading(_('Monthly budget', 'Budget mensuel')), A2: quiet(_('The amounts spent come from the other sheet.', 'Les d\u00e9penses viennent de l\u2019autre feuille.')),
            A4: cell(_('Income', 'Revenus'), { bold: true }), B4: cell(2450, { ...price, fill: '#fef9c3', color: '#1f2937' }), D4: cell(_('Left', 'Reste'), { bold: true, align: 'right' }), E4: cell('=B4-C13', { bold: true, format: round }),
            ...rows('A6', [
              [_('Category', 'Cat\u00e9gorie'), _('Planned', 'Pr\u00e9vu'), _('Spent', 'D\u00e9pens\u00e9'), _('Left', 'Reste'), _('Used', 'Utilis\u00e9')],
              ...kinds.map((kind, at) => [kind, planned[at], `=SUMIF('${spending}'!C$4:C$200,A${at + 7},'${spending}'!D$4:D$200)`, `=B${at + 7}-C${at + 7}`, `=IF(B${at + 7}=0,0,C${at + 7}/B${at + 7})`]),
              [_('Total', 'Total'), '=SUM(B7:B12)', '=SUM(C7:C12)', '=SUM(D7:D12)', '=IF(B13=0,0,C13/B13)'],
            ], [{ align: 'left' }, { ...price, align: 'right' }, { ...price, align: 'right' }, { ...price, align: 'right' }, { ...percent, align: 'right' }]),
          },
          tables: [table('A6:E13', 'solid', '#2563eb', { total: true })],
          conditions: [{ area: 'D7:D12', when: 'less', value: '0', style: { color: '#dc2626', bold: true } }, { area: 'E7:E12', when: 'scale', colors: ['#dbeafe', '#60a5fa'] }],
        },
        {
          name: spending, widths: { A: 110, B: 220, C: 130, D: 110 }, heights: { 1: 34 }, frozen: { rows: 3 },
          cells: { A1: heading(spending), ...rows('A3', [[_('Date', 'Date'), _('What', 'Quoi'), _('Category', 'Cat\u00e9gorie'), _('Amount', 'Montant')], ...moves.map(([after, what, kind, amount]) => [first + after, what, kinds[kind], amount])], [date, null, null, { ...price, align: 'right' }]) },
          rules: [{ area: 'C4:C13', type: 'list', options: kinds }],
          tables: [table('A3:D13', 'soft', '#2563eb')],
        },
      ] },
    },
    {
      id: 'tasks', name: _('Task list', 'Suivi de t\u00e2ches'), text: _('Who does what, for when, and how far it is', 'Qui fait quoi, pour quand, et o\u00f9 on en est'),
      value: { sheets: [{
        name: _('Tasks', 'T\u00e2ches'), widths: { A: 50, B: 250, C: 100, D: 110, E: 100, F: 110 }, heights: { 1: 34 }, frozen: { rows: 5 },
        cells: {
          A1: heading(_('Tasks', 'T\u00e2ches')), A3: cell('=COUNTIF(A6:A200,TRUE)/MAX(1,COUNTA(B6:B200))', { ...percent, bold: true, align: 'left' }), B3: quiet(_('done', 'termin\u00e9')),
          ...rows('A5', [
            [_('OK', 'OK'), _('Task', 'T\u00e2che'), _('Owner', 'Qui'), _('Status', '\u00c9tat'), _('Priority', 'Priorit\u00e9'), _('Due', 'Pour le')],
            [true, _('Choose the date', 'Choisir la date'), 'Nora', states[2], weights[0], monday], [true, _('Book the room', 'R\u00e9server la salle'), 'Sam', states[2], weights[1], monday + 2], [false, _('Write the invitation', '\u00c9crire l\u2019invitation'), 'Lena', states[1], weights[0], monday + 4],
            [false, _('Ask for three quotes', 'Demander trois devis'), 'Sam', states[1], weights[1], monday + 7], [false, _('Order the badges', 'Commander les badges'), 'Iris', states[3], weights[2], monday + 9], [false, _('Prepare the slides', 'Pr\u00e9parer les diapositives'), 'Nora', states[0], weights[0], monday + 11],
            [false, _('Test the projector', 'Tester le projecteur'), 'Iris', states[0], weights[2], monday + 14], [false, _('Send the thanks', 'Envoyer les remerciements'), 'Lena', states[0], weights[2], monday + 18],
          ], [center, null, null, null, null, date]),
        },
        rules: [{ area: 'A6:A13', type: 'checkbox' }, { area: 'D6:D13', type: 'list', options: states }, { area: 'E6:E13', type: 'list', options: weights }],
        conditions: [...shades('D6:D13', [[states[2], GREEN], [states[1], BLUE], [states[3], RED]]), { area: 'E6:E13', when: 'equal', value: weights[0], style: { color: '#dc2626', bold: true } }],
        tables: [table('A5:F13', 'band', '#0d9488')], filter: { area: 'A5:F13' },
      }] },
    },
    {
      id: 'invoice', name: _('Invoice', 'Facture'), text: _('Lines, tax and total worked out', 'Lignes, taxe et total calcul\u00e9s'),
      value: { sheets: [{
        name: _('Invoice', 'Facture'), widths: { A: 280, B: 80, C: 120, D: 130 }, heights: { 1: 36 },
        cells: {
          A1: cell(_('Your company', 'Votre entreprise'), { bold: true, size: 18 }), D1: cell(_('INVOICE', 'FACTURE'), { bold: true, size: 14, align: 'right', color: '#475569' }),
          A2: quiet(_('Address, postcode, town', 'Adresse, code postal, ville')), D2: quiet(_('No. 2027-001', 'N\u00b0 2027-001'), { align: 'right' }), A3: quiet('contact@example.com'), D3: quiet(today, { format: day, align: 'right' }),
          A5: cell(_('Billed to', 'Factur\u00e9 \u00e0'), { bold: true }), C5: cell(_('To pay by', '\u00c0 payer avant le'), { bold: true, align: 'right' }), D5: cell(today + 30, { format: day, align: 'right' }), A6: cell(_('Name of the customer', 'Nom du client')), A7: quiet(_('Address of the customer', 'Adresse du client')),
          ...rows('A9', [
            [_('Description', 'Description'), _('Qty', 'Qt\u00e9'), _('Unit price', 'Prix unitaire'), _('Amount', 'Montant')],
            ...([[_('Design, by the day', 'Conception, \u00e0 la journ\u00e9e'), 4, 480], [_('Development, by the day', 'D\u00e9veloppement, \u00e0 la journ\u00e9e'), 7, 520], [_('Training, half a day', 'Formation, demi-journ\u00e9e'), 1, 350], [null, null, null], [null, null, null]] as unknown[][]).map(([what, count, unit], at) => [what, count, unit, `=IF(B${at + 10}="","",B${at + 10}*C${at + 10})`]),
          ], [{ align: 'left' }, center, { ...price, align: 'right' }, { ...price, align: 'right' }]),
          C16: cell(_('Subtotal', 'Sous-total'), { align: 'right' }), D16: cell('=SUM(D10:D14)', price), B17: cell(0.2, { ...percent, align: 'right', fill: '#fef9c3', color: '#1f2937' }), C17: cell(_('Tax', 'TVA'), { align: 'right' }), D17: cell('=D16*B17', price),
          C18: cell(_('Total', 'Total'), { bold: true, size: 12, align: 'right', borders: { top: 'medium #475569' } }), D18: cell('=D16+D17', { ...price, bold: true, size: 12, borders: { top: 'medium #475569' } }),
          A20: quiet(_('Thank you. By transfer, with the number of the invoice.', 'Merci. Par virement, en rappelant le num\u00e9ro de la facture.')),
        },
        tables: [table('A9:D14', 'line', '#475569', { bands: false })],
      }] },
    },
    {
      id: 'planning', name: _('Week', 'Planning de la semaine'), text: _('One column a day, one row an hour', 'Une colonne par jour, une ligne par heure'),
      value: { sheets: [{
        name: _('Week', 'Semaine'), widths: { A: 70, B: 130, C: 130, D: 130, E: 130, F: 130 }, heights: { 1: 34 }, frozen: { rows: 4, columns: 1 },
        cells: {
          A1: heading(_('Week of', 'Semaine du')), C1: cell(monday, { bold: true, size: 18, format: day, align: 'left' }), A2: quiet(_('Change this date: the days follow.', 'Changez cette date : les jours suivent.')),
          ...rows('B3', [['=C1', '=C1+1', '=C1+2', '=C1+3', '=C1+4']], Array(5).fill({ format: day, align: 'center', color: '#6b7280' }), false), ...rows('A4', [[_('Hour', 'Heure'), ...week]], Array(6).fill(center)),
          ...rows('A5', Array.from({ length: 10 }, (_none, at) => [(8 + at) / 24]), [{ format: 'h:mm', align: 'center' }], false),
          ...Object.fromEntries(([['B6', _('Team meeting', 'R\u00e9union d\u2019\u00e9quipe'), BLUE], ['C6', _('Workshop', 'Atelier'), AMBER], ['C7', _('Workshop', 'Atelier'), AMBER], ['E6', _('Customer call', 'Appel client'), GREEN], ['D7', _('Writing', 'R\u00e9daction'), GRAY], ['D8', _('Writing', 'R\u00e9daction'), GRAY], ['B11', _('Interview', 'Entretien'), RED], ['F7', _('Review', 'Revue'), BLUE], ['E12', _('Training', 'Formation'), AMBER], ['E13', _('Training', 'Formation'), AMBER], ['C12', _('Customer call', 'Appel client'), GREEN], ['F11', _('Week in review', 'Bilan de la semaine'), BLUE]] as string[][]).map(([place, says, fill]) => [place, cell(says, { fill, color: '#1f2937', align: 'center' })])),
        },
        tables: [table('A4:F14', 'grid', '#7c3aed', { bands: false, first: true })],
      }] },
    },
    {
      id: 'expenses', name: _('Expense claim', 'Note de frais'), text: _('Each receipt, and the sum of each kind', 'Chaque re\u00e7u, et la somme par type'),
      value: { sheets: [{
        name: _('Expenses', 'Frais'), widths: { A: 100, B: 210, C: 110, D: 100, E: 70, F: 30, G: 120, H: 110 }, heights: { 1: 34 },
        cells: {
          A1: heading(_('Expense claim', 'Note de frais')), A2: quiet(_('Name, month', 'Nom, mois')),
          ...rows('A4', [
            [_('Date', 'Date'), _('What', 'Quoi'), _('Kind', 'Type'), _('Amount', 'Montant'), _('Receipt', 'Re\u00e7u')],
            [monday - 6, _('Train, return', 'Train, aller-retour'), costs[0], 124, true], [monday - 6, _('Lunch with a customer', 'D\u00e9jeuner avec un client'), costs[1], 46.8, true], [monday - 5, _('One night', 'Une nuit'), costs[2], 98, true], [monday - 5, _('Taxi', 'Taxi'), costs[0], 27.5, false], [monday - 3, _('Notebooks', 'Carnets'), costs[3], 18.9, true], [monday - 2, _('Dinner', 'D\u00eener'), costs[1], 32.4, false],
            [_('Total', 'Total'), null, null, '=SUM(D5:D10)', null],
          ], [date, null, null, { ...price, align: 'right' }, center]),
          ...rows('G4', [[_('Kind', 'Type'), _('Sum', 'Somme')], ...costs.map((kind, at) => [kind, `=SUMIF(C$5:C$10,G${at + 5},D$5:D$10)`])], [null, { ...price, align: 'right' }]),
        },
        rules: [{ area: 'C5:C10', type: 'list', options: costs }, { area: 'E5:E10', type: 'checkbox' }],
        tables: [table('A4:E11', 'soft', '#16a34a', { total: true }), table('G4:H8', 'line', '#16a34a', { bands: false })],
      }] },
    },
    {
      id: 'stock', name: _('Stock', 'Stock'), text: _('What there is, what it is worth, what to order', 'Ce qu\u2019il y a, sa valeur, ce qu\u2019il faut commander'),
      value: { sheets: [{
        name: _('Stock', 'Stock'), widths: { A: 80, B: 190, C: 90, D: 90, E: 100, F: 110, G: 120 }, heights: { 1: 34 }, frozen: { rows: 4 },
        cells: {
          A1: heading(_('Stock', 'Stock')), A2: cell('=COUNTIF(G5:G12,"' + _('To order', '\u00c0 commander') + '")', { bold: true, align: 'left' }), B2: quiet(_('to order', '\u00e0 commander')),
          ...rows('A4', [
            [_('Ref.', 'R\u00e9f.'), _('Product', 'Produit'), _('In stock', 'En stock'), _('Least', 'Minimum'), _('Unit cost', 'Co\u00fbt'), _('Value', 'Valeur'), _('Status', '\u00c9tat')],
            ...([['A-101', _('Desk', 'Bureau'), 14, 5, 189], ['A-102', _('Chair', 'Chaise'), 3, 10, 79], ['A-110', _('Lamp', 'Lampe'), 42, 15, 24.5], ['B-201', _('Shelf', '\u00c9tag\u00e8re'), 9, 6, 58], ['B-204', _('Drawer unit', 'Caisson'), 2, 4, 96], ['C-301', _('Cable, 2 m', 'C\u00e2ble, 2 m'), 120, 50, 3.2], ['C-305', _('Power strip', 'Multiprise'), 18, 20, 11.9]] as unknown[][]).map((line, at) => [...line, `=C${at + 5}*E${at + 5}`, `=IF(C${at + 5}<D${at + 5},"${_('To order', '\u00c0 commander')}","OK")`]),
            [_('Total', 'Total'), null, '=SUM(C5:C11)', null, null, '=SUM(F5:F11)', null],
          ], [null, null, { align: 'right' }, { align: 'right' }, { ...price, align: 'right' }, { ...price, align: 'right' }, center]),
        },
        conditions: shades('G5:G11', [[_('To order', '\u00c0 commander'), RED], ['OK', GREEN]]),
        tables: [table('A4:G12', 'ink', '#d97706', { total: true })],
      }] },
    },
    {
      id: 'sales', name: _('Sales in progress', 'Suivi des ventes'), text: _('Each customer, the stage and what to expect', 'Chaque client, son \u00e9tape et ce qu\u2019on peut attendre'),
      value: { sheets: [{
        name: _('Sales', 'Ventes'), widths: { A: 160, B: 110, C: 120, D: 110, E: 80, F: 120, G: 30, H: 120, I: 60, J: 110 }, heights: { 1: 34 }, frozen: { rows: 3 },
        cells: {
          A1: heading(_('Sales in progress', 'Ventes en cours')),
          ...rows('A3', [
            [_('Customer', 'Client'), _('Contact', 'Contact'), _('Stage', '\u00c9tape'), _('Amount', 'Montant'), _('Chance', 'Chance'), _('Expected', 'Attendu')],
            ...([[_('North Bakery', 'Boulangerie du Nord'), 'Nora', 3, 4200, 1], [_('Blue Garage', 'Garage bleu'), 'Sam', 2, 8900, 0.6], [_('Lakeside Hotel', 'H\u00f4tel du lac'), 'Lena', 1, 15600, 0.3], [_('Green Clinic', 'Clinique verte'), 'Iris', 2, 6400, 0.5], [_('City Library', 'Biblioth\u00e8que'), 'Sam', 0, 3100, 0.1], [_('Sun Travel', 'Voyages Soleil'), 'Nora', 4, 5200, 0]] as Array<[string, string, number, number, number]>).map(([who, contact, stage, amount, chance], at) => [who, contact, stages[stage], amount, chance, `=D${at + 4}*E${at + 4}`]),
            [_('Total', 'Total'), null, null, '=SUM(D4:D9)', null, '=SUM(F4:F9)'],
          ], [null, null, null, { format: round, align: 'right' }, { ...percent, align: 'right' }, { format: round, align: 'right' }]),
          ...rows('H3', [[_('Stage', '\u00c9tape'), _('Nb', 'Nb'), _('Amount', 'Montant')], ...stages.map((stage, at) => [stage, `=COUNTIF(C$4:C$9,H${at + 4})`, `=SUMIF(C$4:C$9,H${at + 4},D$4:D$9)`])], [null, center, { format: round, align: 'right' }]),
        },
        rules: [{ area: 'C4:C9', type: 'list', options: stages }],
        conditions: shades('C4:C9', [[stages[3], GREEN], [stages[4], RED], [stages[2], AMBER], [stages[1], BLUE], [stages[0], GRAY]]),
        tables: [table('A3:F10', 'solid', '#7c3aed', { total: true }), table('H3:J8', 'soft', '#7c3aed')], filter: { area: 'A3:F9' },
      }] },
    },
    {
      id: 'timesheet', name: _('Timesheet', 'Feuille d\u2019heures'), text: _('Start, end and break: the hours add up', 'D\u00e9but, fin, pause : les heures s\u2019additionnent'),
      value: { sheets: [{
        name: _('Hours', 'Heures'), widths: { A: 110, B: 110, C: 80, D: 80, E: 80, F: 90, G: 200 }, heights: { 1: 34 },
        cells: {
          A1: heading(_('Timesheet', 'Feuille d\u2019heures')), A2: quiet(_('Week of', 'Semaine du')), B2: cell(monday, { format: day, align: 'left', bold: true }), F2: cell(35, { align: 'right', fill: '#fef9c3', color: '#1f2937' }), G2: quiet(_('hours to do', 'heures \u00e0 faire')),
          ...rows('A4', [
            [_('Day', 'Jour'), _('Date', 'Date'), _('Start', 'D\u00e9but'), _('End', 'Fin'), _('Break', 'Pause'), _('Hours', 'Heures'), _('Note', 'Note')],
            ...([[9, 17.5, 1, null], [8.5, 17, 1, null], [9, 18, 1.25, _('Workshop', 'Atelier')], [9, 17, 1, null], [8.5, 15.5, 0.75, _('Left early', 'D\u00e9part avanc\u00e9')]] as Array<[number, number, number, string | null]>).map(([from, to, pause, note], at) => [week[at], `=B$2+${at}`, from / 24, to / 24, pause / 24, `=(D${at + 5}-C${at + 5}-E${at + 5})*24`, note]),
            [_('Total', 'Total'), null, null, null, '=SUM(E5:E9)', '=SUM(F5:F9)', '=IF(F10>=F2,"+","")&TEXT(F10-F2,"0.00")'],
          ], [null, date, { format: 'h:mm', align: 'center' }, { format: 'h:mm', align: 'center' }, { format: 'h:mm', align: 'center' }, { format: '0.00', align: 'right' }, null]),
        },
        tables: [table('A4:G10', 'soft', '#d97706', { total: true, first: true })],
      }] },
    },
  ];
}
