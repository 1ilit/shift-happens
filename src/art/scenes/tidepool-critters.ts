import { circle, ellipse, type DecalPen, type Drawing } from '../../render/blob/blob-decals';

/**
 * The tide pool's little residents, as puppet drawings (units of 100 painting pixels,
 * centred, y up; each puppet's base is the bottom of its box). Every one is a real
 * tide-pool habit dressed up as office life.
 */

/** A small face: two dot eyes with shines, and an optional mouth. */
function face(
  pen: DecalPen,
  x: number,
  y: number,
  s: number,
  mood: 'happy' | 'shock' | 'flat' = 'happy',
): void {
  for (const side of [-1, 1]) {
    if (mood === 'flat') {
      const lid = new Path2D();
      lid.moveTo(x + side * 0.06 * s - 0.025 * s, y);
      lid.lineTo(x + side * 0.06 * s + 0.025 * s, y);
      pen.line(lid, 2.4);
      continue;
    }
    pen.solid(circle(x + side * 0.06 * s, y, 0.026 * s), '#1c1b22', false);
    pen.solid(circle(x + side * 0.06 * s - 0.008 * s, y + 0.01 * s, 0.009 * s), '#ffffff', false);
  }
  if (mood === 'shock') {
    pen.solid(ellipse(x, y - 0.06 * s, 0.018 * s, 0.026 * s), '#5a2030', false);
  } else if (mood === 'happy') {
    const m = new Path2D();
    m.arc(x, y - 0.03 * s, 0.025 * s, Math.PI * 0.15, Math.PI * 0.85);
    pen.line(m, 2);
  }
}

// ---- Hermit crabs (Shell Realty) ----

export const SHELL_BOX = [220, 180] as const;

/** A spiral sea-snail shell, `s` times normal size, empty or with a hermit crab in it. */
export function shellDrawing(s: number, crab: boolean, hiding = false): Drawing {
  const base = -SHELL_BOX[1] / 200;
  return (pen) => {
    pen.solid(ellipse(0, base + 0.03, 0.42 * s, 0.06 * s), 'rgba(80, 60, 40, 0.25)', false);
    const shell = new Path2D();
    shell.moveTo(-0.3 * s, base + 0.04);
    shell.quadraticCurveTo(-0.36 * s, base + 0.4 * s, -0.04 * s, base + 0.5 * s);
    shell.quadraticCurveTo(0.24 * s, base + 0.52 * s, 0.3 * s, base + 0.22 * s);
    shell.quadraticCurveTo(0.32 * s, base + 0.04, 0.0, base + 0.04);
    shell.closePath();
    pen.solid(shell, s > 1.1 ? '#f2d6b8' : '#e8c49a');
    const spiral = new Path2D();
    spiral.moveTo(-0.02 * s, base + 0.3 * s);
    spiral.arc(-0.04 * s, base + 0.28 * s, 0.08 * s, 0, Math.PI * 1.6);
    spiral.arc(-0.04 * s, base + 0.3 * s, 0.15 * s, Math.PI * 1.6, Math.PI * 3.1);
    pen.line(spiral, 2.2);
    // The opening, low on the right.
    pen.solid(ellipse(0.2 * s, base + 0.13 * s, 0.1 * s, 0.09 * s), crab ? '#c4505c' : '#5a3a3a');
    if (!crab || hiding) return;
    // Legs and claws poking out, and eyes on stalks.
    for (let k = 0; k < 3; k++) {
      const leg = new Path2D();
      leg.moveTo(0.24 * s, base + 0.1 * s);
      leg.quadraticCurveTo(
        0.34 * s + k * 0.03 * s,
        base + 0.14 * s,
        0.36 * s + k * 0.04 * s,
        base + 0.03,
      );
      pen.line(leg, 2.6);
    }
    pen.solid(ellipse(0.34 * s, base + 0.2 * s, 0.07 * s, 0.05 * s), '#e0606c');
    for (const dx of [0.17, 0.25]) {
      const stalk = new Path2D();
      stalk.moveTo(dx * s, base + 0.18 * s);
      stalk.lineTo(dx * s + 0.02 * s, base + 0.32 * s);
      pen.line(stalk, 2);
      pen.solid(circle(dx * s + 0.02 * s, base + 0.33 * s, 0.03 * s), '#1c1b22', false);
    }
  };
}

