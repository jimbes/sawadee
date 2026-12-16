import { Callbacks, Client, type Room } from '@colyseus/sdk';
import {
  MOVE_SEND_HZ,
  ZONE_ROOM,
  ZoneState,
  type AvatarState,
  type ChatMessage,
  LIMITS,
  type JoinOptions,
  type LookMessage,
  type MoveMessage,
} from '@sawadee/shared';

interface AvatarCallbacks {
  onAdd(property: 'avatars', handler: (avatar: AvatarState, key: string) => void): void;
  onRemove(property: 'avatars', handler: (avatar: AvatarState, key: string) => void): void;
  onChange(instance: AvatarState, handler: () => void): void;
}

export interface ZoneEvents {
  onAvatarAdded(key: string, state: AvatarState): void;
  onAvatarChanged(key: string, state: AvatarState): void;
  onAvatarRemoved(key: string): void;
  onChat(message: ChatMessage): void;
  onSpawn(x: number, z: number): void;
  onDisconnected(): void;
}

/** Connexion à une zone : envoie nos déplacements et nos messages, relaie ceux des autres. */
export class ZoneConnection {
  private lastSent = 0;
  private lastMove: MoveMessage | null = null;
  private lastLookSent = 0;
  private pendingLook: ReturnType<typeof setTimeout> | null = null;

  private constructor(private readonly room: Room<any, ZoneState>) {}

  get sessionId(): string {
    return this.room.sessionId;
  }

  static async join(
    serverUrl: string,
    options: JoinOptions,
    events: ZoneEvents,
    timeoutMs = 10000,
  ): Promise<ZoneConnection> {
    const client = new Client(serverUrl);
    const joining = client.joinOrCreate(ZONE_ROOM, options, ZoneState);
    let timedOut = false;
    // Si la connexion aboutit après le délai, on la referme : sinon le serveur garderait
    // un avatar fantôme pendant que le joueur explore en solo.
    joining
      .then((room) => {
        if (timedOut) void room.leave();
      })
      .catch(() => undefined);
    const timeout = new Promise<never>((_, reject) =>
      setTimeout(() => {
        timedOut = true;
        reject(new Error('Délai de connexion dépassé'));
      }, timeoutMs),
    );
    const room = await Promise.race([joining, timeout]);
    const connection = new ZoneConnection(room);

    // Notre propre avatar est géré localement : on ne relaie que les autres.
    // Les types de Colyseus ne déduisent pas le contenu de la map : on le précise ici.
    const callbacks = Callbacks.get(room) as unknown as AvatarCallbacks;
    callbacks.onAdd('avatars', (avatar: AvatarState, key: string) => {
      if (key === room.sessionId) return;
      events.onAvatarAdded(key, avatar);
      callbacks.onChange(avatar, () => events.onAvatarChanged(key, avatar));
    });
    callbacks.onRemove('avatars', (_avatar: AvatarState, key: string) => {
      if (key !== room.sessionId) events.onAvatarRemoved(key);
    });
    room.onMessage('chat', (message: ChatMessage) => events.onChat(message));
    room.onMessage('spawn', (message: { x: number; z: number }) => events.onSpawn(message.x, message.z));
    room.onLeave(() => events.onDisconnected());

    return connection;
  }

  /** Envoie la position au plus MOVE_SEND_HZ fois par seconde, et seulement si elle change. */
  sendMove(move: MoveMessage, now: number): void {
    if (now - this.lastSent < 1000 / MOVE_SEND_HZ) return;
    const previous = this.lastMove;
    const changed =
      !previous ||
      Math.abs(previous.x - move.x) > 0.01 ||
      Math.abs(previous.y - move.y) > 0.01 ||
      Math.abs(previous.z - move.z) > 0.01 ||
      Math.abs(previous.heading - move.heading) > 0.02 ||
      Math.abs(previous.speed - move.speed) > 0.05;
    if (!changed && now - this.lastSent < 1000) return;
    this.room.send('move', move);
    this.lastMove = { ...move };
    this.lastSent = now;
  }

  sendChat(text: string): void {
    this.room.send('chat', { text });
  }

  /**
   * Annonce une nouvelle apparence. Le serveur ignore deux changements trop rapprochés :
   * on attend donc si besoin, et seule la dernière apparence demandée part.
   */
  sendLook(look: string): void {
    if (this.pendingLook) clearTimeout(this.pendingLook);
    const wait = Math.max(0, this.lastLookSent + LIMITS.lookCooldownMs + 100 - Date.now());
    this.pendingLook = setTimeout(() => {
      this.pendingLook = null;
      this.lastLookSent = Date.now();
      const message: LookMessage = { look };
      this.room.send('look', message);
    }, wait);
  }
}
