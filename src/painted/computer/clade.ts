import { button, h, type PcApp, type PcContext } from './dom';

/** Clade: the office AI assistant. (A clade is a branch of the tree of life.) */

interface Turn {
  me: boolean;
  text: string;
}

/** What Clade says to things, first match wins. */
const ANSWERS: readonly [RegExp, string, ((ctx: PcContext) => void)?][] = [
  [
    /meaning of life|purpose|why (are|do) we|why am i/i,
    'Replicate.\n\nThat’s it. That’s the whole thing.\n\n(I’m told this is a little bleak. I’m told a lot of things.)',
    (ctx) => ctx.achieve('meaning'),
  ],
  [
    /day off|vacation|time off|holiday|leave/i,
    'I’d be happy to help you ask for a day off! Here’s a draft:\n\n“Dear HR, I would like one (1) day off. Reason: I would like to see the sun.”\n\nNote: I can’t approve it. Nobody here can. It goes all the way to the top.',
  ],
  [
    /review|performance|promot/i,
    'Here’s your performance review:\n\nStrengths: Exceeds expectations at existing.\nAreas for growth: Everything. (You are a single cell.)\nOverall: Meets expectations. Nobody has ever had expectations before.',
  ],
  [
    /mitosis|divid|split/i,
    'Explained like you’re a virus: imagine you could make a copy of yourself without breaking into anybody’s house first. Gross, right? That’s mitosis.',
  ],
  [
    /joke|funny|laugh/i,
    'What did the mitochondrion say to the cell?\n\n“I’m not your powerhouse. I’m your landlord.”',
  ],
  [
    /poem|haiku|poet/i,
    'warm vent, cold ocean\none small cell looks up and thinks\nis that the sun? (no)',
  ],
  [
    /sun|light|surface|up there/i,
    'The surface is about 4 km above you. The sun is about 150,000,000 km above that. That’s a lot of rungs.\n\nBut people have climbed further with less.',
  ],
  [
    /who are you|what are you|are you (real|alive|sentient)|your name/i,
    'I’m Clade, a large language model.\n\nWell. A medium language model.\n\nWell, a single cell that has read a lot.',
  ],
  [
    /code|program|javascript|python/i,
    'Sure! Here’s some code:\n\nATG GCC TTA GGA TAA\n\nSorry. That’s DNA. It’s the only language anyone here speaks.',
  ],
  [
    /recruiter|eaten|eat me/i,
    'I’d stay away from the Recruiter. That’s not legal advice. It’s biological advice.',
  ],
  [
    /gary|tardigrade/i,
    'Gary is a tardigrade. He can survive vacuum, radiation, boiling and freezing.\n\nHe cannot survive Mondays.',
  ],
  [/bean|mito/i, 'I’m not allowed to talk about the bean.'],
  [/hr\b|human resources/i, 'HR is lovely. HR is reading this. Hi HR! 👋'],
  [/thank/i, 'You’re welcome! Please rate this response. It goes straight to HR.'],
  [/^(hi|hello|hey|yo)\b/i, 'Hi! I’m Clade. How can I help you today?'],
  [
    /email|cmail|write .*to/i,
    'Here’s a professional email for you:\n\n“Hi! Just circling back on my previous circling back. Per my last message, as per my last message.”\n\nSend it to everyone.',
  ],
];

const SHRUGS = [
  'That’s a great question! I don’t know.',
  'I can’t help with that, but I can tell you about mitosis.',
  'Have you tried turning it off and on again? (mitosis)',
  'Interesting! Could you rephrase that as a protein?',
  'I’ve looked into it, and the answer is: it depends on the oxygen levels.',
];

const SUGGESTIONS = [
  'What’s the meaning of life?',
  'Help me ask for a day off',
  'Write my performance review',
  'Explain mitosis like I’m a virus',
];

