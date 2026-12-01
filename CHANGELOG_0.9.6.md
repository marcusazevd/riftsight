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

---

# 0.9.6.1 · Bateria de usabilidade do 2v2

Bateria automatizada (Playwright, Chromium mobile) em 5 tamanhos: 320×568, 360×640, 390×844, 412×915 e 768×1024. Cada tamanho rodou com nomes curtos (Jinx, Lux, Ahri, Viktor) e com os nomes mais longos (Master Yi - Wuju Bladesman, Renata Glasc, Miss Fortune, Master Yi - Wuju Master). A bateria mede alvos de toque < 44 px, texto cortado, elementos fora da tela, conteúdo que exige rolagem, avisos cobrindo botões, axe (WCAG 2 A/AA + boas práticas), toques rápidos, toque logo depois de passar a vez, voltar do Android e reabrir o app. **Antes: 51 achados. Depois: 4**, todos de rolagem do guia em 320 e 360 px, aceitos porque os botões agora ficam fixos embaixo.

## Corrigido

| # | Problema | Correção |
|---|---|---|
| U1 | **Toques rápidos no +1 perdiam ponto**: cada toque redesenhava o placar inteiro, e o 2º toque caía num botão que já não existia | O +1 só atualiza os números; os botões continuam os mesmos. Teste: 7 toques com 25 ms de intervalo = 7 pontos |
| U2 | **+1 logo depois de PASSAR era ignorado sem aviso** (bloqueio de 350 ms), o que atrapalhava o hold no começo do turno | Bloqueio removido: o layout não muda de lugar ao passar a vez. O toque duplo em PASSAR continua protegido |
| U3 | O aviso do 1º turno (toast) cobria até 74% do +1 da sua dupla | O aviso virou uma linha na faixa do meio, no momento certo: no 1º turno de quem começa ("não compra carta") e no do último da ordem ("canaliza 1 runa a mais") |
| U4 | Nomes longos cortados na faixa ("VEZ DE MISS FORTUNE"), no PASSAR, em "depois:", no nome das duplas e nos assentos do setup | Nome curto na mesa ("Master Yi - Wuju Master" → "Master Yi"); a vez quebra em até 2 linhas; o PASSAR tem 2 linhas ("PASSAR ▶" / "para Renata Glasc"); "depois:" saiu (o PASSAR já diz) |
| U5 | Em telas baixas (320×568, 360×640) o número da dupla cortava, e aos 10 pontos o botão de +1 caía para 15–40 px | O "▶ VEZ" saiu do cabeçalho (a moldura e "fulano jogando" já mostram), o −1 subiu para o canto do cabeçalho, o "FALTA 1" virou o texto do próprio número e o número encolhe em telas baixas |
| U6 | A regra do último ponto ocupava as duas metades | Uma linha só na faixa do meio, enquanto alguma dupla está com 10 |
| U7 | Voltar do Android durante a partida não fazia nada visível | Abre o menu (Como jogar, Pausar e sair, Descartar); voltar de novo fecha o menu |
| U8 | Ao reabrir o app no fim de jogo, a tela de fim sumia e o atalho não oferecia retomar | O fim de jogo conta como partida aberta: reabre direto nele, e o atalho mostra RETOMAR |
| U9 | O guia em telas pequenas deixava o botão PRÓXIMA fora da tela | Os botões ficam fixos embaixo, o texto é mais compacto em telas baixas e a tela 3 foi enxugada |
| U10 | O aviso de lenda repetida do setup seguia na tela ao começar a partida | Some ao começar |

## Sem mudança

- axe: nenhuma violação no setup, guia, placar e fim de jogo (24 a 35 verificações aprovadas por tela).
- Contador 1v1 e o restante do app: os testes de regressão passam.

APK 0.9.6.1 (versionCode 15), com a mesma chave.
