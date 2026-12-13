import { LIMITS, type ChatMessage } from '@sawadee/shared';

const MAX_LINES = 8;

/**
 * Journal de discussion (en bas à gauche) et champ de saisie.
 * Entrée ouvre le champ, Entrée envoie, Échap ferme.
 * Les messages sont insérés avec textContent : jamais interprétés comme du HTML.
 */
export class ChatUI {
  private readonly log = document.getElementById('chat-log')!;
  private readonly form = document.getElementById('chat-form') as HTMLFormElement;
  private readonly input = document.getElementById('chat-input') as HTMLInputElement;
  private readonly button = document.getElementById('chat-button')!;
  private enabled = false;

  constructor(private readonly onSend: (text: string) => void, private readonly onFocusChange: (typing: boolean) => void) {
    this.input.maxLength = LIMITS.chatLength;
    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      if (e.code === 'Enter' && document.activeElement !== this.input) {
        e.preventDefault();
        this.open();
      } else if (e.code === 'Escape' && document.activeElement === this.input) {
        this.close();
      }
    });
    this.form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = this.input.value.trim();
      if (text) this.onSend(text);
      this.input.value = '';
      this.close();
    });
    this.input.addEventListener('blur', () => this.close());
    this.button.addEventListener('click', () => this.open());
  }

  enable(): void {
    this.enabled = true;
    this.button.classList.add('visible');
  }

  push(message: ChatMessage): void {
    const line = document.createElement('div');
    line.className = `chat-line ${message.kind}`;
    if (message.kind !== 'systeme') {
      const name = document.createElement('span');
      name.className = 'chat-name';
      name.textContent = message.kind === 'automate' ? `⚙ ${message.name}` : message.name;
      line.append(name, ' ');
    }
    line.append(document.createTextNode(message.text));
    this.log.append(line);
    while (this.log.children.length > MAX_LINES) this.log.firstElementChild?.remove();
    // Les lignes s'estompent après un moment
    setTimeout(() => line.classList.add('old'), 20000);
  }

  private open(): void {
    this.form.classList.add('visible');
    this.input.focus();
    this.onFocusChange(true);
  }

  private close(): void {
    this.form.classList.remove('visible');
    if (document.activeElement === this.input) this.input.blur();
    this.onFocusChange(false);
  }
}
