import { avatar, button, h, PEOPLE, type PcApp, type PcContext, type Person } from './dom';

/** Cellendar: the office calendar. The week is also the whole history of life. */

type Kind = 'work' | 'mitosis' | 'extinction' | 'personal';

interface Meeting {
  day: number;
  /** Start hour and length in hours (9..18 shown). */
  start: number;
  length: number;
  title: string;
  kind: Kind;
  where: string;
  who: Person[];
  notes: string;
  /** Can't be declined (and what it says if you try). */
  locked?: string;
  answer?: 'yes' | 'no' | 'maybe';
  /** Only there once he has actually asked for the day off. */
  dayOff?: true;
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] as const;
const FIRST = 9;
const LAST = 18;

const KINDS: readonly [Kind, string, string][] = [
  ['work', 'Work', '#a9cbe8'],
  ['mitosis', 'Mitosis', '#b8e6c4'],
  ['extinction', 'Extinction events', '#f2a8a0'],
  ['personal', 'Personal', '#f6e3a0'],
];

function thisWeek(): Meeting[] {
  const P = PEOPLE;
  return [
    {
      day: 0,
      start: 9,
      length: 0.5,
      title: 'Clock in',
      kind: 'work',
      where: 'The time clock',
      who: [P.you],
      notes: 'It always says nine o’clock.',
      locked: 'You can’t decline clocking in. The clock knows.',
    },
    {
      day: 0,
      start: 10,
      length: 0.5,
      title: 'Stand-up (everyone lies down)',
      kind: 'work',
      where: 'The plaza (avoid the vents)',
      who: [P.hr, P.pam, P.steve, P.kevin, P.kevin2],
      notes: 'What did you do yesterday? What will you do today? Any blockers? (The Recruiter.)',
    },
    {
      day: 0,
      start: 12,
      length: 1,
      title: 'Lunch: whatever touches you',
      kind: 'personal',
      where: 'Anywhere',
      who: [P.you, P.recruiter],
      notes: 'The Recruiter has accepted this event. You did not invite the Recruiter.',
    },
    {
      day: 0,
      start: 14,
      length: 1,
      title: '1:1 with HR',
      kind: 'work',
      where: 'HR’s rock',
      who: [P.hr, P.you],
      notes:
        'Agenda: 1. How are you settling in? 2. Have you found an energy department yet? 3. Hugs (not literally).',
    },
    {
      day: 0,
      start: 17,
      length: 1,
      title: 'Night shift (optional)',
      kind: 'work',
      where: 'Here',
      who: [P.you, P.dennis, P.lyso, P.lumi],
      notes: 'Optional. (Not optional. See your contract, clause 2.)',
      locked: 'It says optional. It isn’t. Clause 2: “Hours: now until extinction.”',
    },
    {
      day: 1,
      start: 9,
      length: 1,
      title: 'Commute: up to Facilities',
      kind: 'work',
      where: 'The tide pool',
      who: [P.you],
      notes: 'A 600-million-year commute. Bring a snack.',
    },
    {
      day: 1,
      start: 11,
      length: 2,
      title: 'Team building: Biofilm',
      kind: 'work',
      where: 'Every surface',
      who: [P.hr, P.pam, P.kevin, P.kevin2, P.steve],
      notes: 'Together, we are a biofilm. Individually, we are lunch.',
    },
    {
      day: 1,
      start: 15,
      length: 1.5,
      title: 'Mitosis (out of office)',
      kind: 'mitosis',
      where: 'Somewhere quiet',
      who: [P.you],
      notes: 'Blocked off for dividing. Do not disturb. Will be back as two.',
    },
    {
      day: 2,
      start: 10,
      length: 2,
      title: 'Quarterly Extinction Review',
      kind: 'extinction',
      where: 'All hands (all of them)',
      who: [P.founder, P.hr, P.pam, P.dennis, P.gary],
      notes:
        'Attendance is mandatory. Survival is optional. Please come prepared with a list of species.',
      locked: 'You try to decline. A meteor-shaped icon appears that says “No.”',
    },
    {
      day: 2,
      start: 14,
      length: 1,
      title: 'Security training: don’t open the door to viruses',
      kind: 'work',
      where: 'The bloodstream',
      who: [P.you],
      notes: 'If a virus says it’s from IT, it is not from IT. IT is also a virus.',
    },
    {
      day: 3,
      start: 13,
      length: 1,
      title: 'Board meeting',
      kind: 'work',
      where: 'The rock',
      who: [P.founder, P.gary],
      notes: 'The board is a rock. Gary is the only other attendee. He is asleep on it.',
    },
    {
      day: 3,
      start: 16,
      length: 1,
      title: 'Happy hour (you are the snacks)',
      kind: 'personal',
      where: 'The plaza',
      who: [P.recruiter, P.lyso],
      notes: 'Organised by Talent Acquisition. Snacks provided. Snacks are you.',
    },
    {
      day: 4,
      start: 9,
      length: 9,
      title: '☀ Day off (requested)',
      dayOff: true,
      kind: 'personal',
      where: 'Outside. In the sun.',
      who: [P.you],
      notes: 'Status: PENDING. Approver: The Founder. Expected response time: geological.',
      locked: 'You can’t decline your own day off. You’d have to get it first.',
    },
  ];
}

