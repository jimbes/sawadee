# Sawadee

**Sawadee** est un monde virtuel persistant : un endroit où l'on se connecte pour *vivre*
une seconde vie — se promener, rencontrer d'autres personnes, construire, jouer, travailler.

L'inspiration de départ est le film *Ready Player One* : un univers partagé où chacun a un
avatar et où se croisent des espaces très différents. Sawadee n'en est pas une copie : c'est
un monde original, avec sa propre identité.

> « Sawadee » vient du thaï *sawasdee* (สวัสดี) : « bonjour », la formule d'accueil.
> C'est l'esprit du projet : un monde qui accueille.

L'univers est **rétro-futuriste à vapeur** : un monde virtuel qui n'a pas évolué comme
le nôtre, fait de laiton, de dirigeables et d'hologrammes qui grésillent. On y vient pour
des **courses de glisseurs à vapeur** et des **battle royale**, et on se retrouve sur la
place d'accueil entre deux parties.

À terme, Sawadee sera un **monde fédéré** : comme PeerTube, chacun pourra héberger sa
propre zone et la relier au reste de l'univers par un portail.

## État du projet

Phase 2 : la **Place des Engrenages** est partagée. On s'y retrouve à plusieurs, on se
voit bouger, on discute, et des **automates** (guide, mécanicienne, crieur, balayeur)
animent la place même quand on est seul.

Phase 3 commencée : le portail du **Circuit des Docks** mène à une course contre la montre
en glisseur à vapeur (3 tours, arches de pointage, record et fantôme de sa meilleure
course). Lien direct : ajouter `?course` à l'adresse du jeu.

Premiers pas des phases 4 et 7 :

- **Le vestiaire** (touche V, ou depuis l'écran d'arrivée) : teint, coiffure, chapeau,
  lunettes, tenue, accessoires (écharpe, sacoche, chaudière dorsale, bras mécanique) et
  peinture du glisseur. Les autres voyageurs voient l'apparence choisie.
- **Les Ateliers** : un portail mène à une parcelle de la ville haute où l'on construit
  librement avec un kit de pièces (briques, pierre, planchers, toits, verrières,
  tuyaux, engrenages, lanternes…). Les constructions fonctionnent : une chaudière fait
  tourner les engrenages et allume les lanternes qui lui sont reliés. L'atelier est
  gardé dans le navigateur. Lien direct : `?atelier`.

## Lancer Sawadee en local

