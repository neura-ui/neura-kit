/** The ready-made decks: what a slide says is there to be written over. Read by the slides like any other value. */

import { type Say, speak } from './words';

type Given = Record<string, unknown>;
export interface Deck {
  id: string;
  name: string;
  text: string;
  value: { theme: string; slides: Given[] };
}

type Look = Given;
const written = (text: unknown, x: number, y: number, width: number, height: number, look: Look = {}, more: Given = {}): Given => ({ type: 'text', x, y, width, height, text, look: { size: 24, ...look }, ...more });
const shape = (name: string, x: number, y: number, width: number, height: number, fill: string, more: Given = {}): Given => ({ type: 'shape', shape: name, x, y, width, height, fill, ...more });
const card = (x: number, y: number, width: number, height: number, fill = 'surface'): Given => shape('rounded', x, y, width, height, fill, { radius: 20 });
const line = (x: number, y: number, width: number, height: number, stroke = 'accent', more: Given = {}): Given => ({ type: 'line', x, y, width, height, stroke, weight: 3, ...more });
/** A dot with a sign in it: a number, a letter. */
const badge = (sign: string, x: number, y: number, fill = 'accent', size = 56): Given => shape('ellipse', x, y, size, size, fill, { text: sign, look: { size: Math.round(size * 0.43), bold: true }, align: 'center', valign: 'middle' });
const title = (text: string): Given => ({ type: 'text', role: 'title', x: 80, y: 52, width: 1120, height: 90, text, look: { size: 44, bold: true }, valign: 'middle', leading: 1.15 });
const table = (cells: string[][], y: number, height: number, more: Given = {}): Given => ({ type: 'table', x: 80, y, width: 1120, height, cells, header: true, look: { size: 21 }, valign: 'middle', ...more });

