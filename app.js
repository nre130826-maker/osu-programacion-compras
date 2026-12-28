/* OSU · Programación de compras — VISUALIZACIÓN (GitHub Pages)
 * El cerebro es un Apps Script: aquí solo se muestran los datos y se envían las acciones.
 * No hay datos en este código. */
{
// Dirección del cerebro (URL /exec del Apps Script). Con ella, todos los computadores se conectan solos.
const CEREBRO = 'https://script.google.com/macros/s/AKfycbz5-QA-53jS-N2sQxp8H3277DupSCgPadBxqk0V1KI54W5PXYRs90NF1Sr5erJxtKknXA/exec';

const AREAS = [['', 'Todas'], ['Salas', 'Salas'], ['Colchones', 'Colchones'], ['Base camas y cabeceros', 'Base camas'], ['Espumas', 'Espumas'], ['PTO', 'PTO']];
const SIT = { pend: ['Por programar', 'info'], parcial: ['Parcial', 'warn'], prog: ['Programada', 'info'], late: ['Atrasada', 'bad'], got: ['Llegó, sin firma', 'warn'], done: ['Entregada', 'ok'], anul: ['Anulada', ''] };
const PL = { pend: 'por programar', parcial: 'parciales', prog: 'programadas', late: 'atrasadas', got: 'llegaron, sin firma', done: 'entregadas' };
const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'], MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESL = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const num = (s) => { const n = parseFloat(String(s ?? '').replace(',', '.')); return isFinite(n) ? n : 0; };
const r2 = (n) => Math.round(n * 100) / 100;
const p2 = (n) => String(n).padStart(2, '0');
const iso = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const toD = (s) => { const p = s.split('-'); return new Date(+p[0], p[1] - 1, +p[2]); };
const addD = (s, n) => { const d = toD(s); d.setDate(d.getDate() + n); return iso(d); };
const diff = (a, b) => Math.round((toD(a) - toD(b)) / 864e5);
const monday = (s) => addD(s, -((toD(s).getDay() + 6) % 7));
const hoy = () => iso(new Date());
const dName = (s) => DIAS[(toD(s).getDay() + 6) % 7];
const corta = (s) => s ? dName(s).slice(0, 3) + ' ' + toD(s).getDate() + ' ' + MES[toD(s).getMonth()] : '';

const S = { area: '', ref: hoy(), modo: 'semana', view: 'cal', sit: 'abiertas', lim: 60, sel: new Set(), compras: [], provs: [], hora: '', loaded: false };
let ctx = null, busy = false, drag = null;

// ───────── Conexión con el cerebro ─────────
const ls = { get: (k) => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } } };
const cfg = { url: CEREBRO || ls.get('cp_url'), user: ls.get('cp_user') || ls.get('osu_user') };
async function api(accion, x = {}, c = cfg) {
  let r; // text/plain evita la verificación previa de CORS, que Apps Script no soporta
  try { r = await fetch(c.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...x, accion, usuario: c.user }) }); }
  catch { throw new Error('No se pudo llegar al Apps Script. Revisa tu internet y la URL en ⚙.'); }
  let j; try { j = await r.json(); } catch { throw new Error('La URL no responde como se esperaba. Revisa que la implementación tenga acceso para “Cualquier usuario”.'); }
  if (!j.ok) throw new Error(j.error || 'El Apps Script respondió con un error.');
  return j.data;
}
function aplicar(d) {
  S.compras = d.compras; S.provs = d.provs; S.hora = d.hora; S.loaded = true;
  S.compras.forEach((o) => { o.partes.forEach((p) => (p.o = o)); o.txt = norm([o.id, o.prod, o.desc, o.area, o.op, o.nota, o.prov, ...o.partes.flatMap((p) => [p.prov, p.nota])].join(' ')); });
  for (const id of S.sel) if (!get(id)?.porProg) S.sel.delete(id);
  $('conn').textContent = 'Conectado · ' + S.hora; $('notice').hidden = true;
}
let turno = 0;
async function load(quiet) {
  if (busy) return;
  if (!cfg.url) return fail('Falta conectar la página con el Apps Script.');
  if (!quiet) $('conn').textContent = 'Leyendo…';
  const n = ++turno;
  try { const d = await api('datos'); if (n !== turno || (quiet && !quieto())) return; aplicar(d); render(); } catch (e) { if (n === turno) fail(e.message); }
}
function fail(t) { $('conn').textContent = S.loaded ? 'Sin actualizar' : 'Sin conexión'; $('noticeT').textContent = t; $('retry').textContent = cfg.url ? 'Reintentar' : 'Conectar'; $('notice').hidden = false; if (!S.loaded) $('list').innerHTML = '<div class="empty">Aún no se han leído las compras.</div>'; }

