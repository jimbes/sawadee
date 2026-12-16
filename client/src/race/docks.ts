import * as THREE from 'three';
import { mulberry32 } from '../world/sky';
import { enableShadows, materials, palette } from '../world/materials';
import { WATER_LEVEL } from './track';

/**
 * Le décor du port autour du circuit : un bassin bordé de quais circulaires,
 * des entrepôts, des grues, des bouées et un phare au centre.
 */
export interface Docks {
  object: THREE.Group;
  update(time: number, dt: number): void;
}

const QUAY_INNER = 112;
const QUAY_OUTER = 150;
const QUAY_TOP = -0.5;

export function createDocks(): Docks {
  const object = new THREE.Group();
  const updaters: Array<(time: number, dt: number) => void> = [];
  const rng = mulberry32(23);

  object.add(createWater());
  object.add(createQuay());
  object.add(createWarehouses(rng));

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + 0.4;
    const crane = createCrane(0.6 + rng() * 0.8);
    crane.position.set(Math.cos(angle) * (QUAY_INNER + 6), QUAY_TOP, Math.sin(angle) * (QUAY_INNER + 6));
    crane.lookAt(0, QUAY_TOP, 0);
    object.add(crane);
  }

  const buoys = createBuoys(rng);
  object.add(buoys.object);
  updaters.push(buoys.update);

  const lighthouse = createLighthouse();
  object.add(lighthouse.object);
  updaters.push(lighthouse.update);

  return { object, update: (time, dt) => updaters.forEach((u) => u(time, dt)) };
}

function createWater(): THREE.Mesh {
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(QUAY_INNER + 2, 64),
    new THREE.MeshStandardMaterial({ color: 0x173538, metalness: 0.35, roughness: 0.18 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = WATER_LEVEL;
  water.receiveShadow = true;
  return water;
}

/** Quai de pierre en anneau autour du bassin, avec un mur qui plonge dans l'eau. */
function createQuay(): THREE.Group {
  const group = new THREE.Group();
  const top = new THREE.Mesh(new THREE.RingGeometry(QUAY_INNER, QUAY_OUTER, 72, 1), materials.stone);
  top.rotation.x = -Math.PI / 2;
  top.position.y = QUAY_TOP;
  top.receiveShadow = true;
  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(QUAY_INNER, QUAY_INNER, QUAY_TOP - WATER_LEVEL + 1, 72, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x4d443d, roughness: 0.95, flatShading: true, side: THREE.BackSide }),
  );
  wall.position.y = (QUAY_TOP + WATER_LEVEL - 1) / 2;
  // Bordure de laiton au ras du quai
  const edge = new THREE.Mesh(new THREE.TorusGeometry(QUAY_INNER, 0.15, 4, 96), materials.brass);
  edge.rotation.x = Math.PI / 2;
  edge.position.y = QUAY_TOP + 0.1;
  group.add(top, wall, edge);
  return group;
}

/** Entrepôts de brique sur le quai : une seule « InstancedMesh » pour tous. */
function createWarehouses(rng: () => number): THREE.Group {
  const group = new THREE.Group();
  const count = 34;
  const halls = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    new THREE.MeshStandardMaterial({ color: 0x6a3a2a, roughness: 0.9, flatShading: true }),
    count,
  );
  const roofs = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.5, 0.5, 1, 3, 1).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).translate(0, 0.25, 0),
    new THREE.MeshStandardMaterial({ color: 0x2e3a36, roughness: 0.7, metalness: 0.3, flatShading: true }),
    count,
  );
  const doors = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffb860 }), count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + rng() * 0.05;
    const radius = QUAY_INNER + 16 + rng() * 10;
    const width = 10 + rng() * 6;
    const depth = 12 + rng() * 6;
    const height = 6 + rng() * 6;
    dummy.position.set(Math.cos(angle) * radius, QUAY_TOP, Math.sin(angle) * radius);
    dummy.lookAt(0, QUAY_TOP, 0);
    dummy.scale.set(width, height, depth);
    dummy.updateMatrix();
    halls.setMatrixAt(i, dummy.matrix);

    dummy.position.y = QUAY_TOP + height;
    dummy.scale.set(width * 1.08, height * 0.5, depth * 1.08);
    dummy.updateMatrix();
    roofs.setMatrixAt(i, dummy.matrix);

    // Grande porte éclairée sur la façade qui regarde le bassin
    dummy.scale.set(width * 0.45, height * 0.55, 1);
    dummy.position.set(Math.cos(angle) * radius, QUAY_TOP + height * 0.275, Math.sin(angle) * radius);
    dummy.translateZ(depth / 2 + 0.05);
    dummy.updateMatrix();
    doors.setMatrixAt(i, dummy.matrix);
  }
  halls.castShadow = roofs.castShadow = true;
  halls.receiveShadow = true;
  group.add(halls, roofs, doors);
  return group;
}

