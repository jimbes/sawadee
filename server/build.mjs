// Fabrique un paquet de déploiement autonome dans server/dist/ :
//   app.js        tout le serveur en un seul fichier (dépendances incluses)
//   package.json  minimal, sans dépendance : aucun « npm install » nécessaire
//   zone/         la zone à servir (zone.json)
// Il suffit d'envoyer ce dossier sur la machine et de lancer « node app.js ».
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';

const zone = process.env.ZONE ?? '../zones/place-des-engrenages';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');

await build({
  entryPoints: ['src/index.ts'],
  outfile: 'dist/app.js',
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  minify: false,
  legalComments: 'external',
  // Modules optionnels de Colyseus que Sawadee n'utilise pas, et extension native
  // facultative de msgpackr (une version JavaScript pure prend le relais).
  external: ['@colyseus/auth', '@pm2/io', 'zod', 'msgpackr-extract', 'bufferutil', 'utf-8-validate'],
  logLevel: 'info',
});

writeFileSync(
  'dist/package.json',
  JSON.stringify(
    { name: 'sawadee-zone', private: true, type: 'commonjs', main: 'app.js', scripts: { start: 'node app.js' }, engines: { node: '>=20' } },
    null,
    2,
  ) + '\n',
);
cpSync(zone, 'dist/zone', { recursive: true });
console.log(`Paquet prêt dans server/dist/ (zone : ${zone})`);
