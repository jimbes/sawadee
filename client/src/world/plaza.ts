import * as THREE from 'three';
import { enableShadows, materials, palette } from './materials';
import { mulberry32 } from './sky';

/** Obstacle circulaire vu de dessus : suffisant pour les collisions de la place. */
export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
}

export interface Portal {
  /** Identifiant de l'activité : « docks » (courses), « ile » (battle royale). */
  id: string;
  name: string;
  description: string;
  position: THREE.Vector3;
}

export interface Plaza {
  object: THREE.Group;
  colliders: CircleCollider[];
  portals: Portal[];
  /** Rayon praticable de la place. */
  radius: number;
  update(time: number, dt: number): void;
}

const PLAZA_RADIUS = 40;

export function createPlaza(): Plaza {
  const object = new THREE.Group();
  const colliders: CircleCollider[] = [];
  const portals: Portal[] = [];
  const updaters: Array<(time: number, dt: number) => void> = [];

  object.add(createGround());
  object.add(createBalustrade());

  const tower = createClockTower();
  object.add(tower.object);
  updaters.push(tower.update);
  colliders.push({ x: 0, z: 0, radius: 5.2 });

  // Réverbères au gaz en cercle
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const lamp = createLampPost(i % 2 === 0);
    lamp.position.set(Math.cos(angle) * 17, 0, Math.sin(angle) * 17);
    object.add(lamp);
    colliders.push({ x: lamp.position.x, z: lamp.position.z, radius: 0.45 });
  }

  // Portails vers les activités
  const portalDefs = [
    { id: 'docks', name: 'Circuit des Docks', description: 'Courses de glisseurs à vapeur', angle: -Math.PI / 2 - 0.55, colorA: 0x1b6f8a, colorB: palette.cyan },
    { id: 'ile', name: "L'Île Brumeuse", description: 'Battle royale', angle: -Math.PI / 2 + 0.55, colorA: 0x8a2d10, colorB: 0xff8a3d },
    { id: 'ateliers', name: 'Les Ateliers', description: 'Construire dans la ville haute', angle: Math.PI, colorA: 0x1f5a3c, colorB: 0x7dffb0 },
  ];
  for (const def of portalDefs) {
    const portal = createPortal(def.name.toUpperCase(), def.colorA, def.colorB);
    const position = new THREE.Vector3(Math.cos(def.angle) * 31, 0, Math.sin(def.angle) * 31);
    portal.object.position.copy(position);
    portal.object.lookAt(0, 0, 0);
    object.add(portal.object);
    updaters.push(portal.update);
    colliders.push({ x: position.x, z: position.z, radius: 3.9 });
    portals.push({ id: def.id, name: def.name, description: def.description, position });
  }

  const hologram = createHologram();
  hologram.object.position.set(0, 0, 8.5);
  object.add(hologram.object);
  updaters.push(hologram.update);
  colliders.push({ x: 0, z: 8.5, radius: 0.8 });

  const steam = createSteamVents([
    new THREE.Vector3(7, 0, -4),
    new THREE.Vector3(-7, 0, -4),
    new THREE.Vector3(0, 0, -8),
  ]);
  object.add(steam.object);
  updaters.push(steam.update);

  return {
    object,
    colliders,
    portals,
    radius: PLAZA_RADIUS - 1,
    update: (time, dt) => updaters.forEach((u) => u(time, dt)),
  };
}

// ---------------------------------------------------------------------------
// Sol et bordure
// ---------------------------------------------------------------------------

