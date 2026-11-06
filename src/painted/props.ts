import { circle, type Drawing } from '../render/blob/blob-decals';

/**
 * Things that stand in scenes (see `SceneApi.addProp`). Drawn in units of 100 painting
 * pixels, centred on (0, 0), y up.
 */

/** Size of the time clock, in painting pixels. */
export const TIME_CLOCK_SIZE: readonly [number, number] = [130, 210];

/**
 * The time clock: a brass box on a little rock, a clock face stuck at nine, a punch card
 * poking out of the slot, and the end-of-shift bell on top.
 */
export function timeClock(): Drawing {
  return (pen) => {
    const rock = new Path2D();
    rock.moveTo(-0.36, -1.04);
    rock.lineTo(0.38, -1.04);
    rock.lineTo(0.26, -0.4);
    rock.lineTo(-0.24, -0.4);
    rock.closePath();
    pen.solid(rock, '#9a8a8e');
    const box = new Path2D();
    box.roundRect(-0.56, -0.44, 1.12, 1.18, 0.16);
    pen.solid(box, '#e6c27e');
    pen.solid(circle(0, 0.26, 0.36), '#f6f1e6');
    // Twelve little ticks, and the hands at nine o'clock sharp.
    const ticks = new Path2D();
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      ticks.moveTo(Math.cos(a) * 0.29, 0.26 + Math.sin(a) * 0.29);
      ticks.lineTo(Math.cos(a) * 0.33, 0.26 + Math.sin(a) * 0.33);
    }
    pen.line(ticks, 1.6);
    const hands = new Path2D();
    hands.moveTo(0, 0.26);
    hands.lineTo(0, 0.52);
    hands.moveTo(0, 0.26);
    hands.lineTo(-0.2, 0.26);
    pen.line(hands, 3.2);
    // The card slot, with a punch card halfway in.
    const slot = new Path2D();
    slot.rect(-0.32, -0.26, 0.64, 0.07);
    pen.solid(slot, '#3a3040');
    const card = new Path2D();
    card.rect(-0.2, -0.24, 0.4, 0.3);
    pen.solid(card, '#f3eee2');
    pen.text('IN', 0, -0.1, 0.13);
    // The bell.
    const bell = new Path2D();
    bell.arc(0, 0.74, 0.17, 0, Math.PI);
    bell.closePath();
    pen.solid(bell, '#f2c94c');
    pen.solid(circle(0, 0.94, 0.04), '#f2c94c');
  };
}