/** A hermit crab between shells: soft, pink, curly, and very embarrassed. */
export function nakedCrabDrawing(s: number): Drawing {
  const base = -SHELL_BOX[1] / 200;
  return (pen) => {
    const body = new Path2D();
    body.moveTo(-0.16 * s, base + 0.12 * s);
    body.bezierCurveTo(
      -0.3 * s,
      base + 0.32 * s,
      -0.02 * s,
      base + 0.4 * s,
      0.06 * s,
      base + 0.22 * s,
    );
    body.quadraticCurveTo(0.1 * s, base + 0.06 * s, -0.16 * s, base + 0.12 * s);
    pen.solid(body, '#f4b0b8');
    pen.solid(ellipse(0.12 * s, base + 0.14 * s, 0.1 * s, 0.07 * s), '#e0606c');
    for (let k = 0; k < 3; k++) {
      const leg = new Path2D();
      leg.moveTo(0.1 * s + k * 0.03 * s, base + 0.1 * s);
      leg.lineTo(0.14 * s + k * 0.05 * s, base + 0.03);
      pen.line(leg, 2.4);
    }
    face(pen, 0.14 * s, base + 0.26 * s, s * 1.2, 'shock');
  };
}

// ---- The open-plan mussel bed ----

export const MUSSELS_BOX = [260, 130] as const;

/** A clump of mussels glued to their rock (byssal threads), filtering, or all shut. */
export function musselsDrawing(open: boolean): Drawing {
  const base = -MUSSELS_BOX[1] / 200;
  const spots: [number, number, number][] = [
    [-0.9, 0.18, 0.4],
    [-0.6, 0.26, -0.2],
    [-0.3, 0.2, 0.3],
    [0.0, 0.28, -0.1],
    [0.3, 0.2, 0.25],
    [0.6, 0.27, -0.3],
    [0.9, 0.19, 0.2],
    [-0.45, 0.5, 0.1],
    [0.15, 0.52, -0.2],
    [0.7, 0.5, 0.15],
  ];
  return (pen) => {
    for (const [x, y, rot] of spots) {
      pen.at(
        x,
        base + y,
        () => {
          // Byssal threads: the glue that keeps them at their desks.
          const thread = new Path2D();
          thread.moveTo(0, -0.12);
          thread.lineTo(-0.05, -0.2);
          thread.moveTo(0, -0.12);
          thread.lineTo(0.05, -0.2);
          pen.line(thread, 1.4);
          pen.solid(ellipse(0, 0, 0.11, 0.2), '#2c2a4a');
          if (open) {
            pen.solid(ellipse(0, 0.02, 0.05, 0.15), '#f0b090');
            pen.solid(ellipse(0, 0.02, 0.025, 0.12), '#c8785a', false);
          } else {
            const seam = new Path2D();
            seam.moveTo(0, -0.18);
            seam.lineTo(0, 0.18);
            pen.line(seam, 1.6);
          }
        },
        rot,
      );
    }
  };
}

// ---- Stella, middle management ----

export const STELLA_BOX = [170, 150] as const;

/**
 * A sea star with reading glasses and a lanyard. Sea stars eat by pushing their own
 * stomach out of their body and onto lunch; she does it in meetings.
 */