const inArea = (o) => !S.area || o.area === S.area;
const get = (id) => S.compras.find((o) => o.id === id);
const part = (key) => { for (const o of S.compras) { const p = o.partes.find((x) => x.key === key); if (p) return p; } };
const cu = (n, o) => n ? r2(n).toLocaleString('es-CO') + ' ' + esc((o.un || '').toLowerCase()) : 'Cantidad por definir';
const pAct = (o) => o.partes[0]?.prov || o.prov;

// ───────── Guardar ─────────
async function commit(accion, x, ok, errEl) {
  if (busy) return false; busy = true; turno++; document.body.classList.add('busy'); $('conn').textContent = 'Guardando…'; if (errEl) errEl.textContent = '';
  try { aplicar(await api(accion, x)); toast(ok); return true; }
  catch (e) { $('conn').textContent = 'No se guardó'; if (errEl) errEl.textContent = e.message; else toast(e.message, 1); return false; }
  finally { busy = false; document.body.classList.remove('busy'); render(); }
}
function toast(t, bad) { const e = $('toast'); e.textContent = t; e.className = 'toast show' + (bad ? ' bad' : ''); clearTimeout(toast.t); toast.t = setTimeout(() => (e.className = 'toast'), bad ? 6000 : 3000); }

// ───────── Diálogos ─────────
function openProg(c, vals) {
  ctx = c; const p = c.key && part(c.key), os = c.ids ? c.ids.map(get).filter(Boolean) : p ? [p.o] : []; if (!os.length) return;
  const o = os[0], uno = os.length === 1;
  $('dT').textContent = p ? 'Cambiar programación' : uno ? 'Programar compra' : 'Programar ' + os.length + ' compras';
  $('dS').textContent = uno ? o.prod + ' · ' + o.area : os.map((x) => x.prod).join(', ');
  $('dOk').textContent = p ? 'Guardar' : 'Programar'; $('dCantL').hidden = !uno;
  const max = uno ? (p ? r2(o.falta + p.cant) : o.falta) : 0;
  $('dCantT').textContent = max ? `Cantidad (hasta ${max} ${o.un.toLowerCase()})` : 'Cantidad';
  const ps = new Set(os.map((x) => norm(pAct(x))));
  const def = { dFecha: c.fecha || p?.fecha || (S.ref > hoy() ? S.ref : hoy()), dCant: uno ? (p ? p.cant : o.falta) || '' : '', dProv: p ? p.prov : ps.size === 1 ? pAct(o) : '', dNota: p?.nota || '' };
  Object.entries({ ...def, ...vals }).forEach(([k, v]) => ($(k).value = v));
  $('dProv').placeholder = uno || ps.size === 1 ? 'Escribe o elige' : 'Vacío = cada una conserva el suyo';
  $('dErr').textContent = ''; avisa(); $('dProg').showModal();
}
function avisa() {
  const f = $('dFecha').value, os = (ctx?.ids?.map(get) || [part(ctx?.key)?.o]).filter(Boolean), w = [];
  os.forEach((o) => o.fOP && f > o.fOP && w.push(`El pedido ${o.op} entra a producción el ${corta(o.fOP)}: esta compra llegaría después.`));
  if (f && f < hoy()) w.push('Ese día ya pasó.'); if (f && toD(f).getDay() === 0) w.push('Ese día es domingo.');
  $('dWarn').textContent = [...new Set(w)].join(' ');
}
$('dFecha').oninput = avisa;
$('fProg').onsubmit = async (e) => {
  e.preventDefault(); const f = $('dFecha').value, c = ctx, x = { fecha: f, cantidad: $('dCant').value, proveedor: $('dProv').value, nota: $('dNota').value };
  const ok = await commit(c.key ? 'cambiar' : 'programar', { ...x, ...(c.key ? { key: c.key } : { ids: c.ids }) }, 'Programado para el ' + corta(f), $('dErr'));
  if (ok) { $('dProg').close(); if (!c.key) S.sel.clear(); S.ref = f; render(); }
};
function openGot(key) {
  const p = part(key); if (!p) return; ctx = { key }; $('gS').textContent = p.o.prod + (p.prov ? ' · ' + p.prov : ''); $('gT').textContent = 'Cantidad que llegó' + (p.cant ? ` (programado: ${p.cant} ${p.o.un.toLowerCase()})` : '');
  $('gCant').value = p.cant || ''; $('gRest').checked = true; $('gErr').textContent = ''; $('dGot').showModal();
}
$('fGot').onsubmit = async (e) => {
  e.preventDefault();
  if (await commit('recibir', { key: ctx.key, cantidad: $('gCant').value, restoPendiente: $('gRest').checked }, 'Marcado como llegó', $('gErr'))) $('dGot').close();
};
$('fDel').onsubmit = async (e) => { e.preventDefault(); if (await commit('quitar', { key: ctx.key }, 'Volvió a compras por programar', $('xErr'))) $('dDel').close(); };
document.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) e.target.closest('dialog').close(); });
document.querySelectorAll('dialog').forEach((d) => d.addEventListener('cancel', (e) => busy && e.preventDefault()));

