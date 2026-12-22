# Pipoca Voadora 🍿

Jogo de navegador estilo *Flappy Bird*, em 2.5D: a jogabilidade é 2D (tudo no
plano z = 0), mas o cenário é 3D com profundidade, luz e sombra — maquete de
papel e argila no fim de tarde. Um toque faz o pássaro subir, a gravidade
puxa, e cada par de torres de cerâmica vale 1 ponto.

Nome, personagem e arte são originais. Sem sprites, modelos ou áudios
externos: geometria feita em código e som com Web Audio API.

## Como rodar

```bash
npm install
npm run dev        # servidor de desenvolvimento (http://localhost:5183)
```

Outros scripts:

```bash
npm run build      # build de produção em dist/
npm run preview    # serve o build de produção
npm run typecheck  # checagem de tipos (tsc --noEmit)
npm run lint       # ESLint
npm test           # testes do núcleo (Vitest)
```

## Controles

| Ação | Controle |
|---|---|
| Bater asas | Toque, clique, `Espaço` ou `↑` |
| Pausar / continuar | `P` ou `Esc` (ou trocar de aba / perder o foco) |
| Ligar/desligar som | `M` (ou botão de som) |

Segurar a tecla não repete a batida; clicar em um botão não bate asas.

## Modo de teste

Com `?test=1` na URL, `window.__game` é exposto:

- `getState()` — estado, pontos, posição/velocidade do pássaro e obstáculos;
- `setSeed(n)` — sequência previsível de obstáculos;
- `autopilot(true|false)` — joga sozinho com as mesmas batidas do jogador.

Sem o parâmetro, `window.__game` não existe.

## Estrutura

```
src/
  main.ts        inicialização e loop
  config.ts      constantes do jogo
  core/          lógica pura (sem Three.js nem DOM)
    game.ts      máquina de estados e pontuação
    physics.ts   pássaro
    obstacles.ts geração, movimento e reciclagem
    collision.ts círculo contra retângulo
    rng.ts       gerador com semente
  render/        cena, câmera, luzes, pássaro, torres, cenário, partículas
  ui/            telas, HUD, styles.css
  audio/sfx.ts   efeitos sonoros sintetizados
  storage.ts     localStorage protegido por try/catch
tests/           testes de core/
```

O `render` só lê o estado de `core`; regra de jogo nunca vive em `render`/`ui`.

## Acessibilidade e desempenho

- Botões com ≥ 48 px de altura, cantos de 16 px e foco visível no teclado.
- `prefers-reduced-motion`: sem tremor de câmera e com menos partículas.
- Placar final anunciado com `aria-live`.
- `devicePixelRatio` limitado a 2; obstáculos, partículas e decorações em
  pool/`InstancedMesh` (nada é criado durante a partida).
- Física em passo fixo de 1/120 s com acumulador e interpolação no render.