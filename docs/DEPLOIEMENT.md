# Mettre Sawadee en ligne

Sawadee se compose de deux parties qui s'hébergent séparément :

| Partie | Ce que c'est | Hébergement |
|---|---|---|
| **Le client** | Des fichiers statiques (HTML, JS, CSS) | N'importe quel hébergement web, mutualisé compris |
| **Le serveur de zone** | Un programme Node.js qui tourne en continu et parle en WebSocket | Un VPS (sûr) ou un mutualisé avec Node.js (à tester) |

**Dans les deux cas, `npm install` se fait sur votre ordinateur, pas sur l'hébergement.**
On y fabrique des fichiers prêts à l'emploi, qu'il suffit ensuite d'envoyer.

## 1. Fabriquer les fichiers (sur votre ordinateur)

```bash
npm install

# Le client, en lui indiquant l'adresse du serveur de zone
VITE_SERVER_URL=wss://jeu.mon-domaine.fr npm run build:client

# Le serveur, en un paquet autonome
npm run build:server
```

Sous Windows (PowerShell), la première commande de build s'écrit :
`$env:VITE_SERVER_URL="wss://jeu.mon-domaine.fr"; npm run build:client`

Résultat :

- `client/dist/` : le site à envoyer sur l'hébergement web ;
- `server/dist/` : le serveur complet, **sans dépendance à installer** :
  - `app.js` : tout le serveur en un seul fichier ;
  - `package.json` : minimal ;
  - `zone/zone.json` : la zone servie (automates, point d'arrivée…).

## 2. Le client sur le mutualisé

Envoyer **le contenu** de `client/dist/` (par FTP ou le gestionnaire de fichiers) dans le
dossier du site ou d'un sous-domaine, par exemple `public_html/` ou `sawadee.mon-domaine.fr/`.

C'est tout. Sans serveur de zone joignable, le jeu fonctionne en **mode solo** : on peut
déjà montrer la place.

## 3a. Le serveur sur le mutualisé PlanetHoster *(expérimental)*

PlanetHoster permet de lancer des applications Node.js depuis son interface N0C. Ce qui
n'est **pas garanti** sur un mutualisé : que les connexions WebSocket passent, et que le
processus ne soit pas limité ou coupé. Le test est rapide et ne coûte rien.

À savoir : si l'hébergeur met le serveur en veille quand personne n'est connecté, ce n'est
pas grave à ce stade. Une zone vide se ferme de toute façon et se recrée à l'arrivée du
premier joueur.

Étapes (les intitulés exacts de l'interface N0C peuvent différer) :

1. Créer un sous-domaine, par exemple `jeu.mon-domaine.fr`, avec HTTPS activé.
2. Envoyer le contenu de `server/dist/` dans un dossier **hors** du site public, par
   exemple `~/sawadee-zone/`.
3. Dans N0C, créer une **application Node.js** :
   - version de Node.js : **20 ou plus** ;
   - dossier de l'application : `sawadee-zone` ;
   - fichier de démarrage : `app.js` ;
   - adresse : le sous-domaine `jeu.mon-domaine.fr`.
4. Démarrer l'application. **Pas besoin de lancer « npm install »** : tout est dans
   `app.js`. Le port est fourni par l'hébergeur (variable `PORT`), le serveur s'y adapte.
5. Fabriquer le client avec `VITE_SERVER_URL=wss://jeu.mon-domaine.fr` (sans numéro de
   port) et l'envoyer (étape 2).

**Verdict** : ouvrir le jeu et regarder l'encart en haut à droite.

- « 1 voyageur · 4 automates » : **ça fonctionne**. Tester ensuite à plusieurs, sur
  plusieurs minutes, pour vérifier que les connexions tiennent.
- « Mode solo : serveur injoignable » : le mutualisé ne laisse pas passer le serveur.
  Vérifier le journal de l'application dans N0C. Si le serveur a démarré mais que la
  connexion échoue, les WebSocket sont probablement bloquées : passer à un VPS (3b).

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

## Mettre à jour

Refaire l'étape 1, renvoyer les fichiers, puis redémarrer l'application (N0C) ou le
service (`sudo systemctl restart sawadee-zone`).
