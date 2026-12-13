import './style.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FollowCamera } from './camera/followCamera';
import { Avatar, defaultLook } from './player/avatar';
import { PlayerController } from './player/controller';
import { Input } from './player/input';
import type { ChatMessage, JoinOptions } from '@sawadee/shared';
import { ZoneConnection } from './network/connection';
import { RemoteEntity } from './network/remoteEntity';
import { ChatUI } from './ui/chat';
import { Nameplate } from './ui/sprites';
import { showWelcome } from './ui/welcome';
import { palette } from './world/materials';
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
scene.add(sun, new THREE.HemisphereLight(0xffd2a0, 0x2a1d1a, 0.7));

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
let connection: ZoneConnection | null = null;
const remotes = new Map<string, RemoteEntity>();
const presence = document.getElementById('presence')!;

function updatePresence(): void {
  if (!local) return;
  if (!connection) {
    presence.innerHTML = '<span class="solo">Mode solo : serveur injoignable</span>';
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

async function enter(options: JoinOptions): Promise<void> {
  // Les autres personnages arrivent avant la fin de join() : on les accepte directement.
  const avatar = new Avatar({ ...defaultLook, coat: options.coat });
  const controller = new PlayerController(new THREE.Vector3(0, 0, 24), Math.PI);
  const nameplate = new Nameplate(options.name || 'Moi', false, 2.5, false);
  avatar.object.add(nameplate.object);
  scene.add(avatar.object);
  local = { controller, avatar, nameplate };
  followCamera.yaw = 0;

  try {
    connection = await ZoneConnection.join(options, {
      onAvatarAdded: (key, state) => {
        const entity = new RemoteEntity(state);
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
let nearbyPortal: Portal | null = null;

function updatePortalHint(position: THREE.Vector3): void {
  const near = plaza.portals.find((p) => p.position.distanceTo(position) < 7.5) ?? null;
  if (near === nearbyPortal) return;
  nearbyPortal = near;
  if (near) {
    toast.innerHTML = `${near.name}<small>${near.description} · bientôt disponible</small>`;
    toast.classList.add('visible');
  } else {
    toast.classList.remove('visible');
  }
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

  if (local) {
    const { controller, avatar, nameplate } = local;
    controller.update(dt, input, followCamera.yaw, plaza.colliders, plaza.radius);
    avatar.object.position.copy(controller.position);
    avatar.object.rotation.y = controller.heading;
    avatar.update(dt, controller.horizontalSpeed, !controller.grounded);
    nameplate.update(dt, 0);
    followCamera.update(dt, controller.position, input.consumeLook(), input.consumeZoom());
    updatePortalHint(controller.position);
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

  remotes.forEach((entity) => entity.update(dt, camera));
  sky.position.copy(camera.position);
  plaza.update(time, dt);
  airships.forEach((ship) => ship.update(dt));

  renderer.render(scene, camera);
});

document.getElementById('loading')!.classList.add('hidden');
showWelcome(enter);
