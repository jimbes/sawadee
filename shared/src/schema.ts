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
    coat: t.uint32(),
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
