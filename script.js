// Estado y persistencia
const state = {
  perfil: { nombre: "", pais: "", moneda: "$", notif: "Activadas" },
  seguridad: { pin: "", bio: "Desactivada" },
  ingresos: [],
  gastos: [],
  presupuestos: [], // { categoria, monto, periodo }
  metas: [], // { id, nombre, objetivo, fecha, progreso }
  recordatorios: [
    // pagos programados de ejemplo
    { titulo: "Servicios públicos", fecha: proxFecha(1), monto: 120000 },
    { titulo: "Internet", fecha: proxFecha(2), monto: 90000 }
  ]
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
const fmt = (n) =>
  (state.perfil.moneda || "$") + " " + Number(n || 0).toLocaleString("es-CO");
const today = () => new Date().toISOString().slice(0, 10);
function proxFecha(dias) {
  const d = new Date();
  d.setDate(d.getDate() + dias);
  return d.toISOString().slice(0, 10);
}

// Navegación SPA
function setRoute(hash) {
  const target = (hash || location.hash || "#inicio").replace("#", "");
  $$("#nav a").forEach((a) =>
    a.classList.toggle("active", a.getAttribute("href") === "#" + target)
  );
  $$("main section").forEach((s) =>
    s.classList.toggle("active", s.id === target)
  );
}
window.addEventListener("hashchange", () => setRoute(location.hash));

// Carga inicial
document.addEventListener("DOMContentLoaded", () => {
  loadState();
  gateIfLocked();
  setRoute(location.hash);
  renderAll();
});

function loadState() {
  try {
    const raw = localStorage.getItem("gf_state");
    if (raw) Object.assign(state, JSON.parse(raw));
  } catch {}
}
function saveState() {
  localStorage.setItem("gf_state", JSON.stringify(state));
}

// Seguridad: PIN/Biometría simulada
function gateIfLocked() {
  if (state.seguridad.pin) {
    const ok =
      prompt("Ingrese su PIN para acceder", "") === state.seguridad.pin;
    if (!ok) {
      alert("PIN incorrecto");
      location.hash = "#seguridad";
    }
  } else if (state.seguridad.bio === "Simulada") {
    alert("Biometría simulada aceptada");
  }
}
function saveSecurity() {
  state.seguridad.pin = $("#cfgPin").value || "";
  state.seguridad.bio = $("#cfgBio").value || "Desactivada";
  saveState();
  alert("Seguridad guardada");
}

// Configuración
function saveConfig() {
  state.perfil.nombre = $("#cfgNombre").value || "";
  state.perfil.pais = $("#cfgPais").value || "";
  state.perfil.moneda = $("#cfgMoneda").value || "$";
  state.perfil.notif = $("#cfgNotif").value || "Desactivadas";
  saveState();
  renderAll();
  alert("Configuración guardada");
}

// Ingresos
function resetIngreso() {
  $("#ingMonto").value = "";
  $("#ingFecha").value = today();
  $("#ingCategoria").value = "Sueldo";
  $("#ingNota").value = "";
}
function addIngreso() {
  const item = {
    id: crypto.randomUUID(),
    monto: Number($("#ingMonto").value || 0),
    fecha: $("#ingFecha").value || today(),
    categoria: $("#ingCategoria").value,
    nota: $("#ingNota").value || ""
  };
  if (!item.monto) return alert("Ingresa un monto válido");
  state.ingresos.push(item);
  saveState();
  renderIngresos();
  renderDashboard();
  renderReportes();
  renderMetas();
  resetIngreso();
}
function renderIngresos() {
  const tbody = $("#tablaIngresos tbody");
  tbody.innerHTML = "";
  state.ingresos
    .slice()
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .forEach((i) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
      <td>${i.fecha}</td>
      <td>${i.categoria}</td>
      <td>${fmt(i.monto)}</td>
      <td>${i.nota || "—"}</td>
      <td class="row right">
        <button class="ghost" onclick="openEdit('${
          i.id
        }','ingreso')">Editar</button>
        <button class="danger" onclick="delIngreso('${i.id}')">Eliminar</button>
      </td>`;
      tbody.appendChild(tr);
    });
  $("#ingFecha").value ||= today();
  $("#statIngresos").textContent = fmt(totalMes(state.ingresos));
  $("#ultimoIngreso").textContent = state.ingresos.length
    ? fmt(state.ingresos[state.ingresos.length - 1].monto)
    : "—";
}
function delIngreso(id) {
  state.ingresos = state.ingresos.filter((i) => i.id !== id);
  saveState();
  renderIngresos();
  renderDashboard();
  renderReportes();
}

// Gastos
function resetGasto() {
  $("#gasMonto").value = "";
  $("#gasFecha").value = today();
  $("#gasCategoria").value = "Alimentación";
  $("#gasNota").value = "";
}
function addGasto() {
  const item = {
    id: crypto.randomUUID(),
    monto: Number($("#gasMonto").value || 0),
    fecha: $("#gasFecha").value || today(),
    categoria: $("#gasCategoria").value,
    nota: $("#gasNota").value || ""
  };
  if (!item.monto) return alert("Ingresa un monto válido");
  state.gastos.push(item);
  saveState();
  renderGastos();
  renderDashboard();
  renderPresupuestos();
  renderReportes();
  resetGasto();
}
function renderGastos() {
  const tbody = $("#tablaGastos tbody");
  tbody.innerHTML = "";
  state.gastos
    .slice()
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .forEach((i) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
      <td>${i.fecha}</td>
      <td>${i.categoria}</td>
      <td>${fmt(i.monto)}</td>
      <td>${i.nota || "—"}</td>
      <td class="row right">
        <button class="ghost" onclick="openEdit('${
          i.id
        }','gasto')">Editar</button>
        <button class="danger" onclick="delGasto('${i.id}')">Eliminar</button>
      </td>`;
      tbody.appendChild(tr);
    });
  $("#statGastos").textContent = fmt(totalMes(state.gastos));
}
function delGasto(id) {
  state.gastos = state.gastos.filter((i) => i.id !== id);
  saveState();
  renderGastos();
  renderDashboard();
  renderPresupuestos();
  renderReportes();
}

