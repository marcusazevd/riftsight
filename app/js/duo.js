// 2v2 for fun (0.9.6): setup com as lendas das duas duplas, guia "Como jogar 2v2", placar da dupla
// (um toque = +1) com a vez dos 4 jogadores, e fim de jogo. Nada vai para o Histórico nem para as estatísticas.
import { esc, $, $$, avatar, dialog, confirmBox, toast } from "./ui.js";
import { prefs, savePrefs, registerView, showView } from "./core.js";
import { pickerHTML, bindPickers } from "./register.js";

const KEY = "rbt_duo";
const WIN = 11;
// Ordem dos turnos: alterna as duplas (quem começa, um oponente, o parceiro, o outro oponente).
const CYCLE = ["me", "o1", "ally", "o2"];
const TEAM = { me: "us", ally: "us", o1: "them", o2: "them" };
const PASS_GUARD_MS = 400; // toque duplo em PASSAR não devolve a vez

let D = null; // estado guardado em rbt_duo
let guide = null; // { step, then } quando o guia está aberto

// ---------- estado ----------
function valid(o) {
  if (!o || typeof o !== "object" || !["setup", "play", "over"].includes(o.phase)) return false;
  if (!o.p || typeof o.p !== "object") return false;
  if (o.phase === "setup") return true;
  return CYCLE.every((k) => typeof o.p[k] === "string" && o.p[k]) && CYCLE.includes(o.first) && o.pts && typeof o.pts.us === "number" && typeof o.pts.them === "number" && Array.isArray(o.log) && typeof o.passes === "number";
}
function read() {
  let raw = null; try { raw = localStorage.getItem(KEY); } catch (e) {}
  if (!raw) return null;
  try { const o = JSON.parse(raw); return valid(o) ? o : null; } catch (e) { return null; }
}
function persist() { try { if (D) localStorage.setItem(KEY, JSON.stringify(D)); else localStorage.removeItem(KEY); } catch (e) {} }
export const duoInPlay = () => { const o = read(); return !!(o && (o.phase === "play" || o.phase === "over")); };

function fresh() {
  const last = prefs.duo && typeof prefs.duo === "object" ? prefs.duo : {};
  const p = {};
  for (const k of CYCLE) p[k] = typeof last[k] === "string" ? last[k] : "";
  if (!p.me && typeof prefs.my === "string") p.me = prefs.my;
  return { phase: "setup", p, first: "me", pts: { us: 0, them: 0 }, log: [], passes: 0, startedAt: null, endedAt: null, winner: null };
}
const turnOf = (n) => CYCLE[(CYCLE.indexOf(D.first) + n) % 4];
const active = () => turnOf(D.passes);
const nextP = () => turnOf(D.passes + 1);
const order = () => [0, 1, 2, 3].map((i) => turnOf(i));
const nm = (k) => D.p[k] || "—";
// nome curto para a mesa: sem o subtítulo ("Master Yi - Wuju Master" → "Master Yi")
const sn = (k) => (D.p[k] || "—").split(" - ")[0];
const roundNo = () => Math.floor(D.passes / 4) + 1;

// ---------- tela ligada ----------
let lock = null;
async function wake(on) {
  try { if (window.RBTAndroid) { window.RBTAndroid.keepAwake(!!on); return; } } catch (e) {}
  try {
    if (on && !lock && navigator.wakeLock) { lock = await navigator.wakeLock.request("screen"); lock.addEventListener("release", () => (lock = null)); }
    if (!on && lock) { await lock.release(); lock = null; }
  } catch (e) {}
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && D && D.phase === "play") wake(true); });

