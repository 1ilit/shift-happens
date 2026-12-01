import { audio } from '../../audio/audio';
import { HEART_SPOTS } from '../../art/scenes/heart';
import { circle, ellipse, type Drawing } from '../../render/blob/blob-decals';
import { BLOB_DRAWINGS } from '../../render/blob/drawn-cast';
import { outbreakCloseUp } from '../minigames/outbreak';
import type { SceneApi } from '../scene-api';
import { outbreak } from './outbreak';

/**
 * Inside the fish's heart, free to wander: in at the top left, through the sinus venosus and the
 * atrium, down through the atrioventricular valve into the ventricle, up through the
 * bulboventricular valve into the bulbus, and out its far end to the gills.
 */

/** The heart's rate: the same as the music (72 a minute). */
const BEAT = 60 / 72;

export async function heartScript(api: SceneApi): Promise<void> {
  const { player } = api;
  const say = (...lines: string[]): Promise<void> =>
    api.say(lines.map((text) => ({ who: 'narrator' as const, text })));

  // The heartbeat, all round: a ba, and a softer dum. The pacemaker sets the rate.
  const heart = { rate: 1, racing: 0, t: 0 };
  let t = 0;
  let last = -1;
  api.onStep((dt) => {
    t += dt * heart.rate;
    heart.t = t;
    if (heart.racing > 0) {
      heart.racing -= dt;
      if (heart.racing <= 0) heart.rate = 1;
    }
    const ph = t % BEAT;
    const step = ph < 0.2 ? 0 : 1;
    if (step !== last) {
      last = step;
      audio.play('thump', { volume: step === 0 ? 0.28 : 0.18, pitch: 0.55 });
    }
  });
  const beat = (): number => {
    const ph = t % BEAT;
    return ph < 0.25 ? Math.sin((ph / 0.25) * Math.PI) ** 2 : 0;
  };
  addIntruder(api);
  addPacemaker(api, heart, beat);
  addLapper(api, beat);

  const S = HEART_SPOTS;
  const spot = (
    id: string,
    label: string,
    at: readonly [number, number],
    radius: readonly [number, number],
    standAt: readonly [number, number],
    lines: string[],
  ): void =>
    api.addHotspot({
      id,
      label,
      at: [...at],
      radius: [...radius],
      standAt: [...standAt],
      use: () => say(...lines),
    });

  // Upper level, left: the sinus venosus.
  spot(
    'sinus',
    'A quiet sac',
    S.sinus,
    [240, 200],
    [360, 720],
    [
      'A thin, quiet sac. Every vein in the fish empties in here, eventually.',
      'Everyone just... queues.',
    ],
  );
  spot(
    'cuvier',
    'Two big pipes',
    S.cuvier,
    [140, 80],
    [220, 720],
    [
      'Two big veins pouring in, one from each side of the fish.',
      'The ducts of Cuvier. Named after a man called Cuvier. Of course they are.',
    ],
  );
  spot(
    'liver',
    'A smaller pipe',
    S.liver,
    [60, 50],
    [250, 720],
    ['This one comes straight from the liver. It smells faintly of lunch.'],
  );
  // Upper level, middle: the atrium.
  spot(
    'atrium',
    'A bigger room',
    S.atrium,
    [300, 220],
    [1080, 715],
    [
      'The waiting room. Thin walls, ridges of muscle running down them.',
      'It fills up, then squeezes everyone on into the big room. All at once.',
    ],
  );
  // The cords from the big columns up to the rims: the heartstrings.
  let tugs = 0;
  api.addHotspot({
    id: 'heartstrings',
    label: 'Little cords',
    at: [1610, 330],
    radius: [110, 90],
    standAt: [1640, 735],
    use: async () => {
      tugs++;
      audio.play('boing', { pitch: 1.6, volume: 0.5 });
      await say(
        ...(tugs === 1
          ? [
              'Little cords, from the big columns up to the rim. They hold the way in shut when it squeezes.',
              'You tug one. Plink.',
              'Somewhere, the fish feels something. It does not know what.',
            ]
          : ['Plink. The fish gets a little misty. About a worm, probably.']),
      );
      api.achieve('heartstrings');
    },
  });
  // Lower level: the ventricle.
  spot(
    'ventricle',
    'The big room',
    S.ventricle,
    [300, 160],
    [2000, 840],
    [
      'The ventricle. Thick outer wall, all muscle. This room does the actual work.',
      'Every beat, the whole room clenches and everything in it goes up and out.',
    ],
  );
  spot(
    'sponge',
    'A spongy wall',
    S.sponge,
    [170, 120],
    [1700, 735],
    [
      'The inside of the wall is spongy: strands of muscle, blood soaking right through.',
      'That is how a fish feeds its heart: from the blood going past. Free lunch.',
    ],
  );
  spot(
    'columns',
    'Big columns',
    S.columns,
    [320, 140],
    [1980, 730],
    [
      'Two great columns of muscle, roof to floor. When the room squeezes, they pull.',
      'Like the pillars in a lobby, if the lobby could punch.',
    ],
  );

  // Upper level, right: the bulbus.
  spot(
    'bulbus',
    'A pale, stretchy room',
    S.bulbus,
    [240, 220],
    [2780, 720],
    [
      'Pale and stretchy. Not muscle: elastic. It balloons with every beat and lets it out slowly.',
      "A shock absorber, so the gills don't get a hammering. The way out is at the end.",
    ],
  );

  // Development: straight into the hunt (?scene=heart&at=hunt).
  if (api.checkpoint === 'hunt') outbreak.stage = 'heart';
  await api.arrived;
  await say(
    'You drop in through the flaps. Ba-dum. Ba-dum. It is very loud in here.',
    ...(outbreak.stage === 'heart'
      ? [
          'Somewhere in here: the intruder. Hiding, riding the beat.',
          'Somebody in here must have seen it go by.',
        ]
      : [
          'You are inside the heart. Along, into the big room, out the other side. Have a look round.',
        ]),
  );

  // Off the end of the bulbus: out to the gills, with the next beat.
  await api.until(() => player.pos[0] > S.outX && !api.isBusy());
  await api.cutscene(async () => {
    player.stop();
    audio.play('thump', { volume: 0.6, pitch: 0.45 });
    audio.play('erupt', { pitch: 0.6, volume: 0.4 });
    player.character.boing(1.2);
    await say('Ba-DUM. The next beat catches you and carries you out. To the gills!');
    api.travel('gills');
  });
}