// Importación CSV
function importCSV() {
  const input = $("#fileCSV");
  if (!input.files.length) return alert("Selecciona un archivo CSV");
  const file = input.files[0];
  const reader = new FileReader();
  reader.onload = () => {
    const rows = reader.result.split(/\r?\n/).filter(Boolean);
    let count = 0;
    rows.forEach((line) => {
      const [fecha, categoria, monto, nota] = line
        .split(",")
        .map((x) => x?.trim());
      const val = Number(monto);
      if (!fecha || !categoria || !val) return;
      state.gastos.push({
        id: crypto.randomUUID(),
        fecha,
        categoria,
        monto: val,
        nota: nota || ""
      });
      count++;
    });
    saveState();
    renderGastos();
    renderDashboard();
    renderPresupuestos();
    renderReportes();
    alert(`Importados ${count} registros`);
  };
  reader.readAsText(file);
}

// Presupuestos
function setPresupuesto() {
  const cat = $("#preCategoria").value;
  const monto = Number($("#preMonto").value || 0);
  const periodo = $("#prePeriodo").value;
  if (!monto) return alert("Define un monto válido");
  const existing = state.presupuestos.find(
    (p) => p.categoria === cat && p.periodo === periodo
  );
  if (existing) existing.monto = monto;
  else state.presupuestos.push({ categoria: cat, monto, periodo });
  saveState();
  renderPresupuestos();
  renderDashboard();
}
function renderPresupuestos() {
  const tbody = $("#tablaPresupuestos tbody");
  tbody.innerHTML = "";
  state.presupuestos.forEach((p) => {
    const gastado = sumCategoriaPeriodo(state.gastos, p.categoria, p.periodo);
    const pct = p.monto
      ? Math.min(100, Math.round((gastado / p.monto) * 100))
      : 0;
    const estado =
      pct >= 100 ? "Excedido" : pct >= 80 ? "Cerca del límite" : "En curso";
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${p.categoria}</td>
      <td>${p.periodo}</td>
      <td>${fmt(p.monto)}</td>
      <td>${fmt(gastado)}</td>
      <td><span class="pill" style="border-color:${
        pct >= 100 ? "#ef4444" : pct >= 80 ? "#f59e0b" : "#22c55e"
      }">${estado}</span></td>`;
    tbody.appendChild(tr);
  });
  renderTablaAlertas();
}