export function stellaDrawing(stomach: boolean): Drawing {
  const base = -STELLA_BOX[1] / 200;
  return (pen) => {
    const cy = base + 0.62;
    pen.solid(ellipse(0, base + 0.05, 0.6, 0.08), 'rgba(80, 60, 40, 0.25)', false);
    const star = new Path2D();
    for (let k = 0; k <= 10; k++) {
      const a = Math.PI / 2 + (k / 10) * Math.PI * 2;
      const r = k % 2 ? 0.2 : 0.58;
      const x = Math.cos(a) * r;
      const y = cy + Math.sin(a) * r * 0.95;
      if (k === 0) star.moveTo(x, y);
      else star.lineTo(x, y);
    }
    star.closePath();
    pen.solid(star, '#f08a4a');
    for (let k = 0; k < 5; k++) {
      const a = Math.PI / 2 + (k / 5) * Math.PI * 2;
      for (const f of [0.22, 0.34, 0.46]) {
        pen.solid(circle(Math.cos(a) * f, cy + Math.sin(a) * f * 0.95, 0.022), '#ffd0a0', false);
      }
    }
    face(pen, 0, cy + 0.04, 1.4, stomach ? 'flat' : 'happy');
    // Reading glasses.
    for (const side of [-1, 1]) {
      const lens = new Path2D();
      lens.arc(side * 0.085, cy + 0.04, 0.05, 0, Math.PI * 2);
      pen.line(lens, 1.8);
    }
    // Lanyard and badge.
    const cord = new Path2D();
    cord.moveTo(-0.1, cy + 0.12);
    cord.lineTo(0, cy - 0.12);
    cord.lineTo(0.1, cy + 0.12);
    pen.line(cord, 1.6);
    pen.solid(ellipse(0, cy - 0.16, 0.06, 0.045), '#f6efe2');
    if (stomach) {
      // Her stomach, out for lunch: a frilly pink bag oozing from her middle.
      const bag = new Path2D();
      bag.moveTo(-0.12, cy - 0.1);
      bag.bezierCurveTo(-0.34, cy - 0.3, -0.18, cy - 0.58, 0.02, cy - 0.5);
      bag.bezierCurveTo(0.24, cy - 0.56, 0.32, cy - 0.28, 0.12, cy - 0.1);
      bag.closePath();
      pen.solid(bag, '#f4a8c0');
      pen.solid(ellipse(0.0, cy - 0.33, 0.12, 0.08), '#e888a8', false);
    }
  };
}

// ---- The intern: a sea cucumber ----

export const CUKE_BOX = [180, 110] as const;

/**
 * A sea cucumber, the unpaid intern. When too stressed, sea cucumbers shoot out their own
 * insides (sticky white threads) and grow them back later. It has quit. Dramatically.
 */
export function cucumberDrawing(quit: boolean): Drawing {
  const base = -CUKE_BOX[1] / 200;
  return (pen) => {
    pen.solid(ellipse(0, base + 0.04, 0.7, 0.07), 'rgba(80, 60, 40, 0.25)', false);
    if (quit) {
      // The insides, everywhere: sticky white spaghetti.
      for (let k = 0; k < 9; k++) {
        const t = new Path2D();
        t.moveTo(0.55, base + 0.2);
        t.bezierCurveTo(
          0.7 + k * 0.02,
          base + 0.5 - k * 0.04,
          0.8 + k * 0.03,
          base + 0.1,
          0.88 - k * 0.01,
          base + 0.05 + k * 0.03,
        );
        pen.line(t, 2.2);
      }
    }
    const body = new Path2D();
    body.moveTo(-0.62, base + 0.12);
    body.bezierCurveTo(-0.68, base + 0.42, -0.2, base + 0.48, 0.2, base + 0.42);
    body.bezierCurveTo(0.56, base + 0.4, 0.66, base + 0.2, 0.56, base + 0.1);
    body.quadraticCurveTo(0, base + 0.04, -0.62, base + 0.12);
    pen.solid(body, quit ? '#a87a6a' : '#8a5a4a');
    // Bumps along its back.
    for (let k = 0; k < 7; k++) {
      pen.solid(circle(-0.48 + k * 0.15, base + 0.4 + Math.sin(k) * 0.02, 0.03), '#c49080', false);
    }
    // Frilly feeding tentacles at the front end.
    for (let k = 0; k < 4; k++) {
      pen.solid(circle(-0.66, base + 0.16 + k * 0.07, 0.04), '#e0b8a0');
    }
    // An intern lanyard, blank.
    pen.solid(ellipse(-0.2, base + 0.24, 0.07, 0.05), '#f6efe2');
    face(pen, -0.44, base + 0.3, 1.3, quit ? 'flat' : 'happy');
  };
}