/** Grue de quai : un portique de fonte et une flèche tendue au-dessus de l'eau. */
function createCrane(boomAngle: number): THREE.Group {
  const crane = new THREE.Group();
  const rust = new THREE.MeshStandardMaterial({ color: 0x7a3f22, metalness: 0.5, roughness: 0.7, flatShading: true });
  const height = 16;
  for (const [x, z] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.6, height, 0.6), rust);
    leg.position.set(x, height / 2, z);
    crane.add(leg);
  }
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(6.5, 3, 6.5), materials.iron);
  cabin.position.y = height + 1.5;
  const window = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.2), materials.amberGlow);
  window.position.set(0, height + 2, 3.26);
  crane.add(cabin, window);

  // La flèche part vers le bassin (+z local, car la grue regarde le centre)
  const boom = new THREE.Group();
  boom.position.set(0, height + 3, 0);
  boom.rotation.x = -boomAngle * 0.35;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 26).translate(0, 0, 13), rust);
  const counter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 3), materials.darkIron);
  counter.position.z = -3;
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), materials.amberGlow);
  lamp.position.set(0, 0.7, 25.5);
  boom.add(arm, counter, lamp);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 9, 4).translate(0, -4.5, 0), materials.darkIron);
  cable.position.z = 22;
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.1, 6, 10, Math.PI * 1.4), materials.brass);
  hook.position.set(0, -9.2, 22);
  boom.add(cable, hook);
  crane.add(boom);
  enableShadows(crane, true, false);
  return crane;
}

/** Bouées rouges qui dansent sur l'eau, une lanterne qui clignote sur chacune. */
function createBuoys(rng: () => number): { object: THREE.Group; update: (time: number, dt: number) => void } {
  const object = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0x9a2a1e, roughness: 0.6, flatShading: true });
  const spots: Array<[number, number]> = [
    [0, -45], [-40, -20], [35, -35], [70, 0], [-60, 20], [10, 30], [-15, 105], [80, 75], [-90, -70], [75, -85], [-45, 85], [0, 60],
  ];
  const buoys = spots.map(([x, z]) => {
    const buoy = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 1.6, 8), red);
    body.position.y = 0.3;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.25, 8), materials.brass);
    band.position.y = 0.6;
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), materials.amberGlow.clone());
    light.position.y = 1.35;
    buoy.add(body, band, light);
    buoy.position.set(x, WATER_LEVEL, z);
    object.add(buoy);
    return { buoy, light: light.material as THREE.MeshStandardMaterial, phase: rng() * Math.PI * 2 };
  });
  return {
    object,
    update(time) {
      for (const { buoy, light, phase } of buoys) {
        buoy.position.y = WATER_LEVEL + Math.sin(time * 1.3 + phase) * 0.15;
        buoy.rotation.z = Math.sin(time * 0.9 + phase) * 0.08;
        light.emissiveIntensity = Math.sin(time * 2 + phase) > 0.6 ? 3 : 0.4;
      }
    },
  };
}

/** Phare au centre du bassin, dont le faisceau tourne lentement. */
function createLighthouse(): { object: THREE.Group; update: (time: number, dt: number) => void } {
  const object = new THREE.Group();
  object.position.set(18, WATER_LEVEL, -8);
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(7, 0), materials.stone);
  rock.scale.set(1, 0.45, 1);
  const tower = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 3.2, 24, 10),
    new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.8, flatShading: true }),
  );
  tower.position.y = 13;
  const bands = [6, 12, 18].map((y) => {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(3.05 - y * 0.035, 3.1 - y * 0.035, 1.6, 10), new THREE.MeshStandardMaterial({ color: 0x9a2a1e, roughness: 0.8, flatShading: true }));
    band.position.y = y;
    return band;
  });
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.5, 12), materials.iron);
  gallery.position.y = 25.2;
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 2.4, 10), materials.amberGlow);
  lamp.position.y = 26.7;
  const dome = new THREE.Mesh(new THREE.ConeGeometry(2.1, 2, 10), materials.copper);
  dome.position.y = 28.9;
  object.add(rock, tower, ...bands, gallery, lamp, dome);
  enableShadows(object, true, true);

  // Faisceau : un cône translucide additif qui tourne
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(6, 60, 16, 1, true).translate(0, -30, 0).rotateZ(Math.PI / 2),
    new THREE.MeshBasicMaterial({
      color: palette.amber,
      transparent: true,
      opacity: 0.07,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  const pivot = new THREE.Group();
  pivot.position.y = 26.7;
  pivot.add(beam);
  object.add(pivot);
  return {
    object,
    update(_time, dt) {
      pivot.rotation.y += dt * 0.5;
    },
  };
}
