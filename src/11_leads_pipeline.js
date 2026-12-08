/* Arewá CRM · Leads y Pipeline */
(function () {
const A = globalThis.A;
const e = A.esc, U = A.ui, I = U.i, C = A.calc;

const leadStatusChip = l => {
  const m = { nuevo: ['info', 'zap'], pendiente: ['warn', 'clock'], contactado: ['', 'send'], conversacion: ['ok', 'msgs'], convertido: ['ok', 'checkc'], nurturing: ['', 'pause'], descalificado: ['', 'xc'] }[l.status] || ['', 'info'];
  return `<span class="chip ${m[0]}">${I(m[1])}${e((A.LEAD_STATUS.find(s => s.k === l.status) || {}).name || l.status)}</span>`;
};
const slaChip = (l, cfg) => {
  const s = C.leadSla(l, cfg);
  if (s.hours === null) return '<span class="nd small">—</span>';
  if (s.done) return `<span class="chip ${s.ok ? 'ok' : 'warn'}">${I(s.ok ? 'checkc' : 'clock')}${A.fmtNum(s.hours, 1)} h hábiles</span>`;
  return `<span class="chip ${s.late ? 'bad' : 'info'}">${I(s.late ? 'alert' : 'clock')}${s.late ? 'Sin respuesta · ' : 'En tiempo · '}${A.fmtNum(s.hours, 1)} h</span>`;
};

const leadAos = (l, cfg) => A.calc.aos((l.aos || {}).scores || {}, cfg.aosWeights);
const aosCat = r => (r.score === null ? 'nd' : !r.complete ? 'prov' : r.category);
A.V.leads = function (M) {
  const cfg = M.cfg, st = A.fv('leadSt', 'abiertos'), ch = A.fa('leadCh'), ln = A.fa('leadLine'), q = A.normName(A.fv('leadQ', ''));
  const OPEN = ['nuevo', 'pendiente', 'contactado', 'conversacion'];
  const groups = { abiertos: l => OPEN.includes(l.status), nurturing: l => l.status === 'nurturing', convertido: l => l.status === 'convertido', descalificado: l => l.status === 'descalificado', todos: () => true };
  let list = M.leads.filter(groups[st] || groups.abiertos);
  if (ch.length) list = list.filter(l => ch.includes(l.channel));
  if (ln.length) list = list.filter(l => ln.includes(l.line || 'arewa'));
  const la = A.fa('leadAos'); if (la.length) list = list.filter(l => la.includes(aosCat(leadAos(l, cfg))));
  if (q) list = list.filter(l => A.normName([l.company, l.contact_name, l.email, l.need].join(' ')).includes(q));
  list.sort((a, b) => (b.entered_at || '').localeCompare(a.entered_at || ''));
  const pending = M.leads.filter(l => !C.leadSla(l, cfg).done).sort((a, b) => C.leadSla(b, cfg).hours - C.leadSla(a, cfg).hours);
  const camp = id => (M.campaigns.find(c => c.id === id) || {}).name;
  return `<div class="head"><div class="t"><h1>Leads</h1><p class="anchor">Un lead no es una oportunidad hasta que hay necesidad y contacto.</p></div><div class="acts"><button class="btn acc" data-act="newLead">${I('plus')}Nuevo lead</button><a class="btn" href="#ajustes" data-act="impTab">${I('upload')}Importar CSV</a></div></div>
  ${pending.length ? `<div class="card" style="margin-bottom:14px"><div class="card-h"><h2>${I('clock')}Bandeja de primera respuesta</h2><span class="small muted">Objetivos propuestos: Meta Ads &lt;${cfg.cadence.metaAdsHours} h hábiles · directo o referido ${cfg.cadence.directBizDays} día hábil</span></div>
    <div class="grid g3">${pending.slice(0, 6).map(l => `<div class="move ${C.leadSla(l, cfg).late ? 'top' : ''}"><div class="meta"><span class="lbl">${e(l.channel || 'Sin canal')}</span>${slaChip(l, cfg)}${U.aos(leadAos(l, cfg))}</div><h3>${e(l.contact_name || l.company || 'Sin nombre')}</h3><p class="small muted">${e([l.company, l.need].filter(Boolean).join(' · ') || 'Sin necesidad registrada')}</p><div class="meta"><button class="btn sm pri" data-act="respondLead" data-id="${e(l.id)}">${I('send')}Registrar respuesta</button><button class="btn sm" data-act="editLead" data-id="${e(l.id)}">Abrir</button></div></div>`).join('')}</div></div>` : ''}
  ${U.fbar({ id: 'leads', search: { k: 'leadQ', ph: 'Buscar lead' }, items: [
    { k: 'leadSt', label: 'Estado', single: true, def: 'abiertos', options: [['abiertos', 'Abiertos'], ['nurturing', 'Nurturing'], ['convertido', 'Convertidos'], ['descalificado', 'Descalificados'], ['todos', 'Todos']].map(([k, n]) => ({ k, name: `${n} (${M.leads.filter(groups[k]).length})` })) },
    { k: 'leadCh', label: 'Canal', options: cfg.dict.channels }, { k: 'leadLine', label: 'Línea', options: A.LINES },
    { k: 'leadAos', label: 'AOS', options: [{ k: 'A', name: 'AOS A' }, { k: 'B', name: 'AOS B' }, { k: 'C', name: 'AOS C' }, { k: 'D', name: 'AOS D' }, { k: 'prov', name: 'Provisional' }, { k: 'nd', name: 'Sin calificar' }] }] })}
  <div class="card">${list.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>Entrada</th><th>Contacto</th><th>Canal</th><th>Estado</th><th>AOS</th><th>Primera respuesta</th><th>Necesidad</th><th>Siguiente acción</th><th></th></tr></thead><tbody>
    ${list.map(l => `<tr><td class="nowrap">${e(A.fmtDateTime(l.entered_at))}${l.entered_at_unknown ? '<br><span class="chip warn">fecha desconocida</span>' : ''}</td><td><b>${e(l.contact_name || '—')}</b><br><span class="small muted">${e(l.company || '')}</span></td><td>${e(l.channel || '—')}${camp(l.campaign_id) ? `<br><span class="small muted">${e(camp(l.campaign_id))}</span>` : ''}${l.valid === false ? '<br><span class="chip">inválido</span>' : ''}</td><td>${leadStatusChip(l)}</td><td>${(() => { const r = leadAos(l, cfg); const vd = A.aosVerdict(r); return `${U.aos(r)}${r.score !== null ? `<br><span class="tiny muted">${e(r.complete ? A.calc.AOS_ACTION[r.category] : 'cobertura ' + Math.round(r.coverage * 100) + '%')}</span>` : `<br><button class="btn sm ghost" data-act="editLead" data-id="${e(l.id)}">Calificar</button>`}`; })()}</td><td>${slaChip(l, cfg)}</td><td class="small">${e(l.need || '') || '<span class="nd">—</span>'}${l.discard_reason ? `<br><span class="muted">Motivo: ${e(l.discard_reason)}</span>` : ''}${l.nurturing_review ? `<br><span class="muted">Revisar ${e(A.fmtDate(l.nurturing_review))}</span>` : ''}</td><td class="small">${e(l.next_action || '')}${l.next_action_due ? ' · ' + e(A.fmtDate(l.next_action_due)) : ''}</td>
      <td><div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">${l.status === 'convertido' ? `<button class="btn sm" data-act="go" data-v="opp" data-id="${e(l.opportunity_id)}">Ver oportunidad</button>` : `${!l.first_response_at ? `<button class="btn sm" data-act="respondLead" data-id="${e(l.id)}">Responder</button>` : ''}<button class="btn sm pri" data-act="convertLead" data-id="${e(l.id)}">Convertir</button>${l.status !== 'nurturing' ? `<button class="btn sm" data-act="nurtureLead" data-id="${e(l.id)}">Nurturing</button>` : `<button class="btn sm" data-act="leadStatus" data-id="${e(l.id)}" data-status="contactado">Reabrir</button>`}${l.status !== 'descalificado' ? `<button class="btn sm ghost" data-act="discardLead" data-id="${e(l.id)}">Descalificar</button>` : ''}`}<button class="btn sm ghost icon" data-act="editLead" data-id="${e(l.id)}" aria-label="Editar">${I('edit')}</button></div></td></tr>`).join('')}</tbody></table></div>` : `<div class="empty">${I('target')}<b>Sin leads en esta vista</b><span class="small">Registra uno o importa un CSV de campaña.</span></div>`}</div>`;
};
A.act.impTab = () => { U.pref.set('setTab', 'importar'); location.hash = 'ajustes'; };

/* ---------- pipeline ---------- */
A.pipeFilter = function (M) {
  const st = A.fv('pStatus', 'activa'), own = A.fa('pOwner'), ch = A.fa('pCh'), mo = A.fa('pMotion'), te = A.fa('pTerr'), he = A.fa('pHealth'), ao = A.fa('pAos'), sg = A.fa('pStage'), ln = A.fa('pLine'), rg = A.periodRange('pClose', M.today), q = A.normName(A.fv('pQ', ''));
  return M.opps.filter(o => {
    if (st !== 'todas' && o.status !== st) return false;
    if (own.length && !own.includes(o.owner)) return false;
    if (ch.length && !ch.includes(o.acquisition_channel)) return false;
    if (mo.length && !mo.includes(o.sales_motion)) return false;
    if (sg.length && !sg.includes(o.stage)) return false;
    if (ln.length && !ln.includes(o.line || 'arewa')) return false;
    if (te.length && !((o.solution || {}).territories || []).some(x => te.includes(x))) return false;
    const v = M.ov[o.id];
    if (he.length && !he.includes(v.health.k)) return false;
    if (ao.length) { const cat = v.aos.score === null ? 'nd' : !v.aos.complete ? 'prov' : v.aos.category; if (!ao.includes(cat)) return false; }
    if (rg && (!o.expected_close || o.expected_close < rg[0] || o.expected_close > rg[1])) return false;
    if (q && !A.normName(o.name + ' ' + U.accName(M, o.account_id)).includes(q)) return false;
    return true;
  });
};
A.oppCard = function (o, M) {
  const v = M.ov[o.id];
  const terr = ((o.solution || {}).territories || []).join(' · ');
  return `<article class="ocard" draggable="${o.status === 'activa'}" data-drag="${e(o.id)}" aria-label="${e(o.name)}">
    <div class="acc"><span>${e(U.accName(M, o.account_id))}</span>${U.aos(v.aos)}</div>
    <button class="nm" data-act="go" data-v="opp" data-id="${e(o.id)}">${e(o.name)}</button>
    <div class="row"><span class="val">${U.money(o.value_net)}</span>${o.value_total && o.value_total !== o.value_net ? `<span class="tag" title="Valor total con socio">total ${A.fmtMoney(o.value_total, { short: true })}</span>` : ''}${o.line === 'core' ? '<span class="tag core">CORE</span>' : ''}<span class="tag">${e(U.motion(o.sales_motion))}</span>${o.acquisition_channel === 'Meta Ads' ? '<span class="tag">Meta Ads</span>' : ''}</div>
    ${o.status === 'activa' ? `<div class="ns">${I(C.inWait(o, M.today) ? 'pause' : 'arrow')}<span>${e(o.next_step || 'Sin siguiente paso')}${o.next_step_due ? ' · ' + e(A.fmtRel(o.next_step_due)) : ''}</span></div>` : ''}
    <div class="row">${U.health(v.health)}<span class="small muted" title="Días en la etapa actual">${v.age !== null ? v.age + ' d en etapa' : ''}</span></div>
    ${o.status === 'activa' ? `<div class="row"><button class="btn sm" data-act="move" data-id="${e(o.id)}">${I('move')}Mover</button><button class="btn sm ghost" data-act="logActivity" data-opp="${e(o.id)}">${I('msgs')}Seguimiento</button></div>` : ''}
    ${terr ? `<span class="small muted">${e(terr)}</span>` : ''}
  </article>`;
};
A.V.pipeline = function (M) {
  const cfg = M.cfg, mode = U.pref.get('pMode', 'kanban'), st = A.fv('pStatus', 'activa');
  const list = A.pipeFilter(M);
  const known = list.filter(o => o.value_net !== null && o.value_net !== undefined);
  const tot = A.sum(known.map(o => +o.value_net)), w = A.sum(known.map(o => +o.value_net * (C.prob(o, cfg) || 0)));
  const filters = U.fbar({ id: 'pipe', search: { k: 'pQ', ph: 'Buscar oportunidad o cuenta' },
    lead: `<div class="seg" role="group" aria-label="Vista"><button aria-pressed="${mode === 'kanban'}" data-act="pMode" data-k="kanban" title="Kanban">${I('kanban')}<span class="hm">Kanban</span></button><button aria-pressed="${mode === 'lista'}" data-act="pMode" data-k="lista" title="Lista">${I('file')}<span class="hm">Lista</span></button><button aria-pressed="${mode === 'pron'}" data-act="pMode" data-k="pron" title="Pronóstico">${I('chart')}<span class="hm">Pronóstico</span></button></div>`,
    items: [
      { k: 'pStatus', label: 'Estado', single: true, def: 'activa', options: [{ k: 'activa', name: 'Activas' }, { k: 'pausada', name: 'En pausa' }, { k: 'ganada', name: 'Ganadas' }, { k: 'perdida', name: 'Perdidas' }, { k: 'todas', name: 'Todas' }] },
      { k: 'pStage', label: 'Etapa', options: A.STAGES.map(s => ({ k: s.id, name: s.n + ' ' + s.short })) },
      { k: 'pLine', label: 'Línea', options: A.LINES },
      { k: 'pHealth', label: 'Salud', options: [{ k: 'al_dia', name: 'Al día' }, { k: 'pendiente', name: 'Paso próximo' }, { k: 'vencida', name: 'Paso vencido' }, { k: 'estancada', name: 'Estancada' }, { k: 'espera', name: 'En espera acordada' }, { k: 'sin_info', name: 'Sin siguiente paso' }] },
      { k: 'pClose', label: 'Cierre', period: true },
      { k: 'pCh', label: 'Canal', options: cfg.dict.channels },
      { k: 'pMotion', label: 'Modalidad', options: A.MOTIONS },
      { k: 'pAos', label: 'AOS', options: [{ k: 'A', name: 'AOS A' }, { k: 'B', name: 'AOS B' }, { k: 'C', name: 'AOS C' }, { k: 'D', name: 'AOS D' }, { k: 'prov', name: 'Provisional' }, { k: 'nd', name: 'Sin evaluar' }] },
      cfg.owners.length > 1 ? { k: 'pOwner', label: 'Responsable', options: cfg.owners } : null,
    ] });
  const summary = `<div class="stats" style="margin-bottom:14px"><div class="stat"><span class="k">Oportunidades</span><span class="v">${list.length}</span></div><div class="stat"><span class="k">Monto neto conocido</span><span class="v">${A.fmtMoney(tot)}</span><span class="s">${list.length - known.length ? (list.length - known.length) + ' sin monto (N/D, no suman cero)' : 'todas con monto'}</span></div>${st === 'activa' ? `<div class="stat"><span class="k">Ponderado</span><span class="v">${A.fmtMoney(w)}</span><span class="s">${e(cfg.stageVersion)}</span></div>` : ''}</div>`;
  const fc = C.forecastMonths(M, M.today);
  let body;
  if (mode === 'pron') body = A.fcBody(M, fc);
  else if (mode === 'kanban' && (st === 'activa' || st === 'pausada')) {
    body = `<div class="kanban" aria-label="Tablero de etapas">${A.STAGES.map(s => {
      const os = list.filter(o => o.stage === s.id); const kn = os.filter(o => o.value_net !== null && o.value_net !== undefined);
      return `<section class="col" data-col="${s.id}" aria-label="${e(s.name)}"><div class="col-h"><b><span>${s.n} ${e(s.short)}</span><span class="muted">${os.length}</span></b><small>${Math.round(cfg.probs[s.id] * 100)}% · ${A.fmtMoney(A.sum(kn.map(o => +o.value_net)), { short: true })}${os.length - kn.length ? ` · ${os.length - kn.length} N/D` : ''}</small><small title="${e(s.exit)}">Sale con: ${e(s.exit.length > 60 ? s.exit.slice(0, 58) + '…' : s.exit)}</small></div>${os.map(o => A.oppCard(o, M)).join('') || '<div class="small muted" style="padding:6px">Vacía</div>'}</section>`;
    }).join('')}</div><p class="small muted">Arrastra una tarjeta para abrir el cambio de etapa con evidencia, o usa «Mover» con el teclado. Ganado y perdido se cierran desde la ficha.</p>`;
    A.after = A.bindDnD;
  } else {
    body = `<div class="card">${list.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>Oportunidad</th><th>Etapa</th><th class="r">Neto</th><th class="r">Prob.</th><th class="r">Ponderado</th><th>Cierre</th><th>Siguiente paso</th><th>Salud</th><th>AOS</th><th>VFS</th><th>Modalidad · canal</th></tr></thead><tbody>
      ${list.sort((a, b) => (A.STAGE_IDX[b.stage] ?? 9) - (A.STAGE_IDX[a.stage] ?? 9)).map(o => { const v = M.ov[o.id]; return `<tr class="click" data-open="${e(o.id)}" tabindex="0"><td><b>${e(o.name)}</b><br><span class="small muted">${e(U.accName(M, o.account_id))}</span></td><td>${U.stageChip(o)}</td><td class="r">${U.money(o.value_net)}</td><td class="r">${A.fmtPct(v.prob)}</td><td class="r">${o.value_net === null || o.value_net === undefined || !C.isOpen(o) ? '<span class="nd">—</span>' : A.fmtMoney(o.value_net * v.prob)}</td><td class="nowrap">${o.expected_close ? e(A.fmtDate(o.expected_close)) : '<span class="chip warn">N/D</span>'}</td><td class="small">${e(o.next_step || '')}${o.next_step_due ? '<br>' + e(A.fmtRel(o.next_step_due)) : ''}</td><td>${U.health(v.health)}</td><td>${U.aos(v.aos)}</td><td>${U.vfs(v.vfs)}</td><td class="small">${e(U.motion(o.sales_motion))}<br><span class="muted">${e(o.acquisition_channel || '—')}</span></td></tr>`; }).join('')}</tbody></table></div>` : `<div class="empty">${I('kanban')}<b>Sin oportunidades con estos filtros</b></div>`}</div>`;
  }
  return `<div class="head"><div class="t"><h1>Pipeline</h1><p class="anchor">Se avanza por evidencia del comprador, no por número de llamadas.</p></div><div class="acts"><button class="btn acc" data-act="newOpp">${I('plus')}Nueva oportunidad</button></div></div>${filters}${st === 'activa' || mode === 'pron' ? A.fcTiles(M, fc) : summary}${body}`;
};
/* ---------- pronóstico por mes ---------- */
const fcm = (x, short) => A.fmtMoney(x, short ? { short: true } : undefined);
A.fcTiles = function (M, fc) {
  const tile = x => {
    const t = x.target, tot = x.won + x.w, scale = Math.max(t || 0, tot) || 1, pw = Math.min(100, x.won / scale * 100), pp = Math.min(100 - pw, x.w / scale * 100);
    const gap = t === null ? '' : x.gap > 0 ? `<span class="fc-gap">Faltan ${fcm(x.gap)}</span>` : `<span class="fc-gap ok">${I('checkc')}Meta cubierta</span>`;
    return `<div class="fct" data-k="${x.k}"><span class="k">${e(x.name)}</span><span class="v">${fcm(tot)}</span><span class="s">ganado + ponderado</span>
      ${t === null ? '' : `<div class="fcm" role="img" aria-label="${e(`Ganado ${A.fmtMoney(x.won)}, ponderado ${A.fmtMoney(x.w)}${t !== null ? ', meta ' + A.fmtMoney(t) : ''}`)}">${pw ? `<i class="won" style="width:${pw.toFixed(1)}%"></i>` : ''}${pp ? `<i class="wt" style="width:${pp.toFixed(1)}%"></i>` : ''}</div>`}
      <span class="s">Ganado ${fcm(x.won)} · ponderado ${fcm(x.w)}${x.n ? ` (${x.n})` : ''}</span><span class="s">${t === null ? 'Sin meta registrada' : `Meta ${fcm(t)}`} ${gap}</span></div>`;
  };
  const noMeta = fc.W.some(x => x.target === null);
  return `<div class="card fc" style="margin-bottom:14px"><div class="card-h"><h3>${I('target')}Pronóstico</h3><span class="fc-leg small muted"><i class="won"></i>Ganado <i class="wt"></i>Ponderado (monto × probabilidad de la etapa)</span></div>
    <div class="fcs">${fc.W.map(tile).join('')}</div>
    <p class="small muted" style="margin-top:10px">${fc.excluded.length ? `<b>${fc.excluded.length} de ${fc.nOpen}</b> activas no cuentan: les falta monto o fecha de cierre. ` : ''}${fc.overdue.filter(x => !x.counted).length ? `${fc.overdue.filter(x => !x.counted).length} con cierre de meses pasados no entran hasta que les pongas fecha nueva. ` : ''}${noMeta ? `<button class="lnk" data-act="setGoal">Registrar meta mensual</button>` : ''}</p></div>`;
};
A.fcBody = function (M, fc) {
  const used = A.LINES.filter(l => fc.W.some(x => x.byLine[l.k] || x.wonByLine[l.k]));
  const lineTbl = used.length ? `<div class="scroll"><table class="tbl"><thead><tr><th>Línea</th>${fc.W.map(x => `<th class="r">${e(x.name)}</th>`).join('')}</tr></thead><tbody>${used.map(l => `<tr><td><b>${e(l.name)}</b></td>${fc.W.map(x => `<td class="r">${fcm((x.wonByLine[l.k] || 0) + (x.byLine[l.k] || 0))}${x.wonByLine[l.k] ? `<br><span class="tiny muted">ganado ${fcm(x.wonByLine[l.k], 1)}</span>` : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '<p class="small muted">Todavía no hay ganado ni oportunidades con monto y fecha en estos meses.</p>';
  const m0 = fc.W[0];
  const rowsTbl = m0.rows.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>Oportunidad</th><th>Etapa</th><th class="r">Prob.</th><th class="r">Neto</th><th class="r">Ponderado</th><th>Cierre</th></tr></thead><tbody>${m0.rows.map(r => `<tr class="click" data-open="${e(r.o.id)}" tabindex="0"><td><b>${e(r.o.name)}</b><br><span class="small muted">${e(U.accName(M, r.o.account_id))} · ${e(A.lineName(r.line))}</span></td><td>${U.stageChip(r.o)}</td><td class="r">${A.fmtPct(r.p)}</td><td class="r">${fcm(r.v)}</td><td class="r"><b>${fcm(r.w)}</b></td><td class="nowrap">${e(A.fmtDate(r.d))}${r.d < M.today ? ' <span class="chip warn">vencida</span>' : ''}</td></tr>`).join('')}</tbody></table></div>` : `<p class="small muted">Ninguna oportunidad tiene cierre previsto en ${e(m0.name.toLowerCase())}.</p>`;
  const li = (o, sub, btn) => `<div class="li"><div class="bd"><b class="click" data-open="${e(o.id)}">${e(o.name)}</b><span class="small muted">${sub}</span></div>${btn}</div>`;
  const od = fc.overdue.length ? `<div class="list">${fc.overdue.map(x => li(x.o, `${e(U.accName(M, x.o.account_id))} · cierre ${e(A.fmtDate(x.d))}, hace ${x.days} día(s)${x.counted ? '' : ' · fuera del pronóstico'}`, `<button class="btn sm" data-act="editOpp" data-id="${e(x.o.id)}">Nueva fecha</button>`)).join('')}</div>` : '<p class="small muted">Ninguna activa tiene la fecha de cierre vencida.</p>';
  const stl = fc.stalled.length ? `<div class="list">${fc.stalled.map(x => li(x.o, `${e(U.accName(M, x.o.account_id))} · ${x.age} días en ${e((A.STAGES.find(s => s.id === x.o.stage) || {}).short || x.o.stage)}`, `<button class="btn sm" data-open="${e(x.o.id)}">Abrir</button>`)).join('')}</div>` : `<p class="small muted">Ninguna lleva más de ${fc.stallDays} días en la misma etapa.</p>`;
  return `<div class="card" style="margin-bottom:14px"><div class="card-h"><h2>${I('calcheck')}Cierra en ${e(m0.name.toLowerCase())}</h2><span class="small muted">${m0.rows.length} oportunidad(es) · ponderado ${fcm(m0.w)}</span></div>${rowsTbl}</div>
    <div class="card" style="margin-bottom:14px"><div class="card-h"><h2>${I('chart')}Por línea</h2><span class="small muted">ganado + ponderado</span></div>${lineTbl}</div>
    <div class="grid g2"><div class="card"><div class="card-h"><h2>${I('alert')}Cierres vencidos</h2><span class="small muted">${fc.overdue.length}</span></div>${od}</div>
    <div class="card"><div class="card-h"><h2>${I('clock')}Estancadas</h2><span class="small muted">más de ${fc.stallDays} días en la etapa</span></div>${stl}</div></div>
    <p class="small muted" style="margin-top:10px">Probabilidades por etapa: ${e(M.cfg.stageVersion)}. Se ajustan en Ajustes › Etapas y probabilidades.</p>`;
};
A.act.setGoal = () => {
  const M = A.S.model(), ms = A.monthStart(M.today), months = Array.from({ length: 7 }, (_, i) => A.monthKey(A.addMonths(ms, i)));
  U.modal({ title: 'Meta mensual', sub: 'Neto atribuible, sin IVA. Se guarda para este mes y los 6 siguientes; luego la cambias mes a mes en Ajustes › Metas.',
    body: `<div class="fgrid">${U.f('Meta por mes (MXN)', 'goal', '', { type: 'number', min: 0, step: 1000, req: true, full: true })}</div>`,
    onSubmit: v => { const g = +v.goal; if (!(g > 0)) return { ok: false, errors: ['Escribe la meta mensual.'] }; const d = {}; for (const k of months) if (C.targetFor(M.targets, k + '-01', A.monthEnd(k + '-01')) === null) d['t_' + k] = g; const r = A.forms.targets(d); return { ok: true, toast: r.toast }; } });
};
A.act.pMode = d => { U.pref.set('pMode', d.k); A.render(); };
A.act.clearPipe = () => { for (const k of Object.keys(A.filters)) if (k.startsWith('p') && !['pStatus'].includes(k)) delete A.filters[k]; U.pref.set('filters', A.filters); A.render(); };
A.bindDnD = function () {
  let dragId = null;
  document.querySelectorAll('[data-drag]').forEach(c => {
    c.addEventListener('dragstart', ev => { dragId = c.dataset.drag; c.classList.add('dragging'); ev.dataTransfer.effectAllowed = 'move'; try { ev.dataTransfer.setData('text/plain', dragId); } catch (x) {} });
    c.addEventListener('dragend', () => { c.classList.remove('dragging'); document.querySelectorAll('.col.drop').forEach(x => x.classList.remove('drop')); });
  });
  document.querySelectorAll('[data-col]').forEach(col => {
    col.addEventListener('dragover', ev => { ev.preventDefault(); col.classList.add('drop'); });
    col.addEventListener('dragleave', () => col.classList.remove('drop'));
    col.addEventListener('drop', ev => { ev.preventDefault(); col.classList.remove('drop'); const id = dragId || ev.dataTransfer.getData('text/plain'); const o = A.S.get('opportunities', id); if (o && o.stage !== col.dataset.col) A.moveForm(id, col.dataset.col); });
  });
};
})();
