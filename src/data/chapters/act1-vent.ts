import type { ChapterDef, Point, Rect } from '../../adventure/types';

/**
 * Act 1, "Onboarding": the hydrothermal vent.
 *
 * Puzzle chain (HR's onboarding checklist):
 * 1. Staff photo: Flash's flash is broken → squeeze under the boulder in the Vent Field
 *    (Amoeba only) → grab the glowbug in the Dark Crevice (dodge the chaser) → Flash takes
 *    your photo → give it to HR.
 * 2. First acquisition: Zip wants out but needs an out-of-office note → sticky note from the
 *    reception desk → Zip lets you absorb them → you unlock the Flagellate.
 * 3. Report to the Recruiter: swim against the current (Flagellate only) → boss: lure the
 *    Recruiter onto erupting vents three times.
 */

/** A slightly narrower-at-the-back floor, like looking into a diorama. */
const FLOOR: Point[] = [
  { x: -6.3, z: 2.6 },
  { x: 6.3, z: 2.6 },
  { x: 5.9, z: -1.5 },
  { x: -5.9, z: -1.5 },
];

/** Walking into these strips at the screen sides leads to the next screen. */
const LEFT_EDGE: Rect = { x0: -7, x1: -5.35, z0: -0.2, z1: 2.6 };
const RIGHT_EDGE: Rect = { x0: 5.35, x1: 7, z0: -0.2, z1: 2.6 };

