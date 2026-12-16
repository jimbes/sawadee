import * as THREE from 'three';
import type { Look } from '@sawadee/shared';
import type { Input } from '../player/input';
import { createDocks, type Docks } from './docks';
import { angleDelta, GliderModel, GliderPhysics } from './glider';
import { RaceHud } from './hud';
import { formatTime, GhostPlayer, GhostRecorder, loadRecord, saveRecord, type RaceRecord } from './records';
import { Track } from './track';

const CIRCUIT_ID = 'docks';
const LAPS = 3;
const COUNTDOWN = 3; // s
/** Le glisseur part juste après la ligne : le premier passage compte comme la fin du tour 1. */
const SPAWN_INDEX = 6;
const BASE_FOV = 62;

type Phase = 'countdown' | 'running' | 'finished';

/**
 * Une course contre la montre sur le Circuit des Docks, en solo : 3 tours, des arches
 * de pointage, un record et le fantôme de la meilleure course.
 *
 * Le mode course possède sa propre scène (piste, port, glisseurs), son affichage et sa
 * caméra de poursuite. La boucle principale lui confie la main tant qu'il est actif.
 */
export class RaceMode {
  readonly object = new THREE.Group();
  private readonly track = new Track();
  private readonly docks: Docks = createDocks();
  private readonly physics = new GliderPhysics(this.track);
  private glider: GliderModel;
  private readonly ghost = new GliderModel(undefined, true);
  private readonly hud: RaceHud;

  private phase: Phase = 'countdown';
  private clock = 0;
  private raceTime = 0;
  /** Temps du fantôme : il continue sa course même quand on a fini la nôtre. */
  private ghostTime = 0;
  private lapStart = 0;
  private lapsDone = 0;
  private nextGate = 0;
  private splits: number[] = [];
  private lapTimes: number[] = [];
  private progress = 0;
  private lastIndex = 0;
  private wrongWayTime = 0;

  private record: RaceRecord = loadRecord(CIRCUIT_ID);
  private recorder = new GhostRecorder();
  private ghostPlayer: GhostPlayer | null = null;

  private readonly cameraPosition = new THREE.Vector3();
  private cameraHeading = 0;
  private cameraReady = false;

  constructor(
    look: Look,
    private readonly onExit: () => void,
  ) {
    this.glider = new GliderModel(look);
    this.object.add(this.track.object, this.docks.object, this.glider.object, this.ghost.object);
    if (this.glider.smoke) this.object.add(this.glider.smoke.object);
    this.hud = new RaceHud(LAPS, { onRestart: () => this.start(), onExit: () => this.onExit() });
    this.object.visible = false;
  }

  /** Repeint le glisseur (et habille le pilote) après un passage au vestiaire. */
  setLook(look: Look): void {
    this.object.remove(this.glider.object);
    if (this.glider.smoke) this.object.remove(this.glider.smoke.object);
    this.glider.dispose();
    this.glider = new GliderModel(look);
    this.object.add(this.glider.object);
    if (this.glider.smoke) this.object.add(this.glider.smoke.object);
  }

  /** Position du glisseur, pour que l'ombre du soleil le suive. */
  get focus(): THREE.Vector3 {
    return this.physics.position;
  }

  setVisible(visible: boolean): void {
    this.object.visible = visible;
    this.hud.show(visible);
  }

  /** (Re)lance une course depuis la grille de départ. */
  start(): void {
    this.record = loadRecord(CIRCUIT_ID);
    this.ghostPlayer = this.record.ghost ? new GhostPlayer(this.record.ghost) : null;
    this.recorder = new GhostRecorder();
    this.physics.reset(SPAWN_INDEX, 0);
    this.phase = 'countdown';
    this.clock = 0;
    this.raceTime = 0;
    this.ghostTime = 0;
    this.lapStart = 0;
    this.lapsDone = 0;
    this.lapTimes = [];
    this.startLap();
    this.lastIndex = this.physics.trackIndex;
    this.progress = this.lastIndex;
    this.wrongWayTime = 0;
    this.cameraReady = false;
    this.hud.reset(this.record.bestTotal);
    this.hud.setCountdown('');
    this.placeGhost(0);
  }

