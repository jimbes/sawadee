import './style.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FollowCamera } from './camera/followCamera';
import { Avatar } from './player/avatar';
import { PlayerController } from './player/controller';
import { Input } from './player/input';
import { DEFAULT_LOOK, encodeLook, type ChatMessage, type JoinOptions, type Look } from '@sawadee/shared';
import { loadConfig } from './config';
import { ZoneConnection } from './network/connection';
import { RemoteEntity } from './network/remoteEntity';
import { ChatUI } from './ui/chat';
import { Nameplate } from './ui/sprites';
import { Wardrobe } from './ui/wardrobe';
import { saveProfile, showWelcome } from './ui/welcome';
import { palette } from './world/materials';
import { RaceMode } from './race/raceMode';
import { WorkshopMode } from './workshop/workshopMode';
import { createPlaza, type Portal } from './world/plaza';
import { Airship, createSky, createSkyline } from './world/sky';

// --- Moteur de rendu ---------------------------------------------------------
const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(palette.fog, 45, 320);

// Reflets d'ambiance pour que les métaux (laiton, cuivre) brillent
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1200);

// --- Lumières : soleil couchant + lumière d'ambiance ------------------------
const sunDirection = new THREE.Vector3(-0.8, 0.28, -0.55).normalize();
const sun = new THREE.DirectionalLight(0xffa860, 2.4);
sun.position.copy(sunDirection).multiplyScalar(80);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = sun.shadow.camera.bottom = -48;
sun.shadow.camera.right = sun.shadow.camera.top = 48;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 200;
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target, new THREE.HemisphereLight(0xffd2a0, 0x2a1d1a, 0.7));

/** L'ombre du soleil couvre un carré de 96 m : on le recentre sur ce qu'on regarde. */
function aimSun(focus: THREE.Vector3): void {
  sun.target.position.set(focus.x, 0, focus.z);
  sun.position.copy(sun.target.position).addScaledVector(sunDirection, 80);
}

// --- Monde ------------------------------------------------------------------
const sky = createSky(sunDirection);
scene.add(sky, createSkyline());

const plaza = createPlaza();
scene.add(plaza.object);

const airships = [
  new Airship(95, 48, 6, 0, 0x8c5a3c),
  new Airship(150, 70, -4, 2.5, 0x5d6b5a),
];
airships.forEach((ship) => scene.add(ship.object));

// --- Joueur local (créé à l'arrivée) ----------------------------------------
const input = new Input(canvas);
const followCamera = new FollowCamera(camera);

interface LocalPlayer {
  controller: PlayerController;
  avatar: Avatar;
  nameplate: Nameplate;
}
let local: LocalPlayer | null = null;

// --- Réseau -----------------------------------------------------------------
const configReady = loadConfig();
let soloByChoice = false;
let connection: ZoneConnection | null = null;
const remotes = new Map<string, RemoteEntity>();
const presence = document.getElementById('presence')!;

function updatePresence(): void {
  if (!local) return;
  if (!connection) {
    presence.innerHTML = soloByChoice
      ? '<span class="solo">Mode solo</span>'
      : '<span class="solo">Mode solo : serveur injoignable</span>';
    return;
  }
  let players = 1;
  let automatons = 0;
  remotes.forEach((r) => (r.automaton ? automatons++ : players++));
  presence.textContent =
    `${players} voyageur${players > 1 ? 's' : ''} · ${automatons} automate${automatons > 1 ? 's' : ''}`;
}

const chat = new ChatUI(
  (text) => connection?.sendChat(text),
  (typing) => {
    if (typing) input.releaseAll();
  },
);

function onChat(message: ChatMessage): void {
  chat.push(message);
  if (!message.from) return;
  if (connection && message.from === connection.sessionId) local?.nameplate.say(message.text);
  else remotes.get(message.from)?.nameplate.say(message.text);
}

async function enter(options: JoinOptions, look: Look): Promise<void> {
  // Les autres personnages arrivent avant la fin de join() : on les accepte directement.
  const avatar = new Avatar(look);
  const controller = new PlayerController(new THREE.Vector3(0, 0, 24), Math.PI);
  const nameplate = new Nameplate(options.name || 'Moi', false, 2.5, false);
  avatar.object.add(nameplate.object);
  scene.add(avatar.object);
  local = { controller, avatar, nameplate };
  currentLook = look;
  profileName = options.name;
  followCamera.yaw = 0;
  wardrobeButton.classList.add('visible');

  const config = await configReady;
  if (!config.zoneServer) {
    soloByChoice = true;
    chat.push({ name: 'Sawadee', text: 'Tu explores Sawadee en solo pour le moment.', kind: 'systeme' });
    updatePresence();
    return;
  }

  try {
    connection = await ZoneConnection.join(config.zoneServer, options, {
      onAvatarAdded: (key, state) => {
        const entity = new RemoteEntity(state);
        entity.object.visible = !inActivity();
        remotes.set(key, entity);
        scene.add(entity.object);
        updatePresence();
      },
      onAvatarChanged: (key, state) => remotes.get(key)?.sync(state),
      onAvatarRemoved: (key) => {
        const entity = remotes.get(key);
        if (!entity) return;
        scene.remove(entity.object);
        entity.dispose();
        remotes.delete(key);
        updatePresence();
      },
      onChat,
      onSpawn: (x, z) => controller.position.set(x, 0, z),
      onDisconnected: () => {
        connection = null;
        remotes.forEach((r) => {
          scene.remove(r.object);
          r.dispose();
        });
        remotes.clear();
        chat.push({ name: 'Sawadee', text: 'Connexion au serveur perdue. Recharge la page pour revenir.', kind: 'systeme' });
        updatePresence();
      },
    });
    chat.enable();
  } catch (error) {
    console.warn('[sawadee] serveur injoignable, passage en mode solo', error);
    connection = null;
    chat.push({ name: 'Sawadee', text: 'Serveur injoignable : tu explores la place en solo.', kind: 'systeme' });
  }
  updatePresence();
}

