import * as THREE from 'three';
import { DEFAULT_LOOK, lookColor, type Look } from '@sawadee/shared';
import { Avatar, fabric, metal } from '../player/avatar';
import { enableShadows, materials, palette } from '../world/materials';
import type { Track } from './track';

// ---------------------------------------------------------------------------
// Physique (indépendante du rendu : elle pourra tourner côté serveur)
// ---------------------------------------------------------------------------

const MAX_SPEED = 34; // m/s (≈ 122 km/h)
const BOOST_SPEED = 48; // m/s (≈ 173 km/h)
const ACCELERATION = 17;
const BOOST_ACCELERATION = 30;
const BRAKING = 38;
const REVERSE_SPEED = 8;
const MAX_YAW_RATE = 1.9; // rad/s
const HOVER_HEIGHT = 1.0;
/** Demi-largeur du glisseur, flotteurs compris. */
const GLIDER_HALF_WIDTH = 1.4;

export interface GliderControls {
  /** -1 (freiner / reculer) à 1 (accélérer). */
  throttle: number;
  /** -1 (gauche) à 1 (droite). */
  steer: number;
  boost: boolean;
}

/**
 * Pilotage « arcade » d'un glisseur à vapeur qui flotte au-dessus de la piste.
 *
 * Convention : cap (heading) 0 = vers +z, comme les avatars. Le glisseur glisse un peu
 * dans les virages : sa direction de déplacement (travelHeading) rattrape son cap
 * avec un léger retard. Les garde-corps le maintiennent sur la piste.
 */
export class GliderPhysics {
  readonly position = new THREE.Vector3();
  heading = 0;
  /** Direction réelle du déplacement (en retard sur le cap : dérapage). */
  travelHeading = 0;
  speed = 0;
  yawRate = 0;
  /** Réserve de vapeur pour l'accélération, de 0 à 1. */
  steam = 1;
  boosting = false;
  /** Échantillon de piste le plus proche. */
  trackIndex = 0;
  /** Choc contre un garde-corps à cette image (0 à 1), pour les effets. */
  impact = 0;
  /** Inclinaison dans les virages et tangage dans les montées (pour l'affichage). */
  roll = 0;
  pitch = 0;

  constructor(private readonly track: Track) {}

  /** Place le glisseur sur la piste, à un échantillon donné et un décalage latéral (m). */
  reset(index: number, lateral: number): void {
    const s = this.track.sample(index);
    this.trackIndex = this.track.nearest(s.position, index, 2);
    this.position.copy(s.position).addScaledVector(s.right, lateral);
    this.position.y += HOVER_HEIGHT;
    this.heading = this.travelHeading = Math.atan2(s.tangent.x, s.tangent.z);
    this.speed = this.yawRate = this.roll = this.pitch = 0;
    this.steam = 1;
    this.boosting = false;
  }

  /** `locked` : pendant le compte à rebours, le glisseur ne bouge pas. */
  update(dt: number, controls: GliderControls, locked: boolean): void {
    this.impact = 0;
    this.boosting = !locked && controls.boost && controls.throttle > 0.2 && this.steam > 0.02;
    if (this.boosting) this.steam = Math.max(0, this.steam - 0.38 * dt);
    else this.steam = Math.min(1, this.steam + 0.09 * dt);

    if (locked) {
      this.speed = 0;
    } else {
      this.updateSpeed(dt, controls);
      this.updateSteering(dt, controls);
    }

    // Déplacement selon la direction réelle, qui rattrape le cap (adhérence)
    const grip = this.boosting ? 5 : 7.5;
    this.travelHeading += angleDelta(this.travelHeading, this.heading) * (1 - Math.exp(-grip * dt));
    this.position.x += Math.sin(this.travelHeading) * this.speed * dt;
    this.position.z += Math.cos(this.travelHeading) * this.speed * dt;

    this.trackIndex = this.track.nearest(this.position, this.trackIndex);
    this.keepOnTrack();

    // Flotte au-dessus du tablier, en suivant ses montées et descentes
    const s = this.track.sample(this.trackIndex);
    const targetY = s.position.y + HOVER_HEIGHT;
    this.position.y += (targetY - this.position.y) * (1 - Math.exp(-12 * dt));
    const slope = s.tangent.y * Math.cos(angleDelta(Math.atan2(s.tangent.x, s.tangent.z), this.heading));
    this.pitch += (-Math.asin(THREE.MathUtils.clamp(slope, -1, 1)) - this.pitch) * (1 - Math.exp(-8 * dt));
    const targetRoll = THREE.MathUtils.clamp(-this.yawRate * Math.abs(this.speed) * 0.014, -0.45, 0.45);
    this.roll += (targetRoll - this.roll) * (1 - Math.exp(-6 * dt));
  }

