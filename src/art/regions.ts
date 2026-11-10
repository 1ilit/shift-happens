/** The region map: which drawn object each pixel belongs to. */

/**
 * The region map's colour for object `id`: the id in red and green, and a check value in
 * blue. Canvas fills are antialiased, so the soft edge where two objects meet blends
 * their colours into a third; without the check, that blend can read back as some other
 * object's id, and stray specks of the drawing get treated as part of a far-off rock
 * (which then draws them over the player). A blend almost never has a matching check.
 */
export function regionColor(id: number): string {
  return `rgb(${id & 255}, ${(id >> 8) & 255}, ${regionCheck(id)})`;
}

/** The object id at a region-map pixel, or 0 for none (background, or a blended edge). */
export function regionId(r: number, g: number, b: number): number {
  const id = r + (g << 8);
  return id > 0 && b === regionCheck(id) ? id : 0;
}

function regionCheck(id: number): number {
  return 128 + ((id * 89 + 17) % 127);
}
