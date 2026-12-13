import './style.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FollowCamera } from './camera/followCamera';
import { Avatar } from './player/avatar';
import { PlayerController } from './player/controller';
import { Input } from './player/input';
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

// --- Joueur -----------------------------------------------------------------
const input = new Input(canvas);
const player = new PlayerController(new THREE.Vector3(0, 0, 24), Math.PI);
const avatar = new Avatar();
scene.add(avatar.object);
const followCamera = new FollowCamera(camera);

// --- Interface --------------------------------------------------------------
const toast = document.getElementById('toast')!;
let nearbyPortal: Portal | null = null;

function updatePortalHint(): void {
  const near = plaza.portals.find((p) => p.position.distanceTo(player.position) < 7.5) ?? null;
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

  player.update(dt, input, followCamera.yaw, plaza.colliders, plaza.radius);
  avatar.object.position.copy(player.position);
  avatar.object.rotation.y = player.heading;
  avatar.update(dt, player.horizontalSpeed, !player.grounded);

  followCamera.update(dt, player.position, input.consumeLook(), input.consumeZoom());
  sky.position.copy(camera.position);

  plaza.update(time, dt);
  airships.forEach((ship) => ship.update(dt));
  updatePortalHint();

  renderer.render(scene, camera);
});

document.getElementById('loading')!.classList.add('hidden');