  /** Le glisseur va-t-il à contresens ? */
  wrongWay(): boolean {
    const s = this.track.sample(this.trackIndex);
    const dot = Math.sin(this.travelHeading) * s.tangent.x + Math.cos(this.travelHeading) * s.tangent.z;
    return this.speed > 4 && dot < -0.3;
  }

  private updateSpeed(dt: number, { throttle }: GliderControls): void {
    const top = this.boosting ? BOOST_SPEED : MAX_SPEED;
    if (throttle > 0.05) {
      if (this.speed < 0) this.speed += BRAKING * throttle * dt;
      else if (this.speed < top) this.speed = Math.min(top, this.speed + (this.boosting ? BOOST_ACCELERATION : ACCELERATION) * throttle * dt);
    } else if (throttle < -0.05) {
      if (this.speed > 0) this.speed = Math.max(0, this.speed + BRAKING * throttle * dt);
      else this.speed = Math.max(-REVERSE_SPEED, this.speed + ACCELERATION * 0.6 * throttle * dt);
    } else {
      this.speed *= Math.exp(-0.45 * dt); // roue libre : la vapeur retombe
      if (Math.abs(this.speed) < 0.2) this.speed = 0;
    }
    // Après une accélération, on revient doucement à la vitesse normale
    if (this.speed > top) this.speed += (top - this.speed) * (1 - Math.exp(-1.2 * dt));
  }

  private updateSteering(dt: number, { steer }: GliderControls): void {
    const speedFactor = THREE.MathUtils.clamp(Math.abs(this.speed) / 8, 0, 1) * (1 - 0.3 * THREE.MathUtils.clamp(this.speed / BOOST_SPEED, 0, 1));
    const target = -steer * MAX_YAW_RATE * speedFactor * Math.sign(this.speed || 1);
    this.yawRate += (target - this.yawRate) * (1 - Math.exp(-9 * dt));
    this.heading += this.yawRate * dt;
  }

  /** Les garde-corps : on repousse le glisseur sur la piste et on freine selon l'angle du choc. */
  private keepOnTrack(): void {
    const s = this.track.sample(this.trackIndex);
    const lateral = this.track.lateral(this.position, this.trackIndex);
    const limit = this.track.halfWidth - GLIDER_HALF_WIDTH;
    if (Math.abs(lateral) <= limit) return;

    const side = Math.sign(lateral);
    const overshoot = lateral - side * limit;
    this.position.x -= s.right.x * overshoot;
    this.position.z -= s.right.z * overshoot;

    // Part de la vitesse dirigée vers le garde-corps
    const into = Math.max(0, (Math.sin(this.travelHeading) * s.right.x + Math.cos(this.travelHeading) * s.right.z) * side * Math.sign(this.speed || 1));
    this.impact = into;
    this.speed *= 1 - Math.min(0.6, into * 0.7) - 0.01;

    // On ramène la trajectoire le long du garde-corps
    const along = Math.atan2(s.tangent.x, s.tangent.z) + (this.speed < 0 ? Math.PI : 0);
    const forwardAlong = Math.cos(angleDelta(this.travelHeading, along)) > 0 ? along : along + Math.PI;
    this.travelHeading += angleDelta(this.travelHeading, forwardAlong) * 0.6;
    this.heading += angleDelta(this.heading, forwardAlong) * 0.25;
  }
}

