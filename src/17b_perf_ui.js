/* Arewá OS · Performance: impacto por proyecto (participantes, líder del cliente y KPI) */
(function () {
const A = globalThis.A;
const e = A.esc, U = A.ui, I = U.i, f = U.f, C = A.calc;
const real = () => A.S && A.S.adapter && A.S.adapter.kind === 'supabase';
const sc = v => (v === null || v === undefined ? '—' : String(Math.round(v)));
const n1 = v => (v === null || v === undefined ? '—' : v.toFixed(1));
const ctName = (M, ct) => ct.concept || (M.oppById[ct.opportunity_id] || {}).name || 'Proyecto';
const stChip = st => ({ completo: `<span class="chip ok">${I('checkc')}Completo</span>`, provisional: '<span class="chip warn">Provisional</span>', pendiente: '<span class="chip">Pendiente</span>', sin_alcance: '<span class="chip">Sin alcance</span>', sin_plan: '<span class="chip">Sin configurar</span>' }[st] || '');
const lvCell = (P, k) => { const L = P.lv[k]; if (!P.plan) return '<td class="r muted">—</td>'; if (!L.applies) return '<td class="r muted" title="Fuera de alcance">N/A</td>'; return `<td class="r">${L.v === null ? '<span class="muted" title="Sin dato todavía">pend.</span>' : `<b>${sc(L.v)}</b>`}</td>`; };
const link = code => `${(/^https?:/.test(location.origin) ? location.origin : 'https://os.arewamx.com')}/evaluacion/?c=${code}`;
const msg = (tpl, vars) => String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));
const phoneWA = p => { const d = String(p || '').replace(/\D/g, ''); return d.length === 10 ? '52' + d : d.length >= 11 ? d : ''; };

