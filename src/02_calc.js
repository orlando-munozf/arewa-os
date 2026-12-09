/* Arewá CRM · reglas y cálculos del Sales System (funciones puras) */
(function () {
const A = globalThis.A;
const C = (A.calc = {});

/* ---------- AOS: Arewá Opportunity Score ---------- */
C.aos = function (scores, weights) {
  scores = scores || {};
  let known = 0, sum = 0, total = 0; const missing = [];
  for (const f of A.AOS_FACTORS) {
    const w = +weights[f.k] || 0; total += w;
    const s = scores[f.k];
    const v = s && s.v !== null && s.v !== undefined && s.v !== '' ? +s.v : null;
    if (v === null || isNaN(v)) { missing.push(f.k); continue; }
    known += w; sum += (w * v) / 5;
  }
  if (!known) return { score: null, coverage: 0, complete: false, category: null, missing };
  const complete = missing.length === 0 && Math.abs(known - total) < 1e-9;
  const score = (100 * sum) / known;
  return { score, coverage: known / total, complete, category: complete ? C.aosCat(score) : null, missing };
};
C.aosCat = s => (s >= 80 ? 'A' : s >= 60 ? 'B' : s >= 40 ? 'C' : 'D');
C.AOS_ACTION = { A: 'Invertir en avance', B: 'Fortalecer brechas', C: 'Desarrollar sin sobrediseñar', D: 'Despriorizar con juicio humano' };
C.aosGaps = function (scores) {
  const out = [];
  for (const f of A.AOS_FACTORS) {
    const s = scores && scores[f.k]; const v = s && s.v !== null && s.v !== undefined ? +s.v : null;
    if (v === null) out.push({ k: f.k, name: f.name, v: null, action: 'Evaluar con evidencia: ' + f.gap.toLowerCase() });
    else if (v <= 3) out.push({ k: f.k, name: f.name, v, action: f.gap });
  }
  return out.sort((a, b) => (a.v === null ? -1 : a.v) - (b.v === null ? -1 : b.v));
};

/* ---------- etapas y estado ---------- */
C.isOpen = o => o && o.status === 'activa' && A.STAGE_IDX[o.stage] !== undefined;
C.prob = (o, cfg) => {
  if (!o) return null;
  if (o.stage === 'won') return 1;
  if (o.stage === 'lost') return 0;
  const p = cfg.probs && cfg.probs[o.stage];
  return p === undefined ? null : +p;
};
C.SIG = new Set(A.ACT_CATEGORIES.filter(c => c.sig).map(c => c.k));
C.inWait = (o, today) => !!(o && o.wait_until && o.wait_until >= today);

C.health = function (o, acts, cfg, today) {
  if (!o) return { k: 'nd', name: 'Sin información' };
  if (o.status === 'pausada') return { k: 'pausa', name: 'En pausa' };
  if (o.status === 'ganada') return { k: 'ganada', name: 'Ganada' };
  if (o.status === 'perdida') return { k: 'perdida', name: 'Perdida' };
  if (C.inWait(o, today)) return { k: 'espera', name: 'En espera acordada', until: o.wait_until };
  if (!o.next_step_due) return { k: 'sin_info', name: 'Sin siguiente paso' };
  if (o.next_step_due < today) return { k: 'vencida', name: 'Siguiente paso vencido', days: A.diffDays(today, o.next_step_due) };
  const last = C.lastSignificant(o, acts);
  const since = last ? A.diffDays(today, last) : null;
  if (since !== null && since > cfg.cadence.stallDays && !o.next_step_agreed) return { k: 'estancada', name: 'Estancada', days: since };
  if (A.diffDays(o.next_step_due, today) <= (cfg.cadence.soonDays || 2)) return { k: 'pendiente', name: 'Paso próximo', due: o.next_step_due };
  return { k: 'al_dia', name: 'Al día' };
};
C.lastSignificant = function (o, acts) {
  let last = null;
  for (const a of acts || []) if (C.SIG.has(a.category) && a.date && (!last || a.date > last)) last = a.date;
  if (!last) last = o.opened_at || A.isoToLocalDate(o.created_at) || null;
  return last;
};
C.stageEntered = function (o, hist) {
  let at = null;
  for (const h of hist || []) if (h.to_stage === o.stage && (!at || h.at >= at)) at = h.at;
  return at || o.adopted_at || o.opened_at || A.isoToLocalDate(o.created_at);
};
/* datos faltantes según la captura progresiva */
C.missing = function (o, ctx) {
  const out = []; const i = A.STAGE_IDX[o.stage];
  if (!C.isOpen(o)) return out;
  if (i >= 1) {
    if (o.value_net === null || o.value_net === undefined) out.push({ k: 'monto', t: 'Monto neto atribuible desconocido' });
    if (!o.expected_close) out.push({ k: 'cierre', t: 'Fecha probable de cierre desconocida' });
    if (!o.next_step || !o.next_step_due || !o.next_step_owner) out.push({ k: 'paso', t: 'Falta siguiente paso, fecha o responsable' });
    if (!ctx.aos || ctx.aos.score === null) out.push({ k: 'aos', t: 'AOS sin evaluar' });
  }
  if (i >= 2 && !(o.problem && o.impact && o.desired_result)) out.push({ k: 'disc', t: 'Problema, impacto o resultado deseado incompleto' });
  if (i >= 3 && !(o.solution && o.solution.kind && (o.solution.territories || []).length)) out.push({ k: 'sol', t: 'Solución sin clasificar' });
  if (i >= 4 && !ctx.hasProposal) out.push({ k: 'prop', t: 'Sin propuesta versionada' });
  if (i >= 4 && ctx.committee && ctx.committee.missingKey.length) out.push({ k: 'comite', t: 'Falta identificar: ' + ctx.committee.missingKey.map(A.roleName).join(' y ') });
  if (i >= 6 && !o.acceptance_evidence) out.push({ k: 'acept', t: 'Cierre comprometido sin evidencia de aceptación' });
  return out;
};

/* ---------- comité de compra ---------- */
C.defaultRelevantRoles = motion => (motion === 'transaccional' ? ['comprador', 'autorizador'] : ['promotor', 'evaluador', 'comprador', 'autorizador', 'implementador']);
C.committee = function (o, links) {
  const relevant = (o.roles_relevant && o.roles_relevant.length) ? o.roles_relevant : C.defaultRelevantRoles(o.sales_motion);
  const na = o.roles_na || [];
  const rel = relevant.filter(r => !na.includes(r));
  const covered = rel.filter(r => (links || []).some(l => (l.roles || []).includes(r)));
  const key = ['promotor', 'autorizador'].filter(r => rel.includes(r));
  const missingKey = key.filter(r => !covered.includes(r));
  return { relevant: rel, covered, coverage: rel.length ? covered.length / rel.length : null, missingKey, na };
};

/* ---------- VFS: Value Follow-up Score (experimental) ---------- */
C.dedupeActs = function (acts) {
  const seen = new Set(), out = [];
  for (const a of [...acts].sort((x, y) => (x.date || '').localeCompare(y.date || '') || (x.created_at || '').localeCompare(y.created_at || ''))) {
    const key = [a.date, a.value_type || a.category, A.normName(a.summary || '').slice(0, 80)].join('|');
    if (seen.has(key)) continue; seen.add(key); out.push(a);
  }
  return out;
};
C.vfs = function (o, acts, tasks, cfg, today, endDate) {
  const end = endDate || today, start = A.addDays(end, -(cfg.vfsWindow || 30) + 1);
  const w = cfg.vfsWeights;
  const subst = C.dedupeActs((acts || []).filter(a => C.SIG.has(a.category) && A.inRange(a.date, start, end)));
  const comps = {};
  if (subst.length) {
    comps.pertinence = { v: A.mean(subst.map(a => ({ explicita: 100, plausible: 50 }[a.relevance] || 0))), n: subst.length };
    comps.evidence = { v: A.mean(subst.map(a => (a.summary ? (a.result ? 100 : 50) : 0))), n: subst.length };
  } else { comps.pertinence = { v: null, n: 0 }; comps.evidence = { v: null, n: 0 }; }
  const due = (tasks || []).filter(t => t.owner_side === 'arewa' && t.status !== 'cancelado' && t.due && A.inRange(t.due, start, end) && t.due <= today);
  if (due.length) {
    const ok = due.filter(t => t.status === 'cumplido' && (t.completed_at || '9999') <= t.due).length;
    comps.compliance = { v: (100 * ok) / due.length, n: due.length, ok };
  } else comps.compliance = { v: null, n: 0 };
  const waiting = C.inWait(o, end);
  let clarity = 0;
  if (waiting) clarity = 100; else if (o.next_step && o.next_step_due && o.next_step_agreed) clarity = 100; else if (o.next_step && o.next_step_due) clarity = 50;
  comps.clarity = { v: clarity, n: 1 };
  const milestones = [];
  if (due.some(t => t.status === 'cumplido')) milestones.push('Compromiso cumplido');
  if (subst.some(a => a.category === 'valor' || a.category === 'compromiso')) milestones.push('Valor entregado');
  if (subst.some(a => a.value_type === 'facilitacion' && a.result === 'avance')) milestones.push('Decisión facilitada');
  const pushedDuringWait = waiting && (acts || []).some(a => a.category === 'intento' && o.wait_set_at && a.date >= o.wait_set_at && a.date <= end);
  if (waiting && !pushedDuringWait) milestones.push('Espera respetada');
  if (!subst.length && !due.length) {
    return { state: waiting ? 'espera' : 'nd', score: null, coverage: 0, comps, milestones, window: [start, end], n: 0 };
  }
  let num = 0, den = 0;
  for (const k of Object.keys(w)) { const c = comps[k]; if (c && c.v !== null) { num += w[k] * c.v; den += w[k]; } }
  const total = A.sum(Object.values(w));
  return { state: 'ok', score: den ? num / den : null, coverage: den / total, comps, milestones, window: [start, end], n: subst.length };
};

/* ---------- pipeline, forecast, cobertura ---------- */
C.pipeline = function (opps, cfg) {
  const open = opps.filter(C.isOpen);
  const known = open.filter(o => o.value_net !== null && o.value_net !== undefined);
  return {
    n: open.length, known: known.length, missing: open.length - known.length,
    total: A.sum(known.map(o => +o.value_net)),
    weighted: A.sum(known.map(o => +o.value_net * C.prob(o, cfg))),
  };
};
C.forecast = function (opps, cfg, today, sim) {
  sim = sim || {};
  const open = opps.filter(C.isOpen);
  const bands = [
    { k: 'vencida', name: 'Cierre ya vencido', from: null, to: A.addDays(today, -1), w: 0, v: 0, n: 0 },
    { k: 'b30', name: '0–30 días', from: today, to: A.addDays(today, 30), w: 0, v: 0, n: 0 },
    { k: 'b60', name: '31–60 días', from: A.addDays(today, 31), to: A.addDays(today, 60), w: 0, v: 0, n: 0 },
    { k: 'b90', name: '61–90 días', from: A.addDays(today, 61), to: A.addDays(today, 90), w: 0, v: 0, n: 0 },
    { k: 'mas', name: 'Más de 90 días', from: A.addDays(today, 91), to: null, w: 0, v: 0, n: 0 },
  ];
  const rows = [], excluded = [];
  for (const o of open) {
    let v = o.value_net === null || o.value_net === undefined ? null : +o.value_net;
    let d = o.expected_close || null;
    let p = C.prob(o, cfg);
    if (sim.valuePct && v !== null) v = v * (1 + sim.valuePct / 100);
    if (sim.shiftDays && d) d = A.addDays(d, sim.shiftDays);
    if (sim.probs && sim.probs[o.stage] !== undefined && sim.probs[o.stage] !== '') p = +sim.probs[o.stage];
    if (v === null || !d) { excluded.push({ o, why: v === null && !d ? 'Sin monto ni fecha' : v === null ? 'Sin monto' : 'Sin fecha de cierre' }); continue; }
    const b = bands.find(b => (b.from === null || d >= b.from) && (b.to === null || d <= b.to));
    b.w += v * p; b.v += v; b.n++;
    rows.push({ o, v, d, p, w: v * p, band: b.k });
  }
  const cum = { c30: bands[1].w, c60: bands[1].w + bands[2].w, c90: bands[1].w + bands[2].w + bands[3].w };
  return { bands, cum, rows, excluded, nOpen: open.length };
};
/* pronóstico por mes calendario: este mes, los 2 siguientes y los 6 siguientes (sin contar este) */
C.oppLine = o => o.line || A.productLine((o.solution || {}).program) || 'arewa';
C.stageSince = (o, hist) => { const h = (hist || []).filter(x => x.to_stage === o.stage && x.kind !== 'estado').sort((x, y) => (y.at || '').localeCompare(x.at || ''))[0]; return (h && h.at) || o.opened_at || null; };
C.forecastMonths = function (M, today) {
  const cfg = M.cfg, ms = A.monthStart(today), mn = s => A.MESES[+s.slice(5, 7) - 1];
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const win = (k, a, b, name) => ({ k, a, b, name, won: 0, wonN: 0, w: 0, v: 0, n: 0, byLine: {}, wonByLine: {}, rows: [], target: C.targetFor(M.targets, a, b) });
  const n1 = A.addMonths(ms, 1);
  const W = [win('m0', ms, A.monthEnd(ms), cap(A.MESES_L[+ms.slice(5, 7) - 1])),
    win('m2', n1, A.monthEnd(A.addMonths(ms, 2)), cap(mn(n1)) + '–' + cap(mn(A.addMonths(ms, 2)))),
    win('m6', n1, A.monthEnd(A.addMonths(ms, 6)), cap(mn(n1)) + '–' + cap(mn(A.addMonths(ms, 6))))];
  for (const c of M.contracts) for (const x of W) if (A.inRange(c.contracted_at, x.a, x.b)) { const v = +c.value_net || 0, l = c.line || 'arewa'; x.won += v; x.wonN++; x.wonByLine[l] = (x.wonByLine[l] || 0) + v; }
  const open = M.opps.filter(C.isOpen), excluded = [], overdue = [], stalled = [];
  const stallDays = (cfg.cadence && cfg.cadence.stageStallDays) || 30;
  for (const o of open) {
    const v = o.value_net === null || o.value_net === undefined ? null : +o.value_net, d = o.expected_close || null, p = C.prob(o, cfg) || 0, line = C.oppLine(o);
    const since = C.stageSince(o, M.histByOpp[o.id]), age = since ? A.diffDays(today, since) : null;
    if (age !== null && age > stallDays) stalled.push({ o, age, since });
    if (d && d < today) overdue.push({ o, d, days: A.diffDays(today, d), counted: d >= ms });
    if (v === null || !d) { excluded.push({ o, why: v === null && !d ? 'Sin monto ni fecha' : v === null ? 'Sin monto' : 'Sin fecha de cierre' }); continue; }
    for (const x of W) if (A.inRange(d, x.a, x.b)) { x.w += v * p; x.v += v; x.n++; x.byLine[line] = (x.byLine[line] || 0) + v * p; x.rows.push({ o, v, p, w: v * p, d, line }); }
  }
  for (const x of W) { x.rows.sort((r, s) => s.w - r.w); x.gap = x.target === null ? null : x.target - x.won - x.w; }
  overdue.sort((a, b) => b.days - a.days); stalled.sort((a, b) => b.age - a.age);
  return { W, excluded, overdue, stalled, stallDays, nOpen: open.length };
};
C.wonInPeriod = function (contracts, a, b) {
  const list = contracts.filter(c => A.inRange(c.contracted_at, a, b));
  return { n: list.length, value: A.sum(list.map(c => +c.value_net || 0)), list };
};
C.targetFor = function (targets, a, b) {
  // suma las metas mensuales cuyo mes cae dentro del periodo; null si no hay ninguna
  const t = targets.filter(t => t.period && t.period >= A.monthKey(a) && t.period <= A.monthKey(b));
  if (!t.length) return null;
  const byMonth = {}; for (const x of t) { if (!byMonth[x.period] || (x.version || 0) >= (byMonth[x.period].version || 0)) byMonth[x.period] = x; }
  return A.sum(Object.values(byMonth).map(x => +x.target_net || 0));
};
C.coverage = function (opps, contracts, targets, cfg, a, b, sim) {
  const target = C.targetFor(targets, a, b);
  const won = C.wonInPeriod(contracts, a, b);
  const open = opps.filter(C.isOpen);
  let weighted = 0, used = 0, excl = 0, nInPeriod = 0;
  for (const o of open) {
    let d = o.expected_close; if (d && sim && sim.shiftDays) d = A.addDays(d, sim.shiftDays);
    let v = o.value_net === null || o.value_net === undefined ? null : +o.value_net; if (v !== null && sim && sim.valuePct) v *= 1 + sim.valuePct / 100;
    let p = C.prob(o, cfg); if (sim && sim.probs && sim.probs[o.stage] !== undefined && sim.probs[o.stage] !== '') p = +sim.probs[o.stage];
    if (!d || v === null) { excl++; continue; }
    if (!A.inRange(d, a, b)) continue;
    nInPeriod++; weighted += v * p; used++;
  }
  if (target === null) return { state: 'nd', why: 'Sin meta comercial registrada para el periodo', target: null, won, weighted, excluded: excl, used };
  const pending = target - won.value;
  if (pending <= 0) return { state: 'cubierta', target, won, pending, weighted, excluded: excl, used, ratio: null };
  return { state: 'ok', target, won, pending, weighted, ratio: weighted / pending, excluded: excl, used };
};
C.winRate = function (opps, a, b) {
  const w = opps.filter(o => o.stage === 'won' && A.inRange(o.closed_at, a, b)).length;
  const l = opps.filter(o => o.stage === 'lost' && A.inRange(o.closed_at, a, b) && !o.historic_unverified).length;
  return { won: w, lost: l, rate: w + l ? w / (w + l) : null };
};
C.cycle = function (opps, a, b) {
  const d = opps.filter(o => o.stage === 'won' && o.opened_at && o.closed_at && (!a || A.inRange(o.closed_at, a, b))).map(o => A.diffDays(o.closed_at, o.opened_at));
  return { n: d.length, median: A.median(d), mean: A.mean(d) };
};
C.ticket = function (contracts, a, b) {
  const w = C.wonInPeriod(contracts, a, b);
  return { n: w.n, value: w.n ? w.value / w.n : null };
};
C.conversion = function (opps, hist, a, b) {
  const byOpp = A.groupBy(hist, h => h.opportunity_id);
  const oppById = Object.fromEntries(opps.map(o => [o.id, o]));
  const res = A.STAGES.map(s => ({ stage: s.id, name: s.short, entries: 0, advanced: 0, skippedNext: 0, lost: 0, pending: 0, paused: 0, rate: null }));
  for (const [oid, hs] of Object.entries(byOpp)) {
    const o = oppById[oid]; if (!o) continue;
    const seq = hs.filter(h => h.to_stage && h.kind !== 'estado').sort((x, y) => (x.at || '').localeCompare(y.at || '') || (x.created_at || '').localeCompare(y.created_at || ''));
    A.STAGES.forEach((s, k) => {
      const firstIdx = seq.findIndex(h => h.to_stage === s.id);
      if (firstIdx < 0) return;
      const h0 = seq[firstIdx];
      if (!A.inRange(h0.at, a, b)) return;
      const r = res[k]; r.entries++;
      const later = seq.slice(firstIdx + 1);
      const adv = later.find(h => h.to_stage === 'won' || (A.STAGE_IDX[h.to_stage] !== undefined && A.STAGE_IDX[h.to_stage] > k));
      const lost = later.find(h => h.to_stage === 'lost');
      if (adv && (!lost || adv.at <= lost.at)) {
        r.advanced++;
        const nextIdx = adv.to_stage === 'won' ? A.STAGES.length : A.STAGE_IDX[adv.to_stage];
        if (nextIdx > k + 1) r.skippedNext++;
      } else if (lost) r.lost++;
      else if (o.status === 'pausada') r.paused++;
      else r.pending++;
    });
  }
  for (const r of res) { const el = r.advanced + r.lost; r.eligible = el; r.rate = el ? r.advanced / el : null; }
  return res;
};
C.lossPareto = function (opps, a, b) {
  const lost = opps.filter(o => o.stage === 'lost' && (!a || A.inRange(o.closed_at, a, b)));
  const g = A.groupBy(lost, o => o.loss_reason || 'Sin motivo registrado');
  const rows = Object.entries(g).map(([k, v]) => ({ reason: k, n: v.length, value: A.sum(v.map(o => +o.value_net || 0)), unknownValue: v.filter(o => o.value_net === null || o.value_net === undefined).length }));
  rows.sort((x, y) => y.n - x.n || y.value - x.value);
  let acc = 0; const tot = A.sum(rows.map(r => r.n));
  for (const r of rows) { acc += r.n; r.cum = tot ? acc / tot : 0; }
  return { rows, total: tot };
};

/* ---------- experiencia de compra (CX comercial) ---------- */
C.cx = function (fb) {
  const valid = v => v !== null && v !== undefined && v !== '' && +v >= 1 && +v <= 5;
  const invited = fb.filter(f => f.invited_at).length;
  const responded = fb.filter(f => A.CX_ATTRS.some(x => valid(f[x.k])) || valid(f.csat));
  const all = [];
  const attrs = A.CX_ATTRS.map(x => {
    const vals = responded.map(f => f[x.k]).filter(valid).map(Number);
    all.push(...vals);
    const dist = [1, 2, 3, 4, 5].map(k => vals.filter(v => v === k).length);
    return { k: x.k, name: x.short, n: vals.length, mean: A.mean(vals), dist, index: vals.length ? ((A.mean(vals) - 1) / 4) * 100 : null };
  });
  const cs = responded.map(f => f.csat).filter(valid).map(Number);
  const easy = responded.map(f => f.easy).filter(valid).map(Number);
  const mean = A.mean(all);
  return {
    n: responded.length, invited, responseRate: invited ? responded.length / invited : null,
    index: mean === null ? null : ((mean - 1) / 4) * 100, attrs,
    csat: cs.length ? cs.filter(v => v >= 4).length / cs.length : null, csatN: cs.length,
    ces: easy.length ? A.mean(easy) : null,
    comments: responded.filter(f => f.comment).map(f => ({ c: f.comment, moment: f.moment, at: f.responded_at, opp: f.opportunity_id })),
  };
};

/* ---------- Meta Ads ---------- */
C.spendInPeriod = function (spend, a, b) {
  let total = 0, rows = 0;
  for (const s of spend) {
    if (!s.period_start || !s.period_end || s.amount === null || s.amount === undefined) continue;
    const ps = s.period_start, pe = s.period_end;
    const os = ps > a ? ps : a, oe = pe < b ? pe : b;
    if (oe < os) continue;
    const days = A.diffDays(pe, ps) + 1, ov = A.diffDays(oe, os) + 1;
    total += (+s.amount * ov) / days; rows++;
  }
  return rows ? total : null;
};
C.metaAds = function (M, a, b) {
  const cfg = M.cfg;
  const leads = M.leads.filter(l => l.channel === 'Meta Ads' && A.inRange(A.isoToLocalDate(l.entered_at), a, b));
  const valid = leads.filter(l => l.valid === true), invalid = leads.filter(l => l.valid === false), unknown = leads.filter(l => l.valid !== true && l.valid !== false);
  const convOpps = leads.filter(l => l.opportunity_id).map(l => M.oppById[l.opportunity_id]).filter(Boolean);
  const reachedQualified = convOpps.filter(o => {
    const hs = M.histByOpp[o.id] || [];
    return o.stage === 'won' || (A.STAGE_IDX[o.stage] || 0) >= 1 || hs.some(h => (A.STAGE_IDX[h.to_stage] || 0) >= 1 || h.to_stage === 'won');
  });
  const won = convOpps.filter(o => o.stage === 'won');
  const wonNew = won.filter(o => o.account_type !== 'existente');
  const wonValue = A.sum(won.map(o => +o.value_net || 0));
  const spend = C.spendInPeriod(M.spend, a, b);
  const resp = leads.filter(l => l.first_response_at).map(l => A.bizHoursBetween(l.entered_at, l.first_response_at, cfg.businessHours));
  const now = A.nowISO();
  const waiting = leads.filter(l => !l.first_response_at && !['descalificado', 'convertido'].includes(l.status));
  const late = waiting.filter(l => A.bizHoursBetween(l.entered_at, now, cfg.businessHours) > cfg.cadence.metaAdsHours);
  const d = (x, y) => (x === null || !y ? null : x / y);
  return {
    leads: leads.length, valid: valid.length, invalid: invalid.length, unknown: unknown.length,
    converted: convOpps.length, qualified: reachedQualified.length, won: won.length, wonNew: wonNew.length, wonValue,
    spend, cpl: d(spend, valid.length), cpql: d(spend, reachedQualified.length), cac: d(spend, wonNew.length),
    roas: spend ? wonValue / spend : null,
    leadToOpp: leads.length ? convOpps.length / leads.length : null,
    oppToWon: convOpps.length ? won.length / convOpps.length : null,
    respMedian: A.median(resp), respN: resp.length, respInSla: resp.length ? resp.filter(h => h <= cfg.cadence.metaAdsHours).length / resp.length : null,
    late, waiting,
  };
};

/* ---------- SLA de primera respuesta de leads ---------- */
C.leadSla = function (l, cfg) {
  const meta = l.channel === 'Meta Ads';
  const limitH = meta ? cfg.cadence.metaAdsHours : (cfg.cadence.directBizDays || 1) * (cfg.businessHours.end - cfg.businessHours.start);
  if (l.first_response_at) {
    const h = A.bizHoursBetween(l.entered_at, l.first_response_at, cfg.businessHours);
    return { done: true, hours: h, ok: h <= limitH, limitH, meta };
  }
  if (['descalificado', 'convertido', 'nurturing'].includes(l.status)) return { done: true, hours: null, ok: null, limitH, meta };
  const h = A.bizHoursBetween(l.entered_at, A.nowISO(), cfg.businessHours);
  return { done: false, hours: h, ok: h <= limitH, late: h > limitH, limitH, meta };
};

/* ---------- deduplicación asistida ---------- */
C.matchAccounts = function (name, accounts, exceptId) {
  if (!name) return [];
  return accounts.filter(a => a.id !== exceptId).map(a => ({ a, s: A.similarity(name, a.name) }))
    .filter(x => x.s >= 0.72).sort((x, y) => y.s - x.s).slice(0, 5)
    .map(x => ({ id: x.a.id, name: x.a.name, s: x.s, level: x.s >= 0.9 ? 'probable' : 'posible', historic: !!x.a.historic }));
};
C.matchContacts = function (q, contacts, exceptId) {
  const out = [];
  const em = A.normEmail(q.email), ph = A.normPhone(q.phone);
  for (const c of contacts) {
    if (c.id === exceptId) continue;
    let level = null, why = '';
    if (em && A.normEmail(c.email) === em) { level = 'exacto'; why = 'Mismo correo'; }
    else if (ph && ph.length >= 10 && A.normPhone(c.phone) === ph) { level = 'probable'; why = 'Mismo teléfono'; }
    else if (q.name && A.similarity(q.name, c.name) >= 0.9 && (!q.account_id || q.account_id === c.account_id)) { level = 'posible'; why = 'Nombre muy parecido'; }
    if (level) out.push({ id: c.id, name: c.name, level, why });
  }
  return out.slice(0, 5);
};
C.matchLeads = function (q, leads, exceptId) {
  const out = [];
  const em = A.normEmail(q.email), ph = A.normPhone(q.phone);
  for (const l of leads) {
    if (l.id === exceptId) continue;
    let why = '';
    if (q.external_id && l.external_id && q.external_id === l.external_id) why = 'Mismo ID externo';
    else if (em && A.normEmail(l.email) === em) why = 'Mismo correo';
    else if (ph && ph.length >= 10 && A.normPhone(l.phone) === ph) why = 'Mismo teléfono';
    if (why) out.push({ id: l.id, name: l.contact_name || l.company || 'Lead', why, status: l.status });
  }
  return out;
};

/* ---------- requisitos de calificación por etapa ---------- */
C.aosGate = (cfg, stage) => ((cfg.aosGates || {})[stage] || []).filter(k => A.AOS_FACTORS.some(f => f.k === k));
C.aosMissing = (scores, keys) => keys.filter(k => !scores || !scores[k] || scores[k].v === null || scores[k].v === undefined || scores[k].v === '');
C.aosGateError = (cfg, stage, scores) => {
  const miss = C.aosMissing(scores, C.aosGate(cfg, stage));
  if (!miss.length) return null;
  const s = A.stageById(stage);
  return `Para ${stage === 's01' ? 'crear la oportunidad' : 'pasar a ' + s.n + ' ' + s.short} califica en AOS: ${miss.map(k => A.AOS_FACTORS.find(f => f.k === k).name).join(', ')}.`;
};

/* sugerencias AOS a partir de datos ya capturados (tú confirmas; nunca se guardan solas) */
C.aosSuggest = function (ctx, cfg) {
  const out = {};
  const needs = [...(cfg.cat.needs.arewa || []), ...(cfg.cat.needs.core || [])].filter(x => x !== 'Otro');
  if (ctx.need_cat && ctx.sector) {
    const pri = (cfg.dict.prioritySectors || []).includes(ctx.sector), cat = needs.includes(ctx.need_cat);
    const v = pri && cat ? (ctx.existing ? 5 : 4) : pri ? 3 : cat ? 2 : 1;
    out.fit = { v, why: `${pri ? 'sector prioritario' : 'sector no prioritario'}, necesidad ${cat ? 'de catálogo' : 'a medida'}${v === 5 ? ', cliente o referido' : ''}` };
  }
  const links = ctx.links || [];
  if (links.length) {
    const has = (r, st) => links.some(l => (l.roles || []).some(x => r.includes(x)) && (!st || l.stance === st));
    if (has(['autorizador', 'comprador'], 'en_contra')) out.commitment = { v: 0, why: 'decisor en contra' };
    else if (has(['autorizador', 'comprador'], 'a_favor')) out.commitment = { v: 4, why: 'decisor identificado y a favor' };
    else if (links.some(l => (l.roles || []).includes('promotor') && l.stance !== 'en_contra')) out.commitment = { v: 3, why: 'promotor interno en el comité' };
    else out.commitment = { v: 2, why: 'solo contactos sin rol clave' };
  }
  if (ctx.expected_close && !ctx.close_unknown) {
    const d = A.diffDays(ctx.expected_close, ctx.today);
    if (d >= 0) out.timing = d <= 60 ? { v: 4, why: `decisión en ${d} días` } : d <= 120 ? { v: 3, why: `decisión en ${d} días` } : d <= 365 ? { v: 2, why: 'este año, sin fecha cercana' } : { v: 1, why: 'más de un año' };
  }
  return out;
};

/* ---------- modelo derivado ---------- */
A.buildModel = function (data, cfg, today) {
  const arr = c => Object.values(data[c] || {}).filter(x => !x.deleted_at);
  const M = { cfg, today, _data: data };
  M.accounts = arr('accounts'); M.contacts = arr('contacts'); M.leads = arr('leads'); M.opps = arr('opportunities');
  M.acts = arr('activities'); M.tasks = arr('tasks'); M.links = arr('opp_contacts'); M.hist = arr('stage_history');
  M.assess = arr('score_assessments'); M.props = arr('proposals'); M.cxfb = arr('cx_feedback'); M.cxInvites = arr('cx_invites'); M.perfPlans = arr('perf_plans'); M.perfKpis = arr('perf_kpis'); M.perfMeasures = arr('perf_measures'); M.perfResponses = arr('perf_responses'); M.perfObs = arr('perf_obs'); M.perfLeaders = arr('perf_leaders'); M.frictions = arr('frictions');
  M.campaigns = arr('campaigns'); M.spend = arr('ad_spend'); M.contracts = arr('contracts'); M.targets = arr('targets');
  M.batches = arr('import_batches'); M.srcRecords = arr('source_records'); M.fups = arr('followup_assessments');
  const by = (xs, k) => A.groupBy(xs.filter(x => x[k]), x => x[k]);
  M.acById = Object.fromEntries(M.accounts.map(x => [x.id, x]));
  M.ctById = Object.fromEntries(M.contacts.map(x => [x.id, x]));
  M.oppById = Object.fromEntries(M.opps.map(x => [x.id, x]));
  M.leadById = Object.fromEntries(M.leads.map(x => [x.id, x]));
  M.actsByOpp = by(M.acts, 'opportunity_id'); M.actsByLead = by(M.acts, 'lead_id'); M.actsByAcc = by(M.acts, 'account_id');
  M.tasksByOpp = by(M.tasks, 'opportunity_id'); M.linksByOpp = by(M.links, 'opportunity_id'); M.linksByCt = by(M.links, 'contact_id');
  M.histByOpp = by(M.hist, 'opportunity_id'); M.propsByOpp = by(M.props, 'opportunity_id'); M.cxByOpp = by(M.cxfb, 'opportunity_id');
  M.ctByAcc = by(M.contacts, 'account_id'); M.oppsByAcc = by(M.opps, 'account_id'); M.contractByOpp = Object.fromEntries(M.contracts.map(c => [c.opportunity_id, c]));
  M.aosHist = by(M.assess, 'opportunity_id');
  for (const k in M.aosHist) M.aosHist[k].sort((x, y) => (y.assessed_at || '').localeCompare(x.assessed_at || ''));
  M.ov = {};
  for (const o of M.opps) {
    const acts = M.actsByOpp[o.id] || [], tasks = M.tasksByOpp[o.id] || [], links = M.linksByOpp[o.id] || [];
    const last = (M.aosHist[o.id] || [])[0];
    const aos = last ? C.aos(last.scores, last.weights || cfg.aosWeights) : { score: null, coverage: 0, complete: false, category: null, missing: A.AOS_FACTORS.map(f => f.k) };
    const committee = C.committee(o, links);
    const props = M.propsByOpp[o.id] || [];
    const v = {
      prob: C.prob(o, cfg), aos, aosAssessment: last || null, committee,
      health: C.health(o, acts, cfg, today), lastSig: C.lastSignificant(o, acts),
      enteredAt: C.stageEntered(o, M.histByOpp[o.id]),
      ownOverdue: tasks.filter(t => t.owner_side === 'arewa' && t.status === 'pendiente' && t.due && t.due < today),
      ownOpen: tasks.filter(t => t.owner_side === 'arewa' && t.status === 'pendiente'),
      buyerOpen: tasks.filter(t => t.owner_side === 'comprador' && t.status === 'pendiente'),
      vfs: C.isOpen(o) || o.status === 'pausada' ? C.vfs(o, acts, tasks, cfg, today) : null,
      hasProposal: props.some(p => p.status !== 'borrador'),
      props,
    };
    v.age = v.enteredAt ? A.diffDays(today, v.enteredAt) : null;
    v.missing = C.missing(o, { aos, hasProposal: v.hasProposal, committee });
    M.ov[o.id] = v;
  }
  return M;
};

/* ---------- centro de prioridades ---------- */
C.nineBox = function (M) {
  const n = M.cfg.nine;
  const rows = [{ k: 'alto', name: `AOS alto ≥${n.aosHigh}`, acts: ['Desarrollar', 'Acelerar', 'Priorizar'] },
    { k: 'medio', name: `AOS medio ${n.aosLow}–<${n.aosHigh}`, acts: ['Explorar', 'Fortalecer', 'Cerrar'] },
    { k: 'bajo', name: `AOS bajo <${n.aosLow}`, acts: ['Despriorizar', 'Revisar', 'Validar'] }];
  const cols = [{ k: 'baja', name: `Prob. baja <${Math.round(n.pLow * 100)}%` }, { k: 'media', name: `Prob. media ${Math.round(n.pLow * 100)}–<${Math.round(n.pHigh * 100)}%` }, { k: 'alta', name: `Prob. alta ≥${Math.round(n.pHigh * 100)}%` }];
  const cells = {}; rows.forEach(r => cols.forEach(c => (cells[r.k + '|' + c.k] = { opps: [], value: 0, unknown: 0 })));
  const incomplete = [];
  for (const o of M.opps.filter(C.isOpen)) {
    const v = M.ov[o.id];
    if (!v.aos.complete) { incomplete.push(o); continue; }
    const r = v.aos.score >= n.aosHigh ? 'alto' : v.aos.score >= n.aosLow ? 'medio' : 'bajo';
    const c = v.prob >= n.pHigh ? 'alta' : v.prob >= n.pLow ? 'media' : 'baja';
    const cell = cells[r + '|' + c]; cell.opps.push(o);
    if (o.value_net === null || o.value_net === undefined) cell.unknown++; else cell.value += +o.value_net;
  }
  return { rows, cols, cells, incomplete };
};

/* movimientos recomendados: reglas transparentes (máximo 3, sin rellenar) */
C.moves = function (M, horizon) {
  const t = M.today, cfg = M.cfg, out = [];
  const end = horizon === 'semana' ? A.addDays(t, 7) : t;
  for (const l of M.leads) {
    if (l.first_response_at || ['convertido', 'descalificado', 'nurturing'].includes(l.status)) continue;
    const sla = C.leadSla(l, cfg);
    if (sla.late || horizon === 'semana') {
      out.push({ score: sla.meta ? 3.2 : 2.2, kind: 'lead', id: l.id, title: `Responder a ${l.contact_name || l.company || 'lead nuevo'}`, why: `Lead de ${l.channel || 'canal sin registrar'} sin primera respuesta humana (${A.fmtNum(sla.hours, 1)} h hábiles; objetivo ${sla.limitH} h)`, account: l.company, due: A.isoToLocalDate(l.entered_at), action: 'Registrar respuesta' });
    }
  }
  for (const o of M.opps.filter(C.isOpen)) {
    const v = M.ov[o.id]; const ac = M.acById[o.account_id];
    let s = 0; const why = []; let title = null, due = null, action = 'Abrir';
    if (v.ownOverdue.length) { s += 3; why.push(`${v.ownOverdue.length} compromiso${v.ownOverdue.length > 1 ? 's' : ''} propio${v.ownOverdue.length > 1 ? 's' : ''} vencido${v.ownOverdue.length > 1 ? 's' : ''}`); title = 'Cumplir: ' + v.ownOverdue[0].title; due = v.ownOverdue[0].due; action = 'Marcar cumplido'; }
    if (v.health.k === 'vencida') { s += 2; why.push(`Siguiente paso vencido hace ${v.health.days} días`); title = title || o.next_step; due = due || o.next_step_due; action = action === 'Abrir' ? 'Registrar seguimiento' : action; }
    else if (o.next_step_due && A.inRange(o.next_step_due, t, end) && !C.inWait(o, t)) { s += horizon === 'semana' ? 1 : 1.5; why.push(`Siguiente paso ${A.fmtRel(o.next_step_due)}`); title = title || o.next_step; due = due || o.next_step_due; }
    if (o.wait_until && A.inRange(o.wait_until, A.addDays(t, -3), end)) { s += 1.5; why.push(`Termina la espera acordada (${A.fmtRel(o.wait_until)})`); title = title || 'Revisar detonante acordado'; due = due || o.wait_until; }
    if (v.health.k === 'sin_info' && A.STAGE_IDX[o.stage] >= 1) { s += 1.5; why.push('Sin siguiente paso acordado'); title = title || 'Acordar siguiente paso'; action = 'Definir paso'; }
    if (v.health.k === 'estancada') { s += 1; why.push(`Sin interacción significativa en ${v.health.days} días`); title = title || 'Aportar valor pertinente'; }
    if (s === 0) continue;
    if (o.expected_close && A.inRange(o.expected_close, t, A.addDays(t, 7))) { s += 1; why.push('Decisión prevista esta semana'); }
    if (o.value_net >= cfg.bigValue) s += 1; else if (o.value_net >= cfg.bigValue / 2) s += 0.5;
    if (v.aos.category === 'A') s += 0.5;
    if (A.STAGE_IDX[o.stage] >= 4 && v.committee.missingKey.length) { s += 0.5; why.push('Falta ' + v.committee.missingKey.map(A.roleName).join(' y ').toLowerCase()); }
    out.push({ score: s, kind: 'opp', id: o.id, title: title || 'Revisar oportunidad', why: why.join(' · '), account: ac ? ac.name : '', opp: o.name, due, value: o.value_net, action });
  }
  return out.filter(x => x.score >= 2).sort((a, b) => b.score - a.score).slice(0, 3);
};

/* alertas explicables con acción */
C.alerts = function (M) {
  const t = M.today, out = [];
  for (const o of M.opps.filter(C.isOpen)) {
    const v = M.ov[o.id]; const i = A.STAGE_IDX[o.stage];
    if (v.health.k === 'vencida') out.push({ sev: 'critico', id: o.id, t: 'Siguiente paso vencido', d: `${o.name} · hace ${v.health.days} días`, act: 'Registrar seguimiento o reprogramar con motivo' });
    if (v.health.k === 'estancada') out.push({ sev: 'vigilar', id: o.id, t: 'Oportunidad estancada', d: `${o.name} · ${v.health.days} días sin interacción significativa`, act: 'Revisar y decidir: valor pertinente, pausa o cierre' });
    if (i >= 1 && (o.value_net === null || o.value_net === undefined || !o.expected_close)) out.push({ sev: 'aviso', id: o.id, t: 'Falta monto o fecha de cierre', d: o.name, act: 'Validar con el comprador; no se cuenta en forecast' });
    if (o.stage === 's07' && !o.acceptance_evidence) out.push({ sev: 'critico', id: o.id, t: 'Cierre comprometido sin evidencia', d: o.name, act: 'Registrar la aceptación explícita' });
    if (i >= 4 && v.committee.missingKey.length) out.push({ sev: 'vigilar', id: o.id, t: 'Falta ' + v.committee.missingKey.map(A.roleName).join(' y ').toLowerCase(), d: o.name, act: 'Confirmar acceso y postura en el comité' });
  }
  for (const l of M.leads) {
    const s = C.leadSla(l, M.cfg);
    if (!s.done && s.late) out.push({ sev: s.meta ? 'critico' : 'vigilar', lead: l.id, t: `Lead ${s.meta ? 'de Meta Ads ' : ''}sin respuesta`, d: `${l.contact_name || l.company || 'Lead'} · ${A.fmtNum(s.hours, 1)} h hábiles`, act: 'Dar primera respuesta humana' });
  }
  const rem = (M.cfg.cxInvite && M.cfg.cxInvite.remindDays) || 5;
  for (const inv of (M.cxInvites || []).filter(x => x.sent_at && !x.answered_at && !x.reminded_at && x.expires_at >= t && A.diffDays(t, x.sent_at) >= rem)) out.push({ sev: 'aviso', id: inv.opportunity_id, t: 'Recordar encuesta', d: `${inv.first_name} · ${inv.project_label} · enviada ${A.fmtDate(inv.sent_at)}`, act: 'Manda un recordatorio, una sola vez (Experiencia › Encuesta)' });
  for (const f of M.cxfb.filter(f => f.source === 'encuesta' && f.responded_at && !f.low_reviewed_at && [...A.CX_ATTRS.map(x => f[x.k]), f.csat].some(v => v !== null && v !== undefined && +v <= 2))) out.push({ sev: 'critico', id: f.opportunity_id, t: 'Respuesta baja en la encuesta', d: `${(M.ctById[f.contact_id] || {}).name || 'Contacto'} · ${(M.oppById[f.opportunity_id] || {}).name || ''}`, act: 'Llama antes del arranque y registra qué hiciste' });
  if (C.perfAll) for (const r of C.perfAll(M).rows) for (const fl of r.flags) out.push({ sev: 'aviso', id: r.ct.opportunity_id || null, t: fl.t, d: `${r.ct.folio || ''} ${r.ct.concept || ''}`.trim(), act: 'Revísalo en Performance' });
  for (const f of M.frictions.filter(f => !f.resolved)) out.push({ sev: 'vigilar', id: f.opportunity_id, t: 'Fricción de experiencia sin resolver', d: f.kind + (f.text ? ' · ' + f.text : ''), act: 'Registrar recuperación' });
  const order = { critico: 0, vigilar: 1, aviso: 2 };
  return out.sort((a, b) => order[a.sev] - order[b.sev]);
};

/* sugerencia de valor por oportunidad (reglas deterministas, sin IA) */
C.suggestion = function (o, M) {
  const v = M.ov[o.id]; const pb = o.status === 'pausada' ? A.PLAYBOOK.pausa : A.PLAYBOOK[o.stage] || A.PLAYBOOK.s01;
  let reason = '';
  if (v.ownOverdue.length) reason = `Tienes un compromiso propio vencido: «${v.ownOverdue[0].title}». Primero cumple lo prometido.`;
  else if (C.inWait(o, M.today)) reason = `El comprador pidió esperar hasta ${A.fmtDate(o.wait_until)}${o.wait_reason ? ' (' + o.wait_reason + ')' : ''}. No hay que contactar antes.`;
  else if (v.health.k === 'vencida') reason = `El siguiente paso venció ${A.fmtRel(o.next_step_due)}.`;
  else if (v.health.k === 'sin_info') reason = 'No hay siguiente paso acordado.';
  else if (v.health.k === 'estancada') reason = `Sin interacción significativa en ${v.health.days} días.`;
  else if (o.status === 'pausada') reason = `En pausa por ${(o.pause_reason || 'motivo sin registrar').toLowerCase()}${o.pause_review ? '; revisión ' + A.fmtRel(o.pause_review) : ''}.`;
  else reason = `Al día${o.next_step_due ? '; siguiente paso ' + A.fmtRel(o.next_step_due) : ''}. Si hay algo pertinente que aportar antes, este es el tipo de valor que ayuda en ${A.stageById(o.stage).short.toLowerCase()}.`;
  const ct = (M.linksByOpp[o.id] || []).map(l => M.ctById[l.contact_id]).find(c => c && !c.opt_out) || null;
  const channel = ct && ct.pref ? ct.pref : 'WhatsApp';
  return { reason, tip: pb.tip, evidence: pb.evidence, vt: pb.vt, contact: ct, channel, blocked: C.inWait(o, M.today) && !v.ownOverdue.length };
};
C.draft = function (o, M, sug) {
  const ac = M.acById[o.account_id]; const name = sug.contact ? sug.contact.name.split(' ')[0] : '';
  const hi = name ? `Hola ${name}, ` : 'Hola, ';
  const prob = o.problem ? o.problem.replace(/\.$/, '').toLowerCase() : 'lo que platicamos';
  const lines = {
    s01: `${hi}vi que en ${ac ? ac.name : 'su empresa'} están trabajando con ${prob}. ¿Le hace sentido que platiquemos 20 minutos para entender cómo lo están viendo?`,
    s02: `${hi}gracias por el interés. Para aprovechar la conversación, ¿te parece si la enfocamos en ${prob} y en cómo lo están midiendo hoy? Propongo ${A.fmtDate(A.addBizDays(M.today, 2))}.`,
    s03: `${hi}te comparto el resumen de lo que entendí: ${o.problem || '[problema]'}; impacto: ${o.impact || '[impacto]'}; resultado buscado: ${o.desired_result || '[resultado]'}. ¿Me corriges lo que no esté bien?`,
    s04: `${hi}con base en lo que validamos, este sería el alcance preliminar: ${(o.solution && o.solution.scope) || '[alcance]'}. ¿Le hace sentido como punto de partida antes de armar la propuesta?`,
    s05: `${hi}para que la propuesta sea fácil de presentar internamente, te preparé un resumen de una página con alcance, inversión y criterio de éxito. ¿Te sirve para la revisión con el comité?`,
    s06: `${hi}sobre la duda que quedó pendiente, aquí va la respuesta concreta. Si te parece, cerramos condiciones en una llamada corta esta semana.`,
    s07: `${hi}para simplificar la formalización, esta es la lista de lo que necesitamos de cada lado. Yo me encargo de lo nuestro hoy mismo.`,
  };
  if (o.status === 'pausada') return `${hi}como quedamos, te escribo en la fecha que acordamos. ¿Cómo va ${prob}? Si el momento sigue sin ser el indicado, lo respetamos.`;
  return lines[o.stage] || lines.s01;
};
})();
