/* Arewá OS · alertas: pocas, accionables y según tu semana (motor puro + bandeja) */
(function () {
const A = globalThis.A;
const C = A.calc;
A.ALERT_LEVELS = { urgente: { name: 'Urgente', cls: 'bad', icon: 'zap' }, hoy: { name: 'Hoy', cls: 'warn', icon: 'clock' }, semana: { name: 'Esta semana', cls: 'info', icon: 'calcheck' } };
A.DEFAULT_CONFIG.alerts = A.DEFAULT_CONFIG.alerts || { deliveryDays: [2, 4], digestDays: [1, 3], weeklyDay: 5 };

/* motor: cada alerta tiene un id estable (para posponer), nivel, área y una acción que la resuelve */
A.alertsBuild = function (M) {
  const t = M.today, cfg = M.cfg, out = [];
  const add = (lvl, area, id, title, detail, act) => out.push({ id, lvl, area, title, detail, act });
  for (const l of M.leads) {
    const s = C.leadSla(l, cfg);
    if (!s.done && s.late) add(s.meta ? 'urgente' : 'hoy', 'ventas', 'lead-sla-' + l.id, `Lead ${s.meta ? 'de Meta Ads ' : ''}sin primera respuesta`, `${l.contact_name || l.company || 'Lead'} · ${A.fmtNum(s.hours, 1)} h hábiles`, { label: 'Responder', act: 'respondLead', id: l.id });
  }
  for (const x of M.tasks.filter(x => x.owner_side === 'arewa' && x.status === 'pendiente' && x.due && x.due < t)) add('urgente', 'ventas', 'task-' + x.id, 'Compromiso propio vencido', `${x.title} · ${(M.oppById[x.opportunity_id] || {}).name || ''}`, { label: 'Marcar cumplido', act: 'doneTask', id: x.id });
  for (const o of M.opps.filter(C.isOpen)) {
    const v = M.ov[o.id], i = A.STAGE_IDX[o.stage], acc = (M.acById[o.account_id] || {}).name || '';
    if (v.health.k === 'vencida') add('hoy', 'ventas', 'step-' + o.id + '-' + o.next_step_due, 'Siguiente paso vencido', `${acc} · ${o.next_step || o.name} · ${A.fmtRel(o.next_step_due)}`, { label: 'Registrar seguimiento', act: 'logActivity', opp: o.id });
    if (v.health.k === 'sin_info' && i >= 1) add('hoy', 'ventas', 'nostep-' + o.id, 'Oportunidad sin siguiente paso', `${acc} · ${o.name}`, { label: 'Definir paso', act: 'nextStep', id: o.id });
    if (o.stage === 's07' && !o.acceptance_evidence) add('hoy', 'ventas', 'acc-' + o.id, 'Cierre comprometido sin evidencia', `${acc} · ${o.name}`, { label: 'Abrir', act: 'go', v: 'opp', id: o.id });
    for (const p of (M.propsByOpp[o.id] || []).filter(p => ['presentada', 'en_revision'].includes(p.status) && p.review_date && p.review_date <= t)) add('hoy', 'ventas', 'prop-' + p.id + '-' + p.review_date, 'Llegó la fecha de revisión de la propuesta', `${acc} · v${p.version} · ${A.fmtRel(p.review_date)}`, { label: 'Registrar seguimiento', act: 'logActivity', opp: o.id });
    if (v.health.k === 'estancada') add('semana', 'ventas', 'stall-' + o.id, 'Oportunidad estancada', `${acc} · ${v.health.days} días sin interacción significativa`, { label: 'Revisar', act: 'go', v: 'opp', id: o.id });
    if (i >= 3 && !v.aos.complete) add('semana', 'ventas', 'aos-' + o.id, 'AOS incompleto en etapa avanzada', `${acc} · ${A.stageById(o.stage).short} · cobertura ${Math.round(v.aos.coverage * 100)}%`, { label: 'Calificar', act: 'aosTab', id: o.id });
    if (i >= 2 && v.aos.complete && v.aos.category === 'D') add('semana', 'ventas', 'aosd-' + o.id, 'AOS D que sigue avanzando', `${acc} · ${o.name}: decide si vale tu tiempo`, { label: 'Revisar', act: 'go', v: 'opp', id: o.id });
  }
  for (const f of M.frictions.filter(f => !f.resolved)) add('semana', 'ventas', 'fr-' + f.id, 'Fricción con un cliente sin resolver', f.kind, { label: 'Resolver', act: 'resolveFriction', id: f.id });
  if (A.fin && A.fin.model) {
    const fin = A.fin.model(M), soon = A.addDays(t, 5);
    for (const s of fin.sales) {
      const nm = `${s.acc.name || ''} · ${s.opp.name || ''}`;
      if (s.st.k === 'vencida') add('urgente', 'finanzas', 'od-' + s.ct.id, 'Cobro vencido', `${nm} · ${A.fmtMoney(s.st.balance)}`, { label: 'Registrar cobro', act: 'newPayment', ct: s.ct.id });
      if (s.st.unbilledAlert) add('hoy', 'finanzas', 'unb-' + s.ct.id, 'Venta ganada sin facturar', `${nm} · ${s.st.days} días`, { label: 'Subir factura', act: 'uploadInvoice', ct: s.ct.id });
    }
    for (const inv of fin.invs) { const st = fin.invState(inv); if (st.k === 'pendiente' && st.due && st.due >= t && st.due <= soon) add('hoy', 'finanzas', 'due-' + inv.id, 'Cobro por vencer', `${inv.receptor || ''} · ${A.fmtMoney(st.balance)} · vence ${A.fmtRel(st.due)}`, { label: 'Registrar cobro', act: 'newPayment', ct: inv.contract_id }); }
    if (fin.closePending) add(+t.slice(8, 10) <= 10 ? 'hoy' : 'semana', 'finanzas', 'close-' + fin.closePendingKey, `Falta el cierre de ${A.monthLabel(fin.closePendingKey)}`, 'Sin él, lo devengado y tu variable son estimados', { label: 'Hacer cierre', act: 'go', v: 'cierre' });
    const m = fin.month(t.slice(0, 7));
    if (m.budgetUse !== null && m.budgetUse > 1) add('semana', 'finanzas', 'bud-' + m.key, 'Gasto de estructura arriba del presupuesto', `${A.fmtPct(m.budgetUse)} del presupuesto del mes`, { label: 'Ver gastos', act: 'go', v: 'gastos' });
    if (fin.cash !== null && fin.cash < fin.cushion) add('semana', 'finanzas', 'cash-' + t.slice(0, 7), 'Liquidez debajo del colchón', `${A.fmtMoney(fin.cash)} de ${A.fmtMoney(fin.cushion)}: tu variable espera`, { label: 'Ver liquidez', act: 'go', v: 'liquidez' });
  }
  const ord = { urgente: 0, hoy: 1, semana: 2 };
  return out.sort((a, b) => ord[a.lvl] - ord[b.lvl]);
};
/* qué niveles se muestran hoy según tu semana (martes y jueves: entrega) */
A.alertScope = function (today, cfg) {
  const cap = x => x.charAt(0).toUpperCase() + x.slice(1);
  const c = Object.assign({}, A.DEFAULT_CONFIG.alerts, cfg.alerts || {});
  const dow = new Date(A.dToMs(today)).getUTCDay();
  if (c.deliveryDays.includes(dow)) return { lv: ['urgente'], why: `${cap(A.DIAS[dow])} es día de entrega: solo lo urgente.` };
  if (dow === c.weeklyDay) return { lv: ['urgente', 'hoy', 'semana'], why: `${cap(A.DIAS[dow])} de análisis: urgente, hoy y la revisión de la semana.` };
  if (c.digestDays.includes(dow)) return { lv: ['urgente', 'hoy'], why: `${cap(A.DIAS[dow])} de operación y seguimiento: urgente y lo de hoy.` };
  return { lv: ['urgente'], why: 'Fin de semana: solo lo urgente.' };
};
A.alertsVisible = function (M, all) {
  const snooze = (A.ui && A.ui.pref.get('alertSnooze', {})) || {};
  const list = A.alertsBuild(M).filter(a => !(snooze[a.id] && snooze[a.id] > M.today));
  if (all) return list;
  const sc = A.alertScope(M.today, M.cfg);
  return list.filter(a => sc.lv.includes(a.lvl));
};

if (!A.ui) return; // en Node solo se carga el motor
const e = A.esc, U = A.ui, I = U.i;
A.V.alertas = function (M) {
  const tab = U.pref.get('alTab', 'ahora'), sc = A.alertScope(M.today, M.cfg);
  const all = A.alertsVisible(M, true), now = A.alertsVisible(M, false), list = tab === 'ahora' ? now : all;
  const snoozed = A.alertsBuild(M).length - all.length;
  const row = a => { const L = A.ALERT_LEVELS[a.lvl]; const x = a.act || {}; return `<div class="li al"><div class="ic ${L.cls}">${I(a.area === 'finanzas' ? 'chart' : L.icon)}</div><div class="bd"><b>${e(a.title)}</b><span class="small muted">${e(a.detail)}</span><span class="tiny"><span class="chip ${L.cls}">${e(L.name)}</span> <span class="tag">${a.area === 'finanzas' ? 'Finanzas' : 'Ventas'}</span></span></div><div class="ac">${x.act ? `<button class="btn sm pri" data-act="${e(x.act)}" ${x.id ? `data-id="${e(x.id)}"` : ''} ${x.opp ? `data-opp="${e(x.opp)}"` : ''} ${x.ct ? `data-ct="${e(x.ct)}"` : ''} ${x.v ? `data-v="${e(x.v)}"` : ''}>${e(x.label)}</button>` : ''}<button class="btn sm ghost" data-act="alSnooze" data-id="${e(a.id)}" title="Volver a mostrar en 2 días">${I('clock')}2 días</button></div></div>`; };
  return `<div class="head"><div class="t"><h1>Alertas</h1><p class="anchor">Si no cambia lo que haces hoy, no es alerta.</p></div></div>
  <div class="banner demo">${I('calcheck')}<div>${e(sc.why)} ${tab === 'ahora' && all.length > now.length ? `<button class="btn sm" data-act="alTab" data-k="todas">Ver las ${all.length}</button>` : ''}</div></div>
  <div class="seg" role="group" style="margin-bottom:14px"><button aria-pressed="${tab === 'ahora'}" data-act="alTab" data-k="ahora">Para hoy<span class="n">${now.length}</span></button><button aria-pressed="${tab === 'todas'}" data-act="alTab" data-k="todas">Todas<span class="n">${all.length}</span></button></div>
  ${['urgente', 'hoy', 'semana'].map(lv => { const xs = list.filter(a => a.lvl === lv); return xs.length ? `<div class="card sec"><div class="card-h"><h2>${I(A.ALERT_LEVELS[lv].icon)}${e(A.ALERT_LEVELS[lv].name)}</h2><span class="small muted">${xs.length}</span></div><div class="list">${xs.map(row).join('')}</div></div>` : ''; }).join('') || `<div class="card"><div class="empty">${I('checkc')}<b>Nada pendiente por ahora</b><span class="small">Las alertas desaparecen solas cuando resuelves lo que las causa.</span></div></div>`}
  <p class="tiny muted" style="margin-top:12px">${snoozed ? snoozed + ' pospuesta(s). ' : ''}Cuando la app viva en os.arewamx.com, las urgentes llegarán a tu iPhone y el resumen al correo los lunes y miércoles.</p>`;
};
A.act.alTab = d => { U.pref.set('alTab', d.k); A.render(); };
A.act.alSnooze = d => { const x = U.pref.get('alertSnooze', {}); x[d.id] = A.addDays(A.today(), 2); U.pref.set('alertSnooze', x); U.toast('Te la vuelvo a mostrar en 2 días'); A.render(); };
})();
