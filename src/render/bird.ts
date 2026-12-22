import * as THREE from 'three';
import { CONFIG } from '../config';
import type { Game } from '../core/game';

/**
 * Pássaro de papel e argila: corpo arredondado, barriga, olhos com brilho,
 * bico, crista, cauda e asas que batem. Inclina conforme a velocidade e
 * estica/achata de leve ao bater asas.
 */
export class BirdView {
  readonly group = new THREE.Group();

  private wingNear: THREE.Group;
  private wingFar: THREE.Group;
  private flapPhase = 0;
  private tilt = 0;

  constructor(scene: THREE.Scene) {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xffc93c,
      roughness: 0.85,
      metalness: 0,
    });
    const bellyMat = new THREE.MeshStandardMaterial({
      color: 0xfff1c9,
      roughness: 0.9,
      metalness: 0,
    });
    const beakMat = new THREE.MeshStandardMaterial({
      color: 0xff6b4a,
      roughness: 0.7,
      metalness: 0,
    });
    const eyeWhiteMat = new THREE.MeshStandardMaterial({
      color: 0xfffdf5,
      roughness: 0.4,
      metalness: 0,
    });
    const pupilMat = new THREE.MeshStandardMaterial({
      color: 0x2a1f4f,
      roughness: 0.35,
      metalness: 0,
    });
    const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    // Corpo
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 24, 18), bodyMat);
    body.scale.set(1.08, 0.95, 0.92);
    body.castShadow = true;
    this.group.add(body);

    // Barriga
    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 16), bellyMat);
    belly.position.set(0.06, -0.16, 0.14);
    belly.scale.set(1, 0.85, 0.9);
    this.group.add(belly);

    // Olhos (brilho: esfera branca pequena e emissiva)
    for (const side of [1, -1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), eyeWhiteMat);
      eye.position.set(0.24, 0.16, 0.17 * side);
      this.group.add(eye);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), pupilMat);
      pupil.position.set(0.31, 0.17, 0.21 * side);
      this.group.add(pupil);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), glintMat);
      glint.position.set(0.335, 0.21, 0.235 * side);
      this.group.add(glint);
    }

    // Bico
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 12), beakMat);
    beak.rotation.z = -Math.PI / 2;
    beak.position.set(0.5, -0.02, 0);
    beak.castShadow = true;
    this.group.add(beak);

    // Crista: pipocas fofinhas no topo da cabeça
    const puffGeo = new THREE.SphereGeometry(0.085, 10, 8);
    const puffs: Array<[number, number, number, number]> = [
      [0.02, 0.44, 0, 1],
      [0.14, 0.4, 0.06, 0.8],
      [0.12, 0.41, -0.06, 0.75],
    ];
    for (const [px, py, pz, s] of puffs) {
      const puff = new THREE.Mesh(puffGeo, bellyMat);
      puff.position.set(px, py, pz);
      puff.scale.setScalar(s);
      this.group.add(puff);
    }

    // Cauda
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.32, 8), bodyMat);
    tail.rotation.z = Math.PI / 2 + 0.45;
    tail.position.set(-0.48, 0.1, 0);
    tail.castShadow = true;
    this.group.add(tail);

    // Asas (pivotam no ombro; a de perto e a de longe batem em espelho)
    const wingGeo = new THREE.SphereGeometry(0.2, 14, 10);
    const wingNearMat = new THREE.MeshStandardMaterial({
      color: 0xffc93c,
      roughness: 0.85,
      metalness: 0,
    });
    const wingFarMat = new THREE.MeshStandardMaterial({
      color: 0xe8b32e,
      roughness: 0.85,
      metalness: 0,
    });
    this.wingNear = new THREE.Group();
    this.wingNear.position.set(-0.02, 0.1, 0.26);
    const nearWing = new THREE.Mesh(wingGeo, wingNearMat);
    nearWing.scale.set(1.5, 0.28, 1);
    nearWing.position.z = 0.2;
    nearWing.castShadow = true;
    this.wingNear.add(nearWing);
    this.group.add(this.wingNear);

    this.wingFar = new THREE.Group();
    this.wingFar.position.set(-0.02, 0.1, -0.26);
    const farWing = new THREE.Mesh(wingGeo, wingFarMat);
    farWing.scale.set(1.5, 0.28, 1);
    farWing.position.z = -0.2;
    this.wingFar.add(farWing);
    this.group.add(this.wingFar);

    this.group.position.set(CONFIG.physics.birdX, CONFIG.readyFloat.baseY, 0);
    scene.add(this.group);
  }

  update(game: Game, dt: number): void {
    const y = game.getBirdRenderY();
    this.group.position.set(CONFIG.physics.birdX, y, 0);

    // Inclinação conforme a velocidade (suavizada).
    const falling = game.phase === 'dying' || game.phase === 'gameover';
    const targetTilt = falling
      ? -1.05
      : THREE.MathUtils.clamp(game.bird.vy * 0.05, -0.6, 0.42);
    this.tilt += (targetTilt - this.tilt) * Math.min(1, dt * 10);
    this.group.rotation.z = this.tilt;

    // Estica e achata de leve ao bater asas.
    const pulse = game.flapPulse;
    this.group.scale.set(1 - 0.1 * pulse, 1 + 0.16 * pulse, 1 - 0.1 * pulse);

    // Asas: bate rápido depois de uma batida; devagar em menu/ready.
    const idle = game.phase === 'menu' || game.phase === 'ready';
    const rate = idle ? 5.5 : 13;
    this.flapPhase += dt * rate * (pulse > 0 ? 2.1 : 1);
    const amp = idle ? 0.4 : 0.8;
    const angle = Math.sin(this.flapPhase) * amp - 0.12;
    this.wingNear.rotation.x = -angle;
    this.wingFar.rotation.x = angle;
  }
}