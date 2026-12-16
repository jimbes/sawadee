import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LOOK_CHOICES, randomLook, type Look, type LookKey } from '@sawadee/shared';
import { Avatar } from '../player/avatar';
import { GliderModel } from '../race/glider';

type Tab = 'voyageur' | 'glisseur';

interface Field {
  key: LookKey;
  label: string | ((look: Look) => string);
  tab: Tab;
  /** Masque la ligne quand elle n'a pas d'effet (couleur d'un chapeau absent…). */
  visible?: (look: Look) => boolean;
}

const FIELDS: Field[] = [
  { key: 'peau', label: 'Teint', tab: 'voyageur' },
  { key: 'coiffure', label: 'Coiffure', tab: 'voyageur' },
  { key: 'pilosite', label: 'Pilosité', tab: 'voyageur' },
  { key: 'cheveux', label: 'Cheveux', tab: 'voyageur', visible: (l) => l.coiffure !== 4 || l.pilosite !== 0 },
  { key: 'chapeau', label: 'Chapeau', tab: 'voyageur' },
  {
    key: 'couleurChapeau',
    label: (l) => (l.chapeau === 3 ? 'Ruban du canotier' : l.chapeau === 2 ? 'Cuir du casque' : 'Couleur du chapeau'),
    tab: 'voyageur',
    visible: (l) => l.chapeau !== 4,
  },
  { key: 'lunettes', label: 'Lunettes', tab: 'voyageur' },
  { key: 'tenue', label: 'Tenue', tab: 'voyageur' },
  { key: 'couleurTenue', label: 'Couleur de la tenue', tab: 'voyageur' },
  { key: 'pantalon', label: 'Pantalon', tab: 'voyageur' },
  { key: 'accessoire', label: 'Accessoire', tab: 'voyageur' },
  {
    key: 'couleurAccessoire',
    label: (l) => (l.accessoire === 2 ? 'Cuir de la sacoche' : "Couleur de l'écharpe"),
    tab: 'voyageur',
    visible: (l) => l.accessoire === 1 || l.accessoire === 2,
  },
  { key: 'metal', label: 'Boucles et montures', tab: 'voyageur' },
  { key: 'coque', label: 'Peinture de la coque', tab: 'glisseur' },
  { key: 'garniture', label: 'Garnitures', tab: 'glisseur' },
  { key: 'flotteurs', label: 'Flotteurs et chaudière', tab: 'glisseur' },
  { key: 'lueur', label: 'Lueur des coussins de vapeur', tab: 'glisseur' },
];

const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;

/**
 * Le vestiaire : on y choisit l'apparence de son voyageur et de son glisseur, avec un
 * aperçu 3D qu'on fait tourner. Rien n'est appliqué avant « Enregistrer ».
 */
export class Wardrobe {
  private readonly root = document.createElement('div');
  private readonly options = document.createElement('div');
  private readonly tabs = new Map<Tab, HTMLButtonElement>();
  private readonly preview: Preview;
  private look!: Look;
  private tab: Tab = 'voyageur';
  private onSave: ((look: Look) => void) | null = null;

  constructor() {
    this.root.id = 'wardrobe';
    this.root.innerHTML = `
      <div class="wardrobe-panel" role="dialog" aria-label="Le vestiaire">
        <header>
          <h2>Le Vestiaire</h2>
          <nav class="wardrobe-tabs"></nav>
        </header>
        <div class="wardrobe-body">
          <div class="wardrobe-preview"><canvas></canvas><small>Glisser pour tourner</small></div>
        </div>
        <footer>
          <button type="button" class="secondary" data-action="random">Au hasard</button>
          <span></span>
          <button type="button" class="secondary" data-action="cancel">Annuler <kbd>Échap</kbd></button>
          <button type="button" data-action="save">Enregistrer</button>
        </footer>
      </div>`;
    this.options.className = 'wardrobe-options';
    this.root.querySelector('.wardrobe-body')!.append(this.options);

    const nav = this.root.querySelector('.wardrobe-tabs')!;
    for (const [tab, label] of [['voyageur', 'Voyageur'], ['glisseur', 'Glisseur']] as const) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => this.showTab(tab));
      this.tabs.set(tab, button);
      nav.append(button);
    }

    this.root.querySelector('[data-action="random"]')!.addEventListener('click', () => {
      // « Au hasard » ne touche que l'onglet affiché
      const random = randomLook();
      for (const field of FIELDS) if (field.tab === this.tab) this.look[field.key] = random[field.key];
      this.refresh();
    });
    this.root.querySelector('[data-action="cancel"]')!.addEventListener('click', () => this.close());
    this.root.querySelector('[data-action="save"]')!.addEventListener('click', () => {
      this.onSave?.({ ...this.look });
      this.close();
    });
    window.addEventListener('keydown', (e) => {
      if (this.isOpen && e.code === 'Escape') this.close();
    });

    document.body.append(this.root);
    this.preview = new Preview(this.root.querySelector('canvas')!);
  }

  get isOpen(): boolean {
    return this.root.classList.contains('visible');
  }

  open(look: Look, onSave: (look: Look) => void, tab: Tab = 'voyageur'): void {
    this.look = { ...look };
    this.onSave = onSave;
    this.root.classList.add('visible');
    this.preview.start();
    this.showTab(tab);
  }

  close(): void {
    this.root.classList.remove('visible');
    this.preview.stop();
    this.onSave = null;
  }

  private showTab(tab: Tab): void {
    this.tab = tab;
    this.tabs.forEach((button, key) => button.classList.toggle('selected', key === tab));
    this.refresh();
  }

  /** Redessine les choix de l'onglet et l'aperçu. */
  private refresh(): void {
    this.options.replaceChildren();
    for (const field of FIELDS) {
      if (field.tab !== this.tab || (field.visible && !field.visible(this.look))) continue;
      const choices = LOOK_CHOICES[field.key];
      const current = choices[this.look[field.key]];
      const row = document.createElement('section');
      const title = document.createElement('h3');
      title.textContent = typeof field.label === 'function' ? field.label(this.look) : field.label;
      const value = document.createElement('span');
      value.textContent = typeof current === 'string' ? '' : current.nom;
      title.append(value);
      const list = document.createElement('div');
      list.className = 'wardrobe-choices';

      choices.forEach((choice, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        if (typeof choice === 'string') {
          button.className = 'chip';
          button.textContent = choice;
        } else {
          button.className = 'swatch';
          button.style.background = hex(choice.couleur);
          button.title = choice.nom;
          button.setAttribute('aria-label', `${title.firstChild?.textContent} : ${choice.nom}`);
        }
        const selected = index === this.look[field.key];
        button.classList.toggle('selected', selected);
        button.setAttribute('aria-pressed', String(selected));
        button.addEventListener('click', () => {
          this.look[field.key] = index;
          this.refresh();
        });
        list.append(button);
      });
      row.append(title, list);
      this.options.append(row);
    }
    this.preview.show(this.tab, this.look);
  }
}

