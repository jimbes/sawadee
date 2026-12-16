# Feuille de route

## Phase 0 : cadrage ✅
- [x] Poser la vision et les piliers
- [x] Choisir une technologie de départ
- [x] Public (geeks d'abord), ambiance (rétro-futurisme à vapeur), activités (courses, battle royale)

## Phase 1 : se promener seul ✅
- [x] Projet TypeScript + Vite + Three.js
- [x] Une place d'accueil en 3D dans l'ambiance rétro-futuriste
- [x] Un avatar qui se déplace, caméra à la troisième personne
- [x] Commandes clavier/souris et joystick tactile

## Phase 2 : être ensemble *(en cours)*
- [x] Serveur Colyseus, conçu comme un « serveur de zone » installable par n'importe qui
- [x] La zone est chargée depuis un `zone.json` (premier pas vers les paquets de zone)
- [x] Voir les autres joueurs bouger en temps réel (lissage des mouvements)
- [x] Écran d'arrivée : pseudo et couleur du manteau
- [x] Chat et bulles au-dessus des personnages
- [x] Automates gérés par le serveur : ronde, salutations, répliques
- [x] Mode solo automatique si le serveur est injoignable
- [x] Client en ligne sur le mutualisé (sawadee.besse.dev), en mode solo
- [ ] Serveur de zone sur un VPS (le mutualisé N0C bloque les WebSocket)
- [ ] Tableau d'affichage : laisser un message que les suivants liront

## Phase 3 : premier prototype de course *(en cours)*
- [x] Un glisseur à vapeur pilotable en solo (physique « arcade » maison, sans moteur
      physique : Rapier viendra avec la course multijoueur, si besoin)
- [x] Le Circuit des Docks : piste sur pilotis, arches de pointage, chronomètre, 3 tours
- [x] Contre-la-montre contre le fantôme de sa meilleure course (gardé dans le navigateur)
- [x] Portail depuis la place d'accueil vers le circuit
- [ ] Classement et fantômes partagés entre joueurs (avec le serveur)
- [ ] Pilotes automates pour compléter les courses
- [ ] Course multijoueur : serveur qui fait autorité, prédiction côté client

## Phase 4 : avoir une identité *(commencée)*
- [x] Personnalisation de l'avatar et du glisseur : le vestiaire, apparence transmise aux
      autres joueurs (code court vérifié par le serveur)
- [ ] Sauvegarde de l'apparence avec le compte (aujourd'hui : dans le navigateur)
- [ ] Comptes et sauvegarde (PostgreSQL)
- [ ] Jeton d'identité signé, vérifiable par n'importe quel serveur de zone

## Phase 5 : premier prototype de battle royale
- [ ] Une île, du largage, une zone de vapeur qui se resserre
- [ ] Armes simples, dégâts validés par le serveur
- [ ] Parties de 30 à 50 joueurs, complétées par des combattants automates

## Phase 6 : ouvrir les portes
- [ ] Mise en ligne publique
- [ ] Premiers testeurs par vagues (communautés geek), retours, itération
- [ ] Rendez-vous hebdomadaires (soirée course) annoncés par le crieur public
- [ ] Journal de bord public du projet
- [ ] Explorer la VR (WebXR)

## Phase 7 : construire (voir [ECONOMIE.md](ECONOMIE.md) et [CREATION.md](CREATION.md))
- [ ] Paquets de zone : décor, portails et règles décrits par des données
- [ ] Éditeur dans le jeu et kit de pièces (décor, circuit), construction à plusieurs
- [x] Prototype d'atelier en solo : parcelle de 20 × 20 cases dans la ville haute, kit de
      base libre (14 pièces), gardé dans le navigateur
- [ ] Ateliers : une parcelle personnelle par joueur, sauvegardée sur le serveur et visitable
- [x] Premier mécanisme : les chaudières alimentent tuyaux, engrenages et lanternes reliés
- [ ] Autres mécanismes (portes, ascenseurs, pistons), orientation des tuyaux
- [ ] Demandes de nouveaux éléments pour le kit : proposition, vote, validation, crédit au créateur

## Phase 8 : récolter et fabriquer
- [ ] Ressources, gisements personnels, fabrication de pièces rares
- [ ] Garde-fous : rendements décroissants, bonus de repos, entrepôts limités, entretien
- [ ] Récompenses par plusieurs chemins (courses, battle royale, création, événements)
- [ ] Marché entre joueurs et échanges en face à face, avec taxe sur les ventes
- [ ] Régulation par le serveur principal (réserve, fourchettes de prix, limites d'achat)
- [ ] Pièces importantes liées au compte
- [ ] Libération des parcelles inactives avec sauvegarde de la construction

## Phase 9 : le monde fédéré (voir [CREATION.md](CREATION.md))
- [ ] Protocole client ↔ serveur de zone documenté et versionné
- [ ] Installation en une commande (Docker + HTTPS automatique) et panneau d'administration web
- [ ] Personnalisation niveau 1 : configuration depuis le panneau
- [ ] Personnalisation niveau 3 : import de modèles glTF, sons, textures (avec vérifications)
- [ ] Personnalisation niveau 4 : scripts TypeScript exécutés dans un bac à sable côté serveur
- [ ] Annuaire des zones et portails vers les zones communautaires
- [ ] Règles de modération et possibilité de couper un portail
- [ ] Score de confiance des joueurs et des serveurs communautaires (votes pondérés +
      signaux automatiques du serveur)
- [ ] Pair-à-pair : parties privées entre amis, chat vocal, partage des fichiers
