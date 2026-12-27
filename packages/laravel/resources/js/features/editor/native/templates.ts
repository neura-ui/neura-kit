/**
 * Ready-made parts of a document, put in at the caret: meeting notes, a task
 * tracker, an email to write. HTML the editor cleans like any other; the words
 * are the editor's own.
 */

export type TemplateId = 'meeting' | 'tracker' | 'email';
export const TEMPLATES: TemplateId[] = ['meeting', 'tracker', 'email'];

type Say = (key: string, fallback: string) => string;

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function templateHtml(id: TemplateId, options: { say: Say; choice: (value: string) => string; today: { iso: string; label: string } }): string {
  const w = (key: string, fallback: string) => escape(options.say(key, fallback));
  const date = `<span data-chip="date" data-date="${escape(options.today.iso)}">${escape(options.today.label)}</span>`;
  const choice = (value: string) => `<span data-chip="choice" data-choice="project" data-value="${value}">${escape(options.choice(value))}</span>`;

  if (id === 'meeting') {
    return [
      `<h2>${date} ${w('blockMeetingTitle', 'Meeting')}</h2>`,
      `<p><strong>${w('blockAttendees', 'Attendees')}</strong> </p>`,
      `<h3>${w('blockNotes', 'Notes')}</h3><ul><li><br></li></ul>`,
      `<h3>${w('blockActions', 'Action items')}</h3><ul data-checklist><li data-checked="false"><br></li></ul>`,
    ].join('');
  }

  if (id === 'tracker') {
    const heads = [w('blockTask', 'Task'), w('blockStatus', 'Status'), w('blockOwner', 'Owner'), w('blockDue', 'Due'), w('blockNotes', 'Notes')];
    const rows = ['progress', 'todo', 'todo'].map((value) => `<tr><td><br></td><td>${choice(value)}</td><td><br></td><td>${date}</td><td><br></td></tr>`);
    return `<table><thead><tr>${heads.map((head) => `<th>${head}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table>`;
  }

  const line = (label: string) => `<tr><th>${label}</th><td><br></td></tr>`;
  return [
    `<table><colgroup><col style="width: 20%"><col style="width: 80%"></colgroup><tbody>${line(w('blockTo', 'To'))}${line(w('blockCopy', 'Cc'))}${line(w('blockSubject', 'Subject'))}</tbody></table>`,
    `<p>${w('blockHello', 'Hello,')}</p><p><br></p><p>${w('blockRegards', 'Best regards,')}</p>`,
  ].join('');
}