A.V.performance = function (M) {
  const all = C.perfAll(M), planned = new Set(all.rows.map(r => r.ct.id));
  const since = A.addDays(M.today, -180);
  const todo = M.contracts.filter(c => !planned.has(c.id) && (c.contracted_at || '') >= since).sort((a, b) => (b.contracted_at || '').localeCompare(a.contracted_at || ''));
  const resp = all.rows.reduce((s, r) => s + r.responses, 0), withP = all.rows.filter(r => r.participants);
  const part = withP.length ? withP.reduce((s, r) => s + Math.min(1, r.responses / r.participants), 0) / withP.length : null;
  const row = r => `<tr class="click" data-act="pfGo" data-id="${e(r.ct.id)}" tabindex="0"><td><span class="ptag">${e(r.ct.folio || '—')}</span> <b>${e(U.accName(M, r.ct.account_id))}</b> · ${e(ctName(M, r.ct))}</td>${A.PERF_LEVELS.map(L => lvCell(r, L.k)).join('')}<td class="r"><b>${sc(r.ais)}</b></td><td>${stChip(r.state)}${r.flags.length ? ` <span class="chip warn" title="${e(r.flags.map(x => x.t).join(' · '))}">${I('alert')}${r.flags.length}</span>` : ''}</td><td class="r">${r.responses}${r.participants ? ' / ' + r.participants : ''}</td></tr>`;
  return `<div class="head"><div class="t"><h1>Performance</h1><p class="anchor">Lo que cambió en la gente y en el negocio del cliente, con su evidencia.</p></div></div>
    <div class="ktiles k4"><div class="kt"><span class="k">AIS promedio</span><span class="v">${sc(all.ais)}</span><span class="s">${all.n} proyecto(s) con dato · de 100</span></div>
      <div class="kt"><span class="k">Evaluación completa</span><span class="v">${all.complete}</span><span class="s">de ${all.rows.length} con plan</span></div>
      <div class="kt"><span class="k">Respuestas de participantes</span><span class="v">${resp}</span><span class="s">anónimas</span></div>
      <div class="kt"><span class="k">Participación</span><span class="v">${part === null ? 'N/D' : A.fmtPct(part)}</span><span class="s">promedio donde registraste participantes</span></div></div>
    <div class="card" style="margin-top:14px"><div class="card-h"><h2>${I('star')}Proyectos evaluados</h2><span class="small muted">AIS = Experiencia 10 · Aprendizaje 20 · Transferencia 30 · Resultados 40</span></div>
      ${all.rows.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>Proyecto</th>${A.PERF_LEVELS.map(L => `<th class="r">${e(L.name)}</th>`).join('')}<th class="r">AIS</th><th>Estado</th><th class="r">Respuestas</th></tr></thead><tbody>${all.rows.map(row).join('')}</tbody></table></div>
        <p class="tiny muted" style="margin-top:8px">N/A = fuera de alcance · pend. = sin dato todavía · el AIS se calcula solo con lo que aplica y tiene dato; la cobertura dice cuánto falta.</p>` : '<p class="small muted">Todavía no configuras la evaluación de ningún proyecto.</p>'}</div>
    <div class="card" style="margin-top:14px"><div class="card-h"><h2>${I('plus')}Sin configurar</h2><span class="small muted">${todo.length} proyecto(s) vendidos en los últimos 6 meses</span></div>
      ${todo.length ? `<div class="list">${todo.slice(0, 30).map(c => `<div class="li"><div class="bd"><b>${e(U.accName(M, c.account_id))} · ${e(ctName(M, c))}</b><span class="small muted">${e(c.folio || '')} · vendido ${e(A.fmtDate(c.contracted_at))}</span></div><button class="btn sm" data-act="pfScope" data-id="${e(c.id)}">Configurar</button></div>`).join('')}</div>` : '<p class="small muted">Todos los proyectos de los últimos 6 meses ya tienen evaluación.</p>'}</div>`;
};
A.act.pfGo = d => { location.hash = 'pf-' + d.id; };

A.V.pf = function (M, ctId) {
  const ct = M.contracts.find(c => c.id === ctId);
  if (!ct) return `<div class="banner warn">${I('alert')}<div>No encontré ese proyecto. <a href="#performance">Volver a Performance</a></div></div>`;
  const P = C.perf(M, ctId), plan = P.plan;
  const head = `<div class="crumb"><a href="#performance">Performance</a>${I('chev')}<span>${e(ct.folio || '')}</span></div>
    <div class="head"><div class="t"><h1>${e(ctName(M, ct))}</h1><p class="small muted">${e(U.accName(M, ct.account_id))}${ct.end_user ? ' · para ' + e(ct.end_user) : ''} · vendido ${e(A.fmtDate(ct.contracted_at))}</p></div>
    <div class="acts"><button class="btn" data-act="pfScope" data-id="${e(ctId)}">${I('settings')}Alcance</button></div></div>`;
  if (!plan) return head + `<div class="card"><p>Este proyecto no tiene evaluación configurada.</p><button class="btn acc" data-act="pfScope" data-id="${e(ctId)}" style="margin-top:10px">Configurar qué se mide</button></div>`;
  const lvCard = L => { const x = P.lv[L.k]; return `<div class="kt pf-l${x.applies ? '' : ' na'}"><span class="k">${e(L.name)} · ${L.w}%</span><span class="v">${!x.applies ? 'N/A' : sc(x.v)}</span><span class="s">${!x.applies ? 'fuera de alcance' : x.v === null ? 'pendiente' : e(L.ev)}</span>${x.applies && x.v !== null ? `<div class="pf-bar"><i style="width:${Math.max(2, Math.min(100, x.v)).toFixed(0)}%"></i></div>` : ''}</div>`; };
  const ais = `<div class="card pf-ais"><div class="pf-big"><span class="k">AIS</span><span class="v">${sc(P.ais)}</span><span class="s">${stChip(P.state)} ${P.coverage === null ? '' : `cobertura ${A.fmtPct(P.coverage)} de lo que aplica`}</span></div><div class="ktiles k4">${A.PERF_LEVELS.map(lvCard).join('')}</div>
    ${P.flags.length ? `<div class="chips" style="margin-top:10px">${P.flags.map(x => `<span class="chip warn">${I('alert')}${e(x.t)}</span>`).join('')}</div>` : ''}</div>`;
  /* participantes */
  const R = (M.perfResponses || []).filter(r => r.contract_id === ctId);
  const q = k => { const v = R.map(r => r[k]).filter(x => x); return v.length ? A.mean(v) : null; };
  const gl = plan.group_code && !plan.group_closed;
  const gBtns = !plan.group_code ? `<button class="btn acc sm" data-act="pfGroupLink" data-id="${e(ctId)}">${I('plus')}Crear link del grupo</button>`
    : `<button class="btn sm" data-act="pfGroupSend" data-id="${e(ctId)}" data-via="wa"${!plan.group_published && real() ? ' disabled title="Publicando…"' : ''}>WhatsApp</button><button class="btn sm" data-act="pfGroupSend" data-id="${e(ctId)}" data-via="copy"${!plan.group_published && real() ? ' disabled' : ''}>Copiar</button><button class="btn ghost sm" data-act="pfGroupClose" data-id="${e(ctId)}" data-closed="${gl ? 1 : 0}">${gl ? 'Cerrar link' : 'Reabrir link'}</button>`;
  const items = A.PERF_GROUP_Q.map(x => `<tr><td>${e(x.t)}</td><td class="r">${n1(q(x.k))}</td></tr>`).join('');
  const quotes = R.filter(r => r.valuable || r.apply_first).slice(-8).reverse();
  const part = `<div class="card"><div class="card-h"><h2>${I('users')}Participantes</h2><span class="small muted">${R.length}${P.participants ? ' de ' + P.participants : ''} respuesta(s) · anónimas</span></div>
    <div class="li" style="border:0;padding:0 0 10px"><div class="bd"><b>${plan.group_code ? (gl ? 'Link abierto' : 'Link cerrado') : 'Sin link'}</b><span class="small muted">${plan.group_code ? 'Un solo link para todo el grupo; mándalo al cerrar la sesión o el programa.' : 'Créalo al terminar la sesión y compártelo en el grupo.'}${plan.group_sent_at ? ' · enviado ' + e(A.fmtDate(plan.group_sent_at)) : ''}</span></div><div class="cxi-b">${gBtns}</div></div>
    ${R.length ? `<div class="scroll"><table class="tbl"><thead><tr><th>Enunciado</th><th class="r">Promedio 1–5</th></tr></thead><tbody>${items}<tr><td>Dominio del tema: antes → hoy</td><td class="r">${n1(P.lv.learn.before)} → <b>${n1(P.lv.learn.after)}</b>${P.lv.learn.gain !== null ? ` <span class="small muted">(${P.lv.learn.gain >= 0 ? '+' : ''}${P.lv.learn.gain.toFixed(1)})</span>` : ''}</td></tr></tbody></table></div>
      ${quotes.length ? `<div class="list" style="margin-top:10px">${quotes.map(r => `<div class="li"><div class="bd">${r.valuable ? `<span class="small"><b>Lo más valioso:</b> ${e(r.valuable)}</span>` : ''}${r.apply_first ? `<span class="small"><b>Lo primero que aplicará:</b> ${e(r.apply_first)}</span>` : ''}</div></div>`).join('')}</div>` : ''}` : ''}
    ${!real() ? '<p class="tiny muted" style="margin-top:8px">En este entorno los links no se pueden contestar.</p>' : ''}</div>`;
  /* líder */
  const links = (M.linksByOpp[ct.opportunity_id] || []).map(l => M.ctById[l.contact_id]).filter(Boolean);
  const people = links.length ? links : M.contacts.filter(c => c.account_id === ct.account_id);
  const leaders = (M.perfLeaders || []).filter(l => l.contract_id === ctId);
  const lRow = c => { const l = leaders.find(x => x.contact_id === c.id && !x.closed); return `<div class="li cxi"><div class="bd"><b>${e(c.name)}</b><span class="small muted">${e(c.title || '')}${l ? `${c.title ? ' · ' : ''}link listo` : ''}</span></div><div class="cxi-b">${l ? `<button class="btn sm" data-act="pfLeaderSend" data-id="${e(l.id)}" data-via="wa"${!l.published && real() ? ' disabled' : ''}>WhatsApp</button><button class="btn sm" data-act="pfLeaderSend" data-id="${e(l.id)}" data-via="mail"${!l.published && real() ? ' disabled' : ''}>Correo</button><button class="btn sm" data-act="pfLeaderSend" data-id="${e(l.id)}" data-via="copy"${!l.published && real() ? ' disabled' : ''}>Copiar</button>` : `<button class="btn sm" data-act="pfLeaderLink" data-ct="${e(ctId)}" data-contact="${e(c.id)}">${I('plus')}Link del líder</button>`}</div></div>`; };
  const Ob = (M.perfObs || []).filter(o => o.contract_id === ctId).sort((a, b) => (b.at || '').localeCompare(a.at || ''));
  const lead = `<div class="card"><div class="card-h"><h2>${I('user')}Líder del cliente</h2><button class="btn sm" data-act="pfObserve" data-id="${e(ctId)}">${I('plus')}Registrar observación</button></div>
    ${people.length ? `<div class="list">${people.map(lRow).join('')}</div>` : '<p class="small muted">Agrega al líder como contacto de la cuenta para mandarle su link.</p>'}
    ${Ob.length ? `<div class="list" style="margin-top:10px">${Ob.slice(0, 6).map(o => `<div class="li"><div class="bd"><b>${e(A.fmtDate(o.at))} · ${o.source === 'lider' ? 'el líder' : 'tú'}</b><span class="small muted">${A.PERF_LEADER_Q.map(x => `${e(x.t.split(' ').slice(0, 3).join(' '))}… ${o[x.k] || '—'}`).join(' · ')}</span>${o.comment ? `<span class="small">«${e(o.comment)}»</span>` : ''}</div></div>`).join('')}</div>` : `<p class="small muted" style="margin-top:8px">${P.lv.transfer.applies ? 'Sin observaciones todavía: la transferencia sale de aquí.' : 'La transferencia está fuera del alcance de este proyecto.'}</p>`}</div>`;
  /* KPI */
  const kp = P.lv.results.kpis;
  const kTbl = kp.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>Indicador</th><th class="r">Línea base</th><th class="r">Meta</th><th class="r">Último</th><th>Avance hacia la meta</th><th></th></tr></thead><tbody>${kp.map(x => `<tr><td><b>${e(x.k.name)}</b><br><span class="small muted">${e(x.k.unit || '')} · ${x.k.dir === 'down' ? 'mejora bajando' : 'mejora subiendo'}</span></td><td class="r">${x.k.baseline ?? '—'}${x.k.baseline_at ? `<br><span class="tiny muted">${e(A.fmtDate(x.k.baseline_at))}</span>` : ''}</td><td class="r">${x.k.target ?? '—'}${x.k.target_at ? `<br><span class="tiny muted">${e(A.fmtDate(x.k.target_at))}</span>` : ''}</td><td class="r">${x.last ? `${x.last.value}<br><span class="tiny muted">${e(A.fmtDate(x.last.at))} · ${x.last.source === 'lider' ? 'líder' : 'tú'}</span>` : '—'}</td><td>${x.p === null ? '<span class="small muted">' + (x.k.baseline === null || x.k.target === null ? 'falta línea base o meta' : 'sin medición') + '</span>' : `<div class="pf-bar"><i style="width:${Math.max(2, x.p * 100).toFixed(0)}%"></i></div><span class="tiny">${A.fmtPct(x.p)}</span>`}</td><td class="nowrap"><button class="btn sm" data-act="pfMeasure" data-id="${e(x.k.id)}">Medición</button> <button class="btn icon sm" data-act="pfKpi" data-ct="${e(ctId)}" data-id="${e(x.k.id)}" aria-label="Editar indicador">${I('edit')}</button></td></tr>`).join('')}</tbody></table></div>` : `<p class="small muted">${P.lv.results.applies ? 'Define con el cliente sus indicadores al arrancar: sin línea base al inicio, después no se puede inventar.' : 'Resultados está fuera del alcance de este proyecto.'}</p>`;
  const kpis = `<div class="card"><div class="card-h"><h2>${I('target')}KPI del cliente</h2><button class="btn sm" data-act="pfKpi" data-ct="${e(ctId)}">${I('plus')}Agregar KPI</button></div>${kTbl}</div>`;
  return head + ais + `<div class="grid g2" style="margin-top:14px;align-items:start">${part}${lead}</div><div style="margin-top:14px">${kpis}</div>`;
};