// ---------- guia "Como jogar 2v2" ----------
const GUIDE = [
  { h: "DUPLAS E PONTOS", fig: "teams", li: [
    "4 jogadores, 2 duplas, um game só (Bo1).",
    'A dupla que chegar primeiro a <b class="gd">11 pontos</b> vence.',
    "O placar é da dupla: os dois parceiros dividem os pontos.",
    "Ganham e perdem juntos. Se um concede, a dupla perde.",
    "Cada um usa o próprio deck. Parceiros não repetem lenda nem battlefield, e o 2v2 Construído tem banlist própria.",
    "No app, você só marca os pontos da dupla e passa a vez.",
  ] },
  { h: "ORDEM E INÍCIO", fig: "order", li: [
    "A vez alterna entre as duplas: quem começa, um oponente, o parceiro de quem começou e o outro oponente.",
    "Cada um traz 3 battlefields. Quem começa tira os seus do jogo; cada um dos outros três sorteia 1. A partida tem sempre 3.",
    "No primeiro turno, quem começa não compra carta e o último da ordem canaliza 1 runa a mais.",
  ] },
  { h: "JOGANDO COM O PARCEIRO", fig: "ally", li: [
    "Cada um mexe só nas próprias unidades. \"Aliado\" nas cartas inclui as do parceiro.",
    "No máximo 2 jogadores por battlefield, sempre adversários: nada de unidades ou cartas escondidas onde o parceiro está.",
    "No turno do parceiro, você só joga se ele convidar.",
    "Pode mostrar a mão e combinar jogadas, sem atrasar a partida.",
  ] },
  { h: "PONTUAR E FECHAR", fig: "score", li: [
    "Cada battlefield pontua só 1 vez por turno para a dupla.",
    "Se o parceiro controlava um battlefield na pontuação do início do seu turno, a dupla não pontua esse battlefield nesse turno.",
    'Para fazer o <b class="gd">último ponto</b> conquistando, a dupla precisa pontuar todos os battlefields do turno, menos os que o parceiro ocupava.',
    "Essa exceção vale no seu turno e no do parceiro, não no turno dos oponentes.",
  ] },
];
function guideFig(kind) {
  const tm = (cls, a, b, t) => `<div class="dg-t"><span class="dg-m ${cls}" aria-hidden="true">${cls === "us" ? "▲▲" : "◆◆"}</span><span class="dg-l">${t}</span></div>`;
  if (kind === "teams") return `<figure class="dg-fig" role="img" aria-label="Duas duplas, placar da dupla até 11">${tm("us", 0, 0, "SUA DUPLA")}<div class="dg-t"><b class="dg-11">11</b><span class="dg-l mu">PONTOS</span></div>${tm("them", 0, 0, "DUPLA DELES")}</figure>`;
  if (kind === "order") return `<figure class="dg-fig ord" role="img" aria-label="Ordem: quem começa, oponente, parceiro, outro oponente"><span class="us">1 · VOCÊ</span><span aria-hidden="true">▸</span><span class="them">2 · OPON.</span><span aria-hidden="true">▸</span><span class="us">3 · PARC.</span><span aria-hidden="true">▸</span><span class="them">4 · OPON.</span></figure>`;
  if (kind === "ally") return `<figure class="dg-fig bfs" role="img" aria-label="No máximo dois jogadores por battlefield, sempre adversários"><span class="ok">▲ × ◆<small>pode</small></span><span class="no">▲ + ▲<small>não pode</small></span><span class="ok">◆<small>pode</small></span></figure>`;
  return `<figure class="dg-fig bfs" role="img" aria-label="Três battlefields: cada um pontua uma vez por turno para a dupla"><span class="ok">✓ BF 1<small>pontuou</small></span><span class="ok">✓ BF 2<small>pontuou</small></span><span class="nx">? BF 3<small>falta</small></span></figure>`;
}
function guideHTML() {
  const g = GUIDE[guide.step], n = guide.step + 1, last = n === GUIDE.length;
  return `<div class="duo-guide" role="dialog" aria-modal="true" aria-labelledby="dg-h">
    <header class="dg-top"><span class="dg-k">COMO JOGAR 2v2</span><span class="dg-n">${n} DE ${GUIDE.length}</span><button type="button" class="dg-x" id="dg-skip">${guide.step === 0 && guide.then ? "PULAR" : "FECHAR"}</button></header>
    <div class="dg-dots" role="progressbar" aria-label="Tela ${n} de ${GUIDE.length}" aria-valuemin="1" aria-valuemax="${GUIDE.length}" aria-valuenow="${n}">${GUIDE.map((_, i) => `<i class="${i === guide.step ? "on" : ""}"></i>`).join("")}</div>
    ${guideFig(g.fig)}
    <h2 id="dg-h" class="dg-h">${g.h}</h2>
    <ul class="dg-li">${g.li.map((x) => `<li>${x}</li>`).join("")}</ul>
    ${last ? "" : '<p class="dg-tip">Na partida, toque em ? para rever.</p>'}
    <p class="dg-foot">Resumo das regras oficiais da Riot (Core Rules, Radiance, out/2026). Na dúvida, vale o juiz e o Rules Hub oficial.</p>
    <div class="dg-act${guide.step ? " two" : ""}">${guide.step ? '<button type="button" class="dg-b" id="dg-prev">‹ VOLTAR</button>' : ""}<button type="button" class="dg-b pri" id="dg-next">${last ? (guide.then ? "BORA JOGAR ▶" : "ENTENDI") : "PRÓXIMA ▶"}</button></div>
  </div>`;
}
function openGuide(step = 0, then = null) { guide = { step, then }; render(); const b = $("#dg-next"); if (b) b.focus(); }
function closeGuide() {
  const then = guide && guide.then; guide = null;
  if (!prefs.duoGuide) { prefs.duoGuide = 1; savePrefs(); }
  if (then) then(); else render();
}

