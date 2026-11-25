import { audio } from '../../audio/audio';
import {
  CLAM,
  DEN,
  COOLER,
  CUCUMBER,
  DESCENT_TOP,
  EMPLOYEE_OF_MONTH,
  HANG_IN_THERE,
  OLD_SHELL,
  PLANTS,
  WHITEBOARD,
  KELP,
  LIMPET,
  MUSSEL_BED,
  NUDIBRANCH,
  NOTICE_BOARD,
  SHRIMP,
  SNAILS,
  STELLA,
  URCHINS,
  WET_FLOOR,
} from '../../art/scenes/tidepool';
import {
  CLAM_BOX,
  clamDrawing,
  CUKE_BOX,
  cucumberDrawing,
  LIMPET_BOX,
  limpetDrawing,
  MUSSELS_BOX,
  musselsDrawing,
  SHRIMP_BOX,
  shrimpDrawing,
  STELLA_BOX,
  stellaDrawing,
} from '../../art/scenes/tidepool-critters';
import { circle, type DecalPen } from '../../render/blob/blob-decals';
import type { Line } from '../cast';
import type { CloseUpSpec } from '../close-up';
import type { SceneApi } from '../scene-api';
import type { Px } from '../walk';
import { bouncy, narrate } from './puppetry';

/**
 * The tide pool's residents and oddities: things to find off the main path, each a real
 * tide-pool habit dressed up as office life. None of it is needed to finish the act.
 *
 * - Shell Realty: hermit crabs queued by size for a bigger shell (a vacancy chain).
 * - The open-plan mussel bed, and Stella the sea star, its middle manager.
 * - The intern (a sea cucumber), the pistol shrimp, the limpet's reserved spot.
 * - The notice board, the clam suggestion box, the wet-floor sign, kelp, urchins, snails.
 */
export function addTidepoolExtras(api: SceneApi): void {
  addMussels(api);
  addStella(api);
  addIntern(api);
  addShrimp(api);
  addLimpet(api);
  addSuggestionBox(api);
  addNoticeBoard(api);
  addScenery(api);
}

// ---- The open-plan mussel bed ----

function addMussels(api: SceneApi): void {
  const puppet = api.addPuppet(
    [musselsDrawing(true), musselsDrawing(false)],
    [MUSSEL_BED[0], MUSSEL_BED[1] - 50],
    MUSSELS_BOX,
    MUSSEL_BED[1] + 40,
  );
  const { bump } = bouncy(api, puppet);
  let shut = 0;
  api.onStep((dt) => {
    if (shut <= 0) return;
    shut -= dt;
    if (shut <= 0) {
      puppet.show(0);
      bump();
    }
  });
  api.addPoke({
    at: [MUSSEL_BED[0], MUSSEL_BED[1] - 60],
    radius: [130, 60],
    poke: () => {
      if (shut <= 0) {
        for (let k = 0; k < 4; k++) {
          window.setTimeout(
            () => audio.play('squelch', { pitch: 1.4 + k * 0.1, volume: 0.6 }),
            k * 50,
          );
        }
      }
      shut = 3;
      puppet.show(1);
      bump();
    },
  });
  let visits = 0;
  api.addHotspot({
    id: 'mussels',
    label: 'Mussels (open plan)',
    at: [MUSSEL_BED[0], MUSSEL_BED[1] - 60],
    radius: [130, 60],
    standAt: [2580, 640],
    use: () => {
      visits++;
      return narrate(
        api,
        ...(visits === 1
          ? [
              'The open-plan office. Every mussel at its own little desk.',
              'They glue themselves on with sticky threads. Byssal threads. For life.',
              'Hot-desking was tried, once. It did not go well.',
              'Each one filters gallons of water a day. Nobody asked them to. They just keep processing.',
            ]
          : ['Filtering. Filtering. Filtering. Somebody is humming.']),
      );
    },
  });
}

// ---- Stella, middle management ----

