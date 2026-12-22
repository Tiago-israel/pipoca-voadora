import * as THREE from 'three';
import { CONFIG } from '../config';
import type { Obstacle, ObstacleField } from '../core/obstacles';

interface TowerView {
  group: THREE.Group;
  bottomCol: THREE.Mesh;
  topCol: THREE.Mesh;
  bottomRim: THREE.Mesh;
  topRim: THREE.Mesh;
  bottomBands: THREE.Mesh[];
  topBands: THREE.Mesh[];
  bottomWindows: THREE.Mesh[];
  topWindows: THREE.Mesh[];
}

// Faixas e janelas usam OFFSETS fixos (em unidades de mundo) medidos a
// partir da base de cada coluna, com tamanho e espaçamento constantes.
// Só desenhamos os itens que cabem na coluna, sem encostar nas faixas.
const BAND_OFFSETS = [0.35, 1.25, 2.15, 3.05, 3.95];
const WINDOW_OFFSETS = [0.8, 1.7, 2.6, 3.5];
const BAND_MARGIN = 0.25;
const WINDOW_MARGIN = 0.35;

/**
 * Torres de cerâmica azul-esverdeada com profundidade real. O corpo tem
 * raio 0,58; as faixas de azulejo ficam em raio 0,6 — exatamente a metade
 * da largura do retângulo de colisão (1,2) — e as janelas não passam dele.
 * A cor do material é compensada para a luz quente + neblina renderizarem
 * como #2FA39A.
 */
export class ObstaclesView {
  private towers: TowerView[] = [];

  constructor(scene: THREE.Scene, field: ObstacleField) {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x32daff,
      roughness: 0.8,
      metalness: 0,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xf6e7c8,
      roughness: 0.75,
      metalness: 0,
    });
    const windowMat = new THREE.MeshStandardMaterial({
      color: 0x2a1f4f,
      roughness: 0.6,
      metalness: 0,
    });
    const colGeo = new THREE.CylinderGeometry(0.58, 0.58, 1, 20);
    const rimGeo = new THREE.CylinderGeometry(0.74, 0.74, 0.2, 20);
    const baseGeo = new THREE.CylinderGeometry(0.72, 0.8, 0.35, 20);
    const bandGeo = new THREE.CylinderGeometry(0.6, 0.6, 0.07, 20);
    const windowGeo = new THREE.BoxGeometry(0.18, 0.26, 0.06);

    for (let i = 0; i < field.pool.length; i++) {
      const group = new THREE.Group();

      const bottomCol = new THREE.Mesh(colGeo, bodyMat);
      bottomCol.castShadow = true;
      group.add(bottomCol);

      const topCol = new THREE.Mesh(colGeo, bodyMat);
      topCol.castShadow = true;
      group.add(topCol);

      const bottomBase = new THREE.Mesh(baseGeo, rimMat);
      bottomBase.position.y = 0.17;
      bottomBase.castShadow = true;
      group.add(bottomBase);

      const bottomRim = new THREE.Mesh(rimGeo, rimMat);
      bottomRim.castShadow = true;
      group.add(bottomRim);

      const topRim = new THREE.Mesh(rimGeo, rimMat);
      topRim.castShadow = true;
      group.add(topRim);

      const bottomBands: THREE.Mesh[] = [];
      const topBands: THREE.Mesh[] = [];
      for (let b = 0; b < BAND_OFFSETS.length; b++) {
        const bandBottom = new THREE.Mesh(bandGeo, rimMat);
        bottomBands.push(bandBottom);
        group.add(bandBottom);
        const bandTop = new THREE.Mesh(bandGeo, rimMat);
        topBands.push(bandTop);
        group.add(bandTop);
      }

      const bottomWindows: THREE.Mesh[] = [];
      const topWindows: THREE.Mesh[] = [];
      for (let w = 0; w < WINDOW_OFFSETS.length; w++) {
        const winBottom = new THREE.Mesh(windowGeo, windowMat);
        winBottom.position.z = 0.56;
        bottomWindows.push(winBottom);
        group.add(winBottom);
        const winTop = new THREE.Mesh(windowGeo, windowMat);
        winTop.position.z = 0.56;
        topWindows.push(winTop);
        group.add(winTop);
      }

      group.visible = false;
      scene.add(group);
      this.towers.push({
        group,
        bottomCol,
        topCol,
        bottomRim,
        topRim,
        bottomBands,
        topBands,
        bottomWindows,
        topWindows,
      });
    }
  }

  /** Sincroniza as torres com o estado do core (só lê, nunca altera). */
  sync(field: ObstacleField, alpha: number): void {
    const { world } = CONFIG;
    for (let i = 0; i < field.pool.length; i++) {
      const o: Obstacle = field.pool[i];
      const view = this.towers[i];
      if (!o.active) {
        view.group.visible = false;
        continue;
      }
      view.group.visible = true;
      // Interpolação no render entre o último passo fixo e o atual.
      view.group.position.x = o.prevX + (o.x - o.prevX) * alpha;

      const gapBottom = o.gapCenter - o.gap / 2;
      const gapTop = o.gapCenter + o.gap / 2;
      // As colunas terminam um pouco dentro das bordas claras, para as
      // tampas nunca ficarem coplanares (evita z-fighting).
      const hBottom = Math.max(gapBottom - 0.15 - world.floorY, 0.001);
      const ceilingTop = world.height + 1.5;
      const topStart = gapTop + 0.15;
      const hTop = Math.max(ceilingTop - topStart, 0.001);

      view.bottomCol.scale.y = hBottom;
      view.bottomCol.position.y = hBottom / 2;
      view.bottomRim.position.y = gapBottom - 0.1;
      view.topCol.scale.y = hTop;
      view.topCol.position.y = topStart + hTop / 2;
      view.topRim.position.y = gapTop + 0.1;

      // Coluna de baixo começa no chão; coluna de cima começa na abertura.
      this.layoutColumn(view.bottomBands, view.bottomWindows, 0, hBottom);
      this.layoutColumn(view.topBands, view.topWindows, topStart, hTop);
    }
  }

  /** Posiciona faixas/janelas com espaçamento fixo, ocultando o que não cabe. */
  private layoutColumn(
    bands: THREE.Mesh[],
    windows: THREE.Mesh[],
    minY: number,
    height: number,
  ): void {
    for (let b = 0; b < bands.length; b++) {
      const offset = BAND_OFFSETS[b];
      bands[b].visible = offset <= height - BAND_MARGIN;
      bands[b].position.y = minY + offset;
    }
    for (let w = 0; w < windows.length; w++) {
      const offset = WINDOW_OFFSETS[w];
      windows[w].visible = offset <= height - WINDOW_MARGIN;
      windows[w].position.y = minY + offset;
    }
  }
}