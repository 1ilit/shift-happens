import { decalCanvas, type Drawing } from '../render/blob/blob-decals';
import {
  BACTERIUM_LOOK,
  MAC_LOOK,
  PLATELET_LOOK,
  RUBY_LOOK,
  SALES_LOOK,
  TIK_LOOK,
  CEO_LOOK,
  VIRUS_LOOK,
  BARB_LOOK,
  CHLO_LOOK,
  CHLORO_LOOK,
  EUGLENA_LOOK,
  GUARD_LOOK,
  GUARD_NIGHT_LOOK,
  VELELLA_LOOK,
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
import { BLOB_DRAWINGS, CAST_DRAWINGS, DRAWN_FRAME, DRAWN_LIFT } from '../render/blob/drawn-cast';
import { portrait } from '../render/blob/portrait';

/**
 * `?cast`: a design sheet for the cast of Onboarding and the Office. Each character is
 * redrawn as a blob like the player (same gumdrop body and hem; Gary and Mito keep their
 * own shapes), next to how it looks in the game. The drawings themselves are in render/blob/drawn-cast.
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
    note: 'Built like you: a taller pink gumdrop with his soft hem. Paramecium cilia fringing her top and sides, the fold of her oral groove, glasses, tie and clipboard.',
    now: HR_LOOK,
    draw: BLOB_DRAWINGS.hr,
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
    note: 'A big lilac gumdrop reaching out with two pseudopods. Its nucleus, a vacuole and Mito inside (swallowed whole, never digested, still in onboarding), a HIRING badge and a huge grin.',
    now: RECRUITER_LOOK,
    draw: BLOB_DRAWINGS.recruiter,
  },
  {
    name: 'Pam',
    species: 'Diatom',
    role: 'Day shift, gossip',
    note: 'A gold gumdrop in her glass house: a clear glass band with a ring of pores round her middle, a glass lid on top, golden chloroplasts glowing through.',
    now: PAM_LOOK,
    draw: BLOB_DRAWINGS.pam,
  },
  {
    name: 'Dennis',
    species: 'Cyanothece',
    role: 'Night shift, same desk',
    note: 'A sleepy teal gumdrop in a night cap with a moon. Thylakoid rings inside (he fixes nitrogen only at night), bags under his eyes.',
    now: DENNIS_LOOK,
    draw: BLOB_DRAWINGS.dennis,
  },
  {
    name: 'The printer',
    species: 'Budding yeast',
    role: 'Stuck mid-print',
    note: 'A cream gumdrop with its bud (a little copy of itself) stuck halfway out of the top. Bud scars from every copy before, a drop of sweat, PAPER JAM.',
    now: PRINTER_LOOK,
    draw: BLOB_DRAWINGS.printer,
  },
  {
    name: 'Steve',
    species: 'Chlamydomonas',
    role: 'Lost his flagellum',
    note: 'A green gumdrop with one flagellum left and a plaster where the other was. His cup-shaped chloroplast, a red eyespot, a crumple crease.',
    now: STEVE_LOOK,
    draw: BLOB_DRAWINGS.steve,
  },
  {
    name: 'Lyso',
    species: 'Lysosome',
    role: 'Night janitor',
    note: 'A calm violet gumdrop with little chomping enzymes inside, leaning on his mop.',
    now: LYSO_LOOK,
    draw: BLOB_DRAWINGS.lyso,
  },
  {
    name: 'Lumi',
    species: 'Dinoflagellate',
    role: 'Night security',
    note: 'A glowing teal gumdrop: a lantern on her horn, the groove round her waist with a flagellum rippling in it, a trailing flagellum, a security star.',
    now: LUMI_LOOK,
    draw: BLOB_DRAWINGS.lumi,
  },
];

const TIDEPOOL: readonly CastCard[] = [
  {
    name: 'Barb',
    species: 'Barnacle',
    role: 'Reception',
    note: 'Her whole self is her shell: a soft coral dome of plates fanning up from the bottom, her face right on it. Reading glasses on a chain.',
    now: BARB_LOOK,
    draw: BLOB_DRAWINGS.barb,
  },
  {
    name: 'The leaf shuttle',
    species: 'By-the-wind sailor (Velella)',
    role: 'Transport',
    note: 'A round blue jelly of a bell with a wavy, flared rim and freckles, long wavy tentacles hanging underneath, and (being a sailor) a little white sailor cap, worn at an angle.',
    now: VELELLA_LOOK,
    draw: BLOB_DRAWINGS.velella,
  },
];

const LEAF: readonly CastCard[] = [
  {
    name: 'Euglena',
    species: 'Euglena',
    role: 'Waiting for an interview',
    note: 'Slender and bright green (she photosynthesises) with a long wavy flagellum (she also swims), a red eyespot and chloroplast specks. Plant or animal? Both.',
    now: EUGLENA_LOOK,
    draw: BLOB_DRAWINGS.euglena,
  },
  {
    name: 'The guard cells',
    species: 'Guard cells (stoma)',
    role: 'Security, and also the door',
    note: 'Tall and leafy green, with the thick inner wall guard cells really have as a darker curve down one side, a peaked security cap and a badge.',
    now: GUARD_LOOK,
    draw: BLOB_DRAWINGS.guard,
  },
  {
    name: 'The night guards',
    species: 'Guard cells (stoma, after dark)',
    role: 'Night security, and also the shut door',
    note: 'The same job, slumped: guard cells lose water at night and go limp, which is how the stoma shuts. Squat, droopy, dusky green, a moon on the cap, a thermos of coffee.',
    now: GUARD_NIGHT_LOOK,
    draw: BLOB_DRAWINGS.guardNight,
  },
  {
    name: 'Chlo',
    species: 'Chloroplast',
    role: 'Green Energy, team lead',
    note: 'A deep-green blob with three stacks of grana (green coins) showing inside, a big grin and her headset.',
    now: CHLO_LOOK,
    draw: BLOB_DRAWINGS.chlo,
  },
  {
    name: 'Green Energy',
    species: 'Chloroplasts',
    role: 'The team',
    note: 'Chlo, smaller, without the headset.',
    now: CHLORO_LOOK,
    draw: BLOB_DRAWINGS.chloro,
  },
];

const FISH: readonly CastCard[] = [
  {
    name: 'Mac',
    species: 'Macrophage',
    role: 'Head of Security',
    note: 'A big pale-lilac gumdrop, lumpy at the sides where his pseudopods bulge (he engulfs people). Sunglasses indoors, a headset, a badge.',
    now: MAC_LOOK,
    draw: BLOB_DRAWINGS.mac,
  },
  {
    name: 'Ruby',
    species: 'Red blood cell (a fish one)',
    role: 'Courier, oxygen',
    note: 'A plump red oval with a darker nucleus low on her middle (fish blood cells keep theirs), a courier bag across her front, out of breath.',
    now: RUBY_LOOK,
    draw: BLOB_DRAWINGS.ruby,
  },
  {
    name: 'The platelets',
    species: 'Thrombocytes',
    role: 'Facilities, for leaks (day crew)',
    note: 'Tiny pale-gold chips, sleepy-eyed, each in a little orange hard hat.',
    now: PLATELET_LOOK,
    draw: BLOB_DRAWINGS.platelet,
  },
  {
    name: 'The "consultant"',
    species: 'Bacterium (a rod)',
    role: 'Sneaking through the line-up',
    note: 'Tall and narrow like a rod-shaped bacterium, yellow-green, a little whip of a flagellum, a tie, and a hand-written badge that says SELF.',
    now: BACTERIUM_LOOK,
    draw: BLOB_DRAWINGS.bacterium,
  },
  {
    name: 'The Consultant',
    species: 'Virus',
    role: 'The night intruder, "here to help you scale"',
    note: 'Purple, bristling with knobbed spikes round the top, sunglasses, a black tie and a clipboard.',
    now: VIRUS_LOOK,
    draw: BLOB_DRAWINGS.virus,
  },
  {
    name: 'Sales',
    species: 'Muscle cell',
    role: 'Sales, always tired by mid-afternoon',
    note: 'Long and low and pink, faint stripes across (muscle under a microscope), sleepy eyes, a loosened tie.',
    now: SALES_LOOK,
    draw: BLOB_DRAWINGS.sales,
  },
];

const BEACH: readonly CastCard[] = [
  {
    name: 'Tik',
    species: 'Lobe-finned fish (Tiktaalik)',
    role: 'Head of Expansion, keen to go on land',
    note: 'A chubby round salmon blob, side on: eyes up on top, a wide grin, cream belly, gill marks, lobe fins with pink fans swept back (no legs, yet), a short tail with a pink fin.',
    now: TIK_LOOK,
    draw: BLOB_DRAWINGS.tik,
  },
  {
    name: 'The Founder',
    species: 'Cyanobacterium',
    role: 'The CEO, on top of the stromatolite it built',
    note: 'Small and teal with stacked thylakoids showing, white brows and moustache, round spectacles, a gold tie, a walking stick.',
    now: CEO_LOOK,
    draw: BLOB_DRAWINGS.founder,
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
      'Everyone built like the player (the same gumdrop body and soft, uneven hem), species shown in the details. Gary and Mito stay as they are. Small inset: how they look in the game now.';
    sub.style.cssText = 'margin:-18px 0 0;font-size:22px;opacity:0.75';
    page.append(
      title,
      sub,
      section('Onboarding', ONBOARDING),
      section('The Office', OFFICE),
      section('Tuesday: the tide pool', TIDEPOOL),
      section('Tuesday: the leaf', LEAF),
      section('Wednesday: the fish', FISH),
      section('Thursday: the beach', BEACH),
    );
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
