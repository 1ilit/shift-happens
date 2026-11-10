import { decalCanvas, type Drawing } from '../render/blob/blob-decals';
import {
  DENNIS_LOOK,
  GARY_LOOK,
  HR_LOOK,
  LUMI_LOOK,
  LYSO_LOOK,
  MITO_LOOK,
  PAM_LOOK,
  PLAYER_LOOK,
  PRINTER_LOOK,
  RECRUITER_LOOK,
  STEVE_LOOK,
  type CellLook,
} from '../render/blob/cell-look';
import { CAST_DRAWINGS, DRAWN_FRAME, DRAWN_LIFT } from '../render/blob/drawn-cast';
import { portrait } from '../render/blob/portrait';

/**
 * `?cast`: a design sheet for the cast of Onboarding and the Office. Each character is
 * redrawn to look like its real species, in the same coloured pencil as the backgrounds,
 * next to how it looks in the game. The drawings themselves are in render/blob/drawn-cast.
 */

const FONT = "'Gaegu', 'Comic Sans MS', cursive";
const FRAME = DRAWN_FRAME;
const LIFT = DRAWN_LIFT;
const PX_PER_UNIT = 240;
interface CastCard {
  name: string;
  species: string;
  role: string;
  note: string;
  now: CellLook;
  draw: Drawing;
}

const ONBOARDING: readonly CastCard[] = [
  {
    name: 'You',
    species: 'Asgard archaeon',
    role: 'The new hire',
    note: 'Kept as he is in the game: the blue gumdrop with his big eye, antenna and scalloped hem. (In the story, the host cell of the first mitochondrion.)',
    now: PLAYER_LOOK,
    draw: CAST_DRAWINGS.you,
  },
  {
    name: 'HR',
    species: 'Paramecium',
    role: 'Onboarding, photo, medical',
    note: 'A chunky pink slipper fringed with little cilia, the fold of her oral groove (her open-door policy), two faint star vacuoles, freckles, and her glasses, tie and clipboard.',
    now: HR_LOOK,
    draw: CAST_DRAWINGS.hr,
  },
  {
    name: 'Gary',
    species: 'Tardigrade',
    role: 'Your mentor (asleep)',
    note: 'A chunky water bear in one piece: a wide round head, three soft rolls getting smaller down his body, a pair of little clawed arms on each, a ring mouth and freckles.',
    now: GARY_LOOK,
    draw: CAST_DRAWINGS.gary,
  },
];

const OFFICE: readonly CastCard[] = [
  {
    name: 'Mito',
    species: 'Mitochondrion',
    role: 'The energy department',
    note: 'A grumpy, chunky bean: its inner membrane showing, folded up into little cristae fingers, and a couple of energy sparks.',
    now: MITO_LOOK,
    draw: CAST_DRAWINGS.mito,
  },
  {
    name: 'The Recruiter',
    species: 'Amoeba proteus',
    role: 'Talent Acquisition',
    note: 'A big splat of pseudopods: a nucleus, a vacuole, a previous hire still in onboarding inside it, a HIRING badge and a huge grin.',
    now: RECRUITER_LOOK,
    draw: CAST_DRAWINGS.recruiter,
  },
  {
    name: 'Pam',
    species: 'Diatom',
    role: 'Day shift, gossip',
    note: 'Lives in a glass house: a round pillbox seen a little from the side, rays and a ring of pores in her glass, golden chloroplasts glowing through.',
    now: PAM_LOOK,
    draw: CAST_DRAWINGS.pam,
  },
  {
    name: 'Dennis',
    species: 'Cyanothece',
    role: 'Night shift, same desk',
    note: 'A cyanobacterium that really does its nitrogen-fixing only at night. Rings of thylakoids inside, a night cap with a moon, bags under his eyes.',
    now: DENNIS_LOOK,
    draw: CAST_DRAWINGS.dennis,
  },
  {
    name: 'The printer',
    species: 'Budding yeast',
    role: 'Stuck mid-print',
    note: 'The mother cell straining, the bud stuck coming out of her: a bud-scar ring for every copy before, a drop of sweat, and a PAPER JAM note.',
    now: PRINTER_LOOK,
    draw: CAST_DRAWINGS.printer,
  },
  {
    name: 'Steve',
    species: 'Chlamydomonas',
    role: 'Lost his flagellum',
    note: 'One flagellum left and a plaster where the other was; his cup-shaped chloroplast, a red eyespot freckle, and a crease where he got crumpled.',
    now: STEVE_LOOK,
    draw: CAST_DRAWINGS.steve,
  },
  {
    name: 'Lyso',
    species: 'Lysosome',
    role: 'Night janitor',
    note: 'A calm bubble with his membrane showing and little chomping enzymes inside, leaning on his mop. Breaks down the office’s waste.',
    now: LYSO_LOOK,
    draw: CAST_DRAWINGS.lyso,
  },
  {
    name: 'Lumi',
    species: 'Dinoflagellate',
    role: 'Night security',
    note: 'Armour plates, a flagellum rippling in the groove round her waist and another trailing behind, a lantern on her horn, a security star. She glows.',
    now: LUMI_LOOK,
    draw: CAST_DRAWINGS.lumi,
  },
];

