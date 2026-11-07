import { audio } from '../../audio/audio';
import { LISTINGS, REALTY_SLOTS, SHELLY, SHELVES, SKYLIGHT } from '../../art/scenes/realty';
import {
  nakedCrabDrawing,
  SHELL_BOX,
  shellDrawing,
  SHELLY_BOX,
  shellyDrawing,
} from '../../art/scenes/tidepool-critters';
import type { SceneApi } from '../scene-api';
import type { Px } from '../walk';
import { bouncy, narrate, tween } from './puppetry';

/**
 * Shell Realty, behind the sea lettuce: Shelly the realtor, the listings, the shells on
 * show, and the queue of hermit crabs waiting for the corner unit (a vacancy chain).
 */
// ---- Shell Realty: the vacancy chain ----

function addQueue(api: SceneApi): void {
  // Each slot: its shell (empty / with a crab / crab hiding), and who's in it.
  const slots = REALTY_SLOTS.map(({ at, size }, i) => {
    const puppet = api.addPuppet(
      [shellDrawing(size, false), shellDrawing(size, true), shellDrawing(size, true, true)],
      at,
      SHELL_BOX,
    );
    const occupied = i > 0;
    puppet.show(occupied ? 1 : 0);
    return { at, size, puppet, occupied, hiding: 0, bounce: bouncy(api, puppet) };
  });
  let reorged = false;
  let moving = false;

  api.onStep((dt) => {
    for (const s of slots) {
      if (s.hiding > 0) {
        s.hiding -= dt;
        if (s.hiding <= 0 && s.occupied) {
          s.puppet.show(1);
          s.bounce.bump();
        }
      }
    }
  });
  for (const s of slots) {
    api.addPoke({
      at: [s.at[0], s.at[1] - 30 * s.size],
      radius: [36 * s.size, 30 * s.size],
      active: () => s.occupied && !moving,
      poke: () => {
        if (s.hiding <= 0) audio.play('squelch', { pitch: 1.6 - s.size * 0.4 });
        s.hiding = 2;
        s.puppet.show(2);
        s.bounce.bump();
      },
    });
  }

  /** One crab, out of its shell and across into the next one up. */
  const move = async (from: (typeof slots)[number], to: (typeof slots)[number]): Promise<void> => {
    const naked = api.addPuppet([nakedCrabDrawing(from.size)], from.at, SHELL_BOX);
    from.occupied = false;
    from.puppet.show(0);
    from.bounce.bump();
    audio.play('pop', { pitch: 1.6 - from.size * 0.3 });
    await tween(api, 0.55, (f) => {
      const x = from.at[0] + (to.at[0] - from.at[0]) * f;
      const y = from.at[1] + (to.at[1] - from.at[1]) * f - Math.sin(f * Math.PI) * 60;
      naked.moveTo([x, y]);
    });
    naked.visible = false;
    to.occupied = true;
    to.puppet.show(1);
    to.bounce.bump();
    audio.play('boing', { pitch: 1.5 - to.size * 0.3 });
  };

  api.addHotspot({
    id: 'realty-queue',
    cursor: 'talk',
    label: 'Hermit crabs (in a queue)',
    at: [1760, 665],
    radius: [180, 60],
    standAt: [1760, 800],
    use: () =>
      reorged
        ? api.say([
            { who: 'narrator', text: 'Everyone in a bigger shell. Everyone a little bit happier.' },
            { who: 'narrator', text: 'Until the next big shell washes up.' },
          ])
        : api.say([
            { who: 'narrator', text: 'Hermit crabs, in a neat queue, biggest to smallest.' },
            { who: 'narrator', text: 'They are waiting for a bigger shell to come on the market.' },
            {
              who: 'narrator',
              text: 'When one does, the biggest moves in, and everyone moves up one. A vacancy chain.',
            },
            { who: 'narrator', text: '(Real hermit crabs really do this. It is very orderly.)' },
          ]),
  });
  const big = REALTY_SLOTS[0];
  if (!big) return;
  api.addHotspot({
    id: 'realty-shell',
    label: 'The corner unit (AVAILABLE)',
    at: [big.at[0], big.at[1] - 50],
    radius: [70, 60],
    standAt: [1960, 800],
    active: () => !reorged && !moving,
    use: async () => {
      await api.say([
        { who: 'shelly', text: 'The corner unit! Three whorls, south-facing, its own skylight.' },
        {
          who: 'shelly',
          text: 'Lots of space. Lots of light. Very exclusive. Nobody can reach it.',
        },
        {
          who: 'shelly',
          text: "Well. Somebody has to start the chain. That's how the market works.",
        },
      ]);
      const pick = await api.choose({ who: 'shelly', text: 'Show it to the queue?' }, [
        'Nudge it',
        'Leave it',
      ]);
      if (pick !== 0) return;
      moving = true;
      api.player.character.boing(0.5);
      for (let i = 1; i < slots.length; i++) {
        const from = slots[i];
        const to = slots[i - 1];
        if (from && to) await move(from, to);
      }
      // And someone tiny scuttles in to take the smallest shell.
      const last = slots[slots.length - 1];
      if (last) {
        const newbie = api.addPuppet(
          [nakedCrabDrawing(0.5)],
          [last.at[0] - 30, last.at[1] + 160],
          SHELL_BOX,
        );
        await tween(api, 0.8, (f) => {
          newbie.moveTo([
            last.at[0] - 160 + 160 * f,
            last.at[1] - Math.abs(Math.sin(f * Math.PI * 3)) * 20,
          ]);
        });
        newbie.visible = false;
        last.occupied = true;
        last.puppet.show(1);
        last.bounce.bump();
      }
      reorged = true;
      moving = false;
      audio.play('solve');
      api.achieve('reorg');
      await api.say([
        { who: 'gerald', text: 'A CORNER UNIT. Look at the space. It echoes!' },
        { who: 'gerald', text: 'Do not look at me between shells, please. I am very soft.' },
        { who: 'narrator', text: 'Everybody moved up one desk. Somebody new got the smallest.' },
        { who: 'narrator', text: 'It is the most peaceful reorg in the history of the company.' },
      ]);
    },
  });
}

