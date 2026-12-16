# Mettre Sawadee en ligne

Sawadee se compose de deux parties qui s'hébergent séparément :

| Partie | Ce que c'est | Hébergement |
|---|---|---|
| **Le client** | Des fichiers statiques (HTML, JS, CSS) | N'importe quel hébergement web, mutualisé compris |
| **Le serveur de zone** | Un programme Node.js qui tourne en continu et parle en WebSocket | Un VPS, ou tout hébergement qui laisse passer les WebSocket (pas le mutualisé N0C, voir 3a) |

**Dans les deux cas, `npm install` se fait sur votre ordinateur, pas sur l'hébergement.**
On y fabrique des fichiers prêts à l'emploi, qu'il suffit ensuite d'envoyer.

## 1. Le client sur l'hébergement web

Le client est un site statique. Le script `scripts/deploy-client.sh` le construit et
l'envoie par SSH (rsync) :

```bash
npm install                        # une fois
scripts/deploy-client.sh --essai   # montre ce qui serait envoyé ou supprimé
scripts/deploy-client.sh           # construit et envoie
```

Par défaut, il envoie vers l'alias SSH `n0c`, dans le dossier `sawadee/`. Pour un autre
hébergement : `SAWADEE_SSH=mon-alias SAWADEE_DIR=public_html scripts/deploy-client.sh`.
Sans accès SSH, on peut aussi lancer `npm run build:client` et envoyer **le contenu** de
`client/dist/` par FTP ou par le gestionnaire de fichiers.

### L'adresse du serveur de zone : `config.json`

Le jeu lit au démarrage un fichier `config.json` posé à côté de `index.html` :

```json
{ "serveurDeZone": "wss://zone.mon-domaine.fr" }
```

- vide (`""`) : le jeu démarre directement en **mode solo** ;
- une adresse `wss://…` : le jeu se connecte à ce serveur de zone.

Le script copie `client/config.production.json` à cet endroit. On peut aussi modifier
`config.json` directement sur l'hébergement, sans rien reconstruire (mais le prochain
envoi le remplacera : pensez à reporter le changement dans `config.production.json`).

Sans serveur de zone joignable, le jeu fonctionne en **mode solo** : la place, le circuit
et les records restent accessibles.

## 2. Fabriquer le serveur de zone (sur votre ordinateur)

```bash
npm run build:server
```

Résultat dans `server/dist/`, **sans dépendance à installer** :

- `app.js` : tout le serveur en un seul fichier ;
- `package.json` : minimal ;
- `zone/zone.json` : la zone servie (automates, point d'arrivée…).

Le serveur a besoin d'un hébergement qui laisse passer les **WebSocket** et garde le
programme allumé en continu.

## 3a. Le mutualisé PlanetHoster (N0C) : ne convient pas au serveur

Testé en décembre 2026 et confirmé par le support PlanetHoster : les applications
Node.js du mutualisé N0C (Phusion Passenger derrière LiteSpeed) reçoivent bien les
requêtes HTTP, mais **pas les WebSocket**. L'en-tête `Upgrade` est retiré en route, et
aucune option ne permet de l'activer. Colyseus ne fonctionnant qu'en WebSocket, le
serveur de zone doit tourner ailleurs (3b). Le client, lui, y est très bien.

## 3b. Le serveur sur un VPS (recommandé à terme)

Sur un VPS Linux (Debian ou Ubuntu), avec un nom de domaine pointant vers lui :

```bash
# Node.js 22 et Caddy (serveur web qui gère le HTTPS automatiquement)
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo bash -
sudo apt-get install -y nodejs caddy

# Le paquet du serveur, envoyé depuis votre ordinateur
scp -r server/dist/ moi@mon-vps:/opt/sawadee-zone
```

Service qui démarre le serveur au boot et le relance s'il s'arrête,
`/etc/systemd/system/sawadee-zone.service` :

```ini
[Unit]
Description=Serveur de zone Sawadee
After=network.target

[Service]
WorkingDirectory=/opt/sawadee-zone
ExecStart=/usr/bin/node app.js
Environment=PORT=2567
Restart=always
User=www-data

[Install]
WantedBy=multi-user.target
```

HTTPS et WebSocket via Caddy, `/etc/caddy/Caddyfile` :

```
jeu.mon-domaine.fr {
    reverse_proxy localhost:2567
}
```

```bash
sudo systemctl enable --now sawadee-zone
sudo systemctl reload caddy
journalctl -u sawadee-zone -f   # voir le journal du serveur
```

Enfin, indiquer au client l'adresse du serveur : `"serveurDeZone": "wss://jeu.mon-domaine.fr"`
dans `client/config.production.json`, puis relancer `scripts/deploy-client.sh`.

## Mettre à jour

Client : relancer `scripts/deploy-client.sh`. Serveur : refaire `npm run build:server`,
renvoyer `server/dist/`, puis `sudo systemctl restart sawadee-zone`.