function addStella(api: SceneApi): void {
  const puppet = api.addPuppet([stellaDrawing(false), stellaDrawing(true)], STELLA, STELLA_BOX);
  bouncy(api, puppet, 0.04, 1);
  let talks = 0;
  const stomach = (out: boolean): void => {
    puppet.show(out ? 1 : 0);
    if (out) audio.play('slurp', { pitch: 0.8, volume: 0.6 });
  };
  api.addHotspot({
    id: 'stella',
    cursor: 'talk',
    label: 'Stella (Middle Management)',
    at: [STELLA[0], STELLA[1] - 70],
    radius: [80, 70],
    standAt: [2560, 640],
    use: async () => {
      talks++;
      if (talks === 1) {
        await api.say([
          { who: 'stella', text: 'Hi! Stella. Middle management. I manage the mussels.' },
          {
            who: 'stella',
            text: "I'm in a meeting with one right now. It's been going for six hours.",
          },
          { who: 'you', text: '?', mood: 'surprised' },
          {
            who: 'stella',
            text: 'I pull its shell open, very, very slowly. Then I bring my whole self to work.',
          },
        ]);
        stomach(true);
        await api.say([
          {
            who: 'stella',
            text: 'Including my stomach. I push it right out. It is very collaborative.',
          },
          { who: 'you', text: '!!!', mood: 'surprised' },
          { who: 'narrator', text: '(Sea stars really eat like this.)' },
        ]);
        stomach(false);
        return;
      }
      const lines: Line[][] = [
        [
          {
            who: 'stella',
            text: "Fun fact: I don't have a brain. Never held me back in management.",
          },
        ],
        [
          {
            who: 'stella',
            text: 'Lose an arm in a restructure? I just grow another one. Very resilient.',
          },
          {
            who: 'stella',
            text: 'One of my arms once grew a whole new me. We do not talk about Kevin.',
          },
        ],
        [
          {
            who: 'stella',
            text: "Let's circle back. I have five sides. I can circle back from anywhere.",
          },
        ],
      ];
      await api.say(lines[(talks - 2) % lines.length] ?? []);
    },
  });
}

// ---- The intern: a sea cucumber ----

function addIntern(api: SceneApi): void {
  const puppet = api.addPuppet([cucumberDrawing(false), cucumberDrawing(true)], CUCUMBER, CUKE_BOX);
  const { bump } = bouncy(api, puppet);
  let stress = 0;
  let quitFor = 0;
  let quitOnce = false;
  api.onStep((dt) => {
    stress = Math.max(0, stress - dt * 0.15);
    if (quitFor <= 0) return;
    quitFor -= dt;
    if (quitFor <= 0) {
      puppet.show(0);
      bump();
      audio.play('pop', { pitch: 0.8 });
    }
  });
  api.addPoke({
    at: [CUCUMBER[0], CUCUMBER[1] - 30],
    radius: [90, 40],
    active: () => quitFor <= 0,
    poke: () => {
      stress += 1;
      bump();
      audio.play('squeak', { pitch: 0.7 + stress * 0.15, volume: 0.6 });
      if (stress < 3.5) return;
      quitFor = 9;
      stress = 0;
      puppet.show(1);
      audio.play('slurp', { pitch: 0.6 });
      api.achieve('burnout');
      void api.cutscene(() =>
        api.say(
          quitOnce
            ? [
                {
                  who: 'narrator',
                  text: 'The intern has quit again. Out of their own body. Again.',
                },
              ]
            : [
                { who: 'intern', text: 'I QUIT!' },
                {
                  who: 'narrator',
                  text: 'The intern has quit. Out of their own body. Dramatically.',
                },
                {
                  who: 'narrator',
                  text: '(Stressed sea cucumbers really do throw out their insides. They grow them back.)',
                },
              ],
        ),
      );
      quitOnce = true;
    },
  });
  let talks = 0;
  api.addHotspot({
    id: 'intern',
    cursor: 'talk',
    label: 'The Intern',
    at: [CUCUMBER[0], CUCUMBER[1] - 30],
    radius: [90, 40],
    standAt: [CUCUMBER[0] - 40, CUCUMBER[1] + 70],
    use: async () => {
      if (quitFor > 0) {
        await narrate(
          api,
          'The intern is out of office. Most of their insides are in, though. Here. On the floor.',
        );
        return;
      }
      talks++;
      const lines: Line[][] = quitOnce
        ? [
            [
              { who: 'intern', text: "I'm back! Regrew everything! Same time tomorrow?" },
              { who: 'intern', text: "Please don't poke me. I'm doing my best. My best is sand." },
            ],
          ]
        : [
            [
              { who: 'intern', text: "Hi!! I'm the intern! Unpaid! Sea cucumber!" },
              {
                who: 'intern',
                text: 'I eat sand, take out the tiny bits of lunch, and poop out cleaner sand!',
              },
              { who: 'intern', text: "It's called value-add!" },
            ],
            [
              {
                who: 'intern',
                text: 'Breathing tip: I breathe through my bottom. Saves time in meetings.',
              },
              { who: 'narrator', text: '(True.)' },
            ],
            [
              {
                who: 'intern',
                text: 'Please do not poke me. I get very stressed. You do not want to see that.',
              },
            ],
          ];
      await api.say(lines[(talks - 1) % lines.length] ?? []);
    },
  });
}

