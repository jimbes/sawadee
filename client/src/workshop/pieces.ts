import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { materials, palette } from '../world/materials';
import { gearGeometry } from '../world/plaza';

/**
 * Le kit de construction de base : des pièces mécaniques qui s'emboîtent sur une grille
 * de cases d'un mètre. Chaque pièce occupe une case ; son origine est au centre du bas
 * de la case, et elle peut être tournée par quarts de tour autour de la verticale.
 *
 * Rôle « énergie » : une chaudière (source) alimente les machines qui la touchent, et de
 * proche en proche toutes les machines reliées (tuyaux, coudes, engrenages, lanternes).
 * Une machine alimentée fonctionne : les engrenages tournent, les lanternes s'allument.
 */

export type EnergyRole = 'source' | 'machine';

export interface PieceSection {
  /** Les morceaux d'une pièce sont regroupés par matériau pour un rendu en série. */
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  /** spin : tourne autour de z quand la pièce est alimentée ; lit / unlit : allumé ou éteint. */
  role?: 'spin' | 'lit' | 'unlit';
  /** Position du morceau dans la case (pour une pièce qui tourne : centre de rotation). */
  offset?: THREE.Vector3;
}

export interface PieceDef {
  id: string;
  name: string;
  family: 'Structure' | 'Machines' | 'Décor';
  sections: PieceSection[];
  energy?: EnergyRole;
}

// --- Textures dessinées une fois pour toutes -------------------------------------

function canvasTexture(draw: (ctx: CanvasRenderingContext2D, size: number) => void, size = 128): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d')!, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** Petite variation déterministe des teintes (même dessin à chaque chargement). */
function jitter(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

const brickTexture = canvasTexture((ctx, size) => {
  ctx.fillStyle = '#8a7c6c';
  ctx.fillRect(0, 0, size, size);
  const rows = 6;
  const h = size / rows;
  for (let row = 0; row < rows; row++) {
    const offset = row % 2 ? size / 4 : 0;
    for (let col = -1; col < 3; col++) {
      const shade = 0.82 + jitter(row * 7 + col) * 0.3;
      ctx.fillStyle = `rgb(${Math.round(139 * shade)}, ${Math.round(58 * shade)}, ${Math.round(42 * shade)})`;
      ctx.fillRect(col * (size / 2) + offset + 2, row * h + 2, size / 2 - 4, h - 4);
    }
  }
});

const plankTexture = canvasTexture((ctx, size) => {
  const planks = 4;
  const w = size / planks;
  for (let i = 0; i < planks; i++) {
    const shade = 0.85 + jitter(i + 3) * 0.3;
    ctx.fillStyle = `rgb(${Math.round(120 * shade)}, ${Math.round(78 * shade)}, ${Math.round(46 * shade)})`;
    ctx.fillRect(i * w, 0, w, size);
    ctx.fillStyle = 'rgba(40, 24, 14, 0.8)';
    ctx.fillRect(i * w, 0, 2, size);
    ctx.fillRect(i * w + w / 2, jitter(i) * size, 3, 3);
  }
});

const stoneTexture = canvasTexture((ctx, size) => {
  ctx.fillStyle = '#6d6158';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 70; i++) {
    const shade = 80 + Math.round(jitter(i) * 60);
    ctx.fillStyle = `rgba(${shade}, ${shade - 8}, ${shade - 16}, 0.35)`;
    ctx.fillRect(jitter(i + 100) * size, jitter(i + 200) * size, 6 + jitter(i + 300) * 14, 4 + jitter(i + 400) * 10);
  }
  ctx.strokeStyle = 'rgba(30, 24, 20, 0.6)';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
});

const textured = (map: THREE.Texture, roughness = 0.9) =>
  new THREE.MeshStandardMaterial({ map, roughness, flatShading: true });

const mat = {
  brick: textured(brickTexture),
  plank: textured(plankTexture, 0.8),
  stone: textured(stoneTexture, 0.95),
  roof: new THREE.MeshStandardMaterial({ color: palette.verdigris, metalness: 0.5, roughness: 0.55, flatShading: true }),
  glass: new THREE.MeshStandardMaterial({
    color: 0xbfe9ff, emissive: 0x2c6a7a, emissiveIntensity: 0.4, metalness: 0.2, roughness: 0.1,
    transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false,
  }),
  darkGlass: new THREE.MeshStandardMaterial({ color: 0x3a3430, roughness: 0.3, metalness: 0.3, flatShading: true }),
};

// --- Aides de géométrie ---------------------------------------------------------

