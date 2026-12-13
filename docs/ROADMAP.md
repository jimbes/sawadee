# Feuille de route

## Phase 0 : cadrage ✅
- [x] Poser la vision et les piliers
- [x] Choisir une technologie de départ
- [x] Public (geeks d'abord), ambiance (rétro-futurisme à vapeur), activités (courses, battle royale)

## Phase 1 : se promener seul *(en cours)*
- [x] Projet TypeScript + Vite + Three.js
- [x] Une place d'accueil en 3D dans l'ambiance rétro-futuriste
- [x] Un avatar qui se déplace, caméra à la troisième personne
- [x] Commandes clavier/souris et joystick tactile

## Phase 2 : être ensemble
- [ ] Serveur Colyseus, conçu comme un « serveur de zone » installable par n'importe qui
- [ ] Voir les autres joueurs bouger en temps réel (interpolation)
- [ ] Pseudo et chat en bulles

## Phase 3 : premier prototype de course
- [ ] Un véhicule volant à vapeur, pilotable en solo (physique Rapier)
- [ ] Un circuit simple avec points de passage et chronomètre
- [ ] Course multijoueur : serveur qui fait autorité, prédiction côté client
- [ ] Portail depuis la place d'accueil vers le circuit

## Phase 4 : avoir une identité
- [ ] Personnalisation de l'avatar et du véhicule
- [ ] Comptes et sauvegarde (PostgreSQL)
- [ ] Jeton d'identité signé, vérifiable par n'importe quel serveur de zone

## Phase 5 : premier prototype de battle royale
- [ ] Une île, du largage, une zone de vapeur qui se resserre
- [ ] Armes simples, dégâts validés par le serveur
- [ ] Parties de 30 à 50 joueurs

## Phase 6 : ouvrir les portes
- [ ] Mise en ligne publique
- [ ] Premiers testeurs (communautés geek), retours, itération
- [ ] Explorer la VR (WebXR)

## Phase 7 : le monde fédéré
- [ ] Zones décrites par des données (décor, portails, règles) chargées depuis leur serveur
- [ ] Protocole client ↔ serveur de zone documenté et versionné
- [ ] Image Docker et guide pour héberger sa propre zone
- [ ] Annuaire des zones et portails vers les zones communautaires
- [ ] Règles de modération et possibilité de couper un portail
- [ ] Score de confiance des joueurs et des serveurs communautaires (votes pondérés +
      signaux automatiques du serveur)
- [ ] Pair-à-pair : parties privées entre amis, chat vocal, partage des fichiers
