/* Arewá CRM · repositorio con adaptadores intercambiables + operaciones de dominio */
(function () {
const A = globalThis.A;

A.COLLS = ['config', 'accounts', 'contacts', 'leads', 'opportunities', 'opp_contacts', 'stage_history', 'score_assessments',
  'activities', 'tasks', 'proposals', 'cx_feedback', 'cx_invites', 'perf_plans', 'perf_kpis', 'perf_measures', 'perf_responses', 'perf_obs', 'perf_leaders', 'frictions', 'campaigns', 'ad_spend', 'contracts', 'targets',
  'import_batches', 'source_records', 'followup_assessments', 'audit',
  'invoices', 'payments', 'expenses', 'closes', 'owner_pay', 'cash_accounts'];
const AUDITED = new Set(['accounts', 'contacts', 'leads', 'opportunities', 'proposals', 'contracts', 'targets', 'config', 'invoices', 'payments', 'expenses', 'closes', 'owner_pay', 'cash_accounts']);
const clean = o => JSON.parse(JSON.stringify(o));

/* ---------- adaptadores ---------- */
A.MemoryAdapter = class {
  constructor() { this.kind = 'memoria'; this.label = 'Memoria temporal (se pierde al recargar)'; }
  async load(store) { store.ready = true; }
  write() {} remove() {}
};
A.LocalAdapter = class {
  constructor(key, label, storage) { this.key = key; this.kind = 'local'; this.label = label || 'Local en este navegador · no multiusuario ni producción'; this.t = null; this.storage = storage || null; }
  st() { if (this.storage) return this.storage; try { return globalThis.localStorage || null; } catch (e) { return null; } }
  async load(store) {
    try {
      const ls = this.st(); const raw = ls && ls.getItem(this.key);
      if (raw) { const d = JSON.parse(raw); for (const c of A.COLLS) store.data[c] = d[c] || {}; }
    } catch (e) { store.warn = 'No se pudo leer el almacenamiento local: ' + e.message; }
    store.ready = true;
  }
  flush(store) {
    try { const ls = this.st(); if (!ls) throw new Error('almacenamiento local no disponible en esta vista'); ls.setItem(this.key, JSON.stringify(store.data)); store.savedAt = A.nowISO(); }
    catch (e) { store.warn = 'No se pudo guardar localmente: ' + e.message; store.emit('error'); }
  }
  write(c, id, o, store) { clearTimeout(this.t); this.t = setTimeout(() => this.flush(store), 250); }
  remove(c, id, store) { this.write(c, id, null, store); }
};
/* Base de datos del artifact (capacidad db): un documento por registro en crm/<entorno>/<colección>/<id> */
A.ArtifactDbAdapter = class {
  constructor(db, root) { this.db = db; this.root = root; this.kind = 'artifact'; this.label = 'Base de datos del artifact · sincronizada'; this.q = {}; this.unsub = []; this.pending = 0; }
  load(store) {
    return new Promise(resolve => {
      const loaded = new Set(); let done = false;
      const finish = () => { if (!done) { done = true; store.ready = true; resolve(); } };
      const timer = setTimeout(() => { store.warn = 'La base de datos no respondió en 10 s; lo que ves puede no estar al día.'; store.emit('error'); finish(); }, 10000);
      for (const c of A.COLLS) {
        const ref = this.db.collection(`${this.root}/${c}`);
        const un = ref.onSnapshot(snap => {
          const m = {};
          for (const d of snap.docs) if (d.exists) m[d.id] = clean(d.data());
          store.data[c] = m; store.version++;
          if (!snap.metadata || !snap.metadata.fromCache) loaded.add(c);
          if (loaded.size === A.COLLS.length) { clearTimeout(timer); store.warn = null; finish(); }
          store.emit('remote');
        }, err => {
          store.warn = 'Error de la base de datos (' + (err && err.code) + '). Recarga más tarde; no se perdió lo guardado.';
          clearTimeout(timer); store.emit('error'); finish();
        });
        this.unsub.push(un);
      }
    });
  }
  chain(path, fn, store) {
    this.pending++; store.emit('saving');
    const run = async () => {
      try { await fn(); }
      catch (e) {
        if (e && e.code === 'unavailable') { await new Promise(r => setTimeout(r, 400 + Math.random() * 800)); try { await fn(); } catch (e2) { store.warn = 'No se guardó un cambio (' + (e2.code || e2.message) + ').'; } }
        else if (e && e.code === 'quota_exceeded') store.warn = 'La base de datos del artifact llegó a su límite. Exporta un respaldo y depura registros.';
        else store.warn = 'No se guardó un cambio (' + ((e && (e.code || e.message)) || 'error') + ').';
      }
      this.pending--; store.savedAt = A.nowISO(); store.emit('saved');
    };
    this.q[path] = (this.q[path] || Promise.resolve()).then(run);
  }
  write(c, id, o, store) { const p = `${this.root}/${c}/${id}`; const body = clean(o); this.chain(p, () => this.db.doc(p).set(body), store); }
  remove(c, id, store) { const p = `${this.root}/${c}/${id}`; this.chain(p, () => this.db.doc(p).delete(), store); }
  close() { this.unsub.forEach(u => { try { u(); } catch (e) {} }); }
};
/* Supabase (os.arewamx.com): un documento por registro en public.crm_docs.
   Solo lee y escribe quien tiene sesión con verificación en dos pasos y es owner de la organización (RLS en la base). */
A.SupabaseAdapter = class {
  constructor(sb, org) { this.sb = sb; this.org = org; this.kind = 'supabase'; this.label = 'Base privada · sesión con verificación en dos pasos'; this.q = {}; this.buf = new Map(); this.flushQueued = false; this.pending = 0; this.loadedAt = 0; }
  async fetchAll() {
    const out = {}; for (const c of A.COLLS) out[c] = {};
    const step = 1000;
    for (let from = 0; ; from += step) {
      const { data, error } = await this.sb.from('crm_docs').select('coll,id,data').eq('organization_id', this.org).order('coll').order('id').range(from, from + step - 1);
      if (error) throw error;
      for (const r of data) if (out[r.coll]) out[r.coll][r.id] = r.data;
      if (data.length < step) break;
    }
    return out;
  }
  async load(store) {
    const d = await this.fetchAll();
    for (const c of A.COLLS) store.data[c] = d[c];
    this.loadedAt = Date.now(); store.ready = true;
  }
  /* al volver a la app (otra pestaña u otro dispositivo pudo cambiar algo) */
  async refresh(store, force) {
    if (this.pending || (!force && Date.now() - this.loadedAt < 20000)) return false;
    try {
      const d = await this.fetchAll(); if (this.pending) return false;
      for (const c of A.COLLS) store.data[c] = d[c];
      this.loadedAt = Date.now(); store.version++; store.emit('remote'); return true;
    } catch (e) { store.warn = 'No se pudo actualizar desde la base (' + ((e && e.message) || e) + '). Lo que ves puede no estar al día.'; store.emit('error'); return false; }
  }
  /* todas las operaciones van en fila (orden garantizado); las escrituras se agrupan en lotes */
  enqueue(fn, store) {
    this.pending++; store.emit('saving');
    const run = async () => {
      let err = null;
      for (let i = 0; i < 3; i++) {
        try { const r = await fn(); if (r && r.error) throw r.error; err = null; break; }
        catch (x) { err = x; if (!/fetch|network|timeout|load failed|JWT|5\d\d/i.test(String((x && (x.message || x.code)) || x))) break; await new Promise(r => setTimeout(r, 700 * (i + 1))); }
      }
      if (err) { store.warn = 'No se guardó un cambio (' + ((err && (err.message || err.code)) || 'error') + '). Recarga para ver lo que sí quedó.'; store.emit('error'); }
      this.pending--; store.savedAt = A.nowISO(); store.emit('saved');
    };
    this.q._p = (this.q._p || Promise.resolve()).then(run);
    return this.q._p;
  }
  async flush() {
    this.flushQueued = false;
    const rows = [...this.buf.values()]; this.buf.clear();
    let firstErr = null;
    for (let i = 0; i < rows.length; i += 200) {
      const chunk = rows.slice(i, i + 200);
      const r = await this.sb.from('crm_docs').upsert(chunk, { onConflict: 'organization_id,coll,id' });
      if (!r.error) continue;
      if (/fetch|network|timeout|load failed|JWT|5\d\d/i.test(String(r.error.message || r.error.code))) {
        for (const row of rows.slice(i)) { const k = row.coll + '/' + row.id; if (!this.buf.has(k)) this.buf.set(k, row); }
        throw r.error; /* se reintenta con lo que quedó pendiente; no se pierde nada */
      }
      /* un registro rechazado no tumba el lote: se reintenta uno por uno para aislarlo */
      for (const row of chunk) { const r1 = await this.sb.from('crm_docs').upsert(row, { onConflict: 'organization_id,coll,id' }); if (r1.error && !firstErr) firstErr = Object.assign({}, r1.error, { message: `${row.coll}/${row.id}: ${r1.error.message}` }); }
    }
    if (firstErr) throw firstErr;
    return null;
  }
  write(c, id, o, store) {
    this.buf.set(c + '/' + id, { organization_id: this.org, coll: c, id: String(id), data: clean(o) });
    if (!this.flushQueued) { this.flushQueued = true; this.enqueue(async () => { await new Promise(r => setTimeout(r, 80)); return this.flush(); }, store); }
  }
  remove(c, id, store) { this.buf.delete(c + '/' + id); this.enqueue(() => this.sb.from('crm_docs').delete().eq('organization_id', this.org).eq('coll', c).eq('id', String(id)), store); }
  close() {}
};
A.SUPABASE_MAP = {
  accounts: 'public.accounts (+ sector, subsector, size_band_v2, relationship_status, owner_id, next_contact_date, units)',
  contacts: 'public.contacts (name→full_name, title→job_title; + contact_pref, contact_permission, opt_out) y crm_contact_private (cumpleaños y notas, solo owner)',
  leads: 'public.crm_leads (nueva; conversión única por índice)',
  opportunities: 'public.opportunities (value_net→amount, value_total→client_gross_amount, next_step_due→next_step_date, closed_at→won_at/lost_at, loss_learning→loss_notes; + crm_stage, crm_status, sales_motion, problem, impact, …)',
  opp_contacts: 'public.opportunity_contacts (+ roles text[], influence, stance, access)',
  stage_history: 'public.crm_stage_history (nueva, sin update ni delete)',
  score_assessments: 'public.crm_score_assessments (nueva)',
  activities: 'public.activities (channel→kind, summary→subject/notes, date→occurred_at; + category, value_type, relevance, result)',
  tasks: 'public.crm_commitments (nueva)',
  proposals: 'public.proposals + proposal_versions (value_net→subtotal_arewa, iva→quote_iva, total→client_gross_amount; + crm_status, presented_at, review_date, …)',
  cx_feedback: 'public.crm_cx_feedback (nueva)', frictions: 'public.crm_cx_frictions (nueva)',
  campaigns: 'public.crm_campaigns (nueva)', ad_spend: 'public.crm_ad_spend (nueva)',
  contracts: 'public.crm_handoffs (nueva; única por oportunidad, enlaza a projects; + line, billing, credit_days, start_date, end_date, est_hours, est_variable)', targets: 'public.crm_commercial_targets (nueva, versionada)',
  import_batches: 'public.import_batches (existente)', source_records: 'public.crm_source_records (nueva)', followup_assessments: 'public.crm_followup_assessments (nueva)',
  config: 'public.crm_settings (nueva, versionada)',
  invoices: 'public.invoices (+ cfdi_uuid único, metodo_pago, retenciones, due_date, contract_id; PDF y XML en Storage privado)',
  payments: 'public.payments + payment_allocations (invoice_id), uuid_complemento',
  expenses: 'public.expenses (+ kind estructura/directo, has_invoice, cfdi_uuid)',
  closes: 'public.fin_month_closes (nueva: avance % por proyecto y mes)',
  alert_snoozes: 'public.crm_alert_snoozes (nueva, por usuario)',
  owner_pay: 'public.owner_draws (kind fijo/variable)',
  cash_accounts: 'public.cash_accounts + cash_balances (saldo real conciliado)',
};

/* ---------- store ---------- */
A.Store = class {
  constructor(adapter, env) {
    this.adapter = adapter; this.env = env; this.data = {}; for (const c of A.COLLS) this.data[c] = {};
    this.version = 0; this.subs = []; this.ready = false; this.warn = null; this.savedAt = null; this.actor = 'Orlando Muñoz';
    this.auditBuf = null; this.auditTimer = null;
  }
  async load() { await this.adapter.load(this); this.version++; }
  on(fn) { this.subs.push(fn); }
  emit(kind) { for (const f of this.subs) try { f(kind); } catch (e) { console.error(e); } }
  get cfg() { const v = this.version; if (this._cfgV !== v) { this._cfg = A.mergeConfig(this.data.config.main); this._cfgV = v; } return this._cfg; }
  all(c) { return Object.values(this.data[c] || {}); }
  get(c, id) { return id ? (this.data[c] || {})[id] || null : null; }
  put(c, obj, why) {
    const now = A.nowISO(); const o = clean(obj);
    if (!o.id) o.id = A.uid();
    const prev = this.data[c][o.id];
    if (!prev) { o.created_at = o.created_at || now; o.created_by = o.created_by || this.actor; }
    o.updated_at = now; o.updated_by = this.actor;
    this.data[c][o.id] = o; this.version++;
    this.adapter.write(c, o.id, o, this);
    if (AUDITED.has(c)) this.audit(c, o.id, prev ? 'editar' : 'crear', prev ? Object.keys(o).filter(k => !['updated_at', 'updated_by'].includes(k) && JSON.stringify(o[k]) !== JSON.stringify(prev[k])) : null, why);
    this.emit('change');
    return o;
  }
  patch(c, id, changes, why) { const cur = this.get(c, id); if (!cur) throw new Error('No existe ' + c + '/' + id); return this.put(c, Object.assign(clean(cur), changes), why); }
  remove(c, id, why) {
    if (!this.data[c][id]) return;
    delete this.data[c][id]; this.version++;
    this.adapter.remove(c, id, this);
    if (AUDITED.has(c)) this.audit(c, id, 'eliminar', null, why);
    this.emit('change');
  }
  audit(c, id, action, fields, why) {
    const key = A.today().slice(0, 7);
    const doc = this.data.audit[key] ? clean(this.data.audit[key]) : { id: key, events: [] };
    doc.events.push({ at: A.nowISO(), actor: this.actor, table: c, record: id, action, fields: fields || undefined, why: why || undefined });
    if (doc.events.length > 800) doc.events = doc.events.slice(-800); // cada documento de la base admite máx. 256 KiB
    this.data.audit[key] = doc;
    clearTimeout(this.auditTimer);
    this.auditTimer = setTimeout(() => this.adapter.write('audit', key, this.data.audit[key], this), 1200);
  }
  model() {
    const t = A.today();
    if (this._mV !== this.version || this._mT !== t) { this._m = A.buildModel(this.data, this.cfg, t); this._mV = this.version; this._mT = t; }
    return this._m;
  }
};

/* ---------- operaciones de dominio ---------- */
const O = (A.ops = {});
const S = () => A.S;
const err = msg => ({ ok: false, errors: Array.isArray(msg) ? msg : [msg] });
const hist = (oppId, from, to, at, extra) => S().put('stage_history', Object.assign({ opportunity_id: oppId, from_stage: from, to_stage: to, at, actor: S().actor }, extra));

const latestScores = oppId => { const xs = S().all('score_assessments').filter(a => a.opportunity_id === oppId).sort((a, b) => (b.assessed_at || '').localeCompare(a.assessed_at || '') || (b.created_at || '').localeCompare(a.created_at || '')); return xs[0] ? xs[0].scores : null; };
O.latestScores = latestScores;
const anyScore = sc => !!sc && Object.values(sc).some(x => x && x.v !== null && x.v !== undefined && x.v !== '');
const sameScores = (a, b) => A.AOS_FACTORS.every(f => ((a || {})[f.k] || {}).v === ((b || {})[f.k] || {}).v);
/* combina la calificación nueva con la anterior: los factores sin cambio conservan su evidencia y fecha */
const mergeScores = (prev, next) => { const out = {}; for (const f of A.AOS_FACTORS) { const p = (prev || {})[f.k], n = (next || {})[f.k]; out[f.k] = n && p && n.v === p.v && p.ev ? p : (n || p || { v: null, ev: null, date: null }); } return out; };
/* nombre viejo → nombre nuevo, para que la hoja y los imports sigan cayendo en la misma cuenta */
O.addAlias = function (from, to) {
  const k = A.normName(from || ''); if (!k || !to || k === A.normName(to)) return;
  const cur = S().data.config && S().data.config.main ? A.clone(S().data.config.main) : A.clone(A.DEFAULT_CONFIG);
  const al = Object.assign({}, cur.accountAliases);
  for (const kk of Object.keys(al)) if (A.normName(al[kk]) === k) al[kk] = to;
  al[k] = to;
  S().put('config', Object.assign(cur, { accountAliases: al, id: 'main' }), 'alias de cuenta');
};
O.saveAccount = d => {
  const cur = d.id ? S().get('accounts', d.id) : null;
  if (cur && d.name && A.normName(d.name) !== A.normName(cur.name || '')) O.addAlias(cur.name, d.name);
  return S().put('accounts', Object.assign({ relation: 'Prospecto', owner: S().cfg.owner, source: 'manual' }, d));
};
O.saveContact = d => S().put('contacts', Object.assign({ permission: 'pendiente', opt_out: false, source: 'manual' }, d));

O.createLead = function (d) {
  if (!(d.company || d.contact_name || d.email || d.phone)) return err('Registra al menos empresa, contacto, correo o teléfono.');
  if (!d.channel) return err('Registra el canal de entrada.');
  const l = S().put('leads', Object.assign({ status: 'nuevo', entered_at: A.nowISO(), owner: S().cfg.owner, valid: null, source: 'manual' }, d));
  return { ok: true, lead: l };
};
O.respondLead = function (id, at, summary, result) {
  const l = S().get('leads', id); if (!l) return err('Lead no encontrado');
  const ch = { };
  if (!l.first_response_at) ch.first_response_at = at || A.nowISO();
  if (['nuevo', 'pendiente'].includes(l.status)) ch.status = result === 'respondio' ? 'conversacion' : 'contactado';
  S().patch('leads', id, ch, 'primera respuesta');
  S().put('activities', { lead_id: id, account_id: l.account_id || null, date: A.isoToLocalDate(at || A.nowISO()), channel: 'WhatsApp', category: result === 'respondio' ? 'interaccion' : 'intento', summary: summary || 'Primera respuesta humana', result: result || 'pendiente', relevance: 'plausible' });
  return { ok: true };
};
O.convertLead = function (leadId, d) {
  const l = S().get('leads', leadId); if (!l) return err('Lead no encontrado');
  const oppId = 'op-' + leadId;
  if (l.opportunity_id || S().get('opportunities', oppId)) return { ok: true, opp: S().get('opportunities', l.opportunity_id || oppId), already: true };
  if (!d.need) return err('Describe la necesidad potencial: un lead sin necesidad no es oportunidad.');
  const aosIn = d.aos || (l.aos && l.aos.scores) || null;
  const gErr = A.calc.aosGateError(S().cfg, d.stage === 's02' ? 's02' : 's01', aosIn); if (gErr) return err(gErr);
  let accountId = d.account_id;
  if (!accountId) { if (!d.account_name) return err('Elige o crea la cuenta.'); accountId = O.saveAccount({ name: d.account_name, sector: d.sector || null, size: d.size || null, import_batch_id: null }).id; }
  let contactId = d.contact_id;
  if (!contactId && (d.contact_name || l.contact_name)) contactId = O.saveContact({ account_id: accountId, name: d.contact_name || l.contact_name, email: l.email || null, phone: l.phone || null, title: d.title || null }).id;
  const r = O.createOpp({
    id: oppId, account_id: accountId, name: d.name || `${(S().get('accounts', accountId) || {}).name} · ${d.need.slice(0, 40)}`,
    need: d.need, sales_motion: d.sales_motion || 'consultiva', acquisition_channel: l.channel, source_lead_id: leadId,
    campaign_id: l.campaign_id || null, stage: d.stage || 's01', evidence: d.evidence || 'Convertido desde lead con necesidad potencial',
    value_net: d.value_net ?? null, expected_close: d.expected_close || null, next_step: d.next_step || null, next_step_due: d.next_step_due || null, next_step_owner: d.next_step ? S().cfg.owner : null,
    partner_name: l.channel === 'CELIDERH' ? 'CELIDERH' : null, line: d.line || l.line || 'arewa', need_cat: d.need_cat || l.need_cat || null,
  }, true);
  if (!r.ok) return r;
  if (contactId) S().put('opp_contacts', { opportunity_id: oppId, contact_id: contactId, roles: ['detector'], stance: 'desconocida', influence: null, access: 'directo' });
  if (anyScore(aosIn)) { const a = O.saveAOS(oppId, aosIn); if (!a.ok) return a; }
  S().patch('leads', leadId, { status: 'convertido', opportunity_id: oppId, account_id: accountId, contact_id: contactId || null, converted_at: A.nowISO() }, 'convertir a oportunidad');
  return { ok: true, opp: r.opp };
};
O.createOpp = function (d, skipChecks) {
  if (!d.account_id) return err('La oportunidad necesita una cuenta.');
  if (!skipChecks && !d.need && !d.problem) return err('Describe la necesidad potencial.');
  if (d.id && S().get('opportunities', d.id)) return { ok: true, opp: S().get('opportunities', d.id), already: true };
  const stage = d.stage || 's01';
  const acc = S().get('accounts', d.account_id);
  const existing = S().all('contracts').some(c => c.account_id === d.account_id);
  const o = Object.assign({
    status: 'activa', stage, opened_at: A.today(), cohort: 'native', owner: S().cfg.owner,
    sales_motion: 'consultiva', acquisition_channel: null, account_type: existing ? 'existente' : 'nuevo',
    value_net: null, value_total: null, expected_close: null, close_unknown: false,
    next_step: null, next_step_due: null, next_step_owner: null, next_step_agreed: false,
    problem: d.need || null, impact: null, desired_result: null, triggers: [], discovery: {}, solution: {}, cx_moments: {},
  }, d);
  delete o.evidence;
  if (!skipChecks) { const g = A.calc.aosGateError(S().cfg, 's01', d.aos); if (g) return err(g); }
  const aosIn = d.aos; delete o.aos;
  if (A.STAGE_IDX[stage] >= 1) {
    const e = [];
    if (!o.next_step || !o.next_step_due) e.push('Desde calificada se requiere siguiente paso con fecha.');
    if (e.length && !skipChecks) return err(e);
  }
  const saved = S().put('opportunities', o, 'alta de oportunidad');
  hist(saved.id, null, stage, saved.opened_at, { kind: 'alta', evidence: d.evidence || 'Alta de oportunidad', reason: null, skipped: [] });
  if (anyScore(aosIn)) O.saveAOS(saved.id, aosIn);
  if (acc && acc.relation === 'Dormida') S().patch('accounts', acc.id, { relation: existing ? 'Cliente activo' : 'Prospecto' });
  return { ok: true, opp: saved };
};
O.validateMove = function (o, to, d, today) {
  const e = [];
  const from = o.stage, fi = A.STAGE_IDX[from], ti = A.STAGE_IDX[to];
  if (o.status !== 'activa') e.push('Solo se mueven oportunidades activas (reactiva primero si está en pausa).');
  if (to === from) e.push('Ya está en esa etapa.');
  if (ti === undefined) e.push('Etapa destino no válida (usa Cerrar ganada o Cerrar perdida).');
  if (!d.at || d.at > today) e.push('La fecha del cambio no puede ser futura ni vacía.');
  const forward = ti > fi;
  if (forward && !(d.evidence || '').trim()) e.push('Para avanzar escribe la evidencia del comprador (no la cantidad de actividades).');
  if (!forward && !(d.reason || '').trim()) e.push('Un retroceso requiere motivo.');
  if (forward && ti > fi + 1 && !(d.reason || '').trim()) e.push('Un salto de etapas requiere motivo (p. ej. venta puntual con evidencia conjunta).');
  if (ti >= 1) {
    const ns = d.next_step ?? o.next_step, nd = d.next_step_due ?? o.next_step_due, no = d.next_step_owner ?? o.next_step_owner;
    if (!ns || !nd || !no) e.push('Desde calificada se exige siguiente paso, fecha y responsable.');
    const ec = d.expected_close ?? o.expected_close, cu = d.close_unknown ?? o.close_unknown;
    if (!ec && !cu) e.push('Indica fecha probable de cierre o marca que aún no se conoce (se creará una tarea de validación).');
  }
  if (to === 's07' && !((d.acceptance_evidence ?? o.acceptance_evidence) || '').trim()) e.push('Cierre comprometido exige evidencia de aceptación explícita.');
  if (forward && ti !== undefined) { const g = A.calc.aosGateError(S().cfg, to, d.aos || latestScores(o.id)); if (g) e.push(g); }
  return e;
};
O.moveStage = function (oppId, d) {
  const o = S().get('opportunities', oppId); if (!o) return err('No encontrada');
  const today = A.today();
  const e = O.validateMove(o, d.to, d, today); if (e.length) return err(e);
  if (d.aos && anyScore(d.aos)) { const prev = latestScores(oppId); if (!sameScores(prev, d.aos)) { const a = O.saveAOS(oppId, mergeScores(prev, d.aos)); if (!a.ok) return a; } }
  const fi = A.STAGE_IDX[o.stage], ti = A.STAGE_IDX[d.to];
  const skipped = ti > fi + 1 ? A.STAGES.slice(fi + 1, ti).map(s => s.id) : [];
  const ch = { stage: d.to };
  for (const k of ['next_step', 'next_step_due', 'next_step_owner', 'next_step_agreed', 'expected_close', 'close_unknown', 'acceptance_evidence', 'value_net']) if (d[k] !== undefined) ch[k] = d[k];
  if (d.to === 's07' && d.acceptance_evidence) ch.acceptance_at = d.at;
  S().patch('opportunities', oppId, ch, 'cambio de etapa');
  hist(oppId, o.stage, d.to, d.at, { kind: ti > fi ? (skipped.length ? 'salto' : 'avance') : 'retroceso', evidence: d.evidence || null, reason: d.reason || null, skipped });
  if (ch.close_unknown && !ch.expected_close && !o.expected_close) O.addTask({ opportunity_id: oppId, account_id: o.account_id, title: 'Validar fecha probable de cierre', owner_side: 'arewa', due: A.addBizDays(today, 3), type: 'validacion' });
  return { ok: true };
};
O.setNextStep = function (oppId, d) {
  if (!d.next_step || !d.next_step_due) return err('El siguiente paso necesita descripción y fecha.');
  S().patch('opportunities', oppId, { next_step: d.next_step, next_step_due: d.next_step_due, next_step_owner: d.next_step_owner || S().cfg.owner, next_step_agreed: !!d.next_step_agreed }, d.reason ? 'reprogramar: ' + d.reason : 'siguiente paso');
  return { ok: true };
};
O.setWait = function (oppId, d) {
  if (!d.until || !(d.reason || '').trim()) return err('Una espera acordada necesita fecha o detonante y motivo.');
  S().patch('opportunities', oppId, { wait_until: d.until, wait_reason: d.reason, wait_set_at: A.today(), next_step: d.next_step || 'Retomar en la fecha acordada', next_step_due: d.until, next_step_agreed: true }, 'espera acordada');
  return { ok: true };
};
O.clearWait = oppId => { S().patch('opportunities', oppId, { wait_until: null, wait_reason: null, wait_set_at: null }, 'fin de espera'); return { ok: true }; };
O.pause = function (oppId, d) {
  const o = S().get('opportunities', oppId);
  if (!d.reason) return err('Registra el motivo de la pausa.');
  if (!d.permission) return err('Registra si hay permiso para volver a contactar.');
  if (!d.review && !(d.trigger || '').trim()) return err('Registra fecha de revisión o detonante.');
  S().patch('opportunities', oppId, { status: 'pausada', pause_reason: d.reason, pause_permission: d.permission, pause_trigger: d.trigger || null, pause_review: d.review || null, paused_at: A.today() }, 'pausa');
  hist(oppId, o.stage, o.stage, A.today(), { kind: 'estado', evidence: null, reason: 'Pausa/nurturing: ' + d.reason, skipped: [] });
  return { ok: true };
};
O.reactivate = function (oppId, d) {
  const o = S().get('opportunities', oppId);
  if (!(d.evidence || '').trim()) return err('Reactivar requiere evidencia nueva (cambio de contexto, respuesta, detonante).');
  if (d.mode === 'nueva') {
    const r = O.createOpp({ account_id: o.account_id, name: d.name || o.name + ' (nueva necesidad)', need: d.need || d.evidence, sales_motion: o.sales_motion, acquisition_channel: o.acquisition_channel, previous_opportunity_id: o.id, account_type: o.account_type, evidence: d.evidence }, true);
    if (!r.ok) return r;
    S().patch('opportunities', oppId, { superseded_by: r.opp.id }, 'reactivada como nueva necesidad');
    return { ok: true, opp: r.opp };
  }
  if (!d.next_step || !d.next_step_due) return err('Al reactivar, revalida el siguiente paso con fecha.');
  S().patch('opportunities', oppId, { status: 'activa', next_step: d.next_step, next_step_due: d.next_step_due, next_step_owner: S().cfg.owner, reactivated_at: A.today() }, 'reactivación');
  hist(oppId, o.stage, o.stage, A.today(), { kind: 'estado', evidence: d.evidence, reason: 'Reactivación (misma oportunidad)', skipped: [] });
  return { ok: true, opp: S().get('opportunities', oppId) };
};
O.lose = function (oppId, d) {
  const o = S().get('opportunities', oppId);
  if (!d.reason) return err('Registra el motivo de pérdida.');
  if (!d.at || d.at > A.today()) return err('Fecha de decisión no válida.');
  S().patch('opportunities', oppId, { stage: 'lost', status: 'perdida', closed_at: d.at, loss_reason: d.reason, loss_learning: d.learning || null, keep_contact: d.keep_contact || 'no_preguntado' }, 'cierre perdido');
  hist(oppId, o.stage, 'lost', d.at, { kind: 'cierre', evidence: d.evidence || null, reason: d.reason, skipped: [] });
  if (d.invite_cx) S().put('cx_feedback', { opportunity_id: oppId, moment: 'cierre_perdido', invited_at: A.today() });
  return { ok: true };
};
O.win = function (oppId, d) {
  const o = S().get('opportunities', oppId); if (!o) return err('No encontrada');
  const cid = 'ct-' + oppId;
  const existing = S().get('contracts', cid);
  if (existing) { if (o.stage !== 'won') S().patch('opportunities', oppId, { stage: 'won', status: 'ganada', closed_at: existing.contracted_at }); return { ok: true, contract: existing, already: true }; }
  const e = [];
  if (!(d.acceptance_doc || '').trim()) e.push('Ganado exige aceptación documentada (contrato, OC u otra aceptación según política). Un sí verbal no basta.');
  if (!d.at || d.at > A.today()) e.push('Fecha de contratación no válida.');
  /* se captura el total que te van a pagar; el neto sale de ahí (con factura: total ÷ 1.16). El XML real corrige después. */
  const billing = d.billing || 'factura', rate = S().cfg.ivaRate || 0;
  const T = d.total !== undefined && d.total !== null && d.total !== '' ? A.num(d.total) : null;
  let v;
  if (T !== null || (d.total !== undefined && d.value_net === undefined)) { if (T === null || T <= 0) e.push('Escribe el total que te van a pagar.'); v = T === null ? null : billing === 'efectivo' ? T : Math.round(T / (1 + rate) * 100) / 100; }
  else { v = A.num(d.value_net); if (v === null || v <= 0) e.push('Registra el importe neto atribuible a Arewá (sin IVA).'); }
  const payerId = d.payer_id || o.account_id;
  if (!payerId || !S().get('accounts', payerId)) e.push('Elige quién te paga.');
  if (!d.proposal_id && !(d.no_proposal_reason || '').trim()) e.push('Selecciona la propuesta aceptada o justifica por qué no hubo propuesta formal.');
  if (e.length) return err(e);
  const M = S().model();
  const acc = M.acById[o.account_id] || {};
  const prop = d.proposal_id ? S().get('proposals', d.proposal_id) : null;
  const links = (M.linksByOpp[oppId] || []).map(l => ({ name: (M.ctById[l.contact_id] || {}).name, title: (M.ctById[l.contact_id] || {}).title, roles: l.roles, stance: l.stance }));
  const payload = {
    account: { id: acc.id, name: acc.name, sector: acc.sector, size: acc.size },
    contacts: links, problem: o.problem, impact: o.impact, desired_result: o.desired_result, triggers: o.triggers,
    solution: o.solution, proposal: prop ? { id: prop.id, version: prop.version, scope: prop.scope, exclusions: prop.exclusions, value_net: prop.value_net, conditions: prop.conditions, promise: prop.promise, hours: prop.hours || [] } : null,
    value_net: v, value_total: A.num(d.value_total) ?? o.value_total ?? null, partner: o.partner_name || null, partner_agreement: o.partner_agreement || null,
    iva: billing === 'efectivo' ? 0 : Math.round(v * rate * 100) / 100, total: T, conditions: d.conditions || (prop && prop.conditions) || null, payment_terms: d.payment_terms || null,
    start_conditions: d.start_conditions || null, calendar: d.calendar || null, risks: d.risks || null, responsibles: d.responsibles || S().cfg.owner,
    promise: (prop && prop.promise) || (o.solution && o.solution.promise) || null, sales_motion: o.sales_motion, acquisition_channel: o.acquisition_channel,
  };
  if (d.start_date && d.end_date && d.end_date < d.start_date) return err('La fecha de fin del proyecto no puede ser anterior al inicio.');
  const senior = ((prop && prop.hours) || []).filter(h => h.profile === 'senior' && h.rate);
  const line = o.line || A.productLine((o.solution || {}).program) || 'arewa';
  /* concepto del proyecto: el nombre de la oportunidad sin el nombre del cliente al inicio */
  const tok = x => A.normName(x || '').split(' ').filter(Boolean).sort().join(' ');
  const parts = String(o.name || '').split(/\s+·\s+/);
  const concept = String(d.concept || '').trim() || (parts.length > 1 && acc.name && tok(parts[0]) === tok(acc.name) ? parts.slice(1).join(' · ') : null);
  const contract = S().put('contracts', { id: cid, opportunity_id: oppId, account_id: payerId, end_user: payerId !== o.account_id ? acc.name || null : null, concept, price_total: T, proposal_id: prop ? prop.id : null, value_net: v, value_total: payload.value_total, contracted_at: d.at, acceptance_doc: d.acceptance_doc, payload, handoff_status: 'pendiente de proyecto', previous_contract_id: o.previous_contract_id || null,
    line, billing, credit_days: d.credit_days === null || d.credit_days === undefined || d.credit_days === '' ? null : +d.credit_days, start_date: d.start_date || null, end_date: d.end_date || null,
    est_hours: senior.length ? A.sum(senior.map(h => +h.hours)) : null, est_variable: senior.length ? A.sum(senior.map(h => h.hours * h.rate)) : null }, 'handoff');
  if (O.ensureFolios) O.ensureFolios();
  if (prop) {
    S().patch('proposals', prop.id, { status: 'aceptada', accepted_at: d.at });
    for (const p of S().all('proposals').filter(p => p.opportunity_id === oppId && p.id !== prop.id && ['presentada', 'en_revision'].includes(p.status))) S().patch('proposals', p.id, { status: 'reemplazada' });
  }
  S().patch('opportunities', oppId, { stage: 'won', status: 'ganada', closed_at: d.at, value_net: v, acceptance_doc: d.acceptance_doc, cx_moments: Object.assign({}, o.cx_moments, { continuidad: true }) }, 'cierre ganado');
  hist(oppId, o.stage, 'won', d.at, { kind: 'cierre', evidence: d.acceptance_doc, reason: null, skipped: A.STAGE_IDX[o.stage] < 6 ? A.STAGES.slice(A.STAGE_IDX[o.stage] + 1).map(s => s.id) : [] });
  if (acc.id && acc.relation !== 'Socio / canal') S().patch('accounts', acc.id, { relation: 'Cliente activo' });
  const payer = payerId !== o.account_id ? S().get('accounts', payerId) : null;
  if (payer && (!payer.relation || payer.relation === 'Prospecto')) S().patch('accounts', payer.id, { relation: 'Cliente activo' });
  if (d.invite_cx) S().put('cx_feedback', { opportunity_id: oppId, moment: 'cierre_ganado', invited_at: A.today() });
  return { ok: true, contract };
};
/* borrar una oportunidad capturada por error o duplicada. Si ya es proyecto, primero se elimina la venta en Finanzas.
   Se borran sus seguimientos, tareas, propuestas, AOS e historial; los gastos quedan sin oportunidad; el lead de origen regresa a Leads. */
const OPP_CHILDREN = ['opp_contacts', 'stage_history', 'score_assessments', 'activities', 'tasks', 'proposals', 'cx_feedback', 'frictions', 'followup_assessments'];
O.oppLinks = function (oppId) {
  const n = {}; for (const c of OPP_CHILDREN) n[c] = S().all(c).filter(x => x.opportunity_id === oppId).length;
  return { n, contract: S().all('contracts').find(c => c.opportunity_id === oppId) || null, leads: S().all('leads').filter(l => l.opportunity_id === oppId) };
};
O.deleteOpp = function (oppId) {
  const o = S().get('opportunities', oppId); if (!o) return err('Oportunidad no encontrada');
  const L = O.oppLinks(oppId);
  if (L.contract) return err(`Esta oportunidad ya es el proyecto ${L.contract.folio || ''}. Si fue un error, elimina primero la venta en Finanzas: la oportunidad regresa al embudo y ahí ya se puede borrar.`.replace('  ', ' '));
  for (const c of OPP_CHILDREN) for (const x of S().all(c).filter(x => x.opportunity_id === oppId)) S().remove(c, x.id, 'oportunidad eliminada');
  for (const x of S().all('expenses').filter(x => x.opportunity_id === oppId)) S().patch('expenses', x.id, { opportunity_id: null }, 'oportunidad eliminada');
  for (const l of L.leads) S().patch('leads', l.id, { opportunity_id: null, status: 'conversacion', converted_at: null }, 'su oportunidad se eliminó');
  S().remove('opportunities', oppId, 'oportunidad eliminada');
  return { ok: true };
};
/* borrar un lead capturado por error; si ya se convirtió, se borra su oportunidad */
O.deleteLead = function (leadId) {
  const l = S().get('leads', leadId); if (!l) return err('Lead no encontrado');
  if (l.opportunity_id && S().get('opportunities', l.opportunity_id)) return err('Este lead ya es oportunidad: si fue un error, elimina la oportunidad y el lead regresa aquí.');
  for (const c of ['activities', 'tasks']) for (const x of S().all(c).filter(x => x.lead_id === leadId)) S().remove(c, x.id, 'lead eliminado');
  S().remove('leads', leadId, 'lead eliminado');
  return { ok: true };
};
O.addActivity = function (d) {
  if (!d.date) return err('Fecha requerida.');
  if (!(d.summary || '').trim()) return err('Resume lo entregado o conversado.');
  const a = S().put('activities', Object.assign({ owner: S().cfg.owner, relevance: 'plausible' }, d));
  if (d.opportunity_id && d.next_action && d.next_action_due) O.setNextStep(d.opportunity_id, { next_step: d.next_action, next_step_due: d.next_action_due, next_step_agreed: d.next_agreed });
  if (d.task_id) O.completeTask(d.task_id, { at: d.date, evidence: d.summary });
  if (d.lead_id && d.category !== 'interno') {
    const l = S().get('leads', d.lead_id);
    if (l && !l.first_response_at && d.category !== 'interno') S().patch('leads', l.id, { first_response_at: d.at_iso || A.nowISO(), status: l.status === 'nuevo' || l.status === 'pendiente' ? 'contactado' : l.status });
  }
  return { ok: true, activity: a };
};
O.addTask = function (d) {
  if (!(d.title || '').trim() || !d.due) return err('Un compromiso necesita descripción y vencimiento.');
  if (!['arewa', 'comprador'].includes(d.owner_side)) return err('Indica de quién es el compromiso (Arewá o comprador).');
  return { ok: true, task: S().put('tasks', Object.assign({ status: 'pendiente', owner: d.owner_side === 'arewa' ? S().cfg.owner : null }, d)) };
};
O.completeTask = (id, d) => { S().patch('tasks', id, { status: 'cumplido', completed_at: (d && d.at) || A.today(), evidence: (d && d.evidence) || null }, 'cumplido'); return { ok: true }; };
O.rescheduleTask = function (id, d) {
  if (!d.due || !(d.reason || '').trim()) return err('Reprogramar requiere nueva fecha y motivo.');
  const t = S().get('tasks', id);
  S().patch('tasks', id, { due: d.due, reschedules: [...(t.reschedules || []), { from: t.due, to: d.due, reason: d.reason, at: A.today() }] }, 'reprogramar');
  return { ok: true };
};
O.saveAOS = function (oppId, scores) {
  const clean2 = {};
  for (const f of A.AOS_FACTORS) {
    const s = scores[f.k] || {};
    const v = s.v === '' || s.v === null || s.v === undefined ? null : +s.v;
    if (v !== null && (v < 0 || v > 5 || isNaN(v))) return err('Cada factor va de 0 a 5 o N/D.');
    if (v !== null && !(s.ev || '').trim()) return err(`«${f.name}» necesita evidencia para puntuar.`);
    clean2[f.k] = { v, ev: v === null ? null : s.ev, date: v === null ? null : (s.date || A.today()) };
  }
  const cfg = S().cfg;
  return { ok: true, a: S().put('score_assessments', { opportunity_id: oppId, scores: clean2, weights: cfg.aosWeights, weights_version: cfg.aosVersion, assessed_at: A.nowISO(), actor: S().actor }) };
};
O.saveProposal = function (d) {
  if (!d.opportunity_id) return err('Sin oportunidad');
  const v = A.num(d.value_net);
  if (d.status !== 'borrador' && (v === null || v <= 0)) return err('Una propuesta presentada necesita importe neto.');
  if (d.status !== 'borrador' && !(d.scope || '').trim()) return err('Describe el alcance.');
  for (const h of d.hours || []) {
    if (h.profile === 'jr' && /coaching|consulting/i.test(h.activity)) return err('No se asigna coaching ni consulting autónomo a un perfil Jr.');
  }
  if (!d.id) {
    const vs = S().all('proposals').filter(p => p.opportunity_id === d.opportunity_id).map(p => p.version || 0);
    d.version = (vs.length ? Math.max(...vs) : 0) + 1;
  }
  d.value_net = v; d.iva = v === null ? null : Math.round(v * S().cfg.ivaRate * 100) / 100; d.currency = 'MXN';
  if (!d.folio) {
    const same = S().all('proposals').find(p => p.opportunity_id === d.opportunity_id && p.folio);
    if (same) d.folio = same.folio;
    else { const y = A.today().slice(0, 4); const n = S().all('proposals').filter(p => (p.folio || '').startsWith('COT-' + y)).map(p => +p.folio.split('-')[2] || 0); d.folio = `COT-${y}-${String((n.length ? Math.max(...n) : 0) + 1).padStart(3, '0')}`; }
  }
  d.tariff_version = S().cfg.tariffVersion;
  return { ok: true, p: S().put('proposals', d) };
};
O.handoffMarkdown = function (c) {
  const p = c.payload || {}; const L = [];
  L.push(`# Handoff · ${p.account && p.account.name}`, '', `Contratación: ${c.contracted_at} · Aceptación: ${c.acceptance_doc}`, `Importe neto atribuible a Arewá: ${A.fmtMoney(c.value_net)} MXN (IVA aparte: ${A.fmtMoney(p.iva)})` + (p.partner ? ` · Valor total del contrato: ${A.fmtMoney(p.value_total)} · Socio: ${p.partner}${p.partner_agreement ? ' (' + p.partner_agreement + ')' : ''}` : ''), '');
  L.push('## Necesidad', `- Problema: ${p.problem || 'N/D'}`, `- Impacto: ${p.impact || 'N/D'}`, `- Resultado esperado: ${p.desired_result || 'N/D'}`, '');
  const s = p.solution || {};
  L.push('## Solución', `- Tipo: ${s.kind || 'N/D'} · Programa: ${s.program || 'N/D'}`, `- Territorios: ${(s.territories || []).join(', ') || 'N/D'} · Etapas: ${(s.method_stages || []).join(', ') || 'N/D'}`, `- Formatos: ${(s.formats || []).join(', ') || 'N/D'} · Modelo económico: ${s.economic_model || 'N/D'}`, `- Promesa de impacto: ${p.promise || 'N/D'}`, '');
  if (p.proposal) L.push('## Propuesta aceptada', `- Versión ${p.proposal.version}: ${p.proposal.scope || ''}`, `- Exclusiones: ${p.proposal.exclusions || 'N/D'}`, `- Condiciones: ${p.conditions || 'N/D'}`, '');
  L.push('## Comité', ...(p.contacts || []).map(x => `- ${x.name}${x.title ? ' (' + x.title + ')' : ''}: ${(x.roles || []).map(A.roleName).join(', ')}`), '');
  L.push('## Operación', `- Condiciones de pago: ${p.payment_terms || 'N/D'}`, `- Condiciones de inicio: ${p.start_conditions || 'N/D'}`, `- Calendario: ${p.calendar || 'N/D'}`, `- Riesgos: ${p.risks || 'N/D'}`, `- Responsables: ${p.responsibles || 'N/D'}`, '', '_Generado por Arewá CRM. El proyecto se crea en el gestor de proyectos (módulo pendiente); este handoff no afirma que exista._');
  return L.join('\n');
};
})();
