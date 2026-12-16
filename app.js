"use strict";
const KEY = "pontoApp.v2"; // v2: sem funcionários de demonstração
const SEQUENCE = ["Entrada", "Saída para almoço", "Volta do almoço", "Saída"];
const seed = () => ({ employees: [], punches: [] });
let state;
try { state = JSON.parse(localStorage.getItem(KEY)) || seed(); }
catch { state = seed(); }
let selectedId = state.employees[0]?.id;

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let syncTimer = null;
let remoteReady = false, dirtyBeforeReady = false;
function setSync(msg) { const el = $("syncStatus"); if (el) el.textContent = msg; }
async function pushRemote() {
  try {
    const r = await fetch("/api/state", { method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(state), keepalive: true });
    setSync(r.ok ? "✓ Registros salvos no servidor" : "⚠ Não consegui salvar no servidor — cópia neste aparelho");
    return r.ok;
  } catch { setSync("⚠ Sem conexão com o servidor — cópia neste aparelho"); return false; }
}
const save = () => {
  localStorage.setItem(KEY, JSON.stringify(state));
  if (!remoteReady) dirtyBeforeReady = true;
  setSync("Salvando…");
  clearTimeout(syncTimer);
  // Não envia antes de carregar o servidor, senão uma cópia local antiga sobrescreve os registros de outro aparelho.
  const schedule = () => { syncTimer = setTimeout(() => remoteReady ? pushRemote() : schedule(), 600); };
  schedule();
};
const mergeById = (remoteList, localList) => {
  const byId = new Map((remoteList || []).map((x) => [x.id, x]));
  (localList || []).forEach((x) => byId.set(x.id, x)); // alteração local recente vence
  return [...byId.values()];
};
async function initRemote() {
  try {
    const r = await fetch("/api/state");
    if (!r.ok) throw new Error(r.status);
    const remote = await r.json();
    const remoteEmpty = !remote.employees?.length && !remote.punches?.length;
    const localHas = state.employees.length || state.punches.length;
    if (remoteEmpty && localHas) { await pushRemote(); } // migra o que já estava no aparelho
    else if (!remoteEmpty) {
      // Se bateu/editou enquanto o servidor carregava, mescla em vez de sobrescrever e perder a batida.
      state = dirtyBeforeReady
        ? { employees: mergeById(remote.employees, state.employees),
            punches: mergeById(remote.punches, state.punches) }
        : remote;
      if (!state.employees.some((e) => e.id === selectedId)) selectedId = state.employees[0]?.id;
      localStorage.setItem(KEY, JSON.stringify(state));
      if (dirtyBeforeReady) await pushRemote();
      else setSync("✓ Registros carregados do servidor");
    } else setSync("✓ Registros salvos no servidor");
  } catch { setSync("⚠ Servidor indisponível — usando cópia neste aparelho"); }
  remoteReady = true; dirtyBeforeReady = false;
  render(); resetEditForm(); renderReport();
}
const employee = () => state.employees.find((e) => e.id === selectedId);
const dayKey = (d) => d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
const fmtTime = (ts) => new Date(ts).toLocaleTimeString("pt-BR",
  { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "America/Sao_Paulo" });
const fmtDay = (ts) => new Date(ts).toLocaleDateString("pt-BR",
  { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "America/Sao_Paulo" });
const todayPunches = () => state.punches
  .filter((p) => p.employeeId === selectedId && dayKey(new Date(p.ts)) === dayKey(new Date()))
  .sort((a, b) => a.ts - b.ts);
const nextType = () => SEQUENCE[todayPunches().length % SEQUENCE.length] +
  (todayPunches().length >= SEQUENCE.length ? " (extra)" : "");

