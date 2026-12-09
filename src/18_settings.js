/* Arewá CRM · Ajustes, importación, exportación y pruebas */
(function () {
const A = globalThis.A;
const e = A.esc, U = A.ui, I = U.i, f = U.f;
const TABS = [['general', 'General'], ['etapas', 'Etapas y probabilidades'], ['aos', 'Pesos AOS'], ['cadencias', 'Cadencias y umbrales'], ['catalogos', 'Catálogos de captura'], ['finanzas', 'Finanzas y productos'], ['diccionarios', 'Diccionarios'], ['metas', 'Metas comerciales'], ['tarifario', 'Tarifario'], ['importar', 'Importar'], ['exportar', 'Exportar y respaldo'], ['pruebas', 'Pruebas'], ['acerca', 'Funciones y pendientes']];
const saveCfg = (ch, why) => { const cur = A.S.data.config.main ? A.clone(A.S.data.config.main) : A.clone(A.DEFAULT_CONFIG); A.S.put('config', Object.assign(cur, ch, { id: 'main' }), why); };

A.V.ajustes = function (M) {
  const tab = U.pref.get('setTab', 'general');
  return `<div class="head"><div class="t"><h1>Ajustes</h1><p class="anchor">Los parámetros no calibrados son configurables y versionados.</p></div></div>
  <div class="tabs" role="tablist">${TABS.map(([k, n]) => `<button role="tab" aria-selected="${tab === k}" data-act="setTab" data-k="${k}">${n}</button>`).join('')}</div>${(A.settings[tab] || A.settings.general)(M)}`;
};
A.act.setTab = d => { U.pref.set('setTab', d.k); A.render(); };

A.settings = {
  general(M) {
    const c = M.cfg;
    return `<div class="grid g2"><form class="card" data-form="cfgGeneral"><div class="errs" hidden></div><div class="card-h"><h2>Operación</h2></div><div class="fgrid">
      ${f('Usuario que registra (actor)', 'actor', A.S.actor, { hint: 'Queda en historial y auditoría.' })}${f('Responsables disponibles', 'owners', c.owners.join(', '), { hint: 'Separados por coma. El fundador puede tener varios roles.' })}
      ${f('Inicio de horario hábil', 'bh_start', c.businessHours.start, { type: 'number', min: 0, max: 23 })}${f('Fin de horario hábil', 'bh_end', c.businessHours.end, { type: 'number', min: 1, max: 24 })}
      ${f('Tasa de IVA', 'ivaRate', c.ivaRate, { type: 'number', step: '0.01', min: 0, max: 1, hint: 'Solo para mostrar IVA separado en propuestas.' })}${f('Monto relevante para prioridad (MXN)', 'bigValue', c.bigValue, { type: 'number', step: '1000', hint: '$100,000 netos es referencia de inversión deseada, no mínimo.' })}
      ${f('Recordatorios de cumpleaños', 'birthdays', !!c.birthdays, { type: 'check', text: 'Mostrar cumpleaños registrados en la agenda (nunca se envían felicitaciones automáticas)' })}
    </div><button class="btn pri" style="margin-top:12px">Guardar</button></form>
    <div class="card"><div class="card-h"><h2>Entorno y almacenamiento</h2></div><dl class="kv"><dt>Entorno</dt><dd>${A.S.env === 'demo' ? 'DEMO (ficticio)' : 'REAL'}</dd><dt>Almacenamiento</dt><dd>${e(A.S.adapter.label)}</dd><dt>Registros</dt><dd>${A.COLLS.filter(x => x !== 'audit' && x !== 'config').map(x => `${x}: ${Object.keys(A.S.data[x] || {}).length}`).join(' · ')}</dd></dl>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn" data-act="envMenu">${I('db')}Cambiar entorno</button>${A.S.env === 'demo' ? `<button class="btn" data-act="resetDemo">${I('refresh')}Restablecer DEMO</button>` : ''}</div>
      <p class="small muted" style="margin-top:10px">DEMO y REAL son bases separadas: la DEMO vive en este navegador y nunca se escribe en la base real. Los datos reales viven en la base privada de este artifact (o en local si no está disponible) y se exportan cuando quieras.</p></div></div>`;
  },
  etapas(M) {
    const c = M.cfg;
    return `<form class="card" data-form="cfgProbs"><div class="errs" hidden></div><div class="card-h"><h2>Probabilidades por etapa</h2><span class="small muted">versión vigente: ${e(c.stageVersion)}</span></div>
      <p class="small muted" style="margin-bottom:10px">Son hipótesis iniciales, no tasas históricas. Recalíbralas con muestra suficiente; el cambio crea una versión nueva y no reescribe evaluaciones pasadas.</p>
      <div class="scroll"><table class="tbl"><thead><tr><th>Etapa</th><th>Entrada</th><th>Evidencia de salida</th><th class="r">Probabilidad</th></tr></thead><tbody>${A.STAGES.map(s => `<tr><td><b>${s.n} ${e(s.name)}</b></td><td class="small">${e(s.entry)}</td><td class="small">${e(s.exit)}</td><td class="r"><input type="number" name="p_${s.id}" value="${c.probs[s.id]}" min="0" max="1" step="0.01" style="width:90px;min-height:36px;border:1px solid var(--line2);border-radius:8px;padding:4px 8px"></td></tr>`).join('')}</tbody></table></div>
      <div class="fgrid sec">${f('Nombre de la nueva versión', 'version', '', { req: true, ph: 'p. ej. prob-v2 calibrada T1 2027' })}${f('Motivo', 'why', '', { req: true })}</div><button class="btn pri" style="margin-top:12px">Guardar nueva versión</button>
      ${(c.probHistory || []).length ? `<div class="sec"><span class="lbl">Versiones anteriores</span>${c.probHistory.map(h => `<p class="small">${e(h.version)} · ${e(A.fmtDate(h.until))} · ${A.STAGES.map(s => s.n + ' ' + Math.round(h.probs[s.id] * 100) + '%').join(' · ')}</p>`).join('')}</div>` : ''}</form>`;
  },
  aos(M) {
    const c = M.cfg;
    return `<form class="card" data-form="cfgAos"><div class="errs" hidden></div><div class="card-h"><h2>Pesos del Arewá Opportunity Score</h2><span class="small muted">vigente: ${e(c.aosVersion)}</span></div>
      <p class="small muted" style="margin-bottom:10px">Deben sumar 100. Cada evaluación guarda los pesos con los que se calculó; cambiar pesos no altera evaluaciones previas.</p>
      <div class="fgrid">${A.AOS_FACTORS.map(fc => f(fc.name, 'w_' + fc.k, c.aosWeights[fc.k], { type: 'number', min: 0, max: 100 })).join('')}${f('Nombre de la versión', 'version', '', { req: true })}</div><button class="btn pri" style="margin-top:12px">Guardar versión de pesos</button></form>
    <form class="card sec" data-form="cfgGates"><div class="errs" hidden></div><div class="card-h"><h2>Calificación requerida por etapa</h2></div><p class="small muted" style="margin-bottom:10px">Factores que no pueden quedar en N/D para crear una oportunidad (01) o para avanzar a cada etapa. Retroceder no exige calificación. Un AOS D no bloquea: se desprioriza, no se descarta solo.</p>
      <div class="scroll"><table class="tbl matrix"><thead><tr><th>Etapa</th>${A.AOS_FACTORS.map(fc => `<th>${e(fc.name.split(' ')[0])}</th>`).join('')}</tr></thead><tbody>${A.STAGES.map(st => `<tr><td><b>${st.n} ${e(st.short)}</b>${st.id === 's01' ? '<br><span class="tiny muted">al crear o convertir</span>' : ''}</td>${A.AOS_FACTORS.map(fc => `<td><input type="checkbox" name="g_${st.id}_${fc.k}" ${(c.aosGates[st.id] || []).includes(fc.k) ? 'checked' : ''} aria-label="${e(st.short + ': ' + fc.name)}"></td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <button class="btn pri" style="margin-top:12px">Guardar requisitos</button></form>`;
  },
  cadencias(M) {
    const c = M.cfg;
    return `<form class="card" data-form="cfgCad"><div class="errs" hidden></div><div class="card-h"><h2>Cadencias, umbrales y VFS</h2><span class="small muted">propuestas, no políticas aprobadas</span></div><div class="fgrid">
      ${f('Meta Ads: primera respuesta (h hábiles)', 'metaAdsHours', c.cadence.metaAdsHours, { type: 'number', min: 0, step: '0.5' })}${f('Directo o referido (días hábiles)', 'directBizDays', c.cadence.directBizDays, { type: 'number', min: 0 })}
      ${f('Seguimiento de propuesta: mínimo (días hábiles)', 'proposalMin', c.cadence.proposalMin, { type: 'number', min: 0 })}${f('Seguimiento de propuesta: máximo', 'proposalMax', c.cadence.proposalMax, { type: 'number', min: 0 })}
      ${f('Alerta sin actividad significativa (días)', 'stallDays', c.cadence.stallDays, { type: 'number', min: 1 })}${f('Estancada: días en la misma etapa', 'stageStallDays', c.cadence.stageStallDays || 30, { type: 'number', min: 1 })}
      ${f('Encuesta: recordar tras (días)', 'cxRemind', c.cxInvite.remindDays, { type: 'number', min: 1 })}${f('Encuesta: el link vence en (días)', 'cxExpiry', c.cxInvite.expiryDays, { type: 'number', min: 1, max: 30 })}
      ${f('Mensaje de la encuesta', 'cxMsg', c.cxInvite.msg, { type: 'textarea', full: true, hint: 'Usa {nombre}, {proyecto} y {link}; se reemplazan al enviar.' })}
      ${f('Performance: mensaje para el grupo', 'pfGroupMsg', c.perfMsg.group, { type: 'textarea', full: true, hint: 'Usa {proyecto} y {link}. La evaluación del grupo es anónima.' })}
      ${f('Performance: mensaje para el líder', 'pfLeaderMsg', c.perfMsg.leader, { type: 'textarea', full: true, hint: 'Usa {nombre}, {proyecto} y {link}.' })}${f('Muestra mínima para radar CX', 'cxMinN', c.cxMinN, { type: 'number', min: 1 })}
      ${f('9-box: AOS bajo <', 'aosLow', c.nine.aosLow, { type: 'number' })}${f('9-box: AOS alto ≥', 'aosHigh', c.nine.aosHigh, { type: 'number' })}
      ${f('9-box: prob. baja <', 'pLow', c.nine.pLow, { type: 'number', step: '0.01' })}${f('9-box: prob. alta ≥', 'pHigh', c.nine.pHigh, { type: 'number', step: '0.01' })}
      ${f('VFS · pertinencia', 'vp', c.vfsWeights.pertinence, { type: 'number' })}${f('VFS · cumplimiento', 'vc', c.vfsWeights.compliance, { type: 'number' })}${f('VFS · claridad', 'vl', c.vfsWeights.clarity, { type: 'number' })}${f('VFS · evidencia', 've', c.vfsWeights.evidence, { type: 'number' })}
      ${f('Ventana VFS (días)', 'vfsWindow', c.vfsWindow, { type: 'number', min: 7 })}${f('Versión VFS', 'vfsVersion', c.vfsVersion)}
    </div><button class="btn pri" style="margin-top:12px">Guardar</button></form>`;
  },
  catalogos(M) {
    const K = M.cfg.cat, since = A.addDays(M.today, -30);
    const recent = xs => xs.filter(x => (x.created_at || '').slice(0, 10) >= since);
    const share = (vals) => { const xs = vals.filter(Boolean); return { n: xs.length, otro: xs.filter(v => /^Otro\b/.test(v)).length }; };
    const use = {
      actTypes: share(recent(M.acts).map(a => (a.summary || '').split(' · ')[0])),
      nextSteps: share(recent(M.opps).map(o => o.next_step)),
      objections: share(recent(M.acts).map(a => a.objection)),
      evidenceTypes: share(recent(M.hist).map(h => (h.evidence || '').split(' · ')[0])),
    };
    const ta = (k, label) => { const u = use[k]; const pct = u && u.n ? u.otro / u.n : null; return f(label, 'c_' + k, (K[k] || []).join('\n'), { type: 'textarea', hint: `Una opción por línea (ideal ≤ 8).${u ? ` «Otro» en 30 días: ${u.n ? A.fmtPct(pct) + ' de ' + u.n : 'sin datos'}${pct !== null && pct > 0.15 ? ' · <b style="color:var(--warn-ink)">falta una opción</b>' : ''}` : ''}` }); };
    return `<form class="card" data-form="cfgCat"><div class="errs" hidden></div><div class="card-h"><h2>Catálogos de captura</h2></div><p class="small muted" style="margin-bottom:10px">Seleccionar primero, escribir solo si hace falta. Si «Otro» pasa de 15% en un mes, falta una opción en la lista. Los registros guardados conservan su texto aunque cambies la lista.</p><div class="fgrid">
      ${ta('actTypes', 'Tipos de actividad')}${ta('nextSteps', 'Siguientes pasos')}${ta('evidenceTypes', 'Evidencia del comprador')}${ta('objections', 'Objeciones')}
      ${ta('acceptTypes', 'Aceptación documentada')}${ta('payTerms', 'Formas de pago')}${ta('clauses', 'Cláusulas de propuesta')}${ta('impacts', 'Impacto en el negocio')}
      ${ta('results', 'Resultado deseado')}${ta('aosSources', 'Fuentes de calificación AOS')}${ta('waitReasons', 'Motivos de espera')}${ta('leadReplies', 'Primera respuesta a leads')}${ta('recoveries', 'Recuperación de servicio')}
      ${f('Necesidades · Arewá corporativo', 'n_arewa', K.needs.arewa.join('\n'), { type: 'textarea' })}${f('Necesidades · CORE', 'n_core', K.needs.core.join('\n'), { type: 'textarea' })}
    </div><button class="btn pri" style="margin-top:12px">Guardar catálogos</button></form>`;
  },
  finanzas(M) {
    const c = M.cfg.fin;
    return `<div class="grid g2"><form class="card" data-form="cfgFin"><div class="errs" hidden></div><div class="card-h"><h2>Parámetros de Finanzas</h2></div><div class="fgrid">
      ${f('Compensación fija mensual', 'fixedPay', c.fixedPay, { type: 'number', step: '100' })}${f('Meta de variable mensual', 'variableTarget', c.variableTarget, { type: 'number', step: '100' })}
      ${f('Presupuesto de estructura mensual', 'structureBudget', c.structureBudget, { type: 'number', step: '10' })}${f('Colchón antes de pagar variable (meses)', 'cushionMonths', c.cushionMonths, { type: 'number', step: '0.5', min: 0 })}
      ${f('Días de crédito por defecto', 'creditDaysDefault', c.creditDaysDefault, { type: 'number', min: 0 })}${f('Alerta «sin facturar» después de (días)', 'unbilledAlertDays', c.unbilledAlertDays, { type: 'number', min: 0 })}
      ${f('Margen objetivo para cotizar', 'quoteMargin', c.quoteMargin, { type: 'number', step: '0.05', min: 0, max: 0.95, hint: 'Sobre precio. Inicial, no calibrado.' })}${f('Tu RFC (emisor)', 'rfc', c.rfc, { type: 'short', maxlength: 13, hint: 'Sirve para detectar si subes una factura de proveedor por error.' })}
      ${f('Categorías de estructura', 'expenseCats', c.expenseCats.join('\n'), { type: 'textarea', full: true })}${f('Categorías de costo de proyecto', 'directCats', c.directCats.join('\n'), { type: 'textarea', full: true })}
    </div><p class="small muted" style="margin-top:8px">RESICO, IVA y retenciones: el sistema lee los montos del XML; no fija tasas de impuestos. Confirma criterios con tu contadora.</p><button class="btn pri" style="margin-top:12px">Guardar</button></form>
    <form class="card" data-form="cfgProducts"><div class="errs" hidden></div><div class="card-h"><h2>Catálogo de productos</h2></div><p class="small muted" style="margin-bottom:8px">Una línea por producto: <code>Nombre | arewa o core | precio neto sin IVA (vacío = cotización) | unidad</code>. Agrega <code>| inactivo</code> para ocultarlo al vender.</p>
      ${f('Productos', 'products', M.cfg.products.map(p => [p.name, p.line, p.price ?? '', p.unit || ''].join(' | ') + (p.inactive ? ' | inactivo' : '')).join('\n'), { type: 'textarea' })}
      <button class="btn pri" style="margin-top:12px">Guardar productos</button></form></div>`;
  },
  diccionarios(M) {
    const d = M.cfg.dict;
    const ta = (k, label) => f(label, 'd_' + k, (d[k] || []).join('\n'), { type: 'textarea', hint: 'Uno por línea.' });
    return `<form class="card" data-form="cfgDict"><div class="errs" hidden></div><div class="card-h"><h2>Diccionarios</h2></div><p class="small muted" style="margin-bottom:10px">Los nombres históricos no se borran de los registros: si renombras un valor, los registros conservan su texto original.</p><div class="fgrid">
      ${ta('sectors', 'Sectores')}${ta('prioritySectors', 'Sectores prioritarios')}${ta('programs', 'Programas vigentes')}${ta('legacyPrograms', 'Programas históricos (no vigentes)')}${ta('channels', 'Canales de adquisición')}${ta('lossReasons', 'Motivos de pérdida')}${ta('pauseReasons', 'Motivos de pausa')}${ta('discardReasons', 'Motivos de descalificación')}${ta('formats', 'Formatos')}${ta('economicModels', 'Modelos económicos')}${ta('relation', 'Estados de relación')}${ta('frictionKinds', 'Tipos de fricción')}
      ${Object.keys(d.triggers).map(k => f('Detonantes · ' + k, 't_' + k, d.triggers[k].join('\n'), { type: 'textarea' })).join('')}
    </div><button class="btn pri" style="margin-top:12px">Guardar diccionarios</button></form>`;
  },
  metas(M) {
    const t = M.today, months = Array.from({ length: 15 }, (_, i) => A.monthKey(A.addMonths(A.monthStart(t), i - 3)));
    const cur = k => M.targets.filter(x => x.period === k).sort((a, b) => (b.version || 0) - (a.version || 0))[0];
    return `<form class="card" data-form="targets"><div class="errs" hidden></div><div class="card-h"><h2>Metas comerciales netas (MXN, sin IVA)</h2></div><p class="small muted" style="margin-bottom:10px">Contratación neta atribuible por mes. Sin meta registrada, la cobertura es N/D. ${A.S.env === 'demo' ? 'En DEMO las metas son ficticias.' : 'Registra solo metas aprobadas.'} Cambiar una meta crea una versión nueva.</p>
      <div class="scroll"><table class="tbl"><thead><tr><th>Mes</th><th class="r">Meta vigente</th><th class="r">Nueva meta</th><th>Versión</th></tr></thead><tbody>${months.map(k => { const x = cur(k); return `<tr><td>${e(A.MESES_L[+k.slice(5, 7) - 1])} ${k.slice(0, 4)}${k === A.monthKey(t) ? ' <span class="chip sel">actual</span>' : ''}</td><td class="r">${x ? A.fmtMoney(x.target_net) : '<span class="nd">N/D</span>'}</td><td class="r"><input type="number" name="t_${k}" min="0" step="1000" style="width:130px;min-height:36px;border:1px solid var(--line2);border-radius:8px;padding:4px 8px" placeholder="sin cambio"></td><td class="small muted">${x ? 'v' + (x.version || 1) + (x.note ? ' · ' + e(x.note) : '') : '—'}</td></tr>`; }).join('')}</tbody></table></div><button class="btn pri" style="margin-top:12px">Guardar metas</button></form>`;
  },
  tarifario(M) {
    const c = M.cfg;
    return `<div class="card"><div class="card-h"><h2>Tarifario interno</h2><span class="small muted">${e(c.tariffVersion)}</span></div><p class="small muted" style="margin-bottom:10px">Costo interno por hora, no precio al cliente. Se usa solo si una propuesta incluye horas estimadas. Costos externos, viáticos, materiales y supervisión van aparte. No se asigna coaching ni consulting autónomo a Jr.</p>
      <table class="tbl"><thead><tr><th>Actividad</th><th class="r">Coach Senior</th><th class="r">Facilitador Jr.</th></tr></thead><tbody>${c.tariff.map(t => `<tr><td>${e(t.a)}</td><td class="r">${A.fmtMoney(t.senior)}</td><td class="r">${t.jr === null ? '<span class="nd">No aplica</span>' : A.fmtMoney(t.jr)}</td></tr>`).join('')}</tbody></table></div>`;
  },
  importar(M) {
    const st = A.impState;
    const batches = M.batches.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    let prev = '';
    if (st && st.error) prev = `<div class="banner bad">${I('alert')}<div>${e(st.error)}</div></div>`;
    else if (st) {
      const cnt = a => st.rows.filter(r => (st.dec[r.rowNumber] || {}).action === a || (!(st.dec[r.rowNumber] || {}).action && r.action === a)).length;
      prev = `<div class="card sec" id="impPrev"><div class="card-h"><h2>Vista previa · ${e(st.info ? st.info.name : A.imp.PROFILES[st.profile].name)}</h2><span class="small muted">${st.rows.length} filas · importar ${cnt('importar')} · revisar ${cnt('revisar')} · excluir ${cnt('excluir')}${st.batch.rows_already ? ' · ' + st.batch.rows_already + ' ya importadas' : ''}</span></div>
        <p class="small muted" style="margin-bottom:10px">Origen → valor original → transformación propuesta → destino → acción. Nada se escribe hasta confirmar. Las filas «revisar» quedan en la cola de excepciones si no cambias su acción.</p>
        ${A.impSummary(st)}
        <div class="filters"><button class="btn sm" data-act="impBulk" data-a="importar">Marcar «revisar» como importar</button>${st.profile === 'crm_finanzas' ? `<label class="small"><input type="checkbox" data-act="impBulkValue" ${st.allValue ? 'checked' : ''}> Confirmo que «Valor Estimado» es neto atribuible a Arewá en MXN (para las filas activas)</label>` : ''}</div>
        <div class="scroll"><table class="tbl stack"><thead><tr><th>Fila</th><th>Original</th><th>Propuesta</th><th>Observaciones</th><th>Acción</th></tr></thead><tbody>${st.rows.map(r => { const d = st.dec[r.rowNumber] || {}; const act = d.action || r.action; return `<tr><td>${r.rowNumber}</td><td class="small">${e(Object.entries(r.raw).filter(([k, v]) => v !== '').slice(0, 7).map(([k, v]) => k + ': ' + v).join(' · '))}</td><td class="small">${r.already ? 'Ya importada' : `${r.entity === 'venta' ? A.impVentaTxt(st, r) : r.entity === 'presupuesto' ? `Presupuesto de estructura · ${e(A.fmtMoney(r.item.monto, { cents: true }))}` : e(r.entity === 'opp' ? 'Oportunidad' : r.entity === 'lead' ? 'Lead' : r.entity === 'contacto' ? 'Cuenta y contacto' : 'Revisión')}${r.stage ? ' · ' + e((A.stageById(r.stage) || {}).name || r.stage) : ''}${r.status && r.entity === 'opp' ? ' · ' + e(r.status) : ''}${r.accountMatch ? `<br>Cuenta: ${e(r.accountMatch.name)} (${e(r.accountMatch.level)})` : r.company ? '<br>Cuenta nueva: ' + e(r.company) : ''}`}
          ${st.profile === 'crm_finanzas' && !r.already ? `<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px"><select data-imp="${r.rowNumber}" data-k="entity" aria-label="Destino"><option value="">${e(r.entity)}</option><option value="opp">oportunidad</option><option value="lead">lead</option></select><select data-imp="${r.rowNumber}" data-k="stage" aria-label="Etapa"><option value="">${e(r.stage || 'sin etapa')}</option>${A.STAGES.map(s => `<option value="${s.id}" ${d.stage === s.id ? 'selected' : ''}>${s.n} ${e(s.short)}</option>`).join('')}<option value="lost" ${d.stage === 'lost' ? 'selected' : ''}>perdida</option></select>${r.legacy_amount !== null && r.legacy_amount !== undefined ? `<label class="tiny"><input type="checkbox" data-imp="${r.rowNumber}" data-k="value_confirmed" ${d.value_confirmed ? 'checked' : ''}> valor neto confirmado</label>` : ''}${r.accountMatch ? `<select data-imp="${r.rowNumber}" data-k="account" aria-label="Cuenta"><option value="">${r.accountMatch.level === 'probable' ? 'usar existente' : 'crear nueva'}</option><option value="existente" ${d.account === 'existente' ? 'selected' : ''}>usar existente</option><option value="nueva" ${d.account === 'nueva' ? 'selected' : ''}>crear nueva</option></select>` : ''}</div>` : ''}</td>
          <td class="small">${r.issues.map(x => `<div style="color:var(--warn-ink)">• ${e(x)}</div>`).join('')}${r.notes.map(x => `<div class="muted">• ${e(x)}</div>`).join('')}</td>
          <td>${r.already ? '<span class="chip">omitida</span>' : `<select data-imp="${r.rowNumber}" data-k="action" aria-label="Acción">${U.opt([{ k: 'importar', name: 'Importar' }, { k: 'revisar', name: 'Revisar después' }, { k: 'excluir', name: 'Excluir' }], act)}</select>`}</td></tr>`; }).join('')}</tbody></table></div>
        <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn pri" data-act="impCommit">${I('check')}Confirmar importación en ${A.S.env === 'demo' ? 'DEMO' : 'REAL'}</button><button class="btn" data-act="impCancel">Cancelar</button></div></div>`;
    }
    return `${A.impBookCard(M)}<div class="card"><div class="card-h"><h2>${I('upload')}Importar archivo (Excel o CSV)</h2></div>
      <p class="small"><b>Hoja Finanzas Arewá completa:</b> en Google Sheets usa <b>Archivo › Descargar › Microsoft Excel (.xlsx)</b> y súbela aquí. El sistema reconoce cada pestaña (INGRESOS, CRM, Contactos, PRESUPUESTO) y deja fuera las que no van al OS.</p>
      <p class="small" style="margin-top:6px">CSV sueltos también: pestaña <b>CRM</b> de Finanzas Arewá (Empresa, Nombre, Producto, Email, Teléfono, Valor Estimado, Calificación, Mes, Última Actividad, Etapa, Status, Último contacto, Fecha Próximo Paso, Notas, Responsable), <b>Base de Datos Contactos</b>, y <b>leads de Meta Ads</b> (campaign, adset, ad, utm, id).</p>
      <p class="small muted" style="margin-top:6px">Reglas: se conserva el archivo original, la fila y su huella; reimportar el mismo archivo no duplica; filas idénticas no se fusionan sin aprobación; «Calificación» no se convierte en AOS; «Mes» no es fecha de cierre; el valor histórico no entra al forecast hasta confirmar que es neto atribuible. Para la base real, prueba primero en DEMO.</p>
      <div class="fgrid sec"><label class="field"><span>Archivo (.xlsx o .csv)</span><input type="file" id="impFile" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label>${f('Nombre de la fuente', 'impSource', U.pref.get('impSource', 'Finanzas Arewá · CRM'), { hint: 'Identifica el origen para evitar duplicados al reimportar.' })}${f('Perfil', 'impProfile', '', { type: 'select', options: Object.entries(A.imp.PROFILES).map(([k, v]) => ({ k, name: v.name })), empty: 'Detectar automáticamente' })}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn pri" data-act="impPreview">${I('eye')}Previsualizar</button><button class="btn" data-act="impSample">${I('file')}Probar con CSV de muestra ficticio</button></div></div>
    ${prev}
    <div class="card sec"><div class="card-h"><h2>${I('db')}Lotes</h2></div>${batches.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>Fecha</th><th>Fuente</th><th>Estado</th><th>Resultado</th><th></th></tr></thead><tbody>${batches.map(b => `<tr><td>${e(A.fmtDateTime(b.created_at))}</td><td>${e(b.source_name)}<br><span class="tiny muted">${e(b.file_name || '')} · huella ${e((b.file_hash || '').slice(0, 8))}</span></td><td><span class="chip ${b.status === 'revertido' ? '' : 'ok'}">${e(b.status)}</span></td><td class="small">${b.report ? `importadas ${b.report.importados} · pendientes ${b.report.pendientes} · excluidas ${b.report.excluidos} · ya existentes ${b.report.ya}<br>cuentas ${b.report.cuentas} · contactos ${b.report.contactos} · oportunidades ${b.report.oportunidades} · leads ${b.report.leads}` : ''}</td><td><div style="display:flex;gap:4px;flex-wrap:wrap">${b.report && b.report.excepciones && b.report.excepciones.length ? `<button class="btn sm" data-act="impExc" data-id="${e(b.id)}">${I('download')}Excepciones</button>` : ''}${b.status !== 'revertido' ? `<button class="btn sm danger" data-act="impRollback" data-id="${e(b.id)}">Revertir</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div>` : '<p class="small muted">Sin lotes importados.</p>'}</div>`;
  },
  exportar(M) {
    return `<div class="grid g2"><div class="card"><div class="card-h"><h2>${I('download')}Exportar</h2></div><p class="small muted" style="margin-bottom:10px">Respaldo completo en JSON (reimportable sin duplicar) o CSV por entidad. Las notas privadas y cumpleaños se incluyen solo en el respaldo JSON.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" data-act="exportJSON">${I('download')}Respaldo JSON</button></div>
      <div class="fgrid sec"><label class="field"><span>CSV por entidad</span><select id="csvEnt">${U.opt(['accounts', 'contacts', 'leads', 'opportunities', 'activities', 'tasks', 'proposals', 'contracts', 'stage_history', 'cx_feedback', 'campaigns', 'ad_spend', 'targets'], 'opportunities')}</select></label></div><button class="btn" data-act="exportCSV" style="margin-top:10px">${I('download')}Descargar CSV</button></div>
    <div class="card"><div class="card-h"><h2>${I('upload')}Restaurar respaldo JSON</h2></div><p class="small muted" style="margin-bottom:10px">Combina por ID: un registro que ya existe se actualiza, no se duplica. Se aplica al entorno activo (${A.S.env === 'demo' ? 'DEMO' : 'REAL'}).</p><label class="field"><span>Archivo</span><input type="file" id="restoreFile" accept=".json,application/json"></label><button class="btn" data-act="restoreJSON" style="margin-top:10px">${I('upload')}Revisar y restaurar</button></div></div>`;
  },
  pruebas(M) {
    const r = A.testResults;
    return `<div class="card"><div class="card-h"><h2>${I('flask')}Pruebas automáticas</h2><button class="btn pri" data-act="runTests">${I('refresh')}Correr pruebas</button></div><p class="small muted" style="margin-bottom:10px">Se ejecutan en una base temporal en memoria: no tocan tus datos DEMO ni REALES.</p>
      ${r ? `<p><b>${r.filter(x => x.ok).length} de ${r.length} aprobadas</b></p><div class="list">${r.map(x => `<div class="li"><div class="ic">${I(x.ok ? 'checkc' : 'xc')}</div><div class="bd"><b>${e(x.name)}</b>${x.ok ? '' : `<span class="small" style="color:var(--bad-ink)">${e(x.err)}</span>`}</div><span class="chip ${x.ok ? 'ok' : 'bad'}">${x.ok ? 'Aprobada' : 'Falló'}</span></div>`).join('')}</div>` : '<p class="small">Aún no se han corrido en esta sesión.</p>'}</div>`;
  },
  acerca(M) {
    const real = ['Leads con deduplicación sugerida, SLA de primera respuesta y conversión única', 'Pipeline maestro 01–07 con Kanban, lista, arrastre validado y alternativa por teclado', 'Transiciones por evidencia: saltos y retrocesos con motivo, etapas omitidas, historial inmutable', 'Estado separado de etapa: activa, pausa/nurturing, ganada, perdida; esperas acordadas', 'AOS con evidencia por factor, N/D ≠ 0, score provisional con cobertura, radar e historial', 'Comité con nueve roles por oportunidad, roles relevantes y no aplicables, cobertura', 'Descubrimiento guiado, detonantes y clasificación de solución en cinco ejes', 'Propuestas versionadas con IVA separado y horas con tarifario versionado', 'Cierre ganado idempotente con handoff exportable; pérdida con motivo y aprendizaje', 'Agenda de valor: sugerencias deterministas, borradores editables, compromisos propios y del comprador', 'VFS experimental sin afectar probabilidades', 'Experiencia de compra: momentos de verdad, encuesta voluntaria, fricciones', 'Forecast 30/60/90, cobertura, simulación sin mutar registros, conversión por cohorte, Pareto, heatmaps', 'Meta Ads: campañas, gasto manual, CPL, costo calificado, CAC de pauta y ROAS con N/D', 'Importación CSV en staging con idempotencia, excepciones y reversión; exportación JSON/CSV', 'Persistencia real en la base del artifact; DEMO aislado en el navegador', 'Captura por catálogos (actividades, hitos, evidencia, objeciones, necesidades por línea) con «Otro» medido', 'Filtros compactos de selección múltiple y diseño para celular e impresión', 'Finanzas: facturas desde XML CFDI (PDF adjunto), complementos de pago, semáforo de cobranza y ventas sin factura', 'Cierre de mes con avance %, devengado, variable por tarifario, utilidad operativa ajustada y liquidez conciliada', 'Productos Arewá corporativo y CORE con etiqueta de línea; cotización estándar desde horas del tarifario', 'Calificación AOS con un hecho comprobable por número, sugerencias desde datos capturados y requisitos por etapa', 'Propuesta formal con vista previa viva y PDF descargable (horas por etapa del método, sin tarifas internas)', 'Bandeja de alertas según tu semana: entrega solo urgente, operación urgente + hoy, viernes revisión completa'];
    const pend = ['Conexión a Supabase (arewa-os-dev): requiere aprobar la migración SQL aditiva, crear tu usuario y activar el adaptador', 'Importación real de Finanzas Arewá: espera tu aprobación y el archivo de las pestañas CRM y Contactos', 'Integración real con Meta Ads (requiere credenciales y backend)', 'Gestor de proyectos: el avance se captura en el cierre de mes; el handoff se exporta', 'Archivos de facturas (PDF/XML): se leen los datos; guardar los archivos requiere el almacenamiento privado de Supabase', 'Notificaciones al iPhone y correo de resumen: requieren la app en os.arewamx.com (Supabase + GitHub Pages)', 'Notas de crédito (CFDI tipo E): se registran con tu contadora; aún no se aplican solas', 'SOP COM-00 aprobado: los cadencias y umbrales siguen como propuestas', 'Multiusuario con roles: hoy la base del artifact es privada para ti'];
    return `<div class="grid g2"><div class="card"><div class="card-h"><h2>${I('checkc')}Funciona hoy</h2></div><ul class="small" style="margin:0;padding-left:18px">${real.map(x => `<li style="margin:4px 0">${e(x)}</li>`).join('')}</ul></div>
    <div class="card"><div class="card-h"><h2>${I('clock')}Pendiente (no se simula)</h2></div><ul class="small" style="margin:0;padding-left:18px">${pend.map(x => `<li style="margin:4px 0">${e(x)}</li>`).join('')}</ul>
      <div class="sec"><span class="lbl">Mapeo a Supabase</span><table class="tbl" style="margin-top:6px"><tbody>${Object.entries(A.SUPABASE_MAP).map(([k, v]) => `<tr><td class="small"><b>${e(k)}</b></td><td class="small">${e(v)}</td></tr>`).join('')}</tbody></table></div></div></div>`;
  },
};

/* ---------- guardado de ajustes ---------- */
A.forms.cfgGeneral = v => {
  A.S.actor = v.actor || 'Orlando Muñoz'; U.pref.set('actor', A.S.actor);
  const owners = (v.owners || '').split(',').map(x => x.trim()).filter(Boolean);
  if (!owners.length) return { ok: false, errors: ['Registra al menos un responsable.'] };
  if (!(v.bh_end > v.bh_start)) return { ok: false, errors: ['El horario hábil debe terminar después de iniciar.'] };
  saveCfg({ owners, owner: owners[0], businessHours: Object.assign({}, A.S.cfg.businessHours, { start: v.bh_start, end: v.bh_end }), ivaRate: v.ivaRate, bigValue: v.bigValue, birthdays: !!v.birthdays }, 'ajustes generales');
  return { ok: true, toast: 'Ajustes guardados' };
};
A.forms.cfgProbs = v => {
  const probs = {}; for (const s of A.STAGES) { const p = v['p_' + s.id]; if (p === null || p < 0 || p > 1) return { ok: false, errors: [`Probabilidad inválida en ${s.name}.`] }; probs[s.id] = p; }
  for (let i = 1; i < A.STAGES.length; i++) if (probs[A.STAGES[i].id] < probs[A.STAGES[i - 1].id]) return { ok: false, errors: ['Las probabilidades deben ser no decrecientes por etapa.'] };
  if (!v.version || !v.why) return { ok: false, errors: ['Nombre de versión y motivo son requeridos.'] };
  const c = A.S.cfg; saveCfg({ probs, stageVersion: v.version, probHistory: [...(c.probHistory || []), { version: c.stageVersion, probs: c.probs, until: A.today(), why: v.why }] }, 'nueva versión de probabilidades');
  return { ok: true, toast: 'Nueva versión de probabilidades' };
};
A.forms.cfgAos = v => {
  const w = {}; for (const fc of A.AOS_FACTORS) w[fc.k] = v['w_' + fc.k] || 0;
  if (Math.abs(A.sum(Object.values(w)) - 100) > 1e-9) return { ok: false, errors: ['Los pesos deben sumar 100 (suman ' + A.sum(Object.values(w)) + ').'] };
  if (!v.version) return { ok: false, errors: ['Nombre de versión requerido.'] };
  const c = A.S.cfg; saveCfg({ aosWeights: w, aosVersion: v.version, aosHistory: [...(c.aosHistory || []), { version: c.aosVersion, weights: c.aosWeights, until: A.today() }] }, 'nueva versión de pesos AOS');
  return { ok: true, toast: 'Pesos AOS guardados' };
};
A.forms.cfgCad = v => {
  if (!/\{link\}/.test(v.pfGroupMsg || '') || !/\{link\}/.test(v.pfLeaderMsg || '')) return { ok: false, errors: ['Los mensajes de Performance deben incluir {link}.'] };
  if (!/\{link\}/.test(v.cxMsg || '')) return { ok: false, errors: ['El mensaje de la encuesta debe incluir {link}.'] };
  const vw = { pertinence: v.vp, compliance: v.vc, clarity: v.vl, evidence: v.ve };
  if (Math.abs(A.sum(Object.values(vw)) - 100) > 1e-9) return { ok: false, errors: ['Los pesos VFS deben sumar 100.'] };
  if (!(v.aosLow < v.aosHigh) || !(v.pLow < v.pHigh)) return { ok: false, errors: ['Límites del 9-box inválidos.'] };
  saveCfg({ cadence: Object.assign({}, A.S.cfg.cadence, { metaAdsHours: v.metaAdsHours, directBizDays: v.directBizDays, proposalMin: v.proposalMin, proposalMax: v.proposalMax, stallDays: v.stallDays, stageStallDays: v.stageStallDays }), cxInvite: { msg: v.cxMsg, remindDays: v.cxRemind, expiryDays: Math.min(30, v.cxExpiry || 30) }, perfMsg: { group: v.pfGroupMsg, leader: v.pfLeaderMsg }, cxMinN: v.cxMinN, nine: { aosLow: v.aosLow, aosHigh: v.aosHigh, pLow: v.pLow, pHigh: v.pHigh }, vfsWeights: vw, vfsWindow: v.vfsWindow, vfsVersion: v.vfsVersion }, 'cadencias y umbrales');
  return { ok: true, toast: 'Guardado' };
};
A.forms.cfgGates = v => {
  const g = {};
  for (const st of A.STAGES) g[st.id] = A.AOS_FACTORS.filter(fc => v[`g_${st.id}_${fc.k}`]).map(fc => fc.k);
  saveCfg({ aosGates: g }, 'requisitos AOS por etapa'); return { ok: true, toast: 'Requisitos guardados' };
};
A.forms.cfgCat = v => {
  const K = A.clone(A.S.cfg.cat); const lines = x => (x || '').split('\n').map(y => y.trim()).filter(Boolean);
  for (const k of Object.keys(v)) if (k.startsWith('c_')) { const l = lines(v[k]); if (!l.length) return { ok: false, errors: ['La lista no puede quedar vacía: ' + k.slice(2)] }; K[k.slice(2)] = l; }
  K.needs = { arewa: lines(v.n_arewa), core: lines(v.n_core) };
  saveCfg({ cat: K }, 'catálogos'); return { ok: true, toast: 'Catálogos guardados' };
};
A.forms.cfgFin = v => {
  const c = A.clone(A.S.cfg.fin); const lines = x => (x || '').split('\n').map(y => y.trim()).filter(Boolean);
  for (const k of ['fixedPay', 'variableTarget', 'structureBudget', 'cushionMonths', 'creditDaysDefault', 'unbilledAlertDays', 'quoteMargin']) { if (v[k] === null || isNaN(v[k]) || v[k] < 0) return { ok: false, errors: ['Valor no válido: ' + k] }; c[k] = v[k]; }
  if (c.quoteMargin >= 1) return { ok: false, errors: ['El margen objetivo debe ser menor a 1 (p. ej. 0.5 = 50%).'] };
  c.rfc = (v.rfc || '').toUpperCase(); c.expenseCats = lines(v.expenseCats); c.directCats = lines(v.directCats);
  saveCfg({ fin: c }, 'parámetros de finanzas'); return { ok: true, toast: 'Parámetros guardados' };
};
A.forms.cfgProducts = v => {
  const out = [];
  for (const ln of (v.products || '').split('\n').map(x => x.trim()).filter(Boolean)) {
    const [name, line, price, unit, flag] = ln.split('|').map(x => (x || '').trim());
    if (!name) continue; if (!['arewa', 'core'].includes(line)) return { ok: false, errors: [`«${name}»: la línea debe ser arewa o core.`] };
    const pr = price === '' ? null : A.num(price); if (price !== '' && (pr === null || pr < 0)) return { ok: false, errors: [`«${name}»: precio no válido.`] };
    out.push({ k: A.normName(name).replace(/\s+/g, '_') || A.uid(), name, line, price: pr, unit: unit || undefined, inactive: /inactivo/i.test(flag || unit || '') || undefined });
  }
  if (!out.length) return { ok: false, errors: ['El catálogo no puede quedar vacío.'] };
  for (const p of out) if (p.unit && /inactivo/i.test(p.unit)) p.unit = undefined;
  saveCfg({ products: out }, 'catálogo de productos'); return { ok: true, toast: 'Productos guardados' };
};
A.forms.cfgDict = v => {
  const d = A.clone(A.S.cfg.dict); const lines = s => (s || '').split('\n').map(x => x.trim()).filter(Boolean);
  for (const k of ['sectors', 'prioritySectors', 'programs', 'legacyPrograms', 'channels', 'lossReasons', 'pauseReasons', 'discardReasons', 'formats', 'economicModels', 'relation', 'frictionKinds']) { const l = lines(v['d_' + k]); if (!l.length) return { ok: false, errors: ['La lista no puede quedar vacía: ' + k] }; d[k] = l; }
  for (const k of Object.keys(d.triggers)) d.triggers[k] = lines(v['t_' + k]);
  saveCfg({ dict: d }, 'diccionarios'); return { ok: true, toast: 'Diccionarios guardados' };
};
A.forms.targets = v => {
  let n = 0; const M = A.S.model();
  for (const [k, val] of Object.entries(v)) {
    if (!k.startsWith('t_') || val === null) continue; const period = k.slice(2);
    if (val < 0) return { ok: false, errors: ['Meta negativa en ' + period] };
    const prev = M.targets.filter(x => x.period === period).sort((a, b) => (b.version || 0) - (a.version || 0))[0];
    A.S.put('targets', { id: `target-${period}-v${(prev ? prev.version || 1 : 0) + 1}`, period, target_net: val, version: (prev ? prev.version || 1 : 0) + 1, note: A.S.env === 'demo' ? 'Meta DEMO, no aprobada' : null }); n++;
  }
  return { ok: true, toast: n ? `${n} meta(s) guardada(s)` : 'Sin cambios' };
};

/* ---------- acciones ---------- */
A.act.resetDemo = () => U.modal({ title: 'Restablecer DEMO', sub: 'Borra lo que hiciste en DEMO y vuelve a generar el conjunto ficticio. No afecta la base real.', body: '<p class="small">¿Continuar?</p>', submit: 'Restablecer', onSubmit: () => { if (A.S.env !== 'demo') return { ok: false, errors: ['Solo disponible en DEMO.'] }; A.seedDemo(A.S); A.S.emit('change'); return { ok: true, toast: 'DEMO restablecido' }; } });
A.act.runTests = async () => { U.toast('Corriendo pruebas…'); const keep = A.S; A.testResults = await A.runTests(); A.S = keep; A.render(); };
A.act.impPreview = async () => {
  const file = document.getElementById('impFile').files[0];
  const src = document.getElementById('f-impSource').value.trim() || 'archivo';
  const prof = document.getElementById('f-impProfile').value || null;
  if (!file) return U.toast('Elige un archivo .xlsx o .csv');
  if (/\.xlsx$/i.test(file.name)) {
    try { const book = await A.xlsx.read(await file.arrayBuffer()); book.fileName = file.name; A.impBook = { book, tabs: A.imp.analyzeBook(book) }; A.impState = null; }
    catch (x) { console.error(x); A.impState = { error: 'No se pudo leer el Excel: ' + x.message }; }
    A.render(); return;
  }
  U.pref.set('impSource', src);
  const rd = new FileReader();
  rd.onload = () => { const st = A.imp.stage(String(rd.result), file.name, prof, A.S, { sourceName: src }); A.impState = st.error ? { error: st.error } : Object.assign(st, { dec: {} }); A.render(); };
  rd.readAsText(file, 'utf-8');
};
A.SAMPLE_CSV = 'Empresa,Nombre,Producto,Email,Teléfono,Valor Estimado,Calificación,Mes,Última Actividad,Etapa,Status,Último contacto,Fecha Próximo Paso,Notas,Responsable\n' +
  'Muestra Automotriz Norte,Ana Prueba,FOX Training,ana.prueba@muestra.mx,6140000001,"$80,000",Alta,Marzo,Llamada de seguimiento,Calificado,Fluyendo,10/11/2026,15/12/2026,Nota de muestra,Orlando\n' +
  'Muestra Automotriz Norte,Ana Prueba,FOX Training,ana.prueba@muestra.mx,6140000001,"$80,000",Alta,Marzo,Llamada de seguimiento,Calificado,Fluyendo,10/11/2026,15/12/2026,Nota de muestra,Orlando\n' +
  'Muestra Retail Centro SA de CV,Luis Ficticio,Core Workshop,,,"$25,000",Media,,,Cerrado Perdido,,,,,Orlando\n' +
  'Muestra Servicios Uno,,Silver Sistema,,,,Baja,Enero,,Oferta en la mesa,Estancado,,31/02/2026,Fecha inválida a propósito,\n' +
  'Muestra Sin Etapa,Marta Ejemplo,,marta@muestra.mx,,,,,,,,,,,\n' +
  'Muestra Educativa,Pedro Ejemplo,Psicometricos,pedro@muestra.mx,6140000005,quince mil,,,,Nuevo,No Calificado / No es el Avatar,,,,\n' +
  'Muestra Constructora,Rosa Ejemplo,Conferencia,rosa@muestra.mx,6140000006,"$40,000",Alta,Febrero,Reunión,Si Procesos Intenos,Sí Verbal,01/12/2026,05/12/2026,,Orlando\n';
A.act.impSample = () => { const st = A.imp.stage(A.SAMPLE_CSV, 'muestra-ficticia.csv', null, A.S, { sourceName: 'CSV de muestra ficticio' }); A.impState = Object.assign(st, { dec: {} }); A.render(); };
A.act.impCancel = () => { A.impState = null; A.render(); };
A.act.impBookClose = () => { A.impBook = null; A.impState = null; A.render(); };
A.act.impSheet = d => {
  const info = A.impBook.tabs.find(t => t.i === +d.i); if (!info) return;
  const st = A.imp.stageSheet(A.impBook.book, info, A.S);
  A.impState = st.error ? { error: st.error } : Object.assign(st, { dec: {}, info, lineMap: {} });
  A.after = () => { const el = document.getElementById('impPrev'); if (el) el.scrollIntoView({ block: 'start' }); };
  A.render();
};
/* libro .xlsx cargado: pestañas, qué se importa y en qué orden */
A.impBookCard = function (M) {
  const B = A.impBook; if (!B) return '';
  const done = new Set(M.batches.filter(b => b.status !== 'revertido').map(b => b.source_name));
  const what = { ingresos: 'Ventas, facturas, cobros y costos', crm_finanzas: 'Oportunidades del CRM', contactos: 'Contactos (solo de empresas importadas)', presupuesto: 'Presupuesto de estructura' };
  let n = 0;
  return `<div class="card sec"><div class="card-h"><h2>${I('file')}${e(B.book.fileName)}</h2><button class="btn sm ghost" data-act="impBookClose">Cerrar</button></div>
    <p class="small muted" style="margin-bottom:10px">Importa en este orden: así los contactos y oportunidades se ligan a las empresas que ya existen. Cada pestaña es un lote que puedes revertir.</p>
    <div class="scroll"><table class="tbl stack"><thead><tr><th>#</th><th>Pestaña</th><th>Qué es</th><th class="r">Filas</th><th></th></tr></thead><tbody>${B.tabs.map(t => `<tr><td>${t.profile ? ++n : ''}</td><td><b>${e(t.name)}</b></td><td class="small">${t.profile ? e(what[t.profile] || t.profile) : `<span class="muted">No se importa: ${e(t.skip)}</span>`}</td><td class="r">${t.profile ? t.rows : ''}</td><td>${t.profile ? (done.has(t.sourceName) ? `<span class="chip ok">${I('check')}importada</span> <button class="btn sm ghost" data-act="impSheet" data-i="${t.i}">Ver de nuevo</button>` : `<button class="btn sm pri" data-act="impSheet" data-i="${t.i}">${I('eye')}Previsualizar</button>`) : ''}</td></tr>`).join('')}</tbody></table></div></div>`;
};
const impAct = (st, r) => (st.dec[r.rowNumber] || {}).action || r.action;
A.impVentaTxt = function (st, r) {
  const v = r.sale, ln = (st.dec[r.rowNumber] || {}).line || st.lineMap[v.product] || r.line;
  return `Venta histórica · ${e(A.lineName(ln))}<br>neto ${e(A.fmtMoney(v.net, { cents: true }))} · ${v.billing === 'factura' ? 'con factura (IVA estimado)' : 'sin factura'} · cobrado ${e(A.fmtMoney(v.paid, { cents: true }))}${v.pending > 1 ? ` · <b>por cobrar ${e(A.fmtMoney(v.pending, { cents: true }))}</b>` : ''}${v.gasto || v.com ? ` · costos ${e(A.fmtMoney(v.gasto + v.com, { cents: true }))}` : ''}<br><span class="muted">${e(A.fmtDate(v.date))}</span>`;
};
A.impSummary = function (st) {
  const m = (a, b) => `<div><div class="tiny muted">${a}</div><b class="num">${b}</b></div>`;
  if (st.profile === 'presupuesto') {
    const tot = A.sum(st.rows.filter(r => r.item && impAct(st, r) === 'importar').map(r => r.item.monto || 0));
    return `<div class="banner demo" style="margin:0 0 10px">${I('chart')}<div>Presupuesto mensual de estructura con lo marcado «importar»: <b>${e(A.fmtMoney(tot, { cents: true }))}</b> (hoy en Ajustes: ${e(A.fmtMoney(A.S.cfg.fin.structureBudget, { cents: true }))}). Tu fijo y tu variable se quedan aparte, en Ajustes › Finanzas.</div></div>`;
  }
  if (st.profile !== 'ingresos') return '';
  const rs = st.rows.filter(r => r.sale && !r.already);
  const imp = rs.filter(r => impAct(st, r) === 'importar');
  const sum = (arr, k) => A.sum(arr.map(r => r.sale[k] || 0));
  const c = st.info && st.info.control || {};
  const totAll = sum(rs, 'total'), paidAll = sum(rs, 'paid');
  const ctrl = c.cobrado !== undefined && c.cobrado !== null ? `<p class="small" style="margin-top:8px">${Math.abs(paidAll - c.cobrado) <= 1 ? `${I('checkc')} El cobrado de todas las filas (${e(A.fmtMoney(paidAll, { cents: true }))}) <b>cuadra</b> con el «Total Cobrado» de la hoja.` : `${I('alert')} Cobrado de todas las filas ${e(A.fmtMoney(paidAll, { cents: true }))} vs «Total Cobrado» de la hoja ${e(A.fmtMoney(c.cobrado, { cents: true }))}: diferencia ${e(A.fmtMoney(paidAll - c.cobrado, { cents: true }))}.`}${c.pendiente !== undefined && c.pendiente !== null && Math.abs((totAll - paidAll) - c.pendiente) > 1 ? ` La hoja dice pendiente ${e(A.fmtMoney(c.pendiente, { cents: true }))}; con las filas da ${e(A.fmtMoney(totAll - paidAll, { cents: true }))} (revisa las filas marcadas).` : ''}</p>` : '';
  const prods = {}; for (const r of rs) { const p = r.sale.product; prods[p] = prods[p] || { n: 0, line: r.line }; prods[p].n++; }
  return `<div class="stats four" style="margin-bottom:10px">${m('Ventas a importar', imp.length + ' de ' + rs.length)}${m('Total (con IVA)', A.fmtMoney(sum(imp, 'total'), { short: true }))}${m('Cobrado', A.fmtMoney(sum(imp, 'paid'), { short: true }))}${m('Por cobrar', A.fmtMoney(sum(imp, 'pending'), { cents: true }))}</div>${ctrl}
    <details class="sec"><summary class="small"><b>Línea de cada producto</b> · ${Object.keys(prods).length} productos (los programas anteriores van a «Otros ingresos»)</summary><div class="scroll"><table class="tbl"><thead><tr><th>Producto en la hoja</th><th class="r">Filas</th><th>Línea</th></tr></thead><tbody>${Object.entries(prods).sort((a, b) => b[1].n - a[1].n).map(([p, x]) => `<tr><td>${e(p)}</td><td class="r">${x.n}</td><td><select data-impline="${e(p)}" aria-label="Línea de ${e(p)}">${U.opt(A.LINES.map(l => ({ k: l.k, name: l.name })), st.lineMap[p] || x.line)}</select></td></tr>`).join('')}</tbody></table></div></details>`;
};
document.addEventListener('change', ev => { const t = ev.target; if (!t.matches || !t.matches('[data-impline]') || !A.impState) return; A.impState.lineMap[t.dataset.impline] = t.value; A.render(); });
A.act.impBulk = d => { const st = A.impState; for (const r of st.rows) if (!r.already && ((st.dec[r.rowNumber] || {}).action || r.action) === 'revisar') st.dec[r.rowNumber] = Object.assign({}, st.dec[r.rowNumber], { action: d.a }); A.render(); };
A.act.impBulkValue = (d, el) => { const st = A.impState; st.allValue = el.checked; for (const r of st.rows) if (r.legacy_amount !== null && r.legacy_amount !== undefined && r.status !== 'perdida') st.dec[r.rowNumber] = Object.assign({}, st.dec[r.rowNumber], { value_confirmed: el.checked }); A.render(); };
document.addEventListener('change', ev => {
  const t = ev.target; if (!t.matches('[data-imp]') || !A.impState) return;
  const r = t.dataset.imp, k = t.dataset.k; const st = A.impState;
  st.dec[r] = Object.assign({}, st.dec[r], { [k]: t.type === 'checkbox' ? t.checked : t.value || undefined });
});
A.act.impCommit = () => {
  const st = A.impState; if (!st) return;
  const target = A.S.env === 'demo' ? 'DEMO' : 'REAL';
  U.modal({ title: `Confirmar importación en ${target}`, sub: 'Se crean registros con trazabilidad (lote, fila y huella). Puedes revertir el lote completo.', body: `<p class="small">${st.rows.length} filas analizadas. Las marcadas «revisar» se registran como excepciones sin crear datos.</p>${target === 'REAL' ? `<div class="banner warn" style="margin:0">${I('alert')}<div>Vas a escribir en tu base REAL. Escribe IMPORTAR para confirmar.</div></div>${f('Confirmación', 'confirm', '', { req: true })}` : ''}`, submit: 'Importar',
    onSubmit: v => { if (target === 'REAL' && v.confirm !== 'IMPORTAR') return { ok: false, errors: ['Escribe IMPORTAR para confirmar.'] }; const r = A.imp.commit(st, st.dec, A.S); A.impState = null; return { ok: true, toast: `Importadas ${r.report.importados} · pendientes ${r.report.pendientes} · ya existentes ${r.report.ya}` }; } });
};
A.act.impExc = d => { const b = A.S.get('import_batches', d.id); U.download(`excepciones-${b.id}.csv`, A.toCSV(b.report.excepciones, ['fila', 'motivo']), 'text/csv'); };
A.act.impRollback = d => {
  const touched = A.imp.touchedByUser(d.id, A.S);
  U.modal({ title: 'Revertir lote', sub: 'Elimina los registros creados por este lote y deja constancia. El archivo original no se toca.', body: touched.length ? `<div class="banner warn" style="margin:0">${I('alert')}<div>${touched.length} registro(s) se editaron después de importarse: ${touched.slice(0, 6).map(x => e(x.name)).join(', ')}. Revertir también los eliminará.</div></div>` : '<p class="small">Ningún registro del lote se ha editado después.</p>', submit: 'Revertir',
    onSubmit: () => { const r = A.imp.rollback(d.id, A.S, true); return { ok: true, toast: `Lote revertido · ${r.removed} registros` }; } });
};
A.act.exportJSON = () => {
  const data = {}; for (const c of A.COLLS) data[c] = Object.values(A.S.data[c] || {});
  U.download(`arewa-crm-${A.S.env}-${A.today()}.json`, JSON.stringify({ schema: 'arewa-crm-backup-v1', env: A.S.env, exported_at: A.nowISO(), data }, null, 1), 'application/json');
};
A.act.exportCSV = () => {
  const ent = document.getElementById('csvEnt').value; const rows = Object.values(A.S.data[ent] || {});
  if (!rows.length) return U.toast('Sin registros en ' + ent);
  const skip = new Set(['notes_private', 'birthday_day', 'birthday_month', 'birthday_year', 'raw', 'payload']);
  const cols = [...new Set(rows.flatMap(r => Object.keys(r)))].filter(c => !skip.has(c));
  U.download(`${ent}-${A.S.env}-${A.today()}.csv`, A.toCSV(rows, cols), 'text/csv');
};
A.act.restoreJSON = () => {
  const file = document.getElementById('restoreFile').files[0]; if (!file) return U.toast('Elige el archivo de respaldo');
  const rd = new FileReader();
  rd.onload = () => {
    let j; try { j = JSON.parse(String(rd.result)); } catch (x) { return U.toast('El archivo no es JSON válido'); }
    if (!j || j.schema !== 'arewa-crm-backup-v1' || !j.data) return U.toast('No es un respaldo de Arewá CRM');
    if (j.env && j.env !== A.S.env) return U.modal({ title: 'Entorno distinto', body: `<p class="small">Este respaldo es de <b>${e(j.env.toUpperCase())}</b> y estás en <b>${e(A.S.env.toUpperCase())}</b>. Para no mezclar datos DEMO con reales, cambia de entorno primero.</p>`, cancel: 'Entendido' });
    let nNew = 0, nUpd = 0; for (const c of A.COLLS) for (const r of j.data[c] || []) { if (A.S.data[c][r.id]) nUpd++; else nNew++; }
    U.modal({ title: 'Restaurar respaldo', sub: `Exportado ${A.fmtDateTime(j.exported_at)}`, body: `<p class="small">${nNew} registros nuevos y ${nUpd} existentes se actualizarán (mismo ID). No se crean duplicados.</p>`, submit: 'Restaurar',
      onSubmit: () => { for (const c of A.COLLS) for (const r of j.data[c] || []) if (r && r.id) A.S.put(c, r, 'restauración de respaldo'); return { ok: true, toast: 'Respaldo restaurado' }; } });
  };
  rd.readAsText(file, 'utf-8');
};
})();
