import * as THREE from 'three';
import type { Input } from '../player/input';
import { enableShadows, materials } from '../world/materials';
import { cellKey, PIECE_BY_ID, PIECES, type PieceDef, type PlacedPiece } from './pieces';

/** Côté de la parcelle, en cases d'un mètre (de -10 à 9 sur x et z). */
const PARCEL = 20;
const HALF = PARCEL / 2;
const MAX_HEIGHT = 12;
const MAX_PIECES = 1500;
const STORAGE_KEY = 'sawadee.atelier';
const GEAR_SPEED = 1.6;
/** Écran tactile : pas de survol, des doigts moins précis qu'une souris. */
const TOUCH = typeof matchMedia === 'function' && matchMedia('(hover: none)').matches;

interface Plan {
  version: 1;
  pieces: Array<[string, number, number, number, number]>;
}

type Change = { kind: 'add' | 'remove'; piece: PlacedPiece };

const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

/**
 * Toutes les pièces d'un même type, dessinées en série (InstancedMesh) : une seule
 * commande de dessin par morceau, quel que soit le nombre de pièces posées.
 */
class PieceBatch {
  readonly pieces: Array<PlacedPiece & { angle: number }> = [];
  private meshes: THREE.InstancedMesh[] = [];
  private capacity = 0;
  private readonly hasSpin: boolean;
  private readonly hasLight: boolean;

  constructor(readonly def: PieceDef, private readonly parent: THREE.Object3D) {
    this.hasSpin = def.sections.some((s) => s.role === 'spin');
    this.hasLight = def.sections.some((s) => s.role === 'lit' || s.role === 'unlit');
    this.grow(16);
  }

  get animated(): boolean {
    return this.hasSpin;
  }

  get lights(): boolean {
    return this.hasLight;
  }

  private grow(capacity: number): void {
    const old = this.meshes;
    this.meshes = this.def.sections.map((section, i) => {
      const mesh = new THREE.InstancedMesh(section.geometry, section.material, capacity);
      mesh.frustumCulled = false; // les instances bougent : pas de boîte englobante figée
      mesh.castShadow = section.role !== 'lit' && section.material !== materials.amberGlow;
      mesh.receiveShadow = true;
      mesh.count = this.pieces.length;
      if (old[i]) {
        mesh.instanceMatrix.array.set(old[i].instanceMatrix.array.subarray(0, this.pieces.length * 16));
        this.parent.remove(old[i]);
        old[i].dispose();
      }
      this.parent.add(mesh);
      return mesh;
    });
    this.capacity = capacity;
  }

  add(piece: PlacedPiece, powered: boolean): void {
    if (this.pieces.length >= this.capacity) this.grow(this.capacity * 2);
    this.pieces.push({ ...piece, angle: 0 });
    this.meshes.forEach((m) => (m.count = this.pieces.length));
    this.write(this.pieces.length - 1, powered);
  }

  remove(piece: PlacedPiece, isPowered: (p: PlacedPiece) => boolean): void {
    const slot = this.pieces.findIndex((p) => p.x === piece.x && p.y === piece.y && p.z === piece.z);
    if (slot < 0) return;
    const last = this.pieces.pop()!;
    if (slot < this.pieces.length) {
      this.pieces[slot] = last;
      this.write(slot, isPowered(last));
    }
    this.meshes.forEach((m) => (m.count = this.pieces.length));
  }

  /** Recalcule la position de chaque morceau d'une pièce. */
  write(slot: number, powered: boolean): void {
    const piece = this.pieces[slot];
    const base = new THREE.Matrix4()
      .makeTranslation(piece.x + 0.5, piece.y, piece.z + 0.5)
      .multiply(new THREE.Matrix4().makeRotationY((piece.rot * Math.PI) / 2));
    const matrix = new THREE.Matrix4();
    this.def.sections.forEach((section, i) => {
      if (section.role === 'lit' && !powered) matrix.copy(ZERO);
      else if (section.role === 'unlit' && powered) matrix.copy(ZERO);
      else if (section.role === 'spin') {
        const direction = (piece.x + piece.y + piece.z) % 2 === 0 ? 1 : -1;
        matrix
          .copy(base)
          .multiply(new THREE.Matrix4().makeTranslation(section.offset ?? new THREE.Vector3()))
          .multiply(new THREE.Matrix4().makeRotationZ(piece.angle * direction));
      } else matrix.copy(base);
      this.meshes[i].setMatrixAt(slot, matrix);
      this.meshes[i].instanceMatrix.needsUpdate = true;
    });
  }

