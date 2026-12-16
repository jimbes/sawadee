import * as THREE from 'three';
import { mulberry32 } from '../world/sky';
import { enableShadows, materials, palette } from '../world/materials';

/**
 * Le Circuit des Docks : une piste de bois et de fer posée sur pilotis au-dessus du port.
 *
 * Le tracé est une courbe fermée (Catmull-Rom) passant par quelques points de contrôle.
 * On l'échantillonne à intervalles réguliers : chaque échantillon connaît sa position,
 * sa direction et sa distance depuis la ligne d'arrivée. Tout le reste (maillages,
 * collisions, progression, tours) s'appuie sur ces échantillons.
 */

/** Points de contrôle [x, y, z] : y est la hauteur du tablier. Le départ est au premier point. */
const CONTROL_POINTS: Array<[number, number, number]> = [
  [-40, 0, -75],
  [10, 0, -78],
  [55, 0, -72],
  [88, 0.5, -50],
  [98, 1.5, -10],
  [82, 3, 18],
  [62, 3.5, 32],
  [52, 4, 52],
  [50, 5, 74],
  [30, 6, 93],
  [-4, 5.5, 82],
  [-26, 4, 68],
  [-50, 1.5, 60],
  [-85, 0.5, 46],
  [-100, 0, 6],
  [-92, 0, -40],
  [-72, 0, -66],
];

/** Niveau de l'eau du port. */
export const WATER_LEVEL = -3;

const SAMPLE_SPACING = 0.75; // m
const HALF_WIDTH = 7.5; // m

export interface TrackSample {
  /** Centre de la piste, à la surface du tablier. */
  position: THREE.Vector3;
  /** Direction de course (normalisée). */
  tangent: THREE.Vector3;
  /** Vers la droite du pilote, à l'horizontale (normalisée). */
  right: THREE.Vector3;
  /** Distance depuis la ligne d'arrivée (m). */
  distance: number;
}

export type GateState = 'next' | 'passed' | 'idle';

export interface Gate {
  /** Échantillon où se trouve l'arche. */
  index: number;
  object: THREE.Group;
  setState(state: GateState): void;
}

export class Track {
  readonly samples: TrackSample[] = [];
  readonly length: number;
  readonly halfWidth = HALF_WIDTH;
  readonly object = new THREE.Group();
  /** Arches de pointage intermédiaires (la ligne d'arrivée n'en fait pas partie). */
  readonly checkpoints: Gate[] = [];
  /** Arche de la ligne de départ et d'arrivée (échantillon 0). */
  readonly finishGate: Gate;

  constructor() {
    const curve = new THREE.CatmullRomCurve3(
      CONTROL_POINTS.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
      true,
      'centripetal',
    );
    this.length = curve.getLength();
    const count = Math.round(this.length / SAMPLE_SPACING);
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < count; i++) {
      const u = i / count;
      const position = curve.getPointAt(u);
      const tangent = curve.getTangentAt(u).normalize();
      const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
      this.samples.push({ position, tangent, right, distance: u * this.length });
    }

    this.object.add(this.createDeck(), this.createBarriers(), this.createPillars());