/**
 * Pace, the pacemaker, a rock drummer: in a fish the beat starts right here in the sinus venosus,
 * in a patch of cells that fire all by themselves.
 */
function addPacemaker(
  api: SceneApi,
  heart: { rate: number; racing: number; t: number },
  beat: () => number,
): void {
  const { player } = api;
  // In his nook, on the stage, back off the path.
  const at: [number, number] = [HEART_SPOTS.nook[0], HEART_SPOTS.nook[1] - 14];
  const big =
    (d: Drawing): Drawing =>
    (pen) =>
      pen.at(0, -0.1, () => d(pen), 0, 1.1);
  const poses = ['up', 'hit', 'crash'] as const;
  const kit = api.addPuppet(
    [...poses.map((p) => big(drummer(p, false))), ...poses.map((p) => big(drummer(p, true)))],
    at,
    [280, 260],
    at[1] - 40,
  );
  let hit = 0;
  let crashing = 0;
  let slot = -1;
  api.onStep((dt) => {
    hit = Math.max(0, hit - dt);
    crashing = Math.max(0, crashing - dt);
    // Frames 0-2 calm, 3-5 sweating (when he's been rushed).
    kit.show((crashing > 0 ? 2 : hit > 0 ? 1 : 0) + (heart.racing > 0 ? 3 : 0));
    kit.scale(1 + beat() * 0.03, 1 - beat() * 0.03);
    // Head-banging: a nod forward on every beat, harder when he's racing.
    kit.tilt(beat() * (heart.racing > 0 ? 0.08 : 0.04));
    // The groove, by sixteenths of a beat; louder the closer you are.
    const near = Math.max(0, 1 - Math.abs(player.pos[0] - at[0]) / 900);
    const step = Math.floor(((heart.t % BEAT) / BEAT) * 8);
    if (step === slot) return;
    slot = step;
    hit = step % 2 === 0 ? 0.06 : 0;
    if (near <= 0) return;
    // (These are quiet little sounds to start with: turned right up.)
    if (step % 2 === 0) audio.play('hat', { volume: near * 4, pitch: 1 + (step === 4 ? 0.1 : 0) });
    if (step === 2) audio.play('snare', { volume: near * 3.2 });
    if (step === 5) audio.play('thump', { volume: near * 1.6, pitch: 0.6 });
    if (step === 0) audio.play('thump', { volume: near * 1.4, pitch: 0.5 });
  });

  /** A fill round the toms, then the crash. */
  const fill = (): void => {
    const toms = [1.5, 1.4, 1.3, 1.2, 1.05, 0.95, 0.85, 0.75];
    toms.forEach((pitch, k) =>
      window.setTimeout(() => {
        audio.play('thump', { pitch, volume: 2.2 });
        hit = 0.07;
      }, k * 95),
    );
    window.setTimeout(() => {
      audio.play('crash', { volume: 3 });
      audio.play('thump', { pitch: 0.5, volume: 2.4 });
      crashing = 0.6;
    }, toms.length * 95);
  };

  let pokes = 0;
  api.addHotspot({
    id: 'pacemaker',
    cursor: 'talk',
    label: 'A drummer',
    at: [at[0], at[1] - 90],
    radius: [120, 100],
    standAt: [at[0] - 40, 730],
    use: async () => {
      pokes++;
      const say = (...lines: string[]): Promise<void> =>
        api.say(lines.map((text) => ({ who: 'narrator' as const, text })));
      fill();
      // On the hunt: he saw it go by.
      if (outbreak.stage === 'heart') {
        await say(
          'Ba-da-da-da-dum... CRASH. A cell behind a full drum kit, shades on, indoors.',
          '"Pace. Pacemaker. Slimy guy in a tie? Yeah. Set up shop on the ventricle floor."',
          '"Whole patch went red and puffy round him. Go get him, rookie. I\'ll keep time."',
        );
        heart.rate = Math.min(2.4, heart.rate + 0.5);
        heart.racing = 12;
        if (heart.rate >= 2) api.achieve('arrhythmia');
        return;
      }
      if (outbreak.stage === 'flushed' && pokes > 1) {
        await say('"Did we get him? We got him. Rock and roll, rookie."');
        return;
      }
      if (pokes === 1) {
        await say(
          'Ba-da-da-da-dum... CRASH. A cell behind a full drum kit, shades on, indoors.',
          '"Pace. Pacemaker. Every beat in this fish? That\'s me. Kick drum. Since the Cambrian."',
          '"Everyone else in here just keeps time to me. Nobody ever says thanks."',
        );
        return;
      }
      if (pokes === 2) {
        await say('"Rock and roll is just a heartbeat with attitude. Write that down."');
        return;
      }
      heart.rate = Math.min(2.4, heart.rate + 0.5);
      heart.racing = 6;
      if (heart.rate >= 2) {
        await say(
          '"YOU WANT FASTER? FASTER!" Ba-dum-ba-dum-ba-dum-ba-dum.',
          'The whole fish breaks into a sprint.',
        );
        api.achieve('arrhythmia');
        return;
      }
      await say('"Oh, we\'re speeding up? We\'re speeding up." Ba-dum, ba-dum, quicker now.');
    },
  });
}

