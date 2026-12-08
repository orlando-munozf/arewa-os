/* Arewá OS · minuta de descubrimiento (formato minuta-v1)
   Claude convierte la transcripción o las notas de la llamada en una minuta con bloques fijos (SPIN + comité +
   inversión + siguiente paso + solución + AOS); aquí solo se lee ese formato, se compara con la oportunidad
   y se aplica lo que Orlando confirma. Sin IA en la app: si algo no se reconoce, se avisa y no se importa. */
(function () {
const A = globalThis.A;
const O = A.ops, S = () => A.S;
const MN = (A.minuta = {});
const key = s => A.strip(String(s || '')).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const ND = v => { const t = String(v === null || v === undefined ? '' : v).trim().replace(/^["“”«']+|["“”»']+$/g, '').trim(); return !t || /^(n\/?d|n\.d\.?|—|-|no se sabe|sin dato|no se dijo|pendiente)$/i.test(t) ? null : t; };
const list = v => (ND(v) ? ND(v).split(/\s*[,;]\s*/).map(x => x.trim()).filter(Boolean) : []);
const SECTIONS = [['situacion', 'situacion'], ['problema', 'problema'], ['implicacion', 'implicacion'], ['necesidad', 'necesidad'], ['comite', 'comite'], ['inversion', 'inversion'], ['solucion', 'solucion'], ['aos', 'aos'], ['paso', 'paso']];
const secOf = h => { const k = key(h); const hit = SECTIONS.find(([w]) => (' ' + k + ' ').includes(' ' + w + ' ') || k.includes(w)); return hit ? hit[1] : 'otra'; };
MN.AOS_KEYS = { encaje: 'fit', 'encaje estrategico': 'fit', fit: 'fit', necesidad: 'need', need: 'need', impacto: 'impact', 'impacto en el negocio': 'impact', impact: 'impact', compromiso: 'commitment', 'compromiso directivo': 'commitment', commitment: 'commitment', viabilidad: 'viability', 'viabilidad economica': 'viability', viability: 'viability', prioridad: 'timing', 'prioridad temporal': 'timing', timing: 'timing' };
const flat = x => (Array.isArray(x) ? x : Object.values(x || {}).flat());
/* valores de catálogo: se aceptan sin acentos ni mayúsculas; lo que no está en el catálogo se avisa */
const cat = (vals, options) => {
  const opts = flat(options).map(o => (typeof o === 'object' ? o : { k: o, name: o }));
  const ok = [], unknown = [];
  for (const v of vals) { const h = opts.find(o => key(o.name) === key(v) || key(o.k) === key(v)); if (h) { if (!ok.includes(h.k)) ok.push(h.k); } else unknown.push(v); }
  return { ok, unknown };
};
const STANCE = { 'a favor': 'a_favor', favor: 'a_favor', positiva: 'a_favor', neutra: 'neutra', neutral: 'neutra', 'en contra': 'en_contra', contra: 'en_contra', negativa: 'en_contra' };
const yes = v => /^(si|sí|yes|true|acordado|confirmado)$/i.test(String(v || '').trim());

MN.parse = function (text) {
  const p = { ok: false, errors: [], warnings: [], format: null, date: null, account: null, opp: null, line: null, need: null, pain: null,
    disc: {}, triggers: [], main_trigger: null, impacts: [], results: [], value_net: null, expected_close: null, close_unknown: false,
    next: null, sol: {}, people: [], aos: {}, raw: String(text || '') };
  const cfg = (A.S && A.S.cfg) || A.mergeConfig({});
  const lines = p.raw.replace(/\r/g, '').split('\n');
  let sec = 'top'; const kv = { top: {}, situacion: {}, problema: {}, implicacion: {}, necesidad: {}, comite: {}, inversion: {}, paso: {}, solucion: {}, aos: {} }, items = [];
  for (const ln of lines) {
    const t = ln.trim(); if (!t) continue;
    if (/^##\s+/.test(t)) { sec = secOf(t.replace(/^##\s+/, '')); continue; }
    if (/^#\s+/.test(t)) continue;
    if (sec === 'comite' && /^[-*•]\s+/.test(t)) { items.push(t.replace(/^[-*•]\s+/, '')); continue; }
    const m = t.replace(/^[-*•]\s+/, '').match(/^([^:|]{1,40}):\s*(.*)$/);
    if (m && kv[sec]) kv[sec][key(m[1])] = m[2].trim();
  }
  const T = kv.top;
  p.format = ND(T.formato);
  if (p.format !== 'minuta-v1') p.errors.push(p.format ? `Formato «${p.format}» no reconocido; se espera minuta-v1.` : 'No es una minuta: falta la línea «formato: minuta-v1».');
  p.date = A.parseLooseDate(ND(T.fecha)) || A.today();
  p.account = ND(T.cuenta); p.opp = ND(T.oportunidad);
  const ln = ND(T.linea); p.line = ln ? (cat([ln], A.LINES).ok[0] || null) : null;
  p.pain = ND(T.dolor);
  if (ND(T.necesidad)) { p.need = cat([ND(T.necesidad)], cfg.cat.needs).ok[0] || null; if (!p.need) p.warnings.push(`Necesidad «${ND(T.necesidad)}» no está en el catálogo: no se importa.`); }
  const D = Object.assign({}, kv.situacion, kv.problema, kv.implicacion, kv.necesidad, kv.comite, kv.inversion, kv.paso);
  for (const q of A.DISCOVERY_Q) { const v = ND(D[q.k]); if (v) p.disc[q.k] = v; }
  const tg = cat(list(kv.problema.detonantes), cfg.dict.triggers); p.triggers = tg.ok;
  if (tg.unknown.length) p.warnings.push('Detonantes fuera del catálogo: ' + tg.unknown.join(', '));
  const mt = ND(kv.problema['detonante principal']); if (mt) { const c = cat([mt], cfg.dict.triggers); p.main_trigger = c.ok[0] || null; if (p.main_trigger && !p.triggers.includes(p.main_trigger)) p.triggers.push(p.main_trigger); }
  const im = cat(list(kv.implicacion.impactos), cfg.cat.impacts); p.impacts = im.ok; if (im.unknown.length) p.warnings.push('Impactos fuera del catálogo: ' + im.unknown.join(', '));
  const rs = cat(list(kv.necesidad.resultados), cfg.cat.results); p.results = rs.ok; if (rs.unknown.length) p.warnings.push('Resultados fuera del catálogo: ' + rs.unknown.join(', '));
  const I = kv.inversion;
  const mon = ND(I['monto neto'] || I.monto); if (mon) { const n = A.num(mon.replace(/mxn|\+\s*iva|neto/gi, '')); if (n !== null && n > 0) p.value_net = n; else p.warnings.push(`Monto «${mon}» no es un número: no se importa.`); }
  const ce = ND(I['cierre probable'] || I.cierre); if (ce) { p.expected_close = A.parseLooseDate(ce); if (!p.expected_close) p.warnings.push(`Fecha de cierre «${ce}» no se entiende (usa AAAA-MM-DD).`); }
  const P = kv.paso, step = ND(P.paso), due = A.parseLooseDate(ND(P.fecha));
  if (step) { p.next = { step, due, agreed: yes(P.acordado) }; if (!due) p.warnings.push('El siguiente paso no trae fecha: no se importa como siguiente paso.'); }
  const So = kv.solucion;
  const kd = key(ND(So.tipo) || ''); if (kd) p.sol.kind = /medida/.test(kd) ? 'a_medida' : /catalogo/.test(kd) ? 'catalogo' : null;
  const prog = ND(So.programa); if (prog) { const pr = A.productList().find(x => key(x.name) === key(prog) || key(x.k) === key(prog)); if (pr) p.sol.program = pr.name; else p.warnings.push(`Programa «${prog}» no está en tus productos: no se importa.`); }
  for (const [k, f, opts] of [['territorios', 'territories', cfg.dict.territories], ['etapas', 'method_stages', cfg.dict.methodStages], ['formatos', 'formats', cfg.dict.formats]]) { const c = cat(list(So[k]), opts); if (c.ok.length) p.sol[f] = c.ok; if (c.unknown.length) p.warnings.push(`${k.charAt(0).toUpperCase() + k.slice(1)} fuera del catálogo: ${c.unknown.join(', ')}`); }
  const md = ND(So.modelo); if (md) { const c = cat([md], cfg.dict.economicModels); if (c.ok[0]) p.sol.economic_model = c.ok[0]; else p.warnings.push(`Modelo económico «${md}» fuera del catálogo.`); }
  if (ND(So.alcance)) p.sol.scope = ND(So.alcance); if (ND(So.promesa)) p.sol.promise = ND(So.promesa);
  for (const it of items) {
    const parts = it.split('|').map(x => x.trim()).filter(Boolean); if (!parts.length || !ND(parts[0])) continue;
    const pe = { name: parts[0], title: null, roles: [], stance: null, email: null, phone: null };
    for (const x of parts.slice(1)) {
      const m = x.match(/^([^:]{2,20}):\s*(.*)$/), k = m ? key(m[1]) : '';
      if (k === 'roles' || k === 'rol') { const c = cat(list(m[2]), A.ROLES); pe.roles = c.ok; if (c.unknown.length) p.warnings.push(`${pe.name}: rol fuera del catálogo (${c.unknown.join(', ')})`); }
      else if (k === 'postura') pe.stance = STANCE[key(m[2])] || null;
      else if (k === 'puesto') pe.title = ND(m[2]);
      else if (k === 'correo' || /@/.test(x)) pe.email = ND(m ? m[2] : x);
      else if (k === 'telefono' || /^[+\d][\d\s().-]{8,}$/.test(x)) pe.phone = ND(m ? m[2] : x);
      else if (!pe.title && !m) pe.title = ND(x);
    }
    p.people.push(pe);
  }
  for (const [k, v] of Object.entries(kv.aos)) {
    const f = MN.AOS_KEYS[k]; if (!f) continue;
    const m = String(v).match(/^\s*([0-5])\s*(?:\/\s*5)?\s*[|·—-]\s*(.+)$/);
    if (m && ND(m[2])) p.aos[f] = { v: +m[1], ev: ND(m[2]) };
    else if (/^\s*[0-5]\s*$/.test(v)) p.warnings.push(`AOS ${k}: trae nivel pero no evidencia; se pregunta aparte.`);
  }
  p.ok = !p.errors.length;
  return p;
};

/* qué cambiaría en la oportunidad: un renglón por campo, con el valor de ahora y el de la minuta */
const show = v => (v === null || v === undefined || v === '' || v === true || v === false || (Array.isArray(v) && !v.length) ? '' : Array.isArray(v) ? v.join(', ') : String(v));
MN.plan = function (o, p, M) {
  const rows = [], add = (g, k, label, from, to) => { if (show(to) === '' || show(from) === show(to)) return; rows.push({ g, k, label, from: show(from), to: show(to) }); };
  const d = o.discovery || {};
  add('Descubrimiento', 'need_cat', 'Necesidad', o.need_cat, p.need);
  add('Descubrimiento', 'problem', 'Dolor en palabras del cliente', o.problem, p.pain);
  for (const q of A.DISCOVERY_Q) add('Descubrimiento', 'disc.' + q.k, q.q, typeof d[q.k] === 'string' ? d[q.k] : '', p.disc[q.k]);
  add('Descubrimiento', 'triggers', 'Detonantes', o.triggers, p.triggers);
  add('Descubrimiento', 'main_trigger', 'Detonante principal', o.main_trigger, p.main_trigger);
  add('Descubrimiento', 'impact_l', 'Impactos', o.impact_l, p.impacts);
  add('Descubrimiento', 'result_l', 'Resultado deseado', o.result_l, p.results);
  const links = M.linksByOpp[o.id] || [];
  p.people.forEach((pe, i) => {
    const ct = MN.findContact(pe, o.account_id, M), lk = ct && links.find(l => l.contact_id === ct.id);
    const rl = pe.roles.map(r => (A.ROLES.find(x => x.k === r) || {}).name || r).join(', ');
    const to = [pe.title, rl, pe.stance ? { a_favor: 'a favor', neutra: 'neutra', en_contra: 'en contra' }[pe.stance] : ''].filter(Boolean).join(' · ');
    rows.push({ g: 'Comité', k: 'person:' + i, label: pe.name, from: lk ? 'ya está en el comité' : ct ? 'contacto existente, sin ligar' : 'contacto nuevo', to: to || 'sin rol' });
  });
  const s = o.solution || {};
  add('Solución', 'sol.kind', 'Catálogo o a medida', s.kind === 'catalogo' ? 'Catálogo' : s.kind === 'a_medida' ? 'A medida' : '', p.sol.kind === 'catalogo' ? 'Catálogo' : p.sol.kind === 'a_medida' ? 'A medida' : '');
  for (const [k, l] of [['program', 'Programa'], ['territories', 'Territorios'], ['method_stages', 'Etapas del método'], ['formats', 'Formatos'], ['economic_model', 'Modelo económico'], ['scope', 'Alcance'], ['promise', 'Promesa de impacto']]) add('Solución', 'sol.' + k, l, s[k], p.sol[k]);
  add('Cierre y siguiente paso', 'value_net', 'Monto neto estimado', o.value_net === null || o.value_net === undefined ? '' : A.fmtMoney(o.value_net), p.value_net === null ? '' : A.fmtMoney(p.value_net));
  add('Cierre y siguiente paso', 'expected_close', 'Cierre probable', o.expected_close ? A.fmtDate(o.expected_close) : '', p.expected_close ? A.fmtDate(p.expected_close) : '');
  if (p.next && p.next.due) add('Cierre y siguiente paso', 'next', 'Siguiente paso', o.next_step ? `${o.next_step} · ${A.fmtDate(o.next_step_due)}` : '', `${p.next.step} · ${A.fmtDate(p.next.due)}${p.next.agreed ? ' · acordado' : ''}`);
  const cur = O.latestScores(o.id) || {};
  for (const f of A.AOS_FACTORS) { const n = p.aos[f.k]; if (!n) continue; const c = cur[f.k] || {}; add('AOS', 'aos.' + f.k, f.name, c.v === null || c.v === undefined ? '' : `${c.v} · ${c.ev || ''}`, `${n.v} · ${n.ev}`); }
  rows.push({ g: 'Registro', k: 'activity', label: 'Registrar la sesión como seguimiento', from: '', to: `Videollamada del ${A.fmtDate(p.date)}, con la minuta adjunta` });
  return rows;
};
MN.findContact = function (pe, accountId, M) {
  const cs = M.contacts.filter(c => c.account_id === accountId);
  return cs.find(c => pe.email && A.normEmail(c.email) === A.normEmail(pe.email)) || cs.find(c => A.similarity(pe.name, c.name || '') >= 0.9) || null;
};

/* aplica solo los renglones elegidos; regresa los factores AOS que siguen sin evidencia */
O.applyMinuta = function (oppId, p, keys) {
  const o = S().get('opportunities', oppId); if (!o) return { ok: false, errors: ['No existe la oportunidad.'] };
  const on = new Set(keys || []), M = S().model(), ch = {}, disc = Object.assign({}, o.discovery);
  let n = 0;
  if (on.has('need_cat')) { ch.need_cat = p.need; n++; }
  if (on.has('problem')) { ch.problem = p.pain; n++; }
  for (const q of A.DISCOVERY_Q) if (on.has('disc.' + q.k)) { disc[q.k] = p.disc[q.k]; n++; }
  if (A.DISCOVERY_Q.some(q => on.has('disc.' + q.k))) ch.discovery = disc;
  if (on.has('triggers')) { ch.triggers = p.triggers; n++; }
  if (on.has('main_trigger')) { ch.main_trigger = p.main_trigger; n++; }
  if (on.has('impact_l')) { ch.impact_l = p.impacts; ch.impact = p.impacts.join(', '); n++; }
  if (on.has('result_l')) { ch.result_l = p.results; ch.desired_result = p.results.join(', '); n++; }
  if (on.has('value_net')) { ch.value_net = p.value_net; n++; }
  if (on.has('expected_close')) { ch.expected_close = p.expected_close; ch.close_unknown = false; n++; }
  const sol = Object.assign({}, o.solution); let solN = 0;
  for (const k of ['kind', 'program', 'territories', 'method_stages', 'formats', 'economic_model', 'scope', 'promise']) if (on.has('sol.' + k)) { sol[k] = p.sol[k]; solN++; }
  if (solN) { ch.solution = sol; n += solN; if (on.has('sol.program')) ch.line = A.productLine(sol.program) || o.line || 'arewa'; }
  if (!ch.line && p.line && !o.line) ch.line = p.line;
  if (Object.keys(ch).length) S().patch('opportunities', oppId, ch, 'minuta de descubrimiento');
  if (on.has('next') && p.next && p.next.due) { O.setNextStep(oppId, { next_step: p.next.step, next_step_due: p.next.due, next_step_agreed: p.next.agreed }); n++; }
  const links = M.linksByOpp[oppId] || [];
  p.people.forEach((pe, i) => {
    if (!on.has('person:' + i)) return;
    let ct = MN.findContact(pe, o.account_id, M);
    if (!ct) ct = O.saveContact({ name: pe.name, title: pe.title, email: pe.email, phone: pe.phone, account_id: o.account_id, source: 'minuta' });
    else if ((pe.title && !ct.title) || (pe.email && !ct.email) || (pe.phone && !ct.phone)) S().patch('contacts', ct.id, { title: ct.title || pe.title, email: ct.email || pe.email, phone: ct.phone || pe.phone }, 'minuta');
    const lk = links.find(l => l.contact_id === ct.id);
    if (lk) S().patch('opp_contacts', lk.id, { roles: [...new Set([...(lk.roles || []), ...pe.roles])], stance: pe.stance || lk.stance }, 'minuta');
    else S().put('opp_contacts', { opportunity_id: oppId, contact_id: ct.id, roles: pe.roles, stance: pe.stance || 'desconocida', influence: null, access: null });
    n++;
  });
  const aosKs = A.AOS_FACTORS.filter(f => on.has('aos.' + f.k) && p.aos[f.k]).map(f => f.k);
  if (aosKs.length) {
    const sc = Object.assign({}, O.latestScores(oppId) || {});
    for (const k of aosKs) sc[k] = { v: p.aos[k].v, ev: p.aos[k].ev, date: p.date };
    const r = O.saveAOS(oppId, sc); if (!r.ok) return r; n += aosKs.length;
  }
  if (on.has('activity')) {
    const map = A.actFromCatalog('Videollamada', 'respondio');
    O.addActivity(Object.assign({}, map, { opportunity_id: oppId, account_id: o.account_id, date: p.date, act_type: 'Videollamada', summary: 'Sesión de descubrimiento · minuta importada', note: p.raw.slice(0, 12000), relevance: 'explicita', source: 'minuta' }));
  }
  const after = O.latestScores(oppId) || {};
  const gaps = A.AOS_FACTORS.filter(f => !after[f.k] || after[f.k].v === null || after[f.k].v === undefined).map(f => f.k);
  return { ok: true, n, gaps };
};
})();