export function angleDelta(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

// ---------------------------------------------------------------------------
// Apparence
// ---------------------------------------------------------------------------

/**
 * Le glisseur à vapeur : une coque de bois cerclée de laiton posée sur deux flotteurs
 * de cuivre, une chaudière fumante à l'arrière et une hélice carénée. Le pilote se
 * tient debout dans la coque. Peinture, garnitures, flotteurs et lueur se choisissent
 * au vestiaire, comme l'apparence du pilote.
 *
 * En version « fantôme », tout est dessiné en hologramme cyan translucide.
 */
export class GliderModel {
  /** Position et cap. */
  readonly object = new THREE.Group();
  /** Inclinaison, tangage et flottement. */
  private readonly body = new THREE.Group();
  private readonly propeller = new THREE.Group();
  private readonly hoverGlows: THREE.Mesh[] = [];
  private readonly pilot: Avatar;
  private bobPhase = Math.random() * Math.PI * 2;
  private leftChimney = false;
  /** Fumée de la cheminée : à ajouter à la scène (elle reste en arrière, dans le monde). */
  readonly smoke: SmokeTrail | null;

  constructor(look: Look = DEFAULT_LOOK, ghost = false) {
    this.object.add(this.body);
    const hull = new THREE.Group();
    const paint = fabric(lookColor('coque', look), 0.55);
    const trim = metal(lookColor('garniture', look));
    const floats = metal(lookColor('flotteurs', look));
    const glowColor = lookColor('lueur', look);

    const coque = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 3.4), paint);
    coque.position.y = 0.1;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.3, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), trim);
    nose.scale.set(1, 0.5, 1);
    nose.position.set(0, 0.1, 2.35);
    hull.add(coque, nose);
    // Liseré de métal sur le pourtour du pont : la peinture reste visible au milieu
    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 3.5), trim);
      rail.position.set(0.75 * side, 0.42, 0);
      const end = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 0.12), trim);
      end.position.set(0, 0.42, 1.69 * side);
      hull.add(rail, end);
    }

    for (const side of [-1, 1]) {
      const float = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 3.6, 10).rotateX(Math.PI / 2), floats);
      float.position.set(1.08 * side, -0.2, 0.1);
      const capFront = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), trim);
      capFront.position.set(1.08 * side, -0.2, 1.9);
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.25), materials.iron);
      strut.position.set(0.8 * side, -0.05, 0.9);
      const strutBack = strut.clone();
      strutBack.position.z = -0.8;
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(0.5, 3.2).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
      );
      glow.position.set(1.08 * side, -0.56, 0.1);
      this.hoverGlows.push(glow);
      hull.add(float, capFront, strut, strutBack, glow);
    }

    const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 1.0, 12), floats);
    boiler.position.set(0, 0.85, -1.15);
    for (const y of [0.55, 1.15]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 6, 16).rotateX(Math.PI / 2), trim);
      band.position.set(0, y, -1.15);
      hull.add(band);
    }
    // Deux cheminées sur les côtés : on voit le pilote entre elles depuis la caméra
    for (const side of [-1, 1]) {
      const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.8, 8), materials.iron);
      chimney.position.set(0.3 * side, 1.7, -1.2);
      chimney.rotation.z = -0.15 * side;
      hull.add(chimney);
    }
    hull.add(boiler);

    // Hélice carénée à l'arrière
    const duct = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.09, 8, 20), trim);
    duct.position.set(0, 0.55, -2.0);
    this.propeller.position.copy(duct.position);
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.04).translate(0, 0.28, 0), materials.iron);
      blade.rotation.z = (i * Math.PI) / 2;
      this.propeller.add(blade);
    }
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.8), paint);
    fin.position.set(0, 1.0, -1.95);
    hull.add(duct, this.propeller, fin);

    this.pilot = new Avatar(look);
    this.pilot.object.position.set(0, -0.25, 0.45);
    this.pilot.object.scale.setScalar(0.85);
    hull.add(this.pilot.object);

    this.body.add(hull);

    if (ghost) {
      const holo = new THREE.MeshBasicMaterial({
        color: palette.cyan,
        transparent: true,
        opacity: 0.28,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      this.object.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) (child as THREE.Mesh).material = holo;
      });
      this.smoke = null;
    } else {
      enableShadows(this.object, true, false);
      this.hoverGlows.forEach((g) => (g.castShadow = false));
      this.smoke = new SmokeTrail();
    }
  }

  /** Libère les formes géométriques (les matériaux partagés restent en cache). */
  dispose(): void {
    this.object.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) (child as THREE.Mesh).geometry.dispose();
    });
    this.hoverGlows.forEach((glow) => (glow.material as THREE.Material).dispose());
    this.smoke?.object.children.forEach((sprite) => {
      const material = (sprite as THREE.Sprite).material;
      material.map?.dispose();
      material.dispose();
    });
  }

  update(dt: number, state: { speed: number; roll: number; pitch: number; boosting: boolean }): void {
    this.bobPhase += dt * 3.2;
    this.body.position.y = Math.sin(this.bobPhase) * 0.07;
    this.body.rotation.set(state.pitch, 0, state.roll + Math.sin(this.bobPhase * 0.7) * 0.02);
    this.propeller.rotation.z += dt * (6 + Math.abs(state.speed) * 1.4);
    const glow = 0.4 + Math.min(Math.abs(state.speed) / BOOST_SPEED, 1) * 0.4 + (state.boosting ? 0.25 : 0);
    this.hoverGlows.forEach((g) => ((g.material as THREE.MeshBasicMaterial).opacity = glow));
    this.pilot.update(dt, 0, false);

    if (this.smoke) {
      this.leftChimney = !this.leftChimney;
      const chimneyTop = new THREE.Vector3(this.leftChimney ? 0.36 : -0.36, 2.12, -1.2);
      this.body.localToWorld(chimneyTop);
      this.smoke.update(dt, chimneyTop, state.boosting ? 40 : 8 + Math.abs(state.speed) * 0.5, state.boosting);
    }
  }
}