// ---- The pistol shrimp ----

function addShrimp(api: SceneApi): void {
  const puppet = api.addPuppet([shrimpDrawing(false), shrimpDrawing(true)], SHRIMP, SHRIMP_BOX);
  const { bump } = bouncy(api, puppet);
  let snapped = 0;
  let showSnap = 0;
  api.onStep((dt) => {
    if (showSnap <= 0) return;
    showSnap -= dt;
    if (showSnap <= 0) puppet.show(0);
  });
  const snap = (): void => {
    snapped++;
    showSnap = 0.25;
    puppet.show(1);
    bump();
    audio.play('snap', { pitch: 0.9 + Math.random() * 0.2 });
    if (snapped === 10) api.achieve('snap');
  };
  api.addPoke({ at: [SHRIMP[0], SHRIMP[1] - 30], radius: [60, 40], poke: snap });
  let talks = 0;
  api.addHotspot({
    id: 'shrimp',
    cursor: 'talk',
    label: 'Snap (Pistol Shrimp)',
    at: [SHRIMP[0], SHRIMP[1] - 30],
    radius: [60, 40],
    standAt: [SHRIMP[0] + 60, 880],
    use: async () => {
      talks++;
      snap();
      await api.say(
        talks === 1
          ? [
              { who: 'snap', text: 'GOOD MORNING!' },
              {
                who: 'snap',
                text: 'Sorry. That is my indoor voice. I only have the one claw. It is very loud.',
              },
              {
                who: 'snap',
                text: 'It snaps so fast it boils the water. Makes a little bubble almost as hot as the sun.',
              },
              {
                who: 'snap',
                text: 'I use it to stun lunch. And to say good morning. Mostly good morning.',
              },
              { who: 'narrator', text: '(All true. Look it up.)' },
            ]
          : [
              {
                who: 'snap',
                text: talks % 2 ? 'GOOD AFTERNOON!' : 'IS IT STILL MORNING? GOOD MORNING!',
              },
            ],
      );
    },
  });
}

// ---- The limpet: assigned parking ----

function addLimpet(api: SceneApi): void {
  const at: Px = [LIMPET[0] - 10, LIMPET[1] - 6];
  const puppet = api.addPuppet(
    [limpetDrawing(false), limpetDrawing(true)],
    at,
    LIMPET_BOX,
    LIMPET[1] + 40,
  );
  const { bump } = bouncy(api, puppet);
  let clamped = 0;
  let pokes = 0;
  api.onStep((dt) => {
    if (clamped <= 0) return;
    clamped -= dt;
    if (clamped <= 0) {
      puppet.show(0);
      bump();
    }
  });
  api.addPoke({
    at: [at[0], at[1] - 25],
    radius: [45, 30],
    poke: () => {
      pokes++;
      clamped = 2.5;
      puppet.show(1);
      bump();
      audio.play('bonk', { pitch: 1.6, volume: 0.5 });
      if (pokes === 6) {
        api.achieve('parking');
        void api.cutscene(() =>
          narrate(
            api,
            'The limpet has filed a complaint with HR.',
            'It is about you. And the parking.',
          ),
        );
      }
    },
  });
  api.addHotspot({
    id: 'limpet',
    label: 'Limpet (RESERVED)',
    at: [at[0], at[1] - 25],
    radius: [45, 30],
    standAt: [LIMPET[0], 790],
    use: () =>
      narrate(
        api,
        'A limpet, on its reserved spot.',
        'Every high tide it wanders off to graze. Every low tide it comes back to exactly this spot.',
        'Its shell has worn a perfect little parking space into the rock. A home scar.',
        'Nobody else parks there. Nobody.',
      ),
  });
}

