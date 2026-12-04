/* Arewá CRM · importación en staging: vista previa, deduplicación asistida, idempotencia y reversión */
(function () {
const A = globalThis.A;
const I = (A.imp = {});

const H = s => A.normName(s).replace(/\s/g, '');
I.PROFILES = {
  crm_finanzas: { name: 'Pestaña CRM de Finanzas Arewá', need: ['empresa', 'etapa'] },
  contactos: { name: 'Base de Datos Contactos', need: ['nombre'] },
  meta_leads: { name: 'Leads de Meta Ads (CSV)', need: [] },
  leads: { name: 'Leads genéricos', need: [] },
};
const ALIASES = {
  empresa: ['empresa', 'company', 'companyname', 'compania', 'cuenta'],
  nombre: ['nombre', 'fullname', 'name', 'contacto', 'nombrecompleto'],
  producto: ['producto', 'product'],
  email: ['email', 'correo', 'correoelectronico', 'mail'],
  telefono: ['telefono', 'phone', 'phonenumber', 'celular', 'whatsapp'],
  valor: ['valorestimado', 'valor', 'monto'],
  calificacion: ['calificacion'],
  mes: ['mes'],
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
};
I.mapHeaders = function (headers) {
  const m = {};
  headers.forEach((h, i) => { const k = H(h); for (const [f, al] of Object.entries(ALIASES)) if (al.includes(k) && m[f] === undefined) m[f] = i; });
  return m;
};
I.detect = function (headers) {
  const m = I.mapHeaders(headers);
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
  const rows = A.parseCSV(text);
  if (rows.length < 2) return { error: 'El archivo no tiene filas de datos.' };
  const headers = rows[0].map(h => String(h).trim());
  profile = profile || I.detect(headers);
  const m = I.mapHeaders(headers);
  const missingCols = (I.PROFILES[profile].need || []).filter(f => m[f] === undefined);
  if (missingCols.length) return { error: 'Faltan columnas: ' + missingCols.join(', ') };
  const sourceName = (opts.sourceName || fileName || 'archivo').trim();
  const batch = { id: A.uid('lote'), source_name: sourceName, file_name: fileName, profile, file_hash: A.hash(text), headers, created_at: A.nowISO(), status: 'previsualizacion', rows_total: rows.length - 1 };
  const M = store.model();
  const imported = new Map(M.srcRecords.filter(r => r.source_name === sourceName && r.decision === 'importado').map(r => [r.hash, r]));
  const seen = new Map();
  const get = (r, f) => (m[f] === undefined ? '' : String(r[m[f]] ?? '').trim());
  const out = [];
  rows.slice(1).forEach((r, idx) => {
    const rowNumber = idx + 2;
    const raw = Object.fromEntries(headers.map((h, i) => [h, r[i] ?? '']));
    const hash = A.hash(sourceName + '|' + headers.map((h, i) => String(r[i] ?? '').trim()).join('␟'));
    const row = { rowNumber, raw, hash, issues: [], notes: [], action: 'importar' };
    if (imported.has(hash)) { row.action = 'excluir'; row.already = true; row.notes.push('Ya importada en un lote anterior: no se duplica'); out.push(row); return; }
    if (seen.has(hash)) { row.action = 'revisar'; row.dupOfRow = seen.get(hash); row.issues.push(`Idéntica a la fila ${seen.get(hash)}: no se fusiona sin aprobación`); }
    else seen.set(hash, rowNumber);
    const company = get(r, 'empresa'), name = get(r, 'nombre'), email = get(r, 'email'), phone = get(r, 'telefono');
    row.company = company; row.contact = name; row.email = email; row.phone = phone;
    // cuenta y contacto
    if (company) {
      const am = A.calc.matchAccounts(company, M.accounts);
      row.accountMatch = am[0] || null;
      if (am[0] && am[0].level === 'probable') row.notes.push(`Cuenta probable existente: ${am[0].name}`);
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
      if (/core|brava|nurami/i.test(row.legacy.producto)) row.notes.push('Producto histórico (CORE/Brava): se conserva el nombre, no se reclasifica');
      if (!company) { row.issues.push('Sin empresa'); row.action = 'revisar'; }
    } else if (profile === 'contactos') {
      row.entity = 'contacto';
      if (!name && !email && !phone) { row.action = 'excluir'; row.issues.push('Fila sin datos de contacto'); }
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
      const useExisting = dec.account === 'existente' || (dec.account === undefined && row.accountMatch && row.accountMatch.level === 'probable');
      if (useExisting && row.accountMatch) accountId = row.accountMatch.id;
      else if (accCache[A.normName(row.company)]) accountId = accCache[A.normName(row.company)];
      else { const a = S.put('accounts', Object.assign({ name: row.company, name_original: row.company, relation: 'Prospecto', owner: S.cfg.owner }, prov)); accountId = a.id; created.push(['accounts', a.id]); report.cuentas++; }
      accCache[A.normName(row.company)] = accountId;
    }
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
  batch.report = report; batch.rows_ok = report.importados; batch.rows_error = report.pendientes;
  S.put('import_batches', batch);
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
  const b = S.get('import_batches', batchId); if (b) S.patch('import_batches', batchId, { status: 'revertido', reverted_at: A.nowISO() });
  return { ok: true, removed: n, touched };
};
})();