// Metas
function addMeta() {
  const meta = {
    id: crypto.randomUUID(),
    nombre: $("#metaNombre").value || "Meta",
    objetivo: Number($("#metaObjetivo").value || 0),
    fecha: $("#metaFecha").value || "",
    progreso: Number($("#metaInicial").value || 0)
  };
  if (!meta.objetivo) return alert("Define un objetivo válido");
  state.metas.push(meta);
  saveState();
  renderMetas();
  renderReportes();
  $("#metaNombre").value = "";
  $("#metaObjetivo").value = "";
  $("#metaFecha").value = "";
  $("#metaInicial").value = "";
}
function renderMetas() {
  const tbody = $("#tablaMetas tbody");
  tbody.innerHTML = "";
  state.metas.forEach((m) => {
    const pct = Math.min(100, Math.round((m.progreso / m.objetivo) * 100)) || 0;
    const recomendacion = calcRecomendacionMeta(m);
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${m.nombre}</td>
      <td>${fmt(m.objetivo)}</td>
      <td>
        <div class="bar"><span style="width:${pct}%"></span></div>
        <small class="muted">${pct}% (${fmt(m.progreso)})</small>
      </td>
      <td>${m.fecha || "—"}</td>
      <td><small class="muted">${recomendacion}</small></td>
      <td class="row right">
        <button class="ghost" onclick="aporteMeta('${m.id}')">Aportar</button>
        <button class="danger" onclick="delMeta('${m.id}')">Eliminar</button>
      </td>`;
    tbody.appendChild(tr);
  });
}
function aporteMeta(id) {
  const m = state.metas.find((x) => x.id === id);
  const val = Number(prompt("Aporte a la meta", "50000") || 0);
  if (!val) return;
  m.progreso += val;
  saveState();
  renderMetas();
  renderReportes();
}
function delMeta(id) {
  state.metas = state.metas.filter((m) => m.id !== id);
  saveState();
  renderMetas();
  renderReportes();
}
function calcRecomendacionMeta(m) {
  const restante = Math.max(0, (m.objetivo || 0) - (m.progreso || 0));
  if (!m.fecha) {
    const sugerido = Math.round(
      Math.max(restante * 0.1, totalMes(state.ingresos) * 0.2)
    );
    return `Sugerido guardar: ${fmt(
      sugerido
    )} (20% del ingreso o 10% del objetivo)`;
  }
  const meses = mesesRestantes(m.fecha);
  const porMes = meses ? Math.ceil(restante / meses) : restante;
  return `Guardar ${fmt(porMes)} por mes para llegar a la fecha objetivo`;
}
function mesesRestantes(fecha) {
  const hoy = new Date();
  const fin = new Date(fecha);
  const y = fin.getFullYear() - hoy.getFullYear();
  const m = fin.getMonth() - hoy.getMonth();
  return Math.max(0, y * 12 + m);
}

// Reportes
function renderReportes() {
  const totalI = totalMes(state.ingresos);
  const totalG = totalMes(state.gastos);
  const ratio = totalI ? Math.min(100, Math.round((totalG / totalI) * 100)) : 0;
  $("#barIVS").style.width = ratio + "%";
  $("#txtIVS").textContent = `Gastos ${fmt(totalG)} vs Ingresos ${fmt(
    totalI
  )} (${ratio}% del ingreso)`;
  renderTopGasto();
  drawAhorroChart();
}
function renderTopGasto() {
  const byCat = groupByCategoria(state.gastos);
  const top = Object.entries(byCat)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const tbody = $("#tablaTopGasto tbody");
  tbody.innerHTML = "";
  top.forEach((t, i) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>#${i + 1}</td><td>${t[0]}</td><td>${fmt(t[1])}</td>`;
    tbody.appendChild(tr);
  });
}