    const start = createGate(HALF_WIDTH, true);
    this.placeGate(start, 0);
    this.object.add(start.object);
    this.finishGate = { ...start, index: 0 };
    for (const fraction of [1 / 3, 2 / 3]) {
      const index = Math.round(fraction * count);
      const gate = createGate(HALF_WIDTH, false);
      this.placeGate(gate, index);
      this.object.add(gate.object);
      this.checkpoints.push({ ...gate, index });
    }
  }

  get count(): number {
    return this.samples.length;
  }

  sample(index: number): TrackSample {
    const n = this.samples.length;
    return this.samples[((index % n) + n) % n];
  }

  /**
   * Échantillon le plus proche d'une position. On ne cherche qu'autour du dernier
   * échantillon connu : c'est rapide, et un véhicule ne peut pas « sauter » sur une
   * autre portion de piste qui passerait à proximité.
   */
  nearest(position: THREE.Vector3, hint: number, window = 60): number {
    let best = hint;
    let bestDistance = Infinity;
    for (let offset = -window; offset <= window; offset++) {
      const index = hint + offset;
      const d = this.sample(index).position.distanceToSquared(position);
      if (d < bestDistance) {
        bestDistance = d;
        best = index;
      }
    }
    const n = this.samples.length;
    return ((best % n) + n) % n;
  }

  /** Écart latéral (m) d'une position par rapport au centre de la piste : positif à droite. */
  lateral(position: THREE.Vector3, index: number): number {
    const s = this.sample(index);
    return (position.x - s.position.x) * s.right.x + (position.z - s.position.z) * s.right.z;
  }

  private placeGate(gate: Omit<Gate, 'index'>, index: number): void {
    const s = this.sample(index);
    gate.object.position.copy(s.position);
    gate.object.lookAt(s.position.x + s.tangent.x, s.position.y, s.position.z + s.tangent.z);
  }

  // -------------------------------------------------------------------------
  // Maillages
  // -------------------------------------------------------------------------

  /** Le tablier : une bande de planches qui suit le tracé, avec une tranche de 0,6 m. */
  private createDeck(): THREE.Mesh {
    const n = this.samples.length;
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const thickness = 0.6;

    // Pour chaque échantillon : bord gauche haut, bord droit haut, bord gauche bas, bord droit bas
    for (let i = 0; i <= n; i++) {
      const s = this.sample(i);
      const v = (i === n ? this.length : s.distance) / 6;
      for (const [side, drop] of [[-1, 0], [1, 0], [-1, thickness], [1, thickness]] as const) {
        positions.push(
          s.position.x + s.right.x * HALF_WIDTH * side,
          s.position.y - drop,
          s.position.z + s.right.z * HALF_WIDTH * side,
        );
        uvs.push(drop ? (side < 0 ? -0.05 : 1.05) : (side + 1) / 2, v);
      }
    }
    for (let i = 0; i < n; i++) {
      const a = i * 4;
      const b = (i + 1) * 4;
      // Dessus (normale vers le haut), puis tranches gauche et droite (vers l'extérieur)
      indices.push(a, a + 1, b, a + 1, b + 1, b);
      indices.push(a, b, a + 2, b, b + 2, a + 2);
      indices.push(a + 1, a + 3, b + 1, b + 1, a + 3, b + 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    // Ombrage par facette : le dessus et les tranches partagent leurs sommets
    geometry.computeVertexNormals();

    const deck = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map: plankTexture(), roughness: 0.85, flatShading: true }));
    deck.receiveShadow = true;
    deck.castShadow = true;
    return deck;
  }

  /** Garde-corps en cuivre de chaque côté, poteaux de fonte et lanternes ambrées. */
  private createBarriers(): THREE.Group {
    const group = new THREE.Group();
    const n = this.samples.length;
    const height = 0.9;
    const offset = HALF_WIDTH + 0.15;

    for (const side of [-1, 1]) {
      const positions: number[] = [];
      const indices: number[] = [];
      for (let i = 0; i <= n; i++) {
        const s = this.sample(i);
        const x = s.position.x + s.right.x * offset * side;
        const z = s.position.z + s.right.z * offset * side;
        positions.push(x, s.position.y, z, x, s.position.y + height, z);
      }
      for (let i = 0; i < n; i++) {
        const a = i * 2;
        const b = (i + 1) * 2;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const rail = new THREE.Mesh(
        geometry,
        new THREE.MeshStandardMaterial({ color: palette.copper, metalness: 0.75, roughness: 0.45, side: THREE.DoubleSide }),
      );
      rail.castShadow = true;
      group.add(rail);
    }

    // Poteaux tous les 6 m, une lanterne sur un poteau sur deux
    const step = Math.round(6 / SAMPLE_SPACING);
    const postCount = Math.floor(n / step) * 2;
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.22, 1.15, 0.22).translate(0, 0.575, 0), materials.iron, postCount);
    const lanterns = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.16), materials.amberGlow, postCount / 2);
    const dummy = new THREE.Object3D();
    let p = 0;
    let l = 0;
    for (let i = 0; i + step <= n; i += step) {
      const s = this.sample(i);
      for (const side of [-1, 1]) {
        dummy.position.set(
          s.position.x + s.right.x * offset * side,
          s.position.y,
          s.position.z + s.right.z * offset * side,
        );
        dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
        dummy.updateMatrix();
        posts.setMatrixAt(p++, dummy.matrix);
        if ((i / step) % 2 === 0 && l < lanterns.count) {
          dummy.position.y += 1.32;
          dummy.updateMatrix();
          lanterns.setMatrixAt(l++, dummy.matrix);
        }
      }
    }
    posts.count = p;
    lanterns.count = l;
    posts.castShadow = true;
    group.add(posts, lanterns);
    return group;
  }

  /** Pilotis de bois sous le tablier, jusqu'au fond de l'eau. */
  private createPillars(): THREE.InstancedMesh {
    const n = this.samples.length;
    const step = Math.round(12 / SAMPLE_SPACING);
    const pillars = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.35, 0.42, 1, 7).translate(0, 0.5, 0),
      new THREE.MeshStandardMaterial({ color: 0x3b271a, roughness: 0.9, flatShading: true }),
      Math.ceil(n / step) * 2,
    );
    const dummy = new THREE.Object3D();
    let k = 0;
    const bottom = WATER_LEVEL - 4;
    for (let i = 0; i < n; i += step) {
      const s = this.sample(i);
      for (const side of [-1, 1]) {
        dummy.position.set(
          s.position.x + s.right.x * (HALF_WIDTH - 0.6) * side,
          bottom,
          s.position.z + s.right.z * (HALF_WIDTH - 0.6) * side,
        );
        dummy.scale.set(1, s.position.y - 0.6 - bottom, 1);
        dummy.updateMatrix();
        pillars.setMatrixAt(k++, dummy.matrix);
      }
    }
    pillars.count = k;
    pillars.castShadow = true;
    return pillars;
  }
}

