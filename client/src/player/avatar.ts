import * as THREE from 'three';
import { enableShadows, materials } from '../world/materials';

export interface AvatarLook {
  coat: number;
  trousers: number;
  hat: number;
  skin: number;
}

export const defaultLook: AvatarLook = {
  coat: 0x7a3b2a,
  trousers: 0x2f2a33,
  hat: 0x1f1b1e,
  skin: 0xd9a77e,
};

/**
 * Avatar construit à partir de formes simples. Convention : l'avatar regarde vers +z
 * dans son repère local ; `object.rotation.y` est son cap.
 * Les membres sont accrochés à des « pivots » (Group) placés aux épaules et aux
 * hanches, pour qu'une rotation les fasse balancer comme de vraies articulations.
 */
export class Avatar {
  readonly object = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly leftLeg: THREE.Group;
  private readonly rightLeg: THREE.Group;
  private readonly leftArm: THREE.Group;
  private readonly rightArm: THREE.Group;
  private walkPhase = 0;

  constructor(look: AvatarLook = defaultLook) {
    const mat = (color: number, roughness = 0.8) =>
      new THREE.MeshStandardMaterial({ color, roughness, flatShading: true });
    const coat = mat(look.coat);
    const trousers = mat(look.trousers);
    const skin = mat(look.skin, 0.6);
    const hat = mat(look.hat, 0.5);

    const limb = (w: number, h: number, d: number, material: THREE.Material) =>
      new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, -h / 2, 0), material);

    this.leftLeg = this.pivot(0.13, 0.85, 0, limb(0.17, 0.85, 0.2, trousers));
    this.rightLeg = this.pivot(-0.13, 0.85, 0, limb(0.17, 0.85, 0.2, trousers));
    for (const leg of [this.leftLeg, this.rightLeg]) {
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.32), materials.wood);
      boot.position.set(0, -0.78, 0.05);
      leg.add(boot);
    }

    // Long manteau évasé
    const coatMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.44, 1.0, 10), coat);
    coatMesh.position.y = 1.12;
    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.33, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), coat);
    shoulders.position.y = 1.6;
    shoulders.scale.set(1.25, 0.5, 1);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.035, 6, 16), materials.brass);
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 1.15;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.04), materials.brass);
    buckle.position.set(0, 1.15, 0.35);

    this.leftArm = this.pivot(0.42, 1.58, 0, limb(0.14, 0.72, 0.16, coat));
    this.rightArm = this.pivot(-0.42, 1.58, 0, limb(0.14, 0.72, 0.16, coat));
    for (const arm of [this.leftArm, this.rightArm]) {
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.13, 0.12), skin);
      hand.position.y = -0.78;
      arm.add(hand);
    }

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), skin);
    head.position.y = 1.86;

    // Lunettes d'aviateur en laiton aux verres cyan
    const goggles = new THREE.Group();
    goggles.position.set(0, 1.9, 0.17);
    for (const x of [-0.085, 0.085]) {
      const frame = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 10), materials.brass);
      frame.rotation.x = Math.PI / 2;
      frame.position.x = x;
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.055, 12), materials.cyanGlow);
      lens.position.set(x, 0, 0.036);
      goggles.add(frame, lens);
    }
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.02, 4, 20), materials.darkIron);
    strap.rotation.x = Math.PI / 2;
    strap.position.y = 1.9;

    // Haut-de-forme
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.03, 16), hat);
    brim.position.y = 2.02;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.36, 16), hat);
    crown.position.y = 2.2;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.06, 16), materials.copper);
    band.position.y = 2.07;

    this.body.add(
      this.leftLeg, this.rightLeg, coatMesh, shoulders, belt, buckle,
      this.leftArm, this.rightArm, head, goggles, strap, brim, crown, band,
    );
    this.object.add(this.body);
    enableShadows(this.object, true, false);
  }

  private pivot(x: number, y: number, z: number, child: THREE.Object3D): THREE.Group {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.add(child);
    return group;
  }

  /**
   * @param speed vitesse horizontale actuelle (m/s), pilote l'amplitude de la marche
   * @param airborne vrai pendant un saut
   */
  update(dt: number, speed: number, airborne: boolean): void {
    const amount = Math.min(speed / 4.5, 1.4);
    this.walkPhase += dt * (4 + speed * 1.6);
    const swing = airborne ? 0.5 : Math.sin(this.walkPhase) * 0.7 * amount;

    this.leftLeg.rotation.x = airborne ? -0.4 : swing;
    this.rightLeg.rotation.x = airborne ? 0.3 : -swing;
    this.leftArm.rotation.x = airborne ? -2.4 : -swing * 0.8;
    this.rightArm.rotation.x = airborne ? -2.4 : swing * 0.8;

    // Petit rebond à chaque pas, et respiration à l'arrêt
    const bob = airborne ? 0 : Math.abs(Math.sin(this.walkPhase)) * 0.06 * amount;
    const breathe = Math.sin(this.walkPhase * 0.4) * 0.01 * (1 - Math.min(amount, 1));
    this.body.position.y = bob + breathe;
  }
}