/**
 * Pace at his kit, three ways: sticks up (a fierce grin, brows down), sticks down on the snare and
 * tom (eyes squeezed, mouth open, yelling), or one arm flung up at the crash (tongue out, rock
 * face).
 */
function drummer(pose: 'up' | 'hit' | 'crash', sweaty: boolean): Drawing {
  return (pen) => {
    const BRASS = '#e6c26a';
    const BODY = '#f2b0a8';
    const INK = '#2a1018';
    // Cymbals on their stands, behind: hi-hat on the left, crash on the right.
    const stand = new Path2D();
    stand.moveTo(-0.95, -1.0);
    stand.lineTo(-0.95, 0.2);
    stand.moveTo(0.98, -1.0);
    stand.lineTo(0.98, 0.5);
    pen.line(stand, 2.4);
    pen.solid(ellipse(-0.95, 0.24, 0.26, 0.05), BRASS);
    pen.solid(ellipse(-0.95, 0.18, 0.26, 0.05), BRASS);
    pen.solid(
      ellipse(0.98, pose === 'crash' ? 0.6 : 0.54, 0.32, 0.07, pose === 'crash' ? -0.3 : -0.12),
      BRASS,
    );
    // His body: a gumdrop, rounded on top, a soft wavy hem.
    const body = new Path2D();
    body.moveTo(-0.4, -0.3);
    body.bezierCurveTo(-0.46, 0.15, -0.3, 0.5, 0, 0.52);
    body.bezierCurveTo(0.3, 0.5, 0.46, 0.15, 0.4, -0.3);
    body.quadraticCurveTo(0.27, -0.25, 0.14, -0.31);
    body.quadraticCurveTo(0, -0.26, -0.14, -0.31);
    body.quadraticCurveTo(-0.27, -0.25, -0.4, -0.3);
    body.closePath();
    pen.solid(body, BODY);
    pen.solid(ellipse(-0.18, 0.28, 0.08, 0.05, 0.5), '#fbd2cc', false);
    // Hair: spikes, and shades pushed up into it.
    const hair = new Path2D();
    hair.moveTo(-0.3, 0.42);
    for (let k = 0; k <= 6; k++) {
      const x = -0.3 + k * 0.1;
      hair.lineTo(x - 0.04, 0.5);
      hair.lineTo(x + (k - 3) * 0.02, 0.74 + (k % 2) * 0.09);
    }
    hair.lineTo(0.3, 0.42);
    hair.closePath();
    pen.solid(hair, '#3a2a3e');
    for (const side of [-1, 1]) {
      const lens = new Path2D();
      lens.roundRect(side * 0.13 - 0.09, 0.42, 0.18, 0.08, 0.03);
      pen.solid(lens, '#1e1a24');
    }
    // A sweatband.
    const band = new Path2D();
    band.roundRect(-0.36, 0.33, 0.72, 0.06, 0.03);
    pen.solid(band, '#e84a5a');
    // The face, by pose.
    const fy = 0.14;
    if (pose === 'hit') {
      // Eyes squeezed shut, mouth wide open: yelling.
      for (const side of [-1, 1]) {
        const eye = new Path2D();
        eye.moveTo(side * 0.17 - 0.05, fy + 0.03);
        eye.lineTo(side * 0.17, fy);
        eye.lineTo(side * 0.17 + 0.05, fy + 0.03);
        pen.line(eye, 2.6);
      }
      pen.solid(ellipse(0, fy - 0.13, 0.09, 0.08), '#7a2232');
      pen.solid(ellipse(0, fy - 0.17, 0.05, 0.03), '#f07a86', false);
    } else {
      // Eyes, brows slammed down hard.
      for (const side of [-1, 1]) {
        pen.solid(circle(side * 0.16, fy, 0.035), INK, false);
        const brow = new Path2D();
        brow.moveTo(side * 0.24, fy + 0.1);
        brow.lineTo(side * 0.09, fy + 0.06);
        pen.line(brow, 3.2);
      }
      if (pose === 'crash') {
        // Tongue out: full rock face.
        pen.solid(ellipse(0, fy - 0.12, 0.1, 0.05), '#7a2232');
        pen.solid(ellipse(0.01, fy - 0.19, 0.05, 0.07), '#f07a86');
      } else {
        const grin = new Path2D();
        grin.moveTo(-0.12, fy - 0.08);
        grin.quadraticCurveTo(0, fy - 0.2, 0.12, fy - 0.08);
        grin.closePath();
        pen.solid(grin, '#f6f1e6');
      }
    }
    for (const side of [-1, 1])
      pen.solid(ellipse(side * 0.26, fy - 0.06, 0.05, 0.03), '#e8808c', false);
    // Sweat, flying off.
    if (sweaty) {
      for (const [dx, dy] of [
        [-0.46, 0.46],
        [0.48, 0.4],
        [0.42, 0.6],
      ] as const)
        pen.solid(ellipse(dx, dy, 0.03, 0.05, dx > 0 ? -0.4 : 0.4), '#bfe6f6');
    }
    // Arms and sticks.
    const tips: [number, number][] =
      pose === 'up'
        ? [
            [-0.72, 0.5],
            [0.62, 0.56],
          ]
        : pose === 'hit'
          ? [
              [-0.6, -0.28],
              [0.52, -0.22],
            ]
          : [
              [-0.6, -0.28],
              [0.9, 0.66],
            ];
    for (const [k, [tx, ty]] of tips.entries()) {
      const side = k === 0 ? -1 : 1;
      const arm = new Path2D();
      arm.moveTo(side * 0.36, -0.05);
      arm.quadraticCurveTo(side * 0.52, -0.05, tx * 0.7, ty * 0.6 - 0.02);
      pen.line(arm, 5);
      const stick = new Path2D();
      stick.moveTo(tx * 0.7, ty * 0.6 - 0.02);
      stick.lineTo(tx, ty);
      pen.line(stick, 3);
      pen.solid(circle(tx, ty, 0.025), '#e8d8b0', false);
    }
    // The drums: snare on the left, a tom on the right, the bass drum in front.
    for (const [x, y, rx] of [
      [-0.56, -0.36, 0.24],
      [0.5, -0.3, 0.22],
    ] as const) {
      const shell = new Path2D();
      shell.rect(x - rx, y - 0.16, rx * 2, 0.16);
      pen.solid(shell, '#c84050');
      pen.solid(ellipse(x, y, rx, 0.07), '#f6f1e6');
    }
    pen.solid(circle(0, -0.62, 0.42), '#c84050');
    pen.solid(circle(0, -0.62, 0.32), '#f6f1e6');
    pen.text('PACE', 0, -0.62, 0.14, 'center', 0.5);
  };
}