  clear(): void {
    this.pieces.length = 0;
    this.meshes.forEach((m) => (m.count = 0));
  }
}

/**
 * L'atelier : une parcelle de la ville haute où l'on construit librement avec le kit
 * de base, sans rien récolter. La construction est gardée dans le navigateur.
 *
 * Commandes : clic pour poser, clic droit (ou la gomme) pour retirer, R pour tourner,
 * glisser pour faire tourner la caméra, ZQSD / WASD pour se déplacer, molette pour zoomer.
 */
export class WorkshopMode {
  readonly object = new THREE.Group();
  private readonly builds = new THREE.Group();
  private readonly batches = new Map<string, PieceBatch>();
  private readonly cells = new Map<string, PlacedPiece>();
  private powered = new Set<string>();

  private selected: PieceDef = PIECES[0];
  private rotation = 0;
  private eraser = false;
  private readonly history: Change[] = [];

  // Caméra en orbite autour d'un point de la parcelle
  private readonly target = new THREE.Vector3(0, 0, 0);
  private yaw = Math.PI / 4;
  private pitch = 0.75;
  private distance = TOUCH ? 17 : 24;

  // Visée
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointer = new THREE.Vector2();
  private pointerInside = false;
  private pressed: { x: number; y: number; time: number; button: number } | null = null;
  private click: { button: number; touch: boolean } | null = null;
  /** Au doigt : action visée au premier appui, faite au second sur la même case. */
  private armed: string | null = null;
  private confirmHints = 3;
  private touchTipShown = false;
  private readonly picker: THREE.InstancedMesh;
  private pickerOrder: PlacedPiece[] = [];
  private readonly ghost = new THREE.Group();
  private readonly ghostValid = new THREE.MeshBasicMaterial({ color: 0x6fe6ff, transparent: true, opacity: 0.45, depthWrite: false });
  private readonly ghostInvalid = new THREE.MeshBasicMaterial({ color: 0xff5a4a, transparent: true, opacity: 0.4, depthWrite: false });
  private readonly eraseBox: THREE.LineSegments;
  private target3: { cell: THREE.Vector3; piece: PlacedPiece | null; valid: boolean } | null = null;

