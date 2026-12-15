/**
 * Cygne noir (dessin original) : silhouette, ligne d'eau et reflets.
 * Coordonnées dans un carré de 100 × 100, partagées par le logo et les icônes.
 */
export const SWAN_BODY =
  "M21 72C15.5 70.5 11 66 7.5 59C14 60.5 21 59 27 55C33 45 43 40 51 41C55 41.5 58 43.5 60.5 46" +
  "C57.5 34 57 24 59 17C60.8 12 66 10 69.5 12.8C71.5 14.4 72.5 16.5 73.3 18.8L76.6 27.2" +
  "C74.4 25.4 72 23 70.2 21.4C68.8 20.4 67.4 20.4 66.4 21.6" +
  "C64.2 27 64.4 35 67 42C72 48 77.5 58 74.5 66C73 70 70 72 66 72Z";

export const SWAN_EYE = { cx: 67.4, cy: 14.7, r: 0.95 };

/** Ligne d'eau puis reflets, du plus large au plus fin : [tracé, épaisseur]. */
export const SWAN_WATER: [string, number][] = [
  ["M4 74.3H95", 2.2],
  ["M14 80.2C20 78.8 27 81.4 35 79.8S49 78.8 56 80.3S68 81.3 77 79.7", 2.3],
  ["M23 86.4C29 85 36 87.4 44 85.9S56 85.2 65 86.5", 2],
  ["M33 92.2C39 91 46 93.2 55 91.7", 1.7],
  ["M60 92.6C62 92 64 92.2 65.5 93", 1.4],
];

export const SWAN_INK = "#111114";
export const SWAN_PAPER = "#f4efe6";

/** Le cygne en SVG autonome sur une tuile ivoire arrondie (icônes). */
export function swanTileSvg(size: number): string {
  const water = SWAN_WATER.map(([d, w]) => `<path d="${d}" stroke-width="${w}"/>`).join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">` +
    `<rect width="64" height="64" rx="15" fill="${SWAN_PAPER}"/>` +
    `<g transform="translate(5 3) scale(.56)">` +
    `<path d="${SWAN_BODY}" fill="${SWAN_INK}"/>` +
    `<circle cx="${SWAN_EYE.cx}" cy="${SWAN_EYE.cy}" r="${SWAN_EYE.r}" fill="${SWAN_PAPER}"/>` +
    `<g fill="none" stroke="${SWAN_INK}" stroke-linecap="round">${water}</g>` +
    `</g></svg>`
  );
}