// --- Interface --------------------------------------------------------------
const toast = document.getElementById('toast')!;
const help = document.getElementById('hud-help')!;
const subtitle = document.querySelector<HTMLElement>('#hud-title .subtitle')!;
const plazaHelp = help.innerHTML;
const raceHelp = [
  '<span><kbd>ZQSD</kbd> / <kbd>WASD</kbd> / flèches : piloter</span>',
  '<span><kbd>Maj</kbd> : vapeur</span>',
  '<span><kbd>R</kbd> : recommencer</span>',
  '<span><kbd>Échap</kbd> : revenir sur la place</span>',
  '<span><kbd>Entrée</kbd> : discuter</span>',
].join('');
const workshopHelp = [
  '<span>Clic : poser</span>',
  '<span>Clic droit / <kbd>X</kbd> : retirer</span>',
  '<span><kbd>R</kbd> : tourner</span>',
  '<span><kbd>Ctrl</kbd>+<kbd>Z</kbd> : annuler</span>',
  '<span>Glisser : caméra · <kbd>ZQSD</kbd> : se déplacer</span>',
  '<span><kbd>Échap</kbd> : revenir sur la place</span>',
].join('');
let nearbyPortal: Portal | null = null;

/** Portails qui mènent déjà quelque part. */
const portalActions: Record<string, () => void> = {
  docks: () => enterRace(),
  ateliers: () => enterWorkshop(),
};

function updatePortalHint(position: THREE.Vector3): void {
  const near = plaza.portals.find((p) => p.position.distanceTo(position) < 7.5) ?? null;
  if (near === nearbyPortal) return;
  nearbyPortal = near;
  const action = near ? portalActions[near.id] : undefined;
  toast.classList.toggle('visible', near !== null);
  toast.classList.toggle('actionable', action !== undefined);
  if (!near) return;
  toast.innerHTML = action
    ? `${near.name}<small>${near.description}</small><button type="button" id="toast-action">Entrer <kbd>E</kbd></button>`
    : `${near.name}<small>${near.description} · bientôt disponible</small>`;
  if (action) toast.querySelector('#toast-action')!.addEventListener('click', action);
}

/** Vrai pendant une course ou au travail dans l'atelier (la place est alors cachée). */
function inActivity(): boolean {
  return Boolean(race?.object.visible || workshop?.object.visible);
}

/** Quitte une activité : retour sur la place devant son portail, face au centre. */
function returnToPlaza(portalId: string): void {
  if (!local) return;
  setPlazaVisible(true);
  help.innerHTML = plazaHelp;
  subtitle.textContent = 'Place des Engrenages';
  scene.fog = new THREE.Fog(palette.fog, 45, 320);
  aimSun(new THREE.Vector3());

  // Assez loin du portail pour que la caméra, placée derrière le joueur, ne soit pas
  // dans son voile.
  const portal = plaza.portals.find((p) => p.id === portalId)!;
  const outward = portal.position.clone().setY(0).normalize();
  local.controller.position.copy(outward.clone().multiplyScalar(19));
  local.controller.velocity.set(0, 0, 0);
  local.controller.heading = Math.atan2(-outward.x, -outward.z);
  followCamera.yaw = Math.atan2(outward.x, outward.z);
  followCamera.snap();
  input.releaseAll();
}

/** Cache la place et prépare l'interface d'une activité. */
function leavePlaza(helpHtml: string, title: string): void {
  nearbyPortal = null;
  toast.classList.remove('visible', 'actionable');
  setPlazaVisible(false);
  help.innerHTML = helpHtml;
  subtitle.textContent = title;
  input.releaseAll();
}

// --- Vestiaire ---------------------------------------------------------------
let currentLook: Look = { ...DEFAULT_LOOK };
let profileName = '';
const wardrobe = new Wardrobe();
const wardrobeButton = document.getElementById('wardrobe-button')!;
wardrobeButton.addEventListener('click', openWardrobe);

