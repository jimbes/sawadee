import * as THREE from 'three';

/**
 * Caméra à la troisième personne en orbite autour du joueur.
 * Sa position est décrite en coordonnées sphériques : un angle horizontal (yaw),
 * un angle vertical (pitch) et une distance. On convertit ensuite en x, y, z.
 */
export class FollowCamera {
  yaw = 0;
  pitch = 0.32;
  distance = 8;
  private readonly focus = new THREE.Vector3();
  private initialized = false;

  constructor(readonly camera: THREE.PerspectiveCamera) {}

  /** Recadre d'un coup (après un déplacement instantané du joueur), sans glissement. */
  snap(): void {
    this.initialized = false;
  }

  update(dt: number, target: THREE.Vector3, look: { x: number; y: number }, zoom: number): void {
    this.yaw -= look.x * 0.005;
    this.pitch = THREE.MathUtils.clamp(this.pitch + look.y * 0.004, -0.15, 1.25);
    this.distance = THREE.MathUtils.clamp(this.distance * Math.exp(zoom * 0.001), 3, 18);

    const desiredFocus = new THREE.Vector3(target.x, target.y + 1.7, target.z);
    if (!this.initialized) {
      this.focus.copy(desiredFocus);
      this.initialized = true;
    } else {
      this.focus.lerp(desiredFocus, 1 - Math.exp(-10 * dt));
    }

    const horizontal = Math.cos(this.pitch) * this.distance;
    this.camera.position.set(
      this.focus.x + Math.sin(this.yaw) * horizontal,
      Math.max(0.4, this.focus.y + Math.sin(this.pitch) * this.distance),
      this.focus.z + Math.cos(this.yaw) * horizontal,
    );
    this.camera.lookAt(this.focus);
  }
}
