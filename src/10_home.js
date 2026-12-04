/* Arewá CRM · Inicio: inteligencia aplicable, no un reporte */
(function () {
const A = globalThis.A;
const e = A.esc, U = A.ui, I = U.i, CH = A.ch, C = A.calc;

A.inbox = function (M, tab) {
  const t = M.today, wk = A.addDays(t, 7), items = [];
  const accN = id => U.accName(M, id);
  if (tab === 'espera') {
    for (const o of M.opps.filter(o => C.isOpen(o) && C.inWait(o, t))) items.push({ ic: 'pause', d: o.wait_until, t: `Espera acordada: ${o.name}`, s: `${accN(o.account_id)} · ${o.wait_reason || ''}`, opp: o.id, kind: 'Esperar' });
    for (const o of M.opps.filter(o => o.status === 'pausada')) items.push({ ic: 'pause', d: o.pause_review, t: `En pausa: ${o.name}`, s: `${accN(o.account_id)} · ${o.pause_reason || ''}${o.pause_trigger ? ' · detonante: ' + o.pause_trigger : ''}`, opp: o.id, kind: 'Revisar' });
    for (const x of M.tasks.filter(x => x.owner_side === 'comprador' && x.status === 'pendiente')) { const o = M.oppById[x.opportunity_id]; if (o && C.isOpen(o)) items.push({ ic: 'hourglass', d: x.due, t: `Del comprador: ${x.title}`, s: `${accN(o.account_id)} · ${o.name}`, opp: o.id, kind: 'Esperar' }); }
    for (const l of M.leads.filter(l => l.status === 'nurturing')) items.push({ ic: 'target', d: l.nurturing_review, t: `Lead en nurturing: ${l.contact_name || l.company}`, s: l.nurturing_reason || '', lead: l.id, kind: 'Revisar' });
    return items.sort((a, b) => (a.d || '9').localeCompare(b.d || '9'));
  }
  const end = tab === 'semana' ? wk : t;
  for (const x of M.tasks.filter(x => x.owner_side === 'arewa' && x.status === 'pendiente' && x.due && x.due <= end)) { const o = M.oppById[x.opportunity_id]; items.push({ ic: 'flag', d: x.due, t: x.title, s: `Compromiso propio · ${o ? accN(o.account_id) + ' · ' + o.name : ''}`, opp: o && o.id, task: x.id, kind: 'Propio', over: x.due < t }); }
  for (const o of M.opps.filter(o => C.isOpen(o) && !C.inWait(o, t) && o.next_step_due && o.next_step_due <= end)) items.push({ ic: 'arrow', d: o.next_step_due, t: o.next_step || 'Siguiente paso sin descripción', s: `${accN(o.account_id)} · ${o.name}`, opp: o.id, kind: 'Paso', over: o.next_step_due < t });
  for (const l of M.leads) { const s = C.leadSla(l, M.cfg); if (!s.done) items.push({ ic: 'target', d: A.isoToLocalDate(l.entered_at), t: `Primera respuesta: ${l.contact_name || l.company || 'lead'}`, s: `${l.channel || ''} · ${A.fmtNum(s.hours, 1)} h hábiles de ${s.limitH}`, lead: l.id, kind: 'Lead', over: s.late }); }
  for (const o of M.opps.filter(o => C.isOpen(o) && o.wait_until && A.inRange(o.wait_until, A.addDays(t, -5), end))) items.push({ ic: 'refresh', d: o.wait_until, t: 'Retomar según lo acordado', s: `${accN(o.account_id)} · ${o.name}`, opp: o.id, kind: 'Espera' });
  if (M.cfg.birthdays) for (const c of M.contacts.filter(c => c.birthday_day && c.birthday_month && !c.opt_out)) {
    for (let k = 0; k <= (tab === 'semana' ? 7 : 0); k++) { const dd = A.addDays(t, k); if (+dd.slice(5, 7) === c.birthday_month && +dd.slice(8, 10) === c.birthday_day) items.push({ ic: 'gift', d: dd, t: `Cumpleaños de ${c.name}`, s: 'Atención humana opcional; nada automático', contact: c.id, kind: 'Relación' }); }
  }
  return items.sort((a, b) => (b.over ? 1 : 0) - (a.over ? 1 : 0) || (a.kind === 'Propio' ? -1 : 0) - (b.kind === 'Propio' ? -1 : 0) || (a.d || '').localeCompare(b.d || ''));
};
A.inboxHTML = function (items, M) {
  if (!items.length) return `<div class="empty">${I('checkc')}<b>Nada pendiente aquí</b><span class="small">Buen momento para aportar valor en oportunidades sin siguiente paso.</span></div>`;
  return `<div class="list">${items.slice(0, 9).map(x => `<div class="li"><div class="ic">${I(x.ic)}</div><div class="bd"><b>${e(x.t)}</b><span class="small muted">${e(x.s)}</span><span class="small ${x.over ? '' : 'muted'}">${x.over ? `<span class="chip bad">${I('alert')}Vencido ${e(A.fmtRel(x.d))}</span>` : e(x.d ? A.fmtDate(x.d) + ' · ' + A.fmtRel(x.d) : 'Sin fecha')}</span></div><div class="ac">
    ${x.task ? `<button class="btn sm" data-act="doneTask" data-id="${e(x.task)}">${I('check')}Cumplido</button>` : ''}
    ${x.lead && x.kind === 'Lead' ? `<button class="btn sm" data-act="respondLead" data-id="${e(x.lead)}">Responder</button>` : ''}
    ${x.lead && x.kind !== 'Lead' ? `<button class="btn sm" data-act="editLead" data-id="${e(x.lead)}">Abrir</button>` : ''}
    ${x.contact ? `<button class="btn sm" data-act="editContact" data-id="${e(x.contact)}">Ver</button>` : ''}
    ${x.opp && !x.task ? `<button class="btn sm" data-act="logActivity" data-opp="${e(x.opp)}">Registrar</button>` : ''}
    ${x.opp ? `<button class="btn sm ghost icon" data-act="go" data-v="opp" data-id="${e(x.opp)}" aria-label="Abrir oportunidad">${I('chev')}</button>` : ''}</div></div>`).join('')}${items.length > 9 ? `<p class="small muted" style="padding-top:8px">y ${items.length - 9} más en la Agenda de valor.</p>` : ''}</div>`;
};
A.movesHTML = function (moves, M) {
  if (!moves.length) return `<div class="empty">${I('checkc')}<b>Sin movimientos urgentes</b><span class="small">No se rellena con tareas inventadas. Revisa la Agenda de valor para aportar en oportunidades al día.</span></div>`;
  return `<div class="moves">${moves.map((m, i) => `<div class="move ${i === 0 ? 'top' : ''}"><div class="meta"><span class="lbl">${i + 1} · ${m.kind === 'lead' ? 'Lead' : e(m.account)}</span>${m.due ? `<span class="chip ${m.due < M.today ? 'bad' : ''}">${I('clock')}${e(A.fmtRel(m.due))}</span>` : ''}${m.value ? `<span class="tag">${A.fmtMoney(m.value)}</span>` : ''}</div>
    <h3>${e(m.title)}</h3><p class="small muted">${e(m.why)}</p>
    <div class="meta">${m.kind === 'lead' ? `<button class="btn sm pri" data-act="respondLead" data-id="${e(m.id)}">${I('send')}Registrar respuesta</button>` : `<button class="btn sm pri" data-act="logActivity" data-opp="${e(m.id)}">${I('msgs')}Registrar seguimiento</button><button class="btn sm" data-act="go" data-v="opp" data-id="${e(m.id)}">Abrir ${e(m.opp ? '' : '')}</button>`}</div></div>`).join('')}</div>`;
};

A.V.inicio = function (M) {
  const t = M.today, cfg = M.cfg;
  const ms = A.monthStart(t), me = A.monthEnd(t);
  const pl = C.pipeline(M.opps, cfg);
  const cov = C.coverage(M.opps, M.contracts, M.targets, cfg, ms, me);
  const won = C.wonInPeriod(M.contracts, ms, me);
  const target = C.targetFor(M.targets, ms, me);
  const exig = M.tasks.filter(x => x.owner_side === 'arewa' && x.status !== 'cancelado' && x.due && x.due <= t && x.due >= A.addDays(t, -29));
  const okT = exig.filter(x => x.status === 'cumplido' && (x.completed_at || '9') <= x.due).length;
  const late = M.leads.filter(l => { const s = C.leadSla(l, cfg); return !s.done && s.late; }).length;
  const tab = U.pref.get('homeTab', 'hoy');
  const moves = C.moves(M, tab === 'semana' ? 'semana' : 'hoy');
  const inbox = A.inbox(M, tab);
  const months = Array.from({ length: 6 }, (_, i) => A.addMonths(ms, i - 5));
  const trend = months.map(m => { const w = C.wonInPeriod(M.contracts, m, A.monthEnd(m)); return { label: A.monthLabel(A.monthKey(m)), v: w.value, n: w.n, focus: m === ms }; });
  const open = M.opps.filter(C.isOpen);
  const byStage = A.STAGES.map(s => { const os = open.filter(o => o.stage === s.id); const v = A.sum(os.map(o => +o.value_net || 0)); const miss = os.filter(o => o.value_net === null || o.value_net === undefined).length; return { name: `${s.n} ${s.short}`, v: os.length, label: `${os.length} · ${A.fmtMoney(v, { short: true })}${miss ? ' +' + miss + ' N/D' : ''}`, tip: `${os.length} oportunidades · ${A.fmtMoney(v)} conocidos · ${miss} sin monto` }; });
  const vfsList = open.map(o => M.ov[o.id].vfs).filter(v => v && v.state === 'ok');
  const cx = C.cx(M.cxfb);
  const upcoming = [
    ...open.filter(o => o.expected_close && A.inRange(o.expected_close, t, A.addDays(t, 21))).map(o => ({ d: o.expected_close, t: 'Decisión prevista', s: `${U.accName(M, o.account_id)} · ${o.name}`, id: o.id })),
    ...M.props.filter(p => p.review_date && A.inRange(p.review_date, t, A.addDays(t, 21)) && ['presentada', 'en_revision'].includes(p.status)).map(p => ({ d: p.review_date, t: `Revisión de propuesta v${p.version}`, s: (M.oppById[p.opportunity_id] || {}).name || '', id: p.opportunity_id })),
    ...open.filter(o => o.wait_until && A.inRange(o.wait_until, t, A.addDays(t, 21))).map(o => ({ d: o.wait_until, t: 'Fin de espera acordada', s: `${U.accName(M, o.account_id)} · ${o.name}`, id: o.id })),
  ].sort((a, b) => a.d.localeCompare(b.d)).slice(0, 6);
  const hour = A.localParts(A.nowISO()).h;
  const hello = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  const first = (A.S.actor || '').split(' ')[0];
  const empty = !M.opps.length && !M.leads.length;

  return `<div class="crumb"><span>Inicio</span>${I('chev', '')}<span>${tab === 'hoy' ? 'Hoy' : tab === 'semana' ? 'Esta semana' : 'En espera'}</span></div>
  <div class="head"><div class="t"><h1>${e(hello)}${first ? ', ' + e(first) : ''}</h1><p class="muted">${e(A.fmtDate(t, 'long'))}</p></div>
    <div class="acts"><button class="btn acc" data-act="newLead">${I('plus')}Lead</button><button class="btn" data-act="newOpp">${I('plus')}Oportunidad</button><button class="btn" data-act="logActivity">${I('msgs')}Registrar actividad</button></div></div>
  ${empty ? `<div class="card" style="margin-bottom:14px"><div class="empty">${I('target')}<b>Tu CRM está listo para el primer registro real</b><span class="small">Empieza con un lead o una oportunidad. La migración histórica puede esperar: el CRM funciona desde el primer registro nativo.</span><div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center"><button class="btn acc" data-act="newLead">${I('plus')}Registrar lead</button><button class="btn" data-act="newOpp">${I('plus')}Registrar oportunidad</button><a class="btn" href="#ajustes" data-act="nav">${I('upload')}Importar</a></div></div></div>` : ''}
  <div class="hero">
    <div class="card"><p class="anchor">¿Qué puedo hacer hoy para aportar valor o facilitar una decisión?</p>
      <div class="stats">
        <div class="stat"><span class="k">${I('layers')}Pipeline activo neto</span><span class="v">${A.fmtMoney(pl.total)}</span><span class="s">${pl.n} oportunidades${pl.missing ? ` · ${pl.missing} sin monto (N/D)` : ''}</span></div>
        <div class="stat"><span class="k">${I('chart')}Ponderado</span><span class="v">${A.fmtMoney(pl.weighted)}</span><span class="s">monto × probabilidad de etapa</span></div>
        <div class="stat"><span class="k">${I('handshake')}Ganado en ${e(A.MESES_L[+t.slice(5, 7) - 1])}</span><span class="v">${A.fmtMoney(won.value)}</span><span class="s">${won.n} contrato(s)${target !== null ? ' · meta ' + A.fmtMoney(target) : ' · sin meta registrada'}</span></div>
        <div class="stat"><span class="k">${I('flag')}Compromisos propios (30 d)</span><span class="v">${exig.length ? okT + '/' + exig.length : 'N/D'}</span><span class="s">cumplidos a tiempo / exigibles</span></div>
        <div class="stat"><span class="k">${I('target')}Leads sin respuesta</span><span class="v">${late}</span><span class="s">fuera del objetivo de primera respuesta</span></div>
      </div></div>
    <div class="card"><div class="card-h"><h3>${I('target')}Cobertura ponderada · ${e(A.MESES_L[+t.slice(5, 7) - 1])}</h3></div>
      ${CH.fig('gauge', CH.gauge(cov), 'h160', 'Escala de cobertura ponderada')}
      <div class="small muted">${cov.state === 'nd' ? e(cov.why) : `Ponderado con cierre en el mes ${A.fmtMoney(cov.weighted)} · pendiente de meta ${cov.pending > 0 ? A.fmtMoney(cov.pending) : 'cubierta'}`}${cov.excluded ? ` · ${cov.excluded} activa(s) fuera del cálculo por falta de monto o fecha` : ''}</div>
    </div>
  </div>
  <div class="grid g-home sec">
    <div class="card"><div class="card-h"><h2>${I('zap')}Movimientos recomendados</h2></div><div class="seg" role="group" aria-label="Bandeja" style="margin-bottom:12px">${[['hoy', 'Hoy'], ['semana', 'Semana'], ['espera', 'En espera']].map(([k, n]) => `<button aria-pressed="${tab === k}" data-act="homeTab" data-k="${k}">${n}</button>`).join('')}</div>
      ${tab === 'espera' ? '' : A.movesHTML(moves, M)}
      <div class="sec"><span class="lbl">${tab === 'hoy' ? 'Bandeja de hoy' : tab === 'semana' ? 'Próximos 7 días' : 'En espera acordada, pausas y compromisos del comprador'}</span>${A.inboxHTML(inbox, M)}</div></div>
    <div class="card"><div class="card-h"><h2>${I('chart')}Contratación neta por mes</h2><span class="small muted">por fecha de contratación</span></div>
      ${CH.fig('trend', CH.line(trend, { target }), 'h260', 'Tendencia de contratación')}
      <div class="sec"><div class="card-h" style="margin-bottom:8px"><h3>Distribución actual por etapa</h3><span class="small muted">stock, no conversión</span></div>${CH.bars(byStage)}</div></div>
    <div class="grid" style="align-content:start">
      <div class="card"><div class="card-h"><h3>${I('checkc')}Compromisos cumplidos</h3><span class="small muted">30 días</span></div>${CH.fig('ring', CH.ring(okT, exig.length), 'h160', 'Compromisos propios cumplidos a tiempo')}</div>
      <div class="grid g2">
        <div class="card flat"><span class="lbl">VFS</span><div class="stat"><span class="v">${vfsList.length ? A.fmtNum(A.mean(vfsList.map(v => v.score))) : 'N/D'}</span><span class="s">${vfsList.length} de ${open.length} evaluables · experimental</span></div><a class="small" href="#agenda" data-act="nav">Ver detalle</a></div>
        <div class="card flat"><span class="lbl">CX</span><div class="stat"><span class="v">${cx.index === null ? 'N/D' : A.fmtNum(cx.index)}</span><span class="s">n=${cx.n}${cx.n && cx.n < M.cfg.cxMinN ? ' · muestra chica' : ''}</span></div><a class="small" href="#inteligencia" data-act="nav">Ver experiencia</a></div>
      </div>
      <div class="card"><div class="card-h"><h3>${I('calcheck')}Próximos hitos</h3><span class="small muted">21 días</span></div>${upcoming.length ? `<div class="list">${upcoming.map(u => `<div class="li" role="button" tabindex="0" data-open="${e(u.id)}" style="cursor:pointer"><div class="ic">${I('flag')}</div><div class="bd"><b>${e(u.t)}</b><span class="small muted">${e(u.s)}</span></div><span class="small nowrap">${e(A.fmtDate(u.d))}</span></div>`).join('')}</div>` : `<div class="empty small">Sin hitos con fecha</div>`}</div>
    </div>
  </div>
  <div class="card sec"><div class="card-h"><h2>${I('alert')}Alertas para hoy</h2><a class="small" href="#alertas" data-act="nav">Ver todas</a></div>
    ${(() => { const xs = A.alertsVisible(M, false).slice(0, 6); if (!xs.length) return `<div class="empty">${I('checkc')}<b>Nada urgente para hoy</b><span class="small">${e(A.alertScope(M.today, cfg).why)}</span></div>`; return `<div class="list">${xs.map(a2 => { const L = A.ALERT_LEVELS[a2.lvl], x = a2.act || {}; return `<div class="li al"><div class="ic ${L.cls}">${I(L.icon)}</div><div class="bd"><b>${e(a2.title)}</b><span class="small muted">${e(a2.detail)}</span></div><div class="ac">${x.act ? `<button class="btn sm" data-act="${e(x.act)}" ${x.id ? `data-id="${e(x.id)}"` : ''} ${x.opp ? `data-opp="${e(x.opp)}"` : ''} ${x.ct ? `data-ct="${e(x.ct)}"` : ''} ${x.v ? `data-v="${e(x.v)}"` : ''}>${e(x.label)}</button>` : ''}</div></div>`; }).join('')}</div>`; })()}</div>
  <p class="foot-note"><span>Corte: ${e(A.fmtDateTime(A.nowISO()))}</span><span>Base: monto neto atribuible a Arewá, MXN sin IVA</span><span>Probabilidades: ${e(cfg.stageVersion)}</span><span>Fuente: ${A.S.env === 'demo' ? 'DEMO ficticio' : e(A.S.adapter.label)}</span></p>`;
};
A.act.homeTab = d => { U.pref.set('homeTab', d.k); A.render(); };
})();