function tick() {
  const now = new Date();
  $("clock").textContent = fmtTime(now.getTime());
  const dateTxt = now.toLocaleDateString("pt-BR",
    { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
  $("date").textContent = dateTxt;
  $("nowLine").textContent = `Agora: ${dateTxt} · ${fmtTime(now.getTime())}`;
}
setInterval(tick, 1000); tick();

function feedback(msg, ok) {
  const el = $("feedback");
  el.textContent = msg;
  el.className = "feedback " + (ok ? "ok" : "err");
}

function workedLabel(punches) {
  let ms = 0, open = false;
  for (let i = 0; i < punches.length; i += 2) {
    if (punches[i + 1]) ms += punches[i + 1].ts - punches[i].ts;
    else { ms += Date.now() - punches[i].ts; open = true; }
  }
  if (!punches.length) return "";
  const min = Math.floor(ms / 60000);
  return `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, "0")}min${open ? " (em andamento)" : ""}`;
}

function render() {
  $("employees").innerHTML = state.employees.length ? state.employees.map((e) => `
    <button type="button" class="employee" role="option" data-id="${e.id}"
      aria-selected="${e.id === selectedId}">
      <strong>${esc(e.name)}</strong>
      <span>${esc(e.role || "Funcionário")}</span>
    </button>`).join("") : `<p class="empty">Nenhum funcionário cadastrado ainda. Use o formulário abaixo.</p>`;
  document.querySelectorAll(".employee").forEach((b) =>
    b.addEventListener("click", () => { selectedId = b.dataset.id; feedback("", true); render(); }));

  const today = todayPunches();
  $("punchBtn").textContent = `Registrar ${nextType().toLowerCase()}`;
  $("workedToday").textContent = workedLabel(today);
  $("todayEmpty").style.display = today.length ? "none" : "";
  $("todayList").innerHTML = today.map((p) => `
    <li><span>${p.type}${p.lat ? `<span class="meta">Localização registrada</span>` : ""}</span>
    <span class="time">${fmtTime(p.ts)}</span>
    <button type="button" class="ghost edit-btn" data-edit="${p.id}">Editar</button></li>`).join("");

  const recent = [...state.punches].sort((a, b) => b.ts - a.ts).slice(0, 30);
  $("historyEmpty").style.display = recent.length ? "none" : "";
  $("historyList").innerHTML = recent.map((p) => {
    const e = state.employees.find((x) => x.id === p.employeeId);
    return `<li><span>${esc(e ? e.name : "—")} · ${p.type}
      <span class="meta">${fmtDay(p.ts)} · comprovante ${p.receipt}</span></span>
      <span class="time">${fmtTime(p.ts)}</span>
      <button type="button" class="ghost edit-btn" data-edit="${p.id}">Editar</button></li>`;
  }).join("");
  document.querySelectorAll("[data-edit]").forEach((b) =>
    b.addEventListener("click", () => startEdit(b.dataset.edit)));
  const sel = $("reportEmployee"), cur = sel.value;
  sel.innerHTML = `<option value="">Todos</option>` + state.employees.map(
    (e) => `<option value="${e.id}">${esc(e.name)}</option>`).join("");
  sel.value = [...sel.options].some((o) => o.value === cur) ? cur : "";
}

function getPosition() {
  return new Promise((resolve) => {
    if (!$("geo").checked || !navigator.geolocation) return resolve({});
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: +pos.coords.latitude.toFixed(6), lng: +pos.coords.longitude.toFixed(6) }),
      () => resolve({}), { timeout: 8000 });
  });
}

$("punchBtn").addEventListener("click", async () => {
  const e = employee();
  if (!e) return feedback("Cadastre um funcionário primeiro.", false);
  const last = todayPunches().at(-1);
  if (last && Date.now() - last.ts < 60000)
    return feedback("Batida registrada há menos de 1 minuto. Aguarde para bater de novo.", false);

  const btn = $("punchBtn");
  btn.disabled = true; btn.textContent = "Registrando…";
  const coords = await getPosition();
  const ts = Date.now();
  const punch = { id: crypto.randomUUID(), employeeId: e.id, type: nextType(), ts, ...coords,
    receipt: (ts.toString(36) + e.id).toUpperCase().slice(-8) };
  state.punches.push(punch); save();
  btn.disabled = false;
  feedback(`✓ ${punch.type} de ${e.name} em ${fmtDay(ts)} às ${fmtTime(ts)} · comprovante ${punch.receipt}` +
    ($("geo").checked && !coords.lat ? " (sem localização)" : ""), true);
  render();
});

$("addForm").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const name = $("newName").value.trim();
  if (!name) return feedback("Informe o nome.", false);
  const e = { id: crypto.randomUUID(), name, role: $("newRole").value.trim() };
  state.employees.push(e); selectedId = e.id; save();
  ev.target.reset(); feedback(`✓ ${name} cadastrado(a) e selecionado(a).`, true); render();
});