// Dashboard y alertas
function renderDashboard() {
  const balance = sum(state.ingresos) - sum(state.gastos);
  $("#statBalance").textContent = fmt(balance);
  const pct = Math.min(
    100,
    Math.max(0, Math.round((balance / (sum(state.ingresos) || 1)) * 100))
  );
  $("#barBalance").style.width = pct + "%";
  $("#txtBalanceMes").textContent = `Balance del mes: ${fmt(
    totalMes(state.ingresos) - totalMes(state.gastos)
  )}`;
  $("#categoriaTop").textContent = topCategoria();
  drawGastosCategoriaChart();
  renderTablaAlertas();
}
function renderTablaAlertas() {
  const cont = $("#alertas");
  cont.innerHTML = "";
  const hoy = today();
  // Recordatorios próximos (mañana)
  state.recordatorios
    .filter((r) => daysBetween(hoy, r.fecha) <= 1)
    .forEach((r) => {
      const div = document.createElement("div");
      div.className = "alert warn";
      div.textContent = `Recordatorio: ${r.titulo} vence ${r.fecha} (${fmt(
        r.monto
      )})`;
      cont.appendChild(div);
    });
  // Alerta de exceso de gastos: > 80% de ingresos del mes o presupuestos excedidos
  const ingMes = totalMes(state.ingresos);
  const gasMes = totalMes(state.gastos);
  const uso = ingMes ? Math.round((gasMes / ingMes) * 100) : 0;
  if (uso >= 80) {
    const div = document.createElement("div");
    div.className = "alert danger";
    div.textContent = `Alerta de gasto: has usado ${uso}% de tus ingresos del mes`;
    cont.appendChild(div);
  }
  state.presupuestos.forEach((p) => {
    const gastado = sumCategoriaPeriodo(state.gastos, p.categoria, p.periodo);
    if (gastado >= p.monto) {
      const div = document.createElement("div");
      div.className = "alert danger";
      div.textContent = `Presupuesto excedido en ${p.categoria} (${
        p.periodo
      }): ${fmt(gastado)} / ${fmt(p.monto)}`;
      cont.appendChild(div);
    }
  });
  if (!cont.children.length) {
    const div = document.createElement("div");
    div.className = "alert muted";
    div.textContent = "Sin alertas por ahora.";
    cont.appendChild(div);
  }
}
function daysBetween(a, b) {
  const d1 = new Date(a),
    d2 = new Date(b);
  return Math.ceil((d2 - d1) / (1000 * 60 * 60 * 24));
}

// Modal edición
let editCtx = null;
function openEdit(id, tipo) {
  editCtx = { id, tipo };
  const item = (tipo === "ingreso" ? state.ingresos : state.gastos).find(
    (x) => x.id === id
  );
  $("#editMonto").value = item.monto;
  $("#editFecha").value = item.fecha;
  const cats =
    tipo === "ingreso"
      ? ["Sueldo", "Freelance", "Inversiones", "Otros"]
      : [
          "Alimentación",
          "Transporte",
          "Vivienda",
          "Servicios",
          "Salud",
          "Ocio",
          "Otros"
        ];
  const sel = $("#editCategoria");
  sel.innerHTML = cats.map((c) => `<option>${c}</option>`).join("");
  sel.value = item.categoria;
  $("#editNota").value = item.nota || "";
  $("#modalEdit").showModal();
}
function closeEdit() {
  $("#modalEdit").close();
  editCtx = null;
}
function saveEdit() {
  if (!editCtx) return;
  const list = editCtx.tipo === "ingreso" ? state.ingresos : state.gastos;
  const item = list.find((x) => x.id === editCtx.id);
  item.monto = Number($("#editMonto").value || 0);
  item.fecha = $("#editFecha").value || today();
  item.categoria = $("#editCategoria").value;
  item.nota = $("#editNota").value || "";
  saveState();
  closeEdit();
  renderAll();
}

