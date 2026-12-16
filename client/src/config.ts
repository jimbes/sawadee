import { DEFAULT_SERVER_PORT } from '@sawadee/shared';

/**
 * Réglages lus au démarrage dans « config.json », posé à côté de index.html.
 *
 * Ce fichier est écrit au moment de la mise en ligne (scripts/deploy-client.sh, à partir
 * de client/config.production.json). On peut aussi le modifier directement sur
 * l'hébergement : pas besoin de reconstruire le jeu pour changer de serveur.
 *
 *   { "serveurDeZone": "wss://zone.mon-domaine.fr" }   multijoueur
 *   { "serveurDeZone": "" }                             mode solo, sans tentative de connexion
 *
 * Sans config.json (en développement) : VITE_SERVER_URL s'il a été défini au build,
 * sinon le serveur de zone de la même machine, port 2567.
 */
export interface ClientConfig {
  /** Adresse du serveur de zone, ou null pour jouer en solo. */
  zoneServer: string | null;
}

interface ConfigFile {
  serveurDeZone?: unknown;
}

function defaultServer(): string {
  const configured = import.meta.env.VITE_SERVER_URL as string | undefined;
  if (configured) return configured;
  const protocol = location.protocol === 'https:' ? 'wss' : 'ws';
  return `${protocol}://${location.hostname || 'localhost'}:${DEFAULT_SERVER_PORT}`;
}

async function readConfigFile(): Promise<ConfigFile | null> {
  try {
    const response = await fetch('config.json', { cache: 'no-store' });
    // En développement, Vite répond par la page HTML quand le fichier n'existe pas.
    if (!response.ok || !response.headers.get('content-type')?.includes('json')) return null;
    return (await response.json()) as ConfigFile;
  } catch {
    return null;
  }
}

export async function loadConfig(): Promise<ClientConfig> {
  const file = await readConfigFile();
  if (file && typeof file.serveurDeZone === 'string') {
    const server = file.serveurDeZone.trim();
    return { zoneServer: server || null };
  }
  return { zoneServer: defaultServer() };
}