// ---------- setup ----------
function seatBtn(k) {
  const on = D.first === k, idx = (CYCLE.indexOf(k) - CYCLE.indexOf(D.first) + 4) % 4 + 1;
  return `<button type="button" class="ds-seat ${TEAM[k]}${on ? " on" : ""}" data-first="${k}" role="radio" aria-checked="${on}" aria-label="${idx}º: ${esc(nm(k))}${on ? ", começa" : ""}">${avatar(D.p[k], 34)}<span>${idx} · ${esc(D.p[k] ? sn(k) : "?")}${on ? " ▶" : ""}</span></button>`;
}
function renderSetup() {
  const el = $("#duo");
  const pk = (k, label) => `<div class="pick ds-pk" id="dp-${k}" data-side="${k}">${pickerHTML(k, D.p[k], label, k === "me", null, "Escolher lenda")}</div>`;
  const ord = order();
  el.innerHTML = `<div class="ds">
    <header class="ds-top"><button type="button" class="btn" id="ds-back" aria-label="Voltar">‹</button><h2 class="ds-h">2v2 FOR FUN</h2><button type="button" class="ds-help" id="ds-help">? COMO JOGAR</button></header>
    <p class="m ds-sub">Bo1 · 11 pontos · só a dupla conta. Não vai para o Histórico.</p>
    <fieldset class="ds-team us"><legend><span aria-hidden="true">▲</span> SUA DUPLA</legend><div class="ds-row">${pk("me", "Você")}${pk("ally", "Parceiro")}</div></fieldset>
    <fieldset class="ds-team them"><legend><span aria-hidden="true">◆</span> DUPLA DELES</legend><div class="ds-row">${pk("o1", "Oponente 1")}${pk("o2", "Oponente 2")}</div></fieldset>
    <p class="m">Parceiros não podem usar a mesma lenda. As lendas ficam salvas para a próxima partida.</p>
    <div class="ds-first" role="group" aria-label="Quem começa"><h2>QUEM COMEÇA</h2>
      <div class="ds-seats" role="radiogroup" aria-label="Toque em quem começa">${seatBtn("o1")}${seatBtn("o2")}${seatBtn("me")}${seatBtn("ally")}</div>
      <div class="ds-ord"><span class="m">Ordem: ${ord.map((k) => esc(sn(k))).join(" ▸ ")}</span><button type="button" class="btn" id="ds-coin">⚄ SORTEAR</button></div>
    </div>
    <button type="button" class="go" id="ds-start">COMEÇAR ▶</button>
  </div>${guide ? guideHTML() : ""}`;
}
function startGame() {
  const missing = CYCLE.filter((k) => !D.p[k]);
  if (missing.length) { toast("Escolha as quatro lendas"); return; }
  if (D.p.me === D.p.ally) { toast("Você e seu parceiro não podem usar a mesma lenda"); return; }
  if (D.p.o1 === D.p.o2) { toast("Os oponentes não podem usar a mesma lenda"); return; }
  prefs.duo = { ...D.p }; savePrefs();
  D.phase = "play"; D.pts = { us: 0, them: 0 }; D.log = []; D.passes = 0; D.startedAt = Date.now(); D.endedAt = null; D.winner = null;
  const t = document.getElementById("toast"); if (t) t.classList.remove("on");
  persist(); render();
}

