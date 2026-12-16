import { formatDelta, formatTime } from './records';

/** Résultat affiché à l'arrivée. */
export interface RaceResult {
  total: number;
  laps: number[];
  bestLap: number;
  newRecord: boolean;
  previousBest: number | null;
}

/**
 * Affichage de la course par-dessus la scène : tour, chrono, record, vitesse,
 * réserve de vapeur, compte à rebours et tableau d'arrivée.
 */
export class RaceHud {
  private readonly root: HTMLDivElement;
  private readonly lap: HTMLElement;
  private readonly time: HTMLElement;
  private readonly best: HTMLElement;
  private readonly message: HTMLElement;
  private readonly countdown: HTMLElement;
  private readonly speed: HTMLElement;
  private readonly steam: HTMLElement;
  private readonly steamBar: HTMLElement;
  private readonly results: HTMLElement;
  private messageTimer = 0;

  constructor(
    private readonly laps: number,
    actions: { onRestart: () => void; onExit: () => void },
  ) {
    this.root = document.createElement('div');
    this.root.id = 'race-hud';
    this.root.innerHTML = `
      <div class="race-top">
        <div class="race-lap">Tour <b>1</b>/${laps}</div>
        <div class="race-time">0:00.000</div>
        <div class="race-best">Record : —</div>
      </div>
      <div class="race-message"></div>
      <div class="race-countdown"></div>
      <div class="race-gauges">
        <div class="race-speed"><b>0</b><span>km/h</span></div>
        <div class="race-steam"><span>Vapeur</span><div class="race-bar"><div class="race-fill"></div></div></div>
      </div>
      <div class="race-results">
        <h2></h2>
        <p class="race-total"></p>
        <ol class="race-laps"></ol>
        <div class="race-buttons">
          <button type="button" data-action="restart">Rejouer <kbd>R</kbd></button>
          <button type="button" data-action="exit">Retour à la place <kbd>Échap</kbd></button>
        </div>
      </div>
      <div class="race-touch">
        <button type="button" data-action="exit" aria-label="Quitter la course">✕</button>
      </div>`;
    document.body.append(this.root);

    const q = (selector: string) => this.root.querySelector<HTMLElement>(selector)!;
    this.lap = q('.race-lap b');
    this.time = q('.race-time');
    this.best = q('.race-best');
    this.message = q('.race-message');
    this.countdown = q('.race-countdown');
    this.speed = q('.race-speed b');
    this.steam = q('.race-steam');
    this.steamBar = q('.race-fill');
    this.results = q('.race-results');

    this.root.querySelectorAll<HTMLButtonElement>('button[data-action]').forEach((button) =>
      button.addEventListener('click', () => (button.dataset.action === 'restart' ? actions.onRestart() : actions.onExit())),
    );
  }

  show(visible: boolean): void {
    this.root.classList.toggle('visible', visible);
  }

  reset(bestTotal: number | null): void {
    this.results.classList.remove('visible');
    this.setLap(1);
    this.setTime(0);
    this.best.textContent = bestTotal === null ? 'Record : —' : `Record : ${formatTime(bestTotal)}`;
    this.message.classList.remove('visible');
  }

  setLap(lap: number): void {
    this.lap.textContent = String(Math.min(lap, this.laps));
  }

  setTime(seconds: number): void {
    this.time.textContent = formatTime(seconds);
  }

  setGauges(speed: number, steam: number, boosting: boolean): void {
    this.speed.textContent = String(Math.round(Math.abs(speed) * 3.6));
    this.steamBar.style.width = `${Math.round(steam * 100)}%`;
    this.steam.classList.toggle('boosting', boosting);
  }

  /** Grand chiffre au centre (3, 2, 1, Partez !), ou rien. */
  setCountdown(text: string): void {
    if (this.countdown.textContent === text) return;
    this.countdown.textContent = text;
    this.countdown.classList.remove('pop');
    void this.countdown.offsetWidth; // relance l'animation
    if (text) this.countdown.classList.add('pop');
  }

  /** Message temporaire sous le chrono ; `tone` colore les écarts de temps. */
  flash(text: string, tone: 'neutral' | 'ahead' | 'behind' | 'warning' = 'neutral', seconds = 2.2): void {
    this.message.textContent = text;
    this.message.className = `race-message visible ${tone}`;
    this.messageTimer = seconds;
  }

  flashDelta(label: string, delta: number): void {
    this.flash(`${label} ${formatDelta(delta)}`, delta <= 0 ? 'ahead' : 'behind');
  }

  update(dt: number): void {
    if (this.messageTimer <= 0) return;
    this.messageTimer -= dt;
    if (this.messageTimer <= 0) this.message.classList.remove('visible');
  }

  showResults(result: RaceResult): void {
    const title = this.results.querySelector('h2')!;
    title.textContent = result.newRecord ? 'Nouveau record !' : 'Arrivée !';
    const total = this.results.querySelector('.race-total')!;
    total.textContent = formatTime(result.total);
    if (result.previousBest !== null) total.textContent += `  (${formatDelta(result.total - result.previousBest)})`;
    const list = this.results.querySelector('.race-laps')!;
    list.innerHTML = '';
    result.laps.forEach((lap) => {
      const item = document.createElement('li');
      item.textContent = formatTime(lap);
      if (lap === result.bestLap) item.className = 'best';
      list.append(item);
    });
    this.results.classList.add('visible');
  }

  dispose(): void {
    this.root.remove();
  }
}
