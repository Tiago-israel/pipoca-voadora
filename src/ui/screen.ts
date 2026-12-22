import { medalForScore } from '../config';
import type { GamePhase } from '../core/game';

export interface UiActions {
  onPlay(): void;
  onResume(): void;
  onRestart(): void;
  onMenu(): void;
  onToggleSound(): void;
  onPause(): void;
}

const SOUND_ON_PATH =
  'M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z';
const SOUND_OFF_PATH =
  'M16.5 12A4.5 4.5 0 0 0 14 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.8 8.8 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a9 9 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z';

function soundButtonHtml(): string {
  return `
    <svg class="sound-on" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="${SOUND_ON_PATH}"/></svg>
    <svg class="sound-off" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" hidden><path fill="currentColor" d="${SOUND_OFF_PATH}"/></svg>`;
}

/**
 * Telas, HUD e controles (HTML/CSS, sem framework).
 * A ui só presentation: nunca contém regra de jogo.
 */
export class UiController {
  private root: HTMLElement;
  private menu: HTMLElement;
  private ready: HTMLElement;
  private hud: HTMLElement;
  private pauseScreen: HTMLElement;
  private gameoverScreen: HTMLElement;
  private scoreEl: HTMLElement;
  private menuBestEl: HTMLElement;
  private finalScoreEl: HTMLElement;
  private bestLineEl: HTMLElement;
  private recordBadge: HTMLElement;
  private medalEl: HTMLElement;
  private medalLabelEl: HTMLElement;
  private liveEl: HTMLElement;
  private soundButtons: HTMLButtonElement[] = [];
  private playBtn: HTMLButtonElement;
  private resumeBtn: HTMLButtonElement;
  private againBtn: HTMLButtonElement;

  constructor(container: HTMLElement, actions: UiActions) {
    this.root = document.createElement('div');
    this.root.id = 'ui';
    this.root.innerHTML = `
      <div id="menu" class="screen menu" hidden>
        <h1 class="title">Pipoca Voadora</h1>
        <div class="menu-space"></div>
        <button id="play-btn" class="btn primary" type="button">Jogar</button>
        <p id="menu-best" class="best-line">Recorde: 0</p>
        <button id="menu-sound" class="btn icon sound-btn" type="button" aria-label="Desligar som" aria-pressed="false">${soundButtonHtml()}</button>
        <div class="menu-space menu-space-bottom"></div>
      </div>

      <div id="ready" class="screen ready" hidden>
        <p class="hint">Toque, clique ou aperte espaço</p>
        <p class="hint-sub">↑ também bate asas · P pausa · M som</p>
      </div>

      <div id="hud" class="screen hud" hidden>
        <div id="score" class="score" aria-hidden="true">0</div>
        <button id="pause-btn" class="btn icon hud-pause" type="button" aria-label="Pausar">
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/></svg>
        </button>
      </div>

      <div id="pause" class="screen overlay" hidden>
        <div class="panel">
          <h2 class="panel-title">Pausa</h2>
          <button id="resume-btn" class="btn primary" type="button">Continuar</button>
          <button id="pause-restart" class="btn" type="button">Recomeçar</button>
          <button id="pause-menu" class="btn" type="button">Menu</button>
          <button id="pause-sound" class="btn icon sound-btn" type="button" aria-label="Desligar som" aria-pressed="false">${soundButtonHtml()}</button>
        </div>
      </div>

      <div id="gameover" class="screen overlay" hidden>
        <div class="panel">
          <h2 class="panel-title">Fim de jogo</h2>
          <div id="record-badge" class="record-badge" hidden>Novo recorde!</div>
          <div id="final-score" class="final-score" aria-hidden="true">0</div>
          <p id="best-line" class="best-line">Recorde: 0</p>
          <div class="medal-wrap">
            <div id="medal" class="medal none" aria-hidden="true">—</div>
            <p id="medal-label" class="medal-label">Faça 10 pontos para a primeira medalha</p>
          </div>
          <div class="button-row">
            <button id="again-btn" class="btn primary" type="button">Jogar de novo</button>
            <button id="go-menu" class="btn" type="button">Menu</button>
          </div>
        </div>
        <div id="live" class="sr-only" role="status" aria-live="polite"></div>
      </div>
    `;
    container.appendChild(this.root);

    const byId = <T extends HTMLElement>(id: string): T => {
      const el = this.root.querySelector(`#${id}`);
      if (!el) throw new Error(`Elemento #${id} não encontrado`);
      return el as T;
    };

    this.menu = byId('menu');
    this.ready = byId('ready');
    this.hud = byId('hud');
    this.pauseScreen = byId('pause');
    this.gameoverScreen = byId('gameover');
    this.scoreEl = byId('score');
    this.menuBestEl = byId('menu-best');
    this.finalScoreEl = byId('final-score');
    this.bestLineEl = byId('best-line');
    this.recordBadge = byId('record-badge');
    this.medalEl = byId('medal');
    this.medalLabelEl = byId('medal-label');
    this.liveEl = byId('live');
    this.playBtn = byId<HTMLButtonElement>('play-btn');
    this.resumeBtn = byId<HTMLButtonElement>('resume-btn');
    this.againBtn = byId<HTMLButtonElement>('again-btn');

    this.soundButtons = Array.from(
      this.root.querySelectorAll<HTMLButtonElement>('.sound-btn'),
    );

    this.playBtn.addEventListener('click', actions.onPlay);
    this.resumeBtn.addEventListener('click', actions.onResume);
    byId<HTMLButtonElement>('pause-restart').addEventListener('click', actions.onRestart);
    byId<HTMLButtonElement>('pause-menu').addEventListener('click', actions.onMenu);
    byId<HTMLButtonElement>('go-menu').addEventListener('click', actions.onMenu);
    this.againBtn.addEventListener('click', actions.onRestart);
    byId<HTMLButtonElement>('pause-btn').addEventListener('click', actions.onPause);
    for (const button of this.soundButtons) {
      button.addEventListener('click', actions.onToggleSound);
    }
  }

