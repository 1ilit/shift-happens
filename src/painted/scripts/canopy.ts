import { audio } from '../../audio/audio';
import { CANOPY_SUN, CEILING_SPOT } from '../../art/scenes/canopy';
import { HR_LOOK } from '../../render/blob/cell-look';
import type { SceneApi } from '../scene-api';
import { hop } from './moves';

/**
 * Up the xylem at sunrise, after the night shift, to the very top of the leaf: the cuticle, clear wax, and right behind
 * it, the sun. He presses against it. It doesn't give. The glass ceiling. Then autumn
 * comes, the whole leaf goes orange and is "let go", and his day-off request comes back
 * PENDING. End of Tuesday.
 */
export async function canopyScript(api: SceneApi): Promise<void> {
  const { player } = api;
  const hr = api.addActor(HR_LOOK, [CEILING_SPOT[0] + 260, CEILING_SPOT[1] + 70], 7);
  hr.hide();
  hr.facing = -1;
  hr.lookAt = () => [player.pos[0], player.pos[1] - 60];

  api.addHotspot({
    id: 'cuticle',
    label: 'The glass ceiling',
    at: [CANOPY_SUN[0], 360],
    radius: [600, 260],
    standAt: CEILING_SPOT,
    use: () =>
      api.say([
        {
          who: 'narrator',
          text: 'Clear wax. The sun, right there. It does not move. Neither do you.',
        },
      ]),
  });

  await api.arrived;
  await api.cutscene(async () => {
    await api.say([
      { who: 'narrator', text: 'The xylem lets you off at the very top of the leaf.' },
      { who: 'narrator', text: 'Above you: one thin sheet of clear wax. And behind it...' },
    ]);
    const look = player.lookAt;
    player.lookAt = () => [CANOPY_SUN[0], CANOPY_SUN[1]];
    await player.walkTo(CEILING_SPOT);
    await api.say([
      {
        who: 'narrator',
        text: 'The sun, just coming up. Huge. Gold. Close enough to touch, almost.',
      },
      { who: 'you', text: '!!!', mood: 'surprised' },
    ]);
    // He presses right up against it.
    await hop(api, player, [CEILING_SPOT[0], CEILING_SPOT[1] - 40], 40);
    audio.play('bonk', { pitch: 1.4 });
    player.character.boing(1.2);
    await api.say([
      { who: 'narrator', text: 'Bonk. It is clear. It is thin. It does not give.' },
      { who: 'mito', text: '(muffled) ...It is a ceiling.' },
      {
        who: 'chlo',
        text: '(muffled) A glass one! We get the light through it all day. Never the view.',
      },
    ]);
    await hr.pop(true);
    await api.say([
      { who: 'hr', text: "Gorgeous, isn't it? The view is for executives, sweetie." },
      { who: 'hr', text: 'The light is for everyone! The view is above your pay grade.' },
      { who: 'you', text: '...', mood: 'sad' },
    ]);
    api.achieve('glassceiling');
    await hop(api, player, CEILING_SPOT, 0);
    player.lookAt = look;

    // Autumn: the green goes orange.
    api.tint(0xffa060);
    await api.wait(1.2);
    await api.say([
      { who: 'narrator', text: 'Something shifts. The green all around you... is going orange.' },
      { who: 'hr', text: 'Ooh! Seasonal restructuring!' },
      { who: 'hr', text: 'Autumn, sweetie. The leaf is being... let go.' },
      { who: 'you', text: '?!', mood: 'surprised' },
      { who: 'hr', text: 'Not YOU. Well. You too. The whole leaf. It happens every year.' },
      { who: 'hr', text: 'Oh! And your time-off request came back!' },
    ]);
    audio.play('punch');
    api.career.stamp('PENDING');
    await api.say([
      { who: 'narrator', text: '*THUNK* PENDING.' },
      { who: 'hr', text: 'Things are very busy upstairs. With the falling.' },
      { who: 'hr', text: 'Hold on to something!' },
    ]);
    await hr.pop(false);
    // The leaf lets go.
    audio.play('erupt', { pitch: 0.6 });
    await api.card('The leaf falls', 'Tuesday is over');
  });
  api.finishAct();
}
