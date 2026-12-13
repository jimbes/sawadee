import * as THREE from 'three';

const PIXELS_PER_METER = 170;

function wrap(g: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (g.measureText(candidate).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] += '…';
  }
  return lines;
}

/** Crée un sprite (image toujours tournée vers la caméra) à partir d'un dessin sur canvas. */
function canvasSprite(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(width);
  canvas.height = Math.ceil(height);
  draw(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }),
  );
  sprite.scale.set(canvas.width / PIXELS_PER_METER, canvas.height / PIXELS_PER_METER, 1);
  sprite.center.set(0.5, 0); // ancré par le bas : le texte « pousse » vers le haut
  sprite.renderOrder = 10;
  return sprite;
}

export function disposeSprite(sprite: THREE.Sprite): void {
  sprite.material.map?.dispose();
  sprite.material.dispose();
}

/** Étiquette de nom au-dessus d'un personnage. */
export function nameLabel(name: string, automaton: boolean): THREE.Sprite {
  const font = 'bold 30px Georgia, serif';
  const measure = document.createElement('canvas').getContext('2d')!;
  measure.font = font;
  const text = automaton ? `⚙ ${name}` : name;
  const width = measure.measureText(text).width + 24;
  return canvasSprite(width, 44, (g) => {
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(20, 14, 12, 0.85)';
    g.strokeText(text, width / 2, 22);
    g.fillStyle = automaton ? '#8feeff' : '#ffd79a';
    g.fillText(text, width / 2, 22);
  });
}

/** Bulle de dialogue façon parchemin. */
export function speechBubble(text: string, automaton: boolean): THREE.Sprite {
  const font = '28px Georgia, serif';
  const lineHeight = 34;
  const padding = 16;
  const tail = 14;
  const measure = document.createElement('canvas').getContext('2d')!;
  measure.font = font;
  const lines = wrap(measure, text, 420, 4);
  const textWidth = Math.max(...lines.map((l) => measure.measureText(l).width));
  const width = textWidth + padding * 2 + 6;
  const boxHeight = lines.length * lineHeight + padding * 2 - 6;
  return canvasSprite(width, boxHeight + tail + 4, (g) => {
    g.fillStyle = automaton ? '#e3f6f3' : '#f6e8c8';
    g.strokeStyle = automaton ? '#3fb6c9' : '#a8782c';
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(3, 3, width - 6, boxHeight, 14);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(width / 2 - tail, boxHeight + 1);
    g.lineTo(width / 2, boxHeight + tail + 1);
    g.lineTo(width / 2 + tail, boxHeight + 1);
    g.closePath();
    g.fill();
    g.font = font;
    g.fillStyle = '#2a1d16';
    g.textAlign = 'center';
    g.textBaseline = 'top';
    lines.forEach((line, i) => g.fillText(line, width / 2, padding + i * lineHeight));
  });
}

/**
 * Gère l'étiquette de nom et la bulle de dialogue d'un personnage.
 * Le texte est dessiné sur un canvas : aucun risque d'injection HTML via le chat.
 */
export class Nameplate {
  readonly object = new THREE.Group();
  private readonly label: THREE.Sprite;
  private bubble: THREE.Sprite | null = null;
  private bubbleTimer = 0;

  constructor(name: string, private readonly automaton: boolean, height: number, showName = true) {
    this.object.position.y = height;
    this.label = nameLabel(name, automaton);
    this.label.visible = showName;
    this.object.add(this.label);
  }

  say(text: string): void {
    this.clearBubble();
    this.bubble = speechBubble(text, this.automaton);
    this.bubble.position.y = this.label.visible ? 0.32 : 0;
    this.object.add(this.bubble);
    this.bubbleTimer = 4 + text.length * 0.06;
  }

  /** Masque l'étiquette quand le personnage est loin, fait disparaître la bulle à temps. */
  update(dt: number, distanceToCamera: number): void {
    this.object.visible = distanceToCamera < 32;
    if (this.bubble) {
      this.bubbleTimer -= dt;
      if (this.bubbleTimer <= 0) this.clearBubble();
    }
  }

  dispose(): void {
    this.clearBubble();
    disposeSprite(this.label);
  }

  private clearBubble(): void {
    if (!this.bubble) return;
    this.object.remove(this.bubble);
    disposeSprite(this.bubble);
    this.bubble = null;
  }
}