/**
 * A red blood cell on its four-thousandth lap: rolling round and round the atrium's floor, waiting
 * for the next beat to take it on.
 */
function addLapper(api: SceneApi, beat: () => number): void {
  const cell = api.addPuppet([lapCell()], [1080, 740], [90, 54]);
  let a = 0;
  let laps = 4000;
  // Round and round on the atrium's floor.
  const pos = (): [number, number] => [1080 + Math.cos(a) * 200, 735 + Math.sin(a) * 22];
  api.onStep((dt) => {
    a += dt * (0.8 + beat() * 2);
    if (a > Math.PI * 2) {
      a -= Math.PI * 2;
      laps++;
    }
    cell.moveTo(pos());
    cell.tilt(Math.sin(a) * 0.3);
  });
  let talks = 0;
  api.addHotspot({
    id: 'lapper',
    cursor: 'talk',
    label: 'A red blood cell',
    at: () => [pos()[0], pos()[1] - 30],
    radius: [60, 50],
    standAt: () => [pos()[0], 720],
    use: () => {
      talks++;
      const lines = [
        `"Lap ${laps}. Heart, gills, body, heart. About a minute, every time."`,
        '"I do not know what I am for. I just go round."',
        `"Oh. Hi again. Lap ${laps}."`,
      ];
      return api.say([
        { who: 'narrator', text: lines[Math.min(talks - 1, lines.length - 1)] ?? '' },
      ]);
    },
  });
}

