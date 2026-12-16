/**
 * Apparence d'un voyageur et de son glisseur.
 *
 * Une apparence est une liste de petits numéros (un par élément : teint, chapeau…),
 * transmise sous forme d'un code court, par exemple « L1:0a2103… ». Le serveur la
 * vérifie avec `decodeLook` : un numéro inconnu est remplacé par la valeur par défaut.
 *
 * Pour ajouter un élément : l'ajouter À LA FIN de LOOK_KEYS (l'ordre fait partie du
 * format des codes déjà enregistrés), puis lui donner ses choix et sa valeur par défaut.
 * Pour ajouter un choix : l'ajouter à la fin de sa liste.
 */

export interface Swatch {
  nom: string;
  couleur: number;
}

/** Tissus : manteaux, pantalons, chapeaux, écharpes. */
export const TISSUS: readonly Swatch[] = [
  { nom: 'Rouille', couleur: 0x7a3b2a },
  { nom: 'Bleu de Prusse', couleur: 0x2f4a6b },
  { nom: 'Vert bouteille', couleur: 0x3d5c3a },
  { nom: 'Tabac', couleur: 0x6b4a2a },
  { nom: 'Prune', couleur: 0x5a2d4f },
  { nom: 'Anthracite', couleur: 0x2e2b2f },
  { nom: 'Noir', couleur: 0x1f1b1e },
  { nom: 'Bordeaux', couleur: 0x7d2430 },
  { nom: 'Ocre', couleur: 0x9a7034 },
  { nom: 'Bleu canard', couleur: 0x1f4d4f },
  { nom: 'Mastic', couleur: 0xa8987a },
  { nom: 'Crème', couleur: 0xd9ccb0 },
];

export const PEAUX: readonly Swatch[] = [
  { nom: 'Porcelaine', couleur: 0xf1cfb2 },
  { nom: 'Pêche', couleur: 0xd9a77e },
  { nom: 'Miel', couleur: 0xc08a5b },
  { nom: 'Cannelle', couleur: 0x9a6640 },
  { nom: 'Café', couleur: 0x6e4529 },
  { nom: 'Ébène', couleur: 0x4a2e1d },
];

export const CHEVEUX: readonly Swatch[] = [
  { nom: 'Noir', couleur: 0x1d1715 },
  { nom: 'Châtain', couleur: 0x5a3a22 },
  { nom: 'Roux', couleur: 0x9c4a1e },
  { nom: 'Blond', couleur: 0xc9a25a },
  { nom: 'Gris', couleur: 0x8d8a86 },
  { nom: 'Blanc', couleur: 0xe6e1d8 },
];

/** Métaux : garnitures (boucles, boutons, montures de lunettes, bras mécanique, glisseur). */
export const METAUX: readonly Swatch[] = [
  { nom: 'Laiton', couleur: 0xc9973f },
  { nom: 'Cuivre', couleur: 0xb3653a },
  { nom: 'Fonte', couleur: 0x2e2b2f },
  { nom: 'Argent', couleur: 0xb9bcc0 },
];

/** Peintures de coque du glisseur. */
export const PEINTURES: readonly Swatch[] = [
  { nom: 'Bois sombre', couleur: 0x5b3a24 },
  { nom: 'Bois clair', couleur: 0x8f5f36 },
  { nom: 'Laque rouge', couleur: 0x8f2a22 },
  { nom: 'Bleu de Prusse', couleur: 0x23405f },
  { nom: 'Vert anglais', couleur: 0x2c4a33 },
  { nom: 'Noir verni', couleur: 0x1d1b1e },
  { nom: 'Crème', couleur: 0xd8c8a4 },
];

/** Lueurs des coussins de vapeur sous le glisseur. */
export const LUEURS: readonly Swatch[] = [
  { nom: 'Cyan', couleur: 0x6fe6ff },
  { nom: 'Ambre', couleur: 0xffb347 },
  { nom: 'Émeraude', couleur: 0x5dff9a },
  { nom: 'Violette', couleur: 0xb07bff },
  { nom: 'Rose', couleur: 0xff7bb0 },
];

