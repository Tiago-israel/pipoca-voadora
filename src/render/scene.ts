import * as THREE from 'three';
import { CONFIG } from '../config';

/**
 * Cena, câmera, luzes e renderizador.
 * A câmera é lateral, levemente de cima e da direita, com FOV de 28°;
 * a altura jogável inteira cabe na tela em qualquer proporção.
 */
export class WorldView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;

  private readonly basePosition = new THREE.Vector3();
  private shakeTime = 0;
  private shakeDuration = 0.35;
  private shakeAmp = 0.22;

  constructor(container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0xff9e7a, 55, 135);

    this.camera = new THREE.PerspectiveCamera(
      CONFIG.camera.fov,
      1,
      0.1,
      220,
    );

    // Luz ambiente suave + direcional com sombra (sol do fim de tarde).
    const ambient = new THREE.AmbientLight(0xffe8d2, 0.9);
    this.scene.add(ambient);

    const sun = new THREE.DirectionalLight(0xffe3a3, 2.4);
    sun.position.set(12, 18, 10);
    sun.target.position.set(0, 3, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -18;
    sun.shadow.camera.right = 18;
    sun.shadow.camera.top = 16;
    sun.shadow.camera.bottom = -8;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 60;
    sun.shadow.bias = -0.0004;
    this.scene.add(sun);
    this.scene.add(sun.target);

    this.layout();
    const observer = new ResizeObserver(() => this.layout());
    observer.observe(container);
  }

  /** Recalcula enquadramento e tamanho. Girar a tela só refaz o enquadramento. */
  layout(): void {
    const width = this.renderer.domElement.parentElement?.clientWidth ?? window.innerWidth;
    const height = this.renderer.domElement.parentElement?.clientHeight ?? window.innerHeight;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / Math.max(height, 1);

    const { fov, distance, birdScreenX, sideOffset, heightOffset, lookY } =
      CONFIG.camera;
    const visibleHeight = 2 * distance * Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const visibleWidth = visibleHeight * this.camera.aspect;
    // O pássaro aparece a ~30% da largura; em telas estreitas (celular em
    // pé) ele recua um pouco para prioridade ver o que vem pela frente.
    const birdX = this.camera.aspect < 0.75 ? birdScreenX - 0.04 : birdScreenX;
    const lookX = THREE.MathUtils.clamp(
      (0.5 - birdX) * visibleWidth,
      0.6,
      4.5,
    );
    this.basePosition.set(
      lookX + sideOffset,
      lookY + heightOffset,
      distance,
    );
    this.camera.position.copy(this.basePosition);
    this.camera.lookAt(lookX, lookY, 0);
    this.camera.updateProjectionMatrix();
  }

  /** Tremor curto da câmera (desativado quando prefers-reduced-motion). */
  shake(amp = 0.22, duration = 0.35): void {
    this.shakeAmp = amp;
    this.shakeDuration = duration;
    this.shakeTime = duration;
  }

  render(dt: number): void {
    this.camera.position.copy(this.basePosition);
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const k = this.shakeTime / this.shakeDuration;
      const amp = this.shakeAmp * k;
      this.camera.position.x += (Math.random() * 2 - 1) * amp;
      this.camera.position.y += (Math.random() * 2 - 1) * amp;
    }
    this.renderer.render(this.scene, this.camera);
  }
}