/** A fish's red blood cell: an oval with a nucleus in the middle. */
function lapCell(): Drawing {
  return (pen) => {
    pen.solid(ellipse(0, 0, 0.36, 0.2), '#e0445a');
    pen.solid(ellipse(0.02, -0.01, 0.1, 0.08), '#a82c46');
    pen.solid(circle(-0.06, 0.04, 0.02), '#ffffff', false);
  };
}

/**
 * The intruder, dug in on the ventricle floor (only on the hunt): a red, swollen, infected spot
 * (inflammation), with the consultant peeking out of it.
 */
function addIntruder(api: SceneApi): void {
  const at: [number, number] = [2240, 930];
  // Drawn a size up (the frame's units are fixed), so it reads from across the room.
  const big =
    (d: Drawing): Drawing =>
    (pen) =>
      pen.at(0, -0.2, () => d(pen), 0, 1.45);
  const spot = api.addPuppet([big(infectedSpot(0)), big(infectedSpot(1))], at, [400, 330]);
  let peek = 0;
  api.onStep((dt) => {
    peek += dt;
    spot.visible = outbreak.stage === 'heart';
    // Peeking; now and then he bobs up a touch, to look about.
    spot.show(peek % 2.6 < 0.5 ? 1 : 0);
    const swell = 1 + Math.sin(peek * 2.2) * 0.015;
    spot.scale(swell, swell);
  });
  let tries = 0;
  api.addHotspot({
    id: 'intruder',
    label: 'A swollen spot',
    at: [at[0], at[1] - 120],
    radius: [180, 120],
    standAt: [at[0] - 230, 935],
    active: () => outbreak.stage === 'heart',
    use: async () => {
      tries++;
      if (tries === 1) {
        await api.say([
          {
            who: 'narrator',
            text: 'A hot, red, puffy patch of floor. Inflamed. Something has moved in.',
          },
          {
            who: 'bacterium',
            text: 'Oh! Hi! B. Acterium. Growth consultant. Here to help you scale.',
          },
          {
            who: 'bacterium',
            text: 'Watch. I do it myself. Every few minutes. Two of me. Then four...',
          },
          { who: 'you', text: '...', mood: 'determined' },
        ]);
      }
      const game = outbreakCloseUp();
      await api.closeUp(game.spec);
      if (!game.done()) {
        await api.say([{ who: 'narrator', text: 'He is still in there. Scaling.' }]);
        return;
      }
      outbreak.stage = 'flushed';
      api.checklist.tick('flush');
      await api.say([
        {
          who: 'narrator',
          text: 'The last one pops. The swelling goes down, slowly. The floor stops being angry.',
        },
        { who: 'mac', text: '(on the radio) Heart says it is clear. Nice work, rookie.' },
        { who: 'mac', text: '(on the radio) Come on back. And wash your hands.' },
      ]);
    },
  });
}

