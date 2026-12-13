import { readFileSync } from 'node:fs';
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
 */
const port = Number(process.env.PORT ?? DEFAULT_SERVER_PORT);
const zoneDir = resolve(process.env.ZONE ?? new URL('../../zones/place-des-engrenages', import.meta.url).pathname);

function loadZone(dir: string): ZoneDefinition {
  const zone = JSON.parse(readFileSync(resolve(dir, 'zone.json'), 'utf8')) as ZoneDefinition;
  if (zone.format !== 1) throw new Error(`Format de zone non pris en charge : ${String(zone.format)}`);
  if (!zone.name || !zone.spawn || !Array.isArray(zone.automatons)) throw new Error('zone.json incomplet');
  for (const a of zone.automatons) {
    if (!Array.isArray(a.route) || a.route.length === 0) throw new Error(`Automate « ${a.id} » sans ronde`);
  }
  return zone;
}

const zone = loadZone(zoneDir);
const server = new Server({ transport: new WebSocketTransport() });
server.define(ZONE_ROOM, ZoneRoom, { zone });

await server.listen(port);
console.log(`[sawadee] Serveur de zone prêt sur le port ${port} — zone « ${zone.name} » (${zone.automatons.length} automates)`);
