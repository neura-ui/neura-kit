/** The ready-made documents: what they say is there to be written over. HTML the editor cleans like any other. */

import { speak } from './words';

export interface Document {
  id: string;
  name: string;
  text: string;
  value: string;
}

const escape = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const span = (css: string, inside: string): string => `<span style="${css}">${inside}</span>`;
/** A colour let through, for a cell to be shaded on a light page and on a dark one. */
const shade = (color: string): string => `background-color: ${color}1f`;

export function documents(language: string, now = new Date()): Document[] {
  const say = speak(language);
  const _ = (english: string, french: string): string => escape(say(english, french));
  const pad = (number: number): string => String(number).padStart(2, '0');
  const date = (after = 0): string => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + after);
    return `<span data-chip="date" data-date="${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}">${new Intl.DateTimeFormat(language, { day: 'numeric', month: 'long', year: 'numeric' }).format(day)}</span>`;
  };
  const number = (value: number, part = false): string => new Intl.NumberFormat(language, part ? { style: 'percent' } : {}).format(value);
  const state = (value: string, label: string): string => `<span data-chip="choice" data-choice="project" data-value="${value}">${label}</span>`;
  const [todo, going] = [state('todo', _('To do', '\u00c0 faire')), state('progress', _('In progress', 'En cours'))];

  const p = (inside: string, css = ''): string => `<p${css ? ` style="${css}"` : ''}>${inside}</p>`;
  const h = (level: number, inside: string, color = '', css = ''): string => `<h${level}${css ? ` style="${css}"` : ''}>${color ? span(`color: ${color}`, inside) : inside}</h${level}>`;
  const big = (inside: string, size: number, color = '', font = ''): string => `<h1 style="margin-top: 10pt">${span(`font-size: ${size}pt${color ? `; color: ${color}` : ''}${font ? `; font-family: ${font}` : ''}`, `<strong>${inside}</strong>`)}</h1>`;
  const quiet = (inside: string, css = ''): string => p(span('color: #6b7280', inside), css);
  const list = (tag: 'ul' | 'ol', items: string[]): string => `<${tag}>${items.map((item) => `<li>${item}</li>`).join('')}</${tag}>`;
  const checks = (items: Array<[string, boolean]>): string => `<ul data-checklist>${items.map(([item, done]) => `<li data-checked="${done}">${item}</li>`).join('')}</ul>`;
  const table = (rows: string[][], options: { widths?: number[]; head?: string; border?: string; first?: string; last?: string; right?: number[] } = {}): string => {
    const { widths, head, border, first, last, right = [] } = options;
    const side = (column: number) => (right.includes(column) ? '; text-align: right' : '');
    const cell = (tag: string, css: string, inside: string) => `<${tag}${css ? ` style="${css.replace(/^; /, '')}"` : ''}>${inside}</${tag}>`;
    const body = rows.slice(head ? 1 : 0).map((row, at, all) => `<tr>${row.map((inside, column) => {
      if (last && at === all.length - 1) return cell('td', shade(last) + side(column), `<strong>${inside}</strong>`);
      return first && !column ? cell('td', shade(first), `<strong>${inside}</strong>`) : cell('td', side(column), inside);
    }).join('')}</tr>`).join('');
    const top = head ? `<thead><tr>${rows[0].map((inside, column) => cell('th', `background-color: ${head}; color: #ffffff${side(column)}`, inside)).join('')}</tr></thead>` : '';
    return `<table${border ? ` data-border="${border}"` : ''}>${widths ? `<colgroup>${widths.map((width) => `<col style="width: ${width}%">`).join('')}</colgroup>` : ''}${top}<tbody>${body}</tbody></table>`;
  };
  /** A few words that must be seen, in a shaded box. */
  const box = (color: string, inside: string): string => `<table data-border="none"><tbody><tr><td style="${shade(color)}">${inside}</td></tr></tbody></table>`;

  const BLUE = '#2563eb';
  const TEAL = '#0d9488';
  const PLUM = '#7c3aed';
  const RUST = '#c2410c';
  const SERIF = 'Georgia, serif';

  return [
    {
      id: 'letter', name: _('Letter', 'Lettre'), text: _('Who writes, to whom, about what', 'Qui \u00e9crit, \u00e0 qui, et pourquoi'),
      value: [
        p(`<strong>${_('First name Last name', 'Pr\u00e9nom Nom')}</strong><br>${_('Street and number', 'Num\u00e9ro et rue')}<br>${_('Postcode, town', 'Code postal, ville')}<br>${span('color: #6b7280', _('you@example.com', 'vous@example.com'))}`),
        p('<br>'),
        p(`${_('Name of the recipient', 'Nom du destinataire')}<br>${_('Company', 'Entreprise')}<br>${_('Address', 'Adresse')}`, 'text-align: right'),
        p(`${_('Town', 'Ville')}, ${date()}`, 'text-align: right'),
        p('<br>'),
        p(`<strong>${_('Subject:', 'Objet :')}</strong> ${_('what this letter is about', 'ce dont parle cette lettre')}`),
        p('<br>'),
        p(_('Dear Sir or Madam,', 'Madame, Monsieur,')),
        p(_('Say in the first sentence why you are writing. The person who reads knows at once whether it is for them.', 'Dites d\u00e8s la premi\u00e8re phrase pourquoi vous \u00e9crivez. La personne qui lit sait tout de suite si cela la concerne.'), 'text-align: justify'),
        p(_('Then give the facts: the dates, the numbers, what was agreed. One idea in each paragraph is enough, and a short letter is answered sooner.', 'Donnez ensuite les faits : les dates, les num\u00e9ros, ce qui \u00e9tait convenu. Une id\u00e9e par paragraphe suffit, et une lettre courte re\u00e7oit une r\u00e9ponse plus vite.'), 'text-align: justify'),
        p(_('End with what you expect, and by when.', 'Terminez par ce que vous attendez, et pour quand.'), 'text-align: justify'),
        p('<br>'),
        p(_('Yours faithfully,', 'Je vous prie d\u2019agr\u00e9er, Madame, Monsieur, l\u2019expression de mes salutations distingu\u00e9es.')),
        p('<br>'),
        p(`<strong>${_('First name Last name', 'Pr\u00e9nom Nom')}</strong>`),
      ].join(''),
    },
    {
      id: 'report', name: _('Report', 'Rapport'), text: _('A summary, the figures, what to do', 'Une synth\u00e8se, les chiffres, que faire'),
      value: [
        big(_('Title of the report', 'Titre du rapport'), 28, BLUE), quiet(`${_('Name of the team', 'Nom de l\u2019\u00e9quipe')} \u00b7 ${date()}`),
        box(BLUE, `<strong>${_('In short', 'En bref')}</strong><br>${_('Three lines for those who will read nothing else: the question, the answer, and what it asks of them.', 'Trois lignes pour qui ne lira rien d\u2019autre : la question, la r\u00e9ponse, et ce que cela demande.')}`),
        h(2, _('What we looked at', 'Ce que nous avons regard\u00e9'), BLUE), p(_('The question, the period and where the figures come from. Someone else must be able to do the same count.', 'La question, la p\u00e9riode et l\u2019origine des chiffres. Une autre personne doit pouvoir refaire le m\u00eame calcul.')),
        h(2, _('The figures', 'Les chiffres'), BLUE),
        table([[_('Measure', 'Mesure'), _('Before', 'Avant'), _('Now', 'Maintenant'), _('Change', '\u00c9cart')], [_('Orders', 'Commandes'), number(1240), number(1418), `+${number(0.14, true)}`], [_('Days to deliver', 'Jours de livraison'), '6', '4', '\u22122'], [_('Returns', 'Retours'), number(0.05, true), number(0.04, true), '\u22121 pt']], { head: BLUE, widths: [40, 20, 20, 20], right: [1, 2, 3] }),
        h(2, _('What it means', 'Ce que cela signifie'), BLUE), list('ul', [_('The first thing we learnt, with its figure.', 'Le premier enseignement, avec son chiffre.'), _('The second one.', 'Le deuxi\u00e8me.'), _('What we still do not know.', 'Ce que nous ne savons pas encore.')]),
        h(2, _('What we suggest', 'Ce que nous proposons'), BLUE), list('ol', [_('The first step: who, and for when.', 'La premi\u00e8re \u00e9tape : qui, et pour quand.'), _('The next one.', 'La suivante.')]),
      ].join(''),
    },
    {
      id: 'proposal', name: _('Proposal', 'Proposition commerciale'), text: _('The need, the work, the price', 'Le besoin, le travail, le prix'),
      value: [
        p(span(`color: ${PLUM}`, `<strong>${_('PROPOSAL', 'PROPOSITION')}</strong>`)), big(_('Name of the project', 'Nom du projet'), 28),
        table([[_('For', 'Pour'), _('Customer, company', 'Client, entreprise')], [_('By', 'Par'), _('Your name, your company', 'Votre nom, votre entreprise')], [_('Valid until', 'Valable jusqu\u2019au'), date(30)]], { first: PLUM, widths: [25, 75] }),
        h(2, _('What you need', 'Votre besoin'), PLUM), p(_('Say it with the words the customer used. It shows they were heard, and that you speak of the same thing.', 'Dites-le avec les mots du client. Cela montre qu\u2019il a \u00e9t\u00e9 entendu, et que vous parlez de la m\u00eame chose.')),
        h(2, _('What we will do', 'Ce que nous ferons'), PLUM),
        table([[_('Step', '\u00c9tape'), _('What you get', 'Ce que vous recevez'), _('Days', 'Jours'), _('Price', 'Prix')], [_('Listen', '\u00c9couter'), _('A page of findings', 'Une page de constats'), '2', number(900)], [_('Design', 'Dessiner'), _('Two ideas, one chosen', 'Deux id\u00e9es, une retenue'), '4', number(1800)], [_('Build', 'Construire'), _('The finished work', 'Le travail termin\u00e9'), '8', number(3600)], [_('Total', 'Total'), '<br>', '14', number(6300)]], { head: PLUM, last: PLUM, widths: [22, 44, 14, 20], right: [2, 3] }),
        h(2, _('What is not in it', 'Ce qui n\u2019est pas compris'), PLUM), list('ul', [_('Hosting and its yearly cost.', 'L\u2019h\u00e9bergement et son co\u00fbt annuel.'), _('Texts and pictures, given by you.', 'Les textes et les images, fournis par vous.')]),
        h(2, _('To start', 'Pour commencer'), PLUM), p(_('Answer this message with your agreement: we begin the week after.', 'R\u00e9pondez \u00e0 ce message avec votre accord : nous commen\u00e7ons la semaine suivante.')),
      ].join(''),
    },
    {
      id: 'minutes', name: _('Minutes', 'Compte rendu'), text: _('Who was there, what was decided, who does it', 'Qui \u00e9tait l\u00e0, ce qui est d\u00e9cid\u00e9, qui le fait'),
      value: [
        big(_('Minutes of the meeting', 'Compte rendu de r\u00e9union'), 24, TEAL),
        table([[_('Date', 'Date'), date()], [_('Place', 'Lieu'), _('Room, or link', 'Salle, ou lien')], [_('Present', 'Pr\u00e9sents'), 'Nora, Sam, Lena'], [_('Excused', 'Excus\u00e9s'), 'Iris']], { first: TEAL, widths: [22, 78] }),
        h(2, _('Agenda', 'Ordre du jour'), TEAL), list('ol', [_('Since the last meeting', 'Depuis la derni\u00e8re r\u00e9union'), _('The question of the day', 'La question du jour'), _('What comes next', 'La suite')]),
        h(2, _('What was said', 'Ce qui a \u00e9t\u00e9 dit'), TEAL), p(_('A few lines for each point. What was argued matters less than what was concluded.', 'Quelques lignes par point. Ce qui a \u00e9t\u00e9 discut\u00e9 compte moins que ce qui a \u00e9t\u00e9 conclu.')),
        h(2, _('Decisions', 'D\u00e9cisions'), TEAL), box(TEAL, `<strong>1.</strong> ${_('The decision, in one sentence that needs no explanation.', 'La d\u00e9cision, en une phrase qui se suffit \u00e0 elle-m\u00eame.')}`),
        h(2, _('Who does what', 'Qui fait quoi'), TEAL),
        table([[_('Action', 'Action'), _('Who', 'Qui'), _('For', 'Pour le'), _('Status', '\u00c9tat')], [_('Send these minutes', 'Envoyer ce compte rendu'), 'Sam', date(1), going], [_('Ask for the quotes', 'Demander les devis'), 'Nora', date(7), todo], [_('Prepare the next meeting', 'Pr\u00e9parer la prochaine r\u00e9union'), 'Lena', date(13), todo]], { head: TEAL, widths: [34, 12, 32, 22] }),
      ].join(''),
    },
    {
      id: 'resume', name: _('R\u00e9sum\u00e9', 'CV'), text: _('What you do, where, and since when', 'Ce que vous faites, o\u00f9, et depuis quand'),
      value: [
        big(_('First name Last name', 'Pr\u00e9nom Nom'), 30, '', SERIF), p(span(`color: ${RUST}; font-size: 14pt`, _('Your job, in the words of the offer', 'Votre m\u00e9tier, avec les mots de l\u2019annonce'))),
        quiet(`${_('Town', 'Ville')} \u00b7 ${_('you@example.com', 'vous@example.com')} \u00b7 01 23 45 67 89`), '<hr>',
        p(_('Two lines on what you do best and what you are looking for. The rest of the page proves it.', 'Deux lignes sur ce que vous faites le mieux et ce que vous cherchez. Le reste de la page le prouve.')),
        h(2, _('Experience', 'Exp\u00e9rience'), RUST),
        table([
          [_('2023 \u2013 today', '2023 \u2013 aujourd\u2019hui'), `<strong>${_('Position, company', 'Poste, entreprise')}</strong><br>${_('What you changed there, with a figure. What you were in charge of, and with whom.', 'Ce que vous y avez chang\u00e9, avec un chiffre. Ce dont vous aviez la charge, et avec qui.')}`],
          ['2019 \u2013 2023', `<strong>${_('Position, company', 'Poste, entreprise')}</strong><br>${_('A result you are proud of, and how you got it.', 'Un r\u00e9sultat dont vous \u00eates fier, et comment vous l\u2019avez obtenu.')}`],
          ['2016 \u2013 2019', `<strong>${_('Position, company', 'Poste, entreprise')}</strong><br>${_('One line is enough for the oldest ones.', 'Une ligne suffit pour les plus anciens.')}`],
        ].map(([when, what]) => [span('color: #6b7280', when), what]), { border: 'none', widths: [26, 74] }),
        h(2, _('Education', 'Formation'), RUST), table([[span('color: #6b7280', '2016'), `<strong>${_('Degree, school', 'Dipl\u00f4me, \u00e9cole')}</strong>`]], { border: 'none', widths: [26, 74] }),
        h(2, _('Skills', 'Comp\u00e9tences'), RUST), table([[`<strong>${_('Tools', 'Outils')}</strong><br>${_('Those you use every week', 'Ceux que vous utilisez chaque semaine')}`, `<strong>${_('Languages', 'Langues')}</strong><br>${_('English, French (fluent)', 'Fran\u00e7ais, anglais (courant)')}`, `<strong>${_('Besides work', '\u00c0 c\u00f4t\u00e9')}</strong><br>${_('What says something of you', 'Ce qui dit quelque chose de vous')}`]], { border: 'none' }),
      ].join(''),
    },
    {
      id: 'brief', name: _('Project brief', 'Cadrage de projet'), text: _('Why, for whom, until when, and what is left out', 'Pourquoi, pour qui, jusqu\u2019\u00e0 quand, et ce qui est exclu'),
      value: [
        big(_('Name of the project', 'Nom du projet'), 26, BLUE), quiet(`${_('Led by', 'Dirig\u00e9 par')} Nora \u00b7 ${_('version of', 'version du')} ${date()}`),
        table([[_('The problem', 'Le probl\u00e8me'), _('What does not work today, for whom, and what it costs.', 'Ce qui ne marche pas aujourd\u2019hui, pour qui, et ce que cela co\u00fbte.')], [_('The goal', 'Le but'), _('What will be different when it is done, in one sentence.', 'Ce qui sera diff\u00e9rent une fois termin\u00e9, en une phrase.')], [_('For whom', 'Pour qui'), _('The people who will use it, not everybody.', 'Les personnes qui s\u2019en serviront, pas tout le monde.')], [_('How we will know', 'Comment le savoir'), _('The figure we will look at, and the one we hope for.', 'Le chiffre que nous regarderons, et celui que nous esp\u00e9rons.')]], { first: BLUE, widths: [26, 74] }),
        h(2, _('What is in it, what is not', 'Dans le projet, hors du projet'), BLUE),
        table([[_('In', 'Dedans'), _('Out', 'Dehors')], [`${_('The first thing', 'La premi\u00e8re chose')}<br>${_('The second one', 'La deuxi\u00e8me')}`, `${_('What is for later', 'Ce qui viendra plus tard')}<br>${_('What someone else does', 'Ce que quelqu\u2019un d\u2019autre fait')}`]], { head: BLUE }),
        h(2, _('Dates', 'Dates'), BLUE), table([[_('Start', 'D\u00e9but'), date(7), _('Agreement on the goal', 'Accord sur le but')], [_('Halfway', 'Mi-parcours'), date(35), _('Something to show', 'Quelque chose \u00e0 montrer')], [_('End', 'Fin'), date(63), _('In the hands of those it is for', 'Entre les mains de ceux \u00e0 qui il est destin\u00e9')]], { first: BLUE, widths: [20, 32, 48] }),
        h(2, _('What could go wrong', 'Ce qui pourrait mal tourner'), BLUE), list('ul', [_('A risk, and what we will do if it comes.', 'Un risque, et ce que nous ferons s\u2019il arrive.'), _('A question nobody has answered yet.', 'Une question \u00e0 laquelle personne n\u2019a encore r\u00e9pondu.')]),
      ].join(''),
    },
    {
      id: 'article', name: _('Article', 'Article'), text: _('A headline, an opening, a quote', 'Un titre, un chapeau, une citation'),
      value: [
        p(span(`color: ${RUST}; font-size: 10pt`, `<strong>${_('SECTION', 'RUBRIQUE')}</strong>`)), big(_('A headline that says what happened', 'Un titre qui dit ce qui s\u2019est pass\u00e9'), 28, '', SERIF),
        p(span('font-size: 14pt; color: #6b7280', `<em>${_('Two sentences that make one want to read on: what is new, and why it matters to those who read.', 'Deux phrases qui donnent envie de lire : ce qui est nouveau, et pourquoi cela compte pour qui lit.')}</em>`), 'line-height: 1.4'),
        quiet(`${_('By', 'Par')} ${_('First name Last name', 'Pr\u00e9nom Nom')} \u00b7 ${date()}`), '<hr>',
        ...[_('Begin with a scene, a person or a figure. The reader is somewhere before being told anything.', 'Commencez par une sc\u00e8ne, une personne ou un chiffre. Le lecteur est quelque part avant qu\u2019on lui explique quoi que ce soit.'), _('Then say what it is about. Keep each paragraph to one idea, and give the source of what you state.', 'Dites ensuite de quoi il s\u2019agit. Gardez une id\u00e9e par paragraphe, et donnez la source de ce que vous affirmez.')].map((text) => p(span(`font-family: ${SERIF}`, text), 'line-height: 1.5')),
        `<blockquote>${_('A sentence someone really said, short enough to be remembered.', 'Une phrase vraiment prononc\u00e9e, assez courte pour \u00eatre retenue.')}</blockquote>`,
        h(2, span(`font-family: ${SERIF}`, _('What it changes', 'Ce que cela change'))),
        p(span(`font-family: ${SERIF}`, _('Follow one consequence to the end rather than naming ten. An example says more than an adjective.', 'Suivez une cons\u00e9quence jusqu\u2019au bout plut\u00f4t que d\u2019en nommer dix. Un exemple en dit plus qu\u2019un adjectif.')), 'line-height: 1.5'),
        h(2, span(`font-family: ${SERIF}`, _('And now', 'Et maintenant'))),
        p(span(`font-family: ${SERIF}`, _('End on what comes next: a date, an open question, a place to learn more.', 'Terminez sur la suite : une date, une question ouverte, un endroit o\u00f9 en apprendre plus.')), 'line-height: 1.5'),
      ].join(''),
    },
    {
      id: 'plan', name: _('Action plan', 'Plan d\u2019action'), text: _('A goal, its steps, boxes to tick', 'Un but, ses \u00e9tapes, des cases \u00e0 cocher'),
      value: [
        big(_('Action plan', 'Plan d\u2019action'), 26, '#15803d'), quiet(`${_('Three months from', 'Trois mois \u00e0 partir du')} ${date()}`),
        box('#16a34a', `<strong>${_('The goal', 'Le but')}</strong><br>${_('One sentence, with a figure and a date.', 'Une phrase, avec un chiffre et une date.')}`),
        ...[[_('First month: prepare', 'Premier mois : pr\u00e9parer'), [[_('Name who decides', 'Nommer la personne qui d\u00e9cide'), true], [_('Meet five people it is for', 'Rencontrer cinq personnes concern\u00e9es'), true], [_('Agree on the budget', 'S\u2019accorder sur le budget'), false]]], [_('Second month: try', 'Deuxi\u00e8me mois : essayer'), [[_('Start small, in one place', 'Commencer petit, \u00e0 un seul endroit'), false], [_('Write down what surprises', 'Noter ce qui surprend'), false]]], [_('Third month: widen', 'Troisi\u00e8me mois : \u00e9tendre'), [[_('Keep what worked', 'Garder ce qui a march\u00e9'), false], [_('Tell everyone the result', 'Dire le r\u00e9sultat \u00e0 tous'), false]]]].flatMap(([name, items]) => [h(2, name as string, '#15803d'), checks(items as Array<[string, boolean]>)]),
        h(2, _('Means', 'Moyens'), '#15803d'),
        table([[_('What', 'Quoi'), _('Who', 'Qui'), _('Cost', 'Co\u00fbt')], [_('Time', 'Temps'), _('Two people, one day a week', 'Deux personnes, un jour par semaine'), '\u2013'], [_('Tools', 'Outils'), _('Team', '\u00c9quipe'), '400']], { head: '#15803d', widths: [30, 50, 20], right: [2] }),
      ].join(''),
    },
  ];
}
