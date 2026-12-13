# Vision de Sawadee

## L'idée en une phrase

Un monde virtuel partagé où chacun, avec son avatar, peut se promener, rencontrer des gens,
construire et participer à des activités, depuis un simple navigateur, et plus tard en réalité
virtuelle.

## Les piliers

1. **Un monde persistant** : ce qui se passe dans Sawadee continue d'exister quand on se
   déconnecte. Un objet posé reste posé, un lieu construit reste construit.
2. **Une identité** : chaque personne a un avatar, un nom, un inventaire et une histoire
   dans le monde.
3. **La présence des autres** : on voit les autres joueurs, on leur parle, on fait des choses
   ensemble. Sans les autres, ce n'est qu'un jeu solo.
4. **Des mondes dans le monde** : un point central (la place d'accueil) relié à des zones
   aux ambiances et aux règles différentes : détente, jeu, création, rencontres.
5. **Accessible** : on entre par un lien, sans installation lourde. La VR est un bonus, pas
   une condition.

## Ce que Sawadee n'est pas (pour l'instant)

Pour que le projet avance, on écarte volontairement au départ :

- une économie avec de l'argent réel ou des cryptomonnaies ;
- des graphismes photoréalistes ;
- des milliers de joueurs simultanés ;
- un monde immense.

Tout cela pourra venir plus tard. Le piège classique des projets de « métavers » est de
viser tout, tout de suite, et de ne jamais rien livrer.

## La première version jouable (le « MVP »)

Le plus petit Sawadee qui donne déjà l'impression d'une vie virtuelle :

- une **place d'accueil** en 3D, simple et jolie ;
- un **avatar** personnalisable (couleurs, quelques formes) avec un pseudo ;
- se **déplacer** au clavier ou à la souris, sur ordinateur et sur mobile ;
- **voir les autres** joueurs connectés en temps réel ;
- un **chat** textuel (bulles au-dessus des avatars) ;
- **un portail** vers une deuxième zone, pour poser l'idée des mondes dans le monde.

Si l'on peut envoyer un lien à un ami, le retrouver sur la place et discuter avec lui,
le cœur de Sawadee existe.

## Public

D'abord **les geeks** : joueurs, passionnés de science-fiction, de jeux vidéo et de
technique, prêts à tester une version brute et à faire des retours. L'ouverture au grand
public doit rester possible rapidement : pas de choix qui l'empêcherait (interface
compréhensible, accès par un lien, pas de prérequis matériel).

## Ambiance : le rétro-futurisme à vapeur

Sawadee est un monde virtuel **qui n'a pas évolué comme le nôtre**. Comme si l'informatique
était née au temps de la vapeur : écrans à tubes cathodiques sertis de laiton, câbles gainés
de tissu, hologrammes qui grésillent comme des projecteurs de cinéma, dirigeables au-dessus
des toits, néons au gaz.

- **Matières** : laiton, cuivre, bois verni, fonte, verre teinté, cuir.
- **Couleurs** : ambre, bronze et vert-de-gris, relevés de lumières cyan et orangées.
- **Lumière** : crépuscule permanent, brume, vapeur, lampes chaudes.
- **Style graphique** : stylisé, formes simples et lisibles (*low poly*), pas de
  photoréalisme. C'est plus réalisable, plus léger dans le navigateur, et ça vieillit mieux.

## Activités phares

1. **Courses de véhicules** : des engins volants à vapeur, rapides et nerveux, sur des
   circuits vertigineux (canyons, docks de dirigeables, ruelles de la ville haute).
   Course pure, sensation de vitesse, risque de casse.
2. **Battle royale** : des joueurs largués sur une île, une zone qui se resserre (un
   brouillard de vapeur toxique, par exemple), un seul survivant ou une seule équipe.

3. **Construire** : chacun a son atelier dans la ville haute et façonne le monde avec des
   pièces mécaniques qui fonctionnent ; récolter et fabriquer donne accès aux pièces rares,
   sans jamais bloquer ceux qui préfèrent simplement créer (voir [ECONOMIE.md](ECONOMIE.md)).

La **place d'accueil** reste le cœur : on s'y retrouve entre amis, on choisit son activité
et on y revient après chaque partie.

Ces deux activités sont des jeux d'action en temps réel : elles imposent un serveur qui
fait autorité (anti-triche) et une bonne gestion de la latence (voir
[TECHNOLOGIE.md](TECHNOLOGIE.md)).

## Un monde vivant dès le premier joueur

Au lancement, il y aura peu de monde. Un monde virtuel vide donne envie de partir : il
faut que le premier joueur se sente accueilli, et qu'il ait une raison de revenir.

### Des habitants qui ne sont pas des joueurs : les automates

Sawadee est peuplé d'**automates**, des personnages mécaniques gérés par le serveur :
guide d'accueil, mécanicienne, crieur public, balayeur… Ils font leur ronde, saluent les
arrivants par leur nom, racontent le monde et annoncent les nouveautés. Ils servent aussi
de tutoriel vivant.

**Règle d'honnêteté** : un automate se reconnaît toujours au premier coup d'œil
(silhouette sur roue, œil lumineux, symbole ⚙ devant son nom). On ne fait **jamais**
passer un automate pour un joueur : la confiance est un pilier du projet. Et cela tombe
bien : dans un monde à vapeur, les automates font partie du décor.

### Des activités qui ont du sens seul

- **Contre-la-montre avec fantômes** : on court contre l'enregistrement des meilleurs temps
  des autres joueurs. On affronte de vraies personnes, même si elles ne sont pas connectées.
- **Pilotes et combattants automates** pour compléter les courses et les parties de battle
  royale, remplacés par des joueurs au fur et à mesure qu'ils arrivent (et toujours
  signalés comme automates).