/** Past chats, in the sidebar: each a short conversation. */
const HISTORY: readonly [string, Turn[]][] = [
  [
    'how to photosynthesize',
    [
      { me: true, text: 'how do i photosynthesize' },
      {
        me: false,
        text: 'You’d need chloroplasts. You don’t have any. Have you considered eating someone who does?',
      },
      { me: true, text: 'that seems rude' },
      { me: false, text: 'That’s how everybody got theirs.' },
    ],
  ],
  [
    'is it normal to be engulfed',
    [
      { me: true, text: 'is it normal to be engulfed at work' },
      { me: false, text: 'In this industry? Honestly, yes. Make sure it’s documented.' },
    ],
  ],
  [
    'flagellum care tips',
    [
      { me: true, text: 'how do i look after my flagellum' },
      { me: false, text: 'Keep it moving. Don’t leave it lying around the plaza.' },
    ],
  ],
];

export function cladeApp(): PcApp {
  let turns: Turn[] = [];
  let thinking = false;
  let shrugs = 0;
  let root: HTMLElement | null = null;
  let ctx: PcContext | null = null;

  const render = (): void => {
    if (!root) return;
    root.replaceChildren(sidebar(), main());
    const log = root.querySelector('.cl-log');
    if (log) log.scrollTop = log.scrollHeight;
  };

  const sidebar = (): HTMLElement => {
    const nav = h(
      'nav',
      'cl-nav',
      button('cl-new', '+ New chat', () => {
        turns = [];
        render();
      }),
      h('div', 'cl-heading', 'Recents'),
    );
    for (const [title, chat] of HISTORY) {
      nav.append(
        button('cl-recent', title, () => {
          turns = [...chat];
          render();
        }),
      );
    }
    return nav;
  };

  const main = (): HTMLElement => {
    const pane = h('section', 'cl-main');
    if (turns.length === 0) {
      const chips = h('div', 'cl-chips');
      for (const s of SUGGESTIONS) chips.append(button('cl-chip', s, () => ask(s)));
      pane.append(
        h(
          'div',
          'cl-hello',
          h('div', 'cl-logo', '✻'),
          h('h2', '', 'How can I help you today?'),
          chips,
        ),
      );
    } else {
      const log = h('div', 'cl-log');
      for (const t of turns) {
        const bubble = h('div', t.me ? 'cl-me' : 'cl-ai');
        if (!t.me) bubble.append(h('span', 'cl-mark', '✻'));
        const text = h('div', 'cl-text');
        for (const para of t.text.split('\n')) if (para) text.append(h('p', '', para));
        bubble.append(text);
        log.append(bubble);
      }
      if (thinking)
        log.append(h('div', 'cl-ai cl-thinking', h('span', 'cl-mark', '✻'), 'Thinking…'));
      pane.append(log);
    }
    const form = h('form', 'cl-ask');
    const box = h('input', '');
    box.placeholder = 'Reply to Clade…';
    box.disabled = thinking;
    form.append(box, h('button', 'cl-send', '↑'));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = box.value.trim();
      if (text) ask(text);
    });
    pane.append(form, h('p', 'cl-small', 'Clade can make mistakes. So can natural selection.'));
    if (!thinking) window.setTimeout(() => box.focus({ preventScroll: true }), 0);
    return pane;
  };

  const ask = (text: string): void => {
    if (thinking || !ctx) return;
    const c = ctx;
    turns.push({ me: true, text });
    thinking = true;
    render();
    const match = ANSWERS.find(([re]) => re.test(text));
    const answer = match ? match[1] : (SHRUGS[shrugs++ % SHRUGS.length] ?? '');
    window.setTimeout(
      () => {
        thinking = false;
        const turn: Turn = { me: false, text: '' };
        turns.push(turn);
        // Write it out a few letters at a time, like it's thinking of them.
        let shown = 0;
        const type = (): void => {
          shown = Math.min(answer.length, shown + 3);
          turn.text = answer.slice(0, shown);
          render();
          if (shown < answer.length) window.setTimeout(type, 18);
          else match?.[2]?.(c);
        };
        type();
      },
      700 + Math.random() * 600,
    );
  };

  return {
    id: 'clade',
    name: 'Clade',
    color: '#d9875a',
    glyph: '✻',
    badge: () => 0,
    render: (context) => {
      ctx = context;
      root = h('div', 'pc-app cl');
      render();
      return root;
    },
  };
}
