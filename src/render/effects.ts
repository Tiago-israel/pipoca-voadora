import * as THREE from 'three';
import { CONFIG } from '../config';

const FEATHER_POOL = 36;
const RING_POOL = 4;

interface Feather {
  mesh: THREE.Mesh;
  active: boolean;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface Ring {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  active: boolean;
  t: number;
}

/**
 * Efeitos: penas ao bater asas e na batida, brilho ao pontuar.
 * Tudo reaproveitado de pools — nada é criado durante a partida.
 */
export class EffectsView {
  private feathers: Feather[] = [];
  private rings: Ring[] = [];
  private reducedMotion = false;

  constructor(scene: THREE.Scene) {
    const featherGeo = new THREE.SphereGeometry(0.07, 6, 5);
    const featherColors = [0xfff1c9, 0xffc93c, 0xffe3a3];
    for (let i = 0; i < FEATHER_POOL; i++) {
      const material = new THREE.MeshStandardMaterial({
        color: featherColors[i % featherColors.length],
        roughness: 0.9,
        metalness: 0,
      });
      const mesh = new THREE.Mesh(featherGeo, material);
      mesh.scale.set(1, 0.35, 1.5);
      mesh.visible = false;
      scene.add(mesh);
      this.feathers.push({
        mesh,
        active: false,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        life: 0,
        maxLife: 1,
        baseScale: 1,
      });
    }

    const ringGeo = new THREE.TorusGeometry(0.42, 0.05, 8, 28);
    for (let i = 0; i < RING_POOL; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: 0xffe3a3,
        transparent: true,
        opacity: 0,
        fog: false,
      });
      const mesh = new THREE.Mesh(ringGeo, material);
      mesh.visible = false;
      mesh.position.z = -0.15;
      scene.add(mesh);
      this.rings.push({ mesh, material, active: false, t: 0 });
    }
  }

  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  private spawnFeather(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    scale: number,
  ): void {
    for (const feather of this.feathers) {
      if (feather.active) continue;
      feather.active = true;
      feather.mesh.visible = true;
      feather.mesh.position.set(x, y, z);
      feather.mesh.rotation.set(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI,
      );
      feather.vx = vx;
      feather.vy = vy;
      feather.vz = vz;
      feather.rx = (Math.random() - 0.5) * 8;
      feather.ry = (Math.random() - 0.5) * 8;
      feather.life = life;
      feather.maxLife = life;
      feather.baseScale = scale;
      return;
    }
  }

  /** Penas soltas ao bater asas. */
  flapFeathers(y: number): void {
    const count = this.reducedMotion ? 1 : 2;
    const birdX = CONFIG.physics.birdX;
    for (let i = 0; i < count; i++) {
      this.spawnFeather(
        birdX - 0.15,
        y - 0.05,
        (Math.random() - 0.5) * 0.5,
        -1.6 - Math.random(),
        -0.4 + Math.random() * 0.8,
        (Math.random() - 0.5) * 0.4,
        0.65,
        0.8 + Math.random() * 0.5,
      );
    }
  }

  /** Explosão de penas na batida. */
  crashFeathers(y: number): void {
    const count = this.reducedMotion ? 6 : 12;
    const birdX = CONFIG.physics.birdX;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      this.spawnFeather(
        birdX,
        y,
        (Math.random() - 0.5) * 0.4,
        Math.cos(angle) * (1.5 + Math.random() * 2),
        Math.sin(angle) * 1.5 + 1.5,
        (Math.random() - 0.5) * 0.5,
        0.9,
        0.9 + Math.random() * 0.6,
      );
    }
  }

  /** Brilho ao pontuar: anel que expande e desaparece. */
  scoreRing(y: number): void {
    for (const ring of this.rings) {
      if (ring.active) continue;
      ring.active = true;
      ring.mesh.visible = true;
      ring.mesh.position.set(CONFIG.physics.birdX, y, -0.15);
      ring.t = 0;
      return;
    }
  }

  update(dt: number): void {
    for (const feather of this.feathers) {
      if (!feather.active) continue;
      feather.life -= dt;
      if (feather.life <= 0 || feather.mesh.position.y < -0.6) {
        feather.active = false;
        feather.mesh.visible = false;
        continue;
      }
      feather.vy -= 6.5 * dt;
      const drag = Math.max(0, 1 - 1.4 * dt);
      feather.vx *= drag;
      feather.vz *= drag;
      feather.mesh.position.x += feather.vx * dt;
      feather.mesh.position.y += feather.vy * dt;
      feather.mesh.position.z += feather.vz * dt;
      feather.mesh.rotation.x += feather.rx * dt;
      feather.mesh.rotation.y += feather.ry * dt;
      const k = Math.min(1, (feather.life / feather.maxLife) * 1.6);
      feather.mesh.scale.set(
        feather.baseScale * k,
        feather.baseScale * 0.35 * k,
        feather.baseScale * 1.5 * k,
      );
    }

    for (const ring of this.rings) {
      if (!ring.active) continue;
      ring.t += dt / 0.45;
      if (ring.t >= 1) {
        ring.active = false;
        ring.mesh.visible = false;
        continue;
      }
      const scale = 0.5 + ring.t * 1.4;
      ring.mesh.scale.setScalar(scale);
      ring.material.opacity = 0.9 * (1 - ring.t);
    }
  }
}