// ---------- placar ----------
function half(team) {
  const us = team === "us", a = us ? "me" : "o1", b = us ? "ally" : "o2", act = active(), here = TEAM[act] === team;
  const pts = D.pts[team], title = us ? "SUA DUPLA" : "DUPLA DELES", mark = us ? "▲" : "◆";
  const who = here ? `<span class="dh-on">${esc(sn(act))} jogando</span>` : `<span class="dh-w">${esc(sn(a))} &amp; ${esc(sn(b))}</span>`;
  const av = (k) => `<span class="dh-av${here ? (k === act ? " on" : " dim") : ""}">${avatar(D.p[k], 44)}</span>`;
  const last = pts === WIN - 1;
  return `<section class="dh ${team}${here ? " here" : ""}${last ? " last" : ""}" aria-label="${title}${here ? ", na vez" : ""}">
    <div class="dh-h"><div class="dh-avs">${av(a)}${av(b)}</div><div class="dh-n"><span class="dh-t"><span aria-hidden="true">${mark}</span> ${title}</span>${who}</div><button type="button" class="dh-minus" data-team="${team}" aria-label="Tirar 1 ponto de ${us ? "sua dupla" : "a dupla deles"}"${pts ? "" : " disabled"}>−1</button></div>
    <button type="button" class="dh-plus" data-team="${team}" aria-label="Mais 1 ponto para ${us ? "sua dupla" : "a dupla deles"} (${pts} de ${WIN})"><output class="dh-pts" aria-live="polite">${pts}</output><span class="dh-de">${last ? '<b class="dh-f1">FALTA 1 PONTO</b>' : `DE ${WIN} · FALTAM ${Math.max(0, WIN - pts)}`}</span>${last ? "" : '<span class="dh-hint">toque para +1</span>'}</button>
  </section>`;
}
function strip() {
  const act = active(), nx = nextP(), o = order();
  const who = act === "me" ? `SUA VEZ` : `VEZ DE ${esc(sn(act).toUpperCase())}`;
  // aviso do 1º turno de cada um, só quando vale: quem começa não compra; o último canaliza 1 runa a mais
  const at10 = D.pts.us === WIN - 1 || D.pts.them === WIN - 1;
  const tip = at10 ? `<b>Último ponto:</b> para fechar por conquer, pontue todos os battlefields do turno.` : D.passes === 0 ? `Primeiro turno: <b>${esc(sn(act))}</b> não compra carta.` : D.passes === 3 ? `Primeiro turno de <b>${esc(sn(act))}</b>: canaliza 1 runa a mais.` : "";
  const seq = o.map((k, i) => `<span class="dm-av${k === act ? " on" : ""}">${avatar(D.p[k], 30)}</span>${i < 3 ? '<i aria-hidden="true">▸</i>' : ""}`).join("");
  return `<div class="dm">
    <span class="dm-mir" aria-hidden="true">VEZ DE ${esc(sn(act).toUpperCase())}</span>
    <div class="dm-r"><span class="dm-who" role="status">${who}</span><span class="dm-ff">R${roundNo()}</span></div>
    <div class="dm-seq" aria-label="Ordem: ${o.map((k) => esc(nm(k))).join(", ")}">${seq}</div>
    ${tip ? `<p class="dm-tip" role="note">${tip}</p>` : ""}
    <div class="dm-b"><button type="button" class="mb" id="dm-undo" aria-label="Desfazer última ação"${D.log.length ? "" : " disabled"}>↶</button>
      <button type="button" class="mb pass" id="dm-pass" aria-label="Passar a vez para ${esc(nm(nx))}"><span class="ps-a">PASSAR ▶</span><span class="ps-b">para ${esc(sn(nx))}</span></button>
      <button type="button" class="mb" id="dm-menu" aria-label="Regras e opções">?</button></div>
  </div>`;
}
function renderPlay() {
  $("#duo").innerHTML = `<div class="duo-board">${half("them")}${strip()}${half("us")}</div>${guide ? guideHTML() : ""}`;
}
function point(team, d) {
  const v = D.pts[team] + d; if (v < 0) return;
  D.pts[team] = v; D.log.push({ k: "pt", team, d, t: Date.now() });
  persist();
  try { if (navigator.vibrate) navigator.vibrate(d > 0 ? 18 : 8); } catch (e) {}
  if (d > 0 && v >= WIN) { D.phase = "over"; D.winner = team; D.endedAt = Date.now(); persist(); wake(false); buzz(team); return render(); }
  patchScores();
}
// Atualiza só os números (os botões continuam os mesmos elementos: um 2º toque rápido não se perde).
// Entrar ou sair dos 10 pontos muda o layout da metade: aí redesenha tudo.
function patchScores() {
  const board = $("#duo .duo-board"); if (!board) return render();
  for (const team of ["us", "them"]) {
    const sec = $(".dh." + team, board), pts = D.pts[team];
    if (!sec || sec.classList.contains("last") !== (pts === WIN - 1)) return renderPlay(); // FALTA 1 e regra na faixa
    $(".dh-pts", sec).textContent = pts;
    $(".dh-de", sec).textContent = `DE ${WIN} · FALTAM ${Math.max(0, WIN - pts)}`;
    $(".dh-plus", sec).setAttribute("aria-label", `Mais 1 ponto para ${team === "us" ? "sua dupla" : "a dupla deles"} (${pts} de ${WIN})`);
    $(".dh-minus", sec).disabled = !pts;
  }
  const u = $("#dm-undo"); if (u) u.disabled = !D.log.length;
}
let lastPass = 0;
function pass() {
  if (Date.now() - lastPass < PASS_GUARD_MS) return;
  lastPass = Date.now();
  D.passes++; D.log.push({ k: "turn", t: Date.now() });
  persist(); render();
}
function undo() {
  const x = D.log.pop(); if (!x) return;
  if (x.k === "turn") D.passes = Math.max(0, D.passes - 1);
  else D.pts[x.team] = Math.max(0, D.pts[x.team] - x.d);
  if (D.phase === "over") { D.phase = "play"; D.winner = null; D.endedAt = null; wake(true); }
  persist(); render();
}
function buzz(team) {
  try { if (navigator.vibrate && !matchMedia("(prefers-reduced-motion: reduce)").matches) navigator.vibrate(team === "us" ? [40, 60, 40, 60, 120] : [220]); } catch (e) {}
}
async function menu() {
  const v = await dialog({ title: "2v2 for fun", body: "<p>O placar fica guardado se você sair.</p>",
    actions: [{ label: "Como jogar 2v2", value: "guide" }, { label: "Pausar e sair", value: "pause" }, { label: "Descartar partida", value: "discard", danger: true }, { label: "Voltar ao jogo", value: null, primary: true }] });
  if (v === "guide") openGuide(0);
  if (v === "pause") { wake(false); showView("add"); }
  if (v === "discard" && (await confirmBox("Descartar a partida 2v2?", "O placar será apagado.", "Descartar", true))) { D = null; persist(); wake(false); showView("add"); }
}