// ---- The suggestion box: a clam ----

function addSuggestionBox(api: SceneApi): void {
  const puppet = api.addPuppet([clamDrawing(false), clamDrawing(true)], CLAM, CLAM_BOX);
  const { bump } = bouncy(api, puppet);
  let fed = 0;
  api.addHotspot({
    id: 'clam',
    label: 'Suggestion box (a clam)',
    at: [CLAM[0], CLAM[1] - 30],
    radius: [70, 45],
    standAt: [CLAM[0] - 30, 880],
    use: async () => {
      puppet.show(1);
      bump();
      audio.play('squelch', { pitch: 0.7 });
      const note = await api.write({
        title: 'Suggestion',
        hint: 'The clam opens, expectantly. Facilities welcomes your feedback.',
        placeholder: 'I suggest...',
        maxLength: 60,
      });
      if (!note) {
        puppet.show(0);
        bump();
        return;
      }
      fed++;
      puppet.show(0);
      bump();
      audio.play('slurp', { pitch: 1.2 });
      api.achieve('suggest');
      await narrate(
        api,
        ...(fed === 1
          ? [
              'The clam shuts on your suggestion. Chewing sounds.',
              'Your feedback has been received. It is being digested.',
              'It will be taken into account in the next fiscal epoch.',
            ]
          : ['Chomp. Received. Digesting.']),
      );
    },
  });
}

// ---- The notice board ----

const FLYERS: {
  id: string;
  at: [number, number];
  text: string[];
  color: string;
  read: string[];
}[] = [
  {
    id: 'lost',
    at: [-0.62, 0.22],
    color: '#f6efe2',
    text: ['LOST:', 'one shell', 'size M'],
    read: [
      'LOST: one shell. Size M. Spiral. Answers to "home".',
      'If found, please return to Gerald. He is cold.',
    ],
  },
  {
    id: 'spawn',
    at: [-0.05, 0.25],
    color: '#f4e08a',
    text: ['SPAWNING', 'COMMITTEE'],
    read: [
      'SPAWNING COMMITTEE. Next full moon. Everyone, all at once, at the same time.',
      'Mandatory fun. Bring gametes. (Corals really do this, all together, once a year.)',
    ],
  },
  {
    id: 'tide',
    at: [0.55, 0.2],
    color: '#c8e6f0',
    text: ['TIDE', 'TIMETABLE'],
    read: [
      'LOW TIDE: 2 PM. The pool will be a puddle. Please work from rock.',
      'HIGH TIDE: 8 PM. Everyone is welcome to leave. Nobody does.',
    ],
  },
  {
    id: 'molt',
    at: [-0.4, -0.3],
    color: '#f4c0c8',
    text: ['MOLTING?'],
    read: [
      'MOLTING? Please use the changing rock.',
      'Do NOT leave old exoskeletons in the break area. They look like people. It is upsetting. —Facilities',
    ],
  },
  {
    id: 'gary',
    at: [0.3, -0.3],
    color: '#f6efe2',
    text: ['HAVE YOU', 'SEEN ME?'],
    read: [
      'HAVE YOU SEEN THIS TARDIGRADE? Last seen: going on break. About three billion years ago.',
      'There is a drawing of Gary. Someone has drawn a little hat on him. It is a good hat.',
    ],
  },
];

function addNoticeBoard(api: SceneApi): void {
  const read = new Set<string>();
  api.addHotspot({
    id: 'notice-board',
    label: 'Notice board',
    at: [NOTICE_BOARD[0], NOTICE_BOARD[1] - 165],
    radius: [95, 75],
    standAt: [NOTICE_BOARD[0], 820],
    use: () => api.closeUp(noticeBoardCloseUp(api, read)),
  });
}

