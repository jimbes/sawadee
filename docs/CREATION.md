# Héberger et personnaliser sa zone

> Proposition de conception. Rien n'est encore construit : c'est la cible des phases 7 et 9
> de la [feuille de route](ROADMAP.md), mais elle oriente les choix dès la phase 2.

## Principe : une zone = un paquet

Toute zone de Sawadee, y compris la place d'accueil officielle, est décrite par un
**paquet de zone** : un dossier (ou une archive) qui contient tout ce qu'il faut pour la
faire exister.

```
ma-zone/
  zone.json        Nom, description, ambiance, règles, placement des objets, portails
  assets/          Modèles 3D (glTF), textures, sons, musiques
  scripts/         Règles de jeu programmées (optionnel)
```

Conséquences :

- **Un paquet se partage, se copie et se modifie** : on peut repartir de la zone de
  quelqu'un d'autre, ou publier des modèles prêts à l'emploi.
- **Un paquet se versionne avec Git** : historique, retour en arrière, travail à plusieurs.
- **Le client sait afficher n'importe quelle zone** sans mise à jour : il lit des données,
  il n'exécute jamais de code venu d'une zone.
- **Les zones officielles utilisent le même format** que celles de la communauté. La Place
  des Engrenages deviendra le premier paquet de zone : si le format suffit pour elle, il
  suffira pour les autres.

## Héberger sa zone : le plus simple possible

Un serveur de zone est un programme Node.js qui doit tourner en continu. Il ne fonctionne
donc pas sur un hébergement mutualisé : il faut une machine allumée en permanence.

| Où | Pour qui |
|---|---|
| Un petit VPS (quelques euros par mois) | Le cas général |
| Un Raspberry Pi ou un vieux PC à la maison | Petites zones, entre amis |
| Hébergement clé en main proposé par Sawadee | Ceux qui ne veulent pas gérer de serveur (et piste de financement) |

### Installation en une commande

Avec Docker, recommandé : le serveur, le certificat HTTPS (Caddy) et la base de données
sont fournis ensemble.

```bash
curl -fsSL https://sawadee.example/installer.sh | sh   # prépare docker-compose.yml
docker compose up -d
```

Sans Docker, pour les développeurs :

```bash
npx sawadee-zone ./ma-zone
```

*(Adresses et noms de commandes indicatifs.)*

### Ce que l'hébergeur fait ensuite

Tout se règle depuis un **panneau d'administration web** intégré au serveur
(`https://ma-zone.exemple.fr/admin`) :

1. donner un nom et une adresse à sa zone ;
2. choisir un modèle de départ ou importer un paquet ;
3. **demander le raccordement** à l'annuaire officiel. Le serveur génère une paire de clés
   qui prouve son identité, et l'annuaire vérifie qu'il respecte les règles du monde.
   Une fois accepté, un portail vers la zone apparaît dans Sawadee ;
4. gérer les joueurs (modérateurs, bannissements) et suivre la fréquentation.

Une zone peut aussi rester **privée** : non raccordée, accessible seulement par son lien.

## Personnaliser : quatre niveaux, du plus simple au plus avancé

Chacun s'arrête au niveau qui lui convient. Les trois premiers ne demandent pas de savoir
programmer.

### Niveau 1 : configurer *(sans compétence technique)*

Depuis le panneau d'administration :

- nom, description, image de présentation ;
- ambiance : heure du jour, météo (brume, pluie, vapeur), couleurs, musique ;
- règles : mode de jeu, nombre de joueurs, durée des parties ;
- choix d'un **modèle de zone** : place, circuit, arène, lieu de rencontre.

### Niveau 2 : construire *(dans le jeu, à la souris)*

Un **éditeur intégré au jeu** et un **kit de pièces** qui s'emboîtent sur une grille :

- **décor** : sols, murs, bâtiments, tuyauteries, réverbères, engrenages, végétation ;
- **circuit** : portions droites, virages, rampes, tunnels, boosters, points de passage,
  ligne d'arrivée ;
- **jeu** : points d'apparition, coffres, zones de dégâts, portails.

On construit **à plusieurs en même temps**, comme on joue ensemble. C'est le niveau qui
fera vivre la plupart des zones.

### Niveau 3 : importer *(créateurs 3D)*

Ses propres modèles (au format glTF, exporté depuis Blender par exemple), textures, sons
et musiques. Le serveur les vérifie avant de les accepter : taille des fichiers, nombre de
polygones, formats autorisés. Une zone trop lourde ne doit pas faire ramer les joueurs.

### Niveau 4 : programmer *(développeurs)*

Des **scripts en TypeScript** pour inventer ses propres règles : un mode de jeu inédit, une
quête, un événement, un mini-jeu.

```ts
// Exemple indicatif
zone.onPlayerEnterArea('ligne-arrivee', (joueur) => {
  course.terminer(joueur);
  zone.annoncer(`${joueur.pseudo} franchit la ligne en ${course.temps(joueur)} !`);
});
```

Sécurité : ces scripts **ne s'exécutent que sur le serveur de la zone**, dans un bac à
sable isolé (accès limité au temps de calcul, à la mémoire et à une API documentée). Ils
n'arrivent jamais dans le navigateur des joueurs et ne peuvent pas toucher aux comptes ni
au classement officiel.

## Ce que cela implique dès maintenant

- **Phase 2** : le serveur multijoueur charge sa zone depuis un `zone.json`, même minimal.
- **Le décor de la place** est progressivement découpé en pièces réutilisables : ce
  seront les premières pièces du kit.
- **Le client** ne contient aucune zone en dur : il reçoit la description de la zone à son
  arrivée.

## Le kit commun et les demandes de nouveaux éléments

**Décision** : le style de Sawadee est tenu par un **kit commun** de pièces rétro-futuristes
à vapeur. Ce kit n'est pas figé : **chacun peut demander l'ajout de nouveaux éléments**.

- **Monde officiel** (ateliers, quartiers) : on construit uniquement avec les pièces du kit.
- **Zones auto-hébergées** : le kit, plus d'éventuels imports locaux (niveau 3), qui restent
  propres à la zone.

### Faire entrer un élément dans le kit

1. **Proposer** : depuis le site ou le jeu, une idée (description, croquis) ou une pièce
   déjà modélisée.
2. **Soutenir** : les joueurs votent pour les propositions, avec un poids lié à leur score
   de confiance pour éviter les votes truqués.
3. **Vérifier** : une équipe de curateurs contrôle le respect du style et les contraintes
   techniques (taille, nombre de polygones, lisibilité), et peut demander des retouches.
4. **Intégrer** : la pièce rejoint le kit pour tout le monde, **avec le nom de son
   créateur**, qui reçoit une récompense de créateur (voir [ECONOMIE.md](ECONOMIE.md)).

Des ajouts groupés par thème (« saison des docks », « saison des serres »…) peuvent
rythmer la vie du monde.

## Questions ouvertes

- **Curateurs** : qui valide les nouveaux éléments ? Une équipe officielle, des joueurs
  élus, un mélange des deux ?
- **Conditions du raccordement** : quelles règles une zone doit-elle respecter pour
  obtenir un portail depuis le monde officiel ?
- **Partage des créations** : faut-il une bibliothèque commune de pièces et de paquets ?