/** Pavés dessinés dans un <canvas> puis plaqués sur le sol comme une texture. */
function cobblestoneTexture(): THREE.CanvasTexture {
  const size = 512;
  const cells = 8;
  const cell = size / cells;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const rng = mulberry32(7);
  const shades = Array.from({ length: cells * cells }, () => 70 + rng() * 45);

  g.fillStyle = '#231c1a';
  g.fillRect(0, 0, size, size);
  for (let row = 0; row < cells; row++) {
    const offset = (row % 2) * cell * 0.5;
    for (let col = -1; col <= cells; col++) {
      const s = shades[row * cells + ((col + cells) % cells)];
      g.fillStyle = `rgb(${s + 8}, ${s - 2}, ${s - 14})`;
      g.beginPath();
      g.roundRect(col * cell + offset + 3, row * cell + 3, cell - 6, cell - 6, 10);
      g.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(24, 24);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function createGround(): THREE.Group {
  const group = new THREE.Group();

  const plaza = new THREE.Mesh(
    new THREE.CircleGeometry(PLAZA_RADIUS, 72),
    new THREE.MeshStandardMaterial({ map: cobblestoneTexture(), roughness: 0.9 }),
  );
  plaza.rotation.x = -Math.PI / 2;
  plaza.receiveShadow = true;
  group.add(plaza);

  // Motif de rose des vents en laiton incrusté autour de la tour
  const inlay = new THREE.Mesh(new THREE.RingGeometry(10.5, 11, 72), materials.brass);
  inlay.rotation.x = -Math.PI / 2;
  inlay.position.y = 0.01;
  group.add(inlay);
  for (let i = 0; i < 8; i++) {
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 4.6), materials.brass);
    ray.rotation.x = -Math.PI / 2;
    ray.rotation.z = (i / 8) * Math.PI * 2;
    const a = (i / 8) * Math.PI * 2;
    ray.position.set(Math.sin(a) * -8, 0.01, Math.cos(a) * -8);
    group.add(ray);
  }

  const border = new THREE.Mesh(new THREE.RingGeometry(PLAZA_RADIUS, PLAZA_RADIUS + 2.5, 72), materials.stone);
  border.rotation.x = -Math.PI / 2;
  border.position.y = 0.005;
  border.receiveShadow = true;
  group.add(border);

  const outside = new THREE.Mesh(
    new THREE.CircleGeometry(500, 48),
    new THREE.MeshStandardMaterial({ color: 0x241a17, roughness: 1 }),
  );
  outside.rotation.x = -Math.PI / 2;
  outside.position.y = -0.05;
  outside.receiveShadow = true;
  group.add(outside);

  return group;
}

function createBalustrade(): THREE.Group {
  const group = new THREE.Group();
  const r = PLAZA_RADIUS + 0.6;

  for (const y of [0.55, 1.05]) {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(r, y > 1 ? 0.09 : 0.05, 6, 120), materials.brass);
    rail.rotation.x = Math.PI / 2;
    rail.position.y = y;
    group.add(rail);
  }

  const postCount = 72;
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.1, 1.1, 6), materials.iron, postCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < postCount; i++) {
    const a = (i / postCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * r, 0.55, Math.sin(a) * r);
    dummy.updateMatrix();
    posts.setMatrixAt(i, dummy.matrix);
  }
  posts.castShadow = true;
  group.add(posts);
  return group;
}

// ---------------------------------------------------------------------------
// Tour de l'horloge
// ---------------------------------------------------------------------------

/** Engrenage : un profil 2D (dents + trou central) extrudé en volume. */
export function gearGeometry(radius: number, teeth: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const inner = radius * 0.85;
  const steps = teeth * 4;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = i % 4 < 2 ? radius : inner;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, radius * 0.3, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
}