/**
 * An infected spot: red and swollen (inflammation: the area flushes and puffs up), flecked with
 * pus, split on top, and the consultant in it, drawn just as he is everywhere else, peeking out;
 * frame 1 he bobs up a touch.
 */
function infectedSpot(frame: number): Drawing {
  return (pen) => {
    const SKIN = '#e66a76';
    const SPLIT = 0.0;
    const dome = (
      cx: number,
      cy: number,
      rx: number,
      up: number,
      down: number,
      lumps: number,
      cap = Infinity,
    ): Path2D => {
      const p = new Path2D();
      for (let k = 0; k <= 48; k++) {
        const t = (k / 48) * Math.PI * 2;
        const ry = Math.sin(t) > 0 ? up : down;
        const r = 1 + Math.sin(t * 5 + 0.7) * lumps + Math.sin(t * 9) * lumps * 0.5;
        const x = cx + Math.cos(t) * rx * r;
        const y = Math.min(cap, cy + Math.sin(t) * ry * r);
        if (k === 0) p.moveTo(x, y);
        else p.lineTo(x, y);
      }
      p.closePath();
      return p;
    };
    // Angry red flush, spreading round it.
    pen.solid(dome(0, -0.6, 1.2, 0.42, 0.34, 0.06), '#a8303f', false);
    // The swelling, behind him; the split in its top.
    pen.solid(dome(0, -0.55, 0.92, 0.62, 0.3, 0.035), SKIN);
    pen.solid(ellipse(0, SPLIT, 0.4, 0.09), '#3a0e18');
    // The consultant, the real one, down in the split: just his eyes and the top of his head
    // peeking out over the lip (and a bit wider than usual: he's been eating well).
    const s = 0.8;
    const feet = frame ? -0.27 : -0.31;
    pen.at(0, feet + 0.56 * s, () => BLOB_DRAWINGS.bacterium(pen), 0, [s * 1.3, s]);
    // The swelling's near side, in front of him (cut flat at the split, which makes its lip).
    pen.solid(dome(0, -0.55, 0.92, 0.62, 0.3, 0.035, SPLIT), SKIN);
    pen.solid(ellipse(-0.34, -0.22, 0.26, 0.1), '#f4a4a6', false);
    for (const [x, y, r] of [
      [-0.58, -0.48, 0.045],
      [0.6, -0.4, 0.055],
      [0.34, -0.62, 0.035],
    ] as const) {
      pen.solid(circle(x, y, r), '#e8d27a');
    }
  };
}