// ---- The pistol shrimp ----

export const SHRIMP_BOX = [130, 100] as const;

/** A tiny shrimp with one enormous claw, by its burrow; snapping, with a bang of bubbles. */
export function shrimpDrawing(snap: boolean): Drawing {
  const base = -SHRIMP_BOX[1] / 200;
  return (pen) => {
    pen.solid(ellipse(-0.2, base + 0.08, 0.28, 0.08), '#3a2c26');
    const body = new Path2D();
    body.moveTo(-0.35, base + 0.14);
    body.quadraticCurveTo(-0.2, base + 0.36, 0.08, base + 0.24);
    body.quadraticCurveTo(0.0, base + 0.08, -0.35, base + 0.14);
    pen.solid(body, '#f09a6a');
    face(pen, 0.0, base + 0.26, 0.8, snap ? 'shock' : 'happy');
    // The claw: open, or snapped shut with a burst.
    pen.solid(ellipse(0.2, base + 0.22, 0.13, 0.08, snap ? 0 : 0.3), '#e0784a');
    if (snap) {
      for (let k = 0; k < 6; k++) {
        pen.solid(
          circle(
            0.4 + (k % 3) * 0.08,
            base + 0.18 + Math.floor(k / 3) * 0.1,
            0.03 + (k % 2) * 0.02,
          ),
          '#e6f6ff',
        );
      }
      for (let k = 0; k < 3; k++) {
        const bang = new Path2D();
        bang.moveTo(0.36, base + 0.3 + k * 0.05);
        bang.lineTo(0.55, base + 0.36 + k * 0.08);
        pen.line(bang, 2);
      }
    } else {
      const jaw = new Path2D();
      jaw.moveTo(0.28, base + 0.24);
      jaw.lineTo(0.38, base + 0.32);
      pen.line(jaw, 2.4);
    }
  };
}

// ---- Parking: the limpet ----

export const LIMPET_BOX = [110, 90] as const;

/**
 * A limpet: it grazes about, then always comes back to the exact same spot, worn to fit
 * its shell (a "home scar"). Assigned parking. Poked, it clamps down flat.
 */
export function limpetDrawing(clamped: boolean): Drawing {
  const base = -LIMPET_BOX[1] / 200;
  return (pen) => {
    const lift = clamped ? 0 : 0.06;
    if (!clamped) pen.solid(ellipse(0, base + 0.06, 0.3, 0.05), '#d8a090');
    const cone = new Path2D();
    cone.moveTo(-0.34, base + 0.05 + lift);
    cone.quadraticCurveTo(-0.1, base + 0.3 + lift, 0, base + (clamped ? 0.34 : 0.4) + lift);
    cone.quadraticCurveTo(0.1, base + 0.3 + lift, 0.34, base + 0.05 + lift);
    cone.closePath();
    pen.solid(cone, '#c8b8a0');
    for (const f of [0.35, 0.65]) {
      const ring = new Path2D();
      ring.moveTo(-0.34 * f, base + 0.05 + lift + 0.3 * (1 - f));
      ring.quadraticCurveTo(
        0,
        base + 0.12 + lift + 0.3 * (1 - f),
        0.34 * f,
        base + 0.05 + lift + 0.3 * (1 - f),
      );
      pen.line(ring, 1.6);
    }
    if (!clamped) face(pen, 0.0, base + 0.08, 0.7, 'happy');
  };
}

// ---- The suggestion box: a clam ----

export const CLAM_BOX = [140, 110] as const;