function createClockTower(): { object: THREE.Group; update: (t: number, dt: number) => void } {
  const tower = new THREE.Group();

  const base = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.9, 3, 8), materials.stone);
  base.position.y = 1.5;
  tower.add(base);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.1, 12, 8), materials.iron);
  shaft.position.y = 9;
  tower.add(shaft);

  for (const y of [3.3, 7, 11, 14.6]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(3.15 - (y - 3) * 0.04, 3.2 - (y - 3) * 0.04, 0.35, 8), materials.brass);
    band.position.y = y;
    tower.add(band);
  }

  // Engrenages apparents sur le fût
  const gears: Array<{ mesh: THREE.Mesh; speed: number }> = [];
  const gearDefs = [
    { angle: 0.4, y: 6, r: 1.5, teeth: 14, speed: 0.6 },
    { angle: 0.4, y: 8.4, r: 1.0, teeth: 10, speed: -0.9 },
    { angle: 2.6, y: 7.5, r: 1.8, teeth: 16, speed: -0.4 },
    { angle: 4.4, y: 5.8, r: 1.2, teeth: 12, speed: 0.75 },
    { angle: 4.4, y: 8.2, r: 0.9, teeth: 9, speed: -1.0 },
  ];
  for (const def of gearDefs) {
    const mesh = new THREE.Mesh(gearGeometry(def.r, def.teeth, 0.25), def.r > 1.4 ? materials.brass : materials.copper);
    const holder = new THREE.Group();
    holder.rotation.y = def.angle;
    mesh.position.set(0, def.y, 2.8);
    holder.add(mesh);
    tower.add(holder);
    gears.push({ mesh, speed: def.speed });
  }

  // Chambre de l'horloge, quatre cadrans qui donnent l'heure réelle
  const chamber = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5, 5.6), materials.wood);
  chamber.position.y = 17.5;
  tower.add(chamber);

  const hands: Array<{ hour: THREE.Object3D; minute: THREE.Object3D }> = [];
  const handGeometry = (length: number, width: number) =>
    new THREE.BoxGeometry(width, length, 0.06).translate(0, length / 2 - 0.15, 0);
  for (let i = 0; i < 4; i++) {
    const face = new THREE.Group();
    face.rotation.y = (i * Math.PI) / 2;
    const dial = new THREE.Mesh(new THREE.CircleGeometry(2.1, 48), materials.amberGlow);
    dial.position.z = 2.82;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.14, 8, 48), materials.brass);
    rim.position.z = 2.85;
    const hour = new THREE.Mesh(handGeometry(1.2, 0.16), materials.darkIron);
    const minute = new THREE.Mesh(handGeometry(1.8, 0.1), materials.darkIron);
    hour.position.z = 2.88;
    minute.position.z = 2.92;
    face.position.y = 17.5;
    face.add(dial, rim, hour, minute);
    tower.add(face);
    hands.push({ hour, minute });
  }

  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 5, 8), materials.verdigris);
  roof.position.y = 22.5;
  roof.rotation.y = Math.PI / 8;
  tower.add(roof);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.25, 4, 6), materials.brass);
  spire.position.y = 26.5;
  tower.add(spire);

  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 1), materials.cyanGlow);
  orb.position.y = 25.4;
  tower.add(orb);
  const orbLight = new THREE.PointLight(palette.cyan, 60, 30, 2);
  orbLight.position.y = 25.4;
  tower.add(orbLight);

  enableShadows(tower);

  return {
    object: tower,
    update: (time, dt) => {
      for (const gear of gears) gear.mesh.rotation.z += gear.speed * dt;
      const now = new Date();
      const minutes = now.getMinutes() + now.getSeconds() / 60;
      const hoursFraction = ((now.getHours() % 12) + minutes / 60) / 12;
      for (const h of hands) {
        h.minute.rotation.z = -(minutes / 60) * Math.PI * 2;
        h.hour.rotation.z = -hoursFraction * Math.PI * 2;
      }
      orb.rotation.y = time * 0.8;
      orbLight.intensity = 55 + Math.sin(time * 2.3) * 10;
    },
  };
}

// ---------------------------------------------------------------------------
// Réverbères
// ---------------------------------------------------------------------------

