import * as THREE from 'three';

/**
 * Ciel de crépuscule permanent : un grand dôme dont la couleur est calculée
 * dans un shader (petit programme exécuté par la carte graphique pour chaque pixel).
 * Dégradé violet en haut, ambre à l'horizon, plus le halo du soleil couchant.
 */
export function createSky(sunDirection: THREE.Vector3): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, // on voit l'intérieur de la sphère
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x1d1533) },
      horizonColor: { value: new THREE.Color(0xd9824c) },
      bottomColor: { value: new THREE.Color(0x3a2620) },
      sunColor: { value: new THREE.Color(0xffc477) },
      sunDirection: { value: sunDirection.clone().normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      uniform vec3 sunColor;
      uniform vec3 sunDirection;
      varying vec3 vDirection;

      void main() {
        float h = vDirection.y;
        vec3 color = h > 0.0
          ? mix(horizonColor, topColor, pow(h, 0.5))
          : mix(horizonColor, bottomColor, pow(-h, 0.35));
        float sun = max(dot(vDirection, sunDirection), 0.0);
        color += sunColor * (pow(sun, 900.0) * 3.0 + pow(sun, 10.0) * 0.45);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const sky = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 16), material);
  sky.renderOrder = -1;
  return sky;
}

/**
 * Silhouette de la ville haute autour de la place : des centaines de tours
 * dessinées en une seule fois grâce à l'« instanciation » (InstancedMesh),
 * beaucoup plus rapide que des centaines d'objets séparés.
 */
export function createSkyline(): THREE.Group {
  const group = new THREE.Group();
  const rng = mulberry32(42);

  const towerCount = 150;
  const towers = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    new THREE.MeshStandardMaterial({ color: 0x241c20, roughness: 0.9, flatShading: true }),
    towerCount,
  );

  const windowsPerTower = 14;
  const windows = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.9, 1.3),
    new THREE.MeshBasicMaterial({ color: 0xffb860 }),
    towerCount * windowsPerTower,
  );

  const chimneys = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.5, 0.7, 1, 6).translate(0, 0.5, 0),
    new THREE.MeshStandardMaterial({ color: 0x3a2520, roughness: 0.9, flatShading: true }),
    towerCount,
  );

  const dummy = new THREE.Object3D();
  const local = new THREE.Matrix4();
  const towerMatrix = new THREE.Matrix4();
  let windowIndex = 0;

  for (let i = 0; i < towerCount; i++) {
    const angle = rng() * Math.PI * 2;
    const radius = 130 + rng() * 140;
    const width = 8 + rng() * 14;
    const depth = 8 + rng() * 14;
    const height = 18 + rng() * rng() * 90;

    dummy.position.set(Math.cos(angle) * radius, -2, Math.sin(angle) * radius);
    dummy.scale.set(width, height, depth);
    dummy.lookAt(0, -2, 0); // la façade (+z local) regarde la place
    dummy.updateMatrix();
    towers.setMatrixAt(i, dummy.matrix);

    // Cheminée sur le toit
    dummy.scale.set(1.5, 6 + rng() * 10, 1.5);
    dummy.position.y = -2 + height;
    dummy.updateMatrix();
    chimneys.setMatrixAt(i, dummy.matrix);

    // Fenêtres éclairées sur la façade, dans le repère de la tour
    dummy.scale.set(1, 1, 1);
    dummy.position.set(Math.cos(angle) * radius, -2, Math.sin(angle) * radius);
    dummy.updateMatrix();
    towerMatrix.copy(dummy.matrix);
    for (let w = 0; w < windowsPerTower; w++) {
      const x = (rng() - 0.5) * (width - 2);
      const y = 3 + rng() * (height - 5);
      local.makeTranslation(x, y, depth / 2 + 0.05);
      windows.setMatrixAt(windowIndex++, towerMatrix.clone().multiply(local));
    }
  }

  group.add(towers, windows, chimneys);
  return group;
}

/** Un dirigeable qui tourne lentement au-dessus de la ville. */
export class Airship {
  readonly object = new THREE.Group();
  private readonly propeller: THREE.Object3D;
  private angle: number;

  constructor(
    private readonly radius: number,
    private readonly altitude: number,
    private readonly speed: number,
    startAngle: number,
    envelopeColor: number,
  ) {
    this.angle = startAngle;
    const ship = new THREE.Group();
    const fabric = new THREE.MeshStandardMaterial({ color: envelopeColor, roughness: 0.85, flatShading: true });
    const brass = new THREE.MeshStandardMaterial({ color: 0xc9973f, metalness: 0.8, roughness: 0.4, flatShading: true });
    const wood = new THREE.MeshStandardMaterial({ color: 0x4a2f1d, roughness: 0.8, flatShading: true });

    const envelope = new THREE.Mesh(new THREE.SphereGeometry(4, 14, 10), fabric);
    envelope.scale.set(1, 1, 3);
    ship.add(envelope);

    for (const z of [-7, -2.5, 2.5, 7]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 6, 20), brass);
      const r = 4 * Math.sqrt(Math.max(0, 1 - (z / 12) ** 2));
      ring.scale.setScalar(r * 1.02);
      ring.position.z = z;
      ship.add(ring);
    }

    const gondola = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 6), wood);
    gondola.position.y = -5;
    ship.add(gondola);
    const windowStrip = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.35, 5),
      new THREE.MeshBasicMaterial({ color: 0xffc070 }),
    );
    windowStrip.position.y = -4.8;
    ship.add(windowStrip);

    for (const [x, y] of [[0, 3.5], [3.5, 0], [-3.5, 0]] as const) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(x === 0 ? 0.2 : 3, x === 0 ? 3 : 0.2, 3), fabric);
      fin.position.set(x, y, -11);
      ship.add(fin);
    }

    this.propeller = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.4, 0.1), brass);
      blade.position.y = 1.2;
      const holder = new THREE.Group();
      holder.rotation.z = (i * Math.PI * 2) / 3;
      holder.add(blade);
      this.propeller.add(holder);
    }
    this.propeller.position.z = -12.5;
    ship.add(this.propeller);

    this.object.add(ship);
  }

  update(dt: number): void {
    this.angle += (this.speed * dt) / this.radius;
    const x = Math.cos(this.angle) * this.radius;
    const z = Math.sin(this.angle) * this.radius;
    this.object.position.set(x, this.altitude + Math.sin(this.angle * 3) * 1.5, z);
    // Orienté selon la tangente du cercle (sens de la marche)
    const dir = Math.sign(this.speed);
    this.object.lookAt(x - Math.sin(this.angle) * dir, this.object.position.y, z + Math.cos(this.angle) * dir);
    this.propeller.rotation.z += dt * 8;
  }
}

/** Générateur pseudo-aléatoire reproductible : la ville est la même à chaque visite. */
export function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