function openWardrobe(): void {
  if (!local || inActivity() || wardrobe.isOpen) return;
  input.releaseAll();
  wardrobe.open(currentLook, applyLook);
}

/** Nouvelle apparence : on rhabille l'avatar, on repeint le glisseur et on prévient les autres. */
function applyLook(look: Look): void {
  currentLook = look;
  saveProfile({ name: profileName, look });
  input.releaseAll();
  race?.setLook(look);
  connection?.sendLook(encodeLook(look));
  if (!local) return;
  const previous = local.avatar;
  const avatar = new Avatar(look);
  avatar.object.position.copy(previous.object.position);
  avatar.object.rotation.copy(previous.object.rotation);
  avatar.object.add(local.nameplate.object);
  scene.remove(previous.object);
  previous.dispose();
  scene.add(avatar.object);
  local.avatar = avatar;
}

// --- Course -----------------------------------------------------------------
let race: RaceMode | null = null;

function setPlazaVisible(visible: boolean): void {
  plaza.object.visible = visible;
  if (local) local.avatar.object.visible = visible;
  remotes.forEach((r) => (r.object.visible = visible));
  wardrobeButton.classList.toggle('visible', visible && local !== null);
}

function enterRace(): void {
  if (!local || inActivity() || wardrobe.isOpen) return;
  if (!race) {
    race = new RaceMode(currentLook, exitRace);
    scene.add(race.object);
  }
  leavePlaza(raceHelp, 'Circuit des Docks');
  scene.fog = new THREE.Fog(palette.fog, 80, 420);
  race.setVisible(true);
  race.start();
}

function exitRace(): void {
  if (!race || !local) return;
  race.setVisible(false);
  race.releaseCamera(camera);
  returnToPlaza('docks');
}

// --- Atelier ----------------------------------------------------------------
let workshop: WorkshopMode | null = null;

function enterWorkshop(): void {
  if (!local || inActivity() || wardrobe.isOpen) return;
  if (!workshop) {
    workshop = new WorkshopMode(canvas, camera, exitWorkshop);
    scene.add(workshop.object);
  }
  leavePlaza(workshopHelp, 'Les Ateliers · ville haute');
  scene.fog = new THREE.Fog(palette.fog, 70, 400);
  workshop.setVisible(true);
}

function exitWorkshop(): void {
  if (!workshop?.object.visible) return;
  workshop.setVisible(false);
  returnToPlaza('ateliers');
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// --- Boucle principale ------------------------------------------------------
const timer = new THREE.Timer();
timer.connect(document); // met le temps en pause quand l'onglet est caché

renderer.setAnimationLoop((timestamp) => {
  timer.update(timestamp);
  const dt = Math.min(timer.getDelta(), 0.05); // évite les grands sauts en cas de ralentissement
  const time = timer.getElapsed();

  if (race?.object.visible) {
    race.update(dt, time, input, camera);
    aimSun(race.focus);
  } else if (workshop?.object.visible) {
    workshop.update(dt, input);
    aimSun(workshop.focus);
  } else if (local) {
    const { controller, avatar, nameplate } = local;
    // Au vestiaire, le voyageur reste immobile
    if (!wardrobe.isOpen) controller.update(dt, input, followCamera.yaw, plaza.colliders, plaza.radius);
    avatar.object.position.copy(controller.position);
    avatar.object.rotation.y = controller.heading;
    avatar.update(dt, controller.horizontalSpeed, !controller.grounded);
    nameplate.update(dt, 0);
    followCamera.update(dt, controller.position, input.consumeLook(), input.consumeZoom());
    updatePortalHint(controller.position);
    if (!wardrobe.isOpen) {
      if (input.consumePress('KeyE') && nearbyPortal) portalActions[nearbyPortal.id]?.();
      if (input.consumePress('KeyV')) openWardrobe();
    }
    connection?.sendMove(
      {
        x: controller.position.x,
        y: controller.position.y,
        z: controller.position.z,
        heading: controller.heading,
        speed: controller.horizontalSpeed,
      },
      timestamp,
    );
  } else {
    // Avant l'arrivée : lent survol de la place derrière l'écran d'accueil
    const angle = time * 0.06;
    camera.position.set(Math.sin(angle) * 42, 16, Math.cos(angle) * 42);
    camera.lookAt(0, 6, 0);
  }
  input.clearPresses();

  remotes.forEach((entity) => entity.update(dt, camera));
  sky.position.copy(camera.position);
  if (plaza.object.visible) plaza.update(time, dt);
  airships.forEach((ship) => ship.update(dt));

  renderer.render(scene, camera);
});

document.getElementById('loading')!.classList.add('hidden');
// Liens directs : https://…/?course (circuit) et https://…/?atelier
showWelcome(wardrobe, async (options, look) => {
  await enter(options, look);
  const params = new URLSearchParams(location.search);
  if (params.has('course')) enterRace();
  else if (params.has('atelier')) enterWorkshop();
});
