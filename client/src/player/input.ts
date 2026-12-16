/**
 * Regroupe clavier, souris et tactile en quelques valeurs simples :
 * un vecteur de déplacement, un mouvement de caméra, un zoom et un saut.
 *
 * Le clavier est lu avec `event.code` (position physique de la touche) :
 * ZQSD sur un clavier AZERTY et WASD sur un QWERTY donnent donc le même résultat.
 */
export class Input {
  private readonly keys = new Set<string>();
  /** Touches appuyées depuis la dernière lecture (actions ponctuelles : E, R, Échap…). */
  private readonly presses = new Set<string>();
  private look = { x: 0, y: 0 };
  private zoom = 0;
  private jumpRequested = false;

  private joystick = { x: 0, y: 0 };
  private joystickPointer: number | null = null;
  private joystickOrigin = { x: 0, y: 0 };
  private lookPointer: number | null = null;
  private lastLook = { x: 0, y: 0 };

  private readonly joystickEl = document.getElementById('joystick')!;
  private readonly knobEl = document.getElementById('joystick-knob')!;

  constructor(private readonly surface: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement) return; // on est en train d'écrire
      if (e.ctrlKey || e.metaKey) return; // raccourci (Ctrl+Z…) : ce n'est pas un déplacement
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (e.code === 'Space' && !e.repeat) this.jumpRequested = true;
      if (!e.repeat) this.presses.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    surface.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    window.addEventListener('pointermove', (e) => this.onPointerMove(e));
    window.addEventListener('pointerup', (e) => this.onPointerUp(e));
    window.addEventListener('pointercancel', (e) => this.onPointerUp(e));
    surface.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoom += e.deltaY;
    }, { passive: false });
    surface.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Relâche toutes les touches (par exemple à l'ouverture du chat). */
  releaseAll(): void {
    this.keys.clear();
  }

  /** x : droite (+) / gauche (-), y : avant (+) / arrière (-). Longueur ≤ 1. */
  moveVector(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    x += this.joystick.x;
    y += this.joystick.y;
    const length = Math.hypot(x, y);
    return length > 1 ? { x: x / length, y: y / length } : { x, y };
  }

  isRunning(): boolean {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || Math.hypot(this.joystick.x, this.joystick.y) > 0.95;
  }

  consumeLook(): { x: number; y: number } {
    const delta = this.look;
    this.look = { x: 0, y: 0 };
    return delta;
  }

  consumeZoom(): number {
    const delta = this.zoom;
    this.zoom = 0;
    return delta;
  }

  /** Vrai une seule fois par appui sur la touche (code physique, par ex. « KeyE »). */
  consumePress(code: string): boolean {
    return this.presses.delete(code);
  }

  /** Oublie les appuis non lus : à appeler à la fin de chaque image. */
  clearPresses(): void {
    this.presses.clear();
  }

  consumeJump(): boolean {
    const jump = this.jumpRequested;
    this.jumpRequested = false;
    return jump;
  }

  private onPointerDown(e: PointerEvent): void {
    // Tactile, moitié gauche de l'écran : joystick virtuel
    if (e.pointerType === 'touch' && e.clientX < window.innerWidth / 2 && this.joystickPointer === null) {
      this.joystickPointer = e.pointerId;
      this.joystickOrigin = { x: e.clientX, y: e.clientY };
      this.joystickEl.style.left = `${e.clientX}px`;
      this.joystickEl.style.top = `${e.clientY}px`;
      this.joystickEl.classList.add('visible');
      this.updateKnob(0, 0);
      return;
    }
    // Sinon (souris, ou tactile à droite) : rotation de la caméra
    if (this.lookPointer === null) {
      this.lookPointer = e.pointerId;
      this.lastLook = { x: e.clientX, y: e.clientY };
      this.surface.classList.add('dragging');
    }
  }

  private onPointerMove(e: PointerEvent): void {
    if (e.pointerId === this.joystickPointer) {
      const max = 50;
      let dx = e.clientX - this.joystickOrigin.x;
      let dy = e.clientY - this.joystickOrigin.y;
      const length = Math.hypot(dx, dy);
      if (length > max) {
        dx = (dx / length) * max;
        dy = (dy / length) * max;
      }
      this.joystick = { x: dx / max, y: -dy / max };
      this.updateKnob(dx, dy);
    } else if (e.pointerId === this.lookPointer) {
      this.look.x += e.clientX - this.lastLook.x;
      this.look.y += e.clientY - this.lastLook.y;
      this.lastLook = { x: e.clientX, y: e.clientY };
    }
  }

  private onPointerUp(e: PointerEvent): void {
    if (e.pointerId === this.joystickPointer) {
      this.joystickPointer = null;
      this.joystick = { x: 0, y: 0 };
      this.joystickEl.classList.remove('visible');
    } else if (e.pointerId === this.lookPointer) {
      this.lookPointer = null;
      this.surface.classList.remove('dragging');
    }
  }

  private updateKnob(dx: number, dy: number): void {
    this.knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
  }
}