export const ACT1_VENT: ChapterDef = {
  id: 'act1-vent',
  title: 'Act 1 · Onboarding',
  startForms: ['amoeba'],
  start: { screen: 'pocket', at: { x: -3.5, z: 0.8 } },
  screens: [
    {
      id: 'pocket',
      title: 'Birth Pocket',
      walk: FLOOR,
      decor: [
        { prop: 'rockWall', pos: { x: -7.4, z: -1 }, scale: 1.3 },
        { prop: 'kelp', pos: { x: -4.5, z: -3.5 } },
        { prop: 'kelp', pos: { x: 3.5, z: -4.2 } },
        { prop: 'chimney', pos: { x: 0.5, z: -5 } },
        { prop: 'coral', pos: { x: 4.8, z: -2.2 } },
        { prop: 'anemone', pos: { x: -2, z: 3.3 } },
        { prop: 'pebble', pos: { x: 2.4, z: 3 } },
      ],
      hotspots: [
        {
          id: 'welcome-sign',
          name: 'Sign',
          pos: { x: 2.8, z: -0.8 },
          visual: { kind: 'prop', prop: 'sign' },
          solid: 0.3,
          interactions: [
            {
              actions: [
                {
                  do: 'say',
                  speaker: 'narrator',
                  text: 'WELCOME TO LIFE, INC. Reception → this way.',
                },
                { do: 'say', speaker: 'narrator', text: 'Someone has added in pen: “no refunds.”' },
              ],
            },
          ],
        },
      ],
      exits: [{ id: 'to-reception', rect: RIGHT_EDGE, to: 'reception', spawn: { x: -4.5, z: 1 } }],
      triggers: [
        {
          when: { notFlag: 'introPocket' },
          actions: [
            { do: 'set', flag: 'introPocket' },
            { do: 'say', speaker: 'you', text: '...?', mood: 'surprised' },
            {
              do: 'say',
              speaker: 'narrator',
              text: 'You exist. Congratulations. Click to walk (or WASD). Click things to poke them.',
            },
          ],
        },
      ],
    },
    {
      id: 'reception',
      title: 'Reception',
      walk: FLOOR,
      decor: [
        { prop: 'bottleCap', pos: { x: 1.2, z: -1.6 } },
        { prop: 'kelp', pos: { x: -6, z: -4 } },
        { prop: 'kelp', pos: { x: 5.5, z: -4.5 } },
        { prop: 'chimney', pos: { x: -2.5, z: -6 } },
        { prop: 'anemone', pos: { x: 5, z: 3 } },
        { prop: 'pebble', pos: { x: -4.6, z: 3 } },
      ],
      hotspots: [
        {
          id: 'hr',
          name: 'HR',
          pos: { x: 1.2, z: -2.9 },
          visual: { kind: 'character', id: 'hr' },
          solid: 0.5,
          interactions: [
            {
              use: 'idPhoto',
              actions: [
                { do: 'take', item: 'idPhoto' },
                { do: 'set', flag: 'photoFiled' },
                {
                  do: 'say',
                  speaker: 'hr',
                  text: 'Gorgeous! So startled. Checklist item one: done!',
                  mood: 'happy',
                },
              ],
            },
            {
              when: { notFlag: 'metHR' },
              actions: [
                { do: 'set', flag: 'metHR' },
                {
                  do: 'say',
                  speaker: 'hr',
                  text: 'Oh! The new hire! Welcome to Life, Inc.!',
                  mood: 'happy',
                },
                {
                  do: 'say',
                  speaker: 'hr',
                  text: 'Before you start, your onboarding checklist. Three tiny things!',
                },
                {
                  do: 'say',
                  speaker: 'hr',
                  text: 'One: a staff photo. Flash takes those, just over there.',
                },
                {
                  do: 'say',
                  speaker: 'hr',
                  text: 'Two: your first acquisition. Absorb a coworker! It’s how we grow.',
                  mood: 'happy',
                },
                {
                  do: 'say',
                  speaker: 'hr',
                  text: 'Three: report to the Recruiter for your interview. Easy!',
                },
                { do: 'say', speaker: 'you', text: '...', mood: 'sad' },
              ],
            },
            {
              when: { flag: 'photoFiled', hasForm: 'flagellate', notFlag: 'cleared' },
              actions: [
                { do: 'set', flag: 'cleared' },
                {
                  do: 'say',
                  speaker: 'hr',
                  text: 'Photo, acquisition... you’re cleared! Look at you go!',
                  mood: 'happy',
                },
                {
                  do: 'say',
                  speaker: 'hr',
                  text: 'The Recruiter is past the Vent Field. Swim hard, the current’s strong.',
                },
              ],
            },
            {
              when: { flag: 'cleared' },
              actions: [
                {
                  do: 'say',
                  speaker: 'hr',
                  text: 'The Recruiter is waiting! Past the current!',
                  mood: 'happy',
                },
              ],
            },
            {
              when: { notFlag: 'photoFiled' },
              actions: [
                {
                  do: 'say',
                  speaker: 'hr',
                  text: 'Item one: staff photo! Flash is right over there.',
                },
              ],
            },
            {
              actions: [
                {
                  do: 'say',
                  speaker: 'hr',
                  text: 'Item two: your first acquisition. Find a coworker who wants out!',
                },
              ],
            },
          ],
        },
        {
          id: 'sticky-note',
          name: 'Sticky note',
          pos: { x: 2.1, z: -1.1 },
          visual: { kind: 'prop', prop: 'stickyNote' },
          showWhen: { notFlag: 'gotNote' },
          interactions: [
            {
              actions: [
                { do: 'set', flag: 'gotNote' },
                { do: 'give', item: 'stickyNote' },
                {
                  do: 'say',
                  speaker: 'narrator',
                  text: 'A blank sticky note. HR has thousands. HR won’t notice.',
                },
              ],
            },
          ],
        },
        {
          id: 'flash',
          name: 'Flash',
          pos: { x: -3.2, z: -0.7 },
          visual: { kind: 'character', id: 'flash' },
          solid: 0.55,
          interactions: [
            {
              use: 'glowbug',
              actions: [
                { do: 'take', item: 'glowbug' },
                {
                  do: 'say',
                  speaker: 'flash',
                  text: 'A glowbug! Hold it up... hold still... SMILE!',
                  mood: 'happy',
                },
                { do: 'say', speaker: 'you', text: '!!', mood: 'surprised' },
                { do: 'give', item: 'idPhoto' },
                { do: 'set', flag: 'photoTaken' },
                {
                  do: 'say',
                  speaker: 'flash',
                  text: 'Perfect. You look terrified. Very corporate.',
                  mood: 'smug',
                },
              ],
            },
            {
              when: { flag: 'photoTaken' },
              actions: [
                {
                  do: 'say',
                  speaker: 'flash',
                  text: 'Lovely photo. Take it to HR before it fades!',
                },
              ],
            },
            {
              actions: [
                {
                  do: 'say',
                  speaker: 'flash',
                  text: 'New hire! Photo time! Smile!',
                  mood: 'happy',
                },
                {
                  do: 'say',
                  speaker: 'flash',
                  text: '...Oh no. The flash is broken. It’s always broken.',
                  mood: 'sad',
                },
                {
                  do: 'say',
                  speaker: 'flash',
                  text: 'I need something that glows. There are glowbugs in the dark crevice, under the big boulder.',
                },
              ],
            },
          ],
        },
        {
          id: 'camera',
          name: 'Flash’s camera',
          pos: { x: -1.9, z: 0.2 },
          visual: { kind: 'prop', prop: 'camera', rotation: -0.6 },
          solid: 0.3,
          interactions: [
            {
              actions: [
                {
                  do: 'say',
                  speaker: 'narrator',
                  text: 'A box camera. The flash bulb is cracked. There’s a note: “Needs: GLOW.”',
                },
              ],
            },
          ],
        },
      ],
      exits: [
        { id: 'to-pocket', rect: LEFT_EDGE, to: 'pocket', spawn: { x: 4.5, z: 1 } },
        {
          id: 'to-vents',
          rect: RIGHT_EDGE,
          to: 'vents',
          spawn: { x: -4.5, z: 1.4 },
          when: { flag: 'metHR' },
          blockedText: 'HR waves at you from the desk. Probably say hi first.',
        },
      ],
    },
    {
      id: 'vents',
      title: 'Vent Field',
      walk: FLOOR,
      decor: [
        { prop: 'chimney', pos: { x: -3, z: -4.5 } },
        { prop: 'chimney', pos: { x: 2.5, z: -5.5 } },
        { prop: 'kelp', pos: { x: 6.5, z: -3 } },
        { prop: 'anemone', pos: { x: -1, z: 3.4 } },
        { prop: 'pebble', pos: { x: 3.6, z: 3.2 } },
      ],
      obstacles: [
        { kind: 'vent', id: 'v1', pos: { x: -2.2, z: 0.4 }, radius: 0.55, offset: 0 },
        { kind: 'vent', id: 'v2', pos: { x: 0.9, z: -0.6 }, radius: 0.55, offset: 1.07 },
        { kind: 'vent', id: 'v3', pos: { x: 3.1, z: 1 }, radius: 0.55, offset: 2.13 },
        { kind: 'crack', id: 'boulder', rect: { x0: -7.4, x1: -5.4, z0: -1.4, z1: -0.4 } },
        {
          kind: 'current',
          id: 'rapids',
          rect: { x0: 4.6, x1: 7, z0: -1.6, z1: 2.6 },
          push: { x: -7, z: 0 },
        },
      ],
      mobs: [
        {
          kind: 'spiker',
          id: 'front-patrol',
          path: [
            { x: -3.6, z: 1.9 },
            { x: 3.4, z: 1.9 },
          ],
          speed: 1.7,
        },
        {
          kind: 'spiker',
          id: 'cross-patrol',
          path: [
            { x: 1.9, z: -1.2 },
            { x: 1.9, z: 2.3 },
          ],
          speed: 1.4,
        },
      ],
      hotspots: [
        {
          id: 'zip',
          name: 'Zip',
          pos: { x: -3.3, z: -0.8 },
          visual: { kind: 'character', id: 'zip' },
          showWhen: { notFlag: 'absorbedZip' },
          solid: 0.5,
          interactions: [
            {
              use: 'stickyNote',
              when: { flag: 'metZip' },
              actions: [
                { do: 'take', item: 'stickyNote' },
                {
                  do: 'say',
                  speaker: 'zip',
                  text: 'An out-of-office! “Gone fishing. Literally absorbed.” Perfect.',
                  mood: 'happy',
                },
                {
                  do: 'say',
                  speaker: 'zip',
                  text: 'Okay. Engulf me. Gently. Use the tail, it’s good for currents.',
                },
                {
                  do: 'say',
                  speaker: 'narrator',
                  text: 'You engulf Zip. Zip’s tail is your tail now.',
                },
                { do: 'set', flag: 'absorbedZip' },
                { do: 'unlockForm', form: 'flagellate' },
                {
                  do: 'say',
                  speaker: 'narrator',
                  text: 'Shift (or 2) turns you into a Flagellate: fast, and strong enough to swim the current.',
                },
              ],
            },
            {
              when: { notFlag: 'metZip' },
              actions: [
                { do: 'set', flag: 'metZip' },
                {
                  do: 'say',
                  speaker: 'zip',
                  text: 'Don’t. I’m on my ninth shift today.',
                  mood: 'sad',
                },
                {
                  do: 'say',
                  speaker: 'zip',
                  text: 'I’d quit, but you can’t quit Life, Inc. Unless someone acquires you.',
                },
                {
                  do: 'say',
                  speaker: 'zip',
                  text: 'Then you’re technically on leave. Forever. Bliss.',
                  mood: 'happy',
                },
                {
                  do: 'say',
                  speaker: 'zip',
                  text: 'But I can’t just vanish. I need an out-of-office note. Something sticky.',
                  mood: 'sad',
                },
              ],
            },
            {
              actions: [
                {
                  do: 'say',
                  speaker: 'zip',
                  text: 'Out-of-office note. Sticky. Yellow. Please.',
                  mood: 'sad',
                },
              ],
            },
          ],
        },
      ],
      exits: [
        { id: 'to-reception', rect: LEFT_EDGE, to: 'reception', spawn: { x: 4.5, z: 1 } },
        {
          id: 'to-crevice',
          rect: { x0: -7.4, x1: -6.9, z0: -1.4, z1: -0.4 },
          to: 'crevice',
          spawn: { x: 4.6, z: -0.6 },
        },
        {
          id: 'to-office',
          rect: { x0: 5.35, x1: 7, z0: -1.6, z1: 2.6 },
          to: 'office',
          spawn: { x: -4.5, z: 1 },
          when: { flag: 'cleared' },
          blockedText:
            'You made it through the current! But HR hasn’t cleared you for the interview yet.',
        },
      ],
      triggers: [
        {
          when: { notFlag: 'ventsIntro' },
          actions: [
            { do: 'set', flag: 'ventsIntro' },
            {
              do: 'say',
              speaker: 'narrator',
              text: 'Spikers patrol the Vent Field. Don’t touch them. Vents shimmer, then erupt.',
            },
            {
              do: 'say',
              speaker: 'narrator',
              text: 'That boulder on the left rests on a low gap. Only something squishy could fit under.',
            },
          ],
        },
      ],
    },
    {
      id: 'crevice',
      title: 'Dark Crevice',
      walk: FLOOR,
      decor: [
        { prop: 'rockWall', pos: { x: -6.8, z: -2 }, scale: 1.4 },
        { prop: 'rockWall', pos: { x: -2, z: -4.5 }, scale: 1.6 },
        { prop: 'rockWall', pos: { x: 3.2, z: -4.8 }, scale: 1.5 },
        { prop: 'coral', pos: { x: -4.4, z: 3.2 }, scale: 0.8 },
      ],
      obstacles: [{ kind: 'crack', id: 'boulder', rect: { x0: 5.4, x1: 7.4, z0: -1.4, z1: -0.4 } }],
      mobs: [{ kind: 'chaser', id: 'guard', home: { x: -1.5, z: 1.2 }, sight: 3.2, speed: 2.4 }],
      hotspots: [
        {
          id: 'glowbug',
          name: 'Glowbug',
          pos: { x: -4.4, z: -0.6 },
          visual: { kind: 'prop', prop: 'glowbug' },
          showWhen: { notFlag: 'gotGlow' },
          interactions: [
            {
              actions: [
                { do: 'set', flag: 'gotGlow' },
                { do: 'give', item: 'glowbug' },
                {
                  do: 'say',
                  speaker: 'narrator',
                  text: 'You scoop up the glowbug. It glows brighter. It’s nervous. You relate.',
                },
              ],
            },
          ],
        },
      ],
      exits: [
        {
          id: 'to-vents',
          rect: { x0: 6.9, x1: 7.4, z0: -1.4, z1: -0.4 },
          to: 'vents',
          spawn: { x: -4.9, z: -0.9 },
        },
      ],
      triggers: [
        {
          when: { notFlag: 'creviceIntro' },
          actions: [
            { do: 'set', flag: 'creviceIntro' },
            {
              do: 'say',
              speaker: 'narrator',
              text: 'Something grumpy guards this crevice. If it chases you, hide back under the boulder.',
            },
          ],
        },
      ],
    },
    {
      id: 'office',
      title: 'The Recruiter’s Office',
      walk: FLOOR,
      decor: [
        { prop: 'chimney', pos: { x: -4, z: -4.5 } },
        { prop: 'chimney', pos: { x: 4.5, z: -5 } },
        { prop: 'coral', pos: { x: 6.4, z: -1.5 } },
        { prop: 'rockWall', pos: { x: 7.6, z: 1 }, scale: 1.4 },
      ],
      obstacles: [
        { kind: 'vent', id: 'o1', pos: { x: -1.8, z: -0.4 }, radius: 0.6, offset: 0 },
        { kind: 'vent', id: 'o2', pos: { x: 1.6, z: 1.6 }, radius: 0.6, offset: 1.07 },
        { kind: 'vent', id: 'o3', pos: { x: 3.6, z: -0.6 }, radius: 0.6, offset: 2.13 },
      ],
      mobs: [
        {
          kind: 'recruiter',
          id: 'recruiter',
          home: { x: 3.4, z: 0.6 },
          speed: 2.1,
          hp: 3,
          defeatFlag: 'recruiterDown',
        },
      ],
      hotspots: [],
      exits: [
        {
          id: 'to-vents',
          rect: LEFT_EDGE,
          to: 'vents',
          spawn: { x: 4.5, z: 1 },
          when: { flag: 'recruiterDown' },
        },
      ],
      triggers: [
        {
          when: { notFlag: 'officeIntro' },
          actions: [
            { do: 'set', flag: 'officeIntro' },
            {
              do: 'say',
              speaker: 'recruiter',
              text: 'WELCOME, CANDIDATE! Let’s begin your interview!',
              mood: 'happy',
            },
            {
              do: 'say',
              speaker: 'recruiter',
              text: 'Step one: I absorb you. Step two: there is no step two.',
            },
            {
              do: 'say',
              speaker: 'narrator',
              text: 'The vents here are hot enough to sting even a Recruiter. Lure it onto one as it erupts!',
            },
          ],
        },
        {
          when: { flag: 'recruiterDown', notFlag: 'actDone' },
          actions: [
            { do: 'set', flag: 'actDone' },
            {
              do: 'say',
              speaker: 'recruiter',
              text: 'Hhhff... fine. FINE. You’re hired. Officially.',
              mood: 'sad',
            },
            { do: 'completeChapter' },
          ],
        },
      ],
    },
  ],
};
