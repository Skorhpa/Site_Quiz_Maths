/** Dessins du train de « Parallèle Express » (mini-jeu des angles, 5ᵉ), vus du dessus. */

/** Écart entre les deux rails, dans les unités du dessin du train. */
export const GAUGE = 110;

const pad = (x: number) => [-55, 55].map((y) =>
  `<rect x="${x}" y="${y - 7}" width="44" height="14" rx="5" fill="#1A1D27"/><rect x="${x + 6}" y="${y - 2}" width="32" height="4" rx="2" fill="#38BDF8"/>`).join('');

/** Locomotive, nez à droite : x de −126 à 122. */
export const LOCO = `
${pad(-108)}${pad(10)}
<path d="M-126 -44H46C92 -44 122 -20 122 0C122 20 92 44 46 44H-126Z" fill="#F0EDE8"/>
<path d="M-126 30H46C84 30 112 14 121 4C118 24 90 44 46 44H-126Z" fill="#1A1D27" opacity=".14"/>
<path d="M-126 -40H46C72 -40 92 -32 104 -21M-126 40H46C72 40 92 32 104 21" fill="none" stroke="#F472B6" stroke-width="5"/>
<path d="M-126 -14H40C56 -14 62 -8 64 0C62 8 56 14 40 14H-126Z" fill="#FB923C"/>
<path d="M66 -29C92 -23 104 -10 104 0C104 10 92 23 66 29C76 12 76 -12 66 -29Z" fill="#1A1D27"/>
<path d="M75 -22C91 -16 98 -7 98 -1C92 -7 84 -11 79 -11Z" fill="#38BDF8"/>
<rect x="-108" y="-9" width="50" height="18" rx="4" fill="#1A1D27" opacity=".32"/>
<path d="M-98 -9V9M-88 -9V9M-78 -9V9M-68 -9V9" stroke="#F0EDE8" stroke-width="2" opacity=".55"/>
<rect x="-34" y="-7" width="40" height="14" rx="7" fill="#F0EDE8" opacity=".9"/>
<path d="M-114 -30H34M-114 30H34" stroke="#38BDF8" stroke-width="5" stroke-dasharray="15 8" opacity=".85"/>`;

/** Voiture : x de −100 à 100. */
export const WAGON = `
<rect x="-114" y="-8" width="228" height="16" rx="4" fill="#1A1D27"/>
${pad(-84)}${pad(40)}
<rect x="-100" y="-44" width="200" height="88" rx="11" fill="#F0EDE8"/>
<path d="M-100 30H100V33A11 11 0 0 1 89 44H-89A11 11 0 0 1 -100 33Z" fill="#1A1D27" opacity=".14"/>
<path d="M-96 -40H96M-96 40H96" stroke="#F472B6" stroke-width="5"/>
<rect x="-100" y="-14" width="200" height="28" fill="#FB923C"/>
<rect x="-72" y="-9" width="42" height="18" rx="4" fill="#1A1D27" opacity=".32"/>
<rect x="30" y="-9" width="42" height="18" rx="4" fill="#1A1D27" opacity=".32"/>
<path d="M-88 -30H88M-88 30H88" stroke="#38BDF8" stroke-width="5" stroke-dasharray="15 8" opacity=".85"/>`;

/** Décalage du centre de chaque voiture derrière la locomotive. */
export const carOffset = (i: number) => (i === 0 ? 0 : 240 + (i - 1) * 214);