export function realtyScript(api: SceneApi): void {
  addQueue(api);
  addShelly(api);
  addRoom(api);
}

/** Shelly: a hermit crab in a very good conch, at her desk. */
function addShelly(api: SceneApi): void {
  const at: Px = [SHELLY[0], SHELLY[1]];
  const puppet = api.addPuppet([shellyDrawing()], at, SHELLY_BOX);
  bouncy(api, puppet, 0.02);
  let talks = 0;
  api.addHotspot({
    id: 'shelly',
    cursor: 'talk',
    label: 'Shelly (Realtor)',
    at: [at[0], at[1] - 70],
    radius: [80, 70],
    standAt: [SHELLY[0] + 60, 820],
    use: async () => {
      talks++;
      if (talks === 1) {
        await api.say([
          { who: 'shelly', text: 'Welcome to Shell Realty! Location, location, location!' },
          {
            who: 'shelly',
            text: "Upsizing? Downsizing? Between shells? Don't be shy, we've all been naked.",
          },
          { who: 'you', text: '?', mood: 'surprised' },
          {
            who: 'shelly',
            text: 'No shell? Oh, sweetie. A membrane is not a home. A membrane is a lifestyle.',
          },
        ]);
        return;
      }
      const lines = [
        [
          {
            who: 'shelly' as const,
            text: 'I inspect every unit personally. With my claws. On the inside. Thoroughly.',
          },
        ],
        [
          {
            who: 'shelly' as const,
            text: 'When a big shell comes on the market, everyone moves up one. A vacancy chain.',
          },
          { who: 'shelly' as const, text: 'One listing, five sales. I love this job.' },
        ],
        [
          {
            who: 'shelly' as const,
            text: 'Snails build them, we move in. Snails call it theft. I call it the market.',
          },
        ],
      ];
      await api.say(lines[(talks - 2) % lines.length] ?? []);
    },
  });
}

/** The rest of the room: listings, shelves of shells, the skylight. */
function addRoom(api: SceneApi): void {
  let looks = 0;
  api.addHotspot({
    id: 'listings',
    label: 'Listings',
    at: LISTINGS,
    radius: [190, 120],
    standAt: [LISTINGS[0], 800],
    use: () =>
      narrate(
        api,
        'Shells for lease. "1 whorl, cosy, needs work." "3 whorls, spiral, sea view." "Studio, no door."',
        '"Conch, 4 rooms": SOLD. "Corner unit": AVAILABLE, in very big letters.',
      ),
  });
  api.addHotspot({
    id: 'shelves',
    label: 'Shells on show',
    at: [SHELVES[0], SHELVES[1] - 110],
    radius: [170, 140],
    standAt: [SHELVES[0], 800],
    use: () => {
      looks++;
      return narrate(
        api,
        ...(looks === 1
          ? [
              'Empty shells on rock shelves, each with a little price tag.',
              'Every one of them was a snail, once. Nobody here likes to talk about it.',
            ]
          : ['A price tag reads: "Two whorls. Previous owner: a snail. Motivated seller."']),
      );
    },
  });
  api.addHotspot({
    id: 'skylight',
    label: 'Skylight',
    at: [SKYLIGHT[0], SKYLIGHT[1] - 70],
    radius: [90, 50],
    standAt: [SKYLIGHT[0], 800],
    use: () =>
      narrate(
        api,
        'A crack in the roof, right over the corner unit. Sunlight pours through it.',
        'A corner office with a window. HR said only the corner office has a window.',
        'HR did not say it would be a shell.',
      ),
  });
}
