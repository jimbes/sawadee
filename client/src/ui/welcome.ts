import { COAT_COLORS, DEFAULT_LOOK, LIMITS, TISSUS, decodeLook, encodeLook, type JoinOptions, type Look } from '@sawadee/shared';
import type { Wardrobe } from './wardrobe';

const STORAGE_KEY = 'sawadee.profil';

export interface Profile {
  name: string;
  look: Look;
}

/** Profil gardé dans le navigateur : nom et apparence. */
export function loadProfile(): Profile {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as { name?: unknown; look?: unknown; coat?: unknown };
    const name = typeof saved.name === 'string' ? saved.name.slice(0, LIMITS.nameLength) : '';
    if (typeof saved.look === 'string') return { name, look: decodeLook(saved.look) };
    // Profil d'avant le vestiaire : seule la couleur du manteau était gardée
    const tissu = TISSUS.findIndex((t) => t.couleur === saved.coat);
    return { name, look: { ...DEFAULT_LOOK, couleurTenue: tissu >= 0 ? tissu : DEFAULT_LOOK.couleurTenue } };
  } catch {
    return { name: '', look: { ...DEFAULT_LOOK } };
  }
}

export function saveProfile(profile: Profile): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ name: profile.name, look: encodeLook(profile.look) }));
}

/**
 * Écran d'arrivée : choix du pseudo, de la couleur du manteau, et accès au vestiaire
 * pour tout le reste. Les choix sont mémorisés dans le navigateur.
 */
export function showWelcome(wardrobe: Wardrobe, onEnter: (options: JoinOptions, look: Look) => Promise<void>): void {
  const overlay = document.getElementById('welcome')!;
  const form = document.getElementById('welcome-form') as HTMLFormElement;
  const nameInput = document.getElementById('welcome-name') as HTMLInputElement;
  const swatches = document.getElementById('welcome-coats')!;
  const customize = document.getElementById('welcome-customize')!;
  const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;

  const profile = loadProfile();
  nameInput.maxLength = LIMITS.nameLength;
  nameInput.value = profile.name;

  const coatIndex = (color: number) => TISSUS.findIndex((t) => t.couleur === color);
  const markCoat = () =>
    swatches.querySelectorAll<HTMLElement>('.swatch').forEach((s) => {
      s.classList.toggle('selected', Number(s.dataset.tissu) === profile.look.couleurTenue);
    });

  for (const color of COAT_COLORS) {
    const swatch = document.createElement('button');
    swatch.type = 'button';
    swatch.className = 'swatch';
    swatch.dataset.tissu = String(coatIndex(color));
    swatch.style.background = `#${color.toString(16).padStart(6, '0')}`;
    swatch.title = TISSUS[coatIndex(color)].nom;
    swatch.setAttribute('aria-label', `Manteau ${TISSUS[coatIndex(color)].nom}`);
    swatch.addEventListener('click', () => {
      profile.look.couleurTenue = coatIndex(color);
      markCoat();
    });
    swatches.append(swatch);
  }
  markCoat();

  customize.addEventListener('click', () => {
    wardrobe.open(profile.look, (look) => {
      profile.look = look;
      markCoat();
    });
  });

  overlay.classList.add('visible');
  nameInput.focus();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    profile.name = nameInput.value.trim().slice(0, LIMITS.nameLength);
    saveProfile(profile);
    button.disabled = true;
    button.textContent = 'Connexion…';
    const options: JoinOptions = {
      name: profile.name,
      look: encodeLook(profile.look),
      coat: TISSUS[profile.look.couleurTenue].couleur,
    };
    await onEnter(options, profile.look);
    overlay.classList.remove('visible');
  });
}
