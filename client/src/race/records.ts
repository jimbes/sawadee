/**
 * Records du circuit et « fantôme » de la meilleure course, gardés dans le navigateur.
 *
 * Le fantôme est un enregistrement de la trajectoire : 20 images par seconde, chacune
 * [temps, x, y, z, cap, inclinaison]. On le rejoue à la course suivante pour se mesurer
 * à son meilleur temps.
 */

const FRAME_SIZE = 6;
const RECORD_HZ = 20;

export interface RaceRecord {
  version: 1;
  /** Meilleur temps total (s). */
  bestTotal: number | null;
  /** Meilleur tour (s). */
  bestLap: number | null;
  /** Temps intermédiaires du meilleur tour : à chaque arche, puis à l'arrivée (s). */
  bestLapSplits: number[] | null;
  /** Fantôme de la meilleure course (tableau aplati). */
  ghost: number[] | null;
}

const empty = (): RaceRecord => ({ version: 1, bestTotal: null, bestLap: null, bestLapSplits: null, ghost: null });

export function loadRecord(circuit: string): RaceRecord {
  try {
    const record = JSON.parse(localStorage.getItem(`sawadee.course.${circuit}`) ?? 'null') as RaceRecord | null;
    return record?.version === 1 ? record : empty();
  } catch {
    return empty();
  }
}

export function saveRecord(circuit: string, record: RaceRecord): void {
  try {
    localStorage.setItem(`sawadee.course.${circuit}`, JSON.stringify(record));
  } catch {
    // Stockage plein ou désactivé : le record ne sera pas gardé, ce n'est pas bloquant.
  }
}

export interface GhostPose {
  x: number;
  y: number;
  z: number;
  heading: number;
  roll: number;
}

/** Enregistre une trajectoire pendant la course. */
export class GhostRecorder {
  private readonly frames: number[] = [];
  private lastTime = -Infinity;

  push(time: number, pose: GhostPose): void {
    if (time - this.lastTime < 1 / RECORD_HZ - 1e-4) return; // marge pour les arrondis
    this.lastTime = time;
    const round = (v: number) => Math.round(v * 100) / 100;
    this.frames.push(round(time), round(pose.x), round(pose.y), round(pose.z), round(pose.heading), round(pose.roll));
  }

  data(): number[] {
    return [...this.frames];
  }
}

/** Rejoue une trajectoire enregistrée, en interpolant entre deux images. */
export class GhostPlayer {
  private cursor = 0;

  constructor(private readonly frames: number[]) {}

  get duration(): number {
    return this.frames.length >= FRAME_SIZE ? this.frames[this.frames.length - FRAME_SIZE] : 0;
  }

  /** Pose au temps donné, ou null si la course du fantôme est finie. */
  sample(time: number): GhostPose | null {
    const f = this.frames;
    const count = f.length / FRAME_SIZE;
    if (count < 2 || time > this.duration) return null;
    if (time < f[this.cursor * FRAME_SIZE]) this.cursor = 0;
    while (this.cursor < count - 2 && f[(this.cursor + 1) * FRAME_SIZE] <= time) this.cursor++;
    const a = this.cursor * FRAME_SIZE;
    const b = a + FRAME_SIZE;
    const span = f[b] - f[a];
    const t = span > 0 ? Math.min(Math.max((time - f[a]) / span, 0), 1) : 0;
    const lerp = (i: number) => f[a + i] + (f[b + i] - f[a + i]) * t;
    const headingDelta = Math.atan2(Math.sin(f[b + 4] - f[a + 4]), Math.cos(f[b + 4] - f[a + 4]));
    return { x: lerp(1), y: lerp(2), z: lerp(3), heading: f[a + 4] + headingDelta * t, roll: lerp(5) };
  }
}

/** 83,456 s → « 1:23.456 » */
export function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(3).padStart(6, '0')}`;
}

/** Écart avec le record, signé : « −0.312 » ou « +1.045 ». */
export function formatDelta(seconds: number): string {
  return `${seconds < 0 ? '−' : '+'}${Math.abs(seconds).toFixed(3)}`;
}