// ───────── Pintar ─────────
function render() {
  $('tabs').innerHTML = AREAS.map(([v, l]) => `<button data-a="${esc(v)}" class="${v === S.area ? 'on' : ''}" aria-pressed="${v === S.area}">${l}</button>`).join('');
  $('vCal').className = S.view === 'cal' ? 'on' : ''; $('vCtl').className = S.view === 'ctl' ? 'on' : '';
  $('calView').hidden = S.view !== 'cal'; $('ctlView').hidden = S.view !== 'ctl'; $('weekNav').hidden = S.view !== 'cal';
  const d = toD(S.ref), l = monday(S.ref), s = addD(l, 5);
  $('lbl').textContent = S.modo === 'mes' ? MESL[d.getMonth()] + ' ' + d.getFullYear() : `Semana ${toD(l).getDate()}${l.slice(5, 7) === s.slice(5, 7) ? '' : ' ' + MES[toD(l).getMonth()]} – ${toD(s).getDate()} ${MES[toD(s).getMonth()]} ${s.slice(0, 4)}`;
  if (!S.loaded) { $('cal').innerHTML = ''; return; }
  const cs = S.compras.filter(inArea), n = {}; cs.forEach((o) => (n[o.sit] = (n[o.sit] || 0) + 1));
  const val = cs.length - (n.anul || 0), hecho = (n.done || 0) + (n.got || 0), pc = val ? Math.floor(hecho / val * 100) : 0;
  $('kpis').innerHTML = Object.entries(SIT).filter(([k]) => k !== 'anul' && (k !== 'parcial' || n.parcial)).map(([k, [t, c]]) => `<button class="pill ${c} ${S.view === 'ctl' && S.sit === k ? 'on' : ''}" data-k="${k}"><b>${n[k] || 0}</b> ${PL[k]}</button>`).join('') +
    `<div class="pill prog"><span><b>${pc}%</b> ya llegó</span><div class="bar"><i style="width:${pc}%"></i></div><span>${hecho} de ${val}</span></div>`;
  const ab = val - hecho; $('ctlN').hidden = !ab; $('ctlN').textContent = ab;
  $('provs').innerHTML = S.provs.map((p) => `<option value="${esc(p)}">`).join('');
  S.view === 'cal' ? (rList(cs), rCal(cs)) : rCtl(cs);
}
function rList(cs) {
  const free = $('onlyFree').checked, q = norm($('q').value), base = cs.filter((o) => o.porProg || (!free && ['prog', 'late'].includes(o.sit)));
  const cnt = {}; base.forEach((o) => { const k = norm(pAct(o)); (cnt[k] ||= [pAct(o), 0])[1]++; });
  const cur = $('fProv').value; if (cur && cur !== '*' && !cnt[cur]) cnt[cur] = [cur, 0];
  $('fProv').innerHTML = `<option value="">Todos los proveedores (${base.length})</option>` + (cnt[''] ? `<option value="*">Sin proveedor (${cnt[''][1]})</option>` : '') + Object.entries(cnt).filter(([k]) => k).sort().map(([k, v]) => `<option value="${esc(k)}">${esc(v[0])} (${v[1]})</option>`).join('');
  $('fProv').value = cur; if ($('fProv').selectedIndex < 0) $('fProv').value = '';
  const fp = $('fProv').value, t = hoy();
  const l = base.filter((o) => (!q || o.txt.includes(q)) && (!fp || (fp === '*' ? !pAct(o) : norm(pAct(o)) === fp))).sort((a, b) => (a.fOP || '9').localeCompare(b.fOP || '9') || (a.ped || '9').localeCompare(b.ped || '9'));
  $('pendN').textContent = `(${l.length})`;
  $('bulk').hidden = !S.sel.size; $('bulkN').textContent = S.sel.size === 1 ? '1 seleccionada' : S.sel.size + ' seleccionadas';
  $('list').innerHTML = l.map((o) => {
    const dias = o.ped ? diff(t, o.ped) : null, sel = S.sel.has(o.id);
    return `<article class="req ${sel ? 'sel' : ''}" data-id="${esc(o.id)}" ${o.porProg ? 'draggable="true"' : ''}>
      <input type="checkbox" data-sel aria-label="Seleccionar ${esc(o.prod)}" ${sel ? 'checked' : ''} ${o.porProg ? '' : 'disabled'}>
      <div class="name">${esc(o.prod)}</div><div class="q">${cu(o.partes.length && o.falta ? o.falta : o.cant, o)}</div>
      ${o.desc ? `<div class="full desc" title="${esc(o.desc)}">${esc(o.desc)}</div>` : ''}
      <div class="full chips">${o.fOP ? `<span class="chip ${diff(o.fOP, t) <= 2 ? 'bad' : 'warn'}">Producción ${corta(o.fOP)}</span>` : ''}${dias != null ? `<span class="chip ${dias >= 10 ? 'bad' : dias >= 5 ? 'warn' : ''}">${dias <= 0 ? 'Pedido hoy' : dias === 1 ? 'Hace 1 día' : 'Hace ' + dias + ' días'}</span>` : ''}${S.area ? '' : `<span class="chip">${esc(aLbl(o.area))}</span>`}${o.rep ? `<span class="chip warn" title="Hay ${o.rep} solicitudes abiertas de este insumo en el área">Repetida ×${o.rep}</span>` : ''}${o.sit === 'parcial' || (o.partes.length && o.falta) ? `<span class="chip info">Faltan ${o.falta} de ${o.cant}</span>` : ''}${o.nota ? `<span class="chip">${esc(o.nota)}</span>` : ''}</div>
      <div class="full foot"><span class="${pAct(o) ? '' : 'desc'}">${esc(pAct(o) || 'Sin proveedor')}</span>${o.porProg ? '<button data-prog>Programar</button>' : `<span class="chip info">${corta(o.partes[0].fecha)}</span>`}</div></article>`;
  }).join('') || `<div class="empty">${base.length ? 'Nada coincide con la búsqueda.' : 'Todo está programado en esta área.'}</div>`;
}
const aLbl = (a) => (AREAS.find((x) => x[0] === a) || [a, a])[1];
function rCal(cs) {
  document.querySelectorAll('#seg button').forEach((b) => (b.className = b.dataset.m === S.modo ? 'on' : ''));
  const by = {}, ord = { late: 0, '': 1, got: 2, done: 3 };
  cs.forEach((o) => !o.anul && o.partes.forEach((p) => (by[p.fecha] ||= []).push(p)));
  Object.values(by).forEach((l) => l.sort((a, b) => ord[a.cls] - ord[b.cls] || norm(a.prov).localeCompare(norm(b.prov))));
  const t = hoy();
  if (S.modo === 'mes') {
    const f = S.ref.slice(0, 8) + '01'; let i = monday(f), h = '';
    do { for (let k = 0; k < 7; k++, i = addD(i, 1)) { const l = by[i] || [], ok = l.filter((p) => p.rec || p.o.firmada).length;
      h += `<div class="cell ${i === t ? 'today' : ''} ${i.slice(0, 7) !== f.slice(0, 7) ? 'out' : ''}" data-day="${i}" data-go tabindex="0" role="button" aria-label="${corta(i)}: ${l.length} compras"><div class="d">${toD(i).getDate()}${l.length ? `<span>${ok}/${l.length}</span>` : ''}</div>${l.slice(0, 4).map((p) => `<div class="mini ${p.cls}" title="${esc(p.o.prod)}">${esc(p.o.prod)}</div>`).join('')}${l.length > 4 ? `<small>+${l.length - 4} más</small>` : ''}</div>`; } } while (i.slice(0, 7) === f.slice(0, 7));
    $('cal').innerHTML = '<div class="month">' + DIAS.map((x) => `<div class="dn">${x.slice(0, 3)}</div>`).join('') + h + '</div>'; return;
  }
  const x = $('cal').firstChild?.scrollLeft || 0, l0 = monday(S.ref);
  $('cal').innerHTML = '<div class="days">' + DIAS.map((n, k) => {
    const f = addD(l0, k), l = by[f] || []; if (k === 6 && !l.length) return '';
    const ok = l.filter((p) => p.rec || p.o.firmada).length;
    return `<div class="day ${f === t ? 'today' : ''}" data-day="${f}"><div class="day-h"><b>${n}</b><span>${toD(f).getDate()} ${MES[toD(f).getMonth()]}</span></div><div class="drop">${l.map(card).join('')}</div>${l.length ? `<div class="day-f"><span>${ok} de ${l.length} ${l.length === 1 ? 'compra lista' : 'compras listas'}</span><div class="bar"><i style="width:${ok / l.length * 100}%"></i></div></div>` : ''}</div>`;
  }).join('') + '</div>';
  $('cal').firstChild.scrollLeft = x;
}
function card(p) {
  const o = p.o, fin = o.firmada, atr = diff(hoy(), p.fecha), corto = p.rec && !fin && num(p.cantRec) && p.cant && num(p.cantRec) < p.cant;
  const est = fin ? '<span class="chip ok">✓ Entregada</span>' : p.rec ? `<span class="chip warn">Llegó${p.cantRec ? ' ' + esc(p.cantRec) + (corto ? ' de ' + p.cant : '') : ''}, falta firma</span>` : atr > 0 ? `<span class="chip bad">Atrasada ${atr} ${atr === 1 ? 'día' : 'días'}</span>` : atr === 0 ? '<span class="chip info">Llega hoy</span>' : '';
  return `<article class="item ${p.cls}" data-key="${esc(p.key)}" ${fin ? '' : 'draggable="true"'}><div class="h"><div class="t">${esc(o.prod)}</div>${fin ? '' : '<button data-edit title="Cambiar" aria-label="Cambiar">✎</button><button data-del title="Quitar del calendario" aria-label="Quitar">×</button>'}</div>
    <div><b>${cu(p.cant, o)}</b>${o.cant && p.cant < o.cant ? ` <span class="s">de ${o.cant}</span>` : ''}</div><div class="s">${esc(p.prov || 'Sin proveedor')}${S.area ? '' : ' · ' + esc(aLbl(o.area))}${o.op ? ' · Pedido ' + esc(o.op) : ''}</div>
    <div class="chips">${est}${o.fOP && !fin && !p.rec ? `<span class="chip ${p.fecha > o.fOP ? 'bad' : ''}">${p.fecha > o.fOP ? '⚠ Tarde para producción' : 'Producción'} ${corta(o.fOP)}</span>` : ''}</div>
    ${p.nota || o.nota ? `<div class="note">${esc(p.nota || o.nota)}</div>` : ''}${fin ? '' : `<label class="chk"><input type="checkbox" data-got ${p.rec ? 'checked' : ''} ${p.app ? 'disabled' : ''}> ${p.app ? 'Llegada registrada en AppSheet' : 'Ya llegó'}</label>`}</article>`;
}
function rCtl(cs) {
  const nA = cs.filter((o) => !['got', 'done', 'anul'].includes(o.sit)).length;
  $('cSit').innerHTML = `<option value="abiertas">Lo que falta (${nA})</option><option value="">Todas (${cs.length})</option>` + Object.entries(SIT).map(([k, v]) => `<option value="${k}">${v[0]} (${cs.filter((o) => o.sit === k).length})</option>`).join('');
  $('cSit').value = S.sit; const q = norm($('cq').value), rk = Object.keys(SIT), pr = ['late', 'pend', 'parcial', 'prog', 'got', 'done', 'anul'];
  const l = cs.filter((o) => (S.sit === 'abiertas' ? !['got', 'done', 'anul'].includes(o.sit) : !S.sit || o.sit === S.sit) && (!q || o.txt.includes(q))).sort((a, b) => pr.indexOf(a.sit) - pr.indexOf(b.sit) || (rk.indexOf(a.sit) > 3 ? (b.ped || '').localeCompare(a.ped || '') : (a.ped || '9').localeCompare(b.ped || '9')));
  $('cN').textContent = l.length === 1 ? '1 compra' : l.length + ' compras';
  $('cBody').innerHTML = l.slice(0, S.lim).map((o) => `<tr data-id="${esc(o.id)}"><td><span class="chip ${SIT[o.sit][1]}">${SIT[o.sit][0]}</span></td><td><b>${esc(o.prod)}</b><small>${esc(o.desc)}</small>${o.nota ? `<small>Nota: ${esc(o.nota)}</small>` : ''}</td><td>${esc(aLbl(o.area))}</td><td>${esc(pAct(o) || '—')}</td><td>${corta(o.ped) || '—'}</td><td>${cu(o.cant, o)}</td><td>${o.partes.map((p) => `<div>${corta(p.fecha)}${o.partes.length > 1 ? ' · ' + p.cant : ''}${p.rec && p.cantRec ? ' · llegó ' + esc(p.cantRec) : ''}</div>`).join('') || '—'}</td><td>${o.porProg ? '<button data-prog>Programar</button>' : o.partes.length && !o.anul ? '<button data-ver>Ver día</button>' : ''}</td></tr>`).join('') || '<tr><td colspan="8" class="empty">No hay compras con ese filtro.</td></tr>';
  $('cMore').hidden = l.length <= S.lim;
}
function irA(key) { const p = part(key); if (!p) return; S.view = 'cal'; S.modo = 'semana'; S.ref = p.fecha; render(); const e = [...document.querySelectorAll('.item')].find((x) => x.dataset.key === key); if (e) { e.scrollIntoView({ block: 'center', inline: 'center' }); e.classList.add('flash'); } }