  private readonly hud: WorkshopHud;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly onExit: () => void,
  ) {
    this.object.add(createTerrace(), this.builds, this.ghost);
    this.picker = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5), new THREE.MeshBasicMaterial(), MAX_PIECES);
    this.picker.count = 0;
    this.eraseBox = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.04, 1.04, 1.04).translate(0.5, 0.5, 0.5)),
      new THREE.LineBasicMaterial({ color: 0xff5a4a }),
    );
    this.eraseBox.visible = false;
    this.object.add(this.eraseBox);
    for (const def of PIECES) this.batches.set(def.id, new PieceBatch(def, this.builds));

    this.hud = new WorkshopHud({
      onSelect: (def) => this.select(def),
      onRotate: () => this.rotate(),
      onEraser: () => this.setEraser(!this.eraser),
      onUndo: () => this.undo(),
      onZoom: (factor) => (this.distance = THREE.MathUtils.clamp(this.distance * factor, 6, 48)),
      onClear: () => this.clearAll(),
      onExit: () => this.onExit(),
    });
    this.load();
    this.select(PIECES[0]);

    canvas.addEventListener('pointerdown', (e) => {
      if (!this.object.visible) return;
      this.pressed = { x: e.clientX, y: e.clientY, time: performance.now(), button: e.button };
      this.aim(e);
    });
    window.addEventListener('pointermove', (e) => {
      if (this.object.visible && e.target === canvas) this.aim(e);
    });
    // Au doigt, le navigateur signale une sortie juste après chaque appui : on ne
    // l'écoute que pour la souris, sinon la case touchée serait oubliée aussitôt.
    canvas.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') this.pointerInside = false;
    });
    window.addEventListener('pointerup', (e) => {
      const press = this.pressed;
      this.pressed = null;
      if (!press || !this.object.visible || e.target !== canvas) return;
      // Un appui bref sans glisser est un clic ; sinon, c'était un mouvement de caméra
      const moved = Math.hypot(e.clientX - press.x, e.clientY - press.y);
      if (moved < 8 && performance.now() - press.time < 450) {
        this.aim(e);
        this.click = { button: press.button, touch: e.pointerType !== 'mouse' };
      }
    });
    window.addEventListener('keydown', (e) => {
      if (!this.object.visible || e.target instanceof HTMLInputElement) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        this.undo();
      }
    });
    this.object.visible = false;
  }

  /** Point visé par la caméra, pour que l'ombre du soleil suive. */
  get focus(): THREE.Vector3 {
    return this.target;
  }

  get pieceCount(): number {
    return this.cells.size;
  }

  setVisible(visible: boolean): void {
    this.object.visible = visible;
    this.hud.show(visible);
    this.armed = null;
    if (visible && TOUCH && !this.touchTipShown) {
      this.touchTipShown = true;
      this.hud.flash('Touche une case pour viser, puis touche-la encore pour poser. Glisse à droite pour tourner la vue, à gauche pour te déplacer.', 8);
    }
    if (!visible) {
      this.ghost.visible = false;
      this.eraseBox.visible = false;
    }
  }

  private aim(e: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.pointerInside = true;
  }

  // --- Outils ------------------------------------------------------------------

  private select(def: PieceDef): void {
    this.selected = def;
    this.setEraser(false);
    this.hud.setSelected(def.id);
    this.ghost.clear();
    for (const section of def.sections) {
      if (section.role === 'unlit') continue;
      const mesh = new THREE.Mesh(section.geometry, this.ghostValid);
      if (section.offset) mesh.position.copy(section.offset);
      this.ghost.add(mesh);
    }
  }

  private rotate(): void {
    this.rotation = (this.rotation + 1) % 4;
  }

  private setEraser(on: boolean): void {
    this.eraser = on;
    this.hud.setEraser(on);
  }

  // --- Pose et retrait -----------------------------------------------------------

  private inParcel(x: number, y: number, z: number): boolean {
    return x >= -HALF && x < HALF && z >= -HALF && z < HALF && y >= 0 && y < MAX_HEIGHT;
  }

  private place(piece: PlacedPiece, record = true): boolean {
    const key = cellKey(piece.x, piece.y, piece.z);
    if (!this.inParcel(piece.x, piece.y, piece.z) || this.cells.has(key) || !PIECE_BY_ID.has(piece.id)) return false;
    if (this.cells.size >= MAX_PIECES) {
      this.hud.flash(`Ton atelier est plein (${MAX_PIECES} pièces).`);
      return false;
    }
    this.cells.set(key, piece);
    this.batches.get(piece.id)!.add(piece, false);
    if (record) this.remember({ kind: 'add', piece });
    return true;
  }

  private removeAt(x: number, y: number, z: number, record = true): boolean {
    const key = cellKey(x, y, z);
    const piece = this.cells.get(key);
    if (!piece) return false;
    this.cells.delete(key);
    this.batches.get(piece.id)!.remove(piece, (p) => this.powered.has(cellKey(p.x, p.y, p.z)));
    if (record) this.remember({ kind: 'remove', piece });
    return true;
  }

  private remember(change: Change): void {
    this.history.push(change);
    if (this.history.length > 300) this.history.shift();
    this.changed();
  }

  private undo(): void {
    const change = this.history.pop();
    if (!change) return;
    const { piece } = change;
    if (change.kind === 'add') this.removeAt(piece.x, piece.y, piece.z, false);
    else this.place(piece, false);
    this.changed();
  }

  private clearAll(): void {
    this.cells.clear();
    this.batches.forEach((b) => b.clear());
    this.history.length = 0; // tout démolir ne s'annule pas pièce par pièce
    this.changed();
  }

  /** Après chaque modification : réseau de vapeur, boîtes de visée, compteur, sauvegarde. */
  private changed(): void {
    this.updateEnergy();
    this.pickerOrder = [...this.cells.values()];
    const matrix = new THREE.Matrix4();
    this.pickerOrder.forEach((p, i) => this.picker.setMatrixAt(i, matrix.makeTranslation(p.x, p.y, p.z)));
    this.picker.count = this.pickerOrder.length;
    this.picker.instanceMatrix.needsUpdate = true;
    this.picker.boundingSphere = null;
    this.picker.boundingBox = null;
    this.hud.setStats(this.cells.size, this.history.length > 0, this.energyStats());
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.save(), 300);
  }

  // --- Vapeur : les chaudières alimentent les machines reliées ---------------------

  private updateEnergy(): void {
    const powered = new Set<string>();
    const queue: PlacedPiece[] = [];
    for (const piece of this.cells.values()) {
      if (PIECE_BY_ID.get(piece.id)!.energy === 'source') {
        powered.add(cellKey(piece.x, piece.y, piece.z));
        queue.push(piece);
      }
    }
    const neighbours = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    while (queue.length) {
      const piece = queue.shift()!;
      for (const [dx, dy, dz] of neighbours) {
        const key = cellKey(piece.x + dx, piece.y + dy, piece.z + dz);
        const next = this.cells.get(key);
        if (!next || powered.has(key) || !PIECE_BY_ID.get(next.id)!.energy) continue;
        powered.add(key);
        queue.push(next);
      }
    }
    this.powered = powered;
    // Les lanternes changent d'aspect : on réécrit leurs instances
    this.batches.forEach((batch) => {
      if (!batch.lights) return;
      batch.pieces.forEach((p, slot) => batch.write(slot, powered.has(cellKey(p.x, p.y, p.z))));
    });
  }

  private energyStats(): { boilers: number; running: number } {
    let boilers = 0;
    let running = 0;
    for (const key of this.powered) {
      if (PIECE_BY_ID.get(this.cells.get(key)!.id)!.energy === 'source') boilers++;
      else running++;
    }
    return { boilers, running };
  }

  // --- Sauvegarde dans le navigateur ------------------------------------------------

  private save(): void {
    const plan: Plan = { version: 1, pieces: [...this.cells.values()].map((p) => [p.id, p.x, p.y, p.z, p.rot]) };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
    } catch {
      this.hud.flash("Impossible d'enregistrer l'atelier dans ce navigateur.");
    }
  }

  private load(): void {
    let plan: Partial<Plan> = {};
    try {
      plan = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Plan>;
    } catch {
      plan = {};
    }
    if (plan.version === 1 && Array.isArray(plan.pieces)) {
      for (const entry of plan.pieces) {
        if (!Array.isArray(entry)) continue;
        const [id, x, y, z, rot] = entry;
        if (typeof id !== 'string' || ![x, y, z, rot].every(Number.isInteger)) continue;
        this.place({ id, x, y, z, rot: ((rot % 4) + 4) % 4 }, false);
      }
    }
    this.changed();
  }

  // --- Boucle -----------------------------------------------------------------

  update(dt: number, input: Input): void {
    if (input.consumePress('Escape')) {
      this.onExit();
      return;
    }
    if (input.consumePress('KeyR')) this.rotate();
    if (input.consumePress('KeyX')) this.setEraser(!this.eraser);
    PIECES.slice(0, 10).forEach((def, i) => {
      if (input.consumePress(`Digit${(i + 1) % 10}`)) this.select(def);
    });
    input.consumeJump();

    // Caméra : glisser pour tourner, molette pour zoomer, ZQSD pour se déplacer
    const look = input.consumeLook();
    this.yaw -= look.x * 0.005;
    this.pitch = THREE.MathUtils.clamp(this.pitch + look.y * 0.004, 0.2, 1.45);
    this.distance = THREE.MathUtils.clamp(this.distance * Math.exp(input.consumeZoom() * 0.001), 6, 48);
    const move = input.moveVector();
    if (move.x || move.y) {
      const speed = 6 + this.distance * 0.4;
      const forward = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      this.target.addScaledVector(forward, move.y * speed * dt).addScaledVector(right, move.x * speed * dt);
      this.target.x = THREE.MathUtils.clamp(this.target.x, -HALF - 2, HALF + 2);
      this.target.z = THREE.MathUtils.clamp(this.target.z, -HALF - 2, HALF + 2);
    }
    const horizontal = Math.cos(this.pitch) * this.distance;
    this.camera.position.set(
      this.target.x + Math.sin(this.yaw) * horizontal,
      this.target.y + Math.sin(this.pitch) * this.distance,
      this.target.z + Math.cos(this.yaw) * horizontal,
    );
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();

    this.updateAim();
    const click = this.click;
    this.click = null;
    if (click && this.target3) {
      const erase = this.eraser || click.button === 2;
      const { piece, cell, valid } = this.target3;
      const action = erase
        ? piece && `retirer:${cellKey(piece.x, piece.y, piece.z)}`
        : valid && `poser:${cellKey(cell.x, cell.y, cell.z)}`;
      if (action && click.touch && this.armed !== action) {
        // Premier appui au doigt : on vise seulement (la pièce fantôme montre où)
        this.armed = action;
        if (this.confirmHints-- > 0) this.hud.flash(erase ? 'Touche encore pour retirer' : 'Touche encore la même case pour poser', 2.5);
      } else if (action) {
        this.armed = null;
        if (erase && piece) this.removeAt(piece.x, piece.y, piece.z);
        else this.place({ id: this.selected.id, x: cell.x, y: cell.y, z: cell.z, rot: this.rotation });
      }
      this.updateAim();
    }

    // Les engrenages alimentés tournent
    this.batches.forEach((batch) => {
      if (!batch.animated) return;
      batch.pieces.forEach((p, slot) => {
        if (!this.powered.has(cellKey(p.x, p.y, p.z))) return;
        p.angle += dt * GEAR_SPEED;
        batch.write(slot, true);
      });
    });
    this.hud.update(dt);
  }

  /** Quelle case vise-t-on ? Une face de pièce (on pose contre elle) ou le sol. */
  private updateAim(): void {
    this.target3 = null;
    this.ghost.visible = false;
    this.eraseBox.visible = false;
    if (!this.pointerInside) return;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    this.picker.updateMatrixWorld();
    const hit = this.raycaster.intersectObject(this.picker, false)[0];
    let cell: THREE.Vector3 | null = null;
    let piece: PlacedPiece | null = null;
    if (hit && hit.instanceId !== undefined && hit.face) {
      piece = this.pickerOrder[hit.instanceId] ?? null;
      if (piece) cell = new THREE.Vector3(piece.x, piece.y, piece.z).add(hit.face.normal.clone().round());
    }
    if (!cell) {
      const ground = new THREE.Vector3();
      if (this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), ground)) {
        cell = new THREE.Vector3(Math.floor(ground.x), 0, Math.floor(ground.z));
        if (!this.inParcel(cell.x, 0, cell.z)) cell = null;
      }
    }
    if (!cell) return;

    const valid = this.inParcel(cell.x, cell.y, cell.z) && !this.cells.has(cellKey(cell.x, cell.y, cell.z));
    this.target3 = { cell, piece, valid };
    if (this.eraser) {
      if (piece) {
        this.eraseBox.position.set(piece.x - 0.02, piece.y - 0.02, piece.z - 0.02);
        this.eraseBox.visible = true;
      }
      return;
    }
    this.ghost.visible = true;
    this.ghost.position.set(cell.x + 0.5, cell.y, cell.z + 0.5);
    this.ghost.rotation.y = (this.rotation * Math.PI) / 2;
    const material = valid ? this.ghostValid : this.ghostInvalid;
    this.ghost.children.forEach((c) => ((c as THREE.Mesh).material = material));
  }
}