/** Planches transversales dessinées dans un canvas, avec une bande de laiton sur chaque bord. */
function plankTexture(): THREE.CanvasTexture {
  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d')!;
  const rng = mulberry32(11);
  const boards = 8;
  for (let b = 0; b < boards; b++) {
    const shade = 58 + rng() * 26;
    g.fillStyle = `rgb(${shade + 24}, ${shade + 6}, ${shade - 12})`;
    g.fillRect(0, (b * height) / boards, width, height / boards);
    g.fillStyle = 'rgba(20, 12, 8, 0.8)';
    g.fillRect(0, (b * height) / boards, width, 3);
    // Joints décalés d'une planche à l'autre
    const joint = rng() * width;
    g.fillRect(joint, (b * height) / boards, 3, height / boards);
  }
  // Bandes de laiton et pointillés ambrés près des bords
  for (const x of [18, width - 30]) {
    g.fillStyle = '#c9973f';
    g.fillRect(x, 0, 12, height);
  }
  g.fillStyle = 'rgba(255, 179, 71, 0.55)';
  for (let y = 0; y < height; y += 64) g.fillRect(width / 2 - 4, y + 8, 8, 32);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Damier noir et ivoire de la ligne d'arrivée. */
function checkerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 32;
  const g = canvas.getContext('2d')!;
  for (let x = 0; x < 16; x++) {
    for (let y = 0; y < 2; y++) {
      g.fillStyle = (x + y) % 2 ? '#1c1a1d' : '#f1e4c8';
      g.fillRect(x * 16, y * 16, 16, 16);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Une arche enjambant la piste : deux colonnes de fonte, une poutre de laiton et un
 * engrenage lumineux. Celle de l'arrivée porte une bannière à damier.
 */
function createGate(halfWidth: number, finishLine: boolean): Omit<Gate, 'index'> {
  const object = new THREE.Group();
  const span = halfWidth + 0.8;
  const height = finishLine ? 8 : 6.5;

  for (const side of [-1, 1]) {
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, height, 8), materials.iron);
    column.position.set(span * side, height / 2, 0);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), materials.brass);
    cap.position.set(span * side, height + 0.2, 0);
    object.add(column, cap);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(span * 2 + 1.2, 0.7, 0.8), materials.brass);
  beam.position.y = height;
  object.add(beam);

  const glow = materials.cyanGlow.clone();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.22, 8, 24), materials.brass);
  ring.position.set(0, height + 1.4, 0);
  const core = new THREE.Mesh(new THREE.CircleGeometry(1.1, 24), glow);
  core.position.copy(ring.position);
  const coreBack = core.clone();
  coreBack.rotation.y = Math.PI;
  object.add(ring, core, coreBack);

  if (finishLine) {
    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(span * 2, 1.1),
      new THREE.MeshStandardMaterial({ map: checkerTexture(), side: THREE.DoubleSide, roughness: 0.7 }),
    );
    banner.position.y = height - 0.95;
    object.add(banner);
    // Ligne au sol
    const line = new THREE.Mesh(
      new THREE.PlaneGeometry(halfWidth * 2, 1.2),
      new THREE.MeshStandardMaterial({ map: checkerTexture(), roughness: 0.8 }),
    );
    line.rotation.x = -Math.PI / 2;
    line.position.y = 0.03;
    object.add(line);
  }
  enableShadows(object, true, false);

  const colors: Record<GateState, { emissive: number; intensity: number }> = {
    next: { emissive: palette.cyan, intensity: 2.6 },
    passed: { emissive: palette.amber, intensity: 1.6 },
    idle: { emissive: 0x31545c, intensity: 0.6 },
  };
  return {
    object,
    setState(state) {
      glow.emissive.setHex(colors[state].emissive);
      glow.emissiveIntensity = colors[state].intensity;
    },
  };
}
