import * as THREE from 'three';
import type { CircleCollider } from '../world/plaza';
import type { Input } from './input';

const WALK_SPEED = 4.5;
const RUN_SPEED = 8.5;
const JUMP_SPEED = 6.5;
const GRAVITY = 20;
const PLAYER_RADIUS = 0.4;

/**
 * Déplacement du joueur : la direction est relative à la caméra (avancer = s'éloigner
 * de la caméra), la vitesse est lissée pour éviter les à-coups, et les collisions sont
 * résolues en repoussant le joueur hors des obstacles circulaires.
 *
 * Cette logique ne dépend pas du rendu : elle pourra être reprise telle quelle côté
 * serveur pour le multijoueur (phase 2).
 */
export class PlayerController {
  readonly position = new THREE.Vector3();
  readonly velocity = new THREE.Vector3();
  heading: number;
  grounded = true;
  private verticalSpeed = 0;

  constructor(spawn: THREE.Vector3, heading: number) {
    this.position.copy(spawn);
    this.heading = heading;
  }

  get horizontalSpeed(): number {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  update(dt: number, input: Input, cameraYaw: number, colliders: CircleCollider[], boundary: number): void {
    const move = input.moveVector();
    const speed = input.isRunning() ? RUN_SPEED : WALK_SPEED;

    // Repère de la caméra projeté au sol
    const forwardX = -Math.sin(cameraYaw);
    const forwardZ = -Math.cos(cameraYaw);
    const rightX = Math.cos(cameraYaw);
    const rightZ = -Math.sin(cameraYaw);
    const wishX = (forwardX * move.y + rightX * move.x) * speed;
    const wishZ = (forwardZ * move.y + rightZ * move.x) * speed;

    // Accélération plus faible en l'air : on contrôle moins un saut
    const response = this.grounded ? 12 : 3;
    const blend = 1 - Math.exp(-response * dt);
    this.velocity.x += (wishX - this.velocity.x) * blend;
    this.velocity.z += (wishZ - this.velocity.z) * blend;

    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;

    if (this.grounded && input.consumeJump()) {
      this.verticalSpeed = JUMP_SPEED;
      this.grounded = false;
    }
    this.verticalSpeed -= GRAVITY * dt;
    this.position.y += this.verticalSpeed * dt;
    if (this.position.y <= 0) {
      this.position.y = 0;
      this.verticalSpeed = 0;
      this.grounded = true;
    }

    this.resolveCollisions(colliders, boundary);

    // Le personnage pivote doucement vers sa direction de marche
    if (this.horizontalSpeed > 0.3) {
      const target = Math.atan2(this.velocity.x, this.velocity.z);
      const delta = Math.atan2(Math.sin(target - this.heading), Math.cos(target - this.heading));
      this.heading += delta * (1 - Math.exp(-14 * dt));
    }
  }

  private resolveCollisions(colliders: CircleCollider[], boundary: number): void {
    for (const c of colliders) {
      const dx = this.position.x - c.x;
      const dz = this.position.z - c.z;
      const distance = Math.hypot(dx, dz);
      const min = c.radius + PLAYER_RADIUS;
      if (distance < min && distance > 1e-6) {
        this.position.x = c.x + (dx / distance) * min;
        this.position.z = c.z + (dz / distance) * min;
      }
    }
    const fromCenter = Math.hypot(this.position.x, this.position.z);
    const max = boundary - PLAYER_RADIUS;
    if (fromCenter > max) {
      this.position.x *= max / fromCenter;
      this.position.z *= max / fromCenter;
    }
  }
}
