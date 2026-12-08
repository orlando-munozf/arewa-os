/* Arewá CRM · importación en staging: vista previa, deduplicación asistida, idempotencia y reversión */
(function () {
const A = globalThis.A;
const I = (A.imp = {});

const H = s => A.normName(s).replace(/\s/g, '');
I.PROFILES = {
  crm_finanzas: { name: 'Pestaña CRM de Finanzas Arewá', need: ['empresa', 'etapa'] },
  contactos: { name: 'Base de Datos Contactos', need: ['nombre'] },
  ingresos: { name: 'Pestaña INGRESOS (ventas, facturas, cobros y costos)', need: ['empresa', 'total'] },
  presupuesto: { name: 'Pestaña PRESUPUESTO (gastos de estructura)', need: ['concepto', 'cantidad'] },
  meta_leads: { name: 'Leads de Meta Ads (CSV)', need: [] },
  leads: { name: 'Leads genéricos', need: [] },
};
const ALIASES = {
  empresa: ['empresa', 'company', 'companyname', 'compania', 'cuenta'],
  nombre: ['nombre', 'fullname', 'name', 'contacto', 'nombrecompleto'],
  producto: ['producto', 'product', 'productoservicio'],
  email: ['email', 'correo', 'correoelectronico', 'mail'],
  telefono: ['telefono', 'phone', 'phonenumber', 'celular', 'whatsapp'],
  valor: ['valorestimado', 'valor', 'monto'],
  calificacion: ['calificacion'],
  mes: ['mes', 'mesdefacturacion'],
  ultima_actividad: ['ultimaactividad'],
  etapa: ['etapa'],
  status: ['status', 'estatus', 'estado'],
  ultimo_contacto: ['ultimocontacto'],
  proximo_paso: ['fechaproximopaso', 'proximopaso'],
  notas: ['notas', 'notes'],
  responsable: ['responsable', 'owner'],
  created_time: ['createdtime', 'fecha', 'fechaentrada'],
  campaign_name: ['campaignname', 'campana', 'campaign'],
  campaign_id: ['campaignid'], adset: ['adsetname', 'adset'], adset_id: ['adsetid'], ad: ['adname', 'anuncio'], ad_id: ['adid'],
  external_id: ['id', 'leadid', 'externalid'],
  utm_source: ['utmsource'], utm_medium: ['utmmedium'], utm_campaign: ['utmcampaign'], utm_content: ['utmcontent'], utm_term: ['utmterm'],
  canal: ['canal', 'channel', 'fuente'],
  necesidad: ['necesidad', 'need', 'comentarios'],
  total: ['total', 'totalfacutrado', 'totalfacturado', 'importe'],
  cobrado: ['cobrado', 'recibido'],
  iva: ['iva'],
  gasto: ['gastooperativo'],
  comisiones: ['comisiones', 'comision'],
  anio: ['ano', 'anio', 'year'],
  fecha_fact: ['fechadefacturacion'],
  fecha_pago: ['fechadepago', 'fechadepagoprogramada'],
  forma: ['formadepago'],
  concepto: ['concepto'], categoria: ['categoria'], cantidad: ['cantidad'], prioridad: ['prioridad'],
};
I.mapHeaders = function (headers) {
  const m = {};
  headers.forEach((h, i) => { const k = H(h); for (const [f, al] of Object.entries(ALIASES)) if (al.includes(k) && m[f] === undefined) m[f] = i; });
  return m;
};
I.detect = function (headers) {
  const m = I.mapHeaders(headers);
  if (m.empresa !== undefined && m.total !== undefined && (m.cobrado !== undefined || m.iva !== undefined) && m.etapa === undefined) return 'ingresos';
  if (m.concepto !== undefined && m.cantidad !== undefined) return 'presupuesto';
  if (m.empresa !== undefined && m.etapa !== undefined) return 'crm_finanzas';
  if (m.campaign_name !== undefined || m.adset !== undefined || m.utm_source !== undefined) return 'meta_leads';
  if (m.nombre !== undefined && headers.length <= 6 && m.etapa === undefined) return 'contactos';
  return 'leads';
};

/* etapas literales de la pestaña CRM → propuesta (siempre revisable por una persona) */
I.STAGE_MAP = {
  'nuevo': { entity: 'lead', stage: null, action: 'revisar', note: 'Nuevo → lead (o detectada si hay necesidad y contacto)' },
  'calificado': { entity: 'opp', stage: 's02', action: 'importar', note: 'Calificado → 02 calificada' },
  'scanner discovery': { entity: 'opp', stage: 's03', action: 'importar', note: 'Scanner / Discovery → 03 descubrimiento' },
  'oferta en la mesa': { entity: 'opp', stage: 's05', action: 'revisar', note: 'Oferta en la mesa → 05 propuesta solo si hay evidencia' },
  'si procesos intenos': { entity: 'opp', stage: 's06', action: 'revisar', note: 'Sí Procesos Internos → 06 solo si la evaluación sigue activa' },
  'si procesos internos': { entity: 'opp', stage: 's06', action: 'revisar', note: 'Sí Procesos Internos → 06 solo si la evaluación sigue activa' },
  'si verbal': { entity: 'opp', stage: 's07', action: 'revisar', note: 'Sí verbal → 07 solo con aceptación explícita; no es ganado' },
  'cerrado perdido': { entity: 'opp', stage: 'lost', action: 'importar', note: 'Cerrado perdido → perdido histórico (fuera de forecast)' },
  '': { entity: 'revision', stage: null, action: 'revisar', note: 'Sin etapa → revisión; no entra a forecast' },
};
I.STATUS_MAP = {
  'fluyendo': { status: 'activa', note: 'Fluyendo → activa' },
  'estancado': { status: 'activa', flag: 'estancada', note: 'Estancado → activa con alerta' },
  'cliente dormido reactivar': { status: 'pausada', action: 'revisar', note: 'Cliente dormido → pausa o desarrollo de cuenta tras revisión' },
  'no calificado no es el avatar': { status: 'revisar', action: 'revisar', note: 'No calificado → revisar descarte o nurturing (no es pérdida automática)' },
  'si verbal': { status: 'activa', action: 'revisar', note: 'Sí verbal: evidencia candidata a 07' },
};
const key = s => A.normName(s).replace(/\s+/g, ' ').trim();

I.stage = function (text, fileName, profile, store, opts) {
  opts = opts || {};
  const rows = opts.rows || A.parseCSV(text);
  if (rows.length < 2) return { error: 'El archivo no tiene filas de datos.' };
  const headers = rows[0].map(h => String(h).trim());
  profile = profile || I.detect(headers);
  const m = I.mapHeaders(headers);
  const missingCols = (I.PROFILES[profile].need || []).filter(f => m[f] === undefined);
  if (missingCols.length) return { error: 'Faltan columnas: ' + missingCols.join(', ') };
  const sourceName = (opts.sourceName || fileName || 'archivo').trim();
  const batch = { id: A.uid('lote'), source_name: sourceName, file_name: fileName, profile, file_hash: A.hash(text || JSON.stringify(rows)), headers, created_at: A.nowISO(), status: 'previsualizacion', rows_total: rows.length - 1 };
  const M = store.model();
  const imported = new Map(M.srcRecords.filter(r => r.source_name === sourceName && r.decision === 'importado').map(r => [r.hash, r]));
  const seen = new Map();
  const get = (r, f) => (m[f] === undefined ? '' : String(r[m[f]] ?? '').trim());
  const out = [];
  const occ = new Map(), firstRow = new Map();
  /* solo la tabla contigua de encabezados: las celdas de resumen a la derecha no forman parte de la fila */
  const c0 = Math.max(0, headers.findIndex(h => h !== '')); let c1 = c0; while (c1 < headers.length && headers[c1] !== '') c1++;
  const cols = Array.from({ length: c1 - c0 }, (_, i) => i + c0);
  const byRow = new Map(M.srcRecords.filter(x => x.source_name === sourceName && x.decision === 'importado').map(x => [x.row_number, x]));
  const ctx = { cfg: store.cfg, year: opts.year || null, legacyPaid: m.cobrado !== undefined && H(headers[m.cobrado]) === 'recibido' };
  rows.slice(1).forEach((r, idx) => {
    const rowNumber = (opts.headerRow || 1) + idx + 1;
    if (!r || !r.some(c => String(c ?? '').trim() !== '')) return;
    if (profile === 'ingresos' && !get(r, 'empresa') && !get(r, 'producto')) return;
    if (profile === 'presupuesto' && !get(r, 'concepto')) return;
    const raw = Object.fromEntries(cols.map(i => [headers[i], r[i] ?? '']));
    const content = cols.map(i => String(r[i] ?? '').trim()).join('␟');
    const n = (occ.get(content) || 0) + 1; occ.set(content, n);
    /* filas idénticas: en INGRESOS son ventas distintas (la hoja no tiene ID); el número de aparición mantiene la idempotencia */
    const hash = A.hash(sourceName + '|' + content + (profile === 'ingresos' && n > 1 ? '|#' + n : ''));
    const row = { rowNumber, raw, hash, issues: [], notes: [], action: 'importar' };
    if (imported.has(hash)) { row.action = 'excluir'; row.already = true; row.notes.push('Ya importada en un lote anterior: no se duplica'); out.push(row); return; }
    const prevRow = byRow.get(rowNumber);
    if (prevRow && prevRow.hash !== hash) { row.action = 'excluir'; row.changed = true; row.issues.push(`Esta fila cambió desde la importación del ${A.fmtDate((prevRow.created_at || '').slice(0, 10))}: no se duplica; actualiza ese registro en el OS`); }
    if (n > 1 && profile === 'ingresos') row.notes.push(`Igual a la fila ${firstRow.get(content)}: la hoja no tiene ID, se importa como venta aparte`);
    else if (n > 1) { row.action = 'revisar'; row.dupOfRow = firstRow.get(content); row.issues.push(`Idéntica a la fila ${firstRow.get(content)}: no se fusiona sin aprobación`); }
    if (n === 1) firstRow.set(content, rowNumber);
    const company = I.canon(get(r, 'empresa')), name = get(r, 'nombre'), email = get(r, 'email'), phone = get(r, 'telefono');
    row.company = company; row.contact = name; row.email = email; row.phone = phone;
    // cuenta y contacto
    if (company) {
      const am = A.calc.matchAccounts(company, M.accounts);
      row.accountMatch = am[0] || null;
      if (am[0] && am[0].level === 'probable') row.notes.push(`Cuenta existente: ${am[0].name}`);
      else if (am[0] && opts.onlyKnown) { row.forceExisting = true; row.notes.push(`Cuenta existente parecida: ${am[0].name} (${Math.round(am[0].s * 100)}%)`); }
      else if (am[0] && profile === 'ingresos') row.notes.push(`Hay una cuenta parecida (${am[0].name}, ${Math.round(am[0].s * 100)}%): se crea aparte salvo que elijas usarla`);
      else if (am[0]) { row.issues.push(`Cuenta parecida: ${am[0].name} (${Math.round(am[0].s * 100)}%) · confirmar`); if (row.action === 'importar') row.action = 'revisar'; }
    }
    if (name || email || phone) {
      const cm = A.calc.matchContacts({ name, email, phone }, M.contacts);
      row.contactMatch = cm[0] || null;
      if (cm[0]) row.notes.push(`Contacto ${cm[0].level}: ${cm[0].name} (${cm[0].why})`);
    }
    if (profile === 'crm_finanzas') {
      const et = key(get(r, 'etapa')), st = key(get(r, 'status'));
      const sm = I.STAGE_MAP[et] || { entity: 'revision', stage: null, action: 'revisar', note: `Etapa no reconocida «${get(r, 'etapa')}» → revisión` };
      const stm = I.STATUS_MAP[st] || (st ? { status: 'activa', note: `Status «${get(r, 'status')}» conservado como histórico` } : { status: null, note: 'Sin status' });
      row.entity = sm.entity; row.stage = sm.stage; row.notes.push(sm.note); if (stm.note) row.notes.push(stm.note);
      if (sm.action === 'revisar' && row.action === 'importar') row.action = 'revisar';
      if (stm.action === 'revisar' && row.action === 'importar') row.action = 'revisar';
      row.status = sm.stage === 'lost' ? 'perdida' : stm.status === 'pausada' ? 'pausada' : 'activa';
      row.flag = stm.flag || null;
      if (sm.stage === 's07' || st === 'si verbal') row.issues.push('Sí verbal no es ganado: requiere aceptación explícita para 07');
      const val = A.num(get(r, 'valor'));
      row.legacy_amount = val; row.value_confirmed = false;
      if (val === null && get(r, 'valor')) row.issues.push(`Valor no numérico «${get(r, 'valor')}»`);
      if (val !== null && row.entity === 'opp' && row.status !== 'perdida') row.notes.push('Valor histórico guardado aparte; confirma si es neto atribuible MXN antes de usarlo en forecast');
      row.legacy = { producto: get(r, 'producto'), calificacion: get(r, 'calificacion'), mes: get(r, 'mes'), ultima_actividad: get(r, 'ultima_actividad'), etapa: get(r, 'etapa'), status: get(r, 'status'), responsable: get(r, 'responsable') };
      row.notesText = get(r, 'notas');
      row.last_contact = A.parseLooseDate(get(r, 'ultimo_contacto'));
      row.next_due = A.parseLooseDate(get(r, 'proximo_paso'));
      if (get(r, 'proximo_paso') && !row.next_due) row.issues.push(`Fecha de próximo paso no interpretable «${get(r, 'proximo_paso')}»`);
      if (get(r, 'mes')) row.notes.push(`Mes «${get(r, 'mes')}» se conserva; no es fecha de cierre`);
      if (/core|brava|nurami/i.test(row.legacy.producto)) row.notes.push('Producto histórico: se conserva el nombre, no se reclasifica');
      if (!company) { row.issues.push('Sin empresa'); row.action = 'revisar'; }
    } else if (profile === 'ingresos') {
      I.rowIngresos(row, k => get(r, k), company, ctx);
    } else if (profile === 'presupuesto') {
      I.rowPresupuesto(row, k => get(r, k));
    } else if (profile === 'contactos') {
      row.entity = 'contacto';
      if (!name && !email && !phone) { row.action = 'excluir'; row.issues.push('Fila sin datos de contacto'); }
      else if (opts.onlyKnown && !row.accountMatch) { row.action = 'excluir'; row.issues.push(company ? 'Su empresa no está en tus ventas ni en el CRM: no se carga (sin datos personales innecesarios)' : 'Sin empresa: no se carga'); }
      if (row.contactMatch && row.contactMatch.level === 'exacto') { row.action = 'revisar'; row.issues.push('Ya existe un contacto con el mismo correo'); }
    } else {
      row.entity = 'lead';
      row.lead = { entered_at: (() => { const d = get(r, 'created_time'); const t = d && !isNaN(Date.parse(d)) ? new Date(d).toISOString() : null; return t; })(), campaign_name: get(r, 'campaign_name'), campaign_id: get(r, 'campaign_id'), adset: get(r, 'adset'), ad: get(r, 'ad'), external_id: get(r, 'external_id'), utm_source: get(r, 'utm_source'), utm_medium: get(r, 'utm_medium'), utm_campaign: get(r, 'utm_campaign'), utm_content: get(r, 'utm_content'), utm_term: get(r, 'utm_term'), need: get(r, 'necesidad'), channel: profile === 'meta_leads' ? 'Meta Ads' : (get(r, 'canal') || 'Otro') };
      if (!row.lead.entered_at) row.issues.push('Sin fecha de entrada interpretable: se usará la fecha de importación y se marcará');
      const lm = A.calc.matchLeads({ email, phone, external_id: row.lead.external_id }, M.leads);
      if (lm.length) { row.action = 'revisar'; row.issues.push(`Lead duplicado candidato: ${lm[0].name} (${lm[0].why})`); row.leadMatch = lm[0]; }
      if (!name && !email && !phone) { row.action = 'excluir'; row.issues.push('Sin datos de contacto'); }
    }
    out.push(row);
  });
  batch.rows_already = out.filter(r => r.already).length;
  return { batch, rows: out, profile };
};

/* confirmar: crea registros con trazabilidad; idempotente por hash de fila */
I.commit = function (st, decisions, store) {
  const S = store, M = S.model(), today = A.today();
  const batch = Object.assign({}, st.batch, { status: 'aprobado', approved_at: A.nowISO(), approved_by: S.actor });
  const imported = new Set(M.srcRecords.filter(r => r.source_name === batch.source_name && r.decision === 'importado').map(r => r.hash));
  const report = { importados: 0, excluidos: 0, pendientes: 0, cuentas: 0, contactos: 0, oportunidades: 0, leads: 0, ya: 0, excepciones: [] };
  const accCache = {};
  for (const row of st.rows) {
    const dec = Object.assign({ action: row.action }, decisions[row.rowNumber] || {});
    const srcBase = { batch_id: batch.id, source_name: batch.source_name, row_number: row.rowNumber, hash: row.hash, raw: row.raw };
    if (imported.has(row.hash) || row.already) { report.ya++; continue; }
    if (dec.action === 'excluir') { S.put('source_records', Object.assign({}, srcBase, { decision: 'excluido', reason: dec.reason || (row.issues.join('; ') || 'Excluida por revisión') })); report.excluidos++; continue; }
    if (dec.action !== 'importar') { S.put('source_records', Object.assign({}, srcBase, { decision: 'requiere_revision', reason: row.issues.join('; ') })); report.pendientes++; report.excepciones.push({ fila: row.rowNumber, motivo: row.issues.join('; ') || 'Pendiente de revisión' }); continue; }
    const created = [];
    const prov = { import_batch_id: batch.id, source: 'importacion', source_row: row.rowNumber, external_source_id: row.hash };
    let accountId = null;
    if (row.company) {
      const useExisting = dec.account === 'existente' || (dec.account === undefined && row.accountMatch && (row.accountMatch.level === 'probable' || row.forceExisting));
      if (useExisting && row.accountMatch) accountId = row.accountMatch.id;
      else if (accCache[A.normName(row.company)]) accountId = accCache[A.normName(row.company)];
      else { const a = S.put('accounts', Object.assign({ name: row.company, name_original: row.company, relation: 'Prospecto', owner: S.cfg.owner }, prov)); accountId = a.id; created.push(['accounts', a.id]); report.cuentas++; }
      accCache[A.normName(row.company)] = accountId;
    }
    if (st.profile === 'ingresos') { I.commitVenta(S, row, dec, st, accountId, prov, created, report); S.put('source_records', Object.assign({}, srcBase, { decision: 'importado', created })); report.importados++; continue; }
    if (st.profile === 'presupuesto') { report.partidas = (report.partidas || 0) + 1; S.put('source_records', Object.assign({}, srcBase, { decision: 'importado', created, item: row.item })); report.importados++; continue; }
    let contactId = null;
    if (row.contact || row.email || row.phone) {
      if (row.contactMatch && (dec.contact === 'existente' || (dec.contact === undefined && row.contactMatch.level === 'exacto'))) contactId = row.contactMatch.id;
      else if (st.profile !== 'meta_leads' && st.profile !== 'leads') { const c = S.put('contacts', Object.assign({ account_id: accountId, name: row.contact || row.email || row.phone, email: row.email || null, phone: row.phone || null, permission: 'pendiente', opt_out: false }, prov)); contactId = c.id; created.push(['contacts', c.id]); report.contactos++; }
    }
    if (st.profile === 'crm_finanzas') {
      const entity = dec.entity || row.entity;
      if (entity === 'lead') {
        const l = S.put('leads', Object.assign({ company: row.company, contact_name: row.contact, email: row.email || null, phone: row.phone || null, channel: 'Otro', status: 'nuevo', entered_at: A.nowISO(), entered_at_unknown: true, account_id: accountId, contact_id: contactId, owner: S.cfg.owner, legacy: row.legacy, legacy_notes: row.notesText || null, valid: null, need: null }, prov));
        created.push(['leads', l.id]); report.leads++;
      } else if (entity === 'opp') {
        const stage = dec.stage || row.stage;
        const lost = stage === 'lost';
        const status = lost ? 'perdida' : (dec.status || row.status || 'activa');
        const valueOk = !!dec.value_confirmed;
        const o = S.put('opportunities', Object.assign({
          account_id: accountId, name: row.company + (row.legacy.producto ? ' · ' + row.legacy.producto : ''), stage, status,
          cohort: lost ? 'legacy' : 'transition', adopted_at: today, opened_at: null, owner: S.cfg.owner, sales_motion: 'consultiva', acquisition_channel: null, account_type: 'nuevo',
          value_net: valueOk ? row.legacy_amount : null, legacy_amount: row.legacy_amount, legacy_product_label: row.legacy.producto || null, legacy_rating: row.legacy.calificacion || null,
          legacy_month: row.legacy.mes || null, legacy_last_activity: row.legacy.ultima_actividad || null, legacy_stage: row.legacy.etapa, legacy_status: row.legacy.status, legacy_owner: row.legacy.responsable || null,
          legacy_notes: row.notesText || null, last_contact_date: row.last_contact, expected_close: null, close_unknown: !lost,
          next_step: null, next_step_due: lost ? null : row.next_due, next_step_owner: lost ? null : S.cfg.owner, next_step_agreed: false,
          closed_at: lost ? today : null, closed_at_unknown: lost, historic_unverified: lost, loss_reason: lost ? null : undefined, stall_flag: row.flag === 'estancada',
          problem: null, triggers: [], discovery: {}, solution: {}, cx_moments: {},
        }, prov));
        created.push(['opportunities', o.id]); report.oportunidades++;
        if (contactId) { const lk = S.put('opp_contacts', { opportunity_id: o.id, contact_id: contactId, roles: [], stance: 'desconocida', access: null }); created.push(['opp_contacts', lk.id]); }
        const h = S.put('stage_history', { opportunity_id: o.id, from_stage: null, to_stage: stage, at: today, kind: 'migracion', evidence: `Adoptada por migración (lote ${batch.id}); etapa origen «${row.legacy.etapa || 'sin etapa'}»; historial previo no disponible`, reason: null, skipped: [], actor: S.actor });
        created.push(['stage_history', h.id]);
        if (!lost && row.next_due && !dec.skip_task) { const t = S.put('tasks', { opportunity_id: o.id, account_id: accountId, title: 'Describir y validar el próximo paso importado', owner_side: 'arewa', due: row.next_due < today ? A.addBizDays(today, 2) : row.next_due, status: 'pendiente', type: 'validacion' }); created.push(['tasks', t.id]); }
      }
    } else if (st.profile === 'meta_leads' || st.profile === 'leads') {
      const L = row.lead;
      let campRef = null;
      if (L.campaign_id || L.campaign_name) {
        const ex = M.campaigns.find(c => (L.campaign_id && c.campaign_id === L.campaign_id) || (!L.campaign_id && c.name === L.campaign_name));
        if (ex) campRef = ex.id; else { const c = S.put('campaigns', Object.assign({ platform: 'Meta', campaign_id: L.campaign_id || null, name: L.campaign_name || L.campaign_id, adset: L.adset || null, status: 'importada' }, prov)); campRef = c.id; created.push(['campaigns', c.id]); M.campaigns.push(c); }
      }
      const l = S.put('leads', Object.assign({ company: row.company || null, contact_name: row.contact || null, email: row.email || null, phone: row.phone || null, channel: L.channel, campaign_id: campRef, adset: L.adset || null, ad: L.ad || null, external_id: L.external_id || null, utm_source: L.utm_source || null, utm_medium: L.utm_medium || null, utm_campaign: L.utm_campaign || null, utm_content: L.utm_content || null, utm_term: L.utm_term || null, status: 'nuevo', entered_at: L.entered_at || A.nowISO(), entered_at_unknown: !L.entered_at, need: L.need || null, valid: null, owner: S.cfg.owner, account_id: accountId }, prov));
      created.push(['leads', l.id]); report.leads++;
    }
    S.put('source_records', Object.assign({}, srcBase, { decision: 'importado', created }));
    report.importados++;
  }
  if (st.profile === 'presupuesto') I.commitPresupuesto(S, st, decisions, batch, report);
  batch.report = report; batch.rows_ok = report.importados; batch.rows_error = report.pendientes;
  S.put('import_batches', batch);
  if (A.ops.ensureFolios && S === A.S) A.ops.ensureFolios();
  return { ok: true, batch, report };
};

I.touchedByUser = function (batchId, store) {
  const out = [];
  for (const r of store.all('source_records').filter(r => r.batch_id === batchId && r.decision === 'importado'))
    for (const [c, id] of r.created || []) { const o = store.get(c, id); if (o && o.updated_at && o.created_at && Date.parse(o.updated_at) - Date.parse(o.created_at) > 5000) out.push({ c, id, name: o.name || o.title || id }); }
  return out;
};
I.rollback = function (batchId, store, force) {
  const S = store; const recs = S.all('source_records').filter(r => r.batch_id === batchId && r.decision === 'importado');
  const touched = I.touchedByUser(batchId, S);
  if (touched.length && !force) return { ok: false, touched, errors: [`${touched.length} registro(s) del lote ya se editaron después de importarse. Confirma para revertir de todos modos o revísalos primero.`] };
  let n = 0;
  for (const r of recs) {
    for (const [c, id] of [...(r.created || [])].reverse()) {
      if (!S.get(c, id)) continue;
      S.remove(c, id, 'reversión de lote ' + batchId); n++;
    }
    S.patch('source_records', r.id, { decision: 'revertido', reverted_at: A.nowISO() });
  }
  const b = S.get('import_batches', batchId);
  if (b && b.prev_fin) { const cur = S.get('config', 'main'); if (cur) S.patch('config', 'main', { fin: Object.assign({}, cur.fin || {}, b.prev_fin) }, 'reversión de presupuesto importado'); }
  if (b) S.patch('import_batches', batchId, { status: 'revertido', reverted_at: A.nowISO() });
  return { ok: true, removed: n, touched };
};
/* ---------- hoja «Finanzas Arewá»: ventas (INGRESOS), presupuesto y libro completo ---------- */
const r2 = v => Math.round((+v || 0) * 100) / 100;
const money = v => A.fmtMoney(v, { cents: true });
I.MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
/* mismas empresas escritas distinto en la hoja → una sola cuenta. La lista vive en la base (Ajustes: accountAliases), no en el código */
I.canon = name => { const k = A.normName(name || ''); const al = (A.S && A.S.cfg && A.S.cfg.accountAliases) || {}; return al[k] || String(name || '').trim(); };
/* línea por producto (propuesta; se ajusta en la vista previa) */
I.lineFor = p => { const s = A.normName(p || ''); if (/brava|sprint|scanner|silver|gold|nurami/.test(s)) return 'otros'; if (/\bcore\b/.test(s)) return 'core'; return 'arewa'; };
const monthOf = v => { if (v === '' || v === null || v === undefined) return null; const n = A.num(v); if (n && n >= 1 && n <= 12) return Math.round(n); const i = I.MESES.indexOf(A.normName(v)); return i >= 0 ? i + 1 : null; };

I.rowIngresos = function (row, get, company, ctx) {
  row.entity = 'venta';
  const rate = (ctx.cfg && ctx.cfg.ivaRate) || 0.16;
  const product = get('producto') || 'Sin producto';
  const fFact = A.parseLooseDate(get('fecha_fact')), fPago = A.parseLooseDate(get('fecha_pago'));
  const year = Math.round(A.num(get('anio')) || ctx.year || (fFact ? +fFact.slice(0, 4) : 0)) || null;
  const month = monthOf(get('mes')) || (fFact ? +fFact.slice(5, 7) : null);
  if (!company) { row.issues.push('Sin empresa'); row.action = 'revisar'; }
  if (!year || !month) { row.issues.push('Sin mes o año de facturación'); row.action = 'revisar'; }
  const period = year && month ? `${year}-${A.pad(month)}` : null;
  const date = period ? (fFact && fFact.slice(0, 7) === period ? fFact : period + '-01') : fFact;
  if (fFact && period && fFact.slice(0, 7) !== period) row.notes.push(`La fecha de la hoja (${A.fmtDate(fFact)}) no cae en el mes de facturación: se usa el mes ${month}/${year}`);
  const rawTotal = get('total'); let total = A.num(rawTotal); const cob = A.num(get('cobrado'));
  if (total === null && rawTotal && cob !== null) { total = cob; row.issues.push(`El total dice «${rawTotal}»: se propone el cobrado (${money(cob)})`); row.action = 'revisar'; }
  const gasto = A.num(get('gasto')) || 0, com = A.num(get('comisiones')) || 0;
  if (!total || total <= 0) {
    if (gasto || com) { row.issues.push(`Venta en $0 con costos de ${money(gasto + com)}: ¿cortesía o falta el monto?`); row.action = 'revisar'; }
    else { row.issues.push('Sin monto'); row.action = 'excluir'; }
    total = 0;
  }
  const ivaH = A.num(get('iva')) || 0;
  const billing = ivaH > 0 ? 'factura' : 'efectivo';
  const net = billing === 'factura' ? r2(total / (1 + rate)) : r2(total);
  if (billing === 'factura') row.notes.push(`Con factura: la hoja pone IVA ${money(ivaH)} (16% del total); se toma el total con IVA → neto ${money(net)}. El XML lo corrige`);
  else row.notes.push('Sin IVA en la hoja → venta sin factura: el total es el neto');
  const status = get('status');
  let paid;
  if (ctx.legacyPaid) {
    if (cob && cob > 0) { paid = /pagad/i.test(status) && cob < total ? total : cob; if (paid > cob) row.notes.push(`La hoja dice recibido ${money(cob)} pero status «${status}»: se toma cobrado completo`); }
    else paid = /pendiente|proceso/i.test(status) ? 0 : total;
    if (!(cob > 0) && paid > 0) row.notes.push(`Cobro supuesto por el status «${status || 'sin status'}» (la hoja no trae lo recibido)`);
  } else paid = cob !== null ? cob : (/pagad/i.test(status) ? total : 0);
  paid = r2(Math.min(paid, total || paid));
  const pending = r2(total - paid);
  if (pending > 1) {
    if (ctx.legacyPaid) { row.issues.push(`Queda por cobrar ${money(pending)} de ${year}: ¿ya se cobró?`); if (row.action === 'importar') row.action = 'revisar'; }
    else row.notes.push(`Por cobrar ${money(pending)}${status ? ` (status «${status}»)` : ''}`);
  }
  if (/^(orlando mu[nñ]oz|arew[aá])$/i.test(A.strip(company || ''))) { row.issues.push('El cliente es Arewá u Orlando: ¿movimiento interno?'); if (row.action === 'importar') row.action = 'revisar'; }
  /* fecha de cobro: la de la hoja si es coherente con el mes; si es anterior (copia de otra fila), el mes de facturación */
  const payDate = fPago && date && fPago >= A.addDays(date, -31) ? fPago : date;
  if (fPago && payDate !== fPago) row.notes.push(`Fecha de pago de la hoja (${A.fmtDate(fPago)}) anterior al mes: el cobro se fecha ${A.fmtDate(payDate)}`);
  row.line = I.lineFor(product);
  row.sale = { product, company, year, month, date, fFact, fPago, payDate, method: get('forma') || null, total: r2(total), ivaH: r2(ivaH), billing, net, paid, pending, gasto: r2(gasto), com: r2(com), status };
};

I.rowPresupuesto = function (row, get) {
  row.entity = 'presupuesto';
  const monto = A.num(get('cantidad'));
  row.item = { concepto: get('concepto'), categoria: get('categoria') || null, monto: monto === null ? null : r2(monto), prioridad: get('prioridad') || null };
  if (monto === null) { row.issues.push('Sin monto'); row.action = 'revisar'; }
  if (/director/i.test(row.item.concepto)) { row.action = 'excluir'; row.issues.push('Es tu compensación (fijo + variable), no gasto de estructura: ya vive en Ajustes › Finanzas'); }
  else row.notes.push('Entra al presupuesto mensual de estructura');
};

I.commitVenta = function (S, row, dec, st, accountId, prov, created, report) {
  const v = row.sale, cfg = S.cfg;
  const line = dec.line || (st.lineMap && st.lineMap[v.product]) || row.line;
  const ct = S.put('contracts', Object.assign({
    opportunity_id: null, proposal_id: null, account_id: accountId, value_net: v.net, value_total: null, contracted_at: v.date,
    acceptance_doc: 'Venta registrada en la hoja Finanzas Arewá', payload: null, handoff_status: 'histórico', historic: true,
    product_label: v.product, line, billing: v.billing, credit_days: null, start_date: v.date, end_date: v.date, est_hours: null, est_variable: null,
    legacy: { mes: v.month, anio: v.year, fecha_facturacion: v.fFact, fecha_pago: v.fPago, forma_pago: v.method, total: v.total, iva_hoja: v.ivaH, status: v.status },
  }, prov));
  created.push(['contracts', ct.id]); report.ventas = (report.ventas || 0) + 1;
  let invId = null;
  if (v.billing === 'factura' && v.total > 0) {
    const inv = S.put('invoices', Object.assign({}, prov, {
      id: 'inv-hoja-' + row.hash.slice(0, 12), uuid: null, source: 'hoja', serie: null, folio: null, issued_at: v.date, contract_id: ct.id, opportunity_id: null, account_id: accountId,
      rfc_receptor: null, receptor: v.company, subtotal: v.net, iva: r2(v.total - v.net), retenciones: 0, total: v.total, metodo: null, forma: null, status: 'vigente',
      due_date: A.addDays(v.date, cfg.fin.creditDaysDefault || 30), xml_name: null, pdf_name: null, iva_estimado: true,
    }));
    invId = inv.id; created.push(['invoices', inv.id]); report.facturas = (report.facturas || 0) + 1;
  }
  if (v.paid > 0) {
    const p = S.put('payments', Object.assign({}, prov, { contract_id: ct.id, invoice_id: invId, amount: v.paid, date: v.payDate, method: v.method || 'Transferencia', source: 'hoja', account_id: null }));
    created.push(['payments', p.id]); report.cobros = (report.cobros || 0) + 1;
  }
  for (const [amt, cat, note] of [[v.gasto, 'Otro', 'Gasto operativo de la venta (hoja)'], [v.com, 'Comisión de socio', 'Comisión (hoja)']]) {
    if (!(amt > 0)) continue;
    const x = S.put('expenses', Object.assign({}, prov, { kind: 'directo', category: cat, note, contract_id: ct.id, account_id: null, date: v.date, subtotal: amt, iva: 0, total: amt, has_invoice: false, supplier: null, source: 'hoja' }));
    created.push(['expenses', x.id]); report.gastos = (report.gastos || 0) + 1;
  }
};

I.commitPresupuesto = function (S, st, decisions, batch, report) {
  const items = st.rows.filter(r => !r.already && ((decisions[r.rowNumber] || {}).action || r.action) === 'importar' && r.item && r.item.monto !== null).map(r => r.item);
  const cur = S.get('config', 'main') || { id: 'main' };
  const fin = Object.assign({}, cur.fin || {});
  batch.prev_fin = { structureBudget: fin.structureBudget ?? null, budgetItems: fin.budgetItems ?? null };
  fin.structureBudget = r2(A.sum(items.map(i => i.monto)));
  fin.budgetItems = items;
  S.put('config', Object.assign({}, cur, { id: 'main', fin }), 'presupuesto importado de la hoja');
  report.presupuesto = fin.structureBudget;
};

/* libro .xlsx: qué pestaña es qué, dónde está su encabezado y si se importa */
I.SKIP = [[/objetivos/i, 'Gastos personales: no van al OS'], [/historial/i, 'Repite filas que ya están en INGRESOS 2025'], [/an[aá]lisis/i, 'Son fórmulas de la hoja: el OS hace ese cálculo']];
I.ORDER = ['ingresos', 'crm_finanzas', 'contactos', 'presupuesto'];
I.analyzeBook = function (book) {
  return book.sheets.map((sh, i) => {
    let best = -1, bestN = 0;
    for (let k = 0; k < Math.min(25, sh.rows.length); k++) { const n = Object.keys(I.mapHeaders((sh.rows[k] || []).map(String))).length; if (n > bestN) { bestN = n; best = k; } }
    const skip = I.SKIP.find(([re]) => re.test(sh.name));
    const headers = best >= 0 ? (sh.rows[best] || []).map(h => String(h ?? '').trim()) : [];
    const profile = skip || bestN < 2 ? null : I.detect(headers);
    const m = I.mapHeaders(headers);
    const data = best >= 0 ? sh.rows.slice(best + 1).filter(r => r.some(c => String(c ?? '').trim() !== '')).filter(r => profile === 'ingresos' ? (r[m.empresa] || r[m.producto]) : profile === 'presupuesto' ? r[m.concepto] : profile === 'crm_finanzas' ? r[m.empresa] : profile === 'contactos' ? r[m.nombre] : true) : [];
    const yr = (sh.name.match(/(20\d\d)/) || [])[1];
    /* cifras de control que la propia hoja calcula (para cuadrar) */
    const control = {};
    for (const r of sh.rows) for (let c = 0; c < r.length - 1; c++) { const k = A.normName(String(r[c] ?? '')); if (k === 'total cobrado' || k === 'total pendiente') control[k === 'total cobrado' ? 'cobrado' : 'pendiente'] = A.num(r[c + 1]); }
    return { i, name: sh.name, hidden: sh.hidden, headerRow: best + 1, headers, profile, rows: data.length, year: yr ? +yr : null, skip: skip ? skip[1] : profile ? null : 'No se reconoce el formato', control, sourceName: 'Finanzas Arewá · ' + sh.name };
  }).sort((a, b) => (a.profile ? I.ORDER.indexOf(a.profile) : 9) - (b.profile ? I.ORDER.indexOf(b.profile) : 9) || (a.year || 0) - (b.year || 0));
};
I.stageSheet = function (book, info, store) {
  const sh = book.sheets[info.i];
  const rows = sh.rows.slice(info.headerRow - 1).map(r => r.map(c => (c === null || c === undefined ? '' : c)));
  return I.stage(null, book.fileName, info.profile, store, { rows, headerRow: info.headerRow, sourceName: info.sourceName, year: info.year, onlyKnown: info.profile === 'contactos' });
};
})();