// --- Décor : une terrasse de la ville haute -------------------------------------------

function createTerrace(): THREE.Group {
  const group = new THREE.Group();
  const size = PARCEL + 6;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(size, 1.2, size), materials.stone);
  slab.position.y = -0.6;
  slab.receiveShadow = true;
  group.add(slab);

  // Sol de la parcelle, un peu plus clair, et sa grille
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(PARCEL, PARCEL).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x7c6e62, roughness: 0.95 }),
  );
  floor.position.y = 0.005;
  floor.receiveShadow = true;
  const points: number[] = [];
  for (let i = -HALF; i <= HALF; i++) {
    points.push(i, 0.012, -HALF, i, 0.012, HALF, -HALF, 0.012, i, HALF, 0.012, i);
  }
  const grid = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)),
    new THREE.LineBasicMaterial({ color: 0xf3e3c3, transparent: true, opacity: 0.16 }),
  );
  const border = new THREE.Mesh(new THREE.RingGeometry(HALF * Math.SQRT2, HALF * Math.SQRT2 + 0.2, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), materials.brass);
  border.position.y = 0.014;
  group.add(floor, grid, border);

  // Balustrade de laiton et réverbères aux coins
  const edge = size / 2 - 0.4;
  for (const side of [-1, 1]) {
    for (const axis of ['x', 'z'] as const) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? size - 0.8 : 0.08, 0.08, axis === 'x' ? 0.08 : size - 0.8), materials.brass);
      rail.position.set(axis === 'x' ? 0 : edge * side, 1.0, axis === 'x' ? edge * side : 0);
      group.add(rail);
      for (let i = 0; i <= 12; i++) {
        const t = -edge + (i / 12) * edge * 2;
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6), materials.iron);
        post.position.set(axis === 'x' ? t : edge * side, 0.5, axis === 'x' ? edge * side : t);
        group.add(post);
      }
    }
  }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 4, 8), materials.iron);
    pole.position.set(x * edge, 2, z * edge);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), materials.amberGlow);
    lamp.position.set(x * edge, 4.2, z * edge);
    group.add(pole, lamp);
  }

  // Piliers qui portent la terrasse au-dessus des toits
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, 40, 8), materials.stone);
    pillar.position.set(x * (size / 2 - 2), -21, z * (size / 2 - 2));
    group.add(pillar);
  }
  enableShadows(group, true, true);
  grid.castShadow = false;
  return group;
}