export function showCastSheet(): void {
  document.body.replaceChildren();
  document.documentElement.style.overflow = 'auto';
  document.body.style.cssText = `margin:0;overflow:auto;height:auto;background:#0b0912;color:#efe6f5;font-family:${FONT}`;
  const status = document.createElement('p');
  status.textContent = 'Drawing the cast…';
  status.style.cssText = 'padding:24px;font-size:28px';
  document.body.append(status);
  const draw = (): void => {
    const page = document.createElement('div');
    page.style.cssText = 'padding:24px 28px 48px;display:grid;gap:30px';
    const title = document.createElement('h1');
    title.textContent = 'Cast: Onboarding & the Office';
    title.style.cssText = 'margin:0;font-size:44px';
    const sub = document.createElement('p');
    sub.textContent =
      'Redesign draft: each character as its real species, in the backgrounds’ coloured pencil. Small inset: how they look now.';
    sub.style.cssText = 'margin:-18px 0 0;font-size:22px;opacity:0.75';
    page.append(title, sub, section('Onboarding', ONBOARDING), section('The Office', OFFICE));
    document.body.replaceChildren(page);
  };
  void document.fonts.load(`700 42px ${FONT}`).finally(() => window.setTimeout(draw, 30));
}

function section(name: string, cards: readonly CastCard[]): HTMLElement {
  const el = document.createElement('section');
  const heading = document.createElement('h2');
  heading.textContent = name;
  heading.style.cssText = 'margin:0 0 12px;font-size:34px';
  const grid = document.createElement('div');
  grid.style.cssText =
    'display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:18px';
  for (const card of cards) grid.append(cardElement(card));
  el.append(heading, grid);
  return el;
}

function cardElement(card: CastCard): HTMLElement {
  const el = document.createElement('article');
  el.style.cssText =
    'position:relative;background:linear-gradient(#1a1626,#2c2536 70%,#3a3044);border:3px solid #241d2c;border-radius:16px;padding:12px 14px 14px;overflow:hidden';
  const art = decalCanvas(
    FRAME,
    (pen) => pen.at(0, LIFT, () => card.draw(pen)),
    'shapes',
    PX_PER_UNIT,
  );
  art.style.cssText = 'display:block;width:100%;height:auto';
  const now = portrait(card.now);
  now.style.cssText =
    'position:absolute;top:10px;right:10px;width:70px;height:70px;background:rgba(243,238,226,0.12);border:2px solid rgba(243,238,226,0.35);border-radius:12px';
  const nowLabel = document.createElement('span');
  nowLabel.textContent = 'now';
  nowLabel.style.cssText =
    'position:absolute;top:82px;right:10px;width:74px;text-align:center;font-size:16px;opacity:0.7';
  const name = document.createElement('h3');
  name.textContent = card.name;
  name.style.cssText = 'margin:0;padding-right:90px;font-size:30px';
  const species = document.createElement('p');
  species.textContent = `${card.species} · ${card.role}`;
  species.style.cssText = 'margin:2px 0 0;padding-right:90px;font-size:20px;color:#b8e0c8';
  const note = document.createElement('p');
  note.textContent = card.note;
  note.style.cssText = 'margin:8px 0 0;font-size:18px;line-height:1.25;opacity:0.85';
  el.append(name, species, now, nowLabel, art, note);
  return el;
}
