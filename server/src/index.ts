import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Server } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { DEFAULT_SERVER_PORT, ZONE_ROOM, type ZoneDefinition } from '@sawadee/shared';
import { ZoneRoom } from './ZoneRoom';

/**
 * Serveur de zone Sawadee.
 *
 * Variables d'environnement :
 * - PORT : port d'écoute (2567 par défaut)
 * - ZONE : chemin du dossier de la zone (contient zone.json)
 *
 * Sans ZONE, on cherche la zone à côté du programme (paquet de déploiement, voir
 * build.mjs), puis dans le dépôt (développement).
 */
const port = Number(process.env.PORT ?? DEFAULT_SERVER_PORT);

function findZoneDir(): string {
  const candidates = [
    process.env.ZONE,
    resolve(process.cwd(), 'zone'),
    resolve(process.cwd(), '../zones/place-des-engrenages'),
    resolve(process.cwd(), 'zones/place-des-engrenages'),
  ].filter((dir): dir is string => Boolean(dir));
  const found = candidates.find((dir) => existsSync(resolve(dir, 'zone.json')));
  if (!found) throw new Error(`Aucun zone.json trouvé (cherché dans : ${candidates.join(', ')})`);
  return found;
}

function loadZone(dir: string): ZoneDefinition {
  const zone = JSON.parse(readFileSync(resolve(dir, 'zone.json'), 'utf8')) as ZoneDefinition;
  if (zone.format !== 1) throw new Error(`Format de zone non pris en charge : ${String(zone.format)}`);
  if (!zone.name || !zone.spawn || !Array.isArray(zone.automatons)) throw new Error('zone.json incomplet');
  for (const a of zone.automatons) {
    if (!Array.isArray(a.route) || a.route.length === 0) throw new Error(`Automate « ${a.id} » sans ronde`);
  }
  return zone;
}

const zone = loadZone(findZoneDir());
const server = new Server({ transport: new WebSocketTransport() });
server.define(ZONE_ROOM, ZoneRoom, { zone });

server
  .listen(port)
  .then(() =>
    console.log(`[sawadee] Serveur de zone prêt sur le port ${port} — zone « ${zone.name} » (${zone.automatons.length} automates)`),
  )
  .catch((error: unknown) => {
    console.error('[sawadee] Impossible de démarrer le serveur', error);
    process.exit(1);
  });