/** A clam with a SUGGESTIONS label: it opens, it closes. What goes in does not come out. */
export function clamDrawing(open: boolean): Drawing {
  const base = -CLAM_BOX[1] / 200;
  return (pen) => {
    pen.solid(ellipse(0, base + 0.05, 0.5, 0.07), 'rgba(80, 60, 40, 0.25)', false);
    const bottom = new Path2D();
    bottom.moveTo(-0.46, base + 0.2);
    bottom.quadraticCurveTo(0, base - 0.06, 0.46, base + 0.2);
    bottom.closePath();
    pen.solid(bottom, '#c8a8d8');
    if (open) {
      pen.solid(ellipse(0, base + 0.22, 0.38, 0.06), '#f4c0c8');
      pen.solid(circle(0.05, base + 0.24, 0.05), '#f6f2ec');
      const top = new Path2D();
      top.moveTo(-0.46, base + 0.24);
      top.quadraticCurveTo(-0.3, base + 0.7, 0.4, base + 0.6);
      top.quadraticCurveTo(0.2, base + 0.38, -0.46, base + 0.24);
      pen.solid(top, '#d8bce4');
    } else {
      const top = new Path2D();
      top.moveTo(-0.46, base + 0.2);
      top.quadraticCurveTo(0, base + 0.62, 0.46, base + 0.2);
      top.closePath();
      pen.solid(top, '#d8bce4');
      for (let k = -2; k <= 2; k++) {
        const rib = new Path2D();
        rib.moveTo(k * 0.08, base + 0.22);
        rib.lineTo(k * 0.12, base + 0.38 - Math.abs(k) * 0.04);
        pen.line(rib, 1.4);
      }
    }
  };
}

// ---- Shelly, the realtor ----

export const SHELLY_BOX = [170, 160] as const;

/** A hermit crab in a very good conch, with a tie and a smile for every client. */
export function shellyDrawing(): Drawing {
  const base = -SHELLY_BOX[1] / 200;
  return (pen) => {
    pen.solid(ellipse(0, base + 0.04, 0.6, 0.08), 'rgba(10, 14, 30, 0.3)', false);
    // The conch: pink, flared, glossy.
    const conch = new Path2D();
    conch.moveTo(-0.6, base + 0.1);
    conch.quadraticCurveTo(-0.7, base + 0.7, -0.15, base + 0.9);
    conch.quadraticCurveTo(0.25, base + 1.0, 0.3, base + 0.6);
    conch.quadraticCurveTo(0.45, base + 0.4, 0.2, base + 0.1);
    conch.closePath();
    pen.solid(conch, '#f2b8b0');
    for (const k of [0.3, 0.5, 0.7]) {
      const ridge = new Path2D();
      ridge.moveTo(-0.55, base + k);
      ridge.quadraticCurveTo(-0.2, base + k + 0.08, 0.2, base + k);
      pen.line(ridge, 1.6);
    }
    pen.solid(ellipse(-0.35, base + 0.82, 0.06, 0.04), '#ffffff', false);
    // The crab, leaning out of the opening: claws, legs, eyes on stalks, a tie.
    pen.solid(ellipse(0.28, base + 0.32, 0.2, 0.18), '#e0606c');
    pen.solid(ellipse(0.5, base + 0.22, 0.14, 0.08), '#e0606c');
    for (let k = 0; k < 3; k++) {
      const leg = new Path2D();
      leg.moveTo(0.3 + k * 0.05, base + 0.18);
      leg.lineTo(0.38 + k * 0.08, base + 0.04);
      pen.line(leg, 2.4);
    }
    for (const dx of [0.2, 0.34]) {
      const stalk = new Path2D();
      stalk.moveTo(dx, base + 0.46);
      stalk.lineTo(dx + 0.02, base + 0.62);
      pen.line(stalk, 2);
      pen.solid(circle(dx + 0.02, base + 0.64, 0.045), '#1c1b22', false);
      pen.solid(circle(dx + 0.01, base + 0.655, 0.014), '#ffffff', false);
    }
    const tie = new Path2D();
    tie.moveTo(0.27, base + 0.42);
    tie.lineTo(0.23, base + 0.22);
    tie.lineTo(0.28, base + 0.16);
    tie.lineTo(0.33, base + 0.22);
    tie.closePath();
    pen.solid(tie, '#3a5ac8');
    const smile = new Path2D();
    smile.arc(0.28, base + 0.36, 0.05, Math.PI * 0.15, Math.PI * 0.85);
    pen.line(smile, 1.6);
  };
}
