/**
 * Code partagé entre le client (navigateur) et le serveur : constantes, formats des
 * messages et description des zones. Une seule source de vérité pour les deux côtés.
 */
export * from './schema';
export * from './look';

/** Nom de la « room » Colyseus d'une zone. */
export const ZONE_ROOM = 'zone';

/** Port par défaut du serveur de zone. */
export const DEFAULT_SERVER_PORT = 2567;

export const LIMITS = {
  nameLength: 20,
  chatLength: 200,
  /** Délai minimal entre deux messages de chat d'un même joueur (ms). */
  chatCooldownMs: 700,
  /** Délai minimal entre deux changements d'apparence d'un même joueur (ms). */
  lookCooldownMs: 1000,
  /** Vitesse maximale acceptée par le serveur (m/s), course + marge. */
  maxSpeed: 10,
  /** Hauteur maximale acceptée (saut). */
  maxHeight: 3,
} as const;

/** Fréquence d'envoi de la position du joueur au serveur. */
export const MOVE_SEND_HZ = 15;

/** Couleurs de manteau proposées directement sur l'écran d'arrivée (les 6 premiers tissus). */
export const COAT_COLORS = [0x7a3b2a, 0x2f4a6b, 0x3d5c3a, 0x6b4a2a, 0x5a2d4f, 0x2e2b2f] as const;

// --- Messages client → serveur ---------------------------------------------

export interface JoinOptions {
  name: string;
  /** Apparence complète (code produit par encodeLook). */
  look: string;
  /** Couleur du manteau, pour les clients plus anciens qui n'envoient pas `look`. */
  coat?: number;
}

export interface LookMessage {
  look: string;
}

export interface MoveMessage {
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
}

export interface ChatRequest {
  text: string;
}

// --- Messages serveur → client ---------------------------------------------

export type ChatKind = 'joueur' | 'automate' | 'systeme';

export interface ChatMessage {
  /** Clé de l'avatar qui parle (absent pour un message système). */
  from?: string;
  name: string;
  text: string;
  kind: ChatKind;
}

// --- Description d'une zone (zone.json) --------------------------------------

export interface AutomatonDefinition {
  id: string;
  name: string;
  role: string;
  coat: number;
  /** Vitesse de marche (m/s). */
  speed: number;
  /** Points de passage [x, z], parcourus en boucle. */
  route: Array<[number, number]>;
  /** Pause à chaque point de passage, en secondes [min, max]. */
  pause: [number, number];
  /** Salutations adressées à un joueur qui s'approche ; « {nom} » est remplacé. */
  greetings: string[];
  /** Répliques lancées de temps en temps quand des joueurs sont à proximité. */
  lines: string[];
}

export interface ZoneDefinition {
  format: 1;
  id: string;
  name: string;
  /** Rayon praticable de la zone (m). */
  radius: number;
  spawn: { x: number; z: number; spread: number };
  automatons: AutomatonDefinition[];
}
