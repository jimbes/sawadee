import { schema, t, type SchemaType } from '@colyseus/schema';

/**
 * État synchronisé d'une zone. Le serveur le modifie, Colyseus envoie automatiquement
 * aux clients uniquement ce qui a changé (environ 20 fois par seconde).
 */
export const AvatarState = schema(
  {
    name: t.string(),
    /** 'joueur' ou 'automate' */
    kind: t.string(),
    /** Couleur principale (automates ; pour les joueurs, celle de la tenue). */
    coat: t.uint32(),
    /** Apparence complète d'un joueur (code de encodeLook), vide pour un automate. */
    look: t.string(),
    x: t.float32(),
    y: t.float32(),
    z: t.float32(),
    heading: t.float32(),
    speed: t.float32(),
  },
  'AvatarState',
);
export type AvatarState = SchemaType<typeof AvatarState>;

export const ZoneState = schema(
  {
    zoneName: t.string(),
    /** Joueurs (clé : sessionId) et automates (clé : « automate:<id> »). */
    avatars: t.map(AvatarState),
  },
  'ZoneState',
);
export type ZoneState = SchemaType<typeof ZoneState>;