/** Petites bouffées de vapeur : un réservoir de sprites recyclés. */
class SmokeTrail {
  readonly object = new THREE.Group();
  private readonly puffs: Array<{ sprite: THREE.Sprite; age: number; life: number; drift: THREE.Vector3 }> = [];
  private next = 0;
  private carry = 0;

  constructor(count = 70) {
    const texture = softPuffTexture();
    for (let i = 0; i < count; i++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false, opacity: 0 }));
      sprite.visible = false;
      this.object.add(sprite);
      this.puffs.push({ sprite, age: 0, life: 1, drift: new THREE.Vector3() });
    }
  }

  update(dt: number, origin: THREE.Vector3, rate: number, boosting: boolean): void {
    this.carry += rate * dt;
    while (this.carry >= 1) {
      this.carry -= 1;
      const puff = this.puffs[this.next];
      this.next = (this.next + 1) % this.puffs.length;
      puff.age = 0;
      puff.life = boosting ? 0.9 : 1.4;
      puff.sprite.position.copy(origin);
      puff.drift.set((Math.random() - 0.5) * 0.8, 1.2 + Math.random() * 0.8, (Math.random() - 0.5) * 0.8);
      (puff.sprite.material as THREE.SpriteMaterial).color.setHex(boosting ? 0xffe0b0 : 0xd8d0c8);
      puff.sprite.visible = true;
    }
    for (const puff of this.puffs) {
      if (!puff.sprite.visible) continue;
      puff.age += dt;
      const t = puff.age / puff.life;
      if (t >= 1) {
        puff.sprite.visible = false;
        continue;
      }
      puff.sprite.position.addScaledVector(puff.drift, dt);
      puff.sprite.scale.setScalar(0.5 + t * 2.2);
      (puff.sprite.material as THREE.SpriteMaterial).opacity = 0.5 * (1 - t);
    }
  }
}

function softPuffTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d')!;
  const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}
