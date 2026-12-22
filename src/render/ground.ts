import * as THREE from 'three';
import { createRng } from '../core/rng';

const SEGMENT_WIDTH = 8;
const SEGMENT_COUNT = 12;
const TRACK_WIDTH = SEGMENT_WIDTH * SEGMENT_COUNT;
const LEFT_EDGE = -TRACK_WIDTH / 2;

// A grama termina em z = GRASS_NEAR (borda nítida); à frente dela, uma
// parede vertical de terra cobre a base da tela, paralela à borda inferior.
// O valor calibra a faixa para ~6-8% da altura da tela em qualquer proporção.
const GRASS_NEAR = 3.2;
const GRASS_FAR = -14;
const GRASS_DEPTH = GRASS_NEAR - GRASS_FAR;
const GRASS_CENTER_Z = (GRASS_NEAR + GRASS_FAR) / 2;

interface Segment {
  group: THREE.Group;
}

const STONE_COLORS = [0xa79b8b, 0x8f8272, 0xc0b4a4];
const FLOWER_COLORS = [0xff6b4a, 0xffe3a3, 0xff9e7a, 0xffd24a, 0xfff1c9];
const TUFT_COLORS = [0x6fa23c, 0x8bc34a, 0xa5d66a, 0x5c8f33];

/**
 * Chão em blocos que se movem na velocidade dos obstáculos: grama, terra,
 * decorações em InstancedMesh (pedras, flores e tufos com variação de cor)
 * e uma faixa de terra frontal estática, paralela à base da tela.
 * As decorações ficam atrás do plano do pássaro (z < 0), então nunca o
 * cobrem nem a abertura.
 */
export class GroundView {
  private segments: Segment[] = [];

  constructor(scene: THREE.Scene) {
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x8bc34a,
      roughness: 0.95,
      metalness: 0,
    });
    const dirtMat = new THREE.MeshStandardMaterial({
      color: 0xc98b5b,
      roughness: 1,
      metalness: 0,
    });
    const grassGeo = new THREE.BoxGeometry(SEGMENT_WIDTH + 0.06, 0.5, GRASS_DEPTH);
    const dirtGeo = new THREE.BoxGeometry(SEGMENT_WIDTH + 0.06, 2.4, GRASS_DEPTH);

    // Faixa de terra frontal: parede vertical facing a câmera, largura total,
    // ocupando ~7% da altura da tela em qualquer proporção (FOV vertical fixo).
    const frontDirt = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 1.02),
      new THREE.MeshStandardMaterial({ color: 0xc98b5b, roughness: 1, metalness: 0 }),
    );
    frontDirt.position.set(0, -0.49, GRASS_NEAR + 0.01);
    scene.add(frontDirt);

    const stoneGeo = new THREE.IcosahedronGeometry(0.16, 0);
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 1,
      metalness: 0,
    });
    const flowerGeo = new THREE.ConeGeometry(0.09, 0.24, 6);
    const flowerMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.8,
      metalness: 0,
    });
    const tuftGeo = new THREE.ConeGeometry(0.1, 0.34, 5);
    const tuftMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0,
    });

    const rng = createRng(90210);
    const matrix = new THREE.Matrix4();
    const quaternion = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const color = new THREE.Color();

    const pick = (list: number[]): number =>
      list[Math.floor(rng.range(0, list.length))];

    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const group = new THREE.Group();
      group.position.x = LEFT_EDGE + SEGMENT_WIDTH / 2 + i * SEGMENT_WIDTH;

      const grass = new THREE.Mesh(grassGeo, grassMat);
      grass.position.y = -0.25;
      grass.position.z = GRASS_CENTER_Z;
      grass.receiveShadow = true;
      group.add(grass);

      const dirt = new THREE.Mesh(dirtGeo, dirtMat);
      dirt.position.y = -1.7;
      dirt.position.z = GRASS_CENTER_Z;
      group.add(dirt);

      // Pedras instadas, com variação de cor e tamanho.
      const stones = new THREE.InstancedMesh(stoneGeo, stoneMat, 6);
      for (let s = 0; s < 6; s++) {
        const sc = rng.range(0.8, 1.8);
        position.set(rng.range(-3.4, 3.4), 0.06, rng.range(-13, -1));
        euler.set(rng.range(0, Math.PI), rng.range(0, Math.PI), rng.range(0, Math.PI));
        quaternion.setFromEuler(euler);
        scale.setScalar(sc);
        matrix.compose(position, quaternion, scale);
        stones.setMatrixAt(s, matrix);
        stones.setColorAt(s, color.setHex(pick(STONE_COLORS)));
      }
      stones.instanceMatrix.needsUpdate = true;
      if (stones.instanceColor) stones.instanceColor.needsUpdate = true;
      group.add(stones);

      // Flores instadas, maiores e com variação de cor.
      const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, 9);
      for (let f = 0; f < 9; f++) {
        position.set(rng.range(-3.4, 3.4), 0.12, rng.range(-13, -1));
        quaternion.identity();
        scale.set(rng.range(0.9, 1.7), rng.range(0.9, 1.6), rng.range(0.9, 1.7));
        matrix.compose(position, quaternion, scale);
        flowers.setMatrixAt(f, matrix);
        flowers.setColorAt(f, color.setHex(pick(FLOWER_COLORS)));
      }
      flowers.instanceMatrix.needsUpdate = true;
      if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
      group.add(flowers);

      // Tufos de grama instados.
      const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, 12);
      for (let t = 0; t < 12; t++) {
        position.set(rng.range(-3.5, 3.5), 0.16, rng.range(-13, -1));
        euler.set(rng.range(-0.2, 0.2), rng.range(0, Math.PI), rng.range(-0.2, 0.2));
        quaternion.setFromEuler(euler);
        scale.set(rng.range(0.8, 1.6), rng.range(0.8, 1.7), rng.range(0.8, 1.6));
        matrix.compose(position, quaternion, scale);
        tufts.setMatrixAt(t, matrix);
        tufts.setColorAt(t, color.setHex(pick(TUFT_COLORS)));
      }
      tufts.instanceMatrix.needsUpdate = true;
      if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
      group.add(tufts);

      scene.add(group);
      this.segments.push({ group });
    }
  }

  /** Move os blocos na velocidade dos obstáculos e recicla os que saem. */
  update(speed: number, dt: number): void {
    const dx = speed * dt;
    for (const segment of this.segments) {
      segment.group.position.x -= dx;
      if (segment.group.position.x < LEFT_EDGE) {
        segment.group.position.x += TRACK_WIDTH;
      }
    }
  }
}