/** Three figures side by side, each over what it counts. */
const figures = (list: Array<[string, string, string?]>, y = 200, height = 300): Given[] => {
  const width = (1120 - 32 * (list.length - 1)) / list.length;
  return list.flatMap(([figure, says, color = 'accent'], at) => {
    const x = 80 + at * (width + 32);
    return [card(x, y, width, height), written(figure, x + 32, y + 40, width - 64, 110, { size: 76, bold: true, color }, { valign: 'bottom', leading: 1 }), written(says, x + 32, y + 168, width - 64, height - 190, { size: 23, color: 'muted' }, { valign: 'top' })];
  });
};
/** Cards with a sign, a name and a few words. */
const cards = (list: Array<[string, string, string]>, y = 190, height = 400): Given[] => {
  const width = (1120 - 32 * (list.length - 1)) / list.length;
  const colors = ['accent', 'second', 'third', 'accent'];
  return list.flatMap(([sign, name, says], at) => {
    const x = 80 + at * (width + 32);
    return [card(x, y, width, height), badge(sign, x + 32, y + 32, colors[at % 4]), written(name, x + 32, y + 112, width - 64, 44, { size: 27, bold: true }, { valign: 'middle' }), written(says, x + 32, y + 166, width - 64, height - 190, { size: 22, color: 'muted' }, { valign: 'top', leading: 1.4 })];
  });
};
/** Bars, the tallest as high as it may be. */
const bars = (list: Array<[string, number]>, unit = '', x = 80, width = 1120, y = 190, height = 390): Given[] => {
  const most = Math.max(...list.map(([, value]) => value));
  const step = width / list.length;
  const thick = Math.min(130, step * 0.62);
  return [
    line(x, y + height, width, 0, 'muted', { weight: 2 }),
    ...list.flatMap(([name, value], at) => {
      const tall = Math.max(12, ((height - 44) * value) / most);
      const left = x + at * step + (step - thick) / 2;
      return [
        shape('rounded', left, y + height - tall, thick, tall, at === list.length - 1 ? 'accent' : 'second', { radius: 10, ...(at === list.length - 1 ? {} : { opacity: 0.55 }) }),
        written(`${value}${unit}`, left - 30, y + height - tall - 42, thick + 60, 36, { size: 22, bold: true }, { align: 'center', valign: 'bottom' }),
        written(name, left - 40, y + height + 12, thick + 80, 34, { size: 20, color: 'muted' }, { align: 'center' }),
      ];
    }),
  ];
};
/** Steps on a line, one after the other. */
const steps = (list: Array<[string, string, string]>, y = 300): Given[] => {
  const step = 1120 / list.length;
  return [
    line(80, y + 28, 1120, 0, 'accent', { weight: 4, opacity: 0.35 }),
    ...list.flatMap(([when, name, says], at) => {
      const x = 80 + at * step;
      return [
        written(when, x, y - 56, step - 24, 40, { size: 21, bold: true, color: 'accent' }, { valign: 'bottom' }),
        badge(String(at + 1), x, y),
        written(name, x, y + 80, step - 24, 40, { size: 25, bold: true }),
        written(says, x, y + 126, step - 28, 170, { size: 20, color: 'muted' }, { leading: 1.4 }),
      ];
    }),
  ];
};
/** Lines with a number, one under the other. */
const rows = (list: string[]): Given[] => {
  const height = 120;
  return list.flatMap((says, at) => {
    const y = 190 + at * (height + 24);
    return [card(80, y, 1120, height), badge(String(at + 1), 112, y + 32), written(says, 200, y, 960, height, { size: 28 }, { valign: 'middle' })];
  });
};
/** Two sides, each with its name and its points. */
const sides = (list: Array<[string, string[]]>): Given[] => list.flatMap(([name, points], at) => {
  const x = 80 + at * 576;
  return [card(x, 190, 544, 420), shape('pill', x + 36, 232, 44, 8, at ? 'second' : 'accent'), written(name, x + 36, 252, 472, 50, { size: 28, bold: true }, { valign: 'middle' }), written(points.map((point) => ({ runs: [{ text: point }], list: 'bullet' })), x + 36, 318, 472, 270, { size: 24 }, { valign: 'top', leading: 1.45 })];
});
/** Where a picture goes: hills under a sun, to be replaced. */
const picture = (sky: string, hill: string, sun: string): Given => ({ alt: '', src: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 720"><path fill="${sky}" d="M0 0h600v720H0z"/><circle cx="430" cy="210" r="70" fill="${sun}"/><path fill="${hill}" opacity=".55" d="M0 520 210 300l190 230 90-90 110 120v160H0z"/><path fill="${hill}" d="M0 640 150 470l170 180 120-110 160 150v30H0z"/></svg>`)}` });
/** A first slide with a drawing at its side. */
const cover = (name: string, says: string, mark: Given[]): Given => ({
  items: [...mark, { type: 'text', role: 'title', x: 80, y: 210, width: 700, height: 200, text: name, look: { size: 72, bold: true }, valign: 'bottom', leading: 1.06 }, { type: 'text', role: 'subtitle', x: 80, y: 432, width: 660, height: 110, text: says, look: { size: 28, color: 'muted' }, leading: 1.35 }],
});
const drawn = (name: string, items: Given[], more: Given = {}): Given => ({ items: [title(name), ...items], ...more });

const pitch = (_: Say): Given[] => [
  cover(_('Company name', 'Nom de l\u2019entreprise'), _('What you do, in one sentence anyone understands.', 'Ce que vous faites, en une phrase que tout le monde comprend.'), [shape('ellipse', 840, -140, 620, 620, 'accent'), shape('ellipse', 1010, 330, 460, 460, 'second', { opacity: 0.9 }), shape('ellipse', 800, 470, 150, 150, 'third')]),
  drawn(_('The problem', 'Le probl\u00e8me'), cards([['1', _('It takes too long', 'C\u2019est trop long'), _('Who loses time today, and how many hours a week.', 'Qui perd du temps aujourd\u2019hui, et combien d\u2019heures par semaine.')], ['2', _('It costs too much', 'C\u2019est trop cher'), _('What the current way costs, with a figure your audience knows.', 'Ce que co\u00fbte la solution actuelle, avec un chiffre connu de votre public.')], ['3', _('Nobody owns it', 'Sans responsable'), _('Why it is still not solved.', 'Pourquoi le probl\u00e8me n\u2019est toujours pas r\u00e9gl\u00e9.')]])),
  drawn(_('Our answer', 'Notre r\u00e9ponse'), sides([[_('What changes', 'Ce qui change'), [_('What changes for the person who uses it', 'Ce qui change pour la personne qui l\u2019utilise'), _('What it replaces', 'Ce que cela remplace'), _('Why it works now, and did not before', 'Pourquoi cela marche maintenant, et pas avant')]], [_('How we know', 'Comment nous le savons'), [_('First proof: a customer, a figure', 'Premi\u00e8re preuve : un client, un chiffre'), _('Second proof: a test, a result', 'Deuxi\u00e8me preuve : un essai, un r\u00e9sultat')]]])),
  drawn(_('The market', 'Le march\u00e9'), figures([[_('\u20ac2.4bn', '2,4 Md\u20ac'), _('spent each year in our countries', 'd\u00e9pens\u00e9s chaque ann\u00e9e dans nos pays')], ['38%', _('of the teams look for another tool', 'des \u00e9quipes cherchent un autre outil'), 'second'], ['\u00d7 3', _('growth expected in five years', 'de croissance attendue en cinq ans'), 'third']])),
  drawn(_('Growth so far', 'Notre croissance'), bars([[_('Q1', 'T1'), 12], [_('Q2', 'T2'), 19], [_('Q3', 'T3'), 31], [_('Q4', 'T4'), 54]], ' k')),
  drawn(_('Prices', 'Les tarifs'), [table([[_('Plan', 'Formule'), _('For whom', 'Pour qui'), _('Each month', 'Par mois')], [_('Start', 'D\u00e9part'), _('One person', 'Une personne'), _('\u20ac0', '0 \u20ac')], [_('Team', '\u00c9quipe'), _('Up to 20 people', 'Jusqu\u2019\u00e0 20 personnes'), _('\u20ac49', '49 \u20ac')], [_('Company', 'Entreprise'), _('No limit', 'Sans limite'), _('On request', 'Sur devis')]], 190, 340)]),
  drawn(_('The team', 'L\u2019\u00e9quipe'), cards([['A', _('First name', 'Pr\u00e9nom'), _('Runs the company. What they did before.', 'Dirige l\u2019entreprise. Son parcours avant.')], ['B', _('First name', 'Pr\u00e9nom'), _('Builds the product. What they did before.', 'Construit le produit. Son parcours avant.')], ['C', _('First name', 'Pr\u00e9nom'), _('Meets the customers. What they did before.', 'Rencontre les clients. Son parcours avant.')]], 200, 340)),
  { layout: 'section', title: _('What we ask for', 'Ce que nous demandons'), subtitle: _('The amount, what it pays for, and by when.', 'Le montant, ce qu\u2019il finance, et pour quand.') },
];

const review = (_: Say): Given[] => [
  cover(_('Quarterly review', 'Bilan du trimestre'), _('Team name \u00b7 third quarter', 'Nom de l\u2019\u00e9quipe \u00b7 troisi\u00e8me trimestre'), [shape('rectangle', 860, 0, 420, 720, 'accent'), ...[150, 250, 190, 330, 430].map((tall, at) => shape('rounded', 910 + at * 66, 640 - tall, 46, tall, 'inverse', { radius: 8, opacity: 0.35 + at * 0.15 }))]),
  drawn(_('In three figures', 'En trois chiffres'), figures([['+18%', _('revenue, against the quarter before', 'de chiffre d\u2019affaires par rapport au trimestre pr\u00e9c\u00e9dent')], ['92%', _('of the customers renewed', 'des clients ont renouvel\u00e9'), 'second'], [_('4 days', '4 jours'), _('to answer a request, down from 7', 'pour r\u00e9pondre \u00e0 une demande, contre 7 avant'), 'third']])),
  drawn(_('Revenue by month', 'Chiffre d\u2019affaires par mois'), bars([[_('Apr', 'Avr.'), 210], [_('May', 'Mai'), 234], [_('Jun', 'Juin'), 228], [_('Jul', 'Juil.'), 251], [_('Aug', 'Ao\u00fbt'), 262], [_('Sep', 'Sept.'), 297]], ' k')),
  drawn(_('Looking back', 'Retour sur le trimestre'), sides([[_('What went well', 'Ce qui a march\u00e9'), [_('The new offer found its customers', 'La nouvelle offre a trouv\u00e9 ses clients'), _('Two hires, both settled in', 'Deux recrutements, tous deux bien int\u00e9gr\u00e9s'), _('Fewer errors in the orders', 'Moins d\u2019erreurs dans les commandes')]], [_('What did not', 'Ce qui a moins march\u00e9'), [_('Deliveries late in August', 'Livraisons en retard en ao\u00fbt'), _('The site slows down at noon', 'Le site ralentit \u00e0 midi')]]])),
  drawn(_('Goals, one by one', 'Les objectifs, un par un'), [table([[_('Goal', 'Objectif'), _('Wanted', 'Pr\u00e9vu'), _('Reached', 'Atteint'), _('Next step', 'Prochaine \u00e9tape')], [_('New customers', 'Nouveaux clients'), '40', '46', _('Keep the pace', 'Garder le rythme')], [_('Time to deliver', 'D\u00e9lai de livraison'), _('3 days', '3 jours'), _('5 days', '5 jours'), _('Second carrier', 'Deuxi\u00e8me transporteur')], [_('Costs', 'Co\u00fbts'), '\u2212 5%', '\u2212 3%', _('Review the contracts', 'Revoir les contrats')]], 190, 360)]),
  drawn(_('Next quarter', 'Le trimestre prochain'), steps([[_('October', 'Octobre'), _('Prepare', 'Pr\u00e9parer'), _('Choose the second carrier, train the team.', 'Choisir le deuxi\u00e8me transporteur, former l\u2019\u00e9quipe.')], [_('November', 'Novembre'), _('Launch', 'Lancer'), _('Open the offer to every customer.', 'Ouvrir l\u2019offre \u00e0 tous les clients.')], [_('December', 'D\u00e9cembre'), _('Measure', 'Mesurer'), _('Compare with this page, decide what goes on.', 'Comparer avec cette page, d\u00e9cider de la suite.')]])),
];

const project = (_: Say): Given[] => [
  cover(_('Project plan', 'Plan de projet'), _('Name of the project \u00b7 who leads it', 'Nom du projet \u00b7 qui le dirige'), [shape('hexagon', 860, 120, 380, 330, 'accent'), shape('hexagon', 720, 420, 220, 190, 'second'), shape('hexagon', 1080, 460, 260, 226, 'third')]),
  drawn(_('Why this project', 'Pourquoi ce projet'), cards([['A', _('Today', 'Aujourd\u2019hui'), _('What is wrong, and for whom. One example is enough.', 'Ce qui ne va pas, et pour qui. Un exemple suffit.')], ['B', _('When it is done', 'Une fois termin\u00e9'), _('What people will do that they cannot do now.', 'Ce que l\u2019on pourra faire et qui est impossible maintenant.')], ['C', _('Not part of it', 'Hors du projet'), _('What we leave for later, on purpose.', 'Ce que nous laissons pour plus tard, volontairement.')]])),
  drawn(_('The steps', 'Les \u00e9tapes'), steps([[_('Week 1', 'Semaine 1'), _('Listen', '\u00c9couter'), _('Meet ten people who will use it.', 'Rencontrer dix personnes qui l\u2019utiliseront.')], [_('Week 3', 'Semaine 3'), _('Draw', 'Dessiner'), _('Three ideas, one kept.', 'Trois id\u00e9es, une retenue.')], [_('Week 6', 'Semaine 6'), _('Build', 'Construire'), _('A first version that works.', 'Une premi\u00e8re version qui fonctionne.')], [_('Week 10', 'Semaine 10'), _('Open', 'Ouvrir'), _('To everyone, with help at hand.', '\u00c0 tous, avec de l\u2019aide \u00e0 port\u00e9e de main.')]])),
  drawn(_('Who does what', 'Qui fait quoi'), [table([[_('Part', 'Partie'), _('Leads', 'Responsable'), _('Helps', 'Aide'), _('Ready on', 'Pr\u00eat le')], [_('Interviews', 'Entretiens'), 'Nora', 'Sam', _('12 March', '12 mars')], [_('Drawings', 'Maquettes'), 'Iris', 'Nora', _('26 March', '26 mars')], [_('First version', 'Premi\u00e8re version'), 'Sam', _('Whole team', 'Toute l\u2019\u00e9quipe'), _('16 April', '16 avril')], [_('Training', 'Formation'), 'Lena', 'Iris', _('7 May', '7 mai')]], 180, 400)]),
  drawn(_('What could go wrong', 'Ce qui pourrait mal tourner'), cards([['!', _('Late answers', 'R\u00e9ponses tardives'), _('Ask for a date with each question. After two days, call.', 'Demander une date avec chaque question. Apr\u00e8s deux jours, appeler.')], ['!', _('Too many wishes', 'Trop de demandes'), _('One list, sorted together every Monday.', 'Une seule liste, tri\u00e9e ensemble chaque lundi.')], ['!', _('Someone away', 'Une absence'), _('Each part has two people who know it.', 'Chaque partie est connue de deux personnes.')]])),
  { layout: 'section', title: _('First step: this week', 'Premi\u00e8re \u00e9tape : cette semaine'), subtitle: _('What we need from each of you, today.', 'Ce dont nous avons besoin de chacun, aujourd\u2019hui.') },
];

const lesson = (_: Say): Given[] => [
  cover(_('Title of the lesson', 'Titre du cours'), _('The subject \u00b7 the class \u00b7 the date', 'La mati\u00e8re \u00b7 la classe \u00b7 la date'), [shape('ellipse', 860, 150, 420, 420, 'accent'), shape('ellipse', 930, 220, 280, 280, 'background'), shape('ellipse', 1000, 290, 140, 140, 'second')]),
  drawn(_('At the end, you will know', '\u00c0 la fin, vous saurez'), rows([_('How to say what it is, in your own words', 'Dire ce que c\u2019est, avec vos propres mots'), _('How to recognise it in an example', 'Le reconna\u00eetre dans un exemple'), _('How to use it on your own', 'Vous en servir sans aide')])),
  { quote: _('A definition, short enough to be learnt by heart.', 'Une d\u00e9finition, assez courte pour \u00eatre apprise par c\u0153ur.'), caption: _('The word that is defined', 'Le mot d\u00e9fini') },
  { title: _('An example', 'Un exemple'), body: [_('What we see', 'Ce que l\u2019on voit'), _('What it shows', 'Ce que cela montre'), _('What to look for next time', 'Ce qu\u2019il faudra chercher la prochaine fois')], picture: picture('#efe7d8', '#b4532a', '#c9952c') },
  drawn(_('Step by step', 'Pas \u00e0 pas'), steps([[_('First', 'D\u2019abord'), _('Read', 'Lire'), _('Underline what is given.', 'Souligner ce qui est donn\u00e9.')], [_('Then', 'Ensuite'), _('Sort', 'Trier'), _('Keep what answers the question.', 'Garder ce qui r\u00e9pond \u00e0 la question.')], [_('Last', 'Enfin'), _('Check', 'V\u00e9rifier'), _('Does the result make sense?', 'Le r\u00e9sultat a-t-il du sens ?')]])),
  { layout: 'section', title: _('Your turn', '\u00c0 vous'), subtitle: _('Ten minutes, two by two. Page 42, exercise 3.', 'Dix minutes, deux par deux. Page 42, exercice 3.') },
  drawn(_('To remember', '\u00c0 retenir'), rows([_('The idea, in one line', 'L\u2019id\u00e9e, en une ligne'), _('The mistake to avoid', 'L\u2019erreur \u00e0 \u00e9viter'), _('For next time: what to prepare', 'Pour la prochaine fois : ce qu\u2019il faut pr\u00e9parer')])),
];

const launch = (_: Say): Given[] => [
  cover(_('Name of the product', 'Nom du produit'), _('Available on 4 May', 'Disponible le 4 mai'), [shape('pill', 860, 90, 190, 540, 'accent', { rotation: 24 }), shape('pill', 1070, 170, 120, 440, 'second', { rotation: 24 }), shape('ellipse', 830, 540, 110, 110, 'third')]),
  { quote: _('What a customer said the first time they tried it.', 'Ce qu\u2019un client a dit en l\u2019essayant pour la premi\u00e8re fois.'), caption: _('First name, what they do', 'Pr\u00e9nom, ce qu\u2019il ou elle fait') },
  drawn(_('Three reasons to love it', 'Trois raisons de l\u2019aimer'), cards([['1', _('Fast', 'Rapide'), _('Ready in a minute, with nothing to install.', 'Pr\u00eat en une minute, sans rien installer.')], ['2', _('Clear', 'Clair'), _('One page, one thing to do on it.', 'Une page, une chose \u00e0 y faire.')], ['3', _('Yours', '\u00c0 vous'), _('Your colours, your words, your data.', 'Vos couleurs, vos mots, vos donn\u00e9es.')]])),
  { number: _('9 of 10', '9 sur 10'), caption: _('people who tried it kept it', 'personnes qui l\u2019ont essay\u00e9 l\u2019ont gard\u00e9') },
  drawn(_('Until the day', 'Jusqu\u2019au jour J'), steps([[_('March', 'Mars'), _('First users', 'Premiers utilisateurs'), _('Fifty people, one call a week.', 'Cinquante personnes, un appel par semaine.')], [_('April', 'Avril'), _('Press', 'Presse'), _('The kit goes out, the page opens.', 'Le dossier part, la page ouvre.')], [_('4 May', '4 mai'), _('Launch', 'Lancement'), _('Open to all at nine in the morning.', 'Ouvert \u00e0 tous \u00e0 neuf heures.')]])),
  { layout: 'section', title: _('Try it today', 'Essayez-le aujourd\u2019hui'), subtitle: 'example.com' },
];

const portfolio = (_: Say): Given[] => [
  cover(_('First name Last name', 'Pr\u00e9nom Nom'), _('What you do, and for whom', 'Votre m\u00e9tier, et pour qui'), [shape('rectangle', 860, 90, 330, 330, 'accent'), shape('rectangle', 940, 170, 330, 330, 'second', { opacity: 0.6 }), shape('rectangle', 1020, 250, 180, 380, 'third')]),
  drawn(_('About me', '\u00c0 propos'), sides([[_('Me', 'Moi'), [_('Where you come from', 'D\u2019o\u00f9 vous venez'), _('What you like to work on', 'Ce sur quoi vous aimez travailler')]], [_('Those I worked with', 'Ceux avec qui j\u2019ai travaill\u00e9'), [_('Who you worked with', 'Avec qui vous avez travaill\u00e9'), _('What they came back for', 'Pourquoi ils sont revenus')]]])),
  { picture: picture('#e7e5e4', '#57534e', '#a8a29e'), title: _('First project', 'Premier projet'), body: [_('What was asked', 'Ce qui \u00e9tait demand\u00e9'), _('What you did', 'Ce que vous avez fait'), _('What it changed', 'Ce que cela a chang\u00e9')] },
  { picture: picture('#d6d3d1', '#1c1917', '#f5f5f4'), title: _('Second project', 'Deuxi\u00e8me projet'), body: [_('What was asked', 'Ce qui \u00e9tait demand\u00e9'), _('What you did', 'Ce que vous avez fait'), _('What it changed', 'Ce que cela a chang\u00e9')] },
  { quote: _('A sentence from someone you worked for.', 'Une phrase de quelqu\u2019un pour qui vous avez travaill\u00e9.'), caption: _('Their name, their company', 'Son nom, son entreprise') },
  { title: _('Let us talk', 'Parlons-en'), subtitle: _('you@example.com \u00b7 +33 1 23 45 67 89', 'vous@example.com \u00b7 01 23 45 67 89') },
];

const meeting = (_: Say): Given[] => [
  cover(_('Team meeting', 'R\u00e9union d\u2019\u00e9quipe'), _('Monday \u00b7 30 minutes', 'Lundi \u00b7 30 minutes'), [card(850, 130, 340, 460), ...[0, 1, 2, 3].flatMap((at) => [shape('rounded', 890, 180 + at * 96, 40, 40, at < 2 ? 'accent' : 'background', { radius: 10 }), shape('pill', 950, 190 + at * 96, 200 - (at % 2) * 50, 20, 'muted', { opacity: 0.5 })])]),
  drawn(_('Today', 'Aujourd\u2019hui'), [table([[_('Subject', 'Sujet'), _('Who', 'Qui'), _('Time', 'Dur\u00e9e')], [_('Around the table', 'Tour de table'), _('Everyone', 'Tout le monde'), '5 min'], [_('What is blocked', 'Ce qui bloque'), 'Sam', '10 min'], [_('The choice of the week', 'La d\u00e9cision de la semaine'), 'Nora', '10 min'], [_('Who does what', 'Qui fait quoi'), 'Iris', '5 min']], 180, 380, { columns: [5, 3, 2] })]),
  drawn(_('Since last week', 'Depuis la semaine derni\u00e8re'), sides([[_('It moves', 'Ce qui avance'), [_('Done, and who did it', 'Termin\u00e9, et par qui'), _('Under way', 'En cours')]], [_('It does not', 'Ce qui n\u2019avance pas'), [_('Late, and why', 'En retard, et pourquoi'), _('What we learnt', 'Ce que nous avons appris')]]])),
  { number: '1', caption: _('decision to take today. Write it here as a question.', 'd\u00e9cision \u00e0 prendre aujourd\u2019hui. \u00c9crivez-la ici sous forme de question.') },
  drawn(_('Before next Monday', 'Avant lundi prochain'), [table([[_('Action', 'Action'), _('Who', 'Qui'), _('By', 'Pour le')], [_('Call the carrier', 'Appeler le transporteur'), 'Sam', _('Wednesday', 'Mercredi')], [_('Send the drawings', 'Envoyer les maquettes'), 'Iris', _('Thursday', 'Jeudi')], [_('Book the room', 'R\u00e9server la salle'), 'Lena', _('Friday', 'Vendredi')]], 190, 320, { columns: [5, 3, 2] })]),
];

const report = (_: Say): Given[] => [
  cover(_('Report', 'Rapport'), _('The question it answers \u00b7 the date', 'La question trait\u00e9e \u00b7 la date'), [shape('rectangle', 850, 0, 90, 720, 'accent'), shape('rectangle', 970, 0, 40, 720, 'second'), shape('rectangle', 1040, 0, 16, 720, 'third')]),
  drawn(_('In short', 'En bref'), rows([_('What we looked at', 'Ce que nous avons regard\u00e9'), _('What we found', 'Ce que nous avons trouv\u00e9'), _('What we recommend', 'Ce que nous recommandons')])),
  drawn(_('How we did it', 'Comment nous avons fait'), figures([['240', _('people asked', 'personnes interrog\u00e9es')], ['12', _('places visited', 'lieux visit\u00e9s'), 'second'], [_('6 weeks', '6 sem.'), _('from March to April', 'de mars \u00e0 avril'), 'third']])),
  drawn(_('What they answered', 'Ce qu\u2019ils ont r\u00e9pondu'), bars([[_('Price', 'Prix'), 22], [_('Time', 'D\u00e9lai'), 35], [_('Choice', 'Choix'), 41], [_('Advice', 'Conseil'), 63]], '%')),
  drawn(_('What it means', 'Ce que cela signifie'), sides([[_('What we learnt', 'Ce que nous savons'), [_('First lesson, with its figure', 'Premier enseignement, avec son chiffre'), _('Second lesson, with its figure', 'Deuxi\u00e8me enseignement, avec son chiffre')]], [_('What is left to find', 'Ce qui reste \u00e0 trouver'), [_('What we do not know yet', 'Ce que nous ne savons pas encore'), _('How we could find out', 'Comment nous pourrions le savoir')]]])),
  { layout: 'section', title: _('What we recommend', 'Nos recommandations'), subtitle: _('One sentence to carry away.', 'Une phrase \u00e0 emporter.') },
];

/** Every deck, in the language asked for. */
export function decks(language: string): Deck[] {
  const _ = speak(language);
  const deck = (id: string, name: string, text: string, theme: string, slides: Given[]): Deck => ({ id, name, text, value: { theme, slides } });
  return [
    deck('pitch', _('Pitch', 'Pitch'), _('Present a company to those who may fund it', 'Pr\u00e9senter une entreprise \u00e0 ceux qui peuvent la financer'), 'ink', pitch(_)),
    deck('review', _('Quarterly review', 'Bilan trimestriel'), _('Results, goals and what comes next', 'R\u00e9sultats, objectifs et suite'), 'paper', review(_)),
    deck('project', _('Project plan', 'Plan de projet'), _('Why, when, who and what could go wrong', 'Pourquoi, quand, qui et quels risques'), 'ocean', project(_)),
    deck('lesson', _('Lesson', 'Cours'), _('A definition, an example, an exercise', 'Une d\u00e9finition, un exemple, un exercice'), 'sand', lesson(_)),
    deck('launch', _('Product launch', 'Lancement de produit'), _('Show something new and give a date', 'Montrer une nouveaut\u00e9 et donner une date'), 'plum', launch(_)),
    deck('meeting', _('Team meeting', 'R\u00e9union d\u2019\u00e9quipe'), _('What is on the table, what is decided, who does it', 'Ordre du jour, d\u00e9cisions, qui fait quoi'), 'forest', meeting(_)),
    deck('report', _('Report', 'Rapport'), _('A question, what was found, what to do', 'Une question, les constats, les recommandations'), 'signal', report(_)),
    deck('portfolio', _('Portfolio', 'Portfolio'), _('Your work, and what was said of it', 'Votre travail, et ce qu\u2019on en dit'), 'mono', portfolio(_)),
  ];
}
