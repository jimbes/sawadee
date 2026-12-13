import { COAT_COLORS, LIMITS, type JoinOptions } from '@sawadee/shared';

const STORAGE_KEY = 'sawadee.profil';

/**
 * Écran d'arrivée : choix du pseudo et de la couleur du manteau.
 * Les choix sont mémorisés dans le navigateur pour la prochaine visite.
 */
export function showWelcome(onEnter: (options: JoinOptions) => Promise<void>): void {
  const overlay = document.getElementById('welcome')!;
  const form = document.getElementById('welcome-form') as HTMLFormElement;
  const nameInput = document.getElementById('welcome-name') as HTMLInputElement;
  const swatches = document.getElementById('welcome-coats')!;
  const button = form.querySelector('button')!;

  let saved: Partial<JoinOptions> = {};
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<JoinOptions>;
  } catch {
    saved = {};
  }
  let coat: number = COAT_COLORS.includes(saved.coat as (typeof COAT_COLORS)[number]) ? saved.coat! : COAT_COLORS[0];
  nameInput.maxLength = LIMITS.nameLength;
  nameInput.value = saved.name ?? '';

  for (const color of COAT_COLORS) {
    const swatch = document.createElement('button');
    swatch.type = 'button';
    swatch.className = 'swatch';
    swatch.style.background = `#${color.toString(16).padStart(6, '0')}`;
    swatch.setAttribute('aria-label', 'Couleur du manteau');
    swatch.classList.toggle('selected', color === coat);
    swatch.addEventListener('click', () => {
      coat = color;
      swatches.querySelectorAll('.swatch').forEach((s) => s.classList.toggle('selected', s === swatch));
    });
    swatches.append(swatch);
  }

  overlay.classList.add('visible');
  nameInput.focus();

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const options: JoinOptions = { name: nameInput.value.trim().slice(0, LIMITS.nameLength), coat };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(options));
    button.disabled = true;
    button.textContent = 'Connexion…';
    await onEnter(options);
    overlay.classList.remove('visible');
  });
}