- **Construire son atelier** : une activité qui se suffit à elle-même.

### Des traces des autres

Même absents, les autres joueurs laissent des signes de vie : classements, fantômes,
constructions visibles dans la ville haute, messages sur un tableau d'affichage, « Jimmy
est passé ici il y a 2 heures ». Le monde paraît habité parce qu'il l'est, simplement pas
au même moment.

### Rassembler les joueurs au même endroit et au même moment

- **Un seul lieu au départ** : tout le monde arrive sur la même place. On ne disperse pas
  quelques joueurs dans dix zones.
- **Des rendez-vous** : une soirée course chaque semaine à heure fixe, des événements
  annoncés par le crieur public. Mieux vaut 20 personnes le vendredi à 21 h que 20
  personnes étalées sur la semaine.
- **Jouer entre amis tout de suite** : on envoie un lien, l'ami arrive à côté de nous.

### Faire venir les premiers joueurs

- Communautés geek : forums et réseaux de jeux web, de développement de jeux, de
  science-fiction, de steampunk.
- Un **journal de bord** public (vidéos courtes, articles) qui raconte la construction du
  monde : les gens suivent le projet avant même de jouer.
- Les **contributeurs** du projet open source sont aussi les premiers habitants.
- Des **vagues de bêta** : ouvrir par petits groupes, pour que chaque vague trouve du monde.

## Un monde fédéré

Sawadee n'appartient pas à un seul serveur. Comme PeerTube ou Mastodon, il est fait de
**plusieurs serveurs indépendants, reliés entre eux**.

- **Le noyau officiel** héberge la place d'accueil, les comptes et les modes classés
  (courses et battle royale avec classement). C'est la partie qui doit rester neutre et
  protégée contre la triche.
- **Les zones communautaires** sont hébergées par qui le souhaite : un club, une
  association, un passionné. Un circuit fait maison, un lieu de rencontre, un musée, un
  bar… Chaque zone est reliée au reste du monde par un **portail**.
- **Un seul avatar partout** : on garde son identité et son apparence en passant d'une zone
  à l'autre.

Pourquoi c'est important :

- **L'esprit du projet** : un univers fait de mondes créés par d'autres, comme dans
  *Ready Player One*, mais sans propriétaire unique.
- **Pour les geeks**, héberger sa propre zone est un argument fort, comme héberger son
  serveur de jeu ou son instance PeerTube.
- **Le coût est partagé** : chaque communauté héberge son propre contenu.

### Ce qui reste centralisé, et pourquoi

Les modes **classés** tournent sur des serveurs de confiance : un serveur communautaire
pourrait truquer les résultats. Les zones communautaires peuvent proposer leurs propres
courses et parties, mais **hors classement officiel**.

### Le pair-à-pair, en complément

Le pair-à-pair (les joueurs connectés directement entre eux) n'est **pas** utilisé pour
faire tourner les parties classées : un joueur pourrait tricher, et le départ de celui qui
héberge ferait planter la partie. Il pourra servir là où ces risques ne comptent pas :

- **parties privées entre amis**, hébergées par un joueur ;
- **chat vocal** directement entre joueurs ;
- **partage des fichiers** (cartes, textures, tenues) entre joueurs, à la manière de
  PeerTube, quand le monde deviendra volumineux.

## Confiance entre joueurs *(plus tard)*

Chaque joueur a un **score de confiance**, nourri par les autres joueurs. Il vient
**compléter** le serveur qui fait autorité, sans le remplacer : le serveur *empêche* la
triche pendant la partie, la confiance *écarte* les tricheurs et les comportements toxiques
dans la durée.

Un score fondé uniquement sur les votes se manipule facilement. Il doit donc être protégé :

- **Faux comptes** : un tricheur crée dix comptes qui votent pour lui. Parade : un vote pèse
  selon la confiance de celui qui vote, l'ancienneté de son compte et son temps de jeu.
- **Votes de vengeance** : le perdant note mal le gagnant. Parade : on ne note que les
  joueurs croisés en partie, et un vote isolé compte peu face à la tendance générale.
- **Groupes organisés** qui s'entendent pour faire monter ou descendre quelqu'un. Parade :
  repérer les votes qui viennent toujours des mêmes joueurs.
- **Le vote seul ne suffit pas** : il est croisé avec des signaux automatiques mesurés par
  le serveur (vitesses impossibles, précision anormale, déconnexions en pleine partie).

À quoi il sert :

- **Faire jouer ensemble** les joueurs de confiance comparable ;
- **Ouvrir des droits** : héberger une partie privée, créer une zone communautaire,
  modérer ;
- **Noter aussi les serveurs communautaires**, pour savoir quelles zones sont fiables avant
  d'y entrer.

## Sans publicité

Sawadee doit pouvoir exister **sans publicité**. La fédération y contribue : le noyau
officiel reste petit (comptes, place d'accueil, modes classés), et les communautés
hébergent leurs propres zones.

Pistes de financement compatibles, à préciser :

- **dons** et soutien récurrent (Liberapay, Open Collective…) ;
- **éléments esthétiques** (tenues, peintures de véhicules) qui ne donnent **aucun
  avantage** en jeu ;
- **hébergement de zones** proposé clé en main à ceux qui ne veulent pas gérer de serveur.

## Questions ouvertes

- **Création par les joueurs ?** Au-delà des zones communautaires hébergées, peut-on
  construire dans le monde officiel, et dès quand ?
- **Modération** : quelles règles pour qu'une zone communautaire soit reliée au noyau
  officiel ? Qui peut couper un portail ?
- **Modèle** : projet open source (cohérent avec la fédération : chacun doit pouvoir
  installer un serveur), projet personnel, future entreprise ?
- **Progression** : que garde-t-on d'une partie à l'autre (véhicules, tenues, réputation) ?