// --- Interface ---------------------------------------------------------------------

interface HudActions {
  onSelect(def: PieceDef): void;
  onRotate(): void;
  onEraser(): void;
  onUndo(): void;
  onZoom(factor: number): void;
  onClear(): void;
  onExit(): void;
}

class WorkshopHud {
  private readonly root = document.createElement('div');
  private readonly buttons = new Map<string, HTMLButtonElement>();
  private readonly count: HTMLElement;
  private readonly power: HTMLElement;
  private readonly message: HTMLElement;
  private readonly eraserButton: HTMLButtonElement;
  private readonly undoButton: HTMLButtonElement;
  private readonly clearButton: HTMLButtonElement;
  private messageTime = 0;
  private clearArmed = 0;

  constructor(actions: HudActions) {
    this.root.id = 'workshop-hud';
    this.root.innerHTML = `
      <div class="workshop-top">
        <strong>Ton atelier</strong>
        <span class="workshop-count"></span>
        <span class="workshop-power"></span>
      </div>
      <div class="workshop-message"></div>
      <div class="workshop-bar">
        <div class="workshop-pieces"></div>
        <div class="workshop-tools">
          <button type="button" data-tool="rotate" title="Tourner la pièce (R)">Tourner <kbd>R</kbd></button>
          <button type="button" data-tool="eraser" title="Retirer des pièces (X)">Gomme <kbd>X</kbd></button>
          <button type="button" data-tool="undo" title="Annuler (Ctrl+Z)">Annuler</button>
          <button type="button" data-tool="clear">Tout démolir</button>
          <button type="button" data-tool="closer" class="touch-only">Rapprocher</button>
          <button type="button" data-tool="farther" class="touch-only">Éloigner</button>
        </div>
      </div>
      <button type="button" class="workshop-exit">Retour à la place <kbd>Échap</kbd></button>`;
    this.count = this.root.querySelector('.workshop-count')!;
    this.power = this.root.querySelector('.workshop-power')!;
    this.message = this.root.querySelector('.workshop-message')!;
    this.eraserButton = this.root.querySelector('[data-tool="eraser"]')!;
    this.undoButton = this.root.querySelector('[data-tool="undo"]')!;
    this.clearButton = this.root.querySelector('[data-tool="clear"]')!;

    const list = this.root.querySelector('.workshop-pieces')!;
    const thumbnails = renderThumbnails(PIECES);
    PIECES.forEach((def, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.title = i < 10 ? `${def.name} (${(i + 1) % 10})` : def.name;
      button.innerHTML = `<img alt="" src="${thumbnails[i]}"><span>${def.name}</span>${i < 10 ? `<kbd>${(i + 1) % 10}</kbd>` : ''}`;
      button.addEventListener('click', () => actions.onSelect(def));
      this.buttons.set(def.id, button);
      list.append(button);
    });

    this.root.querySelector('[data-tool="rotate"]')!.addEventListener('click', actions.onRotate);
    this.eraserButton.addEventListener('click', actions.onEraser);
    this.undoButton.addEventListener('click', actions.onUndo);
    this.root.querySelector('[data-tool="closer"]')!.addEventListener('click', () => actions.onZoom(0.75));
    this.root.querySelector('[data-tool="farther"]')!.addEventListener('click', () => actions.onZoom(1.33));
    this.clearButton.addEventListener('click', () => {
      // Deux appuis pour confirmer : on ne démolit pas tout par mégarde
      if (this.clearArmed > 0) {
        this.clearArmed = 0;
        this.clearButton.textContent = 'Tout démolir';
        actions.onClear();
      } else {
        this.clearArmed = 3;
        this.clearButton.textContent = 'Sûr ? Appuie encore';
      }
    });
    this.root.querySelector('.workshop-exit')!.addEventListener('click', actions.onExit);
    document.body.append(this.root);
  }