  update(dt: number, time: number, input: Input, camera: THREE.PerspectiveCamera): void {
    if (input.consumePress('Escape')) {
      this.onExit();
      return;
    }
    if (input.consumePress('KeyR')) this.start();
    input.consumeLook();
    input.consumeZoom();
    input.consumeJump();

    this.clock += dt;
    const move = input.moveVector();
    let controls = { throttle: move.y, steer: move.x, boost: input.isRunning() };

    if (this.phase === 'countdown') {
      const remaining = COUNTDOWN - this.clock;
      this.hud.setCountdown(remaining > 0 ? String(Math.ceil(remaining)) : '');
      if (remaining <= 0) {
        this.phase = 'running';
        this.hud.setCountdown('Partez !');
      }
    } else if (this.phase === 'running') {
      this.raceTime += dt;
      this.ghostTime += dt;
    } else {
      this.ghostTime += dt;
      controls = { throttle: this.physics.speed > 6 ? -0.25 : 0, steer: 0, boost: false };
    }

    this.physics.update(dt, controls, this.phase === 'countdown');
    if (this.phase === 'running') {
      this.trackProgress();
      this.recorder.push(this.raceTime, { ...this.physics.position, heading: this.physics.heading, roll: this.physics.roll });
      this.checkWrongWay(dt);
    }

    this.glider.object.position.copy(this.physics.position);
    this.glider.object.rotation.y = this.physics.heading;
    this.glider.update(dt, this.physics);
    this.placeGhost(this.ghostTime);
    this.docks.update(time, dt);

    this.hud.setTime(this.raceTime);
    this.hud.setGauges(this.physics.speed, this.physics.steam, this.physics.boosting);
    this.hud.update(dt);
    this.updateCamera(dt, camera);
  }

  /** Remet la caméra comme la place l'attend. */
  releaseCamera(camera: THREE.PerspectiveCamera): void {
    camera.fov = 60;
    camera.updateProjectionMatrix();
  }

  // -------------------------------------------------------------------------

  private startLap(): void {
    this.nextGate = 0;
    this.splits = [];
    this.track.checkpoints.forEach((gate, i) => gate.setState(i === 0 ? 'next' : 'idle'));
    this.track.finishGate.setState('idle');
  }

  /**
   * Progression le long de la piste, en échantillons, sans retour à zéro à chaque tour :
   * reculer la fait diminuer, il faut donc vraiment faire le tour pour le valider.
   */
  private trackProgress(): void {
    const n = this.track.count;
    let delta = this.physics.trackIndex - this.lastIndex;
    if (delta > n / 2) delta -= n;
    if (delta < -n / 2) delta += n;
    this.progress += delta;
    this.lastIndex = this.physics.trackIndex;

    const lapBase = this.lapsDone * n;
    const gate = this.track.checkpoints[this.nextGate];
    if (gate && this.progress >= lapBase + gate.index) this.passGate();
    if (this.nextGate >= this.track.checkpoints.length && this.progress >= lapBase + n) this.completeLap();
  }

  private passGate(): void {
    const split = this.raceTime - this.lapStart;
    const best = this.record.bestLapSplits?.[this.nextGate];
    if (best !== undefined) this.hud.flashDelta('Arche', split - best);
    this.splits.push(split);
    this.physics.steam = Math.min(1, this.physics.steam + 0.25); // chaque arche recharge la vapeur

    this.track.checkpoints[this.nextGate].setState('passed');
    this.nextGate++;
    const following = this.track.checkpoints[this.nextGate];
    if (following) following.setState('next');
    else this.track.finishGate.setState('next');
  }

