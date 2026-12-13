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

Phase 1 : la **Place des Engrenages**, place d'accueil en 3D où l'on se promène avec son
avatar. Pas encore de multijoueur.

## Lancer Sawadee

Prérequis : [Node.js](https://nodejs.org) 20 ou plus récent.

```bash
npm install
npm run dev
```

Puis ouvrir l'adresse affichée (par défaut http://localhost:5173). Vite affiche aussi une
adresse réseau pour tester depuis un téléphone sur le même Wi-Fi.

| Action | Clavier / souris | Tactile |
|---|---|---|
| Marcher | ZQSD, WASD ou flèches | Glisser sur la moitié gauche |
| Courir | Maj | Pousser le joystick au bout |
| Sauter | Espace | — |
| Tourner la caméra | Clic-glisser | Glisser sur la moitié droite |
| Zoom | Molette | — |

## Organisation du code

```
client/                 Le jeu dans le navigateur (TypeScript + Three.js + Vite)
  src/main.ts           Rendu, lumières, boucle de jeu
  src/world/            Décor : place, tour de l'horloge, portails, ciel, ville, dirigeables
  src/player/           Avatar, commandes, déplacement et collisions
  src/camera/           Caméra à la troisième personne
docs/                   Vision, choix techniques, feuille de route
```

Tout le décor est généré par le code (aucun fichier 3D externe) : on peut tout modifier
sans logiciel de modélisation.

## Documents

- [Vision du projet](docs/VISION.md) : l'idée, les piliers, ce qu'on construit en premier
- [Choix technologiques](docs/TECHNOLOGIE.md) : options étudiées et recommandation
- [Feuille de route](docs/ROADMAP.md) : les étapes, de la maquette au monde partagé
- [Héberger et personnaliser sa zone](docs/CREATION.md) : auto-hébergement et outils de création
- [Construire, récolter, partager](docs/ECONOMIE.md) : construction, ressources et équilibre
