import type { AutomatonDefinition, AvatarState } from '@sawadee/shared';

/** Ce dont un automate a besoin pour percevoir et agir sur la zone. */
export interface AutomatonWorld {
  /** Joueurs présents : clé, pseudo et position. */
  players(): Array<{ key: string; name: string; x: number; z: number }>;
  say(automatonKey: string, name: string, text: string): void;
}

const GREET_DISTANCE = 6;
const GREET_COOLDOWN_S = 180;
const TALK_DISTANCE = 16;

const randomBetween = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T>(items: T[]): T => items[Math.floor(Math.random() * items.length)];

/**
 * Le « cerveau » d'un automate, exécuté sur le serveur : tous les joueurs voient donc
 * exactement le même automate au même endroit.
 *
 * Comportement : suivre sa ronde, marquer des pauses, saluer les joueurs qui
 * s'approchent, et lancer une réplique de temps en temps quand du monde est là.
 */
export class AutomatonBrain {
  private waypoint = 0;
  private pause = 0;
  private talkTimer = randomBetween(15, 30);
  private readonly greeted = new Map<string, number>();
  private elapsed = 0;

  constructor(
    readonly key: string,
    private readonly def: AutomatonDefinition,
    private readonly avatar: AvatarState,
  ) {
    const [x, z] = def.route[0];
    avatar.x = x;
    avatar.y = 0;
    avatar.z = z;
    avatar.heading = 0;
    avatar.speed = 0;
  }

  update(dt: number, world: AutomatonWorld): void {
    this.elapsed += dt;
    const players = world.players();

    // Saluer un joueur qui s'approche, et se tourner vers lui
    for (const player of players) {
      const distance = Math.hypot(player.x - this.avatar.x, player.z - this.avatar.z);
      const last = this.greeted.get(player.key);
      if (distance < GREET_DISTANCE && (last === undefined || this.elapsed - last > GREET_COOLDOWN_S)) {
        this.greeted.set(player.key, this.elapsed);
        world.say(this.key, this.def.name, pick(this.def.greetings).replaceAll('{nom}', player.name));
        this.pause = Math.max(this.pause, 3);
        this.avatar.heading = Math.atan2(player.x - this.avatar.x, player.z - this.avatar.z);
        this.talkTimer = Math.max(this.talkTimer, 12);
        break;
      }
    }

    // Réplique spontanée, seulement si quelqu'un peut l'entendre
    this.talkTimer -= dt;
    if (this.talkTimer <= 0) {
      this.talkTimer = randomBetween(25, 50);
      const audience = players.some((p) => Math.hypot(p.x - this.avatar.x, p.z - this.avatar.z) < TALK_DISTANCE);
      if (audience) world.say(this.key, this.def.name, pick(this.def.lines));
    }

    // Ronde
    if (this.pause > 0) {
      this.pause -= dt;
      this.avatar.speed = 0;
      return;
    }
    const [tx, tz] = this.def.route[this.waypoint];
    const dx = tx - this.avatar.x;
    const dz = tz - this.avatar.z;
    const distance = Math.hypot(dx, dz);
    const step = this.def.speed * dt;
    if (distance <= step) {
      this.avatar.x = tx;
      this.avatar.z = tz;
      this.avatar.speed = 0;
      this.waypoint = (this.waypoint + 1) % this.def.route.length;
      this.pause = randomBetween(this.def.pause[0], this.def.pause[1]);
      return;
    }
    this.avatar.x += (dx / distance) * step;
    this.avatar.z += (dz / distance) * step;
    this.avatar.heading = Math.atan2(dx, dz);
    this.avatar.speed = this.def.speed;
  }

  forget(playerKey: string): void {
    this.greeted.delete(playerKey);
  }
}
