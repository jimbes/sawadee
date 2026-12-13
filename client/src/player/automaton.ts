import * as THREE from 'three';
import { enableShadows, materials } from '../world/materials';

/**
 * Silhouette d'un automate : un corps en tonneau monté sur une roue unique, une tête
 * en laiton avec un grand œil lumineux. Volontairement très différent des joueurs :
 * on doit reconnaître un automate au premier coup d'œil.
 */
export class AutomatonFigure {
  readonly object = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly wheel: THREE.Object3D;
  private readonly leftArm: THREE.Group;
  private readonly rightArm: THREE.Group;
  private time = Math.random() * 10;

  constructor(color: number) {
    const shell = new THREE.MeshStandardMaterial({ color, metalness: 0.7, roughness: 0.45, flatShading: true });

    this.wheel = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.07, 8, 18), materials.darkIron);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.12, 8), materials.brass);
    hub.rotation.z = Math.PI / 2;
    for (let i = 0; i < 4; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.5, 0.03), materials.brass);
      spoke.rotation.x = (i * Math.PI) / 4;
      this.wheel.add(spoke);
    }
    tire.rotation.y = Math.PI / 2;
    this.wheel.add(tire, hub);
    this.wheel.position.y = 0.35;
    this.object.add(this.wheel);

    for (const x of [-0.12, 0.12]) {
      const fork = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.45, 0.06), materials.iron);
      fork.position.set(x, 0.55, 0);
      this.body.add(fork);
    }

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.9, 10), shell);
    barrel.position.y = 1.2;
    const gauge = new THREE.Mesh(new THREE.CircleGeometry(0.11, 16), materials.amberGlow);
    gauge.position.set(0, 1.3, 0.37);
    gauge.rotation.x = -0.08;
    this.body.add(barrel, gauge);
    for (const y of [0.85, 1.55]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.035, 6, 20), materials.brass);
      band.rotation.x = Math.PI / 2;
      band.position.y = y;
      this.body.add(band);
    }

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 8), materials.brass);
    head.position.y = 1.88;
    const eyeRim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 6, 16), materials.copper);
    eyeRim.position.set(0, 1.9, 0.23);
    const eye = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), materials.cyanGlow);
    eye.position.set(0, 1.9, 0.235);
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.22, 8), materials.darkIron);
    chimney.position.set(0.08, 2.18, -0.05);
    this.body.add(head, eyeRim, eye, chimney);

    const arm = (x: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 1.5, 0);
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6).translate(0, -0.3, 0), materials.iron);
      const claw = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.02, 4, 8, Math.PI * 1.4), materials.brass);
      claw.position.y = -0.65;
      pivot.add(limb, claw);
      this.body.add(pivot);
      return pivot;
    };
    this.leftArm = arm(0.42);
    this.rightArm = arm(-0.42);

    this.object.add(this.body);
    enableShadows(this.object, true, false);
  }

  update(dt: number, speed: number): void {
    this.time += dt;
    this.wheel.rotation.x += (speed / 0.35) * dt;
    // Légère inclinaison vers l'avant en roulant, et oscillation à l'arrêt
    this.body.rotation.x = Math.min(speed * 0.08, 0.15) + Math.sin(this.time * 1.7) * 0.02;
    this.leftArm.rotation.x = Math.sin(this.time * 2) * 0.25;
    this.rightArm.rotation.x = -Math.sin(this.time * 2) * 0.25;
    this.leftArm.rotation.z = 0.15;
    this.rightArm.rotation.z = -0.15;
  }
}
