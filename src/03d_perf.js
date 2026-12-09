/* Arewá OS · Performance de proyectos (AIS: Experiencia 10 · Aprendizaje 20 · Transferencia 30 · Resultados 40)
   Fuentes: encuesta anónima de participantes (un link por proyecto), link del líder del cliente (sus KPI y lo que
   observa) y captura de Orlando. N/A (fuera de alcance) ≠ pendiente (sin dato) ≠ 0 (resultado medido nulo). */
(function () {
const A = globalThis.A;
const O = A.ops, C = A.calc, S = () => A.S;

A.PERF_LEVELS = [
  { k: 'exp', name: 'Experiencia', w: 10, ev: 'E1 · percepción de participantes' },
  { k: 'learn', name: 'Aprendizaje', w: 20, ev: 'E1 · autoinforme de participantes' },
  { k: 'transfer', name: 'Transferencia', w: 30, ev: 'E3 · observado por el líder' },
  { k: 'results', name: 'Resultados', w: 40, ev: 'E4 · KPI del cliente' },
];
A.PERF_GROUP_Q = [
  { k: 'utility', lvl: 'exp', t: 'Lo que vimos es útil para mi trabajo.' },
  { k: 'facilitation', lvl: 'exp', t: 'La facilitación fue clara y me mantuvo participando.' },
  { k: 'pace', lvl: 'exp', t: 'El ritmo y la duración fueron adecuados.' },
  { k: 'recommend', lvl: 'exp', t: 'Lo recomendaría a un colega.' },
  { k: 'developed', lvl: 'learn', t: 'De acuerdo con lo que esperaba aprender, desarrollé nuevos conocimientos o habilidades.' },
  { k: 'apply', lvl: 'learn', t: 'Tengo claro cómo aplicarlo en mi trabajo.' },
];
A.PERF_LEADER_Q = [
  { k: 'applies', t: 'El equipo aplica lo visto en su trabajo diario.' },
  { k: 'changes', t: 'Veo cambios concretos en su forma de trabajar.' },
  { k: 'direction', t: 'Los resultados del área se mueven en la dirección acordada.' },
];
/* alcance sugerido por formato: conferencia mide experiencia; taller suma aprendizaje; acompañamiento suma transferencia y resultados */
A.perfScopeFor = function (formats) {
  const f = (formats || []).map(x => A.strip(String(x)).toLowerCase());
  const deep = f.some(x => /coaching|consultor|implementa|acompa/.test(x)), learn = deep || f.some(x => /taller|curso/.test(x));
  if (!f.length) return { exp: true, learn: true, transfer: false, results: false };
  return { exp: true, learn, transfer: deep, results: deep };
};
const n5 = v => (v >= 1 && v <= 5 ? (v - 1) / 4 * 100 : null);
const avg = xs => { const v = xs.filter(x => x !== null && x !== undefined && !isNaN(x)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
A.perfKpiProgress = function (k, last) {
  if (!k || last === null || last === undefined || k.baseline === null || k.baseline === undefined || k.target === null || k.target === undefined) return null;
  const span = +k.target - +k.baseline; if (!span) return null;
  return Math.max(0, Math.min(1, (+last - +k.baseline) / span));
};

/* cálculo por proyecto (contrato) */
C.perf = function (M, ctId) {
  const plan = (M.perfPlans || []).find(p => p.contract_id === ctId) || null;
  const scope = plan ? plan.scope : null;
  const R = (M.perfResponses || []).filter(r => r.contract_id === ctId);
  const Ob = (M.perfObs || []).filter(r => r.contract_id === ctId).sort((a, b) => (a.at || '').localeCompare(b.at || ''));
  const K = (M.perfKpis || []).filter(k => k.contract_id === ctId);
  const Ms = M.perfMeasures || [];
  const lv = {};
  const expQ = A.PERF_GROUP_Q.filter(q => q.lvl === 'exp').map(q => q.k), learnQ = A.PERF_GROUP_Q.filter(q => q.lvl === 'learn').map(q => q.k);
  const per = (keys) => avg(R.map(r => avg(keys.map(k => n5(r[k])))));
  lv.exp = { v: per(expQ), n: R.filter(r => expQ.some(k => r[k])).length };
  const before = avg(R.map(r => r.before)), after = avg(R.map(r => r.after));
  lv.learn = { v: per(learnQ), n: R.filter(r => learnQ.some(k => r[k])).length, before, after, gain: before !== null && after !== null ? after - before : null };
  const recent = Ob.slice(-3);
  lv.transfer = { v: avg(recent.map(o => avg([n5(o.applies), n5(o.changes)]))), n: Ob.length, last: Ob.length ? Ob[Ob.length - 1] : null };
  const kp = K.map(k => { const ms = Ms.filter(m => m.kpi_id === k.id).sort((a, b) => (a.at || '').localeCompare(b.at || '')); const last = ms.length ? ms[ms.length - 1] : null; return { k, last, ms, p: A.perfKpiProgress(k, last ? last.value : null) }; });
  lv.results = { v: avg(kp.map(x => x.p === null ? null : x.p * 100)), n: kp.filter(x => x.p !== null).length, kpis: kp };
  let wApp = 0, wHave = 0, sum = 0;
  for (const L of A.PERF_LEVELS) {
    const applies = scope ? !!scope[L.k] : false; lv[L.k].applies = applies; lv[L.k].w = L.w;
    if (!applies) continue; wApp += L.w;
    if (lv[L.k].v !== null && lv[L.k].v !== undefined) { wHave += L.w; sum += lv[L.k].v * L.w; }
  }
  const ais = wHave ? sum / wHave : null;
  const participants = plan && plan.participants ? +plan.participants : null;
  const flags = [];
  if (lv.exp.v !== null && lv.learn.v !== null && lv.exp.v >= 80 && lv.learn.v < 60) flags.push({ k: 'exp_hi_learn_lo', t: 'Satisfacción alta, aprendizaje bajo' });
  if (scope && scope.transfer && lv.learn.v !== null && lv.transfer.v !== null && lv.learn.v >= 70 && lv.transfer.v < 50) flags.push({ k: 'learn_hi_transfer_lo', t: 'Aprenden pero no aplican' });
  if (participants && plan.group_sent_at && A.diffDays(M.today, plan.group_sent_at) >= 3 && R.length / participants < 0.5) flags.push({ k: 'low_part', t: `Contestó ${R.length} de ${participants}` });
  return { plan, scope, lv, ais, coverage: wApp ? wHave / wApp : null, reach: wApp / 100, state: !plan ? 'sin_plan' : !wApp ? 'sin_alcance' : !wHave ? 'pendiente' : wHave === wApp ? 'completo' : 'provisional', participants, responses: R.length, flags };
};
C.perfAll = function (M) {
  const ids = new Set((M.perfPlans || []).map(p => p.contract_id));
  const rows = [...ids].map(id => Object.assign({ ct: M.contracts.find(c => c.id === id) }, C.perf(M, id))).filter(r => r.ct);
  const withAis = rows.filter(r => r.ais !== null);
  return { rows, ais: avg(withAis.map(r => r.ais)), n: withAis.length, complete: rows.filter(r => r.state === 'completo').length };
};

/* operaciones */
O.perfPlan = function (ctId, d) {
  const M = S().model(), ct = M.contracts.find(c => c.id === ctId); if (!ct) return { ok: false, errors: ['No existe el proyecto.'] };
  const id = 'pp-' + ctId, cur = S().get('perf_plans', id);
  const o = ct.opportunity_id ? M.oppById[ct.opportunity_id] : null;
  const scope = Object.assign({}, cur ? cur.scope : A.perfScopeFor(o && o.solution ? o.solution.formats : []), d.scope || {});
  if (!Object.values(scope).some(Boolean)) return { ok: false, errors: ['Marca al menos un nivel a medir.'] };
  const part = d.participants === undefined ? (cur ? cur.participants : null) : d.participants === null || d.participants === '' ? null : Math.max(1, Math.round(+d.participants));
  const doc = cur ? S().patch('perf_plans', id, { scope, participants: part }, 'performance: alcance')
    : S().put('perf_plans', { id, contract_id: ctId, opportunity_id: ct.opportunity_id || null, account_id: ct.account_id, scope, participants: part, group_code: null, group_published: false, group_closed: false, group_closed_synced: true, group_sent_at: null }, 'performance: plan');
  return { ok: true, plan: doc };
};
O.perfGroupLink = function (ctId) {
  let p = S().get('perf_plans', 'pp-' + ctId); if (!p) { const r = O.perfPlan(ctId, {}); if (!r.ok) return r; p = r.plan; }
  if (p.group_code && !p.group_closed) return { ok: true, plan: p, existing: true };
  return { ok: true, plan: S().patch('perf_plans', p.id, { group_code: A.cxCode(), group_published: false, group_closed: false, group_closed_synced: true }, 'performance: link de participantes') };
};
O.perfGroupClose = (ctId, closed) => { const p = S().get('perf_plans', 'pp-' + ctId); if (!p) return { ok: false }; return { ok: true, plan: S().patch('perf_plans', p.id, { group_closed: !!closed, group_closed_synced: false }, closed ? 'performance: link cerrado' : 'performance: link reabierto') }; };
O.perfGroupSent = ctId => { const p = S().get('perf_plans', 'pp-' + ctId); if (p && !p.group_sent_at) S().patch('perf_plans', p.id, { group_sent_at: A.today() }, 'performance: link enviado'); return { ok: true }; };
O.perfKpi = function (ctId, d) {
  const name = String(d.name || '').trim(); if (!name) return { ok: false, errors: ['Escribe el nombre del indicador.'] };
  const num = v => (v === '' || v === null || v === undefined ? null : +v);
  const k = { contract_id: ctId, name: name.slice(0, 80), unit: String(d.unit || '').trim().slice(0, 20), dir: d.dir === 'down' ? 'down' : 'up', baseline: num(d.baseline), baseline_at: d.baseline_at || null, target: num(d.target), target_at: d.target_at || null };
  if (k.baseline !== null && k.target !== null && ((k.dir === 'up' && k.target <= k.baseline) || (k.dir === 'down' && k.target >= k.baseline))) return { ok: false, errors: [`La meta debe ser ${k.dir === 'up' ? 'mayor' : 'menor'} que la línea base.`] };
  if (!S().get('perf_plans', 'pp-' + ctId)) O.perfPlan(ctId, {});
  const doc = d.id ? S().patch('perf_kpis', d.id, k, 'performance: KPI') : S().put('perf_kpis', k, 'performance: KPI');
  for (const l of S().all('perf_leaders').filter(x => x.contract_id === ctId)) S().patch('perf_leaders', l.id, { kpis_synced: false }, 'performance: KPI cambió');
  return { ok: true, kpi: doc };
};
O.perfMeasure = function (kpiId, d) {
  const k = S().get('perf_kpis', kpiId); if (!k) return { ok: false, errors: ['No existe el indicador.'] };
  const v = +d.value; if (d.value === '' || d.value === null || !isFinite(v)) return { ok: false, errors: ['Escribe el valor medido.'] };
  return { ok: true, m: S().put('perf_measures', { kpi_id: kpiId, contract_id: k.contract_id, value: v, at: d.at || A.today(), source: d.source || 'orlando', note: d.note || null, src_id: d.src_id || null }, 'performance: medición') };
};
O.perfObserve = function (ctId, d) {
  const o = { contract_id: ctId, at: d.at || A.today(), source: d.source || 'orlando', leader_id: d.leader_id || null, comment: d.comment ? String(d.comment).slice(0, 600) : null, src_id: d.src_id || null };
  let any = false; for (const q of A.PERF_LEADER_Q) { const v = +d[q.k]; o[q.k] = Number.isInteger(v) && v >= 1 && v <= 5 ? (any = true, v) : null; }
  if (!any) return { ok: false, errors: ['Califica al menos un enunciado.'] };
  return { ok: true, obs: S().put('perf_obs', o, 'performance: observación') };
};
O.perfLeader = function (ctId, contactId) {
  const M = S().model(), c = M.ctById[contactId]; if (!c) return { ok: false, errors: ['Falta el contacto.'] };
  const live = S().all('perf_leaders').find(x => x.contract_id === ctId && x.contact_id === contactId && !x.closed);
  if (live) return { ok: true, leader: live, existing: true };
  if (!S().get('perf_plans', 'pp-' + ctId)) O.perfPlan(ctId, {});
  return { ok: true, leader: S().put('perf_leaders', { contract_id: ctId, contact_id: contactId, code: A.cxCode(), first_name: A.firstName(c.name), published: false, kpis_synced: false, closed: false }, 'performance: link del líder') };
};
/* lo que llega de los links públicos: {id, code, kind, payload, created_at} */
O.perfIngest = function (rows) {
  const done = [];
  for (const r of rows || []) {
    const at = String(r.created_at || A.nowISO()).slice(0, 10), p = r.payload || {}, src = 'inbox-' + r.id;
    if (S().all('perf_responses').some(x => x.src_id === src) || S().all('perf_obs').some(x => x.src_id === src) || S().all('perf_measures').some(x => x.src_id === src)) { done.push(r.id); continue; }
    if (r.kind === 'grupo') {
      const plan = S().all('perf_plans').find(x => x.group_code === r.code); if (!plan) continue;
      const doc = { contract_id: plan.contract_id, at, src_id: src };
      for (const k of [...A.PERF_GROUP_Q.map(q => q.k), 'before', 'after']) { const v = +p[k]; doc[k] = Number.isInteger(v) && v >= 1 && v <= 5 ? v : null; }
      doc.valuable = p.valuable ? String(p.valuable).slice(0, 400) : null; doc.apply_first = p.apply_first ? String(p.apply_first).slice(0, 400) : null;
      S().put('perf_responses', doc, 'performance: respuesta de participante'); done.push(r.id);
    } else if (r.kind === 'lider') {
      const ld = S().all('perf_leaders').find(x => x.code === r.code); if (!ld) continue;
      if (A.PERF_LEADER_Q.some(q => p[q.k])) O.perfObserve(ld.contract_id, Object.assign({}, p, { at, source: 'lider', leader_id: ld.id, src_id: src }));
      for (const m of Array.isArray(p.measures) ? p.measures : []) { const k = S().get('perf_kpis', m.kpi_id); if (k && k.contract_id === ld.contract_id) O.perfMeasure(k.id, { value: m.value, at, source: 'lider', src_id: src }); }
      done.push(r.id);
    }
  }
  return { done };
};

/* sincronía con las tablas públicas (solo base real) */
A.perfSync = async function (force) {
  const ad = A.S && A.S.adapter; if (!ad || ad.kind !== 'supabase' || !ad.sb) return { ok: false, skipped: true };
  if (!force && A._perfSyncAt && Date.now() - A._perfSyncAt < 120000) return { ok: true, skipped: true };
  A._perfSyncAt = Date.now();
  const M = S().model(), label = ctId => { const ct = M.contracts.find(c => c.id === ctId) || {}; return String(ct.concept || (M.oppById[ct.opportunity_id] || {}).name || 'tu programa').slice(0, 120); };
  const kpiList = ctId => S().all('perf_kpis').filter(k => k.contract_id === ctId).map(k => ({ id: k.id, name: k.name, unit: k.unit || '', dir: k.dir, baseline: k.baseline, target: k.target }));
  const ok = e => !e || /duplicate|23505/.test(String(e.message) + e.code);
  for (const p of S().all('perf_plans').filter(x => x.group_code && !x.group_published)) {
    const { error } = await ad.sb.from('perf_public').insert({ code: p.group_code, organization_id: ad.org, kind: 'grupo', ref_id: p.id, project_label: label(p.contract_id), max_responses: p.participants ? Math.ceil(p.participants * 1.5) + 2 : 80 });
    if (!ok(error)) return { ok: false, error: error.message }; S().patch('perf_plans', p.id, { group_published: true }, 'performance publicada');
  }
  for (const p of S().all('perf_plans').filter(x => x.group_code && x.group_published && !x.group_closed_synced)) {
    const { error } = await ad.sb.from('perf_public').update({ closed: !!p.group_closed }).eq('code', p.group_code);
    if (error) return { ok: false, error: error.message }; S().patch('perf_plans', p.id, { group_closed_synced: true }, 'performance publicada');
  }
  for (const l of S().all('perf_leaders').filter(x => !x.published || !x.kpis_synced)) {
    const row = { project_label: label(l.contract_id), first_name: l.first_name, kpis: kpiList(l.contract_id), closed: !!l.closed };
    const { error } = l.published ? await ad.sb.from('perf_public').update(row).eq('code', l.code) : await ad.sb.from('perf_public').insert(Object.assign({ code: l.code, organization_id: ad.org, kind: 'lider', ref_id: l.id, max_responses: 50 }, row));
    if (!ok(error)) return { ok: false, error: error.message }; S().patch('perf_leaders', l.id, { published: true, kpis_synced: true }, 'performance publicada');
  }
  const { data, error } = await ad.sb.from('perf_inbox').select('id,code,kind,payload,created_at').eq('organization_id', ad.org).is('imported_at', null).order('id');
  if (error) return { ok: false, error: error.message };
  if (!data || !data.length) return { ok: true, n: 0 };
  const r = O.perfIngest(data);
  if (r.done.length) await ad.sb.from('perf_inbox').update({ imported_at: new Date().toISOString() }).in('id', r.done);
  if (r.done.length && A.render) A.render();
  return { ok: true, n: r.done.length };
};
})();