/* acciones */
A.act.pfScope = d => {
  const M = A.S.model(), ct = M.contracts.find(c => c.id === d.id); if (!ct) return;
  const cur = A.S.get('perf_plans', 'pp-' + d.id), o = M.oppById[ct.opportunity_id], sug = A.perfScopeFor(o && o.solution ? o.solution.formats : []), s = cur ? cur.scope : sug;
  U.modal({ title: 'Qué se mide en este proyecto', sub: `${ct.folio || ''} · ${ctName(M, ct)}. Lo sugerido sale del formato vendido; lo que no marques queda como N/A, no como cero.`,
    body: `<div class="fgrid">${A.PERF_LEVELS.map(L => f(`${L.name} · ${L.w}%`, 'lv_' + L.k, !!s[L.k], { type: 'check', text: { exp: 'Encuesta del grupo: utilidad, facilitación, ritmo, recomendación', learn: 'Encuesta del grupo: aprendizaje percibido y avance antes → hoy', transfer: 'El líder observa si aplican lo visto', results: 'KPI del cliente con línea base y meta' }[L.k], full: true })).join('')}
      ${f('Participantes', 'participants', cur ? cur.participants : '', { type: 'number', min: 1, opt: true, hint: 'Para medir la participación y limitar respuestas del link.' })}</div>`,
    onSubmit: v => { const r = A.ops.perfPlan(d.id, { scope: Object.fromEntries(A.PERF_LEVELS.map(L => [L.k, !!v['lv_' + L.k]])), participants: v.participants }); if (!r.ok) return r; setTimeout(() => { location.hash = 'pf-' + d.id; }, 20); return { ok: true, toast: 'Alcance guardado' }; } });
};
A.act.pfGroupLink = async d => {
  const r = A.ops.perfGroupLink(d.id); if (!r.ok) { U.toast((r.errors || ['No se pudo crear el link.'])[0]); return; }
  A.render(); if (real()) { const s = await A.perfSync(true); U.toast(s.ok ? 'Link del grupo listo' : 'No se pudo publicar el link: ' + (s.error || 'revisa la conexión')); A.render(); } else U.toast('Link creado (no se puede contestar en este entorno)');
};
A.act.pfGroupSend = d => {
  const M = A.S.model(), p = A.S.get('perf_plans', 'pp-' + d.id); if (!p || !p.group_code) return;
  const ct = M.contracts.find(c => c.id === d.id) || {}, text = msg(M.cfg.perfMsg.group, { proyecto: ctName(M, ct), link: link(p.group_code) });
  if (d.via === 'wa') window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => U.toast('Mensaje con link copiado'), () => U.toast(link(p.group_code)));
  A.ops.perfGroupSent(d.id); A.render();
};
A.act.pfGroupClose = async d => { A.ops.perfGroupClose(d.id, d.closed === '1'); A.render(); if (real()) { await A.perfSync(true); A.render(); } U.toast(d.closed === '1' ? 'Link cerrado: ya no recibe respuestas' : 'Link reabierto'); };
A.act.pfLeaderLink = async d => {
  const r = A.ops.perfLeader(d.ct, d.contact); if (!r.ok) { U.toast((r.errors || ['No se pudo crear el link.'])[0]); return; }
  A.render(); if (real()) { const s = await A.perfSync(true); U.toast(s.ok ? 'Link del líder listo' : 'No se pudo publicar el link: ' + (s.error || 'revisa la conexión')); A.render(); }
};
A.act.pfLeaderSend = d => {
  const M = A.S.model(), l = A.S.get('perf_leaders', d.id); if (!l) return;
  const c = M.ctById[l.contact_id] || {}, ct = M.contracts.find(x => x.id === l.contract_id) || {};
  const text = msg(M.cfg.perfMsg.leader, { nombre: l.first_name, proyecto: ctName(M, ct), link: link(l.code) }), enc = encodeURIComponent;
  if (d.via === 'wa') window.open(`https://wa.me/${phoneWA(c.phone)}?text=${enc(text)}`, '_blank', 'noopener');
  else if (d.via === 'mail') location.href = `mailto:${c.email ? enc(c.email) : ''}?subject=${enc('Indicadores de ' + ctName(M, ct))}&body=${enc(text)}`;
  else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => U.toast('Mensaje con link copiado'), () => U.toast(link(l.code)));
};
A.act.pfKpi = d => {
  const k = (d.id && A.S.get('perf_kpis', d.id)) || {};
  U.modal({ title: k.id ? 'Editar indicador' : 'Agregar indicador del cliente', sub: 'Defínelo con el cliente al arrancar. La línea base es la situación antes del proyecto; sin ella el avance queda N/D.',
    body: `<div class="fgrid">${f('Indicador', 'name', k.name || '', { req: true, full: true, ph: 'Conversión de citas a venta' })}${f('Unidad', 'unit', k.unit || '', { type: 'short', opt: true, ph: '%' })}
      ${f('Mejora cuando', 'dir', k.dir || 'up', { type: 'select', options: [{ k: 'up', name: 'Sube' }, { k: 'down', name: 'Baja' }] })}
      ${f('Línea base', 'baseline', k.baseline ?? '', { type: 'number', step: 'any', opt: true })}${f('Fecha de la línea base', 'baseline_at', k.baseline_at || '', { type: 'date', opt: true })}
      ${f('Meta', 'target', k.target ?? '', { type: 'number', step: 'any', opt: true })}${f('Fecha de la meta', 'target_at', k.target_at || '', { type: 'date', opt: true })}</div>`,
    onSubmit: v => { const r = A.ops.perfKpi(d.ct, Object.assign({ id: k.id }, v)); return r.ok ? { ok: true, toast: 'Indicador guardado' } : r; } });
};
A.act.pfMeasure = d => {
  const k = A.S.get('perf_kpis', d.id); if (!k) return;
  U.modal({ title: 'Registrar medición', sub: `${k.name}${k.unit ? ' (' + k.unit + ')' : ''} · base ${k.baseline ?? '—'} → meta ${k.target ?? '—'}`,
    body: `<div class="fgrid">${f('Valor medido', 'value', '', { type: 'number', step: 'any', req: true })}${f('Fecha', 'at', A.today(), { type: 'date' })}${f('Fuente o nota', 'note', '', { type: 'short', opt: true, full: true, ph: 'Reporte de ventas de enero' })}</div>`,
    onSubmit: v => { const r = A.ops.perfMeasure(d.id, v); return r.ok ? { ok: true, toast: 'Medición guardada' } : r; } });
};
A.act.pfObserve = d => U.modal({ title: 'Registrar observación', sub: 'Lo que observas tú en el equipo (1 = nada de acuerdo, 5 = totalmente). Lo que registra el líder desde su link pesa igual.',
  body: `<div class="fgrid">${A.PERF_LEADER_Q.map(q => f(q.t, q.k, '', { type: 'select', full: true, options: [1, 2, 3, 4, 5].map(n => ({ k: String(n), name: String(n) })), empty: 'Sin calificar' })).join('')}${f('Comentario', 'comment', '', { type: 'textarea', opt: true, full: true })}</div>`,
  onSubmit: v => { const r = A.ops.perfObserve(d.id, v); return r.ok ? { ok: true, toast: 'Observación guardada' } : r; } });

/* bloque corto en el panel del proyecto (Finanzas) */
A.perfMini = function (M, ct) {
  const P = C.perf(M, ct.id);
  return `<div class="card" style="box-shadow:none"><div class="card-h"><h3>${I('star')}Performance</h3><button type="button" class="lnk" data-act="pfGo" data-id="${e(ct.id)}">${P.plan ? 'Abrir' : 'Configurar'}</button></div>
    <p class="small muted">${P.plan ? `AIS ${sc(P.ais)} · ${A.PERF_LEVELS.map(L => `${L.name} ${P.lv[L.k].applies ? sc(P.lv[L.k].v) : 'N/A'}`).join(' · ')} · ${P.responses} respuesta(s)` : 'Sin evaluación configurada.'}</p></div>`;
};
})();