/** Aperçu 3D tournant, avec son propre petit moteur de rendu. */
class Preview {
  private renderer: THREE.WebGLRenderer | null = null;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  private readonly turntable = new THREE.Group();
  private avatar: Avatar | null = null;
  private glider: GliderModel | null = null;
  private mode: Tab = 'voyageur';
  private readonly clock = new THREE.Timer();
  private dragging: { x: number; time: number } | null = null;
  private idle = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.scene.add(this.turntable);
    const key = new THREE.DirectionalLight(0xffc890, 2.4);
    key.position.set(3, 5, 4);
    const rim = new THREE.DirectionalLight(0x8fd8ff, 1.2);
    rim.position.set(-4, 3, -3);
    this.scene.add(key, rim, new THREE.HemisphereLight(0xffd2a0, 0x2a1d1a, 0.9));

    // Socle : un disque de laiton ouvragé
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1.06, 0.08, 32),
      new THREE.MeshStandardMaterial({ color: 0x3a2a20, metalness: 0.4, roughness: 0.6, flatShading: true }),
    );
    base.position.y = -0.04;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.03, 0.025, 6, 48).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xc9973f, metalness: 0.85, roughness: 0.35 }),
    );
    this.turntable.add(base, ring);

    canvas.addEventListener('pointerdown', (e) => {
      this.dragging = { x: e.clientX, time: performance.now() };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      this.turntable.rotation.y += (e.clientX - this.dragging.x) * 0.012;
      this.dragging.x = e.clientX;
      this.idle = 0;
    });
    const release = () => (this.dragging = null);
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
  }

  start(): void {
    if (!this.renderer) {
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.1;
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environmentIntensity = 0.5;
    }
    this.turntable.rotation.y = -0.5;
    this.idle = 0;
    this.renderer.setAnimationLoop((timestamp) => this.frame(timestamp));
  }

  stop(): void {
    this.renderer?.setAnimationLoop(null);
  }

  show(mode: Tab, look: Look): void {
    this.mode = mode;
    if (this.avatar) {
      this.turntable.remove(this.avatar.object);
      this.avatar.dispose();
      this.avatar = null;
    }
    if (this.glider) {
      this.turntable.remove(this.glider.object);
      this.glider.dispose();
      this.glider = null;
    }
    if (mode === 'voyageur') {
      this.avatar = new Avatar(look);
      this.turntable.add(this.avatar.object);
    } else {
      this.glider = new GliderModel(look);
      this.glider.object.position.y = 0.38;
      this.glider.object.scale.setScalar(0.5);
      this.turntable.add(this.glider.object);
    }
  }

  private frame(timestamp: number): void {
    const renderer = this.renderer!;
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (width === 0 || height === 0) return;
    const size = renderer.getSize(new THREE.Vector2());
    if (size.x !== width || size.y !== height) renderer.setSize(width, height, false);

    this.clock.update(timestamp);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.idle += dt;
    if (!this.dragging && this.idle > 1.5) this.turntable.rotation.y += dt * 0.45;
    this.avatar?.update(dt, 0, false);
    this.glider?.update(dt, { speed: 6, roll: 0, pitch: 0, boosting: false });

    // Cadrage : tout le personnage (ou le glisseur) tient dans l'image, quel que soit le format
    const halfHeight = this.mode === 'voyageur' ? 1.3 : 1.0;
    const halfWidth = this.mode === 'voyageur' ? 0.8 : 1.45;
    const center = new THREE.Vector3(0, this.mode === 'voyageur' ? 1.12 : 0.55, 0);
    this.camera.aspect = width / height;
    const tanV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const distance = Math.max(halfHeight / tanV, halfWidth / (tanV * this.camera.aspect)) + 0.6;
    const direction = new THREE.Vector3(0, this.mode === 'voyageur' ? 0.15 : 0.38, 1).normalize();
    this.camera.position.copy(center).addScaledVector(direction, distance);
    this.camera.lookAt(center);
    this.camera.updateProjectionMatrix();
    renderer.render(this.scene, this.camera);
  }
}
