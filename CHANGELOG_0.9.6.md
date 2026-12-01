# Riftsight 0.9.6 · 2v2 for fun

Placar de duplas para partidas 2v2 casuais, com base no ciclo 11 dos mockups (canvas "Riftsight — placar 2v2 e guia de regras"). Nada do 2v2 vai para o Histórico nem para as estatísticas, e o placar 1v1 não mudou.

## O que entrou

- **Atalho na tela inicial:** botão "2v2 · For fun · placar de duplas", logo abaixo de NOVA PARTIDA. Com uma partida 2v2 aberta, ele vira "Partida 2v2 em andamento · RETOMAR".
- **Guia "Como jogar 2v2" (4 telas):** aparece na primeira vez que a pessoa abre o 2v2 e depois fica em "? COMO JOGAR" (setup) e no "?" do placar. As telas são: Duplas e pontos; Ordem e início; Jogando com o parceiro; Pontuar e fechar. O texto resume a seção 2v2 das Core Rules (Radiance).
- **Setup:** as lendas das 4 pessoas (a sua também pode vir de um deck), com a regra de que parceiros não repetem lenda. Para escolher quem começa, toca-se no assento (2×2, como a mesa) ou usa-se o sorteio. A ordem dos turnos é calculada e mostrada. As lendas ficam salvas para a próxima partida (`prefs.duo`).
- **Placar:**
  - Duas metades (a de cima girada para a outra dupla); a metade inteira é o +1 da dupla, e o −1 fica num botão pequeno.
  - A faixa do meio mostra de quem é a vez (também espelhada para o outro lado), a ordem com os retratos, quem joga depois e "PASSAR ▶ NOME".
  - A dupla da vez ganha moldura, e a lenda que está jogando ganha anel amarelo.
  - Aos 10 pontos aparece o aviso "FALTA 1" com a regra do último ponto.
  - No começo, um aviso do primeiro turno (quem não compra e quem canaliza 1 runa a mais).
- **Fim de jogo:** a dupla vencedora, o placar, a duração, as rodadas e quem começou. Os botões são JOGAR DE NOVO (mesmas duplas; quem perdeu começa), TROCAR DUPLAS, SAIR e "marcou errado? desfazer o último ponto".
- **Proteções:**
  - Um 2º toque em PASSAR em menos de 400 ms é ignorado, e um +1 nos 350 ms seguintes a uma passagem de vez também.
  - O estado fica em `rbt_duo` (separado do `rbt_live` do 1v1) e a partida é retomada ao reabrir o app.
  - A tela fica ligada durante o jogo, e o botão voltar do Android fecha o guia ou sai do setup.

## Arquivos

- `app/js/duo.js` (novo): estado, guia, setup, placar e fim.
- `app/js/app.js`: seção `#duo`, `initDuo`, retomar ao abrir e voltar do Android.
- `app/js/register.js`: atalho na tela inicial.
- `app/css/app.css`: bloco "2v2 FOR FUN" no fim do arquivo.
- `app/js/data.js` (`APP_VER` 0.9.6) e `app/sw.js` (cache `rbt-v0.9.6`, com o `js/duo.js`).

## Testes (Playwright, Chromium mobile, 390×844, 360×740 e 320×640)

- Fluxo completo: guia na 1ª vez → setup com 4 lendas → pontos das duas duplas → passar a vez (o toque duplo conta uma vez só) → 10 pontos (aviso) → 11 (fim) → desfazer volta ao jogo → JOGAR DE NOVO (começa quem perdeu) → "?" › Pausar e sair → recarregar retoma o placar.
- Segunda abertura sem o guia; "? COMO JOGAR" abre e fecha o guia; voltar do Android no setup vai para Registrar.
- O setup do contador 1v1 continua abrindo normalmente. Nenhum erro de página nem de console.

## Pendências

- Confirmar o status do Master Yi na banlist do 2v2 depois de 23/11 (o guia fala só em "banlist própria").
- Testar na mesa com o grupo: tamanho do −1 e se a metade girada é lida bem do outro lado.
