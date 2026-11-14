import { avatar, button, h, PEOPLE, type PcApp, type PcContext, type Person } from './dom';

/** Cmail: the office's email. Mostly HR, the Recruiter, and four billion years of spam. */

type Folder = 'inbox' | 'starred' | 'sent' | 'spam' | 'trash' | 'archive';

interface Mail {
  id: string;
  folder: Exclude<Folder, 'starred'>;
  from: Person;
  to?: string;
  subject: string;
  time: string;
  body: string[];
  unread: boolean;
  starred: boolean;
  attachment?: string;
  /** A button in the message, and what happens when it's clicked (the text it shows). */
  link?: { label: string; click(ctx: PcContext): string };
}

function mails(): Mail[] {
  return [
    {
      id: 'welcome',
      folder: 'inbox',
      from: PEOPLE.hr,
      subject: 'Welcome to Life, Inc.!',
      time: '8:58 AM',
      unread: true,
      starred: true,
      body: [
        'Hi sweetie!',
        'Welcome to the team! We are SO excited to have you. You are our first eukaryote candidate this eon.',
        'A few things to get you started:',
        '• Clock in by 9. The clock always says 9.',
        '• Please do not stand on the vents.',
        '• Please do not stand on each other.',
        '• Your energy department is vacant. That is a you problem.',
        'Hugs (not literally, we have a policy),',
        'HR',
      ],
      attachment: 'Employee_Handbook_v4000000.pdf',
    },
    {
      id: 'recruiter',
      folder: 'inbox',
      from: PEOPLE.recruiter,
      subject: 'Quick sync? 🍽️',
      time: '8:41 AM',
      unread: true,
      starred: false,
      body: [
        'Hey!!',
        'Loved your profile. You look like a GREAT fit. Like, physically. I could fit you.',
        'Coffee sometime? My treat.',
        'You would be the treat.',
        'Talent Acquisition 😋',
      ],
      link: {
        label: 'Accept invite',
        click: () =>
          'You accept. The Recruiter is typing... Then it isn’t. Somewhere in the plaza, something smacks its lips.',
      },
    },
    {
      id: 'training',
      folder: 'inbox',
      from: PEOPLE.training,
      subject: 'ACTION REQUIRED: Not Being Eaten 101',
      time: '8:30 AM',
      unread: true,
      starred: false,
      body: [
        'You have 1 mandatory training due today.',
        'Module 1: Don’t.',
        'Module 2: See module 1.',
        'Current completion rate across the company: 50%.',
        '(The other 50% were eaten during the training.)',
      ],
      link: {
        label: 'Start training',
        click: () => 'Training complete! Certificate: “Has not been eaten (yet).”',
      },
    },
    {
      id: 'pam',
      folder: 'inbox',
      from: PEOPLE.pam,
      subject: 'did u take my yogurt',
      time: 'Yesterday',
      unread: false,
      starred: false,
      body: [
        'its fine.',
        'its FINE.',
        'just asking. for a friend.',
        'the friend is me',
        '— Pam (DAYS side of the desk)',
      ],
    },
    {
      id: 'kevins',
      folder: 'inbox',
      from: PEOPLE.kevin,
      subject: 'Re: Re: Re: Re: whose birthday is it',
      time: 'Yesterday',
      unread: false,
      starred: false,
      body: [
        'Kevin: it’s mine',
        'Kevin (the other one): no it’s mine',
        'Kevin: we divided this morning. it’s both of ours',
        'Kevin (the other one): then who gets the cake',
        'Kevin: half each',
        'Kevin (the other one): that’s how we got here',
      ],
    },
    {
      id: 'weekly',
      folder: 'inbox',
      from: PEOPLE.weekly,
      subject: 'This Week in Evolution: nothing (as usual)',
      time: 'Mon',
      unread: true,
      starred: false,
      body: [
        'TOP STORIES',
        '• Something grew a slightly longer flagellum. Experts say: “neat.”',
        '• Local cell divides. Then the other one divides. This continues.',
        '• Oxygen: is it a poison? (Yes.) Is it the future? (Also yes.)',
        'COMING SOON: Eyes (Q3, probably). Legs (TBD). Sunlight (ask the Founder).',
        'You are receiving this because you exist. Unsubscribe by going extinct.',
      ],
    },
    {
      id: 'it',
      folder: 'inbox',
      from: PEOPLE.it,
      subject: 'Your password expires in 3,800,000,000 years',
      time: 'Mon',
      unread: false,
      starred: false,
      body: [
        'Please choose a new password before it expires.',
        'It must contain: one uppercase letter, one number, one amino acid, and no words that existed before.',
        'If you have any trouble, have you tried turning it off and on again? (mitosis)',
      ],
    },
    {
      id: 'luca',
      folder: 'inbox',
      from: PEOPLE.luca,
      subject: 'Fwd: Fwd: Fwd: Fwd: Fwd: Fwd: (no subject)',
      time: '4 bya',
      unread: false,
      starred: false,
      body: [
        '---------- Forwarded message ----------',
        'From: LUCA (the Last Universal Common Ancestor)',
        'Sent: about 4,000,000,000 years ago',
        'Forwarded by: everyone, since',
        '',
        'hi',
      ],
    },
    {
      id: 'founder',
      folder: 'inbox',
      from: PEOPLE.founder,
      subject: '(no subject)',
      time: '—',
      unread: true,
      starred: false,
      body: ['Keep climbing.'],
    },
    {
      id: 'nucleus',
      folder: 'spam',
      from: PEOPLE.prince,
      subject: 'U HAVE WON A FREE NUCLEUS!!!',
      time: '9:02 AM',
      unread: true,
      starred: false,
      body: [
        'CONGRATULATION!!! You have been SELECTED to receive one (1) FREE NUCLEUS.',
        'Simply click below and enter your DNA sequence.',
        'This is not a virus.',
      ],
      link: {
        label: 'CLAIM MY NUCLEUS',
        click: (ctx) => {
          ctx.achieve('phished');
          return 'You clicked it. A virus has been installed. It is mostly harmless. It just sends this email to everyone you know.';
        },
      },
    },
    {
      id: 'singles',
      folder: 'spam',
      from: PEOPLE.singles,
      subject: 'Hot single-celled organisms in your area',
      time: 'Mon',
      unread: true,
      starred: false,
      body: ['They are, technically, all around you.', 'All of them. Right now. Billions.'],
    },
    {
      id: 'pills',
      folder: 'spam',
      from: PEOPLE.pills,
      subject: 'ENLARGE your mitochondria',
      time: 'Mon',
      unread: true,
      starred: false,
      body: ['Doctors HATE this one weird trick.', '(Doctors have not been invented yet.)'],
    },
    {
      id: 'resign',
      folder: 'trash',
      from: PEOPLE.you,
      to: 'HR',
      subject: 'Draft: resignation',
      time: 'Never',
      unread: false,
      starred: false,
      body: ['Dear HR,', 'I quit.', 'Love,', '—', '(It was never sent. It’s better this way.)'],
    },
  ];
}

