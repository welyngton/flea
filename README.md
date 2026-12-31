# Cteno

Um jogo de plataforma em preto e branco sobre alguém muito, muito pequeno. Uma única fase longa, sem falas, com cinco chefes e checkpoints generosos.

**Jogar:** https://welyngton.github.io/flea/

## Controles

| | Teclado | Toque | Controle |
|---|---|---|---|
| Andar, subir e descer | setas ou WASD | polegar esquerdo, em qualquer ponto | direcional |
| Saltar, soltar, disparar | espaço, Z, X ou K | metade direita da tela | A / B |
| Pausa · som · tela cheia | Esc · M · F | ícones no topo | Start |

Cteno se agarra sozinho aos pelos que têm um brilho na ponta. Segurar para baixo evita agarrar. O progresso fica salvo no navegador.

## Desenvolvimento

HTML, Canvas 2D e módulos JavaScript, sem dependências nem etapa de build. Tudo é desenhado e sintetizado em código.

```
npm start                 # http://localhost:8080
npm test                  # um robô joga a fase inteira em segundos
node tests/browser.cjs    # o mesmo no Chromium, com desenho, toque e final (requer Playwright)
```

- `src/level.js`: a fase, montada com peças (abismos, bosques, alavancas, estilingues)
- `src/world.js` e `src/bosses.js`: física, inimigos e chefes, sem depender de tela
- `src/render.js` e `src/ending.js`: desenho e epílogo
- `src/audio.js`, `src/input.js`, `src/main.js`: som, controles e ciclo do jogo