// ---------- fim de jogo ----------
function renderOver() {
  const us = D.winner === "us", lose = us ? "them" : "us";
  const mins = D.endedAt && D.startedAt ? Math.max(1, Math.round((D.endedAt - D.startedAt) / 60000)) : 0;
  const nextFirst = lose === "us" ? "me" : "o1";
  const pair = (a, b, s) => `<div class="do-avs">${avatar(D.p[a], s)}${avatar(D.p[b], s)}</div>`;
  $("#duo").innerHTML = `<div class="duo-over ${us ? "win" : "loss"}">
    <span class="do-k">2v2 FOR FUN</span>
    <h2 class="do-t">${us ? "SUA DUPLA<br>VENCEU" : "A DUPLA DELES<br>VENCEU"}</h2>
    <div class="do-s"><div class="do-tm us${us ? "" : " dim"}"><span class="do-l">▲ SUA DUPLA</span>${pair("me", "ally", 48)}</div><b aria-label="${D.pts.us} a ${D.pts.them}">${D.pts.us}–${D.pts.them}</b><div class="do-tm them${us ? " dim" : ""}"><span class="do-l">◆ DUPLA DELES</span>${pair("o1", "o2", 48)}</div></div>
    <p class="do-meta">${mins ? mins + " min · " : ""}${roundNo()} rodada${roundNo() > 1 ? "s" : ""} · ${esc(sn(D.first))} começou</p>
    <p class="do-note">Partida for fun: não vai para o Histórico.</p>
    <div class="do-a"><button type="button" class="go" id="do-again">JOGAR DE NOVO</button>
      <p class="m do-sub">mesmas duplas · ${esc(sn(nextFirst))} começa (quem perdeu)</p>
      <div class="do-two"><button type="button" class="btn" id="do-teams">TROCAR DUPLAS</button><button type="button" class="btn" id="do-exit">SAIR</button></div>
      <button type="button" class="do-undo" id="do-undo">↶ marcou errado? desfazer o último ponto</button></div>
  </div>`;
}

