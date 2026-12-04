/* Arewá CRM · Inteligencia comercial */
(function () {
const A = globalThis.A;
const e = A.esc, U = A.ui, I = U.i, C = A.calc, CH = A.ch;
A.sim = A.sim || {};

A.period = function (M) {
  const k = A.fv('per', 'mes'), t = M.today;
  if (k === 'trimestre') return { k, a: A.quarterStart(t), b: A.quarterEnd(t), name: 'trimestre actual' };
  if (k === 'anio') return { k, a: t.slice(0, 4) + '-01-01', b: t.slice(0, 4) + '-12-31', name: 'año ' + t.slice(0, 4) };
  if (k === '90d') return { k, a: A.addDays(t, -89), b: t, name: 'últimos 90 días' };
  if (k === 'custom') { const a = A.fv('perA', A.monthStart(t)), b = A.fv('perB', t); return { k, a, b: b < a ? a : b, name: `${A.fmtDate(a)} – ${A.fmtDate(b)}` }; }
  return { k: 'mes', a: A.monthStart(t), b: A.monthEnd(t), name: A.MESES_L[+t.slice(5, 7) - 1] + ' ' + t.slice(0, 4) };
};
const TABS = [['forecast', 'Forecast'], ['conversion', 'Conversión'], ['demanda', 'Demanda'], ['experiencia', 'Experiencia'], ['meta', 'Meta Ads'], ['cuentas', 'Desarrollo de cuentas']];
A.V.inteligencia = function (M) {
  const tab = U.pref.get('intTab', 'forecast'), P = A.period(M);
  const head = `<div class="head"><div class="t"><h1>Inteligencia comercial</h1><p class="anchor">Cada número dice de dónde sale y qué hacer con él.</p></div></div>
  <div class="tabs" role="tablist">${TABS.map(([k, n]) => `<button role="tab" aria-selected="${tab === k}" data-act="intTab" data-k="${k}">${n}</button>`).join('')}</div>
  <div class="filters"><span class="small muted">Periodo</span><select data-filter="per" aria-label="Periodo">${U.opt([{ k: 'mes', name: 'Mes actual' }, { k: 'trimestre', name: 'Trimestre actual' }, { k: 'anio', name: 'Año actual' }, { k: '90d', name: 'Últimos 90 días' }, { k: 'custom', name: 'Personalizado' }], P.k)}</select>${P.k === 'custom' ? `<input type="date" data-filter="perA" value="${e(P.a)}" aria-label="Desde"><input type="date" data-filter="perB" value="${e(P.b)}" aria-label="Hasta">` : ''}<span class="small muted">${e(P.name)} · ${e(A.fmtDate(P.a))} a ${e(A.fmtDate(P.b))}</span></div>`;
  return head + (A.intel[tab] || A.intel.forecast)(M, P) + `<p class="foot-note"><span>Base: neto atribuible a Arewá, MXN sin IVA</span><span>Ventas = contratos por fecha de contratación (no facturación ni cobro)</span><span>Denominador cero = N/D</span><span>${A.S.env === 'demo' ? 'Datos DEMO ficticios' : 'Datos reales'}</span></p>`;
};
A.act.intTab = d => { U.pref.set('intTab', d.k); A.render(); };

const kpi = (k, v, s) => `<div class="card flat"><span class="lbl">${e(k)}</span><div class="stat" style="margin-top:4px"><span class="v">${v}</span>${s ? `<span class="s">${s}</span>` : ''}</div></div>`;
const groupStats = (M, P, keyFn, keys) => keys.map(k => {
  const os = M.opps.filter(o => keyFn(o) === k);
  const open = os.filter(C.isOpen), won = os.filter(o => o.stage === 'won' && A.inRange(o.closed_at, P.a, P.b)), lost = os.filter(o => o.stage === 'lost' && A.inRange(o.closed_at, P.a, P.b) && !o.historic_unverified);
  return { k, n: open.length, pipe: A.sum(open.map(o => +o.value_net || 0)), miss: open.filter(o => o.value_net === null || o.value_net === undefined).length, won: won.length, wonV: A.sum(won.map(o => +o.value_net || 0)), lost: lost.length, rate: won.length + lost.length ? won.length / (won.length + lost.length) : null };
}).filter(r => r.n || r.won || r.lost);
const statTable = (rows, label) => rows.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>${e(label)}</th><th class="r">Activas</th><th class="r">Pipeline neto</th><th class="r">Ganadas</th><th class="r">Valor ganado</th><th class="r">Tasa de cierre</th></tr></thead><tbody>${rows.map(r => `<tr><td>${e(r.k || 'Sin registrar')}</td><td class="r">${r.n}</td><td class="r">${A.fmtMoney(r.pipe)}${r.miss ? ` <span class="tiny muted">+${r.miss} N/D</span>` : ''}</td><td class="r">${r.won}</td><td class="r">${A.fmtMoney(r.wonV)}</td><td class="r">${r.rate === null ? '<span class="nd">N/D</span>' : A.fmtPct(r.rate)} <span class="tiny muted">(${r.won}/${r.won + r.lost})</span></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty small">Sin datos en el periodo</div>';

A.intel = {
  forecast(M, P) {
    const sim = A.sim, cfg = M.cfg, simOn = !!(sim.valuePct || sim.shiftDays || (sim.probs && Object.values(sim.probs).some(x => x !== '' && x !== undefined)));
    const cov = C.coverage(M.opps, M.contracts, M.targets, cfg, P.a, P.b, simOn ? sim : null);
    const fc = C.forecast(M.opps, cfg, M.today, simOn ? sim : null);
    const won = C.wonInPeriod(M.contracts, P.a, P.b);
    const inP = fc.rows.filter(r => A.inRange(r.d, P.a, P.b));
    const late = inP.filter(r => A.STAGE_IDX[r.o.stage] >= 4), early = inP.filter(r => A.STAGE_IDX[r.o.stage] < 4);
    const wLate = A.sum(late.map(r => r.w)), wEarly = A.sum(early.map(r => r.w));
    const steps = [{ name: 'Ganado en periodo', kind: 'ganado', start: 0, end: won.value, v: won.value }, { name: 'Ponderado 05–07', kind: 'add', start: won.value, end: won.value + wLate, v: wLate }, { name: 'Ponderado 01–04', kind: 'add', start: won.value + wLate, end: won.value + wLate + wEarly, v: wEarly }];
    if (cov.target !== null && cov.target !== undefined) { steps.push({ name: 'Meta del periodo', kind: 'meta', start: 0, end: cov.target, v: cov.target }); const gap = cov.target - (won.value + wLate + wEarly); if (gap > 0) steps.push({ name: 'Brecha por cubrir', kind: 'gap', start: won.value + wLate + wEarly, end: cov.target, v: gap }); }
    const months = Array.from({ length: 12 }, (_, i) => A.addMonths(A.monthStart(M.today), i - 11));
    const tl = months.map(m => { const w = C.wonInPeriod(M.contracts, m, A.monthEnd(m)); return { label: A.monthLabel(A.monthKey(m)), v: w.value, n: w.n, focus: m === A.monthStart(M.today) }; });
    const pr = cfg.probs;
    return `${simOn ? `<div class="banner demo">${I('flask')}<div><b>Escenario simulado.</b> Los gráficos usan tus supuestos; ningún registro cambia. <button class="btn sm" data-act="simReset">Volver a la base real</button></div></div>` : ''}
    <div class="grid g4">${kpi('Meta del periodo', cov.target === null || cov.target === undefined ? 'N/D' : A.fmtMoney(cov.target), cov.target === null || cov.target === undefined ? 'Regístrala en Ajustes › Metas' : 'suma de metas mensuales')}${kpi('Ganado (contratado)', A.fmtMoney(won.value), won.n + ' contrato(s)')}${kpi('Ponderado con cierre en el periodo', A.fmtMoney(cov.weighted), `${cov.used} oportunidad(es)`)}${kpi('Cobertura ponderada', cov.state === 'ok' ? A.fmtNum(cov.ratio, 2) + '×' : cov.state === 'cubierta' ? 'Meta cubierta' : 'N/D', cov.state === 'ok' ? 'ponderado / meta pendiente ' + A.fmtMoney(cov.pending) : cov.state === 'cubierta' ? 'lo ganado alcanza la meta' : e(cov.why || ''))}</div>
    <div class="grid g2 sec"><div class="card"><div class="card-h"><h2>${I('chart')}Brecha de meta</h2><span class="small muted">cascada del periodo</span></div>${CH.fig('wf', CH.waterfall(steps), 'h300', 'Cascada de meta')}<p class="tiny muted">La barra de meta es la referencia punteada; la brecha rayada es lo que falta generar. Excluidas por falta de monto o fecha: ${cov.excluded}.</p></div>
    <div class="card"><div class="card-h"><h2>${I('calcheck')}Forecast 30/60/90</h2><span class="small muted">bandas no solapadas</span></div>${CH.bars(fc.bands.map(b => ({ name: b.name, v: b.w, label: `${A.fmtMoney(b.w, { short: true })} · ${b.n}`, tip: `${b.n} oportunidad(es) · monto ${A.fmtMoney(b.v)} · ponderado ${A.fmtMoney(b.w)}`, color: b.k === 'vencida' ? '#D92D20' : undefined })))}
      <div class="stats sec"><div class="stat"><span class="k">Acumulado 30 d</span><span class="v" style="font-size:20px">${A.fmtMoney(fc.cum.c30)}</span></div><div class="stat"><span class="k">Acumulado 60 d</span><span class="v" style="font-size:20px">${A.fmtMoney(fc.cum.c60)}</span></div><div class="stat"><span class="k">Acumulado 90 d</span><span class="v" style="font-size:20px">${A.fmtMoney(fc.cum.c90)}</span></div></div>
      <p class="tiny muted" style="margin-top:6px">${fc.nOpen} activas · ${fc.excluded.length} fuera por datos faltantes · pausadas excluidas. «Cierre ya vencido» pide revisar la fecha, no se descarta.</p></div></div>
    <div class="grid g-side sec"><div class="card"><div class="card-h"><h2>${I('file')}Oportunidades que explican el cálculo</h2></div><div class="scroll"><table class="tbl stack"><thead><tr><th>Oportunidad</th><th>Etapa</th><th>Cierre</th><th class="r">Neto</th><th class="r">Prob.</th><th class="r">Ponderado</th></tr></thead><tbody>${fc.rows.sort((a, b) => a.d.localeCompare(b.d)).map(r => `<tr class="click" data-open="${e(r.o.id)}" tabindex="0"><td><b>${e(r.o.name)}</b><br><span class="small muted">${e(U.accName(M, r.o.account_id))}</span></td><td>${U.stageChip(r.o)}</td><td class="nowrap">${e(A.fmtDate(r.d))}${r.d < M.today ? ' <span class="chip bad">vencida</span>' : ''}</td><td class="r">${A.fmtMoney(r.v)}</td><td class="r">${A.fmtPct(r.p)}</td><td class="r">${A.fmtMoney(r.w)}</td></tr>`).join('')}${fc.excluded.map(x => `<tr class="click" data-open="${e(x.o.id)}" tabindex="0"><td><b>${e(x.o.name)}</b><br><span class="small muted">${e(U.accName(M, x.o.account_id))}</span></td><td>${U.stageChip(x.o)}</td><td colspan="4"><span class="chip warn">${I('alert')}${e(x.why)}: fuera del cálculo</span></td></tr>`).join('')}</tbody></table></div></div>
    <div class="card"><div class="card-h"><h3>${I('flask')}Simular sin modificar registros</h3></div><form id="simForm" class="fgrid" onsubmit="return false">
      <label class="field"><span>Monto ± %</span><input type="number" id="sim-valuePct" name="valuePct" value="${e(sim.valuePct || '')}" step="5" data-sim></label><label class="field"><span>Mover fechas (días)</span><input type="number" id="sim-shiftDays" name="shiftDays" value="${e(sim.shiftDays || '')}" step="7" data-sim></label>
      ${A.STAGES.map(s => `<label class="field"><span>${s.n} ${e(s.short)} <em>base ${Math.round(pr[s.id] * 100)}%</em></span><input type="number" id="sim-p_${s.id}" name="p_${s.id}" min="0" max="1" step="0.05" value="${e(sim.probs && sim.probs[s.id] !== undefined ? sim.probs[s.id] : '')}" placeholder="${pr[s.id]}" data-sim></label>`).join('')}
    </form><button class="btn sm" data-act="simReset" style="margin-top:10px">Limpiar simulación</button></div></div>
    <div class="card sec"><div class="card-h"><h2>${I('chart')}Contratación neta · 12 meses</h2></div>${CH.fig('tl12', CH.line(tl), 'h260', 'Contratación por mes')}</div>`;
  },
  conversion(M, P) {
    const wr = C.winRate(M.opps, P.a, P.b), cy = C.cycle(M.opps, P.a, P.b), tk = C.ticket(M.contracts, P.a, P.b);
    const nNew = M.opps.filter(o => A.inRange(o.opened_at, P.a, P.b)).length;
    const conv = C.conversion(M.opps, M.hist, P.a, P.b);
    const par = C.lossPareto(M.opps, P.a, P.b);
    const buckets = [['0–7', 0, 7], ['8–14', 8, 14], ['15–30', 15, 30], ['31–60', 31, 60], ['60+', 61, 1e9]];
    const open = M.opps.filter(C.isOpen);
    const grid = A.STAGES.map(s => buckets.map(b => open.filter(o => o.stage === s.id && M.ov[o.id].age !== null && M.ov[o.id].age >= b[1] && M.ov[o.id].age <= b[2]).length));
    const mx = Math.max(1, ...grid.flat());
    return `<div class="grid g4">${kpi('Tasa de cierre', wr.rate === null ? 'N/D' : A.fmtPct(wr.rate), `${wr.won} ganadas / ${wr.won + wr.lost} decisiones cerradas`)}${kpi('Ciclo de venta', cy.n ? `${A.fmtNum(cy.median)} d` : 'N/D', cy.n ? `mediana · promedio ${A.fmtNum(cy.mean)} d · n=${cy.n}` : 'sin ganadas con apertura conocida')}${kpi('Ticket promedio', tk.value === null ? 'N/D' : A.fmtMoney(tk.value), `${tk.n} contrato(s) únicos`)}${kpi('Oportunidades nuevas', nNew, 'por fecha de apertura')}</div>
    <div class="grid g2 sec"><div class="card"><div class="card-h"><h2>${I('kanban')}Conversión por cohorte de entrada</h2><span class="small muted">no es stock</span></div>
      ${CH.bars(conv.map(r => ({ name: `${A.stageById(r.stage).n} ${r.name}`, v: r.rate === null ? 0 : r.rate, label: r.rate === null ? 'N/D' : A.fmtPct(r.rate), tip: `Entradas ${r.entries} · avanzaron ${r.advanced} (saltos ${r.skippedNext}) · perdidas ${r.lost} · pendientes ${r.pending} · en pausa ${r.paused}` })), { max: 1 })}
      <div class="scroll sec"><table class="tbl"><thead><tr><th>Etapa</th><th class="r">Entradas</th><th class="r">Avanzaron</th><th class="r">Con salto</th><th class="r">Perdidas</th><th class="r">Pendientes</th></tr></thead><tbody>${conv.map(r => `<tr><td>${e(A.stageById(r.stage).n + ' ' + r.name)}</td><td class="r">${r.entries}</td><td class="r">${r.advanced}</td><td class="r">${r.skippedNext}</td><td class="r">${r.lost}</td><td class="r">${r.pending + r.paused}</td></tr>`).join('')}</tbody></table></div>
      <p class="tiny muted" style="margin-top:6px">Cohorte: oportunidades que entraron a la etapa en el periodo. Tasa = avanzaron / (avanzaron + perdidas); las pendientes se muestran aparte. Las migradas solo cuentan desde su adopción.</p></div>
    <div class="card"><div class="card-h"><h2>${I('alert')}Motivos de pérdida</h2><span class="small muted">${par.total} perdida(s) en el periodo</span></div>${CH.fig('pareto', CH.pareto(par.rows), 'h300', 'Pareto de pérdidas')}<div class="sec">${par.rows.filter(r => r.reason).map(r => { const learn = M.opps.filter(o => o.stage === 'lost' && (o.loss_reason || 'Sin motivo registrado') === r.reason && o.loss_learning && A.inRange(o.closed_at, P.a, P.b)).map(o => o.loss_learning); return learn.length ? `<p class="small"><b>${e(r.reason)}:</b> ${learn.map(e).join(' · ')}</p>` : ''; }).join('')}</div></div></div>
    <div class="card sec"><div class="card-h"><h2>${I('hourglass')}Antigüedad en la etapa</h2><span class="small muted">activas hoy · detecta estancamiento</span></div>
      <div class="heat" style="grid-template-columns:140px repeat(${buckets.length},minmax(0,1fr))"><span></span>${buckets.map(b => `<span class="hh">${b[0]} días</span>`).join('')}${A.STAGES.map((s, i) => `<span class="hh" style="justify-content:flex-start">${s.n} ${e(s.short)}</span>${grid[i].map((n, j) => `<span class="hc" style="background:${CH.seq(n / mx)};color:${n / mx > 0.55 ? '#fff' : 'var(--ink)'}" data-tip="${e(`${s.short} · ${buckets[j][0]} días: ${n}`)}">${n || ''}</span>`).join('')}`).join('')}</div>
      <p class="tiny muted" style="margin-top:8px">Umbral de alerta propuesto: más de ${M.cfg.cadence.stallDays} días sin interacción significativa, excepto espera acordada. Un ciclo largo no se penaliza por sí mismo.</p></div>`;
  },
  demanda(M, P) {
    const opened = M.opps.filter(o => A.inRange(o.opened_at || A.isoToLocalDate(o.created_at), P.a, P.b));
    const byCh = A.groupBy(opened, o => o.acquisition_channel || 'Sin registrar');
    const chRows = Object.entries(byCh).map(([k, v]) => ({ name: k, v: v.length })).sort((a, b) => b.v - a.v);
    const parts = chRows.slice(0, 4).map((r, i) => ({ name: r.name, v: r.v, color: CH.CAT[i] })); const rest = A.sum(chRows.slice(4).map(r => r.v)); if (rest) parts.push({ name: 'Otros', v: rest, color: CH.COL.c0 });
    const mode = A.fv('heatMode', 'n');
    const terrs = M.cfg.dict.territories, meth = M.cfg.dict.methodStages;
    const cell = (t, m) => { const os = M.opps.filter(o => (o.solution || {}).territories && o.solution.territories.includes(t) && (o.solution.method_stages || []).includes(m)); if (mode === 'v') return A.sum(os.map(o => +o.value_net || 0)); if (mode === 'w') { const w = os.filter(o => o.stage === 'won').length, l = os.filter(o => o.stage === 'lost' && !o.historic_unverified).length; return w + l ? w / (w + l) : null; } return os.length; };
    const hv = terrs.map(t => meth.map(m => cell(t, m))); const hmax = Math.max(1e-9, ...hv.flat().filter(x => x !== null));
    const trig = A.groupBy(M.opps.filter(o => o.main_trigger), o => o.main_trigger);
    return `<div class="grid g2"><div class="card"><div class="card-h"><h2>${I('megaphone')}Canal de adquisición</h2><span class="small muted">atribución primaria · oportunidades abiertas en el periodo</span></div>
      ${opened.length ? `<div style="display:grid;grid-template-columns:minmax(0,220px) minmax(0,1fr);gap:16px;align-items:center">${CH.fig('donut', CH.donut(parts, String(opened.length)), 'h260', 'Dona de canales')}<div class="legend" style="flex-direction:column">${parts.map(p => `<span><i style="background:${p.color}"></i>${e(p.name)} · ${p.v} (${Math.round((100 * p.v) / opened.length)}%)</span>`).join('')}</div></div>` : '<div class="empty small">Sin oportunidades abiertas en el periodo</div>'}
      <p class="tiny muted">Cada oportunidad cuenta una vez por su canal primario. La atribución asistida no se suma aquí.</p></div>
    <div class="card"><div class="card-h"><h2>${I('grid')}Territorio × etapa metodológica</h2><div class="seg">${[['n', 'Conteo'], ['v', 'Valor'], ['w', 'Cierre']].map(([k, n]) => `<button aria-pressed="${mode === k}" data-act="setf" data-k="heatMode" data-val="${k}">${n}</button>`).join('')}</div></div>
      <div class="heat" style="grid-template-columns:110px repeat(${meth.length},minmax(0,1fr))"><span></span>${meth.map(m => `<span class="hh">${e(m)}</span>`).join('')}${terrs.map((t, i) => `<span class="hh" style="justify-content:flex-start">${e(t)}</span>${hv[i].map((v, j) => `<span class="hc" style="background:${v === null ? '#F4F1EA' : CH.seq(v / hmax)};color:${v !== null && v / hmax > 0.55 ? '#fff' : 'var(--ink)'}" data-tip="${e(t + ' × ' + meth[j])}">${v === null ? 'N/D' : mode === 'v' ? A.fmtMoney(v, { short: true }) : mode === 'w' ? A.fmtPct(v) : v || ''}</span>`).join('')}`).join('')}</div>
      <p class="tiny muted" style="margin-top:8px">Filtros de pertenencia no aditivos: una oportunidad con varios territorios aparece en cada uno; no sumes las celdas. Rentabilidad: disponible cuando ABI entregue datos.</p></div></div>
    <div class="grid g2 sec"><div class="card"><div class="card-h"><h2>Por sector</h2></div>${statTable(groupStats(M, P, o => (M.acById[o.account_id] || {}).sector, M.cfg.dict.sectors.concat([undefined])), 'Sector')}</div>
    <div class="card"><div class="card-h"><h2>Por tamaño</h2></div>${statTable(groupStats(M, P, o => (M.acById[o.account_id] || {}).size, M.cfg.dict.sizes.concat([undefined])), 'Colaboradores')}</div></div>
    <div class="grid g2 sec"><div class="card"><div class="card-h"><h2>Por modalidad</h2></div>${statTable(groupStats(M, P, o => U.motion(o.sales_motion), A.MOTIONS.map(m => m.name)), 'Modalidad')}</div>
    <div class="card"><div class="card-h"><h2>${I('zap')}Detonante principal</h2><span class="small muted">todas las oportunidades</span></div>${CH.bars(Object.entries(trig).map(([k, v]) => ({ name: k, v: v.length, label: v.length })).sort((a, b) => b.v - a.v))}</div></div>`;
  },
  experiencia(M, P) {
    const fb = M.cxfb.filter(f => A.inRange(f.responded_at || f.invited_at, P.a, P.b));
    const all = C.cx(fb), cfg = M.cfg;
    const resp = M.leads.filter(l => l.first_response_at && A.inRange(A.isoToLocalDate(l.entered_at), P.a, P.b)).map(l => A.bizHoursBetween(l.entered_at, l.first_response_at, cfg.businessHours));
    const exig = M.tasks.filter(t => t.owner_side === 'arewa' && t.status !== 'cancelado' && t.due && t.due <= M.today && A.inRange(t.due, P.a, P.b));
    const okT = exig.filter(t => t.status === 'cumplido' && (t.completed_at || '9') <= t.due).length;
    const fr = M.frictions.filter(x => A.inRange(x.date, P.a, P.b));
    return `${all.n && all.n < cfg.cxMinN ? `<div class="banner warn">${I('alert')}<div>Muestra chica (n=${all.n} &lt; ${cfg.cxMinN}): úsala para aprender, no para evaluar al vendedor.</div></div>` : ''}
    <div class="grid g4">${kpi('Índice CX', all.index === null ? 'N/D' : A.fmtNum(all.index), `(media − 1) / 4 × 100 · n=${all.n}`)}${kpi('CSAT comercial', all.csat === null ? 'N/D' : A.fmtPct(all.csat), `% de 4–5 · n=${all.csatN}`)}${kpi('Facilidad (CES)', all.ces === null ? 'N/D' : A.fmtNum(all.ces, 1) + ' / 5', 'promedio')}${kpi('Tasa de respuesta', all.responseRate === null ? 'N/D' : A.fmtPct(all.responseRate), `${all.n} de ${all.invited} invitadas`)}</div>
    <div class="grid g2 sec"><div class="card"><div class="card-h"><h2>${I('star')}Cinco atributos</h2><span class="small muted">escala 1–5</span></div>${all.n ? CH.fig('cxradar', CH.radar(all.attrs.map(a => ({ name: a.name, v: a.mean })), { max: 5, dec: 1, target: 4 }), 'h300', 'Radar de experiencia') + '<p class="tiny muted">Línea punteada: meta inicial configurable 4.0.</p>' : `<div class="empty">${I('star')}<b>Sin respuestas en el periodo</b><span class="small">No se imputan faltantes.</span></div>`}</div>
    <div class="card"><div class="card-h"><h2>Distribución</h2><span class="small muted">1 rojo · 3 neutro · 5 azul</span></div>${all.attrs.map(a => `<div style="display:grid;grid-template-columns:110px minmax(0,1fr) 70px;gap:10px;align-items:center;padding:6px 0"><span class="small">${e(a.name)}</span>${CH.likert(a.dist)}<span class="small num" style="text-align:right">${a.mean === null ? 'N/D' : A.fmtNum(a.mean, 1)} · n=${a.n}</span></div>`).join('')}
      <div class="sec"><span class="lbl">Comentarios</span>${all.comments.length ? all.comments.map(c => `<p class="small" style="margin-top:6px">«${e(c.c)}» <span class="muted">· ${e((c.moment || '').replace('_', ' '))}</span></p>`).join('') : '<p class="small muted">Sin comentarios.</p>'}</div></div></div>
    <div class="grid g3 sec">${kpi('Primera respuesta a leads', resp.length ? A.fmtNum(A.median(resp), 1) + ' h' : 'N/D', `mediana en horas hábiles · n=${resp.length}`)}${kpi('Compromisos propios a tiempo', exig.length ? A.fmtPct(okT / exig.length) : 'N/D', `${okT} de ${exig.length} vencidos evaluables`)}${kpi('Fricciones', fr.length, `${fr.filter(x => x.resolved).length} con recuperación registrada`)}</div>
    <p class="small muted sec">La experiencia comercial no es satisfacción con la capacitación ni impacto (AIS): alimenta inteligencia comercial y de clientes.</p>`;
  },
  meta(M, P) {
    const m = C.metaAds(M, P.a, P.b), cfg = M.cfg;
    const funnel = [{ name: 'Leads', v: m.leads }, { name: 'Válidos', v: m.valid }, { name: 'Convertidos', v: m.converted }, { name: 'Calificados (≥02)', v: m.qualified }, { name: 'Ganados', v: m.won }];
    const nd = x => x === null || x === undefined ? 'N/D' : x;
    return `<div class="banner demo">${I('info')}<div><b>Captura manual o CSV.</b> La integración real con Meta requiere credenciales y un backend; no se simula una conexión. No se comparten notas privadas ni cumpleaños con la plataforma. La atribución observada no prueba causalidad.</div></div>
    <div class="grid g4">${kpi('Gasto del periodo', m.spend === null ? 'N/D' : A.fmtMoney(m.spend), m.spend === null ? 'sin gasto registrado' : 'prorrateado por días')}${kpi('CPL (lead válido)', nd(m.cpl === null ? null : A.fmtMoney(m.cpl)), `${m.valid} válidos · ${m.unknown} sin validar`)}${kpi('Costo por lead calificado', nd(m.cpql === null ? null : A.fmtMoney(m.cpql)), `${m.qualified} calificados`)}${kpi('CAC de pauta', nd(m.cac === null ? null : A.fmtMoney(m.cac)), `${m.wonNew} cliente(s) nuevo(s) · solo pauta`)}</div>
    <div class="grid g4 sec">${kpi('ROAS comercial', m.roas === null ? 'N/D' : A.fmtNum(m.roas, 1) + '×', 'valor contratado neto / gasto (no cobrado)')}${kpi('Lead → oportunidad', m.leadToOpp === null ? 'N/D' : A.fmtPct(m.leadToOpp), `${m.converted} de ${m.leads}`)}${kpi('Oportunidad → ganada', m.oppToWon === null ? 'N/D' : A.fmtPct(m.oppToWon), `${m.won} de ${m.converted}`)}${kpi('Primera respuesta', m.respMedian === null ? 'N/D' : A.fmtNum(m.respMedian, 1) + ' h', `mediana · ${m.respInSla === null ? 'N/D' : A.fmtPct(m.respInSla)} dentro de ${cfg.cadence.metaAdsHours} h`)}</div>
    <div class="grid g2 sec"><div class="card"><div class="card-h"><h2>${I('megaphone')}Embudo de la cohorte</h2><span class="small muted">leads que entraron en el periodo</span></div>${CH.bars(funnel.map((f, i) => ({ name: f.name, v: f.v, label: f.v + (i && funnel[i - 1].v ? ` · ${Math.round((100 * f.v) / funnel[i - 1].v)}%` : ''), sel: i === funnel.length - 1 })))}<p class="tiny muted" style="margin-top:8px">Cohorte por fecha de entrada del lead; las conversiones pueden ocurrir después del periodo.</p></div>
    <div class="card"><div class="card-h"><h2>${I('alert')}Leads sin respuesta</h2><span class="small muted">${m.late.length} fuera de objetivo</span></div>${m.waiting.length ? `<div class="list">${m.waiting.map(l => { const s = C.leadSla(l, cfg); return `<div class="li"><div class="bd"><b>${e(l.contact_name || l.company || 'Lead')}</b><span class="small ${s.late ? '' : 'muted'}">${A.fmtNum(s.hours, 1)} h hábiles · ${e(A.fmtDateTime(l.entered_at))}</span></div><button class="btn sm" data-act="respondLead" data-id="${e(l.id)}">Responder</button></div>`; }).join('')}</div>` : '<p class="small muted">Todos los leads del periodo tienen respuesta.</p>'}</div></div>
    <div class="card sec"><div class="card-h"><h2>${I('megaphone')}Campañas y gasto</h2><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn sm" data-act="newCampaign">${I('plus')}Campaña</button><button class="btn sm pri" data-act="newSpend">${I('plus')}Registrar gasto</button><button class="btn sm" data-act="impTab">${I('upload')}Importar leads CSV</button></div></div>
      ${M.campaigns.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>Campaña</th><th>ID</th><th class="r">Leads (periodo)</th><th class="r">Gasto (periodo)</th><th class="r">CPL</th><th>Registros de gasto</th></tr></thead><tbody>${M.campaigns.map(c => { const ls = M.leads.filter(l => l.campaign_id === c.id && A.inRange(A.isoToLocalDate(l.entered_at), P.a, P.b)); const vl = ls.filter(l => l.valid === true).length; const sp = C.spendInPeriod(M.spend.filter(s => s.campaign_ref === c.id), P.a, P.b); return `<tr><td><b>${e(c.name)}</b><br><span class="small muted">${e(c.adset || '')}</span></td><td class="small">${e(c.campaign_id || '—')}</td><td class="r">${ls.length}</td><td class="r">${sp === null ? 'N/D' : A.fmtMoney(sp)}</td><td class="r">${sp !== null && vl ? A.fmtMoney(sp / vl) : 'N/D'}</td><td class="small">${M.spend.filter(s => s.campaign_ref === c.id).map(s => `${A.fmtDate(s.period_start)}–${A.fmtDate(s.period_end)}: ${A.fmtMoney(s.amount)}`).join('<br>') || '—'}</td></tr>`; }).join('')}</tbody></table></div>` : `<div class="empty">${I('megaphone')}<b>Sin campañas registradas</b><span class="small">Sin gasto conocido las métricas de costo son N/D.</span></div>`}</div>`;
  },
  cuentas(M, P) {
    const byAcc = A.groupBy(M.contracts, c => c.account_id);
    const rows = Object.entries(byAcc).map(([id, cs]) => ({ id, name: U.accName(M, id), n: cs.length, v: A.sum(cs.map(c => +c.value_net || 0)) }));
    const inP = M.contracts.filter(c => A.inRange(c.contracted_at, P.a, P.b));
    const exp = inP.filter(c => { const o = M.oppById[c.opportunity_id]; return o && o.account_type === 'existente'; });
    const totP = A.sum(inP.map(c => +c.value_net || 0)), expV = A.sum(exp.map(c => +c.value_net || 0));
    const dormant = M.accounts.filter(a => a.relation === 'Dormida' || a.relation === 'Cliente previo');
    const refs = M.leads.filter(l => l.channel === 'Referido');
    const concentration = rows.length ? Math.max(...rows.map(r => r.v)) / Math.max(1, A.sum(rows.map(r => r.v))) : null;
    const scatter = (W, H) => {
      const L = 58, R = 18, T = 16, B = 32, w = W - L - R, h = H - T - B; const mx = Math.max(3, ...rows.map(r => r.n)), my = CH.niceMax(Math.max(1, ...rows.map(r => r.v)));
      const x = n => L + (n / mx) * w, y = v => T + h - (v / my) * h; let s = '';
      for (let k = 0; k <= 2; k++) s += `<line x1="${L}" x2="${W - R}" y1="${y((my * k) / 2)}" y2="${y((my * k) / 2)}" stroke="${k ? CH.COL.grid : CH.COL.base}"/><text x="${L - 8}" y="${y((my * k) / 2) + 4}" font-size="11" fill="${CH.COL.muted}" text-anchor="end">${e(A.fmtMoney((my * k) / 2, { short: true }))}</text>`;
      for (let n = 0; n <= mx; n++) s += `<text x="${x(n)}" y="${H - 12}" font-size="11" fill="${CH.COL.muted}" text-anchor="middle">${n}</text>`;
      s += `<text x="${W - R}" y="${H - 1}" font-size="11" fill="${CH.COL.muted}" text-anchor="end">Contratos únicos →</text>`;
      rows.forEach(r => { s += `<circle cx="${x(r.n)}" cy="${y(r.v)}" r="8" fill="${r.n >= 2 ? CH.COL.ink2 : '#B7AE9C'}" stroke="#fff" stroke-width="2" data-tip="${e(r.name + ': ' + r.n + ' contrato(s) · ' + A.fmtMoney(r.v))}"/><text x="${x(r.n) + 12}" y="${y(r.v) + 4}" font-size="11.5" fill="${CH.COL.ink}">${e(r.name.split(' ').slice(0, 2).join(' '))}</text>`; });
      return s;
    };
    return `<div class="grid g4">${kpi('Valor de cuentas existentes', A.fmtMoney(expV), totP ? A.fmtPct(expV / totP) + ' del contratado en el periodo' : 'sin contratación en el periodo')}${kpi('Cuentas con contrato', rows.length, rows.filter(r => r.n >= 2).length + ' recurrente(s)')}${kpi('Concentración', concentration === null ? 'N/D' : A.fmtPct(concentration), 'peso de la cuenta mayor en lo contratado')}${kpi('Referidos recibidos', refs.length, 'leads con canal Referido')}</div>
    <div class="grid g2 sec"><div class="card"><div class="card-h"><h2>${I('repeat')}Valor histórico × recurrencia</h2></div>${rows.length ? CH.fig('accsc', scatter, 'h300', 'Cuentas por valor y recurrencia') : '<div class="empty small">Sin contratos</div>'}<p class="tiny muted">Recurrencia por contratos únicos, nunca por facturas. Rentabilidad histórica: N/D hasta conectar ABI.</p></div>
    <div class="card"><div class="card-h"><h2>${I('refresh')}Agenda de relación</h2></div><span class="lbl">Cuentas dormidas o clientes previos</span>${dormant.length ? dormant.map(a => `<div class="li"><div class="bd"><b><a href="#ac-${e(a.id)}">${e(a.name)}</a></b><span class="small muted">${e(a.relation)}${a.next_contact ? ' · próximo contacto ' + e(A.fmtDate(a.next_contact)) : ''}</span></div><button class="btn sm" data-act="newOpp" data-account="${e(a.id)}">Nueva necesidad</button></div>`).join('') : '<p class="small muted">Ninguna.</p>'}
      <span class="lbl sec" style="display:block">Oportunidades en pausa</span>${M.opps.filter(o => o.status === 'pausada').map(o => `<div class="small" style="padding:4px 0"><a href="#opp-${e(o.id)}">${e(o.name)}</a> · ${e(o.pause_reason || '')}${o.pause_review ? ' · revisar ' + e(A.fmtDate(o.pause_review)) : ''}</div>`).join('') || '<p class="small muted">Ninguna.</p>'}
      <p class="tiny muted" style="margin-top:8px">Un contacto dormido no es una oportunidad: se reactiva con una necesidad nueva y evidencia.</p></div></div>`;
  },
};
A.act.simReset = () => { A.sim = {}; A.render(); };
document.addEventListener('input', ev => {
  if (!ev.target.matches('[data-sim]')) return;
  const form = document.getElementById('simForm'); const v = A.ui.vals(form);
  A.sim = { valuePct: v.valuePct || 0, shiftDays: v.shiftDays || 0, probs: {} };
  for (const s of A.STAGES) if (v['p_' + s.id] !== null && v['p_' + s.id] !== undefined) A.sim.probs[s.id] = Math.max(0, Math.min(1, v['p_' + s.id]));
  clearTimeout(A._simT); A._simT = setTimeout(() => A.render(), 250);
});
A.act.newCampaign = () => U.modal({
  title: 'Nueva campaña', body: `<div class="fgrid">${U.f('Nombre', 'name', '', { req: true })}${U.f('ID de campaña (Meta)', 'campaign_id', '', { opt: true })}${U.f('Conjunto de anuncios', 'adset', '', { opt: true })}${U.f('Objetivo', 'objective', '', { opt: true })}</div>`,
  onSubmit: v => { if (!v.name) return { ok: false, errors: ['Nombre requerido.'] }; A.S.put('campaigns', Object.assign(v, { platform: 'Meta', status: 'activa' })); return { ok: true, toast: 'Campaña registrada' }; },
});
A.act.newSpend = () => { const M = A.S.model(); if (!M.campaigns.length) return A.act.newCampaign(); U.modal({
  title: 'Registrar gasto publicitario', sub: 'Gasto real del periodo, MXN. Se prorratea por días cuando el periodo de análisis no coincide.',
  body: `<div class="fgrid">${U.f('Campaña', 'campaign_ref', M.campaigns[0].id, { type: 'select', options: M.campaigns.map(c => ({ k: c.id, name: c.name })) })}${U.f('Monto (MXN)', 'amount', null, { type: 'number', min: 0, step: '0.01', req: true })}${U.f('Desde', 'period_start', A.monthStart(M.today), { type: 'date', req: true })}${U.f('Hasta', 'period_end', A.monthEnd(M.today), { type: 'date', req: true })}${U.f('Fuente', 'import_source', 'manual', { opt: true })}</div>`,
  onSubmit: v => { if (v.amount === null || v.amount < 0 || !v.period_start || !v.period_end || v.period_end < v.period_start) return { ok: false, errors: ['Monto y periodo válidos requeridos.'] }; A.S.put('ad_spend', Object.assign(v, { currency: 'MXN' })); return { ok: true, toast: 'Gasto registrado' }; },
}); };
})();