function createLampPost(withLight: boolean): THREE.Group {
  const lamp = new THREE.Group();

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 0.6, 8), materials.iron);
  foot.position.y = 0.3;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4, 8), materials.iron);
  pole.position.y = 2.6;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.15, 8), materials.brass);
  collar.position.y = 4.55;
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.7, 6), materials.amberGlow);
  glass.position.y = 5;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.45, 6), materials.copper);
  cap.position.y = 5.55;
  lamp.add(foot, pole, collar, glass, cap);
  enableShadows(lamp, true, false);
  glass.castShadow = false;

  if (withLight) {
    const light = new THREE.PointLight(palette.amber, 25, 16, 2);
    light.position.y = 5;
    lamp.add(light);
  }
  return lamp;
}

// ---------------------------------------------------------------------------
// Portails
// ---------------------------------------------------------------------------

function textSprite(title: string, subtitle: string, color: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const g = canvas.getContext('2d')!;
  g.textAlign = 'center';
  g.shadowColor = color;
  g.shadowBlur = 24;
  g.fillStyle = color;
  g.font = 'bold 72px Georgia, serif';
  g.fillText(title, 512, 120);
  g.font = 'italic 52px Georgia, serif';
  g.fillStyle = '#f3e3c3';
  g.fillText(subtitle, 512, 200);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(13, 3.25, 1);
  return sprite;
}

function createPortal(
  label: string,
  colorA: number,
  colorB: number,
): { object: THREE.Group; update: (t: number, dt: number) => void } {
  const portal = new THREE.Group();

  const platform = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.9, 0.4, 12), materials.stone);
  platform.position.y = 0.2;
  portal.add(platform);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(3, 0.32, 10, 48), materials.brass);
  ring.position.y = 3.8;
  portal.add(ring);

  const outerGear = new THREE.Mesh(gearGeometry(3.7, 32, 0.2), materials.copper);
  outerGear.position.set(0, 3.8, -0.4);
  portal.add(outerGear);

  for (const x of [-3.4, 3.4]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 4.2, 8), materials.iron);
    pillar.position.set(x, 2.3, 0);
    portal.add(pillar);
  }

  // Le « voile » du portail : un tourbillon animé calculé dans un shader
  const veilMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      void main() {
        vec2 p = vUv - 0.5;
        float r = length(p) * 2.0;
        float a = atan(p.y, p.x);
        float swirl = sin(a * 5.0 + r * 12.0 - uTime * 3.0) * 0.5 + 0.5;
        float rings = sin(r * 28.0 - uTime * 5.0) * 0.5 + 0.5;
        vec3 color = mix(uColorA, uColorB, swirl * 0.7 + rings * 0.3);
        color += uColorB * pow(1.0 - r, 3.0) * 1.5;
        float alpha = smoothstep(1.0, 0.88, r) * (0.45 + 0.55 * swirl);
        gl_FragColor = vec4(color * alpha, alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  const veil = new THREE.Mesh(new THREE.CircleGeometry(2.75, 64), veilMaterial);
  veil.position.y = 3.8;
  portal.add(veil);

  const glow = new THREE.PointLight(colorB, 30, 12, 2);
  glow.position.set(0, 3.8, 1.5);
  portal.add(glow);

  const sign = textSprite(label, 'bientôt', '#' + new THREE.Color(colorB).getHexString());
  sign.position.y = 9.2;
  portal.add(sign);

  enableShadows(portal);
  veil.castShadow = false;
  veil.receiveShadow = false;

  return {
    object: portal,
    update: (time, dt) => {
      veilMaterial.uniforms.uTime.value = time;
      outerGear.rotation.z -= dt * 0.25;
      sign.position.y = 9.2 + Math.sin(time * 1.5) * 0.15;
    },
  };
}

// ---------------------------------------------------------------------------
// Hologramme d'accueil
// ---------------------------------------------------------------------------

function createHologram(): { object: THREE.Group; update: (t: number, dt: number) => void } {
  const group = new THREE.Group();

  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 1, 8), materials.brass);
  pedestal.position.y = 0.5;
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.1, 16), materials.cyanGlow);
  lens.position.y = 1.05;
  group.add(pedestal, lens);
  enableShadows(pedestal);

  // Texte + lignes de balayage, comme un vieux projecteur
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const g = canvas.getContext('2d')!;
  g.textAlign = 'center';
  g.shadowColor = '#6fe6ff';
  g.shadowBlur = 30;
  g.fillStyle = '#bff4ff';
  g.font = 'bold 150px Georgia, serif';
  g.fillText('SAWADEE', 512, 220);
  g.font = 'italic 64px Georgia, serif';
  g.fillText('Bienvenue, voyageur', 512, 340);
  g.shadowBlur = 0;
  g.fillStyle = 'rgba(0, 0, 0, 0.35)';
  for (let y = 0; y < 512; y += 6) g.fillRect(0, y, 1024, 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(6, 3), material);
  screen.position.y = 3;
  group.add(screen);

  // Faisceau du projecteur
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(2.6, 2, 4, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x2a8fa8,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
  );
  beam.position.y = 1.95;
  beam.rotation.y = Math.PI / 4;
  beam.rotation.x = Math.PI;
  beam.scale.set(1, 1, 0.25);
  group.add(beam);

  return {
    object: group,
    update: (time) => {
      // Grésillement : opacité instable et petits décalages ponctuels
      const glitch = Math.sin(time * 37) > 0.97 ? 0.4 : 1;
      material.opacity = (0.8 + Math.sin(time * 13) * 0.08) * glitch;
      screen.position.x = glitch < 1 ? (Math.random() - 0.5) * 0.15 : 0;
      screen.position.y = 3 + Math.sin(time * 1.2) * 0.08;
    },
  };
}

