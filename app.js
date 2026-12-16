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
const save = () => localStorage.setItem(KEY, JSON.stringify(state));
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
  if (!confirm("Apagar funcionários e batidas salvos neste aparelho?")) return;
  state = seed(); selectedId = state.employees[0]?.id; save();
  feedback("Dados do protótipo apagados.", true); render();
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

render(); resetEditForm();
setInterval(render, 60000); // atualiza "em andamento" e vira o dia sem recarregar