// ---------- navegação ----------
function render(opts = {}) {
  if (!D) D = read();
  if (opts.fresh || !D) { D = fresh(); persist(); }
  if (D.phase === "setup") renderSetup();
  else if (D.phase === "play") { renderPlay(); wake(true); }
  else renderOver();
  document.body.classList.toggle("board-on", D.phase === "play" || D.phase === "over" || !!guide);
}
// Botão voltar do Android: fecha o guia; no setup volta para Registrar; em jogo fica no placar.
export function duoBack() {
  if (guide) { closeGuide(); return true; }
  if (D && D.phase === "setup") { D = null; persist(); showView("add"); return true; }
  if (D && D.phase === "over") { D = null; persist(); showView("add"); return true; }
  if (D && D.phase === "play") menu();
  return true;
}
function bind() {
  const el = $("#duo");
  bindPickers(el, (side, { legend }) => {
    D.p[side] = legend;
    // parceiro com a mesma lenda: avisa na hora
    const mate = { me: "ally", ally: "me", o1: "o2", o2: "o1" }[side];
    if (legend && D.p[mate] === legend) toast("Parceiros não podem usar a mesma lenda");
    persist(); renderSetup();
  });
  el.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b || b.closest(".pl")) return;
    // guia
    if (b.id === "dg-skip") return closeGuide();
    if (b.id === "dg-prev") { guide.step = Math.max(0, guide.step - 1); return render(); }
    if (b.id === "dg-next") { if (guide.step < GUIDE.length - 1) { guide.step++; render(); const n = $("#dg-next"); if (n) n.focus(); return; } return closeGuide(); }
    // setup
    if (b.id === "ds-back") { D = null; persist(); showView("add"); return; }
    if (b.id === "ds-help") return openGuide(0);
    if (b.dataset.first) { D.first = b.dataset.first; persist(); renderSetup(); return; }
    if (b.id === "ds-coin") { D.first = CYCLE[Math.floor(Math.random() * 4)]; persist(); renderSetup(); toast(`Sorteio: ${sn(D.first)} começa`); return; }
    if (b.id === "ds-start") return startGame();
    // placar
    if (b.classList.contains("dh-plus")) return point(b.dataset.team, 1);
    if (b.classList.contains("dh-minus")) return point(b.dataset.team, -1);
    if (b.id === "dm-pass") return pass();
    if (b.id === "dm-undo") return undo();
    if (b.id === "dm-menu") return menu();
    // fim
    if (b.id === "do-undo") return undo();
    if (b.id === "do-again") { D.first = D.winner === "us" ? "o1" : "me"; return startGame(); }
    if (b.id === "do-teams") { D.phase = "setup"; persist(); render(); return; }
    if (b.id === "do-exit") { D = null; persist(); showView("add"); }
  });
}
// Abrir o 2v2: na primeira vez mostra o guia antes do setup.
export function openDuo() {
  const cur = read();
  if (cur && cur.phase !== "setup") { D = cur; showView("duo"); return; }
  D = fresh(); persist();
  if (!prefs.duoGuide) { guide = { step: 0, then: () => render() }; }
  showView("duo");
}
registerView("duo", (opts) => render(opts || {}));
export function initDuo() { bind(); }