// ---------------------------------------------------------------------------
// Bouches de vapeur
// ---------------------------------------------------------------------------

function softDotTexture(): THREE.CanvasTexture {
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

function createSteamVents(vents: THREE.Vector3[]): { object: THREE.Group; update: (t: number, dt: number) => void } {
  const group = new THREE.Group();
  for (const vent of vents) {
    const grate = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.9, 0.12, 12), materials.darkIron);
    grate.position.copy(vent).setY(0.06);
    grate.receiveShadow = true;
    group.add(grate);
  }

  const perVent = 50;
  const count = perVent * vents.length;
  const positions = new Float32Array(count * 3);
  const ages = new Float32Array(count);
  const lifetimes = new Float32Array(count);
  const drift = new Float32Array(count * 2);

  const respawn = (i: number) => {
    const vent = vents[Math.floor(i / perVent)];
    positions[i * 3] = vent.x + (Math.random() - 0.5) * 0.8;
    positions[i * 3 + 1] = 0.2;
    positions[i * 3 + 2] = vent.z + (Math.random() - 0.5) * 0.8;
    lifetimes[i] = 2.5 + Math.random() * 2;
    drift[i * 2] = (Math.random() - 0.5) * 0.6;
    drift[i * 2 + 1] = (Math.random() - 0.5) * 0.6;
  };
  for (let i = 0; i < count; i++) {
    respawn(i);
    ages[i] = Math.random() * lifetimes[i]; // pour ne pas tout émettre en même temps
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const points = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      map: softDotTexture(),
      color: 0xe8dccd,
      size: 1.6,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    }),
  );
  points.frustumCulled = false;
  group.add(points);

  return {
    object: group,
    update: (_time, dt) => {
      for (let i = 0; i < count; i++) {
        ages[i] += dt;
        if (ages[i] > lifetimes[i]) {
          ages[i] = 0;
          respawn(i);
          continue;
        }
        positions[i * 3] += drift[i * 2] * dt;
        positions[i * 3 + 1] += (1.6 + ages[i] * 0.4) * dt;
        positions[i * 3 + 2] += drift[i * 2 + 1] * dt;
      }
      geometry.attributes.position.needsUpdate = true;
    },
  };
}
