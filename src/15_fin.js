/* Arewá OS · Finanzas: reglas puras, lectura de CFDI y operaciones (sin DOM; se prueba en Node) */
(function () {
const A = globalThis.A;
const F = (A.fin = {});
const r2 = v => Math.round((+v || 0) * 100) / 100;
const TOL = 1; // tolerancia de $1 por redondeos

/* ---------- lectura de CFDI 3.3 / 4.0 (texto XML; sin dependencias) ---------- */
const decode = s => String(s).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, '&');
const attrs = s => { const o = {}; const re = /([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/g; let m; while ((m = re.exec(s))) o[m[1].replace(/^.*:/, '')] = decode(m[3] !== undefined ? m[3] : m[4]); return o; };
const tags = (xml, name) => { const re = new RegExp('<(?:[\\w-]+:)?' + name + '(\\s[^>]*?)?\\/?>', 'g'); const out = []; let m; while ((m = re.exec(xml))) out.push({ at: m.index, a: attrs(m[1] || '') }); return out; };
const first = (xml, name) => (tags(xml, name)[0] || {}).a || null;
F.parseCFDI = function (xml) {
  const errors = [];
  if (typeof xml !== 'string' || !/<(?:[\w-]+:)?Comprobante[\s>]/.test(xml)) return { ok: false, errors: ['El archivo no parece un CFDI (no tiene Comprobante).'] };
  const c = first(xml, 'Comprobante') || {};
  const tfd = first(xml, 'TimbreFiscalDigital') || {};
  const em = first(xml, 'Emisor') || {}, rc = first(xml, 'Receptor') || {};
  const kind = (c.TipoDeComprobante || '').toUpperCase();
  // los impuestos del comprobante son el último nodo Impuestos con totales (los de conceptos no los traen)
  const imps = tags(xml, 'Impuestos').filter(t => t.a.TotalImpuestosTrasladados !== undefined || t.a.TotalImpuestosRetenidos !== undefined);
  const imp = imps.length ? imps[imps.length - 1].a : {};
  const out = {
    ok: true, kind, version: c.Version || null, uuid: (tfd.UUID || '').toUpperCase() || null, serie: c.Serie || null, folio: c.Folio || null,
    fecha: (c.Fecha || '').slice(0, 10) || null, timbrado: (tfd.FechaTimbrado || '').slice(0, 10) || null,
    subtotal: r2(c.SubTotal), descuento: r2(c.Descuento), total: r2(c.Total), iva: r2(imp.TotalImpuestosTrasladados), retenciones: r2(imp.TotalImpuestosRetenidos),
    moneda: c.Moneda || 'MXN', metodo: c.MetodoPago || null, forma: c.FormaPago || null,
    emisor: { rfc: (em.Rfc || '').toUpperCase(), nombre: em.Nombre || '' }, receptor: { rfc: (rc.Rfc || '').toUpperCase(), nombre: rc.Nombre || '', uso: rc.UsoCFDI || '' },
    pagos: [], errors,
  };
  if (!out.uuid) errors.push('No trae timbre fiscal (UUID): ¿es una factura timbrada?');
  if (kind === 'P') {
    const pagos = tags(xml, 'Pago').filter(t => t.a.FechaPago);
    const docs = tags(xml, 'DoctoRelacionado');
    pagos.forEach((p, i) => {
      const end = i + 1 < pagos.length ? pagos[i + 1].at : Infinity;
      out.pagos.push({ fecha: (p.a.FechaPago || '').slice(0, 10), monto: r2(p.a.Monto), forma: p.a.FormaDePagoP || null,
        docs: docs.filter(d => d.at > p.at && d.at < end).map(d => ({ uuid: (d.a.IdDocumento || '').toUpperCase(), pagado: r2(d.a.ImpPagado), parcialidad: d.a.NumParcialidad || '1', saldo: r2(d.a.ImpSaldoInsoluto) })) });
    });
    if (!out.pagos.length) errors.push('El complemento de pago no trae pagos.');
  }
  if (out.moneda && out.moneda !== 'MXN' && out.moneda !== 'XXX') errors.push('Moneda ' + out.moneda + ': el sistema trabaja en MXN; revisa el tipo de cambio.');
  return out;
};
F.FORMAS = { '01': 'Efectivo', '02': 'Cheque', '03': 'Transferencia', '04': 'Tarjeta de crédito', '28': 'Tarjeta de débito', '99': 'Por definir' };

/* ---------- reglas ---------- */
F.billing = c => c.billing || 'factura';
F.creditDays = (c, cfg) => (c.credit_days === null || c.credit_days === undefined ? cfg.fin.creditDaysDefault : +c.credit_days);
F.ivaRate = cfg => cfg.ivaRate || 0.16;
F.invState = function (inv, pays, today) {
  if (inv.status === 'cancelada') return { k: 'cancelada', paid: 0, balance: 0, due: inv.due_date, overdue: false };
  const paid = r2(A.sum(pays.filter(p => p.invoice_id === inv.id).map(p => +p.amount)));
  const balance = r2(Math.max(0, (+inv.total || 0) - paid));
  const due = inv.due_date || inv.issued_at;
  const k = balance <= TOL ? 'pagada' : due && due < today ? 'vencida' : 'pendiente';
  return { k, paid, balance, due, overdue: k === 'vencida' };
};
F.STATES = {
  sin_facturar: { name: 'Ganada sin facturar', cls: 'mute', icon: 'file' },
  por_cobrar: { name: 'Facturada, por cobrar', cls: 'warn', icon: 'clock' },
  por_cobrar_ef: { name: 'Por cobrar (sin factura)', cls: 'warn', icon: 'clock' },
  vencida: { name: 'Vencida', cls: 'bad', icon: 'alert' },
  cobrada: { name: 'Cobrada', cls: 'ok', icon: 'checkc' },
};
/* estado de dinero de una venta ganada: separado de la etapa comercial */
F.saleStatus = function (ct, invs, pays, cfg, today) {
  const billing = F.billing(ct), net = +ct.value_net || 0, rate = F.ivaRate(cfg);
  const myInv = invs.filter(i => i.contract_id === ct.id && i.status !== 'cancelada');
  const myPay = pays.filter(p => p.contract_id === ct.id);
  const paid = r2(A.sum(myPay.map(p => +p.amount)));
  const billedNet = r2(A.sum(myInv.map(i => +i.subtotal)));
  const billedTotal = r2(A.sum(myInv.map(i => +i.total)));
  const days = A.diffDays(today, ct.contracted_at || today);
  const credit = F.creditDays(ct, cfg);
  let k, expected, unbilled = 0, overdue = [];
  if (billing === 'efectivo') {
    expected = net;
    const due = A.addDays(ct.contracted_at || today, credit);
    k = paid >= expected - TOL ? 'cobrada' : due < today ? 'vencida' : 'por_cobrar_ef';
  } else {
    unbilled = r2(Math.max(0, net - billedNet));
    expected = r2(billedTotal + unbilled * (1 + rate));
    const states = myInv.map(i => ({ i, s: F.invState(i, pays, today) }));
    overdue = states.filter(x => x.s.overdue).map(x => x.i);
    const openInv = r2(A.sum(states.map(x => x.s.balance)));
    const unallocated = r2(A.sum(myPay.filter(p => !p.invoice_id).map(p => +p.amount)));
    const pendingInv = r2(Math.max(0, openInv - unallocated));
    if (overdue.length && pendingInv > TOL) k = 'vencida';
    else if (pendingInv > TOL) k = 'por_cobrar';
    else if (unbilled > TOL) k = 'sin_facturar';
    else k = 'cobrada';
  }
  const balance = r2(Math.max(0, expected - paid));
  return Object.assign({ k, billing, paid, billedNet, billedTotal, expected, unbilled, balance, overdue, days, credit,
    pctBilled: billing === 'efectivo' ? null : net ? Math.min(1, billedNet / net) : 0, pctPaid: expected ? Math.min(1, paid / expected) : 0,
    unbilledAlert: k === 'sin_facturar' && days > cfg.fin.unbilledAlertDays }, F.STATES[k]);
};
/* horas del fundador (perfil senior) → costo de mano de obra directa a tarifario = base de la variable */
F.estVariable = function (ct) {
  if (ct.est_variable !== undefined && ct.est_variable !== null) return { hours: ct.est_hours ?? null, value: +ct.est_variable };
  const hrs = (((ct.payload || {}).proposal || {}).hours || []).filter(h => h.profile === 'senior' && h.rate);
  if (!hrs.length) return { hours: null, value: null };
  return { hours: A.sum(hrs.map(h => +h.hours)), value: A.sum(hrs.map(h => h.hours * h.rate)) };
};
/* avance sugerido por tiempo transcurrido al cierre del mes (0..100) */
F.suggestPct = function (ct, monthEnd) {
  const s = ct.start_date, e = ct.end_date;
  if (!s || !e) return null;
  if (monthEnd < s) return 0;
  if (monthEnd >= e) return 100;
  const tot = A.diffDays(e, s) + 1, done = A.diffDays(monthEnd, s) + 1;
  return Math.max(0, Math.min(100, Math.round(done / tot * 100)));
};
F.monthKeys = (fromKey, toKey) => { const out = []; let k = fromKey; while (k <= toKey && out.length < 120) { out.push(k); k = A.addMonths(k + '-01', 1).slice(0, 7); } return out; };
F.prevKey = k => A.addMonths(k + '-01', -1).slice(0, 7);
/* avance acumulado de un proyecto al cierre de un mes: capturado en el cierre o sugerido por tiempo */
F.pctAt = function (closes, ct, key, today) {
  const c = closes[key]; const item = c && c.items && c.items[ct.id];
  if (item && item.pct !== null && item.pct !== undefined) return { pct: +item.pct, src: 'capturado', over: !!item.over_hours };
  let last = null;
  for (const k of Object.keys(closes).sort()) { if (k >= key) break; const it = closes[k].items && closes[k].items[ct.id]; if (it && it.pct !== null && it.pct !== undefined) last = +it.pct; }
  const me = A.monthEnd(key + '-01');
  const sug = F.suggestPct(ct, today && today < me ? today : me);
  if (sug === null) {
    if (last !== null) return { pct: last, src: 'sugerido' };
    if (key < (ct.contracted_at || '').slice(0, 7)) return { pct: 0, src: 'sugerido' };
    return { pct: null, src: 'sin_fechas' };
  }
  return { pct: last !== null ? Math.max(last, sug) : sug, src: 'sugerido' };
};
F.expCost = x => (x.has_invoice ? +x.subtotal || 0 : +x.total || 0);
/* semáforo de una venta: entregado (e), facturado (f) y cobrado (c).
   k: ok completo · part parcial · todo pendiente · bad vencido/atrasado · na no aplica (sin factura) · nd sin fechas.
   Vigente = cualquiera de los tres sin terminar. */
F.saleDots = function (fin, s, today) {
  const ct = s.ct, st = s.st;
  const p = F.pctAt(fin.closes, ct, today.slice(0, 7), today);
  const E = p.pct === null ? { k: 'nd', pct: null }
    : p.pct >= 100 ? { k: 'ok', pct: 100, src: p.src }
    : ct.end_date && ct.end_date < today ? { k: 'bad', pct: p.pct, src: p.src }
    : { k: p.pct > 0 ? 'part' : 'todo', pct: p.pct, src: p.src };
  const Fb = st.billing === 'efectivo' ? { k: 'na' } : st.unbilled <= TOL ? { k: 'ok' } : st.unbilledAlert ? { k: 'bad' } : st.billedNet > TOL ? { k: 'part' } : { k: 'todo' };
  let days = 0;
  if (st.k === 'vencida') {
    const dues = st.billing === 'efectivo' ? [A.addDays(ct.contracted_at || today, st.credit)] : st.overdue.map(i => i.due_date || i.issued_at).filter(Boolean);
    days = dues.length ? Math.max(0, A.diffDays(today, dues.sort()[0])) : 0;
  }
  const C = st.balance <= TOL ? { k: 'ok' } : st.k === 'vencida' ? { k: 'bad', days } : st.paid > TOL ? { k: 'part' } : { k: 'todo' };
  const done = x => x.k === 'ok' || x.k === 'na';
  return { e: E, f: Fb, c: C, vigente: !(done(E) && done(Fb) && done(C)) };
};

/* ---------- modelo financiero derivado ---------- */
F.model = function (M) {
  if (M._fin) return M._fin;
  const cfg = M.cfg, t = M.today, data = M._data || (A.S ? A.S.data : {});
  const arr = c => Object.values(data[c] || {}).filter(x => !x.deleted_at);
  const invs = arr('invoices'), pays = arr('payments'), exps = arr('expenses'), owner = arr('owner_pay'), accts = arr('cash_accounts');
  const closes = Object.fromEntries(arr('closes').map(c => [c.month, c]));
  const cts = M.contracts.slice().sort((a, b) => (b.contracted_at || '').localeCompare(a.contracted_at || ''));
  const line = ct => ct.line || (M.oppById[ct.opportunity_id] || {}).line || 'arewa';
  const sales = cts.map(ct => ({ ct, opp: M.oppById[ct.opportunity_id] || (ct.historic ? { name: (ct.product_label || 'Venta') + ' · histórico' } : {}), acc: M.acById[ct.account_id] || {}, line: line(ct), st: F.saleStatus(ct, invs, pays, cfg, t), var: F.estVariable(ct) }));
  const fin = { cfg, invs, pays, exps, owner, accts, closes, sales, line };
  fin.invState = inv => F.invState(inv, pays, t);
  // liquidez: saldo real capturado + movimientos posteriores
  const acc0 = accts[0] ? accts[0].id : null;
  fin.balances = accts.map(a => {
    const since = a.opening_date || '0000-01-01', mine = x => (x.account_id || acc0) === a.id && x.date >= since;
    const ins = A.sum(pays.filter(mine).map(p => +p.amount)), outE = A.sum(exps.filter(mine).map(x => +x.total)), outO = A.sum(owner.filter(mine).map(x => +x.amount));
    return { a, balance: r2((+a.opening_balance || 0) + ins - outE - outO), ins, out: outE + outO };
  });
  fin.cash = accts.length ? r2(A.sum(fin.balances.map(b => b.balance))) : null;
  fin.ar = r2(A.sum(sales.map(s => (s.st.billing === 'efectivo' ? s.st.balance : Math.max(0, s.st.billedTotal - s.st.paid)))));
  fin.toBill = r2(A.sum(sales.filter(s => s.st.billing !== 'efectivo').map(s => s.st.unbilled)));
  fin.monthly = (cfg.fin.structureBudget || 0) + (cfg.fin.fixedPay || 0);
  fin.cushion = fin.monthly * (cfg.fin.cushionMonths || 0);
  fin.month = key => F.monthFin(fin, M, key);
  const prevK = F.prevKey(t.slice(0, 7));
  const hasProjects = sales.some(s => (s.ct.start_date || s.ct.contracted_at || '').slice(0, 7) <= prevK && (F.pctAt(closes, s.ct, F.prevKey(prevK)).pct ?? 0) < 100);
  fin.closePending = hasProjects && !(closes[prevK] && closes[prevK].closed);
  fin.closePendingKey = prevK;
  // variable acumulada vs pagada
  const firstK = sales.length ? sales.map(s => [s.ct.contracted_at || t, s.ct.start_date || t].sort()[0].slice(0, 7)).sort()[0] : t.slice(0, 7);
  fin.keys = F.monthKeys(firstK, t.slice(0, 7));
  fin.varEarned = r2(A.sum(fin.keys.map(k => fin.month(k).variable || 0)));
  fin.varPaid = r2(A.sum(owner.filter(x => x.kind === 'variable').map(x => +x.amount)));
  fin.varPending = r2(Math.max(0, fin.varEarned - fin.varPaid));
  fin.varAvailable = fin.cash === null ? null : r2(Math.max(0, fin.cash - fin.cushion));
  fin.varSuggested = fin.varAvailable === null ? null : r2(Math.min(fin.varPending, fin.varAvailable));
  M._fin = fin;
  return fin;
};
F.monthFin = function (fin, M, key) {
  fin._mc = fin._mc || {};
  if (fin._mc[key]) return fin._mc[key];
  const a = key + '-01', b = A.monthEnd(a), inM = d => A.inRange(d, a, b), prev = F.prevKey(key), cfg = fin.cfg;
  const byLine = () => ({ arewa: 0, core: 0, otros: 0 });
  const out = { key, contratado: 0, contratadoL: byLine(), facturado: 0, facturadoTotal: 0, cobrado: 0, devengado: 0, devengadoL: byLine(), variable: 0, costosExternos: 0, estructura: 0, fijo: cfg.fin.fixedPay || 0, projects: [], estimated: false, varUnknown: 0, closed: !!(fin.closes[key] && fin.closes[key].closed) };
  for (const s of fin.sales) {
    const ct = s.ct;
    if (inM(ct.contracted_at)) { out.contratado += +ct.value_net || 0; out.contratadoL[s.line] = (out.contratadoL[s.line] || 0) + (+ct.value_net || 0); }
    const now = F.pctAt(fin.closes, ct, key, M.today), before = F.pctAt(fin.closes, ct, prev, M.today);
    if (now.pct === null) { if ((ct.contracted_at || '') <= b) out.projects.push({ s, pct: null, prevPct: before.pct, src: now.src, delta: null }); continue; }
    const d = Math.max(-100, Math.min(100, now.pct - (before.pct ?? 0)));
    if (now.pct === 0 && d === 0) continue;
    const dev = r2((+ct.value_net || 0) * d / 100);
    const v = s.var.value === null ? null : r2(s.var.value * d / 100);
    if (d !== 0) {
      out.devengado += dev; out.devengadoL[s.line] = (out.devengadoL[s.line] || 0) + dev;
      if (v === null) out.varUnknown++; else out.variable += v;
      if (now.src !== 'capturado') out.estimated = true;
    }
    out.projects.push({ s, pct: now.pct, prevPct: before.pct ?? 0, src: now.src, over: now.over, delta: d, dev, variable: v });
  }
  for (const i of fin.invs) if (i.status !== 'cancelada' && inM(i.issued_at)) { out.facturado += +i.subtotal || 0; out.facturadoTotal += +i.total || 0; }
  for (const p of fin.pays) if (inM(p.date)) out.cobrado += +p.amount || 0;
  for (const x of fin.exps) if (inM(x.date)) { if (x.kind === 'directo') out.costosExternos += F.expCost(x); else out.estructura += F.expCost(x); }
  for (const k of ['contratado', 'facturado', 'facturadoTotal', 'cobrado', 'devengado', 'variable', 'costosExternos', 'estructura']) out[k] = r2(out[k]);
  out.utilidad = r2(out.devengado - out.costosExternos - out.variable - out.estructura - out.fijo);
  out.margen = out.devengado ? out.utilidad / out.devengado : null;
  out.paidFixed = r2(A.sum(fin.owner.filter(x => x.kind === 'fijo' && inM(x.date)).map(x => +x.amount)));
  out.paidVar = r2(A.sum(fin.owner.filter(x => x.kind === 'variable' && inM(x.date)).map(x => +x.amount)));
  out.budgetUse = cfg.fin.structureBudget ? out.estructura / cfg.fin.structureBudget : null;
  fin._mc[key] = out;
  return out;
};
/* venta sugerida para una factura: RFC, nombre y monto por facturar */
/* referencia de una venta histórica para casar un XML: total de su factura estimada o, si no tenía factura, el total de la hoja */
F.histRef = (fin, ct) => { const mine = fin.invs.filter(i => i.contract_id === ct.id && i.status !== 'cancelada'); const h = mine.find(i => i.source === 'hoja'); return h ? +h.total : mine.length ? null : +((ct.legacy || {}).total || 0) || null; };
F.matchSale = function (fin, cfdi) {
  const rfc = (cfdi.receptor || {}).rfc, nm = (cfdi.receptor || {}).nombre, ym = (cfdi.fecha || '').slice(0, 7);
  return fin.sales.filter(s => s.st.billing !== 'efectivo' || s.ct.historic).map(s => {
    let sc = 0; const why = [];
    if (rfc && s.acc.rfc && s.acc.rfc.toUpperCase() === rfc) { sc += 3; why.push('RFC'); }
    const sim = nm ? Math.max(A.similarity(nm, s.acc.name || ''), A.similarity(nm, s.acc.legal_name || '')) : 0;
    if (sim >= 0.6) { sc += 1.5 * sim; why.push('nombre'); }
    if (s.ct.historic) {
      const ref = F.histRef(fin, s.ct);
      if (ref === null || Math.abs(ref - cfdi.total) > Math.max(5, cfdi.total * 0.03)) return { s, sc: 0, why };
      sc += 2; why.push('mismo total en la hoja');
      if ((s.ct.contracted_at || '').slice(0, 7) === ym) { sc += 1; why.push('mismo mes'); }
    } else if (s.st.unbilled > TOL && Math.abs(s.st.unbilled - cfdi.subtotal) <= TOL) { sc += 2; why.push('monto exacto por facturar'); }
    else if (s.st.unbilled > TOL && cfdi.subtotal <= s.st.unbilled + TOL) { sc += 0.75; why.push('cabe en lo pendiente por facturar'); }
    return { s, sc, why };
  }).filter(x => x.sc > 0).sort((a, b) => b.sc - a.sc);
};

/* ---------- operaciones ---------- */
const O = A.ops;
const S = () => A.S;
const err = msg => ({ ok: false, errors: Array.isArray(msg) ? msg : [msg] });
O.saveBilling = function (ctId, d) {
  const ct = S().get('contracts', ctId); if (!ct) return err('Venta no encontrada');
  if (d.start_date && d.end_date && d.end_date < d.start_date) return err('La fecha de fin no puede ser anterior al inicio.');
  const ch = {};
  for (const k of ['billing', 'credit_days', 'start_date', 'end_date', 'line', 'est_hours', 'est_variable']) if (d[k] !== undefined) ch[k] = d[k];
  if (ch.credit_days !== undefined && ch.credit_days !== null) ch.credit_days = +ch.credit_days;
  S().patch('contracts', ctId, ch, 'datos de facturación');
  return { ok: true };
};
/* folio legible por proyecto: AA-NNN según el año de venta. Se asigna una vez y no cambia. */
F.folioNum = f => { const m = /^(\d{2})-(\d+)$/.exec(f || ''); return m ? [m[1], +m[2]] : null; };
O.ensureFolios = function () {
  const cts = S().all('contracts'), miss = cts.filter(c => !c.folio);
  if (!miss.length) return 0;
  const top = {};
  for (const c of cts) { const p = F.folioNum(c.folio); if (p) top[p[0]] = Math.max(top[p[0]] || 0, p[1]); }
  miss.sort((a, b) => (a.contracted_at || '').localeCompare(b.contracted_at || '') || (a.created_at || '').localeCompare(b.created_at || '') || String(a.id).localeCompare(String(b.id)));
  for (const c of miss) { const yy = (c.contracted_at || A.today()).slice(2, 4); top[yy] = (top[yy] || 0) + 1; S().patch('contracts', c.id, { folio: `${yy}-${String(top[yy]).padStart(3, '0')}` }, 'folio de proyecto'); }
  return miss.length;
};
/* editar una venta ya cerrada: cliente, concepto, usuario, neto y datos de cobro.
   Lo facturado manda: el neto nuevo solo ajusta lo que falta facturar y la factura estimada de la hoja. */
O.saveSale = function (ctId, d) {
  const ct = S().get('contracts', ctId); if (!ct) return err('Venta no encontrada');
  const errs = [];
  let net, T = null;
  if (d.total !== undefined) { T = A.num(d.total); const b0 = d.billing || F.billing(ct); net = T === null ? null : b0 === 'efectivo' ? T : r2(T / (1 + F.ivaRate(S().cfg))); }
  else net = d.value_net === undefined ? +ct.value_net || 0 : A.num(d.value_net);
  if (net === null || net < 0) errs.push(d.total !== undefined ? 'Escribe el total (puede ser 0).' : 'Escribe el neto sin IVA (puede ser 0).');
  const accId = d.account_id || ct.account_id;
  if (!accId || !S().get('accounts', accId)) errs.push('Elige el cliente que te paga.');
  const sd = d.start_date !== undefined ? d.start_date : ct.start_date, ed = d.end_date !== undefined ? d.end_date : ct.end_date;
  if (sd && ed && ed < sd) errs.push('La fecha de fin no puede ser anterior al inicio.');
  if (errs.length) return err(errs);
  const rate = F.ivaRate(S().cfg), billing = d.billing || F.billing(ct);
  const ch = Object.assign({ account_id: accId, value_net: r2(net) }, T !== null ? { price_total: r2(T) } : {});
  for (const k of ['concept', 'end_user']) if (d[k] !== undefined) ch[k] = String(d[k] || '').trim() || null;
  for (const k of ['billing', 'start_date', 'end_date', 'line', 'est_hours', 'est_variable']) if (d[k] !== undefined) ch[k] = d[k] === '' ? null : d[k];
  if (d.credit_days !== undefined) ch.credit_days = d.credit_days === null || d.credit_days === '' ? null : +d.credit_days;
  ch.iva = billing === 'efectivo' ? 0 : r2(net * rate);
  const moneyChanged = r2(net) !== r2(+ct.value_net || 0) || billing !== F.billing(ct);
  S().patch('contracts', ctId, ch, 'venta editada');
  const invs = S().all('invoices').filter(i => i.contract_id === ctId);
  if (accId !== ct.account_id) {
    const nm = (S().get('accounts', accId) || {}).name || null;
    for (const i of invs) S().patch('invoices', i.id, Object.assign({ account_id: accId }, i.source === 'hoja' ? { receptor: nm } : {}), 'venta movida de cliente');
    const o = ct.opportunity_id && S().get('opportunities', ct.opportunity_id);
    if (o && o.account_id === ct.account_id) S().patch('opportunities', o.id, { account_id: accId }, 'venta movida de cliente');
  }
  const live = invs.filter(i => i.status !== 'cancelada'), hoja = live.filter(i => i.source === 'hoja');
  const realNet = r2(A.sum(live.filter(i => i.source !== 'hoja').map(i => +i.subtotal || 0)));
  if (moneyChanged && hoja.length) {
    const rest = billing === 'efectivo' ? 0 : r2(Math.max(0, net - realNet));
    const keep = rest > TOL ? hoja[0] : null;
    if (keep) S().patch('invoices', keep.id, { subtotal: rest, iva: r2(rest * rate), total: r2(rest * (1 + rate)) }, 'factura estimada ajustada al nuevo neto');
    for (const i of hoja.filter(i => i !== keep)) {
      for (const p of S().all('payments').filter(p => p.invoice_id === i.id)) S().patch('payments', p.id, { invoice_id: keep ? keep.id : null });
      S().remove('invoices', i.id, 'factura estimada ya no aplica');
    }
  }
  const warn = billing !== 'efectivo' && realNet > net + TOL ? `Ya facturaste ${A.fmtMoney(realNet)} sin IVA. Para dejarla en ${A.fmtMoney(net)} necesitas nota de crédito o cancelar y volver a facturar.` : null;
  return { ok: true, warn };
};
/* borrar una venta: con facturas o cobros pide confirmación y los borra con ella; los costos quedan sin proyecto
   y la oportunidad ganada regresa al embudo. La base guarda copia de todo en su historial. */
O.saleLinks = function (ctId) {
  const invs = S().all('invoices').filter(i => i.contract_id === ctId), pays = S().all('payments').filter(p => p.contract_id === ctId);
  return { invs, pays, exps: S().all('expenses').filter(x => x.contract_id === ctId), real: invs.filter(i => i.source !== 'hoja'), paid: r2(A.sum(pays.map(p => +p.amount || 0))) };
};
O.deleteSale = function (ctId, d) {
  const ct = S().get('contracts', ctId); if (!ct) return err('Venta no encontrada');
  const L = O.saleLinks(ctId);
  if ((L.real.length || L.pays.length) && !(d && d.confirm)) return err('Esta venta tiene facturas o cobros: marca la casilla para confirmar que también se borran.');
  for (const p of L.pays) S().remove('payments', p.id, 'venta eliminada');
  for (const i of L.invs) S().remove('invoices', i.id, 'venta eliminada');
  for (const x of L.exps) S().patch('expenses', x.id, { contract_id: null }, 'venta eliminada: costo sin proyecto');
  const o = ct.opportunity_id && S().get('opportunities', ct.opportunity_id);
  if (o && o.stage === 'won') {
    const h = S().all('stage_history').filter(x => x.opportunity_id === o.id && x.to_stage === 'won').sort((a, b) => (b.at || '').localeCompare(a.at || ''))[0];
    const back = h && h.from_stage && h.from_stage !== 'won' ? h.from_stage : 's07';
    S().patch('opportunities', o.id, { stage: back, status: 'activa', closed_at: null }, 'venta eliminada: regresa al embudo');
    S().put('stage_history', { opportunity_id: o.id, from_stage: 'won', to_stage: back, at: A.today(), actor: S().actor, kind: 'reapertura', reason: 'Venta eliminada en Finanzas' });
  }
  S().remove('contracts', ctId, 'venta eliminada');
  return { ok: true };
};
/* unir dos cuentas del mismo cliente. Cobros y gastos no se tocan: su account_id es tu cuenta de banco. */
O.mergeAccounts = function (fromId, toId, d) {
  const a = S().get('accounts', fromId), b = S().get('accounts', toId);
  if (!a || !b) return err('Elige la cuenta a la que se une.');
  if (fromId === toId) return err('Elige una cuenta distinta.');
  const eu = String((d && d.end_user) || '').trim() || null, n = {};
  for (const coll of ['contracts', 'invoices', 'opportunities', 'contacts', 'leads', 'tasks', 'activities']) {
    for (const x of S().all(coll).filter(x => x.account_id === fromId)) {
      S().patch(coll, x.id, Object.assign({ account_id: toId }, coll === 'contracts' && eu && !x.end_user ? { end_user: eu } : {}, coll === 'invoices' && x.source === 'hoja' ? { receptor: b.name } : {}), 'cuentas unidas');
      n[coll] = (n[coll] || 0) + 1;
    }
  }
  const notes = [b.notes, a.notes ? `De «${a.name}»: ${a.notes}` : ''].filter(Boolean).join('\n');
  if (notes !== (b.notes || '')) S().patch('accounts', toId, { notes }, 'cuentas unidas');
  O.addAlias(a.name, b.name);
  S().remove('accounts', fromId, 'unida con ' + b.name);
  return { ok: true, n };
};
O.addInvoice = function (cfdi, d) {
  if (!cfdi || !cfdi.ok) return err((cfdi && cfdi.errors) || 'XML no válido');
  if (cfdi.kind !== 'I') return err(cfdi.kind === 'P' ? 'Es un complemento de pago: súbelo como cobro.' : cfdi.kind === 'E' ? 'Es una nota de crédito (egreso): aún no se aplica automáticamente; regístrala con tu contadora.' : 'Tipo de comprobante no reconocido.');
  if (!cfdi.uuid) return err('La factura no trae UUID (timbre).');
  const id = 'inv-' + cfdi.uuid;
  if (S().get('invoices', id)) return err('Esta factura ya está registrada (mismo UUID ' + cfdi.uuid.slice(0, 8) + '…). No se duplicó.');
  const rfc = S().cfg.fin.rfc;
  if (rfc && cfdi.emisor.rfc && cfdi.emisor.rfc !== rfc.toUpperCase()) return err(`El emisor (${cfdi.emisor.rfc}) no es tu RFC: ¿es una factura de un proveedor? Regístrala como gasto.`);
  const ct = d.contract_id ? S().get('contracts', d.contract_id) : null;
  if (!ct) return err('Elige a qué venta corresponde la factura.');
  /* venta histórica (hoja): el XML reemplaza la factura estimada y corrige el neto con el real */
  let replaced = null;
  if (ct.historic) {
    replaced = S().all('invoices').find(i => i.source === 'hoja' && i.contract_id === ct.id && i.status !== 'cancelada') || null;
    const ref = replaced ? +replaced.total : S().all('invoices').some(i => i.contract_id === ct.id && i.status !== 'cancelada') ? null : +((ct.legacy || {}).total || 0);
    if (ref !== null && Math.abs(ref - cfdi.total) > Math.max(5, cfdi.total * 0.03)) return err(`El XML (${A.fmtMoney(cfdi.total, { cents: true })}) no coincide con lo que la hoja registró para esa venta (${A.fmtMoney(ref, { cents: true })}). Elige otra venta.`);
  }
  const credit = F.creditDays(ct, S().cfg);
  const inv = S().put('invoices', {
    id, uuid: cfdi.uuid, serie: cfdi.serie, folio: cfdi.folio, issued_at: cfdi.fecha, contract_id: ct.id, opportunity_id: ct.opportunity_id, account_id: ct.account_id,
    rfc_receptor: cfdi.receptor.rfc, receptor: cfdi.receptor.nombre, subtotal: cfdi.subtotal, iva: cfdi.iva, retenciones: cfdi.retenciones, total: cfdi.total,
    metodo: cfdi.metodo, forma: cfdi.forma, status: 'vigente', due_date: A.addDays(cfdi.fecha, credit), xml_name: d.xml_name || null, pdf_name: d.pdf_name || null,
    file_ref: null, source: 'xml',
  }, 'factura subida (XML)');
  const acc = S().get('accounts', ct.account_id);
  if (acc && !acc.rfc && cfdi.receptor.rfc) S().patch('accounts', acc.id, { rfc: cfdi.receptor.rfc, legal_name: acc.legal_name || cfdi.receptor.nombre || null }, 'RFC desde factura');
  if (ct.historic) {
    const myPays = S().all('payments').filter(p => p.contract_id === ct.id);
    for (const p of myPays) if (!p.invoice_id || (replaced && p.invoice_id === replaced.id)) S().patch('payments', p.id, { invoice_id: inv.id }, 'cobro ligado a la factura XML');
    if (replaced) S().remove('invoices', replaced.id, 'reemplazada por el XML ' + cfdi.uuid);
    const net = r2(A.sum(S().all('invoices').filter(i => i.contract_id === ct.id && i.status !== 'cancelada').map(i => +i.subtotal)));
    S().patch('contracts', ct.id, { billing: 'factura', value_net: net, iva_source: 'xml' }, 'neto real desde el XML');
    if (myPays.length) return { ok: true, invoice: inv, replaced: !!replaced };
  }
  if (d.paid && d.paid_at) O.addPayment({ contract_id: ct.id, invoice_id: inv.id, amount: inv.total, date: d.paid_at, method: F.FORMAS[cfdi.forma] || 'Transferencia', source: 'PUE', account_id: d.account_id || null });
  return { ok: true, invoice: inv };
};
O.applyComplement = function (cfdi) {
  if (!cfdi || !cfdi.ok || cfdi.kind !== 'P') return err('No es un complemento de pago (tipo P).');
  const invs = S().all('invoices'); const out = { ok: true, applied: [], missing: [], dup: 0 };
  for (const p of cfdi.pagos) for (const d of p.docs) {
    const inv = invs.find(i => i.uuid === d.uuid);
    if (!inv) { out.missing.push(d.uuid); continue; }
    const id = `pay-${cfdi.uuid}-${d.uuid}-${d.parcialidad}`;
    if (S().get('payments', id)) { out.dup++; continue; }
    O.addPayment({ id, contract_id: inv.contract_id, invoice_id: inv.id, amount: d.pagado, date: p.fecha, method: F.FORMAS[p.forma] || 'Transferencia', source: 'complemento', uuid_complemento: cfdi.uuid });
    out.applied.push({ inv, amount: d.pagado });
  }
  if (!out.applied.length && !out.dup) return err(out.missing.length ? 'Ninguna factura del complemento está registrada aún. Sube primero las facturas.' : 'Sin pagos aplicables.');
  return out;
};
O.addPayment = function (d) {
  const v = A.num(d.amount); if (v === null || v <= 0) return err('Registra el monto cobrado.');
  if (!d.date) return err('Registra la fecha del cobro.');
  if (d.date > A.today()) return err('La fecha del cobro no puede ser futura.');
  if (!d.contract_id) return err('Elige la venta.');
  const p = S().put('payments', Object.assign({ method: 'Transferencia', source: 'manual', invoice_id: null, account_id: null }, d, { amount: r2(v) }), 'cobro');
  return { ok: true, payment: p };
};
O.cancelInvoice = function (id) { S().patch('invoices', id, { status: 'cancelada', cancelled_at: A.today() }, 'factura cancelada'); return { ok: true }; };
O.addExpense = function (d) {
  if (!d.date) return err('Fecha requerida.');
  if (!d.category) return err('Elige la categoría.');
  let sub = A.num(d.subtotal), iva = A.num(d.iva), tot = A.num(d.total);
  const rate = S().cfg.ivaRate || 0.16;
  if (d.has_invoice) {
    if (tot !== null && sub === null) { sub = r2(tot / (1 + rate)); iva = r2(tot - sub); }
    else if (sub !== null && tot === null) { iva = iva === null ? r2(sub * rate) : iva; tot = r2(sub + iva); }
    else if (sub !== null && tot !== null && iva === null) iva = r2(tot - sub);
  } else { if (tot === null) tot = sub; sub = tot; iva = 0; }
  if (!tot || tot <= 0) return err('Registra el monto del gasto.');
  if (d.uuid && S().all('expenses').some(x => x.uuid && x.uuid === d.uuid && x.id !== d.id)) return err('Ese gasto ya está registrado (mismo UUID).');
  const x = S().put('expenses', Object.assign({ kind: 'estructura', account_id: null }, d, { subtotal: r2(sub), iva: r2(iva || 0), total: r2(tot), has_invoice: !!d.has_invoice }), 'gasto');
  return { ok: true, expense: x };
};
O.saveClose = function (key, items, closed) {
  for (const [id, it] of Object.entries(items)) if (it.pct !== null && (it.pct < 0 || it.pct > 100 || isNaN(it.pct))) return err('El avance va de 0 a 100% (' + id + ').');
  const id = 'cierre-' + key;
  const cur = S().get('closes', id) || { id, month: key, items: {} };
  S().put('closes', Object.assign({}, cur, { items: Object.assign({}, cur.items, items), closed: !!closed, closed_at: closed ? A.nowISO() : cur.closed_at || null, actor: S().actor }), 'cierre de mes');
  return { ok: true };
};
O.addOwnerPay = function (d) {
  const v = A.num(d.amount); if (v === null || v <= 0) return err('Registra el monto.');
  if (!['fijo', 'variable'].includes(d.kind)) return err('Indica si es pago fijo o variable.');
  if (!d.date) return err('Fecha requerida.');
  return { ok: true, pay: S().put('owner_pay', Object.assign({}, d, { amount: r2(v) }), 'pago de compensación') };
};
O.setCash = function (d) {
  const v = A.num(d.opening_balance); if (v === null) return err('Captura el saldo real de la cuenta.');
  if (!(d.name || '').trim()) return err('Nombre de la cuenta requerido.');
  const cur = d.id ? S().get('cash_accounts', d.id) : null;
  const hist = cur ? [...(cur.history || []), { balance: cur.opening_balance, date: cur.opening_date }].slice(-24) : [];
  return { ok: true, acc: S().put('cash_accounts', Object.assign({}, cur || {}, d, { opening_balance: r2(v), opening_date: d.opening_date || A.today(), history: hist }), 'saldo real') };
};
})();