const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cylinder = (rTop: number, rBottom: number, h: number, sides: number, x = 0, y = 0, z = 0) =>
  new THREE.CylinderGeometry(rTop, rBottom, h, sides).translate(x, y, z);
/** Cylindre couché le long de l'axe x (ou z). */
const tube = (radius: number, length: number, axis: 'x' | 'z', x = 0, y = 0, z = 0) => {
  const geometry = new THREE.CylinderGeometry(radius, radius, length, 10);
  if (axis === 'x') geometry.rotateZ(Math.PI / 2);
  else geometry.rotateX(Math.PI / 2);
  return geometry.translate(x, y, z);
};
/** Fusionne plusieurs formes en une seule (moins d'objets à dessiner). */
function merge(...geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const parts = geometries.map((g) => (g.index ? g.toNonIndexed() : g));
  parts.forEach((g) => {
    if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
  });
  return mergeGeometries(parts)!;
}

/** Pente de toit : haute à l'arrière (z = -0,5), basse à l'avant. */
function wedge(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.5, 0);
  shape.lineTo(0.5, 0);
  shape.lineTo(0.5, 1);
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false });
  // (u, v, w) de l'extrusion → (x = w - 0,5, y = v, z = -u)
  return geometry.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, -0.5, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 0, 1));
}

function stairs(): THREE.BufferGeometry {
  const steps = [];
  for (let i = 0; i < 4; i++) steps.push(box(1, (i + 1) * 0.25, 0.25, 0, ((i + 1) * 0.25) / 2, 0.375 - i * 0.25));
  return merge(...steps);
}

const flange = (axis: 'x' | 'z', at: number) =>
  axis === 'x' ? tube(0.16, 0.06, 'x', at, 0.5, 0) : tube(0.16, 0.06, 'z', 0, 0.5, at);

// --- Le catalogue ---------------------------------------------------------------