  /** Mostra a tela correta para cada fase. */
  setPhase(phase: GamePhase): void {
    this.menu.hidden = phase !== 'menu';
    this.ready.hidden = phase !== 'ready';
    this.hud.hidden = !(phase === 'playing' || phase === 'dying' || phase === 'paused');
    this.pauseScreen.hidden = phase !== 'paused';
    this.gameoverScreen.hidden = phase !== 'gameover';

    if (phase === 'menu') this.playBtn.focus({ preventScroll: true });
    if (phase === 'paused') this.resumeBtn.focus({ preventScroll: true });
    if (phase === 'gameover') this.againBtn.focus({ preventScroll: true });
  }

  setScore(score: number): void {
    this.scoreEl.textContent = String(score);
  }

  setBest(best: number): void {
    this.menuBestEl.textContent = `Recorde: ${best}`;
    this.bestLineEl.textContent = `Recorde: ${best}`;
  }

  setMuted(muted: boolean): void {
    for (const button of this.soundButtons) {
      button.querySelector('.sound-on')?.toggleAttribute('hidden', muted);
      button.querySelector('.sound-off')?.toggleAttribute('hidden', !muted);
      button.setAttribute('aria-pressed', String(muted));
      button.setAttribute('aria-label', muted ? 'Ligar som' : 'Desligar som');
    }
  }

  showGameOver(score: number, best: number, isRecord: boolean): void {
    this.finalScoreEl.textContent = String(score);
    this.bestLineEl.textContent = `Recorde: ${best}`;
    this.recordBadge.hidden = !isRecord;

    const medal = medalForScore(score);
    if (medal) {
      this.medalEl.textContent = medal.name;
      this.medalEl.classList.remove('none');
      this.medalEl.style.background = medal.color;
      this.medalLabelEl.textContent = `Medalha de ${medal.name}`;
    } else {
      this.medalEl.textContent = '—';
      this.medalEl.classList.add('none');
      this.medalEl.style.background = '';
      this.medalLabelEl.textContent = 'Faça 10 pontos para a primeira medalha';
    }

    this.liveEl.textContent = isRecord
      ? `Fim de jogo. Novo recorde: ${score} pontos.`
      : `Fim de jogo. Você fez ${score} pontos. Recorde: ${best}.`;
  }
}