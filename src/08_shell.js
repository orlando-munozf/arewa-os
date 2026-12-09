/* Arewá CRM · armazón, ruteo, entorno y arranque */
(function () {
const A = globalThis.A;
const e = A.esc, U = A.ui, I = U.i;

A.NAV = [
  { k: 'inicio', name: 'Inicio', icon: 'home', area: 'ventas' }, { k: 'leads', name: 'Leads', icon: 'target', area: 'ventas' },
  { k: 'pipeline', name: 'Pipeline', icon: 'kanban', area: 'ventas' }, { k: 'agenda', name: 'Agenda de valor', icon: 'calcheck', area: 'ventas' },
  { k: 'prioridades', name: 'Prioridades', icon: 'grid', area: 'ventas' }, { k: 'cuentas', name: 'Cuentas y contactos', icon: 'building', area: 'ventas' },
  { k: 'inteligencia', name: 'Inteligencia', icon: 'chart', area: 'ventas' },
  { k: 'finanzas', name: 'Proyectos', icon: 'grid', area: 'fin' }, { k: 'numeros', name: 'Números del mes', icon: 'zap', area: 'fin' },
  { k: 'cobranza', name: 'Facturas y cobros', icon: 'file', area: 'fin' }, { k: 'liquidez', name: 'Liquidez', icon: 'db', area: 'fin' },
  { k: 'gastos', name: 'Gastos y presupuesto', icon: 'layers', area: 'fin' },
  { k: 'resultados', name: 'Resultados', icon: 'chart', area: 'fin' }, { k: 'compensacion', name: 'Tu compensación', icon: 'user', area: 'fin' },
  { k: 'cierre', name: 'Cierre de mes', icon: 'calcheck', area: 'fin' },
  { k: 'performance', name: 'Impacto por proyecto', icon: 'star', area: 'perf' },
  { k: 'ajustes', name: 'Ajustes', icon: 'settings', area: 'cfg' }, { k: 'alertas', name: 'Alertas', icon: 'alert', area: 'cfg' },
];
A.AREAS = [{ k: 'ventas', name: 'Ventas', home: 'inicio' }, { k: 'fin', name: 'Finanzas', home: 'finanzas' }, { k: 'perf', name: 'Performance', home: 'performance' }];
A.areaOf = v => (v === 'pf' ? 'perf' : v === 'opp' || v === 'account' ? 'ventas' : ((A.NAV.find(n => n.k === v) || {}).area || 'ventas'));
// las oportunidades se enrutan como #opp-<id> para no chocar con ids que ya empiezan por "op-"
A.go = function (v, id) { const h = id ? `${v === 'opp' ? 'opp' : 'ac'}-${id}` : v; if (location.hash !== '#' + h) location.hash = h; else A.render(); window.scrollTo(0, 0); };
A.routeOf = () => { const h = (location.hash || '').replace(/^#/, ''); if (h.startsWith('opp-')) return { v: 'opp', id: h.slice(4) }; if (h.startsWith('ac-')) return { v: 'account', id: h.slice(3) }; if (h.startsWith('pf-')) return { v: 'pf', id: h.slice(3) }; if (A.NAV.some(n => n.k === h)) return { v: h }; return { v: 'inicio' }; };

A.render = function () { cancelAnimationFrame(A._raf); A._raf = requestAnimationFrame(A._render); };
A._render = function () {
  const root = document.getElementById('app'); if (!root) return;
  if (!A.S || !A.S.ready) { root.innerHTML = `<div style="display:grid;place-items:center;min-height:100vh;padding:30px;text-align:center"><div><div class="brand" style="display:inline-flex;margin-bottom:18px"><img src="logo.png" alt="arewá"></div><p class="anchor">Conectando con tu base de datos…</p><p class="muted small" style="margin-top:8px">Si tarda más de 10 segundos verás el aviso y podrás seguir trabajando.</p></div></div>`; return; }
  const ae = document.activeElement, focusId = ae && ae.id, sel = ae && ae.selectionStart;
  if (!root.querySelector('.app')) root.innerHTML = `<div class="topbar"><button class="btn icon sm" data-act="menu" aria-label="Abrir menú">${I('menu')}</button><img src="logo.png" alt="arewá"><span class="sp"></span><a class="btn icon sm bell" id="tb-bell" href="#alertas" aria-label="Alertas"></a><span class="chip ${A.S.env === 'demo' ? 'info' : 'dark'}" id="tb-env"></span></div><div class="app"><nav class="side" id="side" aria-label="Navegación principal"></nav><main class="main" id="main" tabindex="-1"></main></div><nav class="bnav" id="bnav" aria-label="Navegación inferior"></nav>`;
  const appEl = root.querySelector('.app'); if (appEl) appEl.classList.toggle('side-min', !!U.pref.get('sideMin', false));
  const r = A.routeOf(); A.cur = r;
  if (A.perfSync) A.perfSync().then(x => { if (x && x.n) U.toast(`Llegaron ${x.n} evaluación(es) de Performance`); }).catch(() => {});
  if (A.cxSync) A.cxSync().then(x => { if (x && x.n) U.toast(`Llegaron ${x.n} respuesta(s) de la encuesta`); }).catch(() => {});
  const M = A.S.model();
  try { A.alertCount = A.alertsVisible ? A.alertsVisible(M, false).length : 0; } catch (x) { console.error(x); A.alertCount = 0; }
  document.getElementById('side').innerHTML = A.sidebar(M, r);
  const bell = document.getElementById('tb-bell'); if (bell) bell.innerHTML = `${I('alert')}${A.alertCount ? `<b class="badge">${A.alertCount}</b>` : ''}`;
  document.getElementById('bnav').innerHTML = A.bottomNav(r);
  const tb = document.getElementById('tb-env'); if (tb) { tb.className = 'chip ' + (A.S.env === 'demo' ? 'info' : 'dark'); tb.textContent = A.S.env === 'demo' ? 'DEMO' : 'REAL'; }
  let html = '';
  try {
    if (r.v === 'opp') html = A.V.opp(M, r.id);
    else if (r.v === 'account') html = A.V.account(M, r.id);
    else if (r.v === 'pf') html = A.V.pf(M, r.id);
    else html = (A.V[r.v] || A.V.inicio)(M);
  } catch (err) { console.error(err); html = `<div class="banner bad">${I('alert')}<div><b>Esta vista falló al dibujarse.</b> ${e(err.message)}. Tus datos no se modificaron.</div></div>`; }
  const main = document.getElementById('main');
  main.innerHTML = A.envBanner() + html;
  A.labelStacks(main);
  A.ch.mountAll(main);
  if (A.after) { const f = A.after; A.after = null; try { f(); } catch (x) { console.error(x); } }
  if (focusId) { const el = document.getElementById(focusId); if (el) { el.focus(); try { if (sel !== null && sel !== undefined) el.setSelectionRange(sel, sel); } catch (x) {} } }
  document.title = (r.v === 'opp' ? 'Oportunidad' : r.v === 'account' ? 'Cuenta' : r.v === 'pf' ? 'Performance' : (A.NAV.find(n => n.k === r.v) || {}).name || 'Inicio') + ' · Arewá OS';
};
A.act.sideToggle = d => {
  U.pref.set('sideMin', !U.pref.get('sideMin', false));
  if (d && d.focus) { U.pref.set('sideMin', false); A.after = () => { const g = document.getElementById('gsearch'); if (g) g.focus(); }; }
  A.render();
};
A.envBanner = function () {
  const S = A.S; let s = '';
  if (S.env === 'demo') s += `<div class="banner demo">${I('flask')}<div><b>Datos DEMO ficticios.</b><span class="hm"> Ninguna cuenta, cifra ni persona es real; las metas DEMO no están aprobadas. Este entorno vive solo en tu navegador y nunca se mezcla con la base real.</span> <button class="btn sm" data-act="env" data-env="real" style="margin-left:6px">Cambiar a REAL</button></div></div>`;
  else if (S.adapter.kind === 'local') s += `<div class="banner warn">${I('alert')}<div><b>Modo local:</b> la base de datos del artifact no está disponible en esta vista. ${e(S.adapter.label)}. Exporta un respaldo antes de cambiar de dispositivo.</div></div>`;
  if (S.warn) s += `<div class="banner bad">${I('alert')}<div>${e(S.warn)}</div></div>`;
  return s;
};
A.badges = function (M) {
  const lateLeads = M.leads.filter(l => { const s = A.calc.leadSla(l, M.cfg); return !s.done && s.late; }).length;
  const overdue = M.tasks.filter(t => t.owner_side === 'arewa' && t.status === 'pendiente' && t.due && t.due < M.today).length + M.opps.filter(o => A.calc.isOpen(o) && M.ov[o.id].health.k === 'vencida').length;
  const F = A.fin && A.fin.model ? A.fin.model(M) : null;
  return { leads: lateLeads, agenda: overdue, finanzas: F ? F.sales.filter(s => s.st.k === 'vencida').length : 0, cierre: F && F.closePending ? 1 : 0 };
};
A.sidebar = function (M, r) {
  const S = A.S;
  const badge = A.badges(M);
  const cur = r.v === 'opp' ? 'pipeline' : r.v === 'account' ? 'cuentas' : r.v === 'pf' ? 'performance' : r.v;
  const area = A.areaOf(r.v) === 'cfg' ? (A.lastArea || 'ventas') : A.areaOf(r.v); A.lastArea = area;
  const synced = ['artifact', 'supabase'].includes(S.adapter.kind);
  const st = synced ? (S.adapter.pending ? 'Guardando…' : (S.adapter.kind === 'supabase' ? 'Guardado en tu base' : 'Sincronizado') + (S.savedAt ? ' · ' + A.fmtDateTime(S.savedAt).split(' ').pop() : '')) : S.adapter.label;
  const ico = a => (a.k === 'fin' ? I('chart') : a.k === 'perf' ? I('star') : I('kanban'));
  const min = !!U.pref.get('sideMin', false);
  const tip = t => (min ? ` title="${e(t)}"` : '');
  return `<div class="brand"><img class="brand-full" src="logo.png" alt="arewá"><img class="brand-mark" src="logo.png" alt=""><span>OS</span></div>
  <button type="button" class="side-tg" data-act="sideToggle" aria-label="${min ? 'Mostrar barra' : 'Esconder barra'}" title="${min ? 'Mostrar barra' : 'Esconder barra'}">${I('chev')}<span>${min ? 'Mostrar' : 'Esconder barra'}</span></button>
  <nav class="areas" aria-label="Módulo">${A.AREAS.map(a => `<a href="#${a.home}" class="area-r" ${area === a.k ? 'aria-current="true"' : ''} data-act="nav"${tip(a.name)}>${ico(a)}<span>${e(a.name)}</span></a>`).join('')}</nav>
  <div class="search">${min ? `<button type="button" class="nav-r" data-act="sideToggle" data-focus="1" title="Buscar">${I('search')}<span>Buscar</span></button>` : `<label class="sr" for="gsearch">Buscar</label>${I('search')}<input id="gsearch" type="search" placeholder="Buscar cuenta, contacto, oportunidad" autocomplete="off" data-search value="${e(A.gq || '')}">${A.gq ? A.searchResults(M, A.gq) : ''}`}</div>
  <nav class="navl" aria-label="Secciones">${A.NAV.filter(n => n.area === area).map(n => `<a class="nav-r" href="#${n.k}" ${cur === n.k ? 'aria-current="page"' : ''} data-act="nav"${tip(n.name)}>${I(n.icon)}<span>${e(n.name)}</span>${badge[n.k] ? `<b class="badge" aria-label="${badge[n.k]} pendientes">${badge[n.k]}</b>` : ''}</a>`).join('')}</nav>
  ${area === 'fin' ? `<div class="quick"><span class="lbl">Registrar</span>
    <button data-act="uploadInvoice"${tip('Factura (XML + PDF)')}>${I('upload')}<span>Factura (XML + PDF)</span></button>
    <button data-act="newPayment"${tip('Cobro')}>${I('plus')}<span>Cobro</span></button>
    <button data-act="newExpense"${tip('Gasto')}>${I('plus')}<span>Gasto</span></button></div>` : area === 'perf' ? '' : `<div class="quick"><span class="lbl">Registrar</span>
    <button data-act="newLead"${tip('Lead')}>${I('plus')}<span>Lead</span></button>
    <button data-act="newOpp"${tip('Oportunidad')}>${I('plus')}<span>Oportunidad</span></button>
    <button data-act="logActivity"${tip('Actividad o seguimiento')}>${I('msgs')}<span>Actividad o seguimiento</span></button></div>`}
  <div class="side-foot">
    <a class="tile row" href="#alertas" ${cur === 'alertas' ? 'aria-current="page"' : ''} data-act="nav"${tip('Alertas')}>${I('alert')}<span>Alertas</span>${A.alertCount ? `<b class="badge" aria-label="${A.alertCount} para hoy">${A.alertCount}</b>` : ''}</a>
    <a class="tile row" href="#ajustes" ${cur === 'ajustes' ? 'aria-current="page"' : ''} data-act="nav"${tip('Ajustes')}>${I('settings')}<span>Ajustes</span></a>
    <button class="envchip" data-act="envMenu" aria-label="Entorno de datos"${tip(S.env === 'demo' ? 'Entorno DEMO' : 'Entorno REAL')}><span class="dot" style="background:${S.env === 'demo' ? '#60A5FA' : '#22C55E'}"></span><span><b>${S.env === 'demo' ? 'Entorno DEMO' : 'Entorno REAL'}</b><small>${S.env === 'demo' ? 'Datos ficticios · cambiar' : 'Tus datos · cambiar'}</small></span></button>
    <div class="store-st">${I(synced ? 'db' : 'lock')}<span>${e(st)}</span></div>
    ${A.sb ? `<button class="tile row" data-act="signOut" type="button" title="${e((A.user && A.user.email) || '')}">${I('lock')}<span>Salir</span></button>` : ''}
  </div>`;
};
/* navegación inferior en celular: lo de todos los días + «Más» abre el menú completo */
A.bottomNav = function (r) {
  const cur = r.v === 'opp' ? 'pipeline' : r.v === 'account' ? 'cuentas' : r.v === 'pf' ? 'performance' : r.v;
  const area = A.areaOf(r.v) === 'cfg' ? (A.lastArea || 'ventas') : A.areaOf(r.v);
  const items = area === 'perf' ? [['performance', 'Impacto', 'star'], ['finanzas', 'Finanzas', 'chart'], ['inicio', 'Ventas', 'kanban']] : area === 'fin'
    ? [['finanzas', 'Proyectos', 'grid'], ['numeros', 'Números', 'zap'], ['cobranza', 'Facturas', 'file'], ['inicio', 'Ventas', 'kanban']]
    : [['inicio', 'Hoy', 'home'], ['pipeline', 'Pipeline', 'kanban'], ['agenda', 'Agenda', 'calcheck'], ['finanzas', 'Finanzas', 'chart']];
  return items.map(([k, n, ic]) => `<a href="#${k}" ${cur === k ? 'aria-current="page"' : ''} data-act="nav">${I(ic)}<span>${n}</span></a>`).join('') + `<button type="button" data-act="menu" aria-label="Más opciones">${I('menu')}<span>Más</span></button>`;
};
/* tablas apiladas en celular: cada celda lleva la etiqueta de su columna */
A.labelStacks = function (root) {
  root.querySelectorAll('table.stack').forEach(t => {
    const hs = [...t.querySelectorAll('thead th')].map(th => th.textContent.trim());
    t.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => { if (hs[i] && !td.hasAttribute('data-l')) td.setAttribute('data-l', hs[i]); }));
  });
};
A.searchResults = function (M, q) {
  const n = A.normName(q); if (n.length < 2) return '';
  const hit = s => A.normName(s || '').includes(n);
  const res = [
    ...M.opps.filter(o => hit(o.name) || hit((M.acById[o.account_id] || {}).name)).slice(0, 5).map(o => ({ ic: 'kanban', t: o.name, s: U.accName(M, o.account_id), go: ['opp', o.id] })),
    ...M.accounts.filter(a => hit(a.name)).slice(0, 4).map(a => ({ ic: 'building', t: a.name, s: a.sector || 'Cuenta', go: ['account', a.id] })),
    ...M.contacts.filter(c => hit(c.name) || hit(c.email)).slice(0, 4).map(c => ({ ic: 'user', t: c.name, s: (c.title || '') + ' · ' + U.accName(M, c.account_id), contact: c.id })),
    ...M.leads.filter(l => hit(l.company) || hit(l.contact_name)).slice(0, 3).map(l => ({ ic: 'target', t: l.contact_name || l.company, s: 'Lead · ' + (l.company || ''), lead: l.id })),
  ].slice(0, 10);
  if (!res.length) return `<div class="search-res"><div class="muted small" style="padding:8px 10px">Sin coincidencias</div></div>`;
  return `<div class="search-res">${res.map(x => `<button data-act="${x.contact ? 'editContact' : x.lead ? 'editLead' : 'openRec'}" data-v="${x.go ? x.go[0] : ''}" data-id="${e(x.go ? x.go[1] : x.contact || x.lead)}">${I(x.ic)}<span><b>${e(x.t)}</b><br><small class="muted">${e(x.s)}</small></span></button>`).join('')}</div>`;
};

/* ---------- eventos globales ---------- */
A.bind = function () {
  document.addEventListener('click', ev => {
    const op = ev.target.closest('[data-open]');
    if (op && !ev.target.closest('[data-act]')) { A.go('opp', op.getAttribute('data-open')); return; }
    const el = ev.target.closest('[data-act]'); if (!el) return;
    const fn = A.act[el.dataset.act]; if (!fn) return;
    if (el.tagName === 'A' && el.dataset.act !== 'nav') ev.preventDefault();
    try { fn(el.dataset, el, ev); } catch (err) { console.error(err); U.toast('Error: ' + err.message); }
  });
  document.addEventListener('keydown', ev => {
    const row = ev.target.closest && ev.target.closest('tr[data-href],[role=button][data-href]');
    if (row && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); row.click(); }
  });
  document.addEventListener('input', ev => {
    const t = ev.target;
    if (t.matches('[data-search]')) { A.gq = t.value; A.render(); }
    if (t.matches('[data-filter]')) { clearTimeout(A._ft); A._ft = setTimeout(() => { A.setFilter(t.dataset.filter, t.value); }, t.type === 'search' ? 180 : 0); }
  });
  document.addEventListener('change', ev => { const t = ev.target; if (t.matches('select[data-filter],input[type=date][data-filter],input[type=checkbox][data-filter]')) A.setFilter(t.dataset.filter, t.type === 'checkbox' ? t.checked : t.value); });
  window.addEventListener('hashchange', () => { A.gq = ''; const sd = document.getElementById('side'); if (sd) sd.classList.remove('open'); A.render(); });
  document.addEventListener('click', ev => { if (A.gq && !ev.target.closest('.search')) { A.gq = ''; A.render(); } });
};
A.filters = U.pref.get('filters', {});
A.setFilter = function (k, v) { A.filters[k] = v; U.pref.set('filters', A.filters); A.render(); };
A.fv = (k, d) => (A.filters[k] === undefined || A.filters[k] === null ? d : A.filters[k]);

Object.assign(A.act, {
  nav: () => {},
  menu: () => document.getElementById('side').classList.toggle('open'),
  openRec: d => { A.gq = ''; A.go(d.v, d.id); },
  go: d => A.go(d.v, d.id),
  setf: d => A.setFilter(d.k, d.val),
  env: d => A.switchEnv(d.env),
  envMenu: () => U.modal({
    title: 'Entorno de datos', sub: 'DEMO y REAL nunca se mezclan: son bases separadas.',
    body: `<div class="list">
      <div class="li"><div class="ic">${I('flask')}</div><div class="bd"><b>DEMO</b><span class="small muted">Conjunto ficticio para conocer y probar el CRM. Vive solo en este navegador; puedes restablecerlo en Ajustes.</span></div><div class="ac"><button type="button" class="btn ${A.S.env === 'demo' ? 'pri' : ''}" data-act="env" data-env="demo">${A.S.env === 'demo' ? 'Activo' : 'Usar DEMO'}</button></div></div>
      <div class="li"><div class="ic">${I('db')}</div><div class="bd"><b>REAL</b><span class="small muted">${A.sb ? 'Tus cuentas, leads, oportunidades y finanzas. Se guardan en tu base privada; solo entra quien tiene tu sesión y el código de tu iPhone.' : 'Tus cuentas, leads y oportunidades. Se guardan en la base de datos privada de este artifact (o localmente si la base no está disponible).'}</span></div><div class="ac"><button type="button" class="btn ${A.S.env === 'real' ? 'pri' : ''}" data-act="env" data-env="real">${A.S.env === 'real' ? 'Activo' : 'Usar REAL'}</button></div></div></div>`,
    cancel: 'Cerrar',
  }),
});

A.lsOK = function () { try { const k = '__arewa_t'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch (x) { return false; } };
A.getCap = async function (name) {
  try { if (!window.claude || typeof window.claude.use !== 'function') return null; return await window.claude.use(name); } catch (x) { return null; }
};
A.switchEnv = async function (env) {
  U.closeModal();
  if (A.S && A.S.adapter && A.S.adapter.close) A.S.adapter.close();
  A.S = null; A.render();
  let adapter;
  const ls = A.lsOK();
  if (env === 'demo') adapter = ls ? new A.LocalAdapter('arewa-crm-demo-v2', 'DEMO en este navegador · datos ficticios') : Object.assign(new A.MemoryAdapter(), { label: 'DEMO en memoria · se reinicia al recargar' });
  else if (A.SUPA) {
    if (!A.sb || !A.org) throw new Error('Sin sesión: recarga la página para entrar.');
    adapter = new A.SupabaseAdapter(A.sb, A.org);
  } else {
    const db = await A.getCap('db');
    adapter = db ? new A.ArtifactDbAdapter(db, 'crm/real') : ls ? new A.LocalAdapter('arewa-crm-real-local-v1') : Object.assign(new A.MemoryAdapter(), { label: 'Sin almacenamiento disponible: los cambios se pierden al recargar', kind: 'local' });
  }
  const S = new A.Store(adapter, env);
  S.actor = U.pref.get('actor', 'Orlando Muñoz');
  try { await S.load(); }
  catch (x) { if (adapter.kind !== 'supabase') throw x; console.error(x); A.loadError(x); return; }
  if (env === 'demo' && !Object.keys(S.data.opportunities).length) A.seedDemo(S);
  A.S = S; U.pref.set('env', env);
  try { A.ops.ensureFolios(); } catch (x) { console.error(x); }
  S.on(() => A.render());
  A.render();
};
A.seedDemo = function (S) {
  const D = A.makeDemo(A.today());
  for (const c of A.COLLS) S.data[c] = D[c] || {};
  S.version++; if (S.adapter.flush) S.adapter.flush(S);
};
A.boot = async function () {
  A.bind(); A.bindFilters(); A.ch.initTip();
  if (A.SUPA) { await A.auth.gate(); A.started = true; }
  await A.switchEnv(U.pref.get('env', A.SUPA ? 'real' : 'demo'));
  A.caps = A.caps || {};
  A.getCap('downloads').then(d => { A.caps.downloads = d; });
};
})();
