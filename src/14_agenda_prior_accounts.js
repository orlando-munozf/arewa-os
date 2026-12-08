/* Arewá CRM · Agenda de valor, Prioridades, Cuentas y contactos */
(function () {
const A = globalThis.A;
const e = A.esc, U = A.ui, I = U.i, C = A.calc, CH = A.ch;

/* ---------- prioridad operativa transparente ---------- */
C.opPriority = function (o, M) {
  const v = M.ov[o.id], t = M.today, why = []; let s = 0;
  if (v.ownOverdue.length) { s += 3; why.push(['+3', 'compromiso propio vencido']); }
  if (v.health.k === 'vencida') { s += 2; why.push(['+2', 'siguiente paso vencido']); }
  if (o.expected_close && A.inRange(o.expected_close, t, A.addDays(t, 14))) { s += 1.5; why.push(['+1.5', 'decisión en 14 días']); }
  if (o.value_net >= M.cfg.bigValue) { s += 1; why.push(['+1', 'monto ≥ ' + A.fmtMoney(M.cfg.bigValue, { short: true })]); } else if (o.value_net >= M.cfg.bigValue / 2) { s += 0.5; why.push(['+0.5', 'monto ≥ ' + A.fmtMoney(M.cfg.bigValue / 2, { short: true })]); }
  if (v.aos.category === 'A') { s += 1; why.push(['+1', 'AOS A']); } else if (v.aos.category === 'B') { s += 0.5; why.push(['+0.5', 'AOS B']); }
  if (A.STAGE_IDX[o.stage] >= 4 && v.committee.missingKey.length) { s += 0.5; why.push(['+0.5', 'riesgo: falta ' + v.committee.missingKey.map(A.roleName).join(' y ').toLowerCase()]); }
  if (v.health.k === 'estancada') { s += 0.5; why.push(['+0.5', 'estancada']); }
  if (C.inWait(o, t)) { s -= 2; why.push(['−2', 'espera acordada (no presionar)']); }
  return { s, why };
};

/* ---------- Agenda de valor ---------- */
A.V.agenda = function (M) {
  const tab = U.pref.get('agTab', 'hoy'), t = M.today, cfg = M.cfg;
  const dismissed = U.pref.get('dismissed', {}); const dk = id => dismissed[id] === t;
  const head = `<div class="head"><div class="t"><h1>Agenda de valor</h1><p class="anchor">Primero lo que prometiste; después lo que facilita una decisión.</p></div><div class="acts"><button class="btn pri" data-act="logActivity">${I('msgs')}Registrar seguimiento</button><button class="btn" data-act="addTask">${I('flag')}Compromiso</button></div></div>
  <div class="filters"><div class="seg" role="group" aria-label="Vista">${[['hoy', 'Hoy'], ['semana', 'Esta semana'], ['espera', 'En espera'], ['calendario', 'Calendario'], ['calidad', 'Calidad del seguimiento']].map(([k, n]) => `<button aria-pressed="${tab === k}" data-act="agTab" data-k="${k}">${n}</button>`).join('')}</div></div>`;
  if (tab === 'espera') return head + `<div class="card">${A.inboxHTML(A.inbox(M, 'espera'), M)}</div>`;
  if (tab === 'calendario') return head + A.calendarHTML(M);
  if (tab === 'calidad') return head + A.vfsHTML(M);
  const end = tab === 'semana' ? A.addDays(t, 7) : t;
  const own = M.tasks.filter(x => x.owner_side === 'arewa' && x.status === 'pendiente' && x.due && x.due <= end).sort((a, b) => a.due.localeCompare(b.due));
  const open = M.opps.filter(C.isOpen);
  const needs = open.filter(o => { const v = M.ov[o.id]; return !dk(o.id) && (v.ownOverdue.length || ['vencida', 'sin_info', 'estancada'].includes(v.health.k) || (o.next_step_due && o.next_step_due <= end && !C.inWait(o, t)) || (o.wait_until && A.inRange(o.wait_until, A.addDays(t, -5), end))); })
    .map(o => ({ o, p: C.opPriority(o, M) })).sort((a, b) => b.p.s - a.p.s);
  const noStep = open.filter(o => !o.next_step_due && !C.inWait(o, t));
  const leads = M.leads.filter(l => !C.leadSla(l, cfg).done);
  return head + `<div class="grid g-side"><div>
    <div class="card"><div class="card-h"><h2>${I('flag')}Compromisos propios ${tab === 'hoy' ? 'para hoy y vencidos' : 'de la semana'}</h2><span class="small muted">${own.length}</span></div>${A.tasksHTML(own, M)}</div>
    <div class="card sec"><div class="card-h"><h2>${I('bulb')}Dónde aportar valor</h2><span class="small muted">${needs.length} oportunidad(es)</span></div>
    ${needs.length ? `<div class="grid g2">${needs.map(({ o, p }) => { const sg = C.suggestion(o, M); return `<div class="move"><div class="meta"><span class="lbl">${e(U.accName(M, o.account_id))}</span>${U.health(M.ov[o.id].health)}</div><h3><a href="#opp-${e(o.id)}">${e(o.name)}</a></h3><p class="small">${e(sg.reason)}</p><p class="small muted"><b>Valor sugerido:</b> ${e(sg.tip)} · canal ${e(sg.channel)}</p><p class="tiny muted">Prioridad ${A.fmtNum(p.s, 1)}: ${p.why.map(w => w[0] + ' ' + w[1]).join(' · ') || 'sin factores'}</p>
      <div class="meta">${sg.blocked ? '' : `<button class="btn sm" data-act="draft" data-id="${e(o.id)}">${I('edit')}Borrador</button>`}<button class="btn sm pri" data-act="logActivity" data-opp="${e(o.id)}">Registrar</button><button class="btn sm" data-act="nextStep" data-id="${e(o.id)}">Posponer con motivo</button><button class="btn sm ghost" data-act="dismiss" data-id="${e(o.id)}">Descartar hoy</button></div></div>`; }).join('')}</div>` : `<div class="empty">${I('checkc')}<b>Nada urgente</b><span class="small">Las oportunidades al día y en espera acordada no generan recordatorios de persecución.</span></div>`}</div>
  </div><div class="grid" style="align-content:start">
    <div class="card"><div class="card-h"><h3>${I('alert')}Sin siguiente paso</h3><span class="small muted">${noStep.length}</span></div>${noStep.length ? `<div class="list">${noStep.map(o => `<div class="li"><div class="bd"><b>${e(o.name)}</b><span class="small muted">${e(U.accName(M, o.account_id))}</span></div><button class="btn sm" data-act="nextStep" data-id="${e(o.id)}">Definir</button></div>`).join('')}</div>` : '<p class="small muted">Todas las activas tienen siguiente paso o espera acordada.</p>'}</div>
    <div class="card"><div class="card-h"><h3>${I('target')}Leads esperando respuesta</h3><span class="small muted">${leads.length}</span></div>${leads.length ? `<div class="list">${leads.map(l => { const s = C.leadSla(l, cfg); return `<div class="li"><div class="bd"><b>${e(l.contact_name || l.company)}</b><span class="small ${s.late ? '' : 'muted'}">${e(l.channel || '')} · ${A.fmtNum(s.hours, 1)} de ${s.limitH} h hábiles${s.late ? ' · fuera de objetivo' : ''}</span></div><button class="btn sm" data-act="respondLead" data-id="${e(l.id)}">Responder</button></div>`; }).join('')}</div>` : '<p class="small muted">Sin leads pendientes de primera respuesta.</p>'}</div>
    <div class="card flat"><p class="small"><b>Cadencias propuestas (configurables):</b> Meta Ads &lt;${cfg.cadence.metaAdsHours} h hábiles · directo/referido ${cfg.cadence.directBizDays} día hábil · propuesta: fecha acordada o ${cfg.cadence.proposalMin}–${cfg.cadence.proposalMax} días hábiles · alerta sin actividad significativa &gt;${cfg.cadence.stallDays} días, excepto espera acordada.</p></div>
  </div></div>`;
};
A.act.agTab = d => { U.pref.set('agTab', d.k); A.render(); };
A.act.dismiss = d => { const x = U.pref.get('dismissed', {}); x[d.id] = A.today(); U.pref.set('dismissed', x); U.toast('Sugerencia descartada por hoy'); A.render(); };
A.calendarHTML = function (M) {
  const t = M.today, days = Array.from({ length: 14 }, (_, i) => A.addDays(t, i));
  const items = [];
  for (const x of M.tasks.filter(x => x.status === 'pendiente' && x.due)) items.push({ d: x.due < t ? t : x.due, over: x.due < t, ic: x.owner_side === 'arewa' ? 'flag' : 'hourglass', t: (x.owner_side === 'arewa' ? 'Propio: ' : 'Comprador: ') + x.title, id: x.opportunity_id });
  for (const o of M.opps.filter(C.isOpen)) {
    if (o.next_step_due && !C.inWait(o, t)) items.push({ d: o.next_step_due < t ? t : o.next_step_due, over: o.next_step_due < t, ic: 'arrow', t: `${o.next_step || 'Siguiente paso'} · ${o.name}`, id: o.id });
    if (o.wait_until) items.push({ d: o.wait_until, ic: 'pause', t: `Fin de espera · ${o.name}`, id: o.id });
    if (o.expected_close) items.push({ d: o.expected_close, ic: 'handshake', t: `Decisión prevista · ${o.name}`, id: o.id });
  }
  for (const p of M.props.filter(p => p.review_date && ['presentada', 'en_revision'].includes(p.status))) items.push({ d: p.review_date, ic: 'file', t: `Revisión propuesta v${p.version} · ${(M.oppById[p.opportunity_id] || {}).name || ''}`, id: p.opportunity_id });
  if (M.cfg.birthdays) for (const c of M.contacts.filter(c => c.birthday_day && c.birthday_month && !c.opt_out)) for (const d of days) if (+d.slice(5, 7) === c.birthday_month && +d.slice(8, 10) === c.birthday_day) items.push({ d, ic: 'gift', t: `Cumpleaños de ${c.name} (opcional, sin envío automático)` });
  return `<div class="card">${days.map(d => { const its = items.filter(x => x.d === d); return `<div style="display:grid;grid-template-columns:120px minmax(0,1fr);gap:12px;padding:10px 0;border-bottom:1px solid var(--line)"><div><b>${e(A.fmtDate(d))}</b><br><span class="small muted">${e(A.DIAS[new Date(A.dToMs(d)).getUTCDay()])}</span></div><div>${its.length ? its.map(x => `<div class="small" style="display:flex;gap:8px;align-items:center;padding:2px 0">${I(x.ic)}${x.over ? '<span class="chip bad">vencido</span>' : ''}${x.id ? `<a href="#opp-${e(x.id)}">${e(x.t)}</a>` : e(x.t)}</div>`).join('') : '<span class="small muted">—</span>'}</div></div>`; }).join('')}</div>`;
};
A.vfsHTML = function (M) {
  const cfg = M.cfg, open = M.opps.filter(o => C.isOpen(o) || o.status === 'pausada');
  const rows = open.map(o => { const v = M.ov[o.id].vfs; const prev = C.vfs(o, M.actsByOpp[o.id] || [], M.tasksByOpp[o.id] || [], cfg, M.today, A.addDays(M.today, -cfg.vfsWindow)); return { o, v, prev }; });
  const comp = (c, k) => !c || !c.comps[k] || c.comps[k].v === null ? '<span class="nd">N/D</span>' : A.fmtNum(c.comps[k].v);
  return `<div class="banner demo">${I('flask')}<div><b>VFS · ${e(cfg.vfsVersion)}.</b> Reconoce seguimiento de calidad: pertinencia ${cfg.vfsWeights.pertinence}, cumplimiento de compromisos propios ${cfg.vfsWeights.compliance}, claridad del siguiente paso ${cfg.vfsWeights.clarity}, evidencia ${cfg.vfsWeights.evidence}. No suma por volumen ni por canales repetidos, no castiga el silencio del comprador y no altera probabilidades ni forecast. Sin ranking ni premios.</div></div>
  <div class="card"><div class="card-h"><h2>${I('star')}Calidad del seguimiento · ventana ${cfg.vfsWindow} días</h2><button class="btn sm" data-act="saveVfs">${I('db')}Guardar evaluación de hoy</button></div>
  <div class="scroll"><table class="tbl stack"><thead><tr><th>Oportunidad</th><th class="r">VFS</th><th class="r">Pertinencia</th><th class="r">Cumplimiento</th><th class="r">Claridad</th><th class="r">Evidencia</th><th>Hitos</th><th>vs. ventana anterior</th></tr></thead><tbody>
  ${rows.map(({ o, v, prev }) => `<tr class="click" data-open="${e(o.id)}" tabindex="0"><td><b>${e(o.name)}</b><br><span class="small muted">${e(U.accName(M, o.account_id))}</span></td><td class="r">${U.vfs(v)}</td><td class="r">${comp(v, 'pertinence')}</td><td class="r">${comp(v, 'compliance')}${v && v.comps.compliance.n ? `<br><span class="tiny muted">${v.comps.compliance.ok}/${v.comps.compliance.n}</span>` : ''}</td><td class="r">${comp(v, 'clarity')}</td><td class="r">${comp(v, 'evidence')}</td><td>${(v && v.milestones.length) ? v.milestones.map(m => `<span class="chip ok" style="margin:1px">${I('checkc')}${e(m)}</span>`).join(' ') : '<span class="nd">—</span>'}</td><td class="small">${v && v.state === 'ok' && prev.state === 'ok' ? (Math.round(v.score - prev.score) === 0 ? '<span class="chip">sin cambio</span>' : v.score > prev.score ? `<span class="chip ok">${I('up')}+${A.fmtNum(v.score - prev.score)}</span>` : `<span class="chip">${A.fmtNum(v.score - prev.score)}</span>`) : '<span class="nd">Sin comparación</span>'}</td></tr>`).join('')}</tbody></table></div>
  <p class="tiny muted" style="margin-top:10px">Componentes N/D no se cuentan como cero: el VFS se normaliza sobre los pesos con datos y muestra «prov.» si la cobertura es parcial. Evaluaciones guardadas: ${M.fups.length}.</p></div>`;
};
A.act.saveVfs = () => {
  const M = A.S.model(), t = M.today;
  let n = 0;
  for (const o of M.opps.filter(o => C.isOpen(o) || o.status === 'pausada')) {
    const v = M.ov[o.id].vfs; if (!v) continue;
    A.S.put('followup_assessments', { id: `vfs-${o.id}-${t}`, opportunity_id: o.id, date: t, state: v.state, score: v.score, coverage: v.coverage, comps: v.comps, milestones: v.milestones, version: M.cfg.vfsVersion, weights: M.cfg.vfsWeights, actor: A.S.actor }); n++;
  }
  U.toast(`Evaluación guardada para ${n} oportunidades (una por día, sin duplicar)`);
};

/* ---------- Prioridades ---------- */
A.V.prioridades = function (M) {
  const nb = C.nineBox(M), sel = A.nineSel || null;
  const healthCol = { al_dia: CH.COL.ok, pendiente: CH.COL.info, espera: CH.COL.info, estancada: CH.COL.warn, sin_info: CH.COL.warn, vencida: CH.COL.crit };
  const open = M.opps.filter(C.isOpen);
  const pts = open.filter(o => M.ov[o.id].aos.complete && o.value_net !== null && o.value_net !== undefined).map(o => { const v = M.ov[o.id]; return { id: o.id, x: v.prob, y: v.aos.score, value: +o.value_net, color: healthCol[v.health.k] || CH.COL.c0, label: U.accName(M, o.account_id).split(' ').slice(0, 2).join(' '), tip: `${U.accName(M, o.account_id)} · ${o.name} · ${A.stageById(o.stage).short} · ${A.fmtMoney(o.value_net)} · AOS ${A.fmtNum(v.aos.score)} · ${v.health.name} · siguiente: ${o.next_step || 'sin paso'}` }; });
  const outside = open.filter(o => !pts.some(p => p.id === o.id));
  const list = sel ? nb.cells[sel].opps : [];
  const ranked = open.map(o => ({ o, p: C.opPriority(o, M) })).sort((a, b) => b.p.s - a.p.s).slice(0, 10);
  return `<div class="head"><div class="t"><h1>Centro de prioridades</h1><p class="anchor">AOS dice qué tan atractiva es; la etapa, qué tan cerca está. No se suman.</p></div></div>
  <div class="grid g2"><div class="card"><div class="card-h"><h2>${I('grid')}Matriz 9-box</h2><span class="small muted">AOS completo × probabilidad por etapa</span></div>
    <div class="nine"><span></span>${nb.cols.map(c => `<span class="hd">${e(c.name)}</span>`).join('')}
    ${nb.rows.map(r => `<span class="rh">${e(r.name)}</span>${nb.cols.map((c, ci) => { const k = r.k + '|' + c.k, cell = nb.cells[k]; return `<button class="cell" aria-pressed="${sel === k}" data-act="nineSel" data-k="${k}"><span class="a">${e(r.acts[ci])}</span><span class="n">${cell.opps.length}</span><span class="small muted">${cell.opps.length ? A.fmtMoney(cell.value, { short: true }) + (cell.unknown ? ` +${cell.unknown} N/D` : '') : '—'}</span></button>`; }).join('')}`).join('')}</div>
    <p class="tiny muted" style="margin-top:10px">Límites: AOS ${M.cfg.nine.aosLow}/${M.cfg.nine.aosHigh}; probabilidad ${Math.round(M.cfg.nine.pLow * 100)}%/${Math.round(M.cfg.nine.pHigh * 100)}% (terciles fijos iniciales, editables en Ajustes). ${nb.incomplete.length} oportunidad(es) con AOS incompleto quedan fuera.</p>
    ${sel ? `<div class="sec"><div class="card-h"><h3>${e(sel.replace('|', ' · '))}</h3><button class="btn sm ghost" data-act="nineSel" data-k="">${I('x')}Quitar filtro</button></div>${list.length ? list.map(o => `<div class="li" role="button" tabindex="0" data-open="${e(o.id)}" style="cursor:pointer"><div class="bd"><b>${e(o.name)}</b><span class="small muted">${e(U.accName(M, o.account_id))} · ${U.money(o.value_net)} · ${e(o.next_step || 'sin paso')}</span></div>${U.aos(M.ov[o.id].aos)}</div>`).join('') : '<p class="small muted">Vacía.</p>'}</div>` : ''}</div>
  <div class="card"><div class="card-h"><h2>${I('target')}Cartera: probabilidad × AOS</h2><span class="small muted">área ∝ monto conocido</span></div>${CH.fig('bubble', CH.bubble(pts), 'h360', 'Burbujas de cartera')}
    <div class="legend"><span><i style="background:${CH.COL.ok}"></i>Al día</span><span><i style="background:${CH.COL.info}"></i>Paso próximo o espera</span><span><i style="background:${CH.COL.warn}"></i>Estancada o sin paso</span><span><i style="background:${CH.COL.crit}"></i>Paso vencido</span></div>
    <p class="tiny muted" style="margin-top:6px">${pts.length} en el gráfico. Fuera por AOS incompleto o monto desconocido: ${outside.length ? outside.map(o => e(o.name)).join(', ') : 'ninguna'}.</p></div></div>
  <div class="grid g2 sec"><div class="card"><div class="card-h"><h2>${I('alert')}AOS incompleto</h2><span class="small muted">${nb.incomplete.length}</span></div>${nb.incomplete.length ? `<div class="list">${nb.incomplete.map(o => { const a = M.ov[o.id].aos; return `<div class="li"><div class="bd"><b>${e(o.name)}</b><span class="small muted">${e(U.accName(M, o.account_id))} · ${a.score === null ? 'sin evaluar' : 'cobertura ' + Math.round(a.coverage * 100) + '% · faltan ' + a.missing.map(k => A.AOS_FACTORS.find(f => f.k === k).name.toLowerCase()).join(', ')}</span></div><button class="btn sm" data-act="aosTab" data-id="${e(o.id)}">Completar evaluación</button></div>`; }).join('')}</div>` : '<p class="small muted">Todas las activas tienen AOS completo.</p>'}</div>
  <div class="card"><div class="card-h"><h2>${I('zap')}Prioridad operativa</h2><span class="small muted">reglas visibles, sin ranking opaco</span></div><div class="scroll"><table class="tbl stack"><thead><tr><th>Oportunidad</th><th class="r">Puntos</th><th>Por qué</th></tr></thead><tbody>${ranked.map(({ o, p }) => `<tr class="click" data-open="${e(o.id)}" tabindex="0"><td><b>${e(o.name)}</b><br><span class="small muted">${e(U.accName(M, o.account_id))}</span></td><td class="r">${A.fmtNum(p.s, 1)}</td><td class="small">${p.why.map(w => `${w[0]} ${e(w[1])}`).join('<br>') || '<span class="nd">sin factores</span>'}</td></tr>`).join('')}</tbody></table></div></div></div>`;
};
A.act.nineSel = d => { A.nineSel = d.k || null; A.render(); };
A.act.aosTab = d => { U.pref.set('oppTab', 'aos'); A.go('opp', d.id); };

/* ---------- Cuentas y contactos ---------- */
A.V.cuentas = function (M) {
  const tab = U.pref.get('accTab', 'cuentas'), q = A.normName(A.fv('accQ', '')), sec = A.fa('accSec'), rel = A.fa('accRel'), size = A.fa('accSize'), ast = A.fv('accState', 'vig');
  const head = `<div class="head"><div class="t"><h1>Cuentas y contactos</h1><p class="anchor">Una empresa no es una oportunidad; un contacto tampoco.</p></div><div class="acts"><button class="btn acc" data-act="newAccount">${I('plus')}Cuenta</button><button class="btn" data-act="newContact">${I('plus')}Contacto</button></div></div>
  ${U.fbar({ id: 'acc', search: { k: 'accQ', ph: tab === 'cuentas' ? 'Buscar cuenta' : 'Buscar contacto' },
    lead: `<div class="seg" role="group"><button aria-pressed="${tab === 'cuentas'}" data-act="accTab" data-k="cuentas">${I('building')}Cuentas<span class="n">${M.accounts.filter(a => !a.historic).length}</span></button><button aria-pressed="${tab === 'contactos'}" data-act="accTab" data-k="contactos">${I('users')}Contactos<span class="n">${M.contacts.length}</span></button></div>`,
    items: tab === 'cuentas' ? [{ k: 'accState', label: 'Estado', single: true, def: 'vig', options: [{ k: 'vig', name: 'Vigentes' }, { k: 'hist', name: 'Históricas' }, { k: 'todas', name: 'Todas' }] }, { k: 'accSec', label: 'Sector', options: M.cfg.dict.sectors }, { k: 'accSize', label: 'Tamaño', options: M.cfg.dict.sizes }, { k: 'accRel', label: 'Relación', options: M.cfg.dict.relation }] : [] })}`;
  if (tab === 'contactos') {
    const cs = M.contacts.filter(c => !q || A.normName([c.name, c.title, c.email, U.accName(M, c.account_id)].join(' ')).includes(q)).sort((a, b) => a.name.localeCompare(b.name));
    return head + `<div class="card">${cs.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>Nombre</th><th>Puesto</th><th>Cuenta</th><th>Preferencia</th><th>Permiso</th><th>Oportunidades</th></tr></thead><tbody>${cs.map(c => `<tr class="click" data-act="editContact" data-id="${e(c.id)}" tabindex="0"><td><b>${e(c.name)}</b></td><td>${e(c.title || '—')}</td><td>${e(U.accName(M, c.account_id))}</td><td>${e(c.pref || '—')}</td><td>${c.opt_out ? `<span class="chip bad">${I('xc')}No contactar</span>` : c.permission === 'si' ? `<span class="chip ok">${I('checkc')}Sí</span>` : c.permission === 'no' ? '<span class="chip bad">No</span>' : '<span class="chip">Pendiente</span>'}</td><td>${(M.linksByCt[c.id] || []).length}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty">${I('users')}<b>Sin contactos</b></div>`}<p class="tiny muted" style="margin-top:8px">Cumpleaños y notas privadas solo se ven dentro de cada contacto.</p></div>`;
  }
  const accs = M.accounts.filter(a => (ast === 'todas' || (ast === 'hist') === !!a.historic) && (!q || A.normName(a.name).includes(q)) && (!sec.length || sec.includes(a.sector)) && (!rel.length || rel.includes(a.relation)) && (!size.length || size.includes(a.size))).map(a => {
    const os = M.oppsByAcc[a.id] || [], act = os.filter(C.isOpen), cts = M.contracts.filter(c => c.account_id === a.id);
    return { a, act, os, pipe: A.sum(act.map(o => +o.value_net || 0)), miss: act.filter(o => o.value_net === null || o.value_net === undefined).length, hist: A.sum(cts.map(c => +c.value_net || 0)), nct: cts.length };
  }).sort((x, y) => y.pipe + y.hist - (x.pipe + x.hist) || x.a.name.localeCompare(y.a.name));
  return head + `<div class="card">${accs.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>Cuenta</th><th>Sector</th><th>Tamaño</th><th>Relación</th><th class="r">Contactos</th><th class="r">Activas</th><th class="r">Pipeline neto</th><th class="r">Contratado</th><th>Próximo contacto</th></tr></thead><tbody>${accs.map(x => `<tr class="click" data-act="go" data-v="account" data-id="${e(x.a.id)}" tabindex="0"><td><b>${e(x.a.name)}</b>${M.cfg.dict.prioritySectors.includes(x.a.sector) ? ' <span class="tag">prioritario</span>' : ''}${x.a.historic ? ' <span class="tag">histórica</span>' : ''}${x.a.person_type === 'persona' ? '<br><span class="tiny muted">Persona física</span>' : ''}</td><td>${e(x.a.sector || '—')}</td><td>${e(x.a.size || '—')}</td><td>${e(x.a.relation || '—')}</td><td class="r">${(M.ctByAcc[x.a.id] || []).length}</td><td class="r">${x.act.length}</td><td class="r">${A.fmtMoney(x.pipe)}${x.miss ? `<br><span class="tiny muted">+${x.miss} N/D</span>` : ''}</td><td class="r">${A.fmtMoney(x.hist)}${x.nct ? `<br><span class="tiny muted">${x.nct} contrato(s)</span>` : ''}</td><td>${x.a.next_contact ? e(A.fmtDate(x.a.next_contact)) : '—'}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty">${I('building')}<b>Sin cuentas con estos filtros</b></div>`}</div>`;
};
A.act.accTab = d => { U.pref.set('accTab', d.k); A.render(); };
/* unir dos cuentas del mismo cliente (p. ej. «CELIDERH / INTERCERAMIC» → «Celiderh Servicios» con usuario Interceramic) */
A.act.mergeAcc = d => {
  const M = A.S.model(), a = M.acById[d.id]; if (!a) return;
  const others = M.accounts.filter(x => x.id !== a.id).sort((x, y) => (x.name || '').localeCompare(y.name || '')).map(x => ({ k: x.id, name: x.name }));
  const nc = M.contracts.filter(c => c.account_id === a.id).length, no = (M.oppsByAcc[a.id] || []).length, nk = (M.ctByAcc[a.id] || []).length;
  const guess = String(a.name || '').split(/\s*[\/\-–]\s*/).map(x => x.trim()).filter(Boolean);
  U.modal({
    title: 'Unir con otra cuenta', sub: e(a.name),
    body: `<p class="small">Pasan a la otra cuenta ${nc} ${nc === 1 ? 'proyecto vendido' : 'proyectos vendidos'}, ${no} ${no === 1 ? 'oportunidad' : 'oportunidades'} y ${nk} ${nk === 1 ? 'contacto' : 'contactos'}, con sus facturas. Después «${e(a.name)}» desaparece.</p>
      <div class="fgrid">${U.f('Unir con', 'to', '', { type: 'select', options: others, empty: '— Elegir —', req: true })}
      ${U.f('Usuario de sus proyectos', 'end_user', guess.length > 1 ? guess[guess.length - 1] : '', { type: 'short', opt: true, hint: 'Para quién fue el trabajo. Se pone en los proyectos que no tengan usuario.' })}</div>
      <p class="tiny muted">El nombre «${e(a.name)}» queda como alias: si vuelve a aparecer en la hoja, cae en la cuenta destino.</p>`,
    submit: 'Unir cuentas',
    init: form => { const sel = form.elements.to, hint = form.elements.end_user; sel.addEventListener('change', () => { const t = M.acById[sel.value]; if (!t || hint.dataset.touched) return; const rest = guess.filter(g => A.normName(g) !== A.normName(t.name) && !A.normName(t.name).includes(A.normName(g))); hint.value = rest.length && rest.length < guess.length ? rest.join(' / ') : hint.value; }); hint.addEventListener('input', () => { hint.dataset.touched = '1'; }); },
    onSubmit: v => { if (!v.to) return { ok: false, errors: ['Elige la cuenta con la que se une.'] }; const r = A.ops.mergeAccounts(a.id, v.to, { end_user: v.end_user }); if (r.ok) setTimeout(() => A.go('account', v.to), 0); return r.ok ? { ok: true, toast: 'Cuentas unidas' } : r; },
  });
};
A.act.saleGo = d => { A._saleKeep = true; A.saleOpen = d.id; A._drFocus = true; location.hash = 'finanzas'; };
A.V.account = function (M, id) {
  const a = M.acById[id];
  if (!a) return `<div class="empty">${I('alert')}<b>Cuenta no encontrada</b><a class="btn" href="#cuentas">Volver</a></div>`;
  const os = (M.oppsByAcc[id] || []).sort((x, y) => (y.opened_at || '').localeCompare(x.opened_at || ''));
  const cts = M.contracts.filter(c => c.account_id === id).sort((x, y) => (y.contracted_at || '').localeCompare(x.contracted_at || ''));
  const contacts = M.ctByAcc[id] || [];
  const acts = [...(M.actsByAcc[id] || [])].sort((x, y) => (y.date || '').localeCompare(x.date || '')).slice(0, 12);
  const active = os.filter(C.isOpen), paused = os.filter(o => o.status === 'pausada');
  const last = acts.find(x => C.SIG.has(x.category));
  return `<div class="crumb"><a href="#cuentas">Cuentas</a>${I('chev')}<span>${e(a.name)}</span></div>
  <div class="head"><div class="t"><h1>${e(a.name)}</h1><div style="display:flex;gap:6px;flex-wrap:wrap">${a.sector ? `<span class="tag">${e(a.sector)}</span>` : ''}${a.size ? `<span class="tag">${e(a.size)} colaboradores</span>` : ''}${a.city ? `<span class="tag">${e(a.city)}</span>` : ''}<span class="chip">${e(a.relation || 'Prospecto')}</span>${a.import_batch_id ? `<span class="chip warn">${I('db')}Importada</span>` : ''}</div></div>
    <div class="acts"><button class="btn acc" data-act="newOpp" data-account="${e(id)}">${I('plus')}Oportunidad</button><button class="btn" data-act="newContact" data-account="${e(id)}">${I('plus')}Contacto</button><button class="btn" data-act="mergeAcc" data-id="${e(id)}">${I('link')}Unir con otra cuenta</button><button class="btn icon" data-act="editAccount" data-id="${e(id)}" aria-label="Editar">${I('edit')}</button></div></div>
  <div class="card" style="margin-bottom:14px"><div class="stats"><div class="stat"><span class="k">Contratado histórico neto</span><span class="v">${A.fmtMoney(A.sum(cts.map(c => +c.value_net || 0)))}</span><span class="s">${cts.length} contrato(s)${cts.length >= 2 ? ' · cuenta recurrente' : ''}</span></div><div class="stat"><span class="k">Pipeline activo</span><span class="v">${A.fmtMoney(A.sum(active.map(o => +o.value_net || 0)))}</span><span class="s">${active.length} activa(s)${paused.length ? ' · ' + paused.length + ' en pausa' : ''}</span></div><div class="stat"><span class="k">Última interacción significativa</span><span class="v" style="font-size:20px">${last ? e(A.fmtDate(last.date)) : 'N/D'}</span></div><div class="stat"><span class="k">Próximo contacto</span><span class="v" style="font-size:20px">${a.next_contact ? e(A.fmtDate(a.next_contact)) : 'N/D'}</span></div></div></div>
  <div class="grid g-side"><div>
    <div class="card"><div class="card-h"><h2>${I('kanban')}Oportunidades</h2></div>${os.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>Oportunidad</th><th>Etapa</th><th class="r">Neto</th><th>Apertura</th><th>Estado</th></tr></thead><tbody>${os.map(o => `<tr class="click" data-open="${e(o.id)}" tabindex="0"><td><b>${e(o.name)}</b>${o.sales_motion === 'expansion' ? ' <span class="tag">expansión</span>' : ''}</td><td>${U.stageChip(o)}</td><td class="r">${U.money(o.value_net)}</td><td>${o.opened_at ? e(A.fmtDate(o.opened_at)) : '—'}</td><td>${U.health(M.ov[o.id].health)}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty">${I('kanban')}<b>Sin oportunidades</b><span class="small">Un contacto dormido no es una oportunidad: crea una cuando haya necesidad potencial.</span></div>`}</div>
    <div class="card sec"><div class="card-h"><h2>${I('handshake')}Proyectos vendidos</h2><span class="small muted">${cts.length}</span></div>${cts.length ? cts.map(c => { const cn = c.concept || (c.historic ? c.product_label : (M.oppById[c.opportunity_id] || {}).name) || c.product_label || 'Venta'; return `<div class="li"><div class="ic">${I('handshake')}</div><div class="bd"><b>${c.folio ? `<span class="muted">${e(c.folio)}</span> · ` : ''}${e(cn)}</b><span class="small muted">${e(A.fmtDate(c.contracted_at))} · ${A.fmtMoney(c.value_net)}${c.end_user ? ` · para ${e(c.end_user)}` : ''}</span></div><div class="ac"><button class="btn sm" data-act="saleGo" data-id="${e(c.id)}">Ver en Finanzas</button>${c.historic ? '' : `<button class="btn sm ghost" data-act="newOpp" data-account="${e(id)}" data-contract="${e(c.id)}">${I('repeat')}Expansión</button>`}</div></div>`; }).join('') : '<p class="small muted">Sin proyectos vendidos. Recompra se cuenta por proyectos, nunca por facturas.</p>'}</div>
    <div class="card sec"><div class="card-h"><h2>${I('msgs')}Actividad reciente</h2></div>${acts.length ? acts.map(x => `<div class="small" style="padding:5px 0;border-bottom:1px solid var(--line)"><b>${e(A.fmtDate(x.date))}</b> · ${e((A.ACT_CATEGORIES.find(c => c.k === x.category) || {}).name || '')} · ${e(x.summary || '')}</div>`).join('') : '<p class="small muted">Sin actividad.</p>'}</div>
  </div><div class="grid" style="align-content:start">
    <div class="card"><div class="card-h"><h3>${I('users')}Contactos</h3><button class="btn sm" data-act="newContact" data-account="${e(id)}">${I('plus')}</button></div>${contacts.length ? `<div class="list">${contacts.map(c => `<div class="li" role="button" tabindex="0" data-act="editContact" data-id="${e(c.id)}" style="cursor:pointer"><div class="ic">${I('user')}</div><div class="bd"><b>${e(c.name)}</b><span class="small muted">${e(c.title || '')}</span><span class="tiny muted">${(M.linksByCt[c.id] || []).flatMap(l => l.roles || []).filter((x, i, arr) => arr.indexOf(x) === i).map(A.roleName).join(', ') || 'Sin roles registrados'}</span></div>${c.opt_out ? '<span class="chip bad">no contactar</span>' : ''}</div>`).join('')}</div>` : '<p class="small muted">Sin contactos.</p>'}</div>
    ${paused.length ? `<div class="card"><div class="card-h"><h3>${I('pause')}En pausa</h3></div>${paused.map(o => `<div class="small" style="padding:4px 0"><a href="#opp-${e(o.id)}">${e(o.name)}</a> · ${e(o.pause_reason || '')}${o.pause_review ? ' · revisar ' + e(A.fmtDate(o.pause_review)) : ''}${o.pause_trigger ? ' · ' + e(o.pause_trigger) : ''}</div>`).join('')}</div>` : ''}
    ${a.notes ? `<div class="card flat"><span class="lbl">Notas</span><p class="small" style="margin-top:6px">${e(a.notes)}</p></div>` : ''}
  </div></div>`;
};
})();