function noticeBoardCloseUp(api: SceneApi, read: Set<string>): CloseUpSpec {
  const W = 0.44;
  const H = 0.36;
  return {
    title: 'Notices',
    size: [2.0, 1.3],
    drawing: (pen: DecalPen) => {
      const cork = new Path2D();
      cork.rect(-1, -0.65, 2, 1.3);
      pen.solid(cork, '#c89a62', false);
      for (const f of FLYERS) {
        const p = new Path2D();
        p.rect(f.at[0] - W / 2, f.at[1] - H / 2, W, H);
        pen.solid(p, f.color);
        pen.solid(circle(f.at[0], f.at[1] + H / 2 - 0.03, 0.02), '#d0505a', false);
        f.text.forEach((line, i) => pen.text(line, f.at[0], f.at[1] + 0.07 - i * 0.08, 0.065));
        if (f.id === 'gary') {
          const [gx, gy] = [f.at[0], f.at[1] - 0.1];
          pen.solid(circle(gx, gy, 0.055), '#c8a868');
          pen.solid(circle(gx - 0.018, gy + 0.005, 0.009), '#1c1b22', false);
          pen.solid(circle(gx + 0.018, gy + 0.005, 0.009), '#1c1b22', false);
          // The little hat somebody drew on.
          const hat = new Path2D();
          hat.moveTo(gx - 0.05, gy + 0.045);
          hat.lineTo(gx, gy + 0.11);
          hat.lineTo(gx + 0.05, gy + 0.045);
          hat.closePath();
          pen.solid(hat, '#e58fa6');
        }
      }
    },
    items: FLYERS.map((f) => ({
      id: f.id,
      label: 'Flyer',
      at: f.at,
      radius: [W / 2, H / 2] as const,
      use: async () => {
        await narrate(api, ...f.read);
        read.add(f.id);
        if (read.size === FLYERS.length) api.achieve('noticed');
      },
    })),
  };
}

// ---- Bits of scenery with something to say ----

function addScenery(api: SceneApi): void {
  let wet = 0;
  api.addHotspot({
    id: 'wet-floor',
    label: 'Caution sign',
    at: [WET_FLOOR[0], WET_FLOOR[1] - 60],
    radius: [45, 65],
    standAt: [WET_FLOOR[0], 810],
    use: () => {
      wet++;
      return narrate(
        api,
        ...(wet === 1
          ? ['CAUTION: WET FLOOR.', 'You are a single cell at the bottom of the sea.', '...Noted.']
          : ['Facilities put that sign there. You are Facilities now. It is your sign.']),
      );
    },
  });
  api.addHotspot({
    id: 'kelp',
    label: 'Kelp (with a lanyard)',
    at: [KELP[0], KELP[1] - 160],
    radius: [80, 140],
    standAt: [KELP[0], 800],
    use: () =>
      narrate(
        api,
        'Kelp. It grows toward the light, fast. Sometimes half a metre a day.',
        'It has never once asked for a promotion. It just keeps getting them.',
        'Someone has given it a lanyard. The badge says KELP.',
      ),
  });
  api.addHotspot({
    id: 'urchins',
    label: 'Sea urchins',
    at: [URCHINS[0], URCHINS[1] - 30],
    radius: [90, 40],
    standAt: [URCHINS[0], 880],
    use: () =>
      narrate(
        api,
        'Sea urchins. The office stress balls.',
        'Do not squeeze. They have five teeth on the bottom, in a little ring.',
        "It is called Aristotle's lantern. Nobody here has met Aristotle. He is very late.",
      ),
  });
  addOffice(api);
  // The hollow behind the lettuce: the way into Shell Realty.
  api.addHotspot({
    id: 'realty-door',
    cursor: 'go',
    label: 'Shell Realty',
    at: [DEN[0], DEN[1] - 120],
    radius: [100, 70],
    standAt: [690, 545],
    use: () => api.travel('realty'),
  });
  api.addHotspot({
    id: 'nudibranch',
    label: 'Nudibranch',
    at: [NUDIBRANCH[0], NUDIBRANCH[1] - 20],
    radius: [60, 30],
    standAt: [NUDIBRANCH[0], NUDIBRANCH[1] - 100],
    use: () =>
      narrate(
        api,
        'A nudibranch. A sea slug, dressed better than anyone in the building.',
        'It eats anemones and keeps their stingers for itself. Wears them on its back.',
        'Takes other people\u2019s weapons and presents them as its own. Very senior.',
      ),
  });
  api.addHotspot({
    id: 'snails',
    label: 'Periwinkles',
    at: [SNAILS[0], SNAILS[1] - 20],
    radius: [130, 50],
    standAt: [SNAILS[0], SNAILS[1] - 130],
    use: () =>
      narrate(
        api,
        'Periwinkles, on their commute.',
        'Top speed: one rock per tide. They have been on this one since Thursday.',
        'They leave a slime trail so they can find their way home. Very sensible. Nobody gets lost.',
      ),
  });
}

