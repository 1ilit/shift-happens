import { avatar, button, h, PEOPLE, type PcApp, type PcContext, type Person } from './dom';

/** Slime: the office chat, named after the slime mould (the original group chat). */

interface Post {
  from: Person;
  text: string;
  time: string;
  reactions?: [string, number, boolean][];
}

interface Room {
  id: string;
  /** Channels start with #; direct messages are a person's name. */
  label: string;
  dm?: Person;
  topic: string;
  unread: number;
  posts: Post[];
  /** Who might answer when you post, and what they might say. */
  replies: [Person, string][];
  /** Someone who is always about to say something. */
  typing?: Person;
}

function rooms(): Room[] {
  const P = PEOPLE;
  return [
    {
      id: 'general',
      label: '# general',
      topic: 'Company-wide. Be nice. Do not eat each other.',
      unread: 3,
      posts: [
        {
          from: P.hr,
          text: 'Everyone please welcome our newest Intern! 👋 Say hi!',
          time: '8:59 AM',
          reactions: [
            ['👋', 12, false],
            ['🦠', 4, false],
          ],
        },
        { from: P.pam, text: 'hiiiii 💚 welcome!!', time: '9:00 AM' },
        { from: P.steve, text: 'hi. watch out for the recruiter. just saying', time: '9:00 AM' },
        { from: P.kevin, text: 'hi', time: '9:01 AM' },
        { from: P.kevin2, text: 'hi (the other one)', time: '9:01 AM' },
        {
          from: P.recruiter,
          text: 'Welcome!! You look delicious. DELIGHTFUL. You look delightful.',
          time: '9:01 AM',
          reactions: [['😬', 9, false]],
        },
      ],
      replies: [
        [P.pam, 'omg same'],
        [P.hr, 'Love the energy! Let’s take this offline.'],
        [P.kevin, 'agreed'],
        [P.kevin2, 'agreed (the other one)'],
        [P.recruiter, '😋'],
      ],
    },
    {
      id: 'announcements',
      label: '# announcements',
      topic: 'Read-only. Mostly HR. Once, the Founder.',
      unread: 1,
      posts: [
        {
          from: P.founder,
          text: 'Keep climbing.',
          time: '📌 Pinned',
          reactions: [['🙏', 4000000, false]],
        },
        {
          from: P.hr,
          text: 'Reminder: the vents in the plaza go off at 9 sharp. Please do not stand on the vents. Please do not stand on each other.',
          time: '8:30 AM',
        },
        {
          from: P.hr,
          text: 'The printer is out of order. It is trying to become two printers. Please give it space.',
          time: '8:45 AM',
          reactions: [['🙏', 7, false]],
        },
        {
          from: P.hr,
          text: 'Quarterly Extinction Review is on Wednesday. Attendance is mandatory. Survival is optional.',
          time: '8:50 AM',
          reactions: [['😰', 31, false]],
        },
      ],
      replies: [[P.hr, 'This channel is read-only, sweetie. 💕']],
    },
    {
      id: 'random',
      label: '# random',
      topic: 'Off-topic. Very off-topic. Like, 4 billion years off.',
      unread: 0,
      posts: [
        { from: P.gary, text: 'anyone seen my rock', time: 'Yesterday' },
        { from: P.gary, text: 'nvm im on it', time: 'Yesterday' },
        {
          from: P.pam,
          text: 'the bean is SO rude lol',
          time: '8:20 AM',
          reactions: [['🫘', 6, false]],
        },
        {
          from: P.lyso,
          text: 'who left a protein in the break room fridge. it’s been 2 days. i’m eating it',
          time: '8:22 AM',
        },
        { from: P.steve, text: 'going in circles today. literally.', time: '8:40 AM' },
        { from: P.printer, text: 'PC LOAD LETTER', time: '8:44 AM' },
        { from: P.printer, text: 'PC LOAD LETTER (the other half)', time: '8:44 AM' },
      ],
      replies: [
        [P.gary, 'zzz'],
        [P.steve, 'lol'],
        [P.lyso, 'can i eat that'],
        [P.printer, 'PC LOAD LETTER'],
      ],
    },
    {
      id: 'snacks',
      label: '# snacks',
      topic: 'Lunch is whatever touches you.',
      unread: 0,
      posts: [
        {
          from: P.recruiter,
          text: 'anyone want to grab lunch? 😋 i’ll be the lunch. jk. unless??',
          time: '11:58 AM',
        },
        { from: P.pam, text: 'no', time: '11:58 AM' },
        { from: P.steve, text: 'no', time: '11:58 AM' },
        {
          from: P.lyso,
          text: 'i’ll eat anything',
          time: '11:59 AM',
          reactions: [['👀', 3, false]],
        },
        { from: P.recruiter, text: '...anything?', time: '11:59 AM' },
      ],
      replies: [
        [P.recruiter, 'did someone say lunch'],
        [P.lyso, 'i’ll take it'],
      ],
    },
    {
      id: 'night',
      label: '# night-shift',
      topic: 'For the night crew. Nobody else reads it.',
      unread: 0,
      posts: [
        { from: P.dennis, text: 'anyone there', time: '3:12 AM' },
        { from: P.dennis, text: 'anyone', time: '3:40 AM' },
        { from: P.lumi, text: 'i’m here!! i’m glowing ✨', time: '3:41 AM' },
        { from: P.dennis, text: 'thanks lumi', time: '3:41 AM', reactions: [['✨', 1, false]] },
        { from: P.lyso, text: 'mopping. say hi if you walk past', time: '4:05 AM' },
      ],
      replies: [
        [P.dennis, 'oh. someone read it'],
        [P.lumi, 'hiii ✨'],
      ],
    },
    {
      id: 'dm-hr',
      label: 'HR',
      dm: P.hr,
      topic: 'Direct message',
      unread: 1,
      posts: [{ from: P.hr, text: 'Hi sweetie! Don’t forget to clock in! ⏰', time: '8:59 AM' }],
      replies: [
        [P.hr, 'Noted! I’ll put that in your file. 📁'],
        [P.hr, 'Love that for you!'],
        [P.hr, 'Let’s circle back on that after the Quarterly Extinction Review.'],
      ],
    },
    {
      id: 'dm-pam',
      label: 'Pam',
      dm: P.pam,
      topic: 'Direct message',
      unread: 0,
      posts: [
        { from: P.pam, text: 'omg did u see the bean', time: '9:20 AM' },
        { from: P.pam, text: 'it’s SO rude', time: '9:20 AM' },
        { from: P.pam, text: 'i love it', time: '9:21 AM' },
      ],
      replies: [
        [P.pam, 'omg TELL ME EVERYTHING'],
        [P.pam, 'stop 😂'],
        [P.pam, 'ok but did u see dennis’s reply'],
      ],
    },
    {
      id: 'dm-gary',
      label: 'Gary',
      dm: P.gary,
      topic: 'Direct message · Status: drying out',
      unread: 0,
      posts: [{ from: P.gary, text: 'zzz', time: 'Yesterday' }],
      replies: [
        [P.gary, 'zzz'],
        [P.gary, 'zzzzz'],
        [P.gary, 'told you. eventually.'],
      ],
    },
    {
      id: 'dm-recruiter',
      label: 'The Recruiter',
      dm: P.recruiter,
      topic: 'Direct message',
      unread: 2,
      typing: P.recruiter,
      posts: [
        { from: P.recruiter, text: 'hey 👀', time: '8:41 AM' },
        { from: P.recruiter, text: 'you up?', time: '8:41 AM' },
      ],
      replies: [
        [P.recruiter, '!!!'],
        [P.recruiter, 'where are you right now. for no reason'],
        [P.recruiter, 'can i swing by your desk 😋'],
      ],
    },
  ];
}

