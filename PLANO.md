# Plano: Pipoca Voadora (jogo estilo Flappy Bird em 2.5D)

## 1. Objetivo
Jogo de navegador completo no estilo Flappy Bird: um toque faz o pássaro subir, a gravidade puxa, e cada par de obstáculos vale 1 ponto. A jogabilidade é 2D (tudo acontece no plano z = 0), mas o cenário é 3D, com profundidade, luz e sombra.

Nome, personagem e arte são originais. Não copie sprites, sons, logo nem os canos verdes do jogo original.

**Fora do escopo:** servidor, login, ranking online, anúncios, loja.

## 2. Stack
- Vite + TypeScript em modo `strict`, sem framework de UI (HTML e CSS para as telas).
- Three.js para a cena.
- Vitest para testes e ESLint para lint.
- Sem arquivos de imagem, modelo ou áudio externos: geometria feita em código e som com Web Audio API.
- Fontes: `@fontsource/baloo-2` (títulos e placar) e `@fontsource/nunito` (textos), instaladas pelo npm.
- Scripts obrigatórios: `dev`, `build`, `typecheck`, `lint`, `test`.

## 3. Estrutura
```
src/
  main.ts            inicialização e loop
  config.ts          todas as constantes da seção 4
  core/              lógica pura, SEM importar Three.js nem DOM
    game.ts          máquina de estados e pontuação
    physics.ts       pássaro
    obstacles.ts     geração, movimento e reciclagem
    collision.ts     círculo contra retângulo
    rng.ts           gerador com semente
  render/            cena, câmera, luzes, pássaro, obstáculos, cenário, partículas
  ui/                telas, HUD, styles.css
  audio/sfx.ts
  storage.ts         localStorage protegido por try/catch
tests/               testes de core/
```
O render só lê o estado de `core`. Nunca coloque regra de jogo em `render` ou `ui`.

## 4. Regras do jogo (unidades de mundo)
| Constante | Valor |
|---|---|
| Altura jogável | 10 (chão em y = 0, teto em y = 10) |
| Gravidade | -28 u/s² |
| Velocidade ao bater asas | +8,5 u/s (substitui a velocidade atual) |
| Queda máxima | -12 u/s |
| Raio de colisão do pássaro | 0,32 |
| Largura do obstáculo | 1,2 |
| Distância entre obstáculos | 4,6 |
| Velocidade horizontal | 3,6, subindo 0,1 a cada 5 pontos, até 4,6 |
| Abertura | 3,0, caindo 0,05 a cada 5 pontos, até 2,4 |
| Centro da abertura | entre y = 2,6 e y = 8,2 |
| Variação entre centros seguidos | no máximo 2,6 |

- Física em passo fixo de 1/120 s com acumulador e interpolação no render. Limite o delta a 0,1 s.
- Bater no teto só limita a posição. Tocar obstáculo ou chão encerra a partida.
- O ponto conta uma única vez, quando o centro do pássaro passa o centro do obstáculo.
- Estados: `menu` → `ready` → `playing` → `dying` → `gameover` → `ready`; e `playing` ↔ `paused`.
- Em `ready` o pássaro flutua, e o primeiro toque já é uma batida de asas.
- `dying` dura cerca de 0,7 s, sem aceitar toque. Isso evita reinício acidental.
- Trocar de aba ou perder o foco pausa a partida.
- Medalhas: bronze 10, prata 25, ouro 50, platina 100.

## 5. Visual 2.5D
**Direção:** maquete de papel e argila no fim de tarde. Formas arredondadas, cores quentes, sombra suave.

**Paleta**
| Uso | Cor |
|---|---|
| Céu, topo e horizonte | `#3B2E7E` e `#FF9E7A` |
| Sol | `#FFE3A3` |
| Montanhas, longe e perto | `#7A5BA6` e `#4E3B7F` |
| Pássaro, corpo e barriga | `#FFC93C` e `#FFF1C9` |
| Bico e pés | `#FF6B4A` |
| Obstáculos, corpo e borda | `#2FA39A` e `#F6E7C8` |
| Chão, grama e terra | `#8BC34A` e `#C98B5B` |
| Texto e painel | `#2A1F4F` sobre `#FFF6E5` |

**Câmera:** perspectiva com FOV de 28°, vista de lado e levemente de cima e da direita, para mostrar a lateral dos obstáculos. A altura jogável inteira precisa caber na tela em qualquer proporção. O pássaro fica a cerca de 30% da largura. No celular em pé, dê prioridade a ver o que vem pela frente.

