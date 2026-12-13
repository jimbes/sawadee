import { Room, type Client } from '@colyseus/core';
import {
  AvatarState,
  COAT_COLORS,
  LIMITS,
  ZoneState,
  type ChatMessage,
  type JoinOptions,
  type ZoneDefinition,
} from '@sawadee/shared';
import { AutomatonBrain, type AutomatonWorld } from './automaton';

const TICK_MS = 100;

/** Retire les caractères de contrôle et les espaces superflus, puis tronque. */
function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/**
 * Une zone de Sawadee. Ici, le serveur fait autorité sur :
 * - qui est présent et sous quel nom ;
 * - les automates (déplacements, paroles) ;
 * - la validité des déplacements des joueurs (vitesse, limites de la zone) ;
 * - le chat (nettoyage, anti-flood).
 *
 * Sur la place, chaque joueur calcule son propre déplacement et le serveur le vérifie :
 * c'est suffisant pour se promener. Les courses et le battle royale passeront à un
 * serveur qui simule lui-même la physique.
 */
export class ZoneRoom extends Room<{ state: ZoneState }> {
  maxClients = 100;
  maxMessagesPerSecond = 40;

  private zone!: ZoneDefinition;
  private readonly brains: AutomatonBrain[] = [];
  private readonly lastMove = new Map<string, number>();
  private readonly lastChat = new Map<string, number>();

  onCreate(options: { zone: ZoneDefinition }): void {
    this.zone = options.zone;
    const state = new ZoneState();
    state.zoneName = this.zone.name;
    this.setState(state);

    for (const def of this.zone.automatons) {
      const avatar = new AvatarState();
      avatar.name = def.name;
      avatar.kind = 'automate';
      avatar.coat = def.coat;
      const key = `automate:${def.id}`;
      this.state.avatars.set(key, avatar);
      this.brains.push(new AutomatonBrain(key, def, avatar));
    }

    const world: AutomatonWorld = {
      players: () => {
        const list: Array<{ key: string; name: string; x: number; z: number }> = [];
        this.state.avatars.forEach((a, key) => {
          if (a.kind === 'joueur') list.push({ key, name: a.name, x: a.x, z: a.z });
        });
        return list;
      },
      say: (from, name, text) => this.sendChat({ from, name, text, kind: 'automate' }),
    };
    this.setSimulationInterval((deltaMs) => {
      const dt = Math.min(deltaMs / 1000, 0.5);
      for (const brain of this.brains) brain.update(dt, world);
    }, TICK_MS);

    this.onMessage('move', (client, message) => this.handleMove(client, message));
    this.onMessage('chat', (client, message) => this.handleChat(client, message));

    console.log(`[zone] « ${this.zone.name} » ouverte (${this.roomId})`);
  }

  onJoin(client: Client, options?: Partial<JoinOptions>): void {
    const name = cleanText(options?.name, LIMITS.nameLength) || `Voyageur-${client.sessionId.slice(0, 4)}`;
    const coat = COAT_COLORS.includes(options?.coat as (typeof COAT_COLORS)[number])
      ? (options!.coat as number)
      : COAT_COLORS[0];

    const avatar = new AvatarState();
    avatar.name = name;
    avatar.kind = 'joueur';
    avatar.coat = coat;
    const { x, z, spread } = this.zone.spawn;
    avatar.x = x + (Math.random() - 0.5) * spread * 2;
    avatar.y = 0;
    avatar.z = z + (Math.random() - 0.5) * spread;
    avatar.heading = Math.PI;
    avatar.speed = 0;
    this.state.avatars.set(client.sessionId, avatar);
    this.lastMove.set(client.sessionId, Date.now());

    // Position de départ décidée par le serveur
    client.send('spawn', { x: avatar.x, z: avatar.z });
    this.sendChat({ name: 'Sawadee', text: `${name} arrive sur la place.`, kind: 'systeme' });
  }

  onLeave(client: Client): void {
    const avatar = this.state.avatars.get(client.sessionId);
    this.state.avatars.delete(client.sessionId);
    this.lastMove.delete(client.sessionId);
    this.lastChat.delete(client.sessionId);
    for (const brain of this.brains) brain.forget(client.sessionId);
    if (avatar) this.sendChat({ name: 'Sawadee', text: `${avatar.name} quitte la place.`, kind: 'systeme' });
  }

  onDispose(): void {
    console.log(`[zone] « ${this.zone.name} » fermée (${this.roomId})`);
  }

  private handleMove(client: Client, message: unknown): void {
    const avatar = this.state.avatars.get(client.sessionId);
    if (!avatar || typeof message !== 'object' || message === null) return;
    const { x, y, z, heading, speed } = message as Record<string, unknown>;
    if (![x, y, z, heading, speed].every(isFiniteNumber)) return;

    // Vitesse plausible ? Sinon on n'avance que de la distance autorisée.
    const now = Date.now();
    const elapsed = Math.max((now - (this.lastMove.get(client.sessionId) ?? now)) / 1000, 0.01);
    this.lastMove.set(client.sessionId, now);
    let nx = x as number;
    let nz = z as number;
    const dx = nx - avatar.x;
    const dz = nz - avatar.z;
    const distance = Math.hypot(dx, dz);
    const allowed = LIMITS.maxSpeed * elapsed + 0.5;
    if (distance > allowed) {
      nx = avatar.x + (dx / distance) * allowed;
      nz = avatar.z + (dz / distance) * allowed;
    }

    // Rester dans la zone
    const fromCenter = Math.hypot(nx, nz);
    if (fromCenter > this.zone.radius) {
      nx *= this.zone.radius / fromCenter;
      nz *= this.zone.radius / fromCenter;
    }

    avatar.x = nx;
    avatar.z = nz;
    avatar.y = Math.min(Math.max(y as number, 0), LIMITS.maxHeight);
    avatar.heading = heading as number;
    avatar.speed = Math.min(Math.max(speed as number, 0), LIMITS.maxSpeed);
  }

  private handleChat(client: Client, message: unknown): void {
    const avatar = this.state.avatars.get(client.sessionId);
    if (!avatar || typeof message !== 'object' || message === null) return;
    const text = cleanText((message as Record<string, unknown>).text, LIMITS.chatLength);
    if (!text) return;

    const now = Date.now();
    if (now - (this.lastChat.get(client.sessionId) ?? 0) < LIMITS.chatCooldownMs) return;
    this.lastChat.set(client.sessionId, now);

    this.sendChat({ from: client.sessionId, name: avatar.name, text, kind: 'joueur' });
  }

  private sendChat(message: ChatMessage): void {
    this.broadcast('chat', message);
  }
}