/** The time on the computer's clock, for new posts. */
function nowText(ctx: PcContext): string {
  const h24 = Math.floor(ctx.hour) % 24;
  const m = Math.floor((ctx.hour % 1) * 60);
  return `${h24 % 12 === 0 ? 12 : h24 % 12}:${String(m).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`;
}

export function slimeApp(): PcApp {
  const all = rooms();
  let current = all[0]?.id ?? 'general';
  // The room it opens on counts as read.
  if (all[0]) all[0].unread = 0;
  let status = '🦠 Onboarding';
  let root: HTMLElement | null = null;
  let ctx: PcContext | null = null;

  const room = (): Room | undefined => all.find((r) => r.id === current);

  const render = (): void => {
    if (!root) return;
    root.replaceChildren(sidebar(), main());
    const log = root.querySelector('.sl-log');
    if (log) log.scrollTop = log.scrollHeight;
  };

  const sidebar = (): HTMLElement => {
    const nav = h(
      'nav',
      'sl-nav',
      h('div', 'sl-workspace', 'Life, Inc.', h('span', 'sl-status', status)),
      h('div', 'sl-heading', 'Channels'),
    );
    const item = (r: Room): HTMLElement =>
      button(
        `sl-room${r.id === current ? ' active' : ''}${r.unread ? ' unread' : ''}`,
        h(
          'span',
          '',
          r.dm ? avatar(r.dm, 'sl-mini') : null,
          r.label,
          r.unread ? h('b', '', String(r.unread)) : null,
        ),
        () => {
          current = r.id;
          r.unread = 0;
          render();
        },
      );
    for (const r of all.filter((x) => !x.dm)) nav.append(item(r));
    nav.append(h('div', 'sl-heading', 'Direct messages'));
    for (const r of all.filter((x) => x.dm)) nav.append(item(r));
    return nav;
  };

  const postView = (p: Post): HTMLElement => {
    const reactions = h('div', 'sl-reactions');
    for (const r of p.reactions ?? []) {
      reactions.append(
        button(`sl-reaction${r[2] ? ' mine' : ''}`, `${r[0]} ${r[1].toLocaleString()}`, () => {
          r[2] = !r[2];
          r[1] += r[2] ? 1 : -1;
          render();
        }),
      );
    }
    return h(
      'div',
      'sl-post',
      avatar(p.from),
      h(
        'div',
        '',
        h('div', 'sl-meta', h('b', '', p.from.name), h('span', '', p.time)),
        h('div', 'sl-text', p.text),
        p.reactions?.length ? reactions : null,
      ),
    );
  };

  const main = (): HTMLElement => {
    const r = room();
    const pane = h('section', 'sl-main');
    if (!r) return pane;
    pane.append(h('header', 'sl-header', h('b', '', r.label), h('span', '', r.topic)));
    const log = h('div', 'sl-log');
    for (const p of r.posts) log.append(postView(p));
    pane.append(log);
    if (r.typing) pane.append(h('div', 'sl-typing', `${r.typing.name} is typing…`));
    const form = h('form', 'sl-compose');
    const box = h('input', '');
    box.placeholder = r.id === 'announcements' ? 'Only HR can post here' : `Message ${r.label}`;
    box.disabled = r.id === 'announcements';
    form.append(box, h('button', 'sl-send', 'Send'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = box.value.trim();
      if (!text || !ctx) return;
      send(r, text, ctx);
    });
    pane.append(form);
    window.setTimeout(() => box.focus({ preventScroll: true }), 0);
    return pane;
  };

  const send = (r: Room, text: string, c: PcContext): void => {
    // A few slash commands, like the real thing.
    if (text === '/shrug') text = '¯\\_(ツ)_/¯';
    if (text === '/help') {
      c.toast('Commands: /shrug, /ooo, /divide, /status <text>', 'Slime');
      return;
    }
    if (text === '/ooo') {
      status = '🌴 Out of office (dividing)';
      c.toast('Status set: Out of office. HR has been notified. HR has notified HR.', 'Slime');
      render();
      return;
    }
    if (text.startsWith('/status ')) {
      status = text.slice(8);
      render();
      return;
    }
    if (text === '/divide') {
      r.posts.push({ from: PEOPLE.you, text: '*divides*', time: nowText(c) });
      r.posts.push({ from: PEOPLE.you, text: '*divides* (the other one)', time: nowText(c) });
      render();
      return;
    }
    r.posts.push({ from: PEOPLE.you, text, time: nowText(c) });
    render();
    const pool = r.replies;
    const reply = /lunch|food|eat|hungry/i.test(text)
      ? ([PEOPLE.recruiter, 'did someone say lunch 😋'] as const)
      : pool[Math.floor(Math.random() * pool.length)];
    if (!reply) return;
    window.setTimeout(
      () => {
        r.posts.push({ from: reply[0], text: reply[1], time: nowText(c) });
        if (r.id !== current) r.unread++;
        render();
      },
      900 + Math.random() * 900,
    );
  };

  return {
    id: 'slime',
    name: 'Slime',
    color: '#9cc46a',
    glyph: 'S',
    badge: () => all.reduce((n, r) => n + r.unread, 0),
    render: (context) => {
      ctx = context;
      root = h('div', 'pc-app sl');
      render();
      return root;
    },
  };
}