// Exportar
function exportJSON() {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: "application/json"
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "gestion_financiera.json";
  a.click();
  URL.revokeObjectURL(url);
}
function exportCSV() {
  const rows = [["tipo", "fecha", "categoria", "monto", "nota"]];
  state.ingresos.forEach((i) =>
    rows.push(["ingreso", i.fecha, i.categoria, i.monto, i.nota])
  );
  state.gastos.forEach((g) =>
    rows.push(["gasto", g.fecha, g.categoria, g.monto, g.nota])
  );
  const csv = rows.map((r) => r.join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "movimientos.csv";
  a.click();
  URL.revokeObjectURL(url);
}

// Helpers de cálculo
function sum(arr) {
  return arr.reduce((acc, x) => acc + (x.monto || 0), 0);
}
function sumCategoria(arr, cat) {
  return arr
    .filter((x) => x.categoria === cat)
    .reduce((acc, x) => acc + (x.monto || 0), 0);
}
function groupByCategoria(arr) {
  return arr.reduce((acc, x) => {
    acc[x.categoria] = (acc[x.categoria] || 0) + (x.monto || 0);
    return acc;
  }, {});
}
function totalMes(arr) {
  const m = new Date().toISOString().slice(0, 7); // YYYY-MM
  return arr
    .filter((x) => x.fecha?.startsWith(m))
    .reduce((acc, x) => acc + (x.monto || 0), 0);
}
function sumCategoriaPeriodo(arr, cat, periodo) {
  const now = new Date();
  return arr
    .filter((x) => {
      if (x.categoria !== cat) return false;
      const d = new Date(x.fecha);
      if (periodo === "mensual")
        return (
          d.getFullYear() === now.getFullYear() &&
          d.getMonth() === now.getMonth()
        );
      if (periodo === "semanal") {
        const oneJan = new Date(now.getFullYear(), 0, 1);
        const weekNow = Math.floor(
          ((now - oneJan) / 86400000 + oneJan.getDay() + 1) / 7
        );
        const weekD = Math.floor(
          ((d - oneJan) / 86400000 + oneJan.getDay() + 1) / 7
        );
        return d.getFullYear() === now.getFullYear() && weekD === weekNow;
      }
      return true;
    })
    .reduce((acc, x) => acc + (x.monto || 0), 0);
}
function topCategoria() {
  const byCat = groupByCategoria(state.gastos);
  const top = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];
  return top ? `${top[0]} (${fmt(top[1])})` : "—";
}

// Gráficas simples en canvas
function drawGastosCategoriaChart() {
  const c = $("#chartGastosCat");
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);
  const data = groupByCategoria(state.gastos);
  const cats = Object.keys(data);
  const vals = Object.values(data);
  if (!vals.length) {
    ctx.fillStyle = "#9ca3af";
    ctx.fillText("Sin datos de gastos", 10, 20);
    return;
  }
  const max = Math.max(...vals);
  const barW = Math.max(20, Math.floor(c.width / (cats.length * 1.5)));
  cats.forEach((cat, i) => {
    const h = Math.round((vals[i] / max) * (c.height - 40));
    const x = 20 + i * (barW + 20);
    const y = c.height - 20 - h;
    ctx.fillStyle = "#60a5fa";
    ctx.fillRect(x, y, barW, h);
    ctx.fillStyle = "#e5e7eb";
    ctx.fillText(cat, x, c.height - 5);
  });
}
function drawAhorroChart() {
  const c = $("#chartAhorro");
  const ctx = c.getContext("2d");
  ctx.clearRect(0, 0, c.width, c.height);
  const year = new Date().getFullYear();
  const meses = Array.from({ length: 12 }, (_, i) => i);
  const ahorroMes = meses.map((m) => {
    const ing = sum(arrPorMes(state.ingresos, year, m));
    const gas = sum(arrPorMes(state.gastos, year, m));
    return Math.max(0, ing - gas);
  });
  const max = Math.max(...ahorroMes, 1);
  const stepX = c.width / 12;
  ctx.strokeStyle = "#22c55e";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ahorroMes.forEach((v, i) => {
    const x = i * stepX + 10;
    const y = c.height - 20 - Math.round((v / max) * (c.height - 40));
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.fillStyle = "#9ca3af";
  ctx.font = "12px sans-serif";
  meses.forEach((m, i) =>
    ctx.fillText(
      ["E", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"][i],
      i * stepX + 10,
      c.height - 5
    )
  );
}
function arrPorMes(arr, year, monthIndex) {
  return arr.filter((x) => {
    const d = new Date(x.fecha);
    return d.getFullYear() === year && d.getMonth() === monthIndex;
  });
}

// Render global
function renderAll() {
  renderIngresos();
  renderGastos();
  renderPresupuestos();
  renderMetas();
  renderReportes();
  renderDashboard();
  $("#ingFecha").value ||= today();
  $("#gasFecha").value ||= today();
  // Config UI
  $("#cfgNombre").value = state.perfil.nombre;
  $("#cfgPais").value = state.perfil.pais;
  $("#cfgMoneda").value = state.perfil.moneda;
  $("#cfgNotif").value = state.perfil.notif;
  $("#cfgPin").value = state.seguridad.pin;
  $("#cfgBio").value = state.seguridad.bio;
}