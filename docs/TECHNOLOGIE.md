# Choix technologiques

## Trois chemins possibles

### 1. Construire sur une plateforme existante

Roblox, VRChat, Resonite et d'autres permettent déjà de créer des mondes partagés.

- ➕ Joueurs, serveurs, avatars et VR déjà fournis ; on se concentre sur le contenu.
- ➖ Le monde appartient à la plateforme : ses règles, son économie, son public.
  Sawadee ne serait qu'un « monde » parmi d'autres, pas un univers à part entière.

### 2. Un moteur de jeu (Godot, Unity, Unreal)

- ➕ Outils puissants pour la 3D, la physique, les animations. Godot est libre et gratuit.
- ➖ Il faut installer un jeu ; l'export web existe mais reste plus lourd ; le multijoueur
  et le serveur sont à construire de toute façon.

### 3. Le web : 3D dans le navigateur + serveur temps réel

- ➕ On rejoint Sawadee avec un simple lien, sur ordinateur, mobile ou casque VR (WebXR).
  Itérations rapides, partage immédiat, aucune boutique d'applications.
- ➖ Moins de puissance graphique qu'un moteur natif (sans gêne pour un style stylisé).

## Recommandation : le web (chemin 3)

C'est le meilleur point de départ pour Sawadee, parce que le pilier « accessible » et la
présence des autres comptent plus que le réalisme graphique. Le monde reste à nous, et
chaque version peut être testée par n'importe qui avec un lien.

| Rôle | Outil proposé | Pourquoi |
|---|---|---|
| Langage | TypeScript | Le même langage côté navigateur et côté serveur |
| Rendu 3D | Three.js | La bibliothèque 3D web la plus utilisée, très documentée |
| Physique | Rapier (WebAssembly) | Moteur physique rapide, déterministe, identique côté client et serveur |
| Multijoueur | Colyseus (Node.js) | Serveur temps réel fait pour les jeux, synchronise l'état |
| Persistance | PostgreSQL | Comptes, avatars, objets du monde |
| Outillage | Vite | Démarrage et rechargement instantanés en développement |
| VR (plus tard) | WebXR | Intégré à Three.js, fonctionne dans les casques Quest |

Si un jour Sawadee a besoin de graphismes beaucoup plus riches, le serveur et la logique
du monde pourront être conservés et un client Godot ou Unity ajouté à côté.

## Ce qu'impliquent les courses et le battle royale

Ce sont des jeux d'action rapides : le réseau devient le sujet technique principal.

- **Serveur qui fait autorité** : c'est le serveur qui décide des positions, des collisions
  et des dégâts. Le client n'envoie que ses commandes (accélérer, tourner, tirer). C'est la
  base de l'anti-triche.
- **Prédiction côté client** : le joueur voit son propre véhicule réagir immédiatement, puis
  le client se recale sur la vérité du serveur.
- **Interpolation** : les autres joueurs sont affichés avec un léger retard, lissé, pour
  éviter les saccades.
- **Physique partagée** : Rapier tourne à la fois dans le navigateur et sur le serveur, ce
  qui rend la prédiction fiable.
- **Taille des parties** : viser 8 à 12 pilotes par course et 30 à 50 joueurs par battle
  royale au début. Chaque partie est une « room » Colyseus indépendante.

Des jeux web de tir et de course existent déjà à cette échelle : le navigateur n'est pas un
frein pour un style stylisé.

## Préparer la fédération dès maintenant

La fédération ne sera construite que plus tard (voir [ROADMAP.md](ROADMAP.md)), mais
quelques règles de conception, suivies dès la phase 2, éviteront de tout réécrire :

- **Un serveur de zone installable par n'importe qui** : une seule commande ou une image
  Docker, une configuration simple, aucune dépendance à l'infrastructure officielle.
- **Une zone est décrite par des données**, pas par du code propre au client : décor,
  portails et règles sont chargés depuis le serveur de la zone. Le client sait afficher
  n'importe quelle zone sans être mis à jour.
- **Une identité portable** : le compte est géré par le noyau officiel, qui délivre un
  jeton signé (par exemple un JWT). Un serveur communautaire vérifie la signature sans
  jamais voir le mot de passe du joueur.
- **Un protocole réseau documenté et versionné** entre le client et les serveurs de zone,
  pour que des serveurs d'origines différentes restent compatibles.
- **Le contenu des zones est non fiable par défaut** : un serveur communautaire ne peut ni
  exécuter de code arbitraire dans le navigateur du joueur, ni toucher à son compte ou à
  son classement.

### Briques envisagées pour le pair-à-pair

| Usage | Technologie |
|---|---|
| Connexion directe entre navigateurs | WebRTC (avec serveurs STUN/TURN pour traverser les box) |
| Chat vocal | WebRTC audio |
| Partage de fichiers entre joueurs | WebRTC data channels, à la manière de PeerTube |