$("exportBtn").addEventListener("click", () => {
  if (!state.punches.length) return feedback("Nada para exportar ainda.", false);
  const rows = [["data", "hora", "funcionario", "tipo", "latitude", "longitude", "comprovante"]];
  [...state.punches].sort((a, b) => a.ts - b.ts).forEach((p) => {
    const e = state.employees.find((x) => x.id === p.employeeId);
    rows.push([fmtDay(p.ts), fmtTime(p.ts), e ? e.name : "", p.type, p.lat ?? "", p.lng ?? "", p.receipt]);
  });
  const csv = "\uFEFF" + rows.map((r) => r.join(";")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = `ponto-${dayKey(new Date())}.csv`; a.click();
  URL.revokeObjectURL(a.href);
});

$("resetBtn").addEventListener("click", () => {
  if (!confirm("Apagar TODOS os funcionários e batidas do servidor e deste aparelho? Isso vale para todos os celulares que usam o app e não tem volta.")) return;
  state = seed(); selectedId = state.employees[0]?.id; save();
  feedback("Dados apagados do servidor e deste aparelho.", true); render();
});


function resetEditForm() {
  $("editId").value = "";
  $("editDate").value = dayKey(new Date());
  $("editTime").value = new Date().toLocaleTimeString("en-GB",
    { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" });
  $("editType").value = nextType().replace(" (extra)", "");
  $("editSubmit").textContent = "Inserir batida que faltou";
  $("editCancel").hidden = true; $("editDelete").hidden = true;
}
function startEdit(id) {
  const p = state.punches.find((x) => x.id === id);
  if (!p) return;
  selectedId = p.employeeId;
  $("editId").value = p.id;
  $("editDate").value = dayKey(new Date(p.ts));
  $("editTime").value = new Date(p.ts).toLocaleTimeString("en-GB",
    { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "America/Sao_Paulo" });
  $("editType").value = p.type.replace(" (extra)", "");
  $("editSubmit").textContent = "Salvar alteração";
  $("editCancel").hidden = false; $("editDelete").hidden = false;
  render();
  $("corrigir").scrollIntoView({ behavior: "smooth", block: "start" });
}
$("editForm").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const e = employee();
  if (!e) return feedback("Cadastre um funcionário primeiro.", false);
  const ts = new Date(`${$("editDate").value}T${$("editTime").value}`).getTime();
  if (!ts) return feedback("Data ou hora inválida.", false);
  const id = $("editId").value, type = $("editType").value;
  if (id) {
    const p = state.punches.find((x) => x.id === id);
    if (p) { p.ts = ts; p.type = type; p.employeeId = e.id; }
    feedback(`✓ Batida alterada: ${type} de ${e.name} em ${fmtDay(ts)} às ${fmtTime(ts)}.`, true);
  } else {
    state.punches.push({ id: crypto.randomUUID(), employeeId: e.id, type, ts,
      receipt: (ts.toString(36) + "M").toUpperCase().slice(-8) });
    feedback(`✓ Batida inserida: ${type} de ${e.name} em ${fmtDay(ts)} às ${fmtTime(ts)}.`, true);
  }
  save(); resetEditForm(); render();
});
$("editCancel").addEventListener("click", resetEditForm);
$("editDelete").addEventListener("click", () => {
  const id = $("editId").value;
  if (!id || !confirm("Apagar esta batida?")) return;
  state.punches = state.punches.filter((p) => p.id !== id);
  save(); resetEditForm(); feedback("Batida apagada.", true); render();
});


// ---------- Abas ----------
function showTab(which) {
  $("tabPonto").hidden = which !== "ponto";
  $("tabRelatorio").hidden = which !== "relatorio";
  $("tabBtnPonto").setAttribute("aria-selected", which === "ponto");
  $("tabBtnRelatorio").setAttribute("aria-selected", which === "relatorio");
  if (which === "relatorio") renderReport();
}
$("tabBtnPonto").addEventListener("click", () => showTab("ponto"));
$("tabBtnRelatorio").addEventListener("click", () => showTab("relatorio"));

// ---------- Relatório diário / semanal / mensal ----------
let reportPeriod = "mensal";
document.querySelectorAll("[data-period]").forEach((b) =>
  b.addEventListener("click", () => {
    reportPeriod = b.dataset.period;
    document.querySelectorAll("[data-period]").forEach((x) =>
      x.setAttribute("aria-pressed", x === b));
    renderReport();
  }));
$("reportDate").addEventListener("change", renderReport);
$("reportEmployee").addEventListener("change", renderReport);

function reportRange() {
  const ref = $("reportDate").value || dayKey(new Date());
  const [y, m, d] = ref.split("-").map(Number);
  const base = new Date(y, m - 1, d);
  let start, end;
  if (reportPeriod === "diario") { start = end = base; }
  else if (reportPeriod === "semanal") {
    const dow = (base.getDay() + 6) % 7; // segunda = 0
    start = new Date(y, m - 1, d - dow); end = new Date(y, m - 1, d - dow + 6);
  } else { start = new Date(y, m - 1, 1); end = new Date(y, m, 0); }
  const key = (dt) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  return { start: key(start), end: key(end), startD: start, endD: end };
}
function reportRows() {
  const { start, end } = reportRange();
  const empId = $("reportEmployee").value;
  const groups = new Map();
  state.punches
    .filter((p) => (!empId || p.employeeId === empId) &&
      dayKey(new Date(p.ts)) >= start && dayKey(new Date(p.ts)) <= end)
    .sort((a, b) => a.ts - b.ts)
    .forEach((p) => {
      const k = p.employeeId + "|" + dayKey(new Date(p.ts));
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(p);
    });
  return [...groups.entries()].map(([k, punches]) => {
    const [employeeId, day] = k.split("|");
    let ms = 0;
    for (let i = 0; i + 1 < punches.length; i += 2) ms += punches[i + 1].ts - punches[i].ts;
    const incomplete = punches.length % 2 === 1;
    const ongoing = incomplete && day === dayKey(new Date());
    if (ongoing) ms += Date.now() - punches.at(-1).ts; // igual ao "Hoje": conta até agora
    return { employeeId, day, punches, ms, incomplete, ongoing };
  }).sort((a, b) => a.day.localeCompare(b.day));
}
const fmtMs = (ms) => `${Math.floor(ms / 3600000)}h ${String(Math.floor(ms / 60000) % 60).padStart(2, "0")}min`;
function renderReport() {
  if (!$("reportDate").value) $("reportDate").value = dayKey(new Date());
  const { startD, endD } = reportRange();
  const fmtD = (dt) => dt.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
  $("reportRange").textContent = reportPeriod === "diario" ? fmtD(startD)
    : reportPeriod === "mensal" ? startD.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })
    : `${fmtD(startD)} a ${fmtD(endD)}`;
  const rows = reportRows();
  const totalMs = rows.reduce((a, r) => a + r.ms, 0);
  const totalPunches = rows.reduce((a, r) => a + r.punches.length, 0);
  $("reportSummary").innerHTML = `
    <div><strong>${fmtMs(totalMs)}</strong><span>horas no período</span></div>
    <div><strong>${new Set(rows.map((r) => r.day)).size}</strong><span>dias com batida</span></div>
    <div><strong>${totalPunches}</strong><span>batidas</span></div>`;
  $("reportEmpty").style.display = rows.length ? "none" : "";
  $("reportList").innerHTML = rows.map((r) => {
    const e = state.employees.find((x) => x.id === r.employeeId);
    const [y, m, d] = r.day.split("-");
    return `<li><span><strong>${d}/${m}/${y}</strong> · ${esc(e ? e.name : "—")}
      <span class="meta">${r.punches.map((p) => `${p.type} ${fmtTime(p.ts).slice(0, 5)}`).join(" · ")}</span></span>
      <span class="time">${fmtMs(r.ms)}${r.ongoing ? " (em andamento)" : r.incomplete ? " (incompleto)" : ""}</span></li>`;
  }).join("");
}
$("exportReportBtn").addEventListener("click", () => {
  const rows = reportRows();
  if (!rows.length) return feedback("Nada para exportar neste período.", false);
  const out = [["data", "funcionario", "batidas", "total_dia"]];
  rows.forEach((r) => {
    const e = state.employees.find((x) => x.id === r.employeeId);
    out.push([r.day.split("-").reverse().join("/"), e ? e.name : "",
      r.punches.map((p) => `${p.type} ${fmtTime(p.ts)}`).join(" | "), fmtMs(r.ms)]);
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + out.map((r) => r.join(";")).join("\n")],
    { type: "text/csv;charset=utf-8" }));
  a.download = `relatorio-ponto-${reportPeriod}-${$("reportDate").value}.csv`; a.click();
  URL.revokeObjectURL(a.href);
});

render(); resetEditForm(); initRemote();
setInterval(render, 60000); // atualiza "em andamento" e vira o dia sem recarregar
