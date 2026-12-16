import * as THREE from 'three';
import { DEFAULT_LOOK, lookColor, type Look } from '@sawadee/shared';
import { enableShadows, materials } from '../world/materials';

// Les matériaux sont partagés entre tous les avatars qui ont la même couleur :
// cent voyageurs en redingote rouille n'en créent qu'un seul.
const cache = new Map<string, THREE.Material>();
function shared(key: string, create: () => THREE.Material): THREE.Material {
  let material = cache.get(key);
  if (!material) {
    material = create();
    cache.set(key, material);
  }
  return material;
}
export const fabric = (color: number, roughness = 0.8, doubleSided = false) =>
  shared(`tissu:${color}:${roughness}:${doubleSided}`, () =>
    new THREE.MeshStandardMaterial({ color, roughness, flatShading: true, side: doubleSided ? THREE.DoubleSide : THREE.FrontSide }));
export const metal = (color: number) =>
  shared(`metal:${color}`, () => new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness: 0.35, flatShading: true }));
const glass = () =>
  shared('verre', () => new THREE.MeshStandardMaterial({
    color: 0xd8f4ff, emissive: 0x6fe6ff, emissiveIntensity: 0.35, transparent: true, opacity: 0.55, roughness: 0.1,
  }));
const SHIRT = 0xe8dcc4;
const STRAW = 0xd9b56a;
const LEATHER = 0x4a2e1e;

/** Une boîte, une sphère… placée en une ligne. */
function part(geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  return mesh;
}

/**
 * Avatar construit à partir de formes simples, selon l'apparence choisie au vestiaire.
 * Convention : l'avatar regarde vers +z dans son repère local ; `object.rotation.y` est
 * son cap. Les membres sont accrochés à des « pivots » (Group) placés aux épaules et aux
 * hanches, pour qu'une rotation les fasse balancer comme de vraies articulations.
 *
 * Repères : tête centrée à 1,86 m (rayon 0,22), épaules à 1,58 m, hanches à 0,85 m.
 */
export class Avatar {
  readonly object = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly leftLeg: THREE.Group;
  private readonly rightLeg: THREE.Group;
  private readonly leftArm: THREE.Group;
  private readonly rightArm: THREE.Group;
  private walkPhase = 0;

