/* Arewá CRM · ficha de oportunidad */
(function () {
const A = globalThis.A;
const e = A.esc, U = A.ui, I = U.i, C = A.calc, CH = A.ch, f = U.f;
const TABS = [['resumen', 'Resumen'], ['seguimiento', 'Seguimiento'], ['descubrimiento', 'Descubrimiento'], ['solucion', 'Solución'], ['comite', 'Comité'], ['propuestas', 'Propuestas'], ['aos', 'AOS'], ['experiencia', 'Experiencia'], ['cierre', 'Cierre y handoff'], ['historial', 'Historial']];
A.act.oppTab = d => { U.pref.set('oppTab', d.k); A.render(); };

const stepper = (o, M) => {
  const hs = M.histByOpp[o.id] || []; const skipped = new Set(hs.flatMap(h => h.skipped || []));
  const reached = new Set(hs.map(h => h.to_stage)); const ci = o.stage === 'won' ? 7 : o.stage === 'lost' ? -1 : A.STAGE_IDX[o.stage];
  const steps = A.STAGES.map((s, i) => { const cls = o.stage === s.id ? 'cur' : skipped.has(s.id) && !reached.has(s.id) ? 'skip' : (i < ci || reached.has(s.id)) ? 'done' : ''; return `<div class="step ${cls}" title="${e(s.name)}${cls === 'skip' ? ' · omitida como no aplicable' : ''}"><i></i>${s.n} ${e(s.short)}</div>`; });
  steps.push(`<div class="step ${o.stage === 'won' ? 'cur' : ''}"><i style="${o.stage === 'lost' ? 'background:#D92D20' : ''}"></i>${o.stage === 'lost' ? 'Perdida' : 'Ganada'}</div>`);
  return `<div class="stepper" aria-label="Etapas">${steps.join('')}</div>`;
};

A.V.opp = function (M, id) {
  const o = M.oppById[id];
  if (!o) return `<div class="empty">${I('alert')}<b>No encontramos esta oportunidad</b><a class="btn" href="#pipeline">Volver al pipeline</a></div>`;
  const v = M.ov[id], acc = M.acById[o.account_id] || {}, cfg = M.cfg, s = A.stageById(o.stage);
  const tab = U.pref.get('oppTab', 'resumen');
  const sug = C.isOpen(o) || o.status === 'pausada' ? C.suggestion(o, M) : null;
  const tasks = M.tasksByOpp[id] || [];
  const actsN = (M.actsByOpp[id] || []).length;
  const props = (M.propsByOpp[id] || []);
  const isOpen = C.isOpen(o);
  const head = `<div class="crumb"><a href="#pipeline">Pipeline</a>${I('chev')}<a href="#ac-${e(acc.id)}">${e(acc.name || 'Cuenta')}</a></div>
  <div class="head"><div class="t"><h1>${e(o.name)}</h1>
    <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">${U.stageChip(o)}${o.status === 'pausada' ? `<span class="chip">${I('pause')}En pausa</span>` : ''}${U.health(v.health)}<span class="tag">${e(A.lineName(o.line || 'arewa'))}</span><span class="tag">${e(U.motion(o.sales_motion))}</span><span class="tag">Canal: ${e(o.acquisition_channel || 'sin registrar')}</span><span class="tag">Cuenta ${o.account_type === 'existente' ? 'existente' : 'nueva'}</span>${o.partner_name ? `<span class="tag">Socio: ${e(o.partner_name)}</span>` : ''}${o.cohort && o.cohort !== 'native' ? `<span class="chip warn">${I('db')}${o.cohort === 'transition' ? 'Transición (migrada)' : 'Histórico (legacy)'}</span>` : ''}</div>
    ${isOpen ? `<p class="anchor">Para avanzar: ${e(s.exit.charAt(0).toLowerCase() + s.exit.slice(1))}.</p>` : ''}</div>
    <div class="acts">${isOpen ? `<button class="btn pri" data-act="logActivity" data-opp="${e(id)}">${I('msgs')}Registrar seguimiento</button><button class="btn" data-act="move" data-id="${e(id)}">${I('move')}Mover etapa</button><button class="btn acc" data-act="win" data-id="${e(id)}">${I('handshake')}Cerrar ganada</button><button class="btn" data-act="lose" data-id="${e(id)}">Perdida</button><button class="btn" data-act="pause" data-id="${e(id)}">${I('pause')}Pausar</button>` : ''}${o.status === 'pausada' ? `<button class="btn pri" data-act="reactivate" data-id="${e(id)}">${I('refresh')}Reactivar</button><button class="btn" data-act="lose" data-id="${e(id)}">Perdida</button>` : ''}<button class="btn icon" data-act="editOpp" data-id="${e(id)}" aria-label="Editar datos">${I('edit')}</button><button class="btn icon danger" data-act="delOpp" data-id="${e(id)}" aria-label="Eliminar oportunidad" data-tip="Eliminar oportunidad">${I('trash')}</button></div></div>
  ${o.superseded_by ? `<div class="banner warn">${I('info')}<div>Se reactivó como nueva necesidad: <a href="#opp-${e(o.superseded_by)}">ver la nueva oportunidad</a>.</div></div>` : ''}
  ${o.previous_opportunity_id ? `<div class="banner demo">${I('link')}<div>Expansión o continuidad de <a href="#opp-${e(o.previous_opportunity_id)}">${e((M.oppById[o.previous_opportunity_id] || {}).name || 'oportunidad anterior')}</a>${o.previous_contract_id ? ' (contrato anterior vinculado; su valor no se vuelve a sumar)' : ''}.</div></div>` : ''}
  <div class="card" style="margin-bottom:14px">${stepper(o, M)}
    <div class="stats" style="margin-top:14px">
      <div class="stat"><span class="k">Neto atribuible</span><span class="v">${o.value_net === null || o.value_net === undefined ? '<span class="nd">N/D</span>' : A.fmtMoney(o.value_net)}</span><span class="s">${o.value_total ? 'Total contrato ' + A.fmtMoney(o.value_total) : 'MXN sin IVA'}</span></div>
      <div class="stat"><span class="k">Probabilidad</span><span class="v">${A.fmtPct(v.prob)}</span><span class="s">por etapa · configurable</span></div>
      <div class="stat"><span class="k">Ponderado</span><span class="v">${o.value_net === null || o.value_net === undefined || !isOpen ? 'N/D' : A.fmtMoney(o.value_net * v.prob)}</span><span class="s">${isOpen ? 'cuenta en forecast' : 'fuera del forecast activo'}</span></div>
      <div class="stat"><span class="k">Cierre probable</span><span class="v" style="font-size:20px">${o.expected_close ? e(A.fmtDate(o.expected_close)) : 'N/D'}</span><span class="s">${o.close_unknown && !o.expected_close ? 'marcada como desconocida' : o.expected_close ? e(A.fmtRel(o.expected_close)) : ''}</span></div>
      <div class="stat"><span class="k">AOS</span><span class="v" style="font-size:20px">${U.aos(v.aos)}</span><span class="s">${v.aos.score === null ? 'sin evaluar' : v.aos.complete ? e(C.AOS_ACTION[v.aos.category]) : 'cobertura ' + Math.round(v.aos.coverage * 100) + '%'}</span></div>
      <div class="stat"><span class="k">VFS 30 d</span><span class="v" style="font-size:20px">${U.vfs(v.vfs)}</span><span class="s">experimental</span></div>
      <div class="stat"><span class="k">En la etapa</span><span class="v" style="font-size:20px">${v.age !== null ? v.age + ' d' : 'N/D'}</span><span class="s">desde ${e(A.fmtDate(v.enteredAt))}</span></div>
    </div></div>`;
  const tabsBar = `<div class="tabs" role="tablist">${TABS.map(([k, n]) => `<button role="tab" aria-selected="${tab === k}" data-act="oppTab" data-k="${k}">${n}${k === 'seguimiento' ? `<span class="n">${actsN}</span>` : k === 'propuestas' ? `<span class="n">${props.length}</span>` : k === 'comite' ? `<span class="n">${(M.linksByOpp[id] || []).length}</span>` : ''}</button>`).join('')}</div>`;
  const body = (A.oppTabs[tab] || A.oppTabs.resumen)(o, M, v);
  const side = `<div class="grid" style="align-content:start">
    <div class="card"><div class="card-h"><h3>${I('arrow')}${C.inWait(o, M.today) ? 'Espera acordada' : 'Siguiente paso'}</h3></div>
      ${C.inWait(o, M.today) ? `<p><b>Retomar ${e(A.fmtDate(o.wait_until))}</b> (${e(A.fmtRel(o.wait_until))})</p><p class="small muted">${e(o.wait_reason || '')}</p><div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap"><button class="btn sm" data-act="wait" data-id="${e(id)}">Editar</button><button class="btn sm ghost" data-act="clearWait" data-id="${e(id)}">Terminar espera</button></div>`
      : `${o.next_step ? `<p><b>${e(o.next_step)}</b></p><p class="small muted">${o.next_step_due ? e(A.fmtDate(o.next_step_due)) + ' · ' + e(A.fmtRel(o.next_step_due)) : 'Sin fecha'} · ${e(o.next_step_owner || 'sin responsable')} · ${o.next_step_agreed ? 'acordado con el comprador' : 'sugerido, no acordado'}</p>` : '<p class="muted">Sin siguiente paso.</p>'}${isOpen ? `<div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap"><button class="btn sm" data-act="nextStep" data-id="${e(id)}">${o.next_step ? 'Cambiar' : 'Definir'}</button><button class="btn sm ghost" data-act="wait" data-id="${e(id)}">${I('pause')}Espera acordada</button></div>` : ''}`}
    </div>
    ${sug ? `<div class="card flat"><div class="card-h"><h3>${I('bulb')}Valor que puedes aportar</h3></div><p class="small">${e(sug.reason)}</p><p class="small" style="margin-top:6px"><b>Sugerencia:</b> ${e(sug.tip)}. <span class="muted">Evidencia posible: ${e(sug.evidence)}.</span></p>${sug.blocked ? '' : `<div style="display:flex;gap:6px;margin-top:10px;flex-wrap:wrap"><button class="btn sm" data-act="draft" data-id="${e(id)}">${I('edit')}Borrador ${e(sug.channel === 'Correo' ? 'de correo' : 'de mensaje')}</button></div>`}<p class="tiny muted" style="margin-top:8px">Reglas deterministas. Nada se envía en automático.</p></div>` : ''}
    ${isOpen ? `<div class="card"><div class="card-h"><h3>${I('checkc')}Checklist de ${e(s.short)}</h3></div><div class="checklist">${s.checklist.map((c, i) => { const done = (o.checklist || {})[o.stage + ':' + i]; return `<div><button class="mx ${done ? 'on' : ''}" data-act="checkItem" data-opp="${e(id)}" data-stage="${o.stage}" data-i="${i}" aria-pressed="${!!done}" aria-label="${e(c)}">${done ? I('check') : ''}</button><span>${e(c)}</span></div>`; }).join('')}<div class="small muted" style="margin-top:4px">Momento de verdad: ${e(s.cx)} · Entregable: ${e(s.deliver)}</div></div></div>` : ''}
    ${v.missing.length ? `<div class="card"><div class="card-h"><h3>${I('alert')}Datos por completar</h3></div><div class="miss">${v.missing.map(m => `<div>${I('info')}<span>${e(m.t)}</span></div>`).join('')}</div><p class="tiny muted" style="margin-top:8px">Captura progresiva: solo lo que aplica a esta etapa.</p></div>` : ''}
    <div class="card"><div class="card-h"><h3>${I('flag')}Compromisos</h3><button class="btn sm" data-act="addTask" data-opp="${e(id)}">${I('plus')}Nuevo</button></div>${A.tasksHTML(tasks.filter(t => t.status === 'pendiente'), M)}</div>
  </div>`;
  return head + `<div class="grid g-side"><div>${tabsBar}${body}</div>${side}</div>`;
};

A.tasksHTML = function (tasks, M) {
  if (!tasks.length) return '<p class="small muted">Sin compromisos pendientes.</p>';
  return `<div class="list">${tasks.sort((a, b) => (a.due || '').localeCompare(b.due || '')).map(t => `<div class="li"><div class="ic">${I(t.owner_side === 'arewa' ? 'flag' : 'hourglass')}</div><div class="bd"><b>${e(t.title)}</b><span class="small ${t.due < M.today ? '' : 'muted'}">${t.owner_side === 'arewa' ? 'Propio' : 'Del comprador'} · ${t.due < M.today ? `<span class="chip bad">${I('alert')}vencido ${e(A.fmtRel(t.due))}</span>` : e(A.fmtDate(t.due))}</span>${(t.reschedules || []).length ? `<span class="tiny muted">Reprogramado ${t.reschedules.length} vez(es): ${e(t.reschedules[t.reschedules.length - 1].reason)}</span>` : ''}</div><div class="ac"><button class="btn sm" data-act="doneTask" data-id="${e(t.id)}">${I('check')}</button><button class="btn sm ghost" data-act="reschedTask" data-id="${e(t.id)}" aria-label="Reprogramar">${I('clock')}</button><button class="btn sm ghost" data-act="cancelTask" data-id="${e(t.id)}" aria-label="Cancelar">${I('x')}</button></div></div>`).join('')}</div>`;
};
A.act.draft = d => {
  const M = A.S.model(), o = M.oppById[d.id], sug = C.suggestion(o, M), txt = C.draft(o, M, sug);
  const ct = sug.contact;
  U.modal({ title: 'Borrador editable', sub: `Para ${ct ? e(ct.name) + (ct.pref ? ' · prefiere ' + e(ct.pref) : '') : 'el contacto principal'}. Se basa solo en datos registrados; revísalo antes de enviarlo tú.`,
    body: `${ct && ct.opt_out ? `<div class="banner bad">${I('alert')}<div>Este contacto pidió no ser contactado.</div></div>` : ''}<textarea class="copybox" id="draftTxt">${e(txt)}</textarea>`,
    extra: `<button type="button" class="btn" data-act="copyDraft">${I('copy')}Copiar</button>`, cancel: 'Cerrar' });
};
A.act.copyDraft = () => U.copy(document.getElementById('draftTxt').value);

A.oppTabs = {
  resumen(o, M) {
    const lead = o.source_lead_id ? M.leadById[o.source_lead_id] : null; const camp = M.campaigns.find(c => c.id === o.campaign_id || (lead && c.id === lead.campaign_id));
    const sol = o.solution || {};
    const row = (k, val) => `<dt>${e(k)}</dt><dd>${val === null || val === undefined || val === '' ? '<span class="nd">N/D</span>' : val}</dd>`;
    return `<div class="card"><dl class="kv">
      ${row('Cuenta', `<a href="#ac-${e(o.account_id)}">${e(U.accName(M, o.account_id))}</a>`)}
      ${row('Problema', e(o.problem))}${row('Impacto', e(o.impact))}${row('Resultado deseado', e(o.desired_result))}
      ${row('Detonante principal', e(o.main_trigger))}${row('Solución', sol.kind ? e(`${sol.kind === 'catalogo' ? 'Catálogo' : 'A medida'} · ${sol.program || ''} · ${(sol.territories || []).join(', ')}`) : null)}
      ${row('Modalidad', e(U.motion(o.sales_motion)))}${row('Canal de adquisición', e(o.acquisition_channel))}
      ${row('Origen', lead ? `Lead del ${e(A.fmtDate(lead.entered_at))}${camp ? ' · campaña ' + e(camp.name) : ''}${lead.utm_campaign ? ' · utm ' + e(lead.utm_campaign) : ''}` : e(o.cohort === 'native' ? 'Alta directa' : 'Migración'))}
      ${row('Socio y acuerdo', o.partner_name ? e(o.partner_name + (o.partner_agreement ? ' · ' + o.partner_agreement : ' · acuerdo sin registrar')) : 'No aplica')}
      ${row('Responsable', e(o.owner))}${row('Apertura', o.opened_at ? e(A.fmtDate(o.opened_at)) : 'Desconocida (no se inventa)')}${o.adopted_at ? row('Adoptada en el CRM', e(A.fmtDate(o.adopted_at))) : ''}
    </dl></div>
    ${o.cohort !== 'native' && o.legacy_stage !== undefined ? `<details class="card more sec"><summary>${I('lock')} Datos originales importados (restringidos)</summary><dl class="kv" style="margin-top:10px">${row('Etapa original', e(o.legacy_stage))}${row('Status original', e(o.legacy_status))}${row('Valor estimado original', o.legacy_amount !== null && o.legacy_amount !== undefined ? A.fmtMoney(o.legacy_amount) + ' <span class="small muted">(base y moneda por confirmar)</span>' : null)}${row('Calificación (no es AOS)', e(o.legacy_rating))}${row('Mes (no es fecha de cierre)', e(o.legacy_month))}${row('Producto histórico', e(o.legacy_product_label))}${row('Última actividad', e(o.legacy_last_activity))}${row('Notas', e(o.legacy_notes))}</dl>${o.legacy_amount !== null && o.legacy_amount !== undefined && (o.value_net === null || o.value_net === undefined) ? `<button class="btn sm" style="margin-top:10px" data-act="confirmLegacyValue" data-id="${e(o.id)}">Confirmar valor como neto atribuible MXN</button>` : ''}</details>` : ''}`;
  },
  seguimiento(o, M) {
    const ev = [
      ...(M.actsByOpp[o.id] || []).map(a => ({ d: a.date, k: C.SIG.has(a.category) ? 'sig' : '', t: (A.ACT_CATEGORIES.find(c => c.k === a.category) || {}).name, b: a.summary, m: [a.channel, a.value_type && (A.VALUE_TYPES.find(x => x.k === a.value_type) || {}).name, a.result && (A.RESULTS.find(x => x.k === a.result) || {}).name].filter(Boolean).join(' · '), link: a.evidence_link })),
      ...(M.histByOpp[o.id] || []).map(h => ({ d: h.at, k: 'stage', t: h.kind === 'estado' ? 'Cambio de estado' : h.kind === 'migracion' ? 'Migración' : `Etapa ${A.stageById(h.to_stage) ? A.stageById(h.to_stage).short : h.to_stage}`, b: h.evidence || h.reason || '', m: [h.kind, (h.skipped || []).length ? 'omitidas: ' + h.skipped.map(x => A.stageById(x).n).join(', ') : ''].filter(Boolean).join(' · ') })),
      ...(M.tasksByOpp[o.id] || []).filter(t => t.status === 'cumplido').map(t => ({ d: t.completed_at, k: 'sig', t: t.owner_side === 'arewa' ? 'Compromiso propio cumplido' : 'Compromiso del comprador cumplido', b: t.title, m: t.due && t.completed_at > t.due ? 'fuera de tiempo' : 'a tiempo' })),
    ].sort((a, b) => (b.d || '').localeCompare(a.d || ''));
    return `<div class="card"><div class="card-h"><h2>Línea de tiempo</h2><div style="display:flex;gap:6px"><button class="btn sm pri" data-act="logActivity" data-opp="${e(o.id)}">${I('plus')}Registrar</button><button class="btn sm" data-act="addTask" data-opp="${e(o.id)}">${I('flag')}Compromiso</button></div></div>
      ${ev.length ? `<div class="timeline">${ev.map((x, i) => `<div class="tl"><span class="d">${e(A.fmtDate(x.d))}</span><span class="m"><i class="${x.k}"></i>${i < ev.length - 1 ? '<u></u>' : ''}</span><div class="b"><b>${e(x.t || '')}</b><span>${e(x.b || '')}</span>${x.m ? `<span class="small muted">${e(x.m)}</span>` : ''}${x.link && /^https:\/\//.test(x.link) ? `<a class="small" href="${e(x.link)}" target="_blank" rel="noopener">Evidencia</a>` : x.link ? `<span class="small muted">Ref: ${e(x.link)}</span>` : ''}</div></div>`).join('')}</div>` : `<div class="empty">${I('msgs')}<b>Sin actividad registrada</b></div>`}
      <p class="tiny muted" style="margin-top:10px">Puntos llenos: interacción significativa, valor o avance. Puntos vacíos: actividad interna o intento. Amarillo: etapa.</p></div>
      <div class="card sec"><div class="card-h"><h3>Compromisos cumplidos y cancelados</h3></div>${(M.tasksByOpp[o.id] || []).filter(t => t.status !== 'pendiente').map(t => `<div class="small" style="padding:4px 0">${t.status === 'cumplido' ? '✓' : '×'} ${e(t.title)} · ${t.owner_side === 'arewa' ? 'propio' : 'comprador'} · ${e(A.fmtDate(t.completed_at || t.due))}</div>`).join('') || '<p class="small muted">Ninguno.</p>'}</div>`;
  },
  descubrimiento(o, M) {
    const d = o.discovery || {}, cfg = M.cfg, K = cfg.cat, f2 = A.formsHelpers;
    const covered = A.DISCOVERY_Q.filter(q => d[q.k]).map(q => q.k);
    const toList = (arr, str) => (arr && arr.length ? arr : (str ? String(str).split(/,\s*/) : []));
    return `<form class="card" data-form="discovery" data-id="${e(o.id)}"><div class="errs" hidden></div><div class="card-h"><h2>${I('msgs')}Descubrimiento</h2><span class="small muted">${covered.length}/${A.DISCOVERY_Q.length} preguntas cubiertas</span></div>
      <p class="small muted" style="margin-bottom:12px">Marca lo que ya cubriste en la conversación y elige de los catálogos. Solo el dolor va en palabras del cliente.</p>
      <div class="fgrid">${f2.needField(o.need_cat || '', {})}${f('Dolor en palabras del cliente', 'pain', o.problem, { type: 'short', hint: 'Única nota libre: tu materia prima para la propuesta y el contenido.' })}</div>
      <div class="sec">${f('Preguntas cubiertas', 'covered', covered, { type: 'checks', options: A.DISCOVERY_Q.map(q => ({ k: q.k, name: q.q })), full: true })}</div>
      <div class="sec">${f('Impacto en el negocio', 'impact_l', toList(o.impact_l, o.impact), { type: 'checks', options: K.impacts })}</div>
      <div class="sec">${f('Resultado deseado', 'result_l', toList(o.result_l, o.desired_result), { type: 'checks', options: K.results })}</div>
      <div class="sec">${Object.entries(cfg.dict.triggers).map(([k, arr]) => f('Detonantes · ' + k, 'triggers', o.triggers || [], { type: 'checks', options: arr })).join('')}</div>
      <div class="fgrid sec">${f('Detonante principal', 'main_trigger', o.main_trigger, { type: 'select', options: Object.values(cfg.dict.triggers).flat(), empty: '—' })}${f('Validación', 'validated', !!d.validated, { type: 'check', text: 'El cliente validó problema, alcance, resultado y responsabilidades' + (d.validated_at ? ' (' + A.fmtDate(d.validated_at) + ')' : '') })}</div>
      <div style="display:flex;gap:8px;margin-top:14px"><button class="btn pri" type="submit">Guardar descubrimiento</button></div></form>`;
  },
  solucion(o, M) {
    const s = o.solution || {}, dct = M.cfg.dict, f2 = A.formsHelpers;
    return `<form class="card" data-form="solution" data-id="${e(o.id)}"><div class="errs" hidden></div><div class="card-h"><h2>${I('layers')}Solución y clasificación en cinco ejes</h2><span class="chip">${e(A.lineName(o.line || 'arewa'))}</span></div>
      <p class="small muted" style="margin-bottom:12px">La metodología (diagnóstico, diseño, aplicación, medición) no es una etapa comercial. El producto define la línea (Arewá corporativo o CORE).</p>
      <div class="fgrid">${f('Catálogo o a medida', 'kind', s.kind, { type: 'select', options: [{ k: 'catalogo', name: 'Programa de catálogo' }, { k: 'a_medida', name: 'Solución a medida' }], empty: '—', req: true })}${f2.productField(s.program || '', o.line, { name: 'program', label: 'Producto' })}
      ${f('Territorios', 'territories', s.territories || [], { type: 'checks', options: dct.territories, full: true })}${f('Etapas metodológicas contratables', 'method_stages', s.method_stages || [], { type: 'checks', options: dct.methodStages, full: true })}
      ${f('Formatos', 'formats', s.formats || [], { type: 'checks', options: dct.formats, full: true })}${f('Modelo económico', 'economic_model', s.economic_model, { type: 'select', options: dct.economicModels, empty: '—' })}
      ${f('Alcance preliminar', 'scope', s.scope, { type: 'short', full: true, ph: 'Horas, participantes, sedes' })}${f('Promesa de impacto', 'promise', s.promise, { type: 'short', full: true, ph: 'Indicador y meta', hint: 'Medible; la línea base se completa en el arranque.' })}
      ${f('Cláusulas', 'clauses', s.clauses || [], { type: 'checks', options: M.cfg.cat.clauses, full: true, opt: true })}${f('Confirmación', 'buyer_confirmed', !!s.buyer_confirmed, { type: 'check', text: 'El comprador confirmó pertinencia y alcance preliminar' })}</div>
      <div style="margin-top:14px"><button class="btn pri" type="submit">Guardar solución</button></div></form>`;
  },
  comite(o, M, v) {
    const links = M.linksByOpp[o.id] || []; const c = v.committee;
    const stance = { a_favor: ['ok', 'A favor'], neutra: ['', 'Neutra'], en_contra: ['bad', 'En contra'], desconocida: ['', 'Desconocida'] };
    return `<div class="card"><div class="card-h"><h2>${I('users')}Comité de compra</h2><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm" data-act="roleRelevance" data-opp="${e(o.id)}">Roles relevantes</button><button class="btn sm pri" data-act="linkContact" data-opp="${e(o.id)}">${I('plus')}Agregar contacto</button></div></div>
      <div class="stats" style="margin-bottom:12px"><div class="stat"><span class="k">Cobertura</span><span class="v">${c.coverage === null ? 'N/D' : Math.round(c.coverage * 100) + '%'}</span><span class="s">${c.covered.length} de ${c.relevant.length} roles relevantes identificados</span></div>
      <div class="stat"><span class="k">Promotor interno</span><span class="v" style="font-size:18px">${c.relevant.includes('promotor') ? (c.covered.includes('promotor') ? `<span class="chip ok">${I('checkc')}Identificado</span>` : `<span class="chip warn">${I('alert')}Falta</span>`) : '<span class="chip">No aplica</span>'}</span></div>
      <div class="stat"><span class="k">Autorizador</span><span class="v" style="font-size:18px">${c.relevant.includes('autorizador') ? (c.covered.includes('autorizador') ? `<span class="chip ok">${I('checkc')}Identificado</span>` : `<span class="chip warn">${I('alert')}Falta</span>`) : '<span class="chip">No aplica</span>'}</span></div></div>
      ${links.length ? `<div class="scroll"><table class="tbl matrix"><thead><tr><th>Contacto</th>${A.ROLES.map(r => `<th title="${e(r.name)}" style="${c.relevant.includes(r.k) ? '' : 'opacity:.55'}">${e(r.name.split(' ')[0])}</th>`).join('')}<th>Postura</th><th>Influencia</th><th>Acceso</th><th></th></tr></thead><tbody>
        ${links.map(l => { const ct = M.ctById[l.contact_id] || {}; const st = stance[l.stance] || stance.desconocida; return `<tr><td><b>${e(ct.name || '—')}</b><br><span class="small muted">${e(ct.title || '')}</span>${ct.opt_out ? '<br><span class="chip bad">no contactar</span>' : ''}</td>${A.ROLES.map(r => { const on = (l.roles || []).includes(r.k); return `<td><button class="mx ${on ? 'on' : ''}" data-act="toggleRole" data-id="${e(l.id)}" data-role="${r.k}" aria-pressed="${on}" aria-label="${e(ct.name + ': ' + r.name)}">${on ? I('check') : ''}</button></td>`; }).join('')}<td><span class="chip ${st[0]}">${e(st[1])}</span></td><td>${e(l.influence || '—')}</td><td>${e(l.access || '—')}</td><td><button class="btn sm ghost icon" data-act="editLink" data-id="${e(l.id)}" aria-label="Editar">${I('edit')}</button></td></tr>`; }).join('')}</tbody></table></div>` : `<div class="empty">${I('users')}<b>Sin contactos en el comité</b><span class="small">En ventas simples bastan los roles relevantes (p. ej. comprador y autorizador).</span></div>`}
      <p class="tiny muted" style="margin-top:8px">Roles atenuados: no relevantes para esta compra. Los roles no se deducen del puesto. No aplicables: ${c.na.length ? c.na.map(A.roleName).join(', ') : 'ninguno'}.</p>
      ${c.missingKey.length && C.isOpen(o) ? `<div class="banner warn sec">${I('bulb')}<div><b>Siguiente acción sugerida:</b> ${c.missingKey.includes('promotor') ? 'preparar material que un promotor interno pueda defender' : ''}${c.missingKey.length === 2 ? ' y ' : ''}${c.missingKey.includes('autorizador') ? 'confirmar acceso al autorizador y su criterio de decisión' : ''}.</div></div>` : ''}</div>`;
  },
  propuestas(o, M) {
    const ps = (M.propsByOpp[o.id] || []).sort((a, b) => b.version - a.version);
    const st = { borrador: '', presentada: 'info', en_revision: 'info', aceptada: 'ok', rechazada: 'bad', reemplazada: '' };
    return `<div class="card"><div class="card-h"><h2>${I('file')}Propuestas versionadas</h2><button class="btn sm pri" data-act="proposal" data-opp="${e(o.id)}">${I('plus')}Nueva versión</button></div>
      ${ps.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>Versión</th><th>Estado</th><th class="r">Neto</th><th class="r">IVA</th><th>Presentada</th><th>Revisión</th><th>Alcance</th><th></th></tr></thead><tbody>${ps.map(p => `<tr><td><b>v${p.version}</b>${p.folio ? `<br><span class="tiny muted">${e(p.folio)}</span>` : ''}</td><td><span class="chip ${st[p.status] || ''}">${e(p.status.replace('_', ' '))}</span></td><td class="r">${U.money(p.value_net)}${p.value_total_client ? `<br><span class="tiny muted">total ${A.fmtMoney(p.value_total_client)}</span>` : ''}</td><td class="r">${U.money(p.iva)}</td><td>${e(A.fmtDate(p.presented_at))}</td><td>${e(A.fmtDate(p.review_date))}</td><td class="small">${e(p.scope || '')}${p.objections ? `<br><span class="muted">Objeciones: ${e(p.objections)}</span>` : ''}${(p.hours || []).length ? `<br><span class="muted">${A.sum(p.hours.map(h => h.hours))} h · costo interno ${A.fmtMoney(p.est_cost)}${p.value_net && p.est_cost ? ' · margen ' + A.fmtPct((p.value_net - p.est_cost) / p.value_net) : ''}</span>` : '<br><span class="chip warn">sin horas</span>'}${p.product ? `<br><span class="tag">${e(p.product)}</span>` : ''}</td><td><div class="ra"><button class="btn sm" data-act="propView" data-id="${e(p.id)}">${I('eye')}Ver</button><button class="btn sm" data-act="propPDF" data-id="${e(p.id)}">${I('download')}PDF</button><button class="btn sm ghost icon" data-act="proposal" data-opp="${e(o.id)}" data-id="${e(p.id)}" aria-label="Editar">${I('edit')}</button></div></td></tr>`).join('')}</tbody></table></div>` : `<div class="empty">${I('file')}<b>Sin propuestas</b><span class="small">Presenta en conversación cuando sea posible; registra importe neto, IVA aparte, condiciones y fecha de revisión.</span></div>`}
      <p class="tiny muted" style="margin-top:8px">Una propuesta enviada no es una venta ganada. Este módulo no es un cotizador integral; las horas usan el tarifario vigente y se conserva su versión.</p></div>`;
  },
  aos(o, M, v) {
    const last = v.aosAssessment; const sc = (last && last.scores) || {};
    const hist = M.aosHist[o.id] || [];
    const gaps = C.aosGaps(sc);
    A.after = () => A.bindAOS(o.id);
    return `<div class="grid g2"><form class="card" data-form="aos" data-id="${e(o.id)}" id="aosForm"><div class="errs" hidden></div><div class="card-h"><h2>${I('target')}Arewá Opportunity Score</h2></div>
      <p class="small muted" style="margin-bottom:10px">Mide atractivo y viabilidad, no probabilidad de cierre. Desconocido = N/D, no cero. Cada puntuación necesita evidencia.</p>
      <div class="aos-ed">${A.AOS_FACTORS.map(fc => { const cur = sc[fc.k] || {}; const val = cur.v === null || cur.v === undefined ? '' : String(cur.v); return `<div class="aos-row"><b>${e(fc.name)} <span class="muted small">${M.cfg.aosWeights[fc.k]}%</span></b><div class="pills" role="radiogroup" aria-label="${e(fc.name)}">${['', '0', '1', '2', '3', '4', '5'].map(n => `<label title="${n === '' ? 'N/D' : n}"><input type="radio" name="s_${fc.k}" value="${n}" ${val === n ? 'checked' : ''}>${n === '' ? 'N/D' : n}</label>`).join('')}</div><span class="rub">${e(fc.q)}</span><span class="small" data-lv="${fc.k}">${e(A.aosRub(fc, val))}</span><div class="ev fgrid">${f('Evidencia', 'e_' + fc.k, cur.ev || '', { type: 'cat', options: M.cfg.cat.aosSources, empty: '— Fuente —' })}<label class="field"><span class="sr">Fecha</span><input type="date" name="d_${fc.k}" value="${e(cur.date || M.today)}" max="${M.today}"></label></div></div>`; }).join('')}</div>
      <div style="display:flex;gap:8px;align-items:center;margin-top:12px;flex-wrap:wrap"><button class="btn pri" type="submit">Guardar evaluación</button><span class="small muted">Pesos: ${e(M.cfg.aosVersion)}</span></div></form>
      <div class="grid" style="align-content:start"><div class="card"><div class="card-h"><h3>Radar</h3><span id="aosLive">${U.aos(v.aos)}</span></div><div id="aosRadar">${CH.fig('aosradar', CH.radar(A.AOS_FACTORS.map(fc => ({ name: fc.name.split(' ')[0], v: sc[fc.k] ? sc[fc.k].v : null }))), 'h300', 'Radar AOS')}</div><p class="small muted" id="aosCov">${v.aos.score === null ? 'Sin evaluación.' : v.aos.complete ? `Categoría ${v.aos.category}: ${e(C.AOS_ACTION[v.aos.category])}.` : `Provisional · cobertura ${Math.round(v.aos.coverage * 100)}% de los pesos. Sin categoría definitiva.`}</p></div>
      <div class="card"><div class="card-h"><h3>${I('bulb')}Brechas y acción sugerida</h3></div>${gaps.length ? `<div class="miss">${gaps.map(g => `<div style="color:var(--ink2)">${I('arrow')}<span><b>${e(g.name)}</b> (${g.v === null ? 'N/D' : g.v}): ${e(g.action)}</span></div>`).join('')}</div><p class="tiny muted" style="margin-top:8px">Una sugerencia no cambia la calificación hasta capturar evidencia.</p>` : '<p class="small muted">Sin brechas relevantes.</p>'}</div>
      <div class="card"><div class="card-h"><h3>Historial de evaluaciones</h3></div>${hist.length ? hist.map(h => { const r = C.aos(h.scores, h.weights || M.cfg.aosWeights); return `<div class="small" style="padding:5px 0;border-bottom:1px solid var(--line)">${e(A.fmtDateTime(h.assessed_at))} · ${U.aos(r)} · cobertura ${Math.round(r.coverage * 100)}% · ${e(h.weights_version || '')} · ${e(h.actor || '')}</div>`; }).join('') : '<p class="small muted">Aún no hay evaluaciones.</p>'}</div></div></div>`;
  },
  experiencia(o, M) {
    const fb = M.cxByOpp[o.id] || []; const fr = M.frictions.filter(x => x.opportunity_id === o.id);
    const cm = o.cx_moments || {};
    return `<div class="grid g2"><div class="card"><div class="card-h"><h2>${I('star')}Momentos de verdad</h2></div><p class="small muted" style="margin-bottom:10px">La experiencia del comprador no depende de que compre.</p><div class="checklist">${A.CX_MOMENTS.map(m => `<div><button class="mx ${cm[m.k] ? 'on' : ''}" data-act="cxMoment" data-opp="${e(o.id)}" data-k="${m.k}" aria-pressed="${!!cm[m.k]}" aria-label="${e(m.name)}">${cm[m.k] ? I('check') : ''}</button><span>${e(m.name)} <span class="muted small">· ${m.stage === 'won' ? 'handoff' : A.stageById(m.stage).short}</span></span></div>`).join('')}</div></div>
      <div class="grid" style="align-content:start"><div class="card"><div class="card-h"><h3>Encuestas</h3><button class="btn sm" data-act="cxSurvey" data-opp="${e(o.id)}" data-moment="${o.stage === 'lost' ? 'cierre_perdido' : o.stage === 'won' ? 'cierre_ganado' : 'propuesta'}">${I('plus')}Registrar</button></div>
        ${fb.length ? fb.map(x => { const vals = A.CX_ATTRS.map(a => x[a.k]).filter(v => v); return `<div class="li"><div class="bd"><b>${e(x.moment.replace('_', ' '))}</b><span class="small muted">Invitada ${e(A.fmtDate(x.invited_at))} · ${x.responded_at ? 'respondida ' + e(A.fmtDate(x.responded_at)) : 'sin respuesta (N/D)'}</span>${vals.length ? `<span class="small">${A.CX_ATTRS.map(a => `${a.short}: ${x[a.k] || 'N/D'}`).join(' · ')}</span>` : ''}${x.comment ? `<span class="small">«${e(x.comment)}»</span>` : ''}</div><button class="btn sm ghost icon" data-act="cxSurvey" data-id="${e(x.id)}" aria-label="Editar">${I('edit')}</button></div>`; }).join('') : '<p class="small muted">Sin encuestas. Se piden al cierre (ganado o perdido) y tras una propuesta significativa, de forma voluntaria.</p>'}</div>
      <div class="card"><div class="card-h"><h3>Fricciones y recuperación</h3><button class="btn sm" data-act="friction" data-opp="${e(o.id)}">${I('plus')}Registrar</button></div>${fr.length ? fr.map(x => `<div class="li"><div class="bd"><b>${e(x.kind)}</b><span class="small">${e(x.text || '')}</span><span class="small muted">${e(A.fmtDate(x.date))}${x.resolved ? ' · recuperada: ' + e(x.recovery) : ''}</span></div>${x.resolved ? `<span class="chip ok">${I('checkc')}Resuelta</span>` : `<button class="btn sm" data-act="resolveFriction" data-id="${e(x.id)}">Resolver</button>`}</div>`).join('') : '<p class="small muted">Sin fricciones registradas.</p>'}</div></div></div>`;
  },
  cierre(o, M) {
    const ct = M.contractByOpp[o.id];
    if (ct) {
      const md = A.ops.handoffMarkdown(ct);
      return `<div class="card"><div class="card-h"><h2>${I('handshake')}Handoff único</h2><span class="chip ok">${I('checkc')}${e(ct.handoff_status || 'generado')}</span></div>
        <dl class="kv"><dt>Contratación</dt><dd>${e(A.fmtDate(ct.contracted_at))}</dd><dt>Aceptación</dt><dd>${e(ct.acceptance_doc)}</dd><dt>Neto atribuible</dt><dd>${A.fmtMoney(ct.value_net)} MXN sin IVA</dd>${ct.value_total ? `<dt>Valor total</dt><dd>${A.fmtMoney(ct.value_total)} (incluye parte del socio; no es ingreso propio)</dd>` : ''}<dt>ID de handoff</dt><dd class="small">${e(ct.id)}</dd></dl>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn pri" data-act="copyHandoff" data-id="${e(ct.id)}">${I('copy')}Copiar resumen</button><button class="btn" data-act="dlHandoff" data-id="${e(ct.id)}" data-fmt="md">${I('download')}Markdown</button><button class="btn" data-act="dlHandoff" data-id="${e(ct.id)}" data-fmt="json">${I('download')}JSON para proyectos</button><button class="btn" data-act="newOpp" data-account="${e(o.account_id)}" data-contract="${e(ct.id)}">${I('repeat')}Nueva oportunidad de expansión</button></div>
        <p class="small muted" style="margin-top:10px">El gestor de proyectos todavía no existe: este handoff se exporta, no se afirma que se creó un proyecto. Ganado no es cobrado: facturación y cobranza viven en Finanzas. Repetir el cierre no crea un segundo contrato.</p>
        <pre class="code">${e(md)}</pre></div>`;
    }
    if (o.stage === 'lost') return `<div class="card"><div class="card-h"><h2>${I('xc')}Cerrada como perdida</h2></div><dl class="kv"><dt>Fecha</dt><dd>${o.closed_at_unknown ? 'Desconocida (histórico)' : e(A.fmtDate(o.closed_at))}</dd><dt>Motivo</dt><dd>${e(o.loss_reason || 'Sin motivo registrado en origen')}</dd><dt>Aprendizaje</dt><dd>${e(o.loss_learning || '—')}</dd><dt>Permiso para continuar</dt><dd>${e(o.keep_contact || '—')}</dd></dl><div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn" data-act="newOpp" data-account="${e(o.account_id)}">${I('plus')}Nueva oportunidad para la cuenta</button><button class="btn" data-act="cxSurvey" data-opp="${e(o.id)}" data-moment="cierre_perdido">Registrar encuesta</button></div></div>`;
    return `<div class="card"><div class="card-h"><h2>${I('handshake')}Formalización</h2></div>
      <p class="small">Ganado requiere aceptación documentada (contrato, orden de compra u otra aceptación según la política). Un sí verbal se registra como evidencia para 07, no como ganado.</p>
      <dl class="kv sec"><dt>Evidencia de aceptación</dt><dd>${e(o.acceptance_evidence || 'Aún no registrada')}</dd><dt>Propuestas</dt><dd>${(M.propsByOpp[o.id] || []).length}</dd></dl>
      <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">${C.isOpen(o) ? `<button class="btn acc" data-act="win" data-id="${e(o.id)}">${I('handshake')}Cerrar ganada</button><button class="btn" data-act="lose" data-id="${e(o.id)}">Cerrar perdida</button>` : ''}</div></div>`;
  },
  historial(o, M) {
    const hs = (M.histByOpp[o.id] || []).slice().sort((a, b) => (b.at || '').localeCompare(a.at || '') || (b.created_at || '').localeCompare(a.created_at || ''));
    const audit = Object.values(A.S.data.audit || {}).flatMap(b => b.events || []).filter(x => x.record === o.id).slice(-30).reverse();
    return `<div class="card"><div class="card-h"><h2>${I('clock')}Historial de etapas (inmutable)</h2></div>${hs.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>Fecha</th><th>De</th><th>A</th><th>Tipo</th><th>Evidencia o motivo</th><th>Omitidas</th><th>Actor</th></tr></thead><tbody>${hs.map(h => `<tr><td class="nowrap">${e(A.fmtDate(h.at))}</td><td>${h.from_stage ? e((A.stageById(h.from_stage) || {}).short || h.from_stage) : '—'}</td><td>${e((A.stageById(h.to_stage) || {}).short || h.to_stage)}</td><td>${e(h.kind)}</td><td class="small">${e(h.evidence || '')}${h.reason ? `<br><span class="muted">Motivo: ${e(h.reason)}</span>` : ''}</td><td class="small">${(h.skipped || []).map(x => A.stageById(x).n).join(', ') || '—'}</td><td class="small">${e(h.actor || '')}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Sin historial.</p>'}</div>
      <div class="card sec"><div class="card-h"><h3>Auditoría de cambios</h3><span class="small muted">qué campos cambiaron, quién y cuándo</span></div>${audit.length ? audit.map(x => `<div class="small" style="padding:4px 0;border-bottom:1px solid var(--line)">${e(A.fmtDateTime(x.at))} · ${e(x.actor)} · ${e(x.action)}${x.fields ? ': ' + e(x.fields.slice(0, 8).join(', ')) : ''}${x.why ? ' · ' + e(x.why) : ''}</div>`).join('') : '<p class="small muted">Sin eventos en el registro de auditoría de este entorno.</p>'}</div>`;
  },
};
A.bindAOS = function (oppId) {
  const form = document.getElementById('aosForm'); if (!form) return;
  form.addEventListener('change', () => {
    const v = U.vals(form); const sc = {};
    for (const fc of A.AOS_FACTORS) { const x = v['s_' + fc.k]; sc[fc.k] = { v: x === '' || x === null ? null : +x }; }
    const r = C.aos(sc, A.S.cfg.aosWeights);
    for (const fc of A.AOS_FACTORS) { const el = form.querySelector(`[data-lv=${fc.k}]`); if (el) el.textContent = A.aosRub(fc, sc[fc.k].v); }
    document.getElementById('aosLive').innerHTML = U.aos(r);
    document.getElementById('aosCov').textContent = r.score === null ? 'Sin evaluación.' : r.complete ? `Vista previa: categoría ${r.category}. Guarda para registrar.` : `Vista previa provisional · cobertura ${Math.round(r.coverage * 100)}%. Guarda para registrar.`;
    A.ch.reg.aosradar = CH.radar(A.AOS_FACTORS.map(fc => ({ name: fc.name.split(' ')[0], v: sc[fc.k].v })));
    const svg = document.querySelector('[data-fig=aosradar] svg'); if (svg) svg.innerHTML = A.ch.reg.aosradar(svg.clientWidth, svg.clientHeight);
  });
};
A.act.copyHandoff = d => U.copy(A.ops.handoffMarkdown(A.S.get('contracts', d.id)));
A.act.dlHandoff = d => { const c = A.S.get('contracts', d.id); if (d.fmt === 'json') U.download(`handoff-${c.opportunity_id}.json`, JSON.stringify({ schema: 'arewa-crm-handoff-v1', contract_id: c.id, opportunity_id: c.opportunity_id, account_id: c.account_id, contracted_at: c.contracted_at, value_net: c.value_net, value_total: c.value_total, acceptance_doc: c.acceptance_doc, payload: c.payload }, null, 2), 'application/json'); else U.download(`handoff-${c.opportunity_id}.md`, A.ops.handoffMarkdown(c), 'text/markdown'); };
A.act.confirmLegacyValue = d => { const o = A.S.get('opportunities', d.id); A.S.patch('opportunities', d.id, { value_net: o.legacy_amount, value_confirmed_at: A.today() }, 'confirmar valor histórico como neto atribuible'); U.toast('Valor confirmado; ya cuenta en el forecast'); };
})();