// ───────── Eventos ─────────
$('tabs').onclick = (e) => { const b = e.target.closest('button'); if (b) { S.area = b.dataset.a; S.sel.clear(); S.lim = 60; render(); } };
const mover = (n) => { if (S.modo === 'mes') { const d = toD(S.ref.slice(0, 8) + '01'); d.setMonth(d.getMonth() + n); S.ref = iso(d); } else S.ref = addD(monday(S.ref), 7 * n); render(); };
$('prev').onclick = () => mover(-1); $('next').onclick = () => mover(1); $('hoy').onclick = () => { S.ref = hoy(); render(); };
$('reload').onclick = () => load(); $('retry').onclick = () => (cfg.url ? load() : openCfg()); $('btnCfg').onclick = () => openCfg();
$('vCal').onclick = () => { S.view = 'cal'; render(); }; $('vCtl').onclick = () => { S.view = 'ctl'; S.sit = 'abiertas'; render(); };
$('kpis').onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) { S.view = 'ctl'; S.sit = b.dataset.k; S.lim = 60; render(); } };
$('seg').onclick = (e) => { const b = e.target.closest('button'); if (b) { S.modo = b.dataset.m; render(); } };
['q', 'fProv', 'onlyFree'].forEach((i) => $(i).addEventListener(i === 'q' ? 'input' : 'change', () => S.loaded && rList(S.compras.filter(inArea))));
$('cq').oninput = () => { S.lim = 60; render(); }; $('cSit').onchange = () => { S.sit = $('cSit').value; S.lim = 60; render(); }; $('cMore').onclick = () => { S.lim += 100; render(); };
$('cBody').onclick = (e) => { const id = e.target.closest('tr')?.dataset.id; if (e.target.closest('[data-prog]')) openProg({ ids: [id] }); else if (e.target.closest('[data-ver]')) irA(get(id).partes[0].key); };
$('list').onclick = (e) => {
  const id = e.target.closest('.req')?.dataset.id; if (!id) return;
  if (e.target.closest('[data-prog]')) return openProg({ ids: [id] });
  if (e.target.matches('[data-sel]')) { S.sel.has(id) ? S.sel.delete(id) : S.sel.add(id); rList(S.compras.filter(inArea)); }
};
$('bulkClear').onclick = () => { S.sel.clear(); render(); }; $('bulkGo').onclick = () => openProg({ ids: [...S.sel] });
$('cal').onclick = (e) => {
  const key = e.target.closest('.item')?.dataset.key;
  if (e.target.closest('[data-edit]')) openProg({ key });
  else if (e.target.closest('[data-del]')) { ctx = { key }; const p = part(key); $('xS').textContent = `${p.o.prod}, ${corta(p.fecha)}. Vuelve a la lista de compras por programar.`; $('xErr').textContent = ''; $('dDel').showModal(); }
  else if (e.target.matches('[data-got]')) { e.preventDefault(); e.target.checked ? openGot(key) : commit('noRecibida', { key }, 'Volvió a programada'); }
  else { const c = e.target.closest('[data-go]'); if (c) { S.modo = 'semana'; S.ref = c.dataset.day; render(); } }
};
$('cal').onkeydown = (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-go]')) { e.preventDefault(); e.target.click(); } };
document.addEventListener('dragstart', (e) => { const r = e.target.closest?.('.req,.item'); if (!r) return; drag = r.dataset.key ? { key: r.dataset.key } : { ids: S.sel.has(r.dataset.id) ? [...S.sel] : [r.dataset.id] }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', 'compra'); });
document.addEventListener('dragend', () => { drag = null; document.querySelectorAll('.over').forEach((x) => x.classList.remove('over')); });
document.addEventListener('dragover', (e) => { const d = drag && e.target.closest?.('[data-day]'); document.querySelectorAll('.over').forEach((x) => x !== d && x.classList.remove('over')); if (d) { e.preventDefault(); d.classList.add('over'); } });
document.addEventListener('drop', (e) => {
  const d = drag && e.target.closest?.('[data-day]'); if (!d) return; e.preventDefault(); const x = drag, f = d.dataset.day; drag = null;
  if (x.ids) openProg({ ids: x.ids, fecha: f }); else if (part(x.key)?.fecha !== f) commit('cambiar', { key: x.key, fecha: f, soloFecha: true }, 'Movido al ' + corta(f));
});
$('pq').oninput = () => {
  const q = norm($('pq').value); $('pres').hidden = q.length < 2; if (q.length < 2) return;
  const l = S.compras.filter((o) => inArea(o) && !o.anul && o.txt.includes(q)).flatMap((o) => o.partes).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 25);
  $('pres').innerHTML = l.map((p) => `<button data-key="${esc(p.key)}"><b>${corta(p.fecha)}</b><span>${esc(p.o.prod)} · ${esc(p.prov || 'Sin proveedor')}</span></button>`).join('') || '<div class="empty">No hay nada programado con ese texto.</div>';
};
$('pres').onclick = (e) => { const b = e.target.closest('button'); if (b) { $('pres').hidden = true; irA(b.dataset.key); } };
document.addEventListener('click', (e) => { if (!e.target.closest('.psearch')) $('pres').hidden = true; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('pres').hidden = true; });

// ───────── Arranque ─────────
const quieto = () => !busy && !drag && !document.querySelector('dialog[open]') && !document.hidden;
setInterval(() => quieto() && S.loaded && load(true), 5 * 60e3);
function openCfg() { $('cUrlL').hidden = !!CEREBRO; $('cfgT').textContent = CEREBRO ? 'Tu nombre' : 'Conexión con Apps Script'; $('cUrl').value = cfg.url; $('cUser').value = cfg.user; $('cErr').textContent = ''; $('dCfg').showModal(); }
$('fCfg').onsubmit = async (e) => {
  e.preventDefault(); const c = { url: $('cUrl').value.trim(), user: $('cUser').value.trim() };
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(c.url)) { $('cErr').textContent = 'La URL debe empezar por https://script.google.com y terminar en /exec.'; return; }
  if (busy) return; busy = true; turno++; document.body.classList.add('busy');
  try { const d = await api('datos', {}, c); Object.assign(cfg, c); if (!CEREBRO) ls.set('cp_url', c.url); ls.set('cp_user', c.user); aplicar(d); $('dCfg').close(); toast('Conectado'); }
  catch (err) { $('cErr').textContent = err.message; }
  finally { busy = false; document.body.classList.remove('busy'); render(); }
};
render(); load();
}
