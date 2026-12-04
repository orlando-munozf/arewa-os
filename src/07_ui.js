/* Arewá CRM · núcleo de interfaz: íconos, estado, ruteo, modales, avisos */
(function () {
const A = globalThis.A;
const e = A.esc;
const U = (A.ui = {});
A.V = {}; A.act = {};

/* ---------- íconos (trazos estilo Lucide) ---------- */
const P = {
  home: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  kanban: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M8 7v7M12 7v4M16 7v9"/>',
  calcheck: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/>',
  grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
  building: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M10 6h4M10 10h4M10 14h4M10 18h4"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 16v-5M12 16V8M17 16v-9"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
  handshake: '<path d="m11 17 2 2a1 1 0 1 0 3-3"/><path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4"/><path d="m21 3 1 11h-2M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3M3 4h8"/>',
  msgs: '<path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2Z"/><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
  repeat: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4M12 17h.01"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  checkc: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  pause: '<circle cx="12" cy="12" r="10"/><path d="M10 15V9M14 15V9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  xc: '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/>',
  chev: '<path d="m9 18 6-6-6-6"/>',
  arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  up: '<path d="M12 19V5M5 12l7-7 7 7"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  trash: '<path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92Z"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"/>',
  zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  bulb: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.74V17h8v-2.26A7 7 0 0 0 12 2z"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  db: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/>',
  refresh: '<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8M3 3v5h5M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16M16 16h5v5"/>',
  move: '<path d="m16 3 4 4-4 4M20 7H4M8 21l-4-4 4-4M4 17h16"/>',
  layers: '<path d="m12 2 10 5-10 5L2 7z"/><path d="m2 17 10 5 10-5M2 12l10 5 10-5"/>',
  hourglass: '<path d="M5 22h14M5 2h14M17 22v-4.17a2 2 0 0 0-.59-1.42L12 12l-4.41 4.41A2 2 0 0 0 7 17.83V22M7 2v4.17a2 2 0 0 0 .59 1.42L12 12l4.41-4.41A2 2 0 0 0 17 6.17V2"/>',
  star: '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>',
  send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
  megaphone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  flask: '<path d="M9 3h6M10 9V3M14 9V3M10 9 4.5 19a2 2 0 0 0 1.75 3h11.5a2 2 0 0 0 1.75-3L14 9"/>',
  eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
};
U.i = (n, cls) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="ico${cls ? ' ' + cls : ''}">${P[n] || P.info}</svg>`;
const I = U.i;

/* ---------- preferencias de interfaz (solo comodidad local) ---------- */
U.pref = (() => {
  let p = {};
  try { p = JSON.parse(localStorage.getItem('arewa-crm-ui') || '{}'); } catch (x) { p = {}; }
  return {
    get: (k, d) => (p[k] === undefined ? d : p[k]),
    set: (k, v) => { p[k] = v; try { localStorage.setItem('arewa-crm-ui', JSON.stringify(p)); } catch (x) {} },
  };
})();

/* ---------- formato reutilizable ---------- */
U.money = (v, cls) => (v === null || v === undefined ? `<span class="nd ${cls || ''}" title="Dato desconocido: no se cuenta como cero">N/D</span>` : `<span class="num ${cls || ''}">${A.fmtMoney(v)}</span>`);
U.stageChip = o => {
  if (o.stage === 'won') return `<span class="chip ok">${I('checkc')}Ganada</span>`;
  if (o.stage === 'lost') return `<span class="chip bad">${I('xc')}Perdida</span>`;
  const s = A.stageById(o.stage); return `<span class="chip">${s.n} ${e(s.short)}</span>`;
};
U.health = h => {
  const m = { al_dia: ['ok', 'checkc'], pendiente: ['info', 'clock'], vencida: ['bad', 'alert'], estancada: ['warn', 'hourglass'], espera: ['info', 'pause'], sin_info: ['warn', 'info'], pausa: ['', 'pause'], ganada: ['ok', 'checkc'], perdida: ['bad', 'xc'], nd: ['', 'info'] }[h.k] || ['', 'info'];
  return `<span class="chip ${m[0]}">${I(m[1])}${e(h.name)}</span>`;
};
U.aos = (a, big) => {
  if (!a || a.score === null) return `<span class="aos p" title="AOS sin evaluar">N/D</span>`;
  if (!a.complete) return `<span class="aos p" title="Provisional: cobertura ${Math.round(a.coverage * 100)}% de los pesos; sin categoría definitiva">${A.fmtNum(a.score)}<small>&nbsp;prov.</small></span>`;
  return `<span class="aos" title="AOS ${A.fmtNum(a.score, 1)} · categoría ${a.category}">${a.category} ${A.fmtNum(a.score)}</span>`;
};
U.vfs = v => {
  if (!v) return '<span class="nd">—</span>';
  if (v.state === 'espera') return `<span class="chip info">${I('pause')}Espera respetada</span>`;
  if (v.state === 'nd') return `<span class="nd" title="Sin actividad sustantiva ni compromisos exigibles en 30 días">N/D</span>`;
  return `<span class="num" title="Cobertura ${Math.round(v.coverage * 100)}% de los pesos">${A.fmtNum(v.score)}${v.coverage < 1 ? '<small class="muted"> prov.</small>' : ''}</span>`;
};
U.motion = k => (A.MOTIONS.find(m => m.k === k) || {}).name || k || '—';
U.accName = (M, id) => (M.acById[id] || {}).name || 'Sin cuenta';
U.opt = (list, sel, empty) => (empty !== undefined ? `<option value="">${e(empty)}</option>` : '') + list.map(x => { const v = typeof x === 'object' ? x.k : x, n = typeof x === 'object' ? x.name : x; return `<option value="${e(v)}" ${String(sel ?? '') === String(v) ? 'selected' : ''}>${e(n)}</option>`; }).join('');
/* catálogo con «Otro»: guarda «Otro: detalle» cuando se elige Otro */
U.splitOther = (val, options) => {
  const ks = (options || []).map(x => (typeof x === 'object' ? x.k : x));
  if (val && !ks.includes(val) && /^Otro(: |$)/.test(val)) return ['Otro', val.replace(/^Otro:?\s*/, '')];
  if (val && !ks.includes(val) && ks.includes('Otro')) return ['Otro', val];
  return [val, ''];
};
U.quickDates = name => `<span class="qd">${[['Mañana', 1], ['+3 días', 3], ['+1 semana', 7]].map(([n, d]) => `<button type="button" class="btn sm ghost" data-act="qdate" data-t="${name}" data-d="${d}">${n}</button>`).join('')}</span>`;
U.f = function (label, name, val, o) {
  o = o || {};
  const req = o.req ? ' <em>(requerido)</em>' : o.opt ? ' <em>(opcional)</em>' : '';
  let ctl;
  if (o.type === 'cat') {
    const [sel, det] = U.splitOther(val, o.options);
    ctl = `<select name="${name}" id="f-${name}" data-other>${U.opt(o.options, sel, o.empty === undefined ? '— Elegir —' : o.empty)}</select><input name="${name}__other" class="other" maxlength="80" placeholder="¿Cuál? (breve)" value="${e(det)}" ${sel === 'Otro' ? '' : 'hidden'} autocomplete="off">`;
  } else if (o.type === 'short') ctl = `<input name="${name}" id="f-${name}" type="text" maxlength="${o.maxlength || 140}" value="${e(val ?? '')}" ${o.ph ? `placeholder="${e(o.ph)}"` : ''} autocomplete="off">`;
  else if (o.type === 'select') ctl = `<select name="${name}" id="f-${name}">${U.opt(o.options, val, o.empty)}</select>`;
  else if (o.type === 'textarea') ctl = `<textarea name="${name}" id="f-${name}" ${o.ph ? `placeholder="${e(o.ph)}"` : ''}>${e(val || '')}</textarea>`;
  else if (o.type === 'checks') ctl = `<div class="checks" role="group" aria-label="${e(label)}">${o.options.map(x => { const v = typeof x === 'object' ? x.k : x, n = typeof x === 'object' ? x.name : x; return `<label><input type="checkbox" name="${name}[]" value="${e(v)}" ${(val || []).includes(v) ? 'checked' : ''}>${e(n)}</label>`; }).join('')}</div>`;
  else if (o.type === 'check') ctl = `<div class="checks"><label><input type="checkbox" name="${name}" ${val ? 'checked' : ''}>${e(o.text || label)}</label></div>`;
  else ctl = `<input name="${name}" id="f-${name}" type="${o.type || 'text'}" value="${e(val ?? '')}" ${o.ph ? `placeholder="${e(o.ph)}"` : ''} ${o.step ? `step="${o.step}"` : ''} ${o.min !== undefined ? `min="${o.min}"` : ''} ${o.max !== undefined ? `max="${o.max}"` : ''} ${o.list ? `list="${o.list}"` : ''} autocomplete="off">`;
  if (o.quick) ctl += U.quickDates(name);
  const tag = o.type === 'checks' || o.type === 'check' || o.type === 'cat' || o.quick ? 'div' : 'label';
  return `<${tag} class="field ${o.full ? 'full' : ''}"><span>${e(label)}${req}</span>${ctl}${o.hint ? `<small class="hint">${o.hint}</small>` : ''}</${tag}>`;
};
A.act.qdate = (d, el) => { const form = el.closest('form'); const inp = form && form.elements[d.t]; if (inp) { inp.value = A.addBizDays(A.today(), +d.d); inp.dispatchEvent(new Event('input', { bubbles: true })); } };
U.vals = function (form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.name.endsWith('[]')) { const k = el.name.slice(0, -2); out[k] = out[k] || []; if (el.checked) out[k].push(el.value); continue; }
    if (el.type === 'checkbox') out[el.name] = el.checked;
    else if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; else if (!(el.name in out)) out[el.name] = null; }
    else if (el.type === 'number') out[el.name] = el.value === '' ? null : Number(el.value);
    else out[el.name] = el.value.trim() === '' ? null : el.value.trim();
  }
  for (const k of Object.keys(out)) {
    if (!k.endsWith('__other')) continue;
    const base = k.slice(0, -7);
    if (out[base] === 'Otro' && out[k]) out[base] = 'Otro: ' + out[k];
    delete out[k];
  }
  return out;
};

/* ---------- modal ---------- */
U.modal = function (o) {
  U.closeModal();
  const ov = document.createElement('div'); ov.className = 'ov'; ov.id = 'ov';
  ov.innerHTML = `<form class="sheet ${o.wide ? 'wide' : ''} ${o.xwide ? 'xwide' : ''}" role="dialog" aria-modal="true" aria-labelledby="mt" novalidate>
    <div class="sheet-h"><div><h2 id="mt">${e(o.title)}</h2>${o.sub ? `<p>${o.sub}</p>` : ''}</div><button type="button" class="btn ghost icon" data-close aria-label="Cerrar">${I('x')}</button></div>
    <div class="sheet-b"><div class="errs" hidden></div>${o.body}</div>
    <div class="sheet-f">${o.extra || ''}<button type="button" class="btn" data-close>${o.cancel || 'Cancelar'}</button>${o.onSubmit ? `<button type="submit" class="btn pri">${o.submit || 'Guardar'}</button>` : ''}</div></form>`;
  document.body.appendChild(ov);
  const form = ov.querySelector('form');
  U._lastFocus = document.activeElement;
  const close = () => U.closeModal();
  ov.addEventListener('click', ev => { if (ev.target === ov || ev.target.closest('[data-close]')) close(); });
  ov.addEventListener('keydown', ev => { if (ev.key === 'Escape') close(); });
  form.addEventListener('submit', ev => {
    ev.preventDefault();
    if (!o.onSubmit) return close();
    let r;
    try { r = o.onSubmit(U.vals(form), form); } catch (err) { r = { ok: false, errors: [err.message] }; console.error(err); }
    if (r && r.ok === false) {
      const box = form.querySelector('.errs'); box.hidden = false;
      box.innerHTML = `<b>Revisa antes de guardar:</b><ul>${(r.errors || []).map(x => `<li>${e(x)}</li>`).join('')}</ul>`;
      box.scrollIntoView({ block: 'nearest' }); return;
    }
    close(); if (r && r.toast) U.toast(r.toast); A.render();
  });
  if (o.init) o.init(form);
  setTimeout(() => { const f = form.querySelector('.sheet-b input:not([type=hidden]),.sheet-b select,.sheet-b textarea'); if (f) f.focus(); }, 30);
  return form;
};
U.closeModal = () => { const ov = document.getElementById('ov'); if (ov) { ov.remove(); if (U._lastFocus && U._lastFocus.focus) try { U._lastFocus.focus(); } catch (x) {} } };
U.toast = function (msg) {
  let box = document.querySelector('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
  const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = I('check') + `<span></span>`; t.querySelector('span').textContent = msg; box.appendChild(t);
  setTimeout(() => t.remove(), 3600);
};
U.copy = async function (text, el) {
  try { await navigator.clipboard.writeText(text); U.toast('Copiado al portapapeles'); }
  catch (x) { U.modal({ title: 'Copia manual', body: `<p class="muted small">El navegador no permitió copiar automáticamente. Selecciona el texto y cópialo.</p><textarea class="copybox" readonly>${e(text)}</textarea>`, cancel: 'Cerrar' }); }
};
U.download = async function (filename, text, mime) {
  const dl = A.caps && A.caps.downloads;
  if (dl) {
    try { const r = await dl.save({ filename, data: text }); if (r && r.status === 'saved') U.toast('Archivo guardado: ' + filename); return; }
    catch (x) { const c = x && x.code; if (c === 'declined') return; if (c === 'rate_limited') { U.toast('Hay otra descarga pendiente; intenta en un momento'); return; } }
  }
  if (globalThis.claude) { // dentro del visor: sin descargas disponibles, ofrecer copia
    U.modal({ title: 'Copiar ' + filename, sub: 'Las descargas no están disponibles en esta vista. Copia el contenido y guárdalo como ' + e(filename) + '.', body: `<textarea class="copybox" id="dlText" readonly>${e(text.length > 400000 ? text.slice(0, 400000) + '\n…(recortado en pantalla; el botón copia todo)' : text)}</textarea>`, extra: `<button type="button" class="btn pri" data-act="copyDl">${I('copy')}Copiar todo</button>`, cancel: 'Cerrar' });
    U._dlText = text; return;
  }
  try {
    const url = URL.createObjectURL(new Blob([text], { type: mime || 'text/plain' }));
    const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    U.toast('Descarga iniciada: ' + filename);
  } catch (x) { U.copy(text); }
};
A.act.copyDl = () => U.copy(U._dlText || '');
})();