  constructor(look: Look = DEFAULT_LOOK) {
    const skin = fabric(lookColor('peau', look), 0.6);
    const outfit = fabric(lookColor('couleurTenue', look));
    const trousers = fabric(lookColor('pantalon', look));
    const trim = metal(lookColor('metal', look));
    const mechanicalArm = look.accessoire === 4;

    const limb = (w: number, h: number, d: number, material: THREE.Material) =>
      new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, -h / 2, 0), material);

    // Jambes et bottes
    this.leftLeg = this.pivot(0.13, 0.85, 0, limb(0.17, 0.85, 0.2, trousers));
    this.rightLeg = this.pivot(-0.13, 0.85, 0, limb(0.17, 0.85, 0.2, trousers));
    for (const leg of [this.leftLeg, this.rightLeg]) {
      leg.add(part(new THREE.BoxGeometry(0.2, 0.15, 0.32), materials.wood, 0, -0.78, 0.05));
    }

    // Bras : manches de la tenue (de la chemise sous un gilet)
    const sleeve = look.tenue === 2 ? fabric(SHIRT) : outfit;
    this.leftArm = this.pivot(0.42, 1.58, 0, limb(0.14, 0.72, 0.16, sleeve));
    this.leftArm.add(part(new THREE.BoxGeometry(0.12, 0.13, 0.12), skin, 0, -0.78, 0));
    this.rightArm = this.pivot(-0.42, 1.58, 0, mechanicalArm ? this.mechanicalArm(trim) : limb(0.14, 0.72, 0.16, sleeve));
    if (!mechanicalArm) this.rightArm.add(part(new THREE.BoxGeometry(0.12, 0.13, 0.12), skin, 0, -0.78, 0));

    this.body.add(this.leftLeg, this.rightLeg, this.leftArm, this.rightArm);
    this.addOutfit(look, outfit, trousers, trim);
    this.addHead(look, skin, trim);
    this.addAccessory(look, trim);

    this.object.add(this.body);
    enableShadows(this.object, true, false);
  }

  private pivot(x: number, y: number, z: number, child: THREE.Object3D): THREE.Group {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    group.add(child);
    return group;
  }

  // --- Tenue -----------------------------------------------------------------

  private addOutfit(look: Look, outfit: THREE.Material, trousers: THREE.Material, trim: THREE.Material): void {
    const shoulders = part(new THREE.SphereGeometry(0.33, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), outfit, 0, 1.6, 0);
    shoulders.scale.set(1.25, 0.5, 1);
    const buttons = (count: number, top: number, spacing: number, z: number) => {
      for (let i = 0; i < count; i++) this.body.add(part(new THREE.SphereGeometry(0.025, 6, 4), trim, 0, top - i * spacing, z));
    };
    const belt = (y: number, radius: number) => {
      const ring = part(new THREE.TorusGeometry(radius, 0.035, 6, 16), trim, 0, y, 0);
      ring.rotation.x = Math.PI / 2;
      this.body.add(ring, part(new THREE.BoxGeometry(0.1, 0.08, 0.04), trim, 0, y, radius + 0.01));
    };
    // Haut du pantalon, visible sous une tenue courte
    const hips = () => this.body.add(part(new THREE.CylinderGeometry(0.3, 0.31, 0.3, 10), trousers, 0, 0.93, 0));

    switch (look.tenue) {
      case 1: { // Veste courte, col relevé
        hips();
        this.body.add(part(new THREE.CylinderGeometry(0.3, 0.35, 0.62, 10), outfit, 0, 1.31, 0), shoulders);
        this.body.add(part(new THREE.CylinderGeometry(0.2, 0.26, 0.12, 10, 1, true), fabric(lookColor('couleurTenue', look), 0.8, true), 0, 1.7, 0));
        belt(1.03, 0.35);
        buttons(3, 1.5, 0.13, 0.33);
        break;
      }
      case 2: { // Chemise et gilet ouvert sur le devant, montre à gousset
        hips();
        const shirt = fabric(SHIRT);
        this.body.add(part(new THREE.CylinderGeometry(0.29, 0.32, 0.66, 10), shirt, 0, 1.3, 0));
        const shirtShoulders = shoulders.clone();
        shirtShoulders.material = shirt;
        this.body.add(shirtShoulders);
        const vest = part(
          new THREE.CylinderGeometry(0.31, 0.34, 0.52, 12, 1, true, 0.45, Math.PI * 2 - 0.9),
          fabric(lookColor('couleurTenue', look), 0.75, true),
          0, 1.3, 0,
        );
        this.body.add(vest);
        const chain = part(new THREE.TorusGeometry(0.09, 0.012, 4, 10, Math.PI), trim, 0.1, 1.2, 0.33);
        chain.rotation.z = Math.PI;
        this.body.add(chain, part(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 10).rotateX(Math.PI / 2), trim, 0.2, 1.17, 0.34));
        break;
      }
      case 3: { // Cape sur une veste courte
        hips();
        this.body.add(part(new THREE.CylinderGeometry(0.3, 0.34, 0.62, 10), outfit, 0, 1.31, 0), shoulders);
        const cape = part(
          new THREE.CylinderGeometry(0.4, 0.62, 1.15, 12, 1, true, Math.PI * 0.32, Math.PI * 1.36),
          fabric(lookColor('couleurTenue', look), 0.85, true),
          0, 1.08, -0.02,
        );
        this.body.add(cape, part(new THREE.SphereGeometry(0.05, 8, 6), trim, 0.24, 1.62, 0.22), part(new THREE.SphereGeometry(0.05, 8, 6), trim, -0.24, 1.62, 0.22));
        break;
      }
      default: { // Longue redingote évasée
        this.body.add(part(new THREE.CylinderGeometry(0.3, 0.44, 1.0, 10), outfit, 0, 1.12, 0), shoulders);
        belt(1.15, 0.34);
        buttons(3, 1.5, 0.11, 0.315);
      }
    }
  }

  // --- Tête ------------------------------------------------------------------

  private addHead(look: Look, skin: THREE.Material, trim: THREE.Material): void {
    const hair = fabric(lookColor('cheveux', look), 0.9);
    const hatColor = fabric(lookColor('couleurChapeau', look), 0.55);
    const b = this.body;

    b.add(part(new THREE.SphereGeometry(0.22, 12, 10), skin, 0, 1.86, 0));
    for (const x of [-0.075, 0.075]) b.add(part(new THREE.BoxGeometry(0.04, 0.05, 0.02), materials.darkIron, x, 1.89, 0.205));

    // Coiffure
    if (look.coiffure !== 4) {
      const cap = part(new THREE.SphereGeometry(0.235, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 1.86, -0.01);
      cap.rotation.x = -0.35;
      b.add(cap);
    }
    if (look.coiffure === 1) b.add(part(new THREE.BoxGeometry(0.4, 0.42, 0.12), hair, 0, 1.72, -0.15));
    if (look.coiffure === 2) b.add(part(new THREE.SphereGeometry(0.11, 8, 6), hair, 0, 1.98, -0.21));
    if (look.coiffure === 3) {
      for (let i = 0; i < 9; i++) {
        const angle = Math.PI * (0.15 + (i / 8) * 1.7);
        b.add(part(new THREE.IcosahedronGeometry(0.075), hair, Math.sin(angle) * 0.22, 1.9 + Math.cos(i * 1.7) * 0.04, -Math.cos(angle) * 0.2 - 0.02));
      }
    }

    // Pilosité
    const moustache = () => {
      for (const side of [-1, 1]) {
        const half = part(new THREE.BoxGeometry(0.1, 0.035, 0.04), hair, 0.045 * side, 1.795, 0.205);
        half.rotation.z = -0.3 * side;
        b.add(half);
      }
    };
    if (look.pilosite === 1) moustache();
    if (look.pilosite === 2) for (const side of [-1, 1]) b.add(part(new THREE.BoxGeometry(0.05, 0.17, 0.13), hair, 0.205 * side, 1.79, 0.04));
    if (look.pilosite === 3) {
      const beard = part(new THREE.ConeGeometry(0.17, 0.3, 7), hair, 0, 1.68, 0.1);
      beard.rotation.x = Math.PI + 0.25;
      b.add(beard);
      moustache();
    }

    // Chapeau
    switch (look.chapeau) {
      case 0: // Haut-de-forme
        b.add(
          part(new THREE.CylinderGeometry(0.33, 0.33, 0.03, 16), hatColor, 0, 2.02, 0),
          part(new THREE.CylinderGeometry(0.2, 0.19, 0.36, 16), hatColor, 0, 2.2, 0),
          part(new THREE.CylinderGeometry(0.205, 0.205, 0.06, 16), trim, 0, 2.07, 0),
        );
        break;
      case 1: { // Melon
        const dome = part(new THREE.SphereGeometry(0.225, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), hatColor, 0, 2.0, 0);
        dome.scale.y = 1.05;
        b.add(
          dome,
          part(new THREE.CylinderGeometry(0.3, 0.3, 0.025, 16), hatColor, 0, 2.01, 0),
          part(new THREE.CylinderGeometry(0.228, 0.228, 0.05, 16), fabric(0x1a1517), 0, 2.03, 0),
        );
        break;
      }
      case 2: { // Casque d'aviateur en cuir, oreillettes
        const helmet = part(new THREE.SphereGeometry(0.245, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hatColor, 0, 1.86, -0.01);
        helmet.rotation.x = -0.15;
        b.add(helmet);
        for (const side of [-1, 1]) b.add(part(new THREE.BoxGeometry(0.06, 0.2, 0.14), hatColor, 0.225 * side, 1.78, 0.0));
        break;
      }
      case 3: // Canotier de paille au ruban coloré
        b.add(
          part(new THREE.CylinderGeometry(0.34, 0.34, 0.025, 16), fabric(STRAW, 0.9), 0, 2.03, 0),
          part(new THREE.CylinderGeometry(0.21, 0.21, 0.14, 16), fabric(STRAW, 0.9), 0, 2.1, 0),
          part(new THREE.CylinderGeometry(0.215, 0.215, 0.05, 16), hatColor, 0, 2.07, 0),
        );
        break;
    }

    // Lunettes
    switch (look.lunettes) {
      case 0: { // D'aviateur, verres cyan, montées plus haut sur un casque
        const y = look.chapeau === 2 ? 2.02 : 1.9;
        const z = look.chapeau === 2 ? 0.14 : 0.17;
        for (const x of [-0.085, 0.085]) {
          const frame = part(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 10), trim, x, y, z);
          frame.rotation.x = Math.PI / 2 - (look.chapeau === 2 ? 0.5 : 0);
          b.add(frame, part(new THREE.CircleGeometry(0.055, 12), materials.cyanGlow, x, y + (look.chapeau === 2 ? 0.02 : 0), z + 0.036));
        }
        const strap = part(new THREE.TorusGeometry(0.228, 0.02, 4, 20), materials.darkIron, 0, y, 0);
        strap.rotation.x = Math.PI / 2;
        b.add(strap);
        break;
      }
      case 1: { // Monocle sur l'œil droit, avec sa chaînette
        b.add(
          part(new THREE.TorusGeometry(0.055, 0.012, 6, 14), trim, -0.075, 1.89, 0.215),
          part(new THREE.CircleGeometry(0.05, 12), glass(), -0.075, 1.89, 0.218),
          part(new THREE.BoxGeometry(0.008, 0.2, 0.008), trim, -0.11, 1.78, 0.2),
        );
        break;
      }
      case 2: { // Binocles rondes
        for (const x of [-0.08, 0.08]) {
          b.add(part(new THREE.TorusGeometry(0.048, 0.01, 6, 14), trim, x, 1.89, 0.215), part(new THREE.CircleGeometry(0.044, 12), glass(), x, 1.89, 0.217));
        }
        b.add(part(new THREE.BoxGeometry(0.07, 0.01, 0.01), trim, 0, 1.895, 0.22));
        break;
      }
    }
  }

  // --- Accessoires -------------------------------------------------------------

  private addAccessory(look: Look, trim: THREE.Material): void {
    const color = fabric(lookColor('couleurAccessoire', look));
    const b = this.body;
    switch (look.accessoire) {
      case 1: { // Écharpe nouée, un pan qui retombe
        const scarf = part(new THREE.TorusGeometry(0.19, 0.065, 6, 14), color, 0, 1.66, 0.02);
        scarf.rotation.x = Math.PI / 2;
        const tail = part(new THREE.BoxGeometry(0.1, 0.36, 0.04), color, 0.12, 1.47, 0.3);
        tail.rotation.set(-0.25, 0, 0.12);
        b.add(scarf, tail);
        break;
      }
      case 2: { // Sacoche de cuir en bandoulière
        for (const z of [0.36, -0.36]) {
          const strap = part(new THREE.BoxGeometry(0.06, 0.95, 0.025), fabric(LEATHER), 0, 1.3, z);
          strap.rotation.z = 0.62;
          b.add(strap);
        }
        b.add(
          part(new THREE.BoxGeometry(0.1, 0.24, 0.3), color, -0.42, 0.98, 0.02),
          part(new THREE.BoxGeometry(0.02, 0.05, 0.05), trim, -0.475, 1.02, 0.02),
        );
        break;
      }
      case 3: { // Petite chaudière portée dans le dos
        const tank = part(new THREE.CylinderGeometry(0.16, 0.16, 0.52, 10), materials.copper, 0, 1.32, -0.46);
        b.add(tank, part(new THREE.CylinderGeometry(0.04, 0.035, 0.32, 6), materials.darkIron, 0.08, 1.72, -0.46));
        for (const y of [1.14, 1.5]) {
          const band = part(new THREE.TorusGeometry(0.165, 0.02, 4, 12), trim, 0, y, -0.46);
          band.rotation.x = Math.PI / 2;
          b.add(band);
        }
        b.add(part(new THREE.CircleGeometry(0.05, 10).rotateY(Math.PI), materials.amberGlow, 0, 1.32, -0.625));
        break;
      }
    }
  }

  /** Bras droit mécanique : segments de métal, coude articulé, pince. */
  private mechanicalArm(trim: THREE.Material): THREE.Group {
    const arm = new THREE.Group();
    arm.add(
      part(new THREE.SphereGeometry(0.1, 8, 6), trim, 0, 0, 0),
      part(new THREE.CylinderGeometry(0.06, 0.05, 0.34, 8), materials.iron, 0, -0.19, 0),
      part(new THREE.SphereGeometry(0.075, 8, 6), trim, 0, -0.38, 0),
      part(new THREE.CylinderGeometry(0.05, 0.045, 0.32, 8), materials.iron, 0, -0.56, 0),
    );
    for (const side of [-1, 1]) {
      const finger = part(new THREE.BoxGeometry(0.03, 0.14, 0.04), trim, 0.035 * side, -0.78, 0);
      finger.rotation.z = 0.25 * side;
      arm.add(finger);
    }
    return arm;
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

  /** Libère les formes géométriques (les matériaux, partagés, restent en cache). */
  dispose(): void {
    this.object.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) (child as THREE.Mesh).geometry.dispose();
    });
  }
}