  show(visible: boolean): void {
    this.root.classList.toggle('visible', visible);
  }

  setSelected(id: string): void {
    this.buttons.forEach((button, key) => button.classList.toggle('selected', key === id));
  }

  setEraser(on: boolean): void {
    this.eraserButton.classList.toggle('selected', on);
  }

  setStats(pieces: number, canUndo: boolean, energy: { boilers: number; running: number }): void {
    this.count.textContent = `${pieces} pièce${pieces > 1 ? 's' : ''}`;
    this.power.textContent =
      energy.boilers === 0
        ? 'Pose une chaudière pour mettre tes machines en marche'
        : `${energy.boilers} chaudière${energy.boilers > 1 ? 's' : ''} · ${energy.running} machine${energy.running > 1 ? 's' : ''} en marche`;
    this.undoButton.disabled = !canUndo;
    this.clearButton.disabled = pieces === 0;
  }

  flash(text: string, seconds = 3): void {
    this.message.textContent = text;
    this.message.classList.add('visible');
    this.messageTime = seconds;
  }

  update(dt: number): void {
    if (this.messageTime > 0) {
      this.messageTime -= dt;
      if (this.messageTime <= 0) this.message.classList.remove('visible');
    }
    if (this.clearArmed > 0) {
      this.clearArmed -= dt;
      if (this.clearArmed <= 0) this.clearButton.textContent = 'Tout démolir';
    }
  }
}

/** Petites vignettes des pièces, dessinées une fois avec un moteur de rendu temporaire. */
function renderThumbnails(pieces: PieceDef[]): string[] {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  } catch {
    return pieces.map(() => '');
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const light = new THREE.DirectionalLight(0xffd0a0, 2.6);
  light.position.set(2, 4, 3);
  scene.add(light, new THREE.HemisphereLight(0xffe0c0, 0x30241e, 1.2));
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.set(1.9, 1.7, 2.4);
  camera.lookAt(0, 0.45, 0);

  const urls = pieces.map((def) => {
    const group = new THREE.Group();
    for (const section of def.sections) {
      if (section.role === 'unlit') continue;
      const mesh = new THREE.Mesh(section.geometry, section.material);
      if (section.offset) mesh.position.copy(section.offset);
      group.add(mesh);
    }
    scene.add(group);
    renderer.render(scene, camera);
    scene.remove(group);
    return canvas.toDataURL('image/png');
  });
  renderer.dispose();
  renderer.forceContextLoss();
  return urls;
}
