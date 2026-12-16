import * as THREE from 'three';
import { decodeLook, type AvatarState } from '@sawadee/shared';
import { Avatar } from '../player/avatar';
import { AutomatonFigure } from '../player/automaton';
import { Nameplate } from '../ui/sprites';

/**
 * Un personnage piloté par le serveur : autre joueur ou automate.
 * Le serveur envoie des positions environ 20 fois par seconde ; entre deux messages,
 * on glisse en douceur vers la dernière position connue (lissage exponentiel)
 * pour éviter les saccades.
 */
export class RemoteEntity {
  readonly object = new THREE.Group();
  readonly nameplate: Nameplate;
  readonly automaton: boolean;
  private avatar?: Avatar;
  private look = '';
  private readonly figure?: AutomatonFigure;
  private readonly target = new THREE.Vector3();
  private targetHeading = 0;
  private speed = 0;

  constructor(state: AvatarState) {
    this.automaton = state.kind === 'automate';
    if (this.automaton) {
      this.figure = new AutomatonFigure(state.coat);
      this.object.add(this.figure.object);
    } else {
      this.dress(state.look);
    }
    this.nameplate = new Nameplate(state.name, this.automaton, this.automaton ? 2.45 : 2.5);
    this.object.add(this.nameplate.object);
    this.object.position.set(state.x, state.y, state.z);
    this.object.rotation.y = state.heading;
    this.sync(state);
  }

  /** (Re)construit l'avatar d'un joueur quand son apparence change. */
  private dress(look: string): void {
    this.look = look;
    if (this.avatar) {
      this.object.remove(this.avatar.object);
      this.avatar.dispose();
    }
    this.avatar = new Avatar(decodeLook(look));
    this.object.add(this.avatar.object);
  }

  sync(state: AvatarState): void {
    if (!this.automaton && state.look !== this.look) this.dress(state.look);
    this.target.set(state.x, state.y, state.z);
    this.targetHeading = state.heading;
    this.speed = state.speed;
  }

  update(dt: number, camera: THREE.Camera): void {
    const blend = 1 - Math.exp(-12 * dt);
    this.object.position.lerp(this.target, blend);
    const delta = Math.atan2(
      Math.sin(this.targetHeading - this.object.rotation.y),
      Math.cos(this.targetHeading - this.object.rotation.y),
    );
    this.object.rotation.y += delta * blend;

    if (this.avatar) this.avatar.update(dt, this.speed, this.object.position.y > 0.05);
    if (this.figure) this.figure.update(dt, this.speed);
    this.nameplate.update(dt, camera.position.distanceTo(this.object.position));
  }

  dispose(): void {
    this.nameplate.dispose();
  }
}