export const PIECES: PieceDef[] = [
  {
    id: 'briques',
    name: 'Mur de briques',
    family: 'Structure',
    sections: [{ geometry: box(1, 1, 1, 0, 0.5, 0), material: mat.brick }],
  },
  {
    id: 'pierre',
    name: 'Bloc de pierre',
    family: 'Structure',
    sections: [{ geometry: box(1, 1, 1, 0, 0.5, 0), material: mat.stone }],
  },
  {
    id: 'plancher',
    name: 'Plancher',
    family: 'Structure',
    sections: [{ geometry: box(1, 0.2, 1, 0, 0.9, 0), material: mat.plank }],
  },
  {
    id: 'poutre',
    name: 'Poutre de fonte',
    family: 'Structure',
    sections: [
      { geometry: cylinder(0.12, 0.12, 1, 8, 0, 0.5, 0), material: materials.iron },
      { geometry: merge(cylinder(0.17, 0.17, 0.08, 8, 0, 0.04, 0), cylinder(0.17, 0.17, 0.08, 8, 0, 0.96, 0)), material: materials.brass },
    ],
  },
  {
    id: 'escalier',
    name: 'Escalier',
    family: 'Structure',
    sections: [{ geometry: stairs(), material: mat.plank }],
  },
  {
    id: 'toit',
    name: 'Pente de toit',
    family: 'Structure',
    sections: [{ geometry: wedge(), material: mat.roof }],
  },
  {
    id: 'verriere',
    name: 'Verrière',
    family: 'Structure',
    sections: [
      { geometry: merge(box(1, 0.06, 0.06, 0, 0.03, 0), box(1, 0.06, 0.06, 0, 0.97, 0), box(0.06, 1, 0.06, -0.47, 0.5, 0), box(0.06, 1, 0.06, 0.47, 0.5, 0), box(0.04, 1, 0.04, 0, 0.5, 0)), material: materials.iron },
      { geometry: new THREE.PlaneGeometry(0.9, 0.9).translate(0, 0.5, 0), material: mat.glass },
    ],
  },
  {
    id: 'garde-corps',
    name: 'Garde-corps',
    family: 'Structure',
    sections: [
      {
        geometry: merge(
          cylinder(0.03, 0.03, 0.9, 6, -0.45, 0.45, -0.45), cylinder(0.03, 0.03, 0.9, 6, 0, 0.45, -0.45), cylinder(0.03, 0.03, 0.9, 6, 0.45, 0.45, -0.45),
          box(1, 0.05, 0.06, 0, 0.9, -0.45), box(1, 0.03, 0.03, 0, 0.5, -0.45),
        ),
        material: materials.brass,
      },
    ],
  },
  {
    id: 'chaudiere',
    name: 'Chaudière',
    family: 'Machines',
    energy: 'source',
    sections: [
      { geometry: cylinder(0.36, 0.38, 0.72, 12, 0, 0.46, 0), material: materials.copper },
      { geometry: merge(box(0.8, 0.1, 0.8, 0, 0.05, 0), cylinder(0.07, 0.06, 0.32, 8, 0.12, 0.98, -0.1)), material: materials.iron },
      { geometry: merge(new THREE.TorusGeometry(0.375, 0.03, 6, 16).rotateX(Math.PI / 2).translate(0, 0.25, 0), new THREE.TorusGeometry(0.365, 0.03, 6, 16).rotateX(Math.PI / 2).translate(0, 0.7, 0)), material: materials.brass },
      { geometry: new THREE.CircleGeometry(0.12, 12).translate(0, 0.42, 0.385), material: materials.amberGlow },
    ],
  },
  {
    id: 'tuyau',
    name: 'Tuyau',
    family: 'Machines',
    energy: 'machine',
    sections: [
      { geometry: tube(0.11, 1, 'x', 0, 0.5, 0), material: materials.copper },
      { geometry: merge(flange('x', -0.47), flange('x', 0.47)), material: materials.brass },
    ],
  },
  {
    id: 'coude',
    name: 'Tuyau coudé',
    family: 'Machines',
    energy: 'machine',
    sections: [
      { geometry: merge(tube(0.11, 0.5, 'x', -0.25, 0.5, 0), tube(0.11, 0.5, 'z', 0, 0.5, 0.25), new THREE.SphereGeometry(0.13, 10, 8).translate(0, 0.5, 0)), material: materials.copper },
      { geometry: merge(flange('x', -0.47), flange('z', 0.47)), material: materials.brass },
    ],
  },
  {
    id: 'engrenage',
    name: 'Engrenage',
    family: 'Machines',
    energy: 'machine',
    sections: [
      { geometry: merge(box(0.3, 0.1, 0.3, 0, 0.05, 0), box(0.1, 0.42, 0.1, 0, 0.27, -0.12)), material: materials.iron },
      { geometry: tube(0.05, 0.36, 'z', 0, 0.5, 0), material: materials.brass },
      { geometry: gearGeometry(0.44, 10, 0.1).translate(0, 0, -0.05), material: materials.brass, role: 'spin', offset: new THREE.Vector3(0, 0.5, 0) },
    ],
  },
  {
    id: 'lanterne',
    name: 'Lanterne',
    family: 'Machines',
    energy: 'machine',
    sections: [
      { geometry: merge(box(0.3, 0.06, 0.3, 0, 0.03, 0), cylinder(0.04, 0.05, 0.6, 6, 0, 0.33, 0)), material: materials.iron },
      { geometry: merge(new THREE.ConeGeometry(0.18, 0.14, 6).translate(0, 0.98, 0), cylinder(0.13, 0.13, 0.04, 6, 0, 0.64, 0)), material: materials.brass },
      { geometry: cylinder(0.11, 0.11, 0.24, 6, 0, 0.79, 0), material: materials.amberGlow, role: 'lit' },
      { geometry: cylinder(0.11, 0.11, 0.24, 6, 0, 0.79, 0), material: mat.darkGlass, role: 'unlit' },
    ],
  },
  {
    id: 'caisse',
    name: 'Caisse',
    family: 'Décor',
    sections: [
      { geometry: box(0.86, 0.86, 0.86, 0, 0.43, 0), material: mat.plank },
      {
        geometry: merge(
          ...[-0.44, 0.44].flatMap((a) => [
            box(0.92, 0.07, 0.07, 0, 0.03, a), box(0.92, 0.07, 0.07, 0, 0.83, a),
            box(0.07, 0.07, 0.92, a, 0.03, 0), box(0.07, 0.07, 0.92, a, 0.83, 0),
            box(0.07, 0.86, 0.07, a, 0.43, -0.44), box(0.07, 0.86, 0.07, a, 0.43, 0.44),
          ]),
        ),
        material: materials.wood,
      },
    ],
  },
];

export const PIECE_BY_ID = new Map(PIECES.map((piece) => [piece.id, piece]));

/** Une pièce posée : son type, sa case et son orientation (0 à 3 quarts de tour). */
export interface PlacedPiece {
  id: string;
  x: number;
  y: number;
  z: number;
  rot: number;
}

export const cellKey = (x: number, y: number, z: number) => `${x},${y},${z}`;
