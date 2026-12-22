import * as THREE from 'three';
import { createRng } from '../core/rng';

interface ParallaxLayer {
  group: THREE.Group;
  /** Fração da velocidade dos obstáculos. */
  factor: number;
  /** Largura de cada cópia (período de repetição). */
  copyWidth: number;
}

interface Cloud {
  group: THREE.Group;
  drift: number;
}

/**
 * Céu com gradiente, sol, montanhas, colinas com árvores e nuvens.
 * Cada camada usa cópias além do bordo esquerdo/direito para cobrir toda
 * a largura visível com sobra em qualquer proporção, e a base das silhuetas
 * desce bem abaixo do chão, ficando escondida atrás da grama.
 */
export class BackgroundView {
  private layers: ParallaxLayer[] = [];
  private clouds: Cloud[] = [];

  constructor(scene: THREE.Scene) {
    this.buildSky(scene);
    this.buildSun(scene);
    this.layers.push(this.buildMountainLayer(scene));
    this.layers.push(this.buildHillLayer(scene));
    this.buildClouds(scene);
  }

  private buildSky(scene: THREE.Scene): void {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, '#3B2E7E');
      grad.addColorStop(0.32, '#6B4E9E');
      grad.addColorStop(0.5, '#FF9E7A');
      grad.addColorStop(0.68, '#FFB98F');
      grad.addColorStop(1, '#FFD9B8');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 2, 256);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(420, 200),
      new THREE.MeshBasicMaterial({ map: texture, fog: false }),
    );
    sky.position.set(0, 0, -95);
    scene.add(sky);
  }

  private buildSun(scene: THREE.Scene): void {
    const sun = new THREE.Mesh(
      new THREE.CircleGeometry(2.8, 32),
      new THREE.MeshBasicMaterial({ color: 0xffe3a3, fog: false }),
    );
    sun.position.set(7.5, 9.6, -88);
    scene.add(sun);
    const glow = new THREE.Mesh(
      new THREE.CircleGeometry(5.6, 32),
      new THREE.MeshBasicMaterial({
        color: 0xffe3a3,
        transparent: true,
        opacity: 0.32,
        fog: false,
      }),
    );
    glow.position.set(7.5, 9.6, -88.5);
    scene.add(glow);
  }

  /**
   * Montanhas distantes (#7A5BA6). A silhueta começa e termina na mesma
   * altura, então as cópias se emendam sem emenda visível.
   */
  private buildMountainLayer(scene: THREE.Scene): ParallaxLayer {
    const group = new THREE.Group();
    const copyWidth = 90;
    const copies = 4;
    const material = new THREE.MeshBasicMaterial({ color: 0x7a5ba6 });
    const rng = createRng(20241225);
    const steps = 16;
    const edgeHeight = 2.2 + rng.range(0, 1.6);
    for (let c = 0; c < copies; c++) {
      const shape = new THREE.Shape();
      shape.moveTo(0, -10);
      shape.lineTo(0, edgeHeight);
      for (let i = 1; i < steps; i++) {
        const x = (copyWidth * i) / steps;
        const peak = 3.2 + rng.range(0, 4.2) * (i % 2 === 0 ? 1 : 0.35);
        shape.lineTo(x - copyWidth / steps / 2, peak);
        shape.lineTo(x, 2.2 + rng.range(0, 1.6));
      }
      shape.lineTo(copyWidth, edgeHeight);
      shape.lineTo(copyWidth, -10);
      shape.closePath();
      const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), material);
      mesh.position.x = (c - 1) * copyWidth;
      group.add(mesh);
    }
    group.position.z = -55;
    scene.add(group);
    return { group, factor: 0.06, copyWidth };
  }

  /**
   * Colinas perto (#4E3B7F) com árvores em InstancedMesh. A altura das
   * árvores acompanha a função das colinas, periódica no período da cópia
   * para emendar sem emenda.
   */
  private buildHillLayer(scene: THREE.Scene): ParallaxLayer {
    const group = new THREE.Group();
    const copyWidth = 60;
    const copies = 4;
    const hillMat = new THREE.MeshBasicMaterial({ color: 0x4e3b7f });
    const treeMat = new THREE.MeshStandardMaterial({
      color: 0x3f6b4a,
      roughness: 0.9,
      metalness: 0,
    });
    const treeGeo = new THREE.ConeGeometry(0.5, 1.5, 7);
    const rng = createRng(777);
    const phase1 = rng.range(0, Math.PI * 2);
    const phase2 = rng.range(0, Math.PI * 2);
    const w1 = (Math.PI * 2 * 2) / copyWidth;
    const w2 = (Math.PI * 2 * 5) / copyWidth;
    const hillHeight = (x: number): number =>
      Math.max(
        0.9,
        1.7 +
          0.8 * Math.sin(x * w1 + phase1) +
          0.5 * Math.sin(x * w2 + phase2),
      );

    for (let c = 0; c < copies; c++) {
      const shape = new THREE.Shape();
      const steps = 30;
      shape.moveTo(0, -10);
      shape.lineTo(0, hillHeight(0));
      for (let i = 1; i < steps; i++) {
        const x = (copyWidth * i) / steps;
        shape.lineTo(x, hillHeight(x));
      }
      shape.lineTo(copyWidth, hillHeight(copyWidth));
      shape.lineTo(copyWidth, -10);
      shape.closePath();
      const hill = new THREE.Mesh(new THREE.ShapeGeometry(shape), hillMat);
      const sub = new THREE.Group();
      sub.add(hill);

      // Árvores instadas, apoiadas na função das colinas.
      const treeCount = 14;
      const trees = new THREE.InstancedMesh(treeGeo, treeMat, treeCount);
      const matrix = new THREE.Matrix4();
      for (let t = 0; t < treeCount; t++) {
        const x = 2 + (t / treeCount) * (copyWidth - 4) + rng.range(-1.5, 1.5);
        const s = rng.range(0.7, 1.3);
        matrix.makeScale(s, s, s);
        matrix.setPosition(x, hillHeight(x) + 0.55 * s, 0.5);
        trees.setMatrixAt(t, matrix);
      }
      trees.instanceMatrix.needsUpdate = true;
      sub.add(trees);

      sub.position.x = (c - 1) * copyWidth;
      group.add(sub);
    }
    group.position.z = -30;
    scene.add(group);
    return { group, factor: 0.18, copyWidth };
  }

  private buildClouds(scene: THREE.Scene): void {
    const rng = createRng(31337);
    const cloudMat = new THREE.MeshBasicMaterial({
      color: 0xfff6e5,
      transparent: true,
      opacity: 0.72,
      fog: false,
    });
    const puffGeo = new THREE.SphereGeometry(1, 12, 10);
    for (let i = 0; i < 6; i++) {
      const cloud = new THREE.Group();
      const puffs = 3 + Math.floor(rng.range(0, 2));
      for (let p = 0; p < puffs; p++) {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        const s = rng.range(0.9, 1.9);
        puff.scale.set(s * 1.3, s * 0.55, s * 0.8);
        puff.position.set(p * rng.range(1.2, 1.8) - puffs * 0.7, rng.range(-0.2, 0.2), 0);
        cloud.add(puff);
      }
      cloud.position.set(
        rng.range(-55, 55),
        rng.range(7, 12.5),
        -20 - rng.range(0, 25),
      );
      scene.add(cloud);
      this.clouds.push({ group: cloud, drift: rng.range(0.08, 0.2) });
    }
  }

  /**
   * Paralaxe: cada camada anda na sua fração da velocidade dos obstáculos.
   * Com cópias em [-W, 2W] e group.x em (-W, 0], a cobertura é sempre
   * [-2W, 3W], larga o bastante para qualquer proporção de tela.
   */
  update(speed: number, dt: number): void {
    for (const layer of this.layers) {
      layer.group.position.x -= speed * layer.factor * dt;
      if (layer.group.position.x <= -layer.copyWidth) {
        layer.group.position.x += layer.copyWidth;
      }
    }
    for (const cloud of this.clouds) {
      cloud.group.position.x -= (speed * 0.25 + cloud.drift) * dt;
      if (cloud.group.position.x < -58) {
        cloud.group.position.x += 116;
      }
    }
  }
}