**Cena**
- **Pássaro:** corpo arredondado, barriga, olhos com brilho, bico, crista, cauda e asas que batem. Inclina conforme a velocidade e estica e achata de leve ao bater asas.
- **Obstáculos:** torres de cerâmica com profundidade real, anéis e borda clara na abertura. A forma visual acompanha o retângulo de colisão.
- **Fundo:** no mínimo 4 camadas em profundidades diferentes (sol e céu, montanhas, colinas com árvores, nuvens), com paralaxe.
- **Chão:** blocos com grama, pedras e flores, movendo-se na velocidade dos obstáculos.
- **Luz:** ambiente suave e uma direcional com sombra, além de neblina leve no horizonte.
- **Efeitos:** penas ao bater asas, brilho ao pontuar, tremor curto da câmera e penas na batida.

Nada pode passar na frente do pássaro nem da abertura.

## 6. Telas
Botões com no mínimo 48 px de altura, cantos de 16 px, e foco visível no teclado. Respeite as áreas seguras do celular. Textos em português.

1. **Menu:** título "Pipoca Voadora" no terço superior, botão "Jogar", recorde, botão de som. A cena segue animada ao fundo, e o pássaro não pode cobrir nenhum texto.
2. **Preparar:** dica "Toque, clique ou aperte espaço".
3. **Jogando:** placar grande no topo, ao centro, com contorno para ler sobre qualquer fundo. Botão de pausa no canto superior direito.
4. **Pausa:** "Continuar", "Recomeçar", "Menu" e som.
5. **Fim de jogo:** pontos, recorde, aviso "Novo recorde!" quando for o caso, medalha, "Jogar de novo" e "Menu".

**Controles:** toque, clique, espaço ou seta para cima batem asas; P ou Esc pausa; M liga e desliga o som. Clicar em um botão não pode bater asas. Segurar a tecla não repete.

**Som:** bater asas, ponto, batida e recorde, só depois da primeira interação. Recorde e som ficam salvos.

**Acessibilidade:** com `prefers-reduced-motion`, sem tremor de câmera e com menos partículas. Placar final anunciado com `aria-live`.

## 7. Desempenho
- Meta de 60 fps em desktop e celular, com `devicePixelRatio` limitado a 2.
- Reaproveite obstáculos e partículas. Não crie geometria nem material durante a partida.
- Use `InstancedMesh` para árvores, pedras e flores.
- Redimensionar ou girar a tela não pode quebrar a partida.

## 8. Modo de teste
Com `?test=1` na URL, exponha `window.__game`:
- `getState()`: estado, pontos, posição e velocidade do pássaro, obstáculos;
- `setSeed(n)`: sequência previsível de obstáculos;
- `autopilot(true|false)`: joga sozinho, usando as mesmas batidas de asas do jogador, sem desligar a colisão.

Sem o parâmetro, `window.__game` não pode existir.

## 9. Etapas
Siga na ordem. Só avance quando a etapa estiver funcionando.
1. Projeto, scripts e `config.ts`.
2. `core/` completo com testes.
3. Cena simples jogável, com formas básicas.
4. Telas, HUD, controles e recorde.
5. Arte final: pássaro, torres, fundo, luz e sombra.
6. Efeitos e som.
7. Ajuste para celular, desempenho e acessibilidade.
8. Validação da seção 10 e `README.md` curto, com como rodar e controles.

## 10. Critérios de aceite
**Código**
- [ ] `typecheck`, `lint`, `test` e `build` terminam sem erros.
- [ ] Os testes cobrem: gravidade e batida de asas, limite de queda, colisão nas bordas, ponto contado uma vez, limites e variação das aberturas, dificuldade e transições de estado.

**Navegador, com o Playwright, em 390x844 e em 1440x900**
- [ ] Nenhum erro no console e nenhuma requisição falhando.
- [ ] Menu → jogar → bater → fim de jogo → jogar de novo funciona com mouse e com teclado.
- [ ] Pausar e continuar mantém os pontos e a posição.
- [ ] Com o piloto automático, o jogo chega a pelo menos 15 pontos.
- [ ] O recorde continua salvo depois de recarregar a página.
- [ ] Capturas do menu, da partida, da pausa e do fim de jogo, nos dois tamanhos.

**Visual, olhando cada captura**
- [ ] A profundidade é evidente: lateral das torres, sombras e camadas do fundo.
- [ ] Nenhum texto cortado, sobreposto ou difícil de ler.
- [ ] Pássaro e abertura se destacam do fundo.
- [ ] Parece um jogo acabado, não um protótipo com formas cinzas.

Se algum item falhar, corrija e valide de novo antes de entregar.