Prérequis : [Node.js](https://nodejs.org) 20 ou plus récent.

```bash
npm install
npm run dev
```

Cela démarre le **serveur de zone** (port 2567) et le **client** (http://localhost:5173).
Ouvrir le client dans deux onglets pour se voir à deux. Vite affiche aussi une adresse
réseau pour tester depuis un téléphone sur le même Wi-Fi.

Sans serveur, le client passe automatiquement en mode solo.

| Action | Clavier / souris | Tactile |
|---|---|---|
| Marcher | ZQSD, WASD ou flèches | Glisser sur la moitié gauche |
| Courir | Maj | Pousser le joystick au bout |
| Sauter | Espace | — |
| Tourner la caméra | Clic-glisser | Glisser sur la moitié droite |
| Zoom | Molette | — |
| Discuter | Entrée (Entrée pour envoyer, Échap pour fermer) | Bouton 💬 |
| Entrer dans un portail | E (ou le bouton de la bulle) | Bouton de la bulle |
| Vestiaire | V | Bouton « Vestiaire » |

Sur le circuit :

| Action | Clavier | Tactile |
|---|---|---|
| Accélérer / freiner | Z / S, W / S ou flèches | Joystick vers le haut / le bas |
| Tourner | Q / D, A / D ou flèches | Joystick à gauche / à droite |
| Vapeur (accélération) | Maj | Pousser le joystick au bout |
| Recommencer | R | Bouton « Rejouer » à l'arrivée |
| Revenir sur la place | Échap | Bouton ✕ |

Dans l'atelier :

| Action | Clavier / souris | Tactile |
|---|---|---|
| Poser la pièce choisie | Clic | Toucher |
| Retirer une pièce | Clic droit, ou gomme (X) puis clic | Gomme puis toucher |
| Choisir une pièce | 1 à 9, 0, ou la barre d'outils | Barre d'outils |
| Tourner la pièce | R | Bouton « Tourner » |
| Annuler | Ctrl+Z | Bouton « Annuler » |
| Caméra | Clic-glisser, molette, ZQSD pour se déplacer | Glisser à droite, joystick à gauche |
| Revenir sur la place | Échap | Bouton « Retour à la place » |

## Mettre en ligne

`npm install` se fait sur votre ordinateur : on y fabrique des fichiers prêts à envoyer.

```bash
scripts/deploy-client.sh   # construit le client et l'envoie par SSH (rsync)
npm run build:server       # → server/dist/, serveur autonome (node app.js)
```

- Le client est un site statique, pour n'importe quel hébergement (mutualisé compris).
  L'adresse du serveur de zone se règle dans `client/config.production.json`, copié en
  `config.json` à côté de la page : vide, le jeu démarre directement en mode solo.
- `server/dist/` : serveur autonome, **aucune dépendance à installer**. Il lui faut un
  hébergement qui laisse passer les WebSocket (un VPS, par exemple).

Le guide complet (mutualisé PlanetHoster, VPS avec HTTPS automatique) est dans
[docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md).

## Organisation du code

```
client/                 Le jeu dans le navigateur (TypeScript + Three.js + Vite)
  src/main.ts           Rendu, lumières, boucle de jeu, passages entre la place, le circuit et l'atelier
  src/config.ts         Lecture de config.json (adresse du serveur de zone)
  src/world/            Décor : place, tour de l'horloge, portails, ciel, ville, dirigeables
  src/player/           Avatar (selon l'apparence choisie), automates, commandes, déplacements
  src/camera/           Caméra à la troisième personne
  src/network/          Connexion au serveur, personnages distants
  src/ui/               Écran d'arrivée, vestiaire, chat, étiquettes et bulles
  src/race/             Circuit des Docks : piste, port, glisseur, chrono, fantôme, affichage
  src/workshop/         L'atelier : kit de pièces, pose sur la grille, réseau de vapeur
server/                 Serveur de zone (Node.js + Colyseus)
  src/ZoneRoom.ts       La zone : joueurs, validation des déplacements, chat
  src/automaton.ts      Le comportement des automates
  build.mjs             Fabrique le paquet de déploiement autonome (server/dist/)
shared/                 Code commun au client et au serveur (état synchronisé, messages,
                        catalogue des apparences)
zones/                  Les zones, décrites par un zone.json (automates, point d'arrivée…)
docs/                   Vision, choix techniques, feuille de route
scripts/                Mise en ligne du client (deploy-client.sh)
```

Tout le décor est généré par le code (aucun fichier 3D externe) : on peut tout modifier
sans logiciel de modélisation. Pour changer les automates (noms, rondes, répliques), il
suffit d'éditer `zones/place-des-engrenages/zone.json`.

## Documents

- [Vision du projet](docs/VISION.md) : l'idée, les piliers, ce qu'on construit en premier
- [Choix technologiques](docs/TECHNOLOGIE.md) : options étudiées et recommandation
- [Feuille de route](docs/ROADMAP.md) : les étapes, de la maquette au monde partagé
- [Héberger et personnaliser sa zone](docs/CREATION.md) : auto-hébergement et outils de création
- [Construire, récolter, partager](docs/ECONOMIE.md) : construction, ressources et équilibre
- [Mettre en ligne](docs/DEPLOIEMENT.md) : client sur le mutualisé, serveur sur le mutualisé ou un VPS