export const COIFFURES = ['Courte', 'Longue', 'Chignon', 'Boucles', 'Rasée'] as const;
export const PILOSITES = ['Aucune', 'Moustache', 'Favoris', 'Barbe'] as const;
export const CHAPEAUX = ['Haut-de-forme', 'Melon', "Casque d'aviateur", 'Canotier', 'Sans chapeau'] as const;
export const LUNETTES = ["D'aviateur", 'Monocle', 'Binocles', 'Sans'] as const;
export const TENUES = ['Redingote', 'Veste courte', 'Gilet', 'Cape'] as const;
export const ACCESSOIRES = ['Aucun', 'Écharpe', 'Sacoche', 'Chaudière dorsale', 'Bras mécanique'] as const;

/** Ordre des éléments dans un code d'apparence : ne jamais réordonner, ajouter à la fin. */
export const LOOK_KEYS = [
  'peau',
  'coiffure',
  'cheveux',
  'pilosite',
  'chapeau',
  'couleurChapeau',
  'lunettes',
  'tenue',
  'couleurTenue',
  'pantalon',
  'accessoire',
  'couleurAccessoire',
  'metal',
  'coque',
  'garniture',
  'flotteurs',
  'lueur',
] as const;

export type LookKey = (typeof LOOK_KEYS)[number];
export type Look = Record<LookKey, number>;

/** Choix possibles pour chaque élément. */
export const LOOK_CHOICES: Record<LookKey, readonly (Swatch | string)[]> = {
  peau: PEAUX,
  coiffure: COIFFURES,
  cheveux: CHEVEUX,
  pilosite: PILOSITES,
  chapeau: CHAPEAUX,
  couleurChapeau: TISSUS,
  lunettes: LUNETTES,
  tenue: TENUES,
  couleurTenue: TISSUS,
  pantalon: TISSUS,
  accessoire: ACCESSOIRES,
  couleurAccessoire: TISSUS,
  metal: METAUX,
  coque: PEINTURES,
  garniture: METAUX,
  flotteurs: METAUX,
  lueur: LUEURS,
};

/** L'apparence de départ : redingote rouille, haut-de-forme et lunettes d'aviateur. */
export const DEFAULT_LOOK: Readonly<Look> = {
  peau: 1,
  coiffure: 0,
  cheveux: 1,
  pilosite: 0,
  chapeau: 0,
  couleurChapeau: 6,
  lunettes: 0,
  tenue: 0,
  couleurTenue: 0,
  pantalon: 5,
  accessoire: 0,
  couleurAccessoire: 11,
  metal: 0,
  coque: 0,
  garniture: 0,
  flotteurs: 1,
  lueur: 0,
};

const PREFIX = 'L1:';

/** Code court d'une apparence (un caractère par élément, en base 36). */
export function encodeLook(look: Look): string {
  return PREFIX + LOOK_KEYS.map((key) => look[key].toString(36)).join('');
}

/**
 * Lit un code d'apparence venu de l'extérieur (navigateur, réseau). Ne lève jamais
 * d'erreur : tout ce qui est absent ou invalide prend la valeur par défaut.
 */
export function decodeLook(code: unknown): Look {
  const look: Look = { ...DEFAULT_LOOK };
  if (typeof code !== 'string' || !code.startsWith(PREFIX) || code.length > PREFIX.length + 64) return look;
  const digits = code.slice(PREFIX.length);
  LOOK_KEYS.forEach((key, i) => {
    const value = Number.parseInt(digits.charAt(i), 36);
    if (Number.isInteger(value) && value >= 0 && value < LOOK_CHOICES[key].length) look[key] = value;
  });
  return look;
}

/** Couleur d'un élément de type nuancier (tissu, métal, peinture…). */
export function lookColor(key: LookKey, look: Look): number {
  const choice = LOOK_CHOICES[key][look[key]];
  return typeof choice === 'string' ? 0xffffff : choice.couleur;
}

/** Apparence tirée au hasard, pour le bouton « Au hasard ». */
export function randomLook(random: () => number = Math.random): Look {
  const look = { ...DEFAULT_LOOK };
  for (const key of LOOK_KEYS) look[key] = Math.floor(random() * LOOK_CHOICES[key].length);
  // Les accessoires restent l'exception : pas un sur deux
  if (random() < 0.5) look.accessoire = 0;
  return look;
}