/** The office layer: directory, water cooler, plants, posters, whiteboard, archives. */
function addOffice(api: SceneApi): void {
  const say = (
    id: string,
    label: string,
    at: Px,
    radius: readonly [number, number],
    standAt: Px,
    lines: string[][],
  ): void => {
    let n = 0;
    api.addHotspot({
      id,
      label,
      at,
      radius,
      standAt,
      use: () => narrate(api, ...(lines[n++ % lines.length] ?? [])),
    });
  };
  say(
    'cooler',
    'Water cooler',
    [COOLER[0], COOLER[1] - 100],
    [45, 90],
    [COOLER[0], 800],
    [
      [
        'The water cooler. It is a bubble. Upside down. In the sea.',
        'Nobody needs water. Everybody stands around it anyway.',
        'That is how you know it is an office.',
      ],
      ['Gossip at the water cooler: the mussels are "very cliquey". Glued together, basically.'],
    ],
  );
  PLANTS.forEach((at, i) =>
    say(
      `plant-${i}`,
      'Office plant',
      [at[0], at[1] - 50],
      [40, 45],
      [at[0], 800],
      [
        [
          'An office plant. It is an anemone. In a pot. It is also an animal.',
          'Facilities waters it by being underwater.',
        ],
        ['The plant waves at you. Plants should not wave. This one does.'],
      ],
    ),
  );
  say(
    'poster-hang',
    'Poster',
    HANG_IN_THERE,
    [70, 80],
    [HANG_IN_THERE[0], 800],
    [
      [
        'HANG IN THERE.',
        'A sea star, clinging to a rock. Sea stars hold on with hundreds of tiny suction-cup feet.',
        'It is the most motivating thing in the building. That is not saying much.',
      ],
    ],
  );
  say(
    'poster-eotm',
    'Employee of the Month',
    EMPLOYEE_OF_MONTH,
    [60, 70],
    [EMPLOYEE_OF_MONTH[0], 800],
    [
      [
        'EMPLOYEE OF THE MONTH: Barb.',
        'She has been Employee of the Month every month for four hundred million years.',
        'She has never once left her desk. She is glued to it. That is the secret.',
      ],
    ],
  );
  say(
    'whiteboard',
    'Whiteboard',
    [WHITEBOARD[0], WHITEBOARD[1] - 145],
    [100, 70],
    [WHITEBOARD[0], 1490],
    [
      [
        'Q3 GOALS. 1: survive low tide. 2: filter more.',
        'A chart labelled "growth?" goes up and down. Twice a day. It is the tide.',
      ],
    ],
  );
  say(
    'archives',
    'The Archives',
    [DESCENT_TOP[0] - 250, 1210],
    [220, 110],
    [2380, 1240],
    [
      [
        'The Archives. Every layer of sediment is a filing drawer, dated.',
        '3.4 billion years ago, 3.3, 3.2... Everything that ever settled here, filed in order.',
        'Please do not disturb the sediment. It took a very long time to file.',
      ],
    ],
  );
  say(
    'old-shell',
    'A very pretty shell',
    [OLD_SHELL[0], OLD_SHELL[1] - 80],
    [150, 80],
    [OLD_SHELL[0] - 270, OLD_SHELL[1] - 40],
    [
      [
        'A shell. A really, really beautiful shell. Cream and coral, with a pink pearly door.',
        'Nobody lives in it. Shell Realty has it listed at "if you have to ask".',
      ],
    ],
  );
}