  private completeLap(): void {
    const lapTime = this.raceTime - this.lapStart;
    this.lapTimes.push(lapTime);
    this.splits.push(lapTime);
    const previousBestLap = this.record.bestLap;
    if (previousBestLap === null || lapTime < previousBestLap) {
      this.record.bestLap = lapTime;
      this.record.bestLapSplits = [...this.splits];
      this.hud.flash(`Meilleur tour ! ${formatTime(lapTime)}`, 'ahead', 3);
    } else {
      this.hud.flashDelta(`Tour ${this.lapsDone + 1}`, lapTime - previousBestLap);
    }

    this.lapsDone++;
    this.lapStart = this.raceTime;
    if (this.lapsDone >= LAPS) {
      this.finish();
      return;
    }
    this.hud.setLap(this.lapsDone + 1);
    if (this.lapsDone === LAPS - 1) window.setTimeout(() => this.phase === 'running' && this.hud.flash('Dernier tour !', 'warning'), 2300);
    this.startLap();
  }

  private finish(): void {
    this.phase = 'finished';
    this.track.finishGate.setState('passed');
    const total = this.raceTime;
    const previousBest = this.record.bestTotal;
    const newRecord = previousBest === null || total < previousBest;
    if (newRecord) {
      this.record.bestTotal = total;
      this.record.ghost = this.recorder.data();
    }
    saveRecord(CIRCUIT_ID, this.record);
    this.hud.showResults({ total, laps: this.lapTimes, bestLap: Math.min(...this.lapTimes), newRecord, previousBest });
  }

  private checkWrongWay(dt: number): void {
    this.wrongWayTime = this.physics.wrongWay() ? this.wrongWayTime + dt : 0;
    if (this.wrongWayTime > 0.8) {
      this.hud.flash('Mauvais sens !', 'warning', 1.2);
      this.wrongWayTime = -0.6; // ne pas répéter le message à chaque image
    }
  }

  private placeGhost(time: number): void {
    const pose = this.ghostPlayer?.sample(time) ?? null;
    this.ghost.object.visible = pose !== null;
    if (!pose) return;
    this.ghost.object.position.set(pose.x, pose.y, pose.z);
    this.ghost.object.rotation.y = pose.heading;
    this.ghost.update(0.016, { speed: 30, roll: pose.roll, pitch: 0, boosting: false });
  }

  /** Caméra de poursuite : derrière et au-dessus du glisseur, un peu plus loin quand il accélère. */
  private updateCamera(dt: number, camera: THREE.PerspectiveCamera): void {
    const p = this.physics.position;
    const speed = Math.max(0, this.physics.speed);
    if (!this.cameraReady) this.cameraHeading = this.physics.heading;
    this.cameraHeading += angleDelta(this.cameraHeading, this.physics.heading) * (1 - Math.exp(-5 * dt));

    const distance = 8.5 + speed * 0.07;
    const height = 3.6 + speed * 0.02;
    const desired = new THREE.Vector3(
      p.x - Math.sin(this.cameraHeading) * distance,
      p.y + height,
      p.z - Math.cos(this.cameraHeading) * distance,
    );
    if (!this.cameraReady) {
      this.cameraPosition.copy(desired);
      this.cameraReady = true;
    } else {
      this.cameraPosition.lerp(desired, 1 - Math.exp(-9 * dt));
    }
    camera.position.copy(this.cameraPosition);
    if (this.physics.impact > 0.05) {
      const shake = this.physics.impact * 0.35;
      camera.position.add(new THREE.Vector3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, 0));
    }
    camera.lookAt(p.x + Math.sin(this.cameraHeading) * 8, p.y + 1.4, p.z + Math.cos(this.cameraHeading) * 8);

    const targetFov = BASE_FOV + Math.min(speed / 48, 1) * 12 + (this.physics.boosting ? 4 : 0);
    camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-4 * dt));
    camera.updateProjectionMatrix();
  }
}