const FOLDERS: readonly [Folder, string][] = [
  ['inbox', 'Inbox'],
  ['starred', 'Starred'],
  ['sent', 'Sent'],
  ['spam', 'Spam'],
  ['trash', 'Trash'],
  ['archive', 'All Mail'],
];

const EMPTY: Record<Folder, string> = {
  inbox: 'Inbox zero! A feeling no cell has ever had before.',
  starred: 'Nothing starred. Stars have not formed yet. (They have. You just can’t see them.)',
  sent: 'You haven’t sent anything. Mostly because you don’t have hands.',
  spam: 'No spam. Somebody must have eaten it.',
  trash: 'The trash is empty. Lyso was here.',
  archive: 'Nothing here.',
};

export function cmailApp(): PcApp {
  const all = mails();
  let folder: Folder = 'inbox';
  let openId: string | null = null;
  let search = '';
  let zeroed = false;
  let root: HTMLElement | null = null;
  let ctx: PcContext | null = null;

  const inFolder = (m: Mail, f: Folder): boolean =>
    f === 'starred' ? m.starred && m.folder !== 'trash' : m.folder === f;

  const render = (): void => {
    if (!root || !ctx) return;
    const composing = root.querySelector('.cm-compose-box');
    root.replaceChildren(sidebar(), main());
    if (composing) root.append(composing);
  };

  const sidebar = (): HTMLElement => {
    const nav = h('nav', 'cm-nav');
    nav.append(button('cm-compose', '✎ Compose', () => compose()));
    for (const [id, label] of FOLDERS) {
      const count =
        id === 'inbox' || id === 'spam' ? all.filter((m) => m.folder === id && m.unread).length : 0;
      nav.append(
        button(
          `cm-folder${folder === id ? ' active' : ''}`,
          h('span', '', label, count ? h('b', '', String(count)) : null),
          () => {
            folder = id;
            openId = null;
            render();
          },
        ),
      );
    }
    return nav;
  };

  const main = (): HTMLElement => {
    const pane = h('section', 'cm-main');
    const box = h('input', 'cm-search');
    box.placeholder = 'Search mail';
    box.value = search;
    box.addEventListener('input', () => {
      search = box.value;
      const list = pane.querySelector('.cm-list');
      list?.replaceWith(listView());
    });
    pane.append(h('div', 'cm-top', box));
    const open = all.find((m) => m.id === openId);
    pane.append(open ? reader(open) : listView());
    if (!open) window.setTimeout(() => box.focus({ preventScroll: true }), 0);
    return pane;
  };

  const listView = (): HTMLElement => {
    const q = search.trim().toLowerCase();
    const shown = all.filter(
      (m) =>
        inFolder(m, folder) &&
        (!q || `${m.from.name} ${m.subject} ${m.body.join(' ')}`.toLowerCase().includes(q)),
    );
    const list = h('div', 'cm-list');
    if (shown.length === 0) {
      list.append(h('p', 'cm-empty', q ? 'No mail matches. Try “nucleus”.' : EMPTY[folder]));
      return list;
    }
    for (const m of shown) {
      const star = button(`cm-star${m.starred ? ' on' : ''}`, m.starred ? '★' : '☆', () => {
        m.starred = !m.starred;
        render();
      });
      const row = h(
        'div',
        `cm-row${m.unread ? ' unread' : ''}`,
        star,
        h('span', 'cm-from', m.folder === 'sent' ? `To: ${m.to ?? '?'}` : m.from.name),
        h('span', 'cm-subject', m.subject, h('span', 'cm-preview', ` — ${m.body[0] ?? ''}`)),
        h('span', 'cm-time', m.time),
      );
      row.addEventListener('click', () => {
        m.unread = false;
        openId = m.id;
        render();
      });
      list.append(row);
    }
    return list;
  };

  const reader = (m: Mail): HTMLElement => {
    const view = h('article', 'cm-reader');
    const move = (to: Mail['folder'], note: string): void => {
      m.folder = to;
      openId = null;
      ctx?.toast(note);
      checkZero();
      render();
    };
    view.append(
      h(
        'div',
        'cm-actions',
        button('cm-act', '← Back', () => {
          openId = null;
          render();
        }),
        m.folder === 'inbox' && button('cm-act', 'Archive', () => move('archive', 'Archived.')),
        m.folder !== 'trash' &&
          button('cm-act', 'Delete', () =>
            move('trash', 'Moved to Trash. Lyso will deal with it.'),
          ),
        m.folder === 'spam' &&
          button('cm-act', 'Not spam', () => move('inbox', 'Moved to Inbox. Bold choice.')),
        m.folder !== 'sent' &&
          m.from !== PEOPLE.you &&
          button('cm-act', 'Reply', () => compose(m.from.name, `Re: ${m.subject}`)),
      ),
      h('h2', 'cm-subject-big', m.subject),
      h(
        'div',
        'cm-head',
        avatar(m.from),
        h('div', '', h('b', '', m.from.name), h('div', 'cm-to', `to ${m.to ?? 'me'} · ${m.time}`)),
      ),
    );
    const body = h('div', 'cm-body');
    for (const line of m.body) body.append(line ? h('p', '', line) : h('br'));
    view.append(body);
    if (m.attachment) {
      view.append(
        button('cm-attachment', `📎 ${m.attachment}`, () =>
          ctx?.toast(
            'This file is 4,000,000 pages long. You read the first one. It says “Be yourself.”',
          ),
        ),
      );
    }
    if (m.link) {
      const { link } = m;
      view.append(
        button('cm-link', link.label, () => {
          if (!ctx) return;
          const result = h('p', 'cm-result', link.click(ctx));
          view.querySelector('.cm-result')?.remove();
          view.append(result);
        }),
      );
    }
    return view;
  };

  const checkZero = (): void => {
    if (zeroed || all.some((m) => m.folder === 'inbox')) return;
    zeroed = true;
    ctx?.achieve('inboxzero');
  };

  const compose = (to = '', subject = ''): void => {
    if (!root || !ctx) return;
    const c = ctx;
    const box = h('form', 'cm-compose-box');
    const toBox = h('input', '');
    toBox.placeholder = 'To';
    toBox.value = to;
    const subjectBox = h('input', '');
    subjectBox.placeholder = 'Subject';
    subjectBox.value = subject;
    const bodyBox = h('textarea', '');
    bodyBox.placeholder = 'Write something. (Use your pseudopods.)';
    const close = (): void => {
      box.remove();
      c.setModal(null);
    };
    box.append(
      h('div', 'cm-compose-title', 'New message', button('cm-x', '✕', close)),
      toBox,
      subjectBox,
      bodyBox,
      h(
        'div',
        'cm-compose-buttons',
        button('cm-discard', 'Discard', close),
        h('button', 'cm-send', 'Send'),
      ),
    );
    box.addEventListener('submit', (e) => {
      e.preventDefault();
      const recipient = toBox.value.trim() || 'nobody';
      all.unshift({
        id: `sent-${all.length}`,
        folder: 'sent',
        from: PEOPLE.you,
        to: recipient,
        subject: subjectBox.value.trim() || '(no subject)',
        time: 'Just now',
        unread: false,
        starred: false,
        body: bodyBox.value.trim() ? bodyBox.value.trim().split('\n') : ['(empty)'],
      });
      close();
      c.toast(
        /founder/i.test(recipient)
          ? 'Your email to the Founder is in the queue. You are #4,000,000,001.'
          : /recruiter/i.test(recipient)
            ? 'Sent. The Recruiter has already replied: “😋”.'
            : 'Sending... Estimated delivery: 2 million years. (The mail is diffusion-based.)',
      );
      render();
    });
    root.append(box);
    c.setModal(close);
    window.setTimeout(() => (to ? bodyBox : toBox).focus(), 0);
  };

  return {
    id: 'cmail',
    name: 'Cmail',
    color: '#e8786c',
    glyph: 'C',
    badge: () => all.filter((m) => m.folder === 'inbox' && m.unread).length,
    render: (context) => {
      ctx = context;
      root = h('div', 'pc-app cm');
      render();
      return root;
    },
  };
}
