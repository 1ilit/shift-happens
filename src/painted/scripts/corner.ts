import { audio } from '../../audio/audio';
import {
  AT_WINDOW,
  CORNER_HR,
  CORNER_REVIEW,
  DOOR,
  FOUNDER_SEAT,
  WINDOW,
} from '../../art/scenes/corner';
import { CEO_LOOK, HR_LOOK } from '../../render/blob/cell-look';
import type { EndingSpec } from '../ending';
import type { SceneApi } from '../scene-api';
import { setReviewDecision } from './review';

/**
 * Inside the corner office, at five o'clock: the final review. The Founder sits up on its
 * tall chair behind the desk, HR at its side. The offer: the corner office (this one, with
 * its window), or one day off. The office: you go to the window, and it's painted on (the
 * Corner Office ending). The day off: APPROVED, and back out of the door to the beach,
 * where the sun comes up (the beach plays that).
 */

/** How high the Founder sits, on its chair, above the floor behind the desk. */
const SEAT_LIFT = 262;

const CORNER_OFFICE: EndingSpec = {
  title: 'The Corner Office',
  lines: [
    'You took the corner office.',
    'The window was painted on. A blue sky, a yellow sun, a little smiley face.',
    'It never got dark in there. It never got light, either.',
    'You were very good at your job. You were there for a very long time.',
    'Some days, if you squinted, the sun almost looked real.',
  ],
};

export async function cornerScript(api: SceneApi): Promise<void> {
  const { player } = api;
  const ceo = api.addActor(CEO_LOOK, FOUNDER_SEAT, 91);
  ceo.lift = SEAT_LIFT;
  ceo.facing = -1;
  ceo.lookAt = () => [player.pos[0], player.pos[1] - 60];
  const hr = api.addActor(HR_LOOK, CORNER_HR, 7);
  hr.facing = 1;
  hr.lookAt = () => [FOUNDER_SEAT[0], FOUNDER_SEAT[1] - SEAT_LIFT];

  api.addHotspot({
    id: 'window',
    label: 'The window',
    at: [WINDOW[0], WINDOW[1]],
    radius: [200, 170],
    standAt: AT_WINDOW,
    use: () =>
      api.say([
        { who: 'narrator', text: 'A big window. Blue sky. A huge yellow sun, smiling.' },
        { who: 'narrator', text: 'Even the curtains are perfect. Suspiciously perfect.' },
      ]),
  });

  await api.arrived;
  await api.cutscene(async () => {
    api.checklist.tick('review');
    player.lookAt = () => [FOUNDER_SEAT[0], FOUNDER_SEAT[1] - SEAT_LIFT];
    await player.walkTo(CORNER_REVIEW);
    await api.say([
      {
        who: 'narrator',
        text: 'Inside, it is round and warm and stripy. Light comes down from the top.',
      },
      { who: 'hr', text: "Founder? Your five o'clock is here!" },
      { who: 'narrator', text: 'On the tall chair behind the desk, something very small sits up.' },
    ]);
    ceo.character.boing(1);
    await api.say([
      { who: 'ceo', text: 'So. You are the Associate who wants to see the sun.' },
      { who: 'ceo', text: 'I am the Founder. Cyanobacterium. I started this company.' },
      { who: 'ceo', text: 'Three and a half billion years ago. In a puddle.' },
      {
        who: 'ceo',
        text: 'I invented making oxygen out of sunlight. Biggest restructuring in history.',
      },
      { who: 'ceo', text: 'Poisoned most of the competition. Great quarter.' },
      { who: 'ceo', text: 'I built this office myself. One layer a year. Every stripe is me.' },
      { who: 'hr', text: "Isn't the Founder wonderful?" },
      { who: 'ceo', text: 'HR is my intern. Since the Archean.' },
      { who: 'hr', text: '...Unpaid!', mood: 'happy' },
      { who: 'ceo', text: 'Let us see your file.' },
      { who: 'ceo', text: 'Born at a vent. Onboarded. Acquired a mitochondrion.' },
      { who: 'mito', text: '(muffled) Against my will. I would like that noted.' },
      { who: 'ceo', text: 'Night shift. Promoted. Took on a chloroplast. Security. Overtime.' },
      { who: 'chlo', text: '(muffled) Hi!' },
    ]);
    const helped = api.career.helpedWho.length;
    await api.say(
      helped >= 5
        ? [
            { who: 'ceo', text: 'And it says here you helped... a great many coworkers.' },
            { who: 'ceo', text: 'That is not in your job description. Interesting.' },
          ]
        : helped >= 2
          ? [{ who: 'ceo', text: 'You helped a few coworkers on the way up. Noted.' }]
          : [{ who: 'ceo', text: 'You did not help anybody on the way up. Efficient.' }],
    );
    await api.say([
      { who: 'ceo', text: 'Now. Your request. "To see the sun."' },
      { who: 'ceo', text: 'Here is my offer.' },
      { who: 'ceo', text: 'This office. Executive level. Mine, one day. It has a window.' },
      { who: 'ceo', text: 'Or: one day off. Friday. Unpaid. Back to work on Monday.' },
    ]);
    const pick = await api.choose({ who: 'ceo', text: 'Well?' }, [
      'Take the corner office',
      'Just the day off, please',
    ]);
    api.achieve('founder');
    if (pick === 0) {
      await api.say([
        { who: 'ceo', text: 'Excellent. Congratulations, Executive.' },
        { who: 'hr', text: 'Ooh! A corner office! With a window!' },
      ]);
      player.lookAt = () => [WINDOW[0], WINDOW[1]];
      await player.walkTo(AT_WINDOW);
      await api.say([
        { who: 'narrator', text: 'You go to the window. You press up against it.' },
        { who: 'narrator', text: '...It is painted on.' },
      ]);
      await api.ending(CORNER_OFFICE, 'endoffice');
      return;
    }
    await api.say([
      { who: 'ceo', text: '...' },
      { who: 'ceo', text: 'Nobody has ever picked that.' },
      { who: 'ceo', text: 'Everybody wants the office. The window.' },
      {
        who: 'ceo',
        text: 'I have been in here three and a half billion years. I have never been outside.',
      },
    ]);
    audio.play('punch');
    api.career.stamp('APPROVED');
    await api.say([
      { who: 'narrator', text: '*THUNK* APPROVED.' },
      { who: 'ceo', text: 'Go on, then. Tell me what it is like.' },
      { who: 'you', text: '!!!', mood: 'happy' },
    ]);
    setReviewDecision('dayoff');
  });
  // Out of the door, back to the beach (where the sun comes up). The review is one long
  // cutscene from the moment you walk in, so there's no wandering out before this.
  player.lookAt = () => null;
  await player.walkTo([DOOR[0], DOOR[1] + 20], false);
  await player.walkTo([-80, DOOR[1] + 20], false);
}