/** Other weeks: the history of life, a week at a time. */
const OTHER_WEEKS: Record<number, [string, (day: number) => Meeting[]]> = {
  [-2]: ['The Precambrian', () => []],
  [-1]: [
    'Last week (the Cambrian)',
    (day) => [
      {
        day,
        start: 9,
        length: 9,
        title: 'Explosion',
        kind: 'extinction',
        where: 'Everywhere',
        who: [PEOPLE.luca],
        notes: 'Everything is evolving at once. Nobody can get anything done.',
      },
    ],
  ],
  1: [
    'Next week',
    (day) => [
      {
        day,
        start: 9,
        length: 9,
        title: 'Busy (tentative)',
        kind: 'work',
        where: 'TBD',
        who: [PEOPLE.hr],
        notes: 'HR has blocked your entire week “just in case”.',
      },
    ],
  ],
  2: [
    'The future',
    (day) =>
      day === 2
        ? [
            {
              day,
              start: 9,
              length: 9,
              title: 'Extinction (all hands)',
              kind: 'extinction',
              where: 'The whole planet',
              who: [PEOPLE.founder],
              notes: 'Recurring. Every 100 million years or so. Cannot be moved.',
            },
          ]
        : [],
  ],
};

export function cellendarApp(): PcApp {
  const week = thisWeek();
  let offset = 0;
  let declined = false;
  const hidden = new Set<Kind>();
  let root: HTMLElement | null = null;
  let ctx: PcContext | null = null;

  const meetings = (): Meeting[] => {
    if (offset === 0) return ctx?.dayOffRequested() ? week : week.filter((m) => !m.dayOff);
    const other = OTHER_WEEKS[offset];
    return other ? DAYS.flatMap((_, d) => other[1](d)) : [];
  };

  const weekName = (): string =>
    offset === 0
      ? 'This week'
      : (OTHER_WEEKS[offset]?.[0] ?? (offset < 0 ? 'Before time' : 'Too far ahead'));

  const render = (): void => {
    if (!root) return;
    root.replaceChildren(sidebar(), main());
  };

  const sidebar = (): HTMLElement => {
    const nav = h(
      'nav',
      'ce-nav',
      button('ce-create', '+ Create', () =>
        ctx?.toast('New event: “Find energy department”. HR has auto-declined it on your behalf.'),
      ),
      h('div', 'ce-heading', 'My calendars'),
    );
    for (const [kind, label, color] of KINDS) {
      const box = h('span', `ce-check${hidden.has(kind) ? '' : ' on'}`);
      box.style.background = hidden.has(kind) ? 'transparent' : color;
      nav.append(
        button('ce-cal', h('span', '', box, label), () => {
          if (hidden.has(kind)) hidden.delete(kind);
          else hidden.add(kind);
          render();
        }),
      );
    }
    nav.append(
      h('div', 'ce-heading', 'Other calendars'),
      h('div', 'ce-other', '🌍 Earth (read-only)'),
    );
    return nav;
  };

  const main = (): HTMLElement => {
    const pane = h('section', 'ce-main');
    pane.append(
      h(
        'header',
        'ce-top',
        button('ce-today', 'Today', () => {
          offset = 0;
          render();
        }),
        button('ce-arrow', '‹', () => {
          offset = Math.max(-3, offset - 1);
          render();
        }),
        button('ce-arrow', '›', () => {
          offset = Math.min(3, offset + 1);
          render();
        }),
        h('h2', '', weekName()),
      ),
    );
    const grid = h('div', 'ce-grid');
    grid.append(h('div', 'ce-corner'));
    DAYS.forEach((d, i) => {
      const today = offset === 0 && d === ctx?.day;
      grid.append(
        h('div', `ce-day${today ? ' today' : ''}`, d.slice(0, 3), h('b', '', String(11 + i))),
      );
    });
    const hours = h('div', 'ce-hours');
    for (let hr = FIRST; hr < LAST; hr++) {
      hours.append(h('div', 'ce-hour', `${hr % 12 === 0 ? 12 : hr % 12} ${hr < 12 ? 'AM' : 'PM'}`));
    }
    grid.append(hours);
    const span = LAST - FIRST;
    DAYS.forEach((_, d) => {
      const col = h('div', 'ce-col');
      for (const m of meetings().filter((x) => x.day === d && !hidden.has(x.kind))) {
        const color = KINDS.find(([k]) => k === m.kind)?.[2] ?? '#ddd';
        const ev = button(
          `ce-event${m.answer === 'no' ? ' declined' : ''}`,
          h('span', '', h('b', '', m.title), h('i', '', m.where)),
          () => popover(m, ev),
        );
        ev.style.top = `${((m.start - FIRST) / span) * 100}%`;
        ev.style.height = `calc(${(m.length / span) * 100}% - 3px)`;
        ev.style.background = color;
        col.append(ev);
      }
      if (ctx && offset === 0 && DAYS[d] === ctx.day) {
        const now = Math.min(Math.max(ctx.hour, FIRST), LAST);
        const line = h('div', 'ce-now');
        line.style.top = `${((now - FIRST) / span) * 100}%`;
        col.append(line);
      }
      grid.append(col);
    });
    pane.append(grid);
    if (offset === -2)
      pane.append(h('p', 'ce-note', 'Nothing happened this week. For about 3 billion years.'));
    return pane;
  };

  const popover = (m: Meeting, anchor: HTMLElement): void => {
    if (!root || !ctx) return;
    const c = ctx;
    root.querySelector('.ce-pop')?.remove();
    const pop = h('div', 'ce-pop');
    const close = (): void => {
      pop.remove();
      c.setModal(null);
    };
    const end = m.start + m.length;
    const time = (t: number): string =>
      `${Math.floor(t) % 12 === 0 ? 12 : Math.floor(t) % 12}:${t % 1 ? '30' : '00'} ${t < 12 ? 'AM' : 'PM'}`;
    const people = h('div', 'ce-people');
    for (const p of m.who) people.append(h('span', 'ce-person', avatar(p), p.name));
    const say = h('p', 'ce-said');
    const rsvp = (answer: Meeting['answer'], text: string): void => {
      if (answer === 'no' && m.locked) {
        say.textContent = m.locked;
        return;
      }
      if (answer) m.answer = answer;
      for (const [b, a] of [
        [yes, 'yes'],
        [no, 'no'],
        [maybe, 'maybe'],
      ] as const)
        b.classList.toggle('on', m.answer === a);
      say.textContent = text;
      if (answer === 'no' && !declined) {
        declined = true;
        c.achieve('declined');
      }
      render();
      root?.append(pop);
    };
    const yes = button(`ce-yes${m.answer === 'yes' ? ' on' : ''}`, 'Yes', () =>
      rsvp('yes', 'Accepted. HR loves to see it.'),
    );
    const no = button(`ce-no${m.answer === 'no' ? ' on' : ''}`, 'No', () =>
      rsvp('no', 'Declined. HR has been notified. HR has notified HR.'),
    );
    const maybe = button(`ce-maybe${m.answer === 'maybe' ? ' on' : ''}`, 'Maybe', () =>
      rsvp('maybe', 'Maybe. The most corporate answer. You’re learning.'),
    );
    pop.append(
      h('div', 'ce-pop-top', h('b', '', m.title), button('ce-x', '✕', close)),
      h(
        'div',
        'ce-when',
        `${ctx.day === DAYS[m.day] && offset === 0 ? 'Today' : DAYS[m.day]} · ${time(m.start)} – ${time(end)}`,
      ),
      h('div', 'ce-where', `📍 ${m.where}`),
      h('p', 'ce-notes', m.notes),
      people,
      h('div', 'ce-rsvp', h('span', '', 'Going?'), yes, no, maybe),
      say,
    );
    // Beside the event, kept inside the window.
    const a = anchor.getBoundingClientRect();
    const r = root.getBoundingClientRect();
    const left = a.right - r.left + 8;
    pop.style.left = `${Math.min(left, r.width - 330)}px`;
    pop.style.top = `${Math.min(Math.max(8, a.top - r.top), r.height - 280)}px`;
    root.append(pop);
    c.setModal(close);
  };

  return {
    id: 'cellendar',
    name: 'Cellendar',
    color: '#6c9be0',
    glyph: '11',
    badge: () => 0,
    render: (context) => {
      ctx = context;
      root = h('div', 'pc-app ce');
      render();
      return root;
    },
  };
}
