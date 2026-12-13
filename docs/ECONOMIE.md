# Construire, récolter, partager

> Proposition de conception, à affiner. Objectif : que chacun puisse construire, que ceux
> qui aiment récolter (« farmer ») y trouvent leur compte, **sans bloquer ceux qui
> n'aiment pas ça** et **sans que quelques-uns monopolisent tout**.

## La construction : propre à Sawadee

Comme dans les jeux de construction libres, chacun façonne le monde. Mais Sawadee n'utilise
pas de cubes : on assemble des **pièces mécaniques** (structures, tuyauteries, engrenages,
verrières, rails, portions de circuit) qui s'emboîtent sur une grille fine. Le style
rétro-futuriste est ainsi tenu par les pièces elles-mêmes, et les mêmes outils servent à
bâtir un atelier, un quartier ou un circuit de course.

Ce qui rend la construction propre à Sawadee : **les constructions fonctionnent**. Une
chaudière alimente des machines, des engrenages entraînent des portes et des ascenseurs,
un atelier produit des pièces de véhicule. On ne fait pas que décorer, on fabrique.

### Où construire

| Lieu | Règles |
|---|---|
| **Son atelier** : une parcelle personnelle dans la ville haute du monde officiel | Gratuite, **une par joueur**, agrandissable un peu avec le temps de jeu, jamais achetable en quantité |
| **Les quartiers collectifs** : des parcelles plus grandes pour les guildes et les associations | Gérées à plusieurs, taille liée au nombre de membres actifs |
| **Les zones auto-hébergées** (voir [CREATION.md](CREATION.md)) | Règles choisies par l'hébergeur : construction libre, survie, économie locale… |

## Deux façons de construire, pour deux profils

1. **Le mode atelier (libre)** : dans son atelier, on construit avec **tout le kit de base,
   sans limite et sans rien récolter**. Personne n'est bloqué : celui qui veut juste créer
   crée.
2. **Les pièces rares** : certaines pièces (décors prestigieux, mécanismes avancés,
   éléments de véhicule) se **fabriquent** à partir de ressources. C'est le terrain de jeu
   des « farmeurs », et ce qu'ils obtiennent est visible et reconnu.

**La règle d'or : la récolte donne de la variété et du prestige, jamais le droit de
construire ni un avantage dans les modes classés.**

## Plusieurs chemins vers les mêmes récompenses

Les ressources et pièces rares ne viennent pas que de la récolte :

| Activité | Ce qu'elle rapporte |
|---|---|
| Récolter (mines, épaves de dirigeables, ferraille, serres) | Matériaux bruts |
| Fabriquer dans son atelier | Pièces transformées, à garder ou à échanger |
| Courses et battle royale | Récompenses de participation et de classement |
| Créer (zones et constructions visitées et appréciées) | Récompenses de créateur |
| Événements du monde | Pièces uniques, souvenirs datés |

Un joueur qui ne fait que des courses obtient lui aussi des pièces rares : simplement par
un autre chemin.

## Empêcher la monopolisation

| Risque | Parade |
|---|---|
| **Accaparer les terrains** | Une parcelle par joueur. Une parcelle inactive depuis longtemps (par exemple 6 mois) est libérée, et la construction est **sauvegardée comme paquet** : son auteur peut la réinstaller à son retour. |
| **Camper les gisements** | Les gisements sont **personnels** : quand deux joueurs récoltent au même endroit, chacun obtient sa part. Personne ne peut priver les autres. |
| **Farmer 15 heures par jour** | **Rendements décroissants** : les premières heures de récolte de la journée rapportent bien, les suivantes de moins en moins. Et un **bonus de repos** s'accumule quand on ne joue pas : le joueur occasionnel rattrape une partie de l'écart. |
| **Accumuler sans limite** | Les entrepôts ont une capacité limitée, et les grosses installations demandent de **l'entretien** (charbon, réparations). Garder beaucoup coûte. |
| **Acheter sa progression auprès des autres** | Les pièces importantes sont **liées au compte** et ne s'échangent pas. Seuls les matériaux et les objets décoratifs s'échangent. |
| **Faire flamber les prix** | Le serveur principal **régule le marché** (voir ci-dessous) et une **taxe sur les ventes** détruit une partie des ressources. Aucune vente contre de l'argent réel. |
| **Robots de récolte** | Détection côté serveur (rythmes trop réguliers, sessions sans fin) croisée avec le score de confiance (voir [VISION.md](VISION.md)). |
| **Un serveur communautaire qui « imprime » des ressources** | Les ressources du monde officiel ne sont gérées que par les serveurs officiels. Une zone communautaire peut avoir sa **propre économie locale**, sans effet sur l'officielle. |

## Le marché entre joueurs

**Décision** : les joueurs peuvent **échanger et vendre librement** sur un marché ouvert
(en plus des échanges en face à face). La spéculation est acceptée, mais le **serveur
principal régule** les prix.

### Comment le serveur régule

Pour chaque objet **régulé** (matériaux et pièces courantes), le serveur suit le prix moyen
et le compare à une **fourchette cible** :

- **Prix trop haut** (pénurie, spéculation) : le serveur **met plus de cet objet en
  circulation**. Il en vend depuis sa réserve et augmente les chances de le récolter. Les
  stocks des spéculateurs perdent de la valeur : accaparer ne paie plus.
- **Prix trop bas** (surabondance) : le serveur **rachète** une partie des stocks et réduit
  les chances de récolte, pour que la récolte garde un intérêt.

Le serveur joue ainsi le rôle d'une banque centrale, de façon transparente : l'historique
des prix et des interventions est public.

### Garde-fous du marché

- **Limites d'achat** par joueur et par jour sur les objets régulés : impossible de vider
  le marché d'un seul coup.
- **Nombre d'annonces limité** par joueur.
- **Taxe sur chaque vente**, détruite et non reversée : elle freine l'inflation et les
  allers-retours spéculatifs.
- **Les objets uniques** (souvenirs d'événements, récompenses de saison) ne sont **pas
  régulés** : leur rareté fait partie de leur valeur. Ils s'échangent librement.
- **Les pièces importantes restent liées au compte** et ne passent pas par le marché.

## Équité des modes classés

- **Battle royale** : tout le monde commence la partie sans rien. Ce qu'on possède ailleurs
  n'apporte que l'apparence.
- **Courses classées** : les véhicules sont rangés par **catégories de performance**
  équilibrées. Les pièces rares changent l'apparence et les sensations (son, effets), pas
  le résultat. Des courses libres hors classement peuvent autoriser les véhicules
  « débridés ».

## Questions ouvertes

- **Nom des ressources** et de l'éventuelle monnaie (des « rouages » ?).
- **Taille des ateliers** et vitesse d'agrandissement.
- **Délai d'inactivité** avant libération d'une parcelle.
- **Fourchettes de prix** : fixées à la main au début, puis ajustées automatiquement ?
