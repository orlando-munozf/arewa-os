/* Arewá OS · Finanzas: vistas y formularios (solo Arewá; sin finanzas personales) */
(function () {
const A = globalThis.A;
const e = A.esc, U = A.ui, I = U.i, f = U.f, F = A.fin, CH = A.ch;
const S = () => A.S, cfg = () => A.S.cfg, M = () => A.S.model();
const $ = v => A.fmtMoney(v, { cents: v !== null && v !== undefined && Math.round(Math.abs(+v) * 100) % 100 !== 0 });
const $s = v => A.fmtMoney(v, { short: true });
const res = (r, toast) => (r && r.ok === false ? r : Object.assign({ ok: true, toast }, r || {}));

/* ---------- piezas comunes ---------- */
A.finMonth = () => U.pref.get('finMonth', A.today().slice(0, 7));
A.act.finMonth = d => { const k = d.k || A.addMonths(A.finMonth() + '-01', +d.d).slice(0, 7); U.pref.set('finMonth', k > A.today().slice(0, 7) ? A.today().slice(0, 7) : k); A.render(); };
const mpick = () => { const k = A.finMonth(), now = A.today().slice(0, 7); return `<div class="mpick" role="group" aria-label="Mes"><button class="btn sm icon" data-act="finMonth" data-d="-1" aria-label="Mes anterior">${I('chev', 'flip')}</button><b>${e(A.MESES_L[+k.slice(5, 7) - 1])} ${k.slice(0, 4)}</b><button class="btn sm icon" data-act="finMonth" data-d="1" aria-label="Mes siguiente" ${k >= now ? 'disabled' : ''}>${I('chev')}</button>${k !== now ? `<button class="btn sm ghost" data-act="finMonth" data-k="${now}">Hoy</button>` : ''}</div>`; };
const stChip = st => `<span class="chip ${st.cls}">${I(st.icon)}${e(st.name)}</span>`;
const lineTag = l => `<span class="tag ${l === 'core' ? 'core' : l === 'otros' ? 'otros' : ''}">${l === 'core' ? 'CORE' : l === 'otros' ? 'Otros' : 'Arewá'}</span>`;
const kpi = (label, v, sub, tech) => `<div class="stat"><span class="k">${e(label)}${tech ? ` <span class="tech">${e(tech)}</span>` : ''}</span><span class="v">${v}</span>${sub ? `<span class="s">${sub}</span>` : ''}</div>`;
const meter = (p, cls) => `<span class="meter ${cls || ''}" role="img" aria-label="${A.fmtPct(p)}"><i style="width:${Math.max(0, Math.min(100, (p || 0) * 100))}%"></i></span>`;
/* nombre corto de una factura: serie-folio, UUID corto o «estimada (hoja)» si viene de la hoja sin XML */
const invLabel = i => [i.serie, i.folio].filter(Boolean).join('-') || (i.uuid ? i.uuid.slice(0, 8) + '…' : i.source === 'hoja' ? 'estimada (hoja)' : 'sin folio');
const saleName = s => `${e(s.acc.name || 'Cuenta')} · ${e(s.opp.name || 'Venta')}`;
const finHead = (title, anchor, acts) => `<div class="head"><div class="t"><h1>${e(title)}</h1>${anchor ? `<p class="anchor">${e(anchor)}</p>` : ''}</div><div class="acts">${acts || ''}</div></div>`;

/* ---------- Proyectos: vigentes (por mes de venta), por mes e historial ---------- */
const DOTL = { e: 'Entregado', f: 'Facturado', c: 'Cobrado' };
const saleTitle = s => s.ct.concept || (s.ct.historic ? s.ct.product_label : s.opp.name) || s.ct.product_label || 'Venta';
const saleSub = s => saleTitle(s) + (s.ct.end_user ? ' para ' + s.ct.end_user : '');
/* nombre para ubicar un proyecto en listas y selectores: folio · cliente · proyecto */
A.projLabel = s => [s.ct.folio, s.acc.name || 'Cuenta', saleSub(s)].filter(Boolean).join(' · ');
const ptag = s => s.ct.folio ? `<span class="ptag">${e(s.ct.folio)}</span>` : '';
const projOrder = (fin, today) => fin.sales.map(s => ({ s, v: F.saleDots(fin, s, today).vigente })).sort((a, b) => (b.v - a.v) || (b.s.ct.contracted_at || '').localeCompare(a.s.ct.contracted_at || '')).map(x => x.s);
const capM = k => { const n = A.MESES_L[+k.slice(5, 7) - 1] || ''; return n.charAt(0).toUpperCase() + n.slice(1) + ' ' + k.slice(0, 4); };
const dotTxt = (w, x, s) => {
  const st = s.st, ct = s.ct;
  if (w === 'e') return { nd: 'sin fechas del proyecto; ponlas en Editar venta', ok: ct.historic ? 'entregado (venta de la hoja)' : 'entregado' + (x.src === 'capturado' ? '' : ' · estimado por fechas'), part: `${x.pct}%` + (x.src === 'capturado' ? ' según el cierre' : ' · estimado por fechas'), bad: `atrasado: ${x.pct}% y terminaba el ${A.fmtDate(ct.end_date)}`, todo: 'sin empezar' + (ct.start_date ? ' · inicia ' + A.fmtDate(ct.start_date) : '') }[x.k];
  if (w === 'f') return { na: 'no aplica (venta sin factura)', ok: 'facturado completo', part: `${A.fmtPct(st.pctBilled)} · faltan ${$(st.unbilled)} sin IVA`, bad: `${st.days} días sin facturar · ${$(st.unbilled)} sin IVA`, todo: `sin facturar · ${$(st.unbilled)} sin IVA` }[x.k];
  return { ok: 'cobrado completo', part: `${A.fmtPct(st.pctPaid)} · faltan ${$(st.balance)}`, bad: `vencido${x.days ? ` hace ${x.days} ${x.days === 1 ? 'día' : 'días'}` : ''} · ${$(st.balance)}`, todo: `por cobrar ${$(st.balance)}` }[x.k];
};
const dotEl = (w, x, s) => { const t = DOTL[w] + ': ' + dotTxt(w, x, s); return `<span class="dot ${x.k}" role="img" aria-label="${e(t)}" data-tip="${e(t)}"></span>`; };
const dotW = (w, x, s) => `<span class="dw"><i aria-hidden="true">${w.toUpperCase()}</i>${dotEl(w, x, s)}</span>`;
const prow = (x, hist) => { const s = x.s, d = x.d; return `<button type="button" class="prow${hist ? ' h' : ''}" data-act="saleOpen" data-id="${e(s.ct.id)}">${hist ? `<span class="pd"><b>${e(s.ct.folio || '')}</b> ${e(A.fmtDate(s.ct.contracted_at))}</span>` : ''}<span class="pn">${hist ? '' : ptag(s)}<b>${e(s.acc.name || 'Cuenta')}</b> · <span class="pname">${e(saleTitle(s))}</span>${s.ct.end_user ? `<span class="muted"> para ${e(s.ct.end_user)}</span>` : ''}</span><span class="pl">${lineTag(s.line)}</span><span class="pv">${$(s.ct.value_net)}</span><span class="pdots">${dotW('e', d.e, s)}${dotW('f', d.f, s)}${dotW('c', d.c, s)}</span><span class="pb${d.c.k === 'bad' ? ' bad' : ''}">${s.st.balance > 1 ? $(s.st.balance) : '<span class="muted">—</span>'}</span></button>`; };
const phead = hist => `<div class="prow phead${hist ? ' h' : ''}" aria-hidden="true">${hist ? '<span class="pd">Folio · fecha</span>' : ''}<span class="pn">Cliente · proyecto</span><span class="pl">Línea</span><span class="pv">Neto</span><span class="pdots"><span class="dw" title="Entregado">E</span><span class="dw" title="Facturado">F</span><span class="dw" title="Cobrado">C</span></span><span class="pb">Por cobrar</span></div>`;
const pgroup = (k, xs) => `<div class="pgh"><b>${e(k ? capM(k) : 'Sin fecha')}</b><span>${xs.length} ${xs.length === 1 ? 'proyecto' : 'proyectos'} · ${$(A.sum(xs.map(x => +x.s.ct.value_net || 0)))}</span></div>`;
const kt = (k, v, s, cls) => `<div class="kt"><span class="k">${e(k)}</span><span class="v">${v}</span>${s ? `<span class="s${cls ? ' ' + cls : ''}">${s}</span>` : ''}</div>`;
const plegend = `<div class="plegend"><span>E entregado · F facturado · C cobrado</span><span><i class="dot ok"></i>completo</span><span><i class="dot part"></i>parcial</span><span><i class="dot todo"></i>pendiente</span><span><i class="dot bad"></i>vencido o atrasado</span><span><i class="dot na"></i>no aplica</span></div>`;
/* avisos que no se ven en los puntos: un renglón de chips, no banners */
A.finPend = function (fin, M) {
  const out = [], m = fin.month(M.today.slice(0, 7));
  if (fin.closePending) out.push(['warn', 'calcheck', `Falta el cierre de ${A.monthLabel(fin.closePendingKey)}`, 'cierre']);
  if (m.budgetUse !== null && m.budgetUse > 1) out.push(['warn', 'layers', `Estructura al ${A.fmtPct(m.budgetUse)} del presupuesto`, 'gastos']);
  if (!fin.accts.length) out.push(['info', 'db', 'Registra tu cuenta de dinero', 'liquidez']);
  return out.length ? `<div class="pend">${out.map(a => `<a class="chip ${a[0]}" href="#${a[3]}">${I(a[1])}${e(a[2])}</a>`).join('')}</div>` : '';
};
A.V.finanzas = function (M) {
  const fin = F.model(M), t = M.today;
  const tab = ['vig', 'mes', 'hist'].includes(U.pref.get('finTab')) ? U.pref.get('finTab') : 'vig';
  const invBy = A.groupBy(fin.invs, i => i.contract_id);
  const q = A.normName(A.fv('finQ', ''));
  const hay = s => !q || A.normName([s.acc.name, s.acc.legal_name, s.opp.name, s.ct.product_label, s.ct.concept, s.ct.end_user, s.ct.folio, ...(invBy[s.ct.id] || []).flatMap(i => [i.serie, i.folio, (i.serie || '') + '-' + (i.folio || ''), i.uuid])].filter(Boolean).join(' ')).includes(q);
  const all = fin.sales.map(s => ({ s, d: F.saleDots(fin, s, t) }));
  const vig = all.filter(x => x.d.vigente);
  const seg = `<div class="seg" role="group" aria-label="Vista">${[['vig', 'Vigentes', vig.length], ['mes', 'Por mes', null], ['hist', 'Historial', all.length]].map(([k, n, c]) => `<button aria-pressed="${tab === k}" data-act="finTab" data-k="${k}">${n}${c !== null ? `<span class="n">${c}</span>` : ''}</button>`).join('')}</div>`;
  let tiles = '', body = '', items = [], tail = '';
  if (tab === 'vig') {
    const list = vig.filter(x => hay(x.s));
    const vo = vig.filter(x => x.d.c.k === 'bad'), pf = vig.filter(x => ['todo', 'part', 'bad'].includes(x.d.f.k)), pe = vig.filter(x => x.d.e.k !== 'ok');
    const pendDev = A.sum(pe.map(x => (+x.s.ct.value_net || 0) * (1 - (x.d.e.pct || 0) / 100)));
    tiles = `<div class="ktiles">${kt('Por cobrar', $(A.sum(vig.map(x => x.s.st.balance))), vo.length ? `${vo.length} ${vo.length === 1 ? 'vencido' : 'vencidos'} · ${$(A.sum(vo.map(x => x.s.st.balance)))}` : 'nada vencido', vo.length ? 'bad' : '')}${kt('Por facturar', $(fin.toBill), pf.length ? `${pf.length} ${pf.length === 1 ? 'venta' : 'ventas'} sin factura completa` : 'todo facturado')}${kt('Por entregar', String(pe.length), pe.length ? `${$(pendDev)} de trabajo pendiente` : 'todo entregado')}</div>`;
    const g = A.groupBy(list, x => (x.s.ct.contracted_at || '').slice(0, 7));
    body = list.length ? phead(false) + Object.keys(g).sort().reverse().map(k => pgroup(k, g[k]) + g[k].map(x => prow(x, false)).join('')).join('')
      : `<div class="empty">${I('checkc')}<b>${q ? 'Sin coincidencias en vigentes' : 'Todo al corriente'}</b><span class="small">${q ? 'Busca en Historial para ver también lo cerrado.' : 'Entregado, facturado y cobrado. Las ventas nuevas aparecen aquí al ganarlas.'}</span></div>`;
  } else if (tab === 'mes') {
    const key = A.finMonth(), m = fin.month(key);
    const list = all.filter(x => (x.s.ct.contracted_at || '').slice(0, 7) === key && hay(x.s));
    tail = mpick();
    tiles = `<div class="ktiles k4">${kt('Vendido', $(m.contratado), `Arewá ${$s(m.contratadoL.arewa)} · CORE ${$s(m.contratadoL.core)}${m.contratadoL.otros ? ` · Otros ${$s(m.contratadoL.otros)}` : ''}`)}${kt('Facturado', $(m.facturado), 'sin IVA, emitido en el mes')}${kt('Cobrado', $(m.cobrado), 'dinero que entró en el mes')}${kt('Gastos', $(m.costosExternos + m.estructura), `estructura ${$s(m.estructura)} · proyectos ${$s(m.costosExternos)}`)}</div>`;
    body = list.length ? phead(false) + list.map(x => prow(x, false)).join('') + `<div class="prow pfoot"><span class="pn">${list.length} ${list.length === 1 ? 'venta' : 'ventas'} en ${e(capM(key))}</span><span class="pl"></span><span class="pv">${$(A.sum(list.map(x => +x.s.ct.value_net || 0)))}</span><span class="pdots"></span><span class="pb">${$(A.sum(list.map(x => x.s.st.balance)))}</span></div>`
      : `<div class="empty">${I('file')}<b>Sin ventas en ${e(capM(key))}</b><span class="small">Cambia de mes con las flechas.</span></div>`;
  } else {
    const years = [...new Set(all.map(x => (x.s.ct.contracted_at || '').slice(0, 4)).filter(Boolean))].sort().reverse();
    items = [{ k: 'finLine', label: 'Línea', options: A.LINES }, { k: 'finSt', label: 'Estado', options: [{ k: 'vig', name: 'Vigentes' }, { k: 'cer', name: 'Cerradas' }, { k: 'ven', name: 'Cobro vencido' }] }, { k: 'finYear', label: 'Año', options: years }];
    const ln = A.fa('finLine'), sf = A.fa('finSt'), yr = A.fa('finYear');
    const list = all.filter(x => hay(x.s) && (!ln.length || ln.includes(x.s.line)) && (!yr.length || yr.includes((x.s.ct.contracted_at || '').slice(0, 4))) && (!sf.length || (sf.includes('vig') && x.d.vigente) || (sf.includes('cer') && !x.d.vigente) || (sf.includes('ven') && x.d.c.k === 'bad')));
    const shown = list.slice(0, 400);
    tiles = `<p class="small muted plsum">${list.length} ${list.length === 1 ? 'venta' : 'ventas'} · ${$(A.sum(list.map(x => +x.s.ct.value_net || 0)))} neto · ${$(A.sum(list.map(x => x.s.st.balance)))} por cobrar</p>`;
    body = list.length ? phead(true) + shown.map(x => prow(x, true)).join('') + (list.length > shown.length ? `<p class="small muted" style="padding:10px 6px">Mostrando ${shown.length} de ${list.length}. Usa el buscador o los filtros.</p>` : '')
      : `<div class="empty">${I('search')}<b>Sin ventas con estos filtros</b></div>`;
  }
  if (A._drFocus) { A._drFocus = false; A.after = () => { const b = document.getElementById('dr-x'); if (b) b.focus(); }; }
  else if (A._drRet) { const id = A._drRet; A._drRet = null; A.after = () => { const b = [...document.querySelectorAll('.prow[data-id]')].find(x => x.dataset.id === id); if (b) b.focus(); }; }
  return finHead('Proyectos', '', `<button class="btn sm" data-act="uploadInvoice">${I('upload')}Factura</button><button class="btn sm" data-act="newPayment">${I('plus')}Cobro</button>`)
  + A.finPend(fin, M)
  + U.fbar({ id: 'fin', search: { k: 'finQ', ph: 'Buscar cliente, proyecto o folio' }, lead: seg, items, tail })
  + tiles + `<div class="card plist">${body}</div>` + (body.includes('prow') ? plegend : '')
  + (A.saleOpen ? A.saleDrawer(M, fin, A.saleOpen) : '');
};
A.act.finTab = d => { U.pref.set('finTab', d.k); A.saleOpen = null; A.render(); };
A.act.saleOpen = d => { A.saleOpen = d.id; A._drFocus = true; A.render(); };
A.act.saleClose = () => { A._drRet = A.saleOpen; A.saleOpen = null; A.render(); };
if (typeof document !== 'undefined') document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && A.saleOpen && !document.getElementById('ov')) A.act.saleClose(); });
if (typeof window !== 'undefined') window.addEventListener('hashchange', () => { if (A._saleKeep) A._saleKeep = false; else A.saleOpen = null; });

/* panel lateral de una venta: estado, acciones, facturas, cobros y costos */
A.saleDrawer = function (M, fin, id) {
  const s = fin.sales.find(x => x.ct.id === id); if (!s) return '';
  const ct = s.ct, st = s.st, d = F.saleDots(fin, s, M.today);
  const invs = fin.invs.filter(i => i.contract_id === ct.id).sort((a, b) => (b.issued_at || '').localeCompare(a.issued_at || ''));
  const pays = fin.pays.filter(p => p.contract_id === ct.id).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const exps = fin.exps.filter(x => x.contract_id === ct.id || (ct.opportunity_id && x.opportunity_id === ct.opportunity_id));
  const hoja = invs.some(i => i.source === 'hoja' && i.status !== 'cancelada');
  const liveInv = invs.filter(i => i.status !== 'cancelada'), retT = Math.round(A.sum(liveInv.map(i => +i.retenciones || 0)) * 100) / 100;
  const ivaT = Math.round((A.sum(liveInv.map(i => +i.iva || 0)) + st.unbilled * F.ivaRate(M.cfg)) * 100) / 100;
  const stat = w => `<div class="dstat">${dotEl(w, d[w], s)}<div><b>${DOTL[w]}</b><span class="small muted">${e(dotTxt(w, d[w], s))}</span></div></div>`;
  const acts = [
    st.billing !== 'efectivo' && (st.unbilled > 1 || hoja) ? `<button class="btn sm pri" data-act="uploadInvoice" data-ct="${e(ct.id)}">${I('upload')}${hoja ? 'Subir XML' : 'Subir factura'}</button>` : '',
    st.balance > 1 ? `<button class="btn sm" data-act="newPayment" data-ct="${e(ct.id)}">${I('plus')}Registrar cobro</button>` : '',
    `<button class="btn sm" data-act="editSale" data-id="${e(ct.id)}">${I('edit')}Editar venta</button>`,
    ct.opportunity_id ? `<a class="btn sm ghost" href="#opp-${e(ct.opportunity_id)}">${I('kanban')}Oportunidad</a>` : '',
    d.e.k !== 'ok' && !ct.historic ? `<a class="btn sm ghost" href="#cierre">${I('calcheck')}Avance en el cierre</a>` : '',
  ].join('');
  const invRow = i => { const is = fin.invState(i); const cls = { pagada: 'ok', vencida: 'bad', pendiente: 'warn', cancelada: '' }[is.k]; return `<div class="li"><div class="bd"><b>${e(invLabel(i))}</b><span class="small muted">${e(A.fmtDate(i.issued_at))} · ${$(i.total)}${is.balance > 0 && is.k !== 'cancelada' ? ` · saldo ${$(is.balance)}` : ''}</span>${i.pdf_path || i.xml_path ? `<span>${i.pdf_path ? `<button class="btn sm ghost" data-act="invFile" data-path="${e(i.pdf_path)}">${I('file')}PDF</button>` : ''}${i.xml_path ? `<button class="btn sm ghost" data-act="invFile" data-path="${e(i.xml_path)}">XML</button>` : ''}</span>` : ''}</div><div class="ac"><span class="chip ${cls}">${e(i.source === 'hoja' ? 'estimada' : is.k)}</span></div></div>`; };
  const payRow = p => `<div class="li"><div class="bd"><b class="num">${$(p.amount)}</b><span class="small muted">${e(A.fmtDate(p.date))} · ${e(p.method || '')}${p.source && p.source !== 'manual' ? ' · ' + e(p.source === 'complemento' ? 'complemento de pago' : p.source) : ''}</span></div></div>`;
  const expRow = x => `<div class="li"><div class="bd"><b class="num">${$(F.expCost(x))}</b><span class="small muted">${e(x.concept || x.category || 'Costo')} · ${e(A.fmtDate(x.date))}</span></div></div>`;
  return `<div class="dov" data-act="saleClose"></div><aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="dr-t">
    <div class="dr-h"><div><p class="small muted">${ptag(s)}${lineTag(s.line)} Vendida ${e(A.fmtDate(ct.contracted_at))}</p><h2 id="dr-t">${e(saleTitle(s))}</h2><p class="small"><b>${e(s.acc.name || 'Cuenta')}</b>${ct.end_user ? ` · para ${e(ct.end_user)}` : ''}</p></div><button type="button" class="btn ghost icon" id="dr-x" data-act="saleClose" aria-label="Cerrar">${I('x')}</button></div>
    <div class="dr-b">
      <dl class="kv">${ct.end_user ? `<dt>Usuario</dt><dd>${e(ct.end_user)}</dd>` : ''}<dt>Neto</dt><dd class="num">${$(ct.value_net)}</dd>${st.billing !== 'efectivo' ? `<dt>IVA</dt><dd class="num">${$(ivaT)}</dd>${retT ? `<dt>Retenciones</dt><dd class="num">−${$(retT)} <span class="tiny muted">según XML</span></dd>` : ''}<dt>Total</dt><dd class="num"><b>${$(st.expected)}</b></dd>` : ''}<dt>Facturación</dt><dd>${st.billing === 'efectivo' ? 'Sin factura (cobro directo)' : `Con factura · crédito ${st.credit} días`}</dd><dt>Por cobrar</dt><dd class="num"><b class="${d.c.k === 'bad' ? 'neg' : ''}">${$(st.balance)}</b></dd></dl>
      <div class="dstats">${stat('e')}${stat('f')}${stat('c')}</div>
      <div class="dr-acts">${acts}</div>
      ${st.billing !== 'efectivo' || invs.length ? `<div><h3>Facturas</h3>${invs.length ? `<div class="list">${invs.map(invRow).join('')}</div>` : '<p class="small muted">Sin facturas todavía.</p>'}</div>` : ''}
      <div><h3>Cobros</h3>${pays.length ? `<div class="list">${pays.map(payRow).join('')}</div>` : '<p class="small muted">Sin cobros todavía.</p>'}</div>
      ${exps.length ? `<div><h3>Costos del proyecto</h3><div class="list">${exps.map(expRow).join('')}</div></div>` : ''}
      ${!ct.historic && A.perfMini ? A.perfMini(M, ct) : ''}
      ${!ct.historic && ct.opportunity_id && M.oppById[ct.opportunity_id] ? A.cxInviteCard(M.oppById[ct.opportunity_id], M, { flat: true }) : ''}
      ${ct.historic ? `<p class="tiny muted">Venta importada de la hoja Finanzas Arewá${ct.legacy && ct.legacy.mes ? ` (${e(/^\d+$/.test(String(ct.legacy.mes)) ? A.MESES_L[+ct.legacy.mes - 1] || ct.legacy.mes : ct.legacy.mes)}${ct.legacy.anio ? ' ' + e(ct.legacy.anio) : ''})` : ''}.${hoja ? ' Su factura es estimada: sube el XML para reemplazarla.' : ''}</p>` : ''}
      <div class="dr-del"><button type="button" class="btn sm ghost danger" data-act="delSale" data-id="${e(ct.id)}">${I('trash')}Eliminar venta</button></div>
    </div></aside>`;
};

/* ---------- Números del mes (antes «Resumen») ---------- */
A.V.numeros = function (M) {
  const fin = F.model(M), key = A.finMonth(), m = fin.month(key), c = M.cfg.fin;
  const months = (fin.cash !== null && fin.monthly) ? fin.cash / fin.monthly : null;
  const ladder = [['Devengado', m.devengado, 'base'], ['Costos externos', -m.costosExternos], ['Tu variable (mano de obra directa)', -m.variable], ['Estructura', -m.estructura], ['Tu fijo', -m.fijo]];
  const base = Math.max(m.devengado, m.costosExternos + m.variable + m.estructura + m.fijo, 1);
  return finHead('Números del mes', 'Vendido no es cobrado: aquí ves cada realidad por separado.', mpick())
  + A.finPend(fin, M)
  + `<div class="card"><div class="card-h"><h2>${I('layers')}El mes en cuatro números</h2><span class="small muted">${m.estimated ? 'devengado estimado (sin cierre)' : m.closed ? 'mes cerrado' : ''}</span></div>
    <div class="stats four">${kpi('Lo que vendiste', $(m.contratado), `Arewá ${$s(m.contratadoL.arewa)} · CORE ${$s(m.contratadoL.core)}${m.contratadoL.otros ? ` · Otros ${$s(m.contratadoL.otros)}` : ''}`, 'contratado')}${kpi('Lo que facturaste', $(m.facturado), 'sin IVA · ' + $(m.facturadoTotal) + ' con impuestos')}${kpi('Lo que cobraste', $(m.cobrado), 'dinero que entró')}${kpi('Lo que ganaste entregando', $(m.devengado), `Arewá ${$s(m.devengadoL.arewa)} · CORE ${$s(m.devengadoL.core)}`, 'devengado')}</div></div>
  <div class="grid g2 sec">
    <div class="card"><div class="card-h"><h2>${I('db')}Liquidez</h2><a class="btn sm ghost" href="#liquidez">Detalle</a></div>
      <div class="stats">${kpi('Liquidez hoy', fin.cash === null ? '<span class="nd">N/D</span>' : $(fin.cash), months === null ? 'registra tus cuentas' : `${A.fmtNum(months, 1)} meses de operación`)}${kpi('Cuentas por cobrar', $(fin.ar), 'facturado y no cobrado')}${kpi('Por facturar', $(fin.toBill), 'ganado sin factura emitida')}</div></div>
    <div class="card"><div class="card-h"><h2>${I('user')}Tu compensación</h2><a class="btn sm ghost" href="#compensacion">Detalle</a></div>
      <div class="stats">${kpi('Fijo', $(c.fixedPay), m.paidFixed ? `pagado ${$(m.paidFixed)}` : 'pendiente este mes')}${kpi('Variable del mes', $(m.variable), `meta ${$(c.variableTarget)}${m.varUnknown ? ` · ${m.varUnknown} sin horas` : ''}`)}${kpi('Puedes cobrarte', fin.varSuggested === null ? '<span class="nd">N/D</span>' : $(fin.varSuggested), 'variable, sujeta a liquidez')}</div>
      ${meter(c.variableTarget ? m.variable / c.variableTarget : 0)}</div>
  </div>
  <div class="grid g2 sec">
    <div class="card"><div class="card-h"><h2>${I('chart')}Utilidad operativa ajustada</h2><span class="chip ${m.utilidad >= 0 ? 'ok' : 'bad'}">${I(m.utilidad >= 0 ? 'checkc' : 'alert')}${$(m.utilidad)}</span></div>
      <div class="ladder">${ladder.map(([n, v, k]) => `<div class="lr ${k || (v < 0 ? 'neg' : '')}"><span>${e(n)}</span><span class="tr"><i style="width:${Math.abs(v) / base * 100}%"></i></span><b class="num">${v < 0 ? '−' + $(-v) : $(v)}</b></div>`).join('')}
      <div class="lr tot"><span>Utilidad operativa ajustada</span><span></span><b class="num">${$(m.utilidad)}</b></div></div>
      <p class="tiny muted" style="margin-top:8px">Margen operativo ${m.margen === null ? 'N/D' : A.fmtPct(m.margen)}. Tu trabajo en proyectos se valora a tarifario (variable) y tu fijo se descuenta como costo: así la utilidad es de Arewá, no tu sueldo.</p></div>
    <div class="card"><div class="card-h"><h2>${I('file')}Cobranza</h2><a class="btn sm ghost" href="#finanzas">Ver proyectos</a></div>
      ${['vencida', 'por_cobrar', 'por_cobrar_ef', 'sin_facturar', 'cobrada'].map(k => { const xs = fin.sales.filter(s => s.st.k === k); return `<div class="li"><div class="bd">${stChip(F.STATES[k])}</div><div class="ac"><span class="small muted">${xs.length}</span><b class="num">${$(A.sum(xs.map(s => k === 'cobrada' ? s.st.paid : k === 'sin_facturar' ? s.st.unbilled : s.st.balance)))}</b></div></div>`; }).join('')}</div>
  </div>`;
};

/* ---------- Liquidez ---------- */
A.V.liquidez = function (M) {
  const fin = F.model(M), c = M.cfg.fin, t = M.today, end = A.addDays(t, 30);
  const inExp = A.sum(fin.sales.flatMap(s => {
    if (s.st.billing === 'efectivo') return s.st.balance && A.addDays(s.ct.contracted_at, s.st.credit) <= end ? [s.st.balance] : [];
    return fin.invs.filter(i => i.contract_id === s.ct.id && i.status !== 'cancelada').map(i => { const st = fin.invState(i); return st.balance > 0 && (st.due || t) <= end ? st.balance : 0; });
  }));
  const out = fin.monthly;
  const key = t.slice(0, 7), a = key + '-01';
  const ins = fin.pays.filter(p => p.date >= a).reduce((x, p) => x + (+p.amount || 0), 0);
  const outs = fin.exps.filter(x => x.date >= a).reduce((s, x) => s + (+x.total || 0), 0) + fin.owner.filter(x => x.date >= a).reduce((s, x) => s + (+x.amount || 0), 0);
  return finHead('Liquidez', 'El dinero que sí tienes hoy, y para cuánto te alcanza.', `<button class="btn acc" data-act="cashAccount">${I('plus')}Cuenta de dinero</button>`)
  + `<div class="card"><div class="stats">${kpi('Liquidez hoy', fin.cash === null ? '<span class="nd">N/D</span>' : $(fin.cash), 'saldo real conciliado + movimientos')}${kpi('Operación mensual', $(fin.monthly), `estructura ${$s(c.structureBudget)} + fijo ${$s(c.fixedPay)}`)}${kpi('Meses de operación', fin.cash === null ? 'N/D' : A.fmtNum(fin.cash / fin.monthly, 1), 'liquidez ÷ operación mensual')}${kpi('Colchón mínimo', $(fin.cushion), `${c.cushionMonths} mes(es) · antes de pagar variable`)}</div></div>
  <div class="grid g2 sec"><div class="card"><div class="card-h"><h2>${I('db')}Cuentas</h2></div>
    ${fin.balances.length ? `<div class="list">${fin.balances.map(b => `<div class="li"><div class="ic">${I(b.a.kind === 'efectivo' ? 'flag' : 'db')}</div><div class="bd"><b>${e(b.a.name)}</b><span class="small muted">Saldo real ${$(b.a.opening_balance)} al ${e(A.fmtDate(b.a.opening_date))} · +${$s(b.ins)} entradas · −${$s(b.out)} salidas</span></div><div class="ac"><b class="num">${$(b.balance)}</b><button class="btn sm" data-act="cashAccount" data-id="${e(b.a.id)}">Actualizar saldo real</button></div></div>`).join('')}</div>` : `<div class="empty">${I('db')}<b>Sin cuentas registradas</b><span class="small">Captura el saldo real de tu cuenta de Arewá; los cobros y gastos lo mueven solos.</span></div>`}
    <p class="tiny muted" style="margin-top:8px">Cada mes, concilia: captura el saldo real del banco y el sistema parte de ahí.</p></div>
  <div class="card"><div class="card-h"><h2>${I('clock')}Próximos 30 días</h2><span class="small muted">proyección simple</span></div>
    <dl class="kv"><dt>Liquidez hoy</dt><dd class="num">${fin.cash === null ? 'N/D' : $(fin.cash)}</dd><dt>Cobros esperados</dt><dd class="num">+${$(inExp)} <span class="small muted">facturas que vencen y cobros directos</span></dd><dt>Salidas comprometidas</dt><dd class="num">−${$(out)} <span class="small muted">estructura presupuestada + tu fijo</span></dd><dt><b>Saldo proyectado</b></dt><dd class="num"><b>${fin.cash === null ? 'N/D' : $(fin.cash + inExp - out)}</b></dd></dl>
    <div class="sec small"><b>Este mes:</b> entró ${$(ins)} · salió ${$(outs)}</div></div></div>`;
};

/* ---------- Facturación y cobranza ---------- */
A.V.cobranza = function (M) {
  const fin = F.model(M), t = M.today, tab = U.pref.get('cobTab') === 'cobros' ? 'cobros' : 'facturas';
  const q = A.normName(A.fv('cobQ', ''));
  const fbar = U.fbar({ id: 'cob', search: { k: 'cobQ', ph: tab === 'facturas' ? 'Buscar cliente, folio o UUID' : 'Buscar cliente' },
    lead: `<div class="seg" role="group"><button aria-pressed="${tab === 'facturas'}" data-act="cobTab" data-k="facturas">Facturas<span class="n">${fin.invs.length}</span></button><button aria-pressed="${tab === 'cobros'}" data-act="cobTab" data-k="cobros">Cobros<span class="n">${fin.pays.length}</span></button></div>` });
  let body;
  if (tab === 'facturas') {
    const invs = fin.invs.slice().sort((a, b) => (b.issued_at || '').localeCompare(a.issued_at || '')).filter(i => !q || A.normName((i.receptor || '') + ' ' + (i.folio || '') + ' ' + (i.uuid || '')).includes(q));
    body = invs.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>Folio</th><th>Cliente</th><th>Emitida</th><th class="r">Subtotal</th><th class="r">Total</th><th>Vence</th><th>Estado</th><th class="r">Saldo</th><th></th></tr></thead><tbody>${invs.map(i => { const st = fin.invState(i); const cls = { pagada: 'ok', vencida: 'bad', pendiente: 'warn', cancelada: '' }[st.k]; return `<tr><td class="nowrap"><b>${e(i.source === 'hoja' ? 'Estimada' : invLabel(i))}</b>${i.source === 'hoja' ? ' <span class="tag" data-tip="Factura estimada de la hoja: sube el XML para reemplazarla">hoja</span>' : ''}${i.metodo ? ` <span class="tiny muted">${e(i.metodo)}</span>` : ''}</td><td class="ell" title="${e(i.receptor || '')}">${e(i.receptor || '')}</td><td class="nowrap">${e(A.fmtDate(i.issued_at))}</td><td class="r">${$(i.subtotal)}${i.retenciones ? `<br><span class="tiny muted">ret. −${$(i.retenciones)}</span>` : ''}</td><td class="r"><b>${$(i.total)}</b></td><td class="nowrap">${e(A.fmtDate(st.due))}</td><td><span class="chip ${cls}">${e(st.k)}</span></td><td class="r">${st.balance > 0 && st.k !== 'cancelada' ? $(st.balance) : '<span class="muted">—</span>'}</td><td><div class="ra">${i.pdf_path ? `<button class="btn sm ghost icon" data-act="invFile" data-path="${e(i.pdf_path)}" aria-label="Abrir PDF">${I('file')}</button>` : ''}${i.xml_path ? `<button class="btn sm ghost" data-act="invFile" data-path="${e(i.xml_path)}">XML</button>` : ''}${st.k !== 'cancelada' && st.balance > 0 ? `<button class="btn sm" data-act="newPayment" data-ct="${e(i.contract_id)}" data-inv="${e(i.id)}">Cobro</button>` : ''}${st.k !== 'cancelada' ? `<button class="btn sm ghost icon" data-act="cancelInvoice" data-id="${e(i.id)}" aria-label="Marcar como cancelada" data-tip="Marcar como cancelada">${I('xc')}</button>` : ''}</div></td></tr>`; }).join('')}</tbody></table></div>` : `<div class="empty">${I('file')}<b>Sin facturas</b><span class="small">Sube el XML y el PDF: la app lee los datos sola.</span></div>`;
  } else {
    const ps = fin.pays.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')).filter(p => { if (!q) return true; const s = fin.sales.find(x => x.ct.id === p.contract_id); return !!s && A.normName((s.acc.name || '') + ' ' + saleTitle(s)).includes(q); });
    body = ps.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>Fecha</th><th>Venta</th><th>Factura</th><th class="r">Monto</th><th>Forma</th><th>Origen</th><th></th></tr></thead><tbody>${ps.map(p => { const s = fin.sales.find(x => x.ct.id === p.contract_id); const inv = fin.invs.find(i => i.id === p.invoice_id); return `<tr><td class="nowrap">${e(A.fmtDate(p.date))}</td><td>${s ? saleName(s) : '—'}</td><td>${inv ? e(invLabel(inv)) : '<span class="muted">sin factura</span>'}</td><td class="r"><b>${$(p.amount)}</b></td><td>${e(p.method || '')}</td><td><span class="tag">${e(p.source === 'complemento' ? 'complemento de pago' : p.source || 'manual')}</span></td><td><button class="btn sm ghost icon" data-act="delPayment" data-id="${e(p.id)}" aria-label="Eliminar cobro">${I('trash')}</button></td></tr>`; }).join('')}</tbody></table></div>` : `<div class="empty">${I('plus')}<b>Sin cobros registrados</b></div>`;
  }
  return finHead('Facturas y cobros', '', `<button class="btn acc" data-act="uploadInvoice">${I('upload')}Subir factura o complemento</button><button class="btn" data-act="newPayment">${I('plus')}Cobro</button>`)
  + fbar + `<div class="card">${body}</div>`;
};
A.act.cobTab = d => { U.pref.set('cobTab', d.k); A.render(); };

/* ---------- subir factura (XML + PDF) o complemento de pago ---------- */
A.act.uploadInvoice = d => {
  const fin = F.model(M()); let cfdi = null, xmlName = null, pdfName = null, xmlFile = null, pdfFile = null;
  const priv = A.files && A.files.on();
  U.modal({
    title: 'Subir factura', sub: 'Arrastra el XML y el PDF juntos. El XML trae los datos (UUID, montos, RFC, PUE/PPD); el PDF es la versión para leer. También acepta complementos de pago.', wide: true,
    body: `<label class="drop"><input type="file" accept=".xml,.pdf,text/xml,application/pdf" multiple data-files>${I('upload')}<b>Elige o arrastra los archivos</b><span class="small muted">XML (requerido) y PDF (opcional) de la misma factura</span></label>
      <div data-prev></div>
      ${priv ? `<div class="banner ok" style="margin:0">${I('lock')}<div>El XML y el PDF se guardan en tu <b>almacenamiento privado</b>: solo se abren con tu sesión y el código de tu iPhone.</div></div>` : `<div class="banner demo" style="margin:0">${I('lock')}<div>En este entorno se guardan los <b>datos leídos</b> del XML y el nombre de los archivos, no los archivos. Las facturas reales súbelas en os.arewamx.com.</div></div>`}`,
    submit: 'Registrar',
    init: form => {
      const prev = form.querySelector('[data-prev]');
      form.querySelector('[data-files]').addEventListener('change', async ev => {
        cfdi = null; xmlName = null; pdfName = null; xmlFile = null; pdfFile = null;
        for (const file of ev.target.files) {
          if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') { pdfName = file.name; pdfFile = file; }
          else if (/\.xml$/i.test(file.name) || /xml/.test(file.type)) { xmlName = file.name; xmlFile = file; try { cfdi = F.parseCFDI(await file.text()); } catch (x) { cfdi = { ok: false, errors: ['No se pudo leer el XML.'] }; } }
        }
        prev.innerHTML = A.cfdiPreview(fin, cfdi, xmlName, pdfName, d.ct);
      });
    },
    onSubmit: v => {
      if (!cfdi) return { ok: false, errors: ['Sube el XML de la factura: el PDF solo no trae los datos.'] };
      if (!cfdi.ok) return { ok: false, errors: cfdi.errors };
      if (cfdi.kind === 'P') {
        const r = A.ops.applyComplement(cfdi); if (r.ok === false) return r;
        if (priv && xmlFile) A.files.put(A.files.path('complemento-' + cfdi.uuid, 'xml', (cfdi.fecha || '').slice(0, 4)), xmlFile, 'text/xml').catch(x => A.ui.toast('El cobro quedó, pero el XML no se guardó: ' + x.message));
        return { ok: true, toast: `Complemento aplicado: ${r.applied.length} cobro(s)${r.dup ? `, ${r.dup} ya estaban` : ''}${r.missing.length ? `, ${r.missing.length} factura(s) no encontradas` : ''}` };
      }
      const r = A.ops.addInvoice(cfdi, { contract_id: v.contract_id, xml_name: xmlName, pdf_name: pdfName, paid: !!v.paid, paid_at: v.paid_at, account_id: v.account_id });
      if (r.ok !== false && priv) A.storeInvoiceFiles(r.invoice, xmlFile, pdfFile);
      return res(r, 'Factura registrada');
    },
  });
};
/* guarda los archivos en el almacenamiento privado y anota su ubicación en la factura */
A.storeInvoiceFiles = async function (inv, xmlFile, pdfFile) {
  const y = (inv.issued_at || '').slice(0, 4); const ch = {};
  try {
    if (xmlFile) ch.xml_path = await A.files.put(A.files.path(inv.uuid, 'xml', y), xmlFile, 'text/xml');
    if (pdfFile) ch.pdf_path = await A.files.put(A.files.path(inv.uuid, 'pdf', y), pdfFile, 'application/pdf');
  } catch (x) { console.error(x); A.ui.toast('La factura quedó registrada, pero un archivo no se guardó: ' + x.message); }
  if (Object.keys(ch).length && A.S.get('invoices', inv.id)) A.S.patch('invoices', inv.id, ch, 'archivos de la factura');
};
A.cfdiPreview = function (fin, c, xmlName, pdfName, ctPre) {
  if (!c) return pdfName ? `<div class="banner warn" style="margin:0">${I('alert')}<div>Solo llegó el PDF (${e(pdfName)}). Agrega el XML: de ahí salen los datos sin teclear.</div></div>` : '';
  if (!c.ok) return `<div class="banner bad" style="margin:0">${I('alert')}<div>${c.errors.map(e).join('<br>')}</div></div>`;
  const warn = c.errors.length ? `<div class="banner warn" style="margin:0">${I('alert')}<div>${c.errors.map(e).join('<br>')}</div></div>` : '';
  if (c.kind === 'P') {
    const rows = c.pagos.flatMap(p => p.docs.map(d => { const inv = fin.invs.find(i => i.uuid === d.uuid); return `<tr><td>${e(A.fmtDate(p.fecha))}</td><td>${inv ? e([inv.serie, inv.folio].filter(Boolean).join('-') + ' · ' + (inv.receptor || '')) : `<span class="chip warn">no registrada</span> ${e(d.uuid.slice(0, 8))}…`}</td><td class="r">${$(d.pagado)}</td><td>${e(d.parcialidad)}</td></tr>`; })).join('');
    return warn + `<div class="card flat"><div class="card-h"><h3>${I('checkc')}Complemento de pago · ${e(xmlName || '')}</h3><span class="tiny muted">UUID ${e((c.uuid || '').slice(0, 8))}…</span></div><table class="tbl"><thead><tr><th>Fecha de pago</th><th>Factura</th><th class="r">Pagado</th><th>Parcialidad</th></tr></thead><tbody>${rows}</tbody></table><p class="small muted" style="margin-top:6px">Al registrar, cada factura pagada pasa sola a cobrada (o reduce su saldo).</p></div>`;
  }
  if (c.kind !== 'I') return `<div class="banner warn" style="margin:0">${I('alert')}<div>Tipo de comprobante ${e(c.kind || '?')}: aún no se registra automáticamente.</div></div>`;
  const dup = fin.invs.some(i => i.uuid === c.uuid);
  const cands = F.matchSale(fin, c);
  const ym = (c.fecha || '').slice(0, 7);
  const all = fin.sales.filter(s => !s.ct.historic ? s.st.billing !== 'efectivo' : F.histRef(fin, s.ct) !== null && Math.abs(A.diffDays((s.ct.contracted_at || '') || c.fecha, c.fecha)) <= 62);
  const sel = ctPre || (cands[0] && cands[0].s.ct.id) || '';
  const opts = [...cands.map(x => x.s), ...all.filter(s => !cands.some(x => x.s === s))].map(s => `<option value="${e(s.ct.id)}" ${s.ct.id === sel ? 'selected' : ''}>${e(A.projLabel(s))} ${s.ct.historic ? ` · hoja ${$(F.histRef(fin, s.ct))} · ${e(A.fmtDate(s.ct.contracted_at))}` : ` · por facturar ${$(s.st.unbilled)}`}${(cands.find(x => x.s === s) || {}).why ? ' · coincide: ' + cands.find(x => x.s === s).why.join(', ') : ''}</option>`).join('');
  return warn + (dup ? `<div class="banner bad" style="margin:0">${I('alert')}<div>Esta factura ya está registrada (mismo UUID). No se duplicará.</div></div>` : '')
  + `<div class="card flat"><div class="card-h"><h3>${I('file')}Factura ${e([c.serie, c.folio].filter(Boolean).join('-') || '')}</h3><span class="tiny muted">${e(xmlName || '')}${pdfName ? ' + ' + e(pdfName) : ' · sin PDF'}</span></div>
    <dl class="kv"><dt>Cliente</dt><dd>${e(c.receptor.nombre)} <span class="muted small">${e(c.receptor.rfc)}</span></dd><dt>Fecha</dt><dd>${e(A.fmtDate(c.fecha))}</dd><dt>Subtotal</dt><dd class="num">${$(c.subtotal)}</dd><dt>IVA</dt><dd class="num">${$(c.iva)}</dd>${c.retenciones ? `<dt>Retenciones</dt><dd class="num">−${$(c.retenciones)} <span class="small muted">te las retiene el cliente</span></dd>` : ''}<dt>Total a cobrar</dt><dd class="num"><b>${$(c.total)}</b></dd><dt>Método</dt><dd>${e(c.metodo || '—')} ${c.metodo === 'PPD' ? '<span class="small muted">· se cobra después: sube el complemento de pago cuando llegue</span>' : c.metodo === 'PUE' ? '<span class="small muted">· pago en una sola exhibición</span>' : ''}</dd><dt>UUID</dt><dd class="tiny">${e(c.uuid || '')}</dd></dl></div>
  <div class="fgrid"><label class="field full"><span>¿A qué proyecto corresponde?</span><select name="contract_id"><option value="">— Elegir —</option>${opts}</select><small class="hint">${cands.length ? 'Sugerida por RFC, nombre y monto pendiente. Confirma.' : 'Sin coincidencia automática: elige la venta.'}</small></label>
  ${c.metodo === 'PUE' ? `${f('Ya me pagaron', 'paid', false, { type: 'check', text: 'Registrar el cobro del total ahora' })}${f('Fecha del cobro', 'paid_at', c.fecha, { type: 'date', max: A.today() })}${fin.accts.length > 1 ? f('Cuenta', 'account_id', fin.accts[0].id, { type: 'select', options: fin.accts.map(a => ({ k: a.id, name: a.name })) }) : ''}` : ''}</div>`;
};
A.act.cancelInvoice = d => U.modal({ title: 'Marcar factura como cancelada', sub: 'La venta regresa a «sin facturar» por ese monto. Los cobros ya registrados no se borran.', body: '<p class="small">¿Se canceló ante el SAT? Usa esto solo cuando la cancelación esté hecha.</p>', submit: 'Marcar cancelada', onSubmit: () => res(A.ops.cancelInvoice(d.id), 'Factura marcada como cancelada') });
A.act.delPayment = d => U.modal({ title: 'Eliminar cobro', sub: 'Úsalo solo para corregir un registro equivocado.', body: '<p class="small">El cobro se elimina del registro (queda en la auditoría).</p>', submit: 'Eliminar', onSubmit: () => { S().remove('payments', d.id, 'corrección de cobro'); return { ok: true, toast: 'Cobro eliminado' }; } });

/* ---------- cobro manual ---------- */
A.act.newPayment = d => {
  const fin = F.model(M());
  const sales = projOrder(fin, M().today).filter(s => s.st.k !== 'cobrada' || s.ct.id === d.ct);
  const ct = d.ct || (sales[0] && sales[0].ct.id) || '';
  const invOpts = id => fin.invs.filter(i => i.contract_id === id && i.status !== 'cancelada' && fin.invState(i).balance > 0).map(i => ({ k: i.id, name: `${invLabel(i)} · saldo ${$(fin.invState(i).balance)}` }));
  U.modal({
    title: 'Registrar cobro', sub: 'Dinero que ya entró. Para facturas PPD, mejor sube el complemento de pago.',
    body: `<div class="fgrid"><label class="field full"><span>Proyecto</span><select name="contract_id" data-ct>${sales.map(s => `<option value="${e(s.ct.id)}" ${s.ct.id === ct ? 'selected' : ''}>${e(A.projLabel(s))} · saldo ${$(s.st.balance)}</option>`).join('')}</select></label>
      <label class="field full"><span>Factura <em>(opcional)</em></span><select name="invoice_id" data-inv>${U.opt(invOpts(ct), d.inv || '', '— Sin factura / anticipo —')}</select></label>
      ${f('Monto cobrado (MXN)', 'amount', null, { type: 'number', min: 0, step: '0.01', req: true })}${f('Fecha', 'date', A.today(), { type: 'date', max: A.today(), req: true })}
      ${f('Forma', 'method', 'Transferencia', { type: 'select', options: ['Transferencia', 'Efectivo', 'Tarjeta', 'Cheque', 'Otro'] })}${fin.accts.length ? f('Cuenta', 'account_id', fin.accts[0].id, { type: 'select', options: fin.accts.map(a => ({ k: a.id, name: a.name })) }) : ''}</div>`,
    init: form => {
      const setAmt = () => { const s = fin.sales.find(x => x.ct.id === form.elements.contract_id.value); const inv = fin.invs.find(i => i.id === form.elements.invoice_id.value); form.elements.amount.value = inv ? fin.invState(inv).balance : s ? s.st.balance : ''; };
      form.querySelector('[data-ct]').addEventListener('change', ev => { form.querySelector('[data-inv]').innerHTML = U.opt(invOpts(ev.target.value), '', '— Sin factura / anticipo —'); setAmt(); });
      form.querySelector('[data-inv]').addEventListener('change', setAmt); setAmt();
    },
    onSubmit: v => res(A.ops.addPayment(Object.assign(v, { source: 'manual' })), 'Cobro registrado'),
  });
};

/* ---------- datos de facturación de una venta ---------- */
A.act.billing = d => {
  const ct = S().get('contracts', d.id); const v0 = F.estVariable(ct);
  U.modal({
    title: 'Datos de la venta para Finanzas', sub: e((M().acById[ct.account_id] || {}).name || ''),
    body: `<div class="fgrid">${f('Línea', 'line', ct.line || 'arewa', { type: 'select', options: A.LINES })}${f('Facturación', 'billing', ct.billing || 'factura', { type: 'select', options: [{ k: 'factura', name: 'Con factura (CFDI)' }, { k: 'efectivo', name: 'Sin factura (cobro directo)' }], hint: 'Sin factura: confirma con tu contadora cómo se reporta.' })}
      ${f('Días de crédito', 'credit_days', String(F.creditDays(ct, cfg())), { type: 'select', options: ['0', '15', '30', '45', '60'] })}<span></span>
      ${f('Inicio del proyecto', 'start_date', ct.start_date, { type: 'date' })}${f('Fin del proyecto', 'end_date', ct.end_date, { type: 'date' })}
      ${f('Tus horas estimadas', 'est_hours', v0.hours, { type: 'number', min: 0, step: '0.5', hint: 'Vienen de la propuesta (perfil Senior).' })}${f('Variable estimada (MXN)', 'est_variable', v0.value, { type: 'number', min: 0, step: '100', hint: 'Horas × tarifario. Vacío = N/D.' })}</div>`,
    onSubmit: v => res(A.ops.saveBilling(d.id, v), 'Datos guardados'),
  });
};

/* editar una venta cerrada: cliente, usuario, concepto, neto y datos de cobro */
A.act.editSale = d => {
  const ct = S().get('contracts', d.id); if (!ct) return;
  const m = M(), fin = F.model(m), s = fin.sales.find(x => x.ct.id === d.id) || { ct, opp: {}, acc: {} };
  const v0 = F.estVariable(ct), rate = F.ivaRate(cfg()), title0 = saleTitle(s);
  const tot0 = ct.price_total != null ? +ct.price_total : F.billing(ct) === 'efectivo' ? +ct.value_net || 0 : Math.round((+ct.value_net || 0) * (1 + rate) * 100) / 100;
  const realNet = A.sum(fin.invs.filter(i => i.contract_id === ct.id && i.source !== 'hoja' && i.status !== 'cancelada').map(i => +i.subtotal || 0));
  const accs = A.liveAccounts(m.accounts, ct.account_id).sort((a, b) => (a.name || '').localeCompare(b.name || '')).map(a => ({ k: a.id, name: a.name }));
  U.modal({
    title: 'Editar venta', sub: e(`${ct.folio ? 'Folio ' + ct.folio + ' · ' : ''}vendida ${A.fmtDate(ct.contracted_at)}`), wide: true,
    body: `<div class="fgrid">
      ${f('Cliente (quien te paga)', 'account_id', ct.account_id, { type: 'select', options: accs, req: true, hint: '¿No aparece? Créalo en Cuentas.' })}
      ${f('Usuario', 'end_user', ct.end_user || '', { type: 'short', ph: 'Interceramic', opt: true, hint: 'Para quién fue el trabajo, si no es quien te paga.' })}
      ${f('Nombre del proyecto', 'concept', title0, { type: 'short', hint: 'Cómo lo ubicas: p. ej. CORE FrontLine fase 2.' })}
      ${f('Línea', 'line', ct.line || 'arewa', { type: 'select', options: A.LINES })}
      ${f('Total que te pagan (MXN)', 'total', String(tot0), { type: 'number', min: 0, step: '0.01', req: true, hint: 'Con IVA si lleva factura. Abajo ves el desglose.' })}
      ${f('Facturación', 'billing', F.billing(ct), { type: 'select', options: [{ k: 'factura', name: 'Con factura (CFDI)' }, { k: 'efectivo', name: 'Sin factura (cobro directo)' }] })}</div>
      <p class="es-prev" id="es-prev"></p>
      <p class="tiny muted">${realNet ? `Ya hay ${$(realNet)} facturados sin IVA. Eso queda como lo dice el XML; este neto solo ajusta lo que falta facturar.` : 'Se calcula con IVA. Cuando subas el XML, sus importes y retenciones reales reemplazan este cálculo.'}</p>
      <details class="es-more"><summary>Cobro y proyecto</summary><div class="fgrid">
      ${f('Días de crédito', 'credit_days', String(F.creditDays(ct, cfg())), { type: 'select', options: ['0', '15', '30', '45', '60'] })}<span></span>
      ${f('Inicio del proyecto', 'start_date', ct.start_date, { type: 'date' })}${f('Fin del proyecto', 'end_date', ct.end_date, { type: 'date' })}
      ${f('Tus horas estimadas', 'est_hours', v0.hours, { type: 'number', min: 0, step: '0.5' })}${f('Variable estimada (MXN)', 'est_variable', v0.value, { type: 'number', min: 0, step: '100', hint: 'Horas × tarifario. Vacío = N/D.' })}</div></details>`,
    init: form => {
      const upd = () => { const T = A.num(form.elements.total.value) || 0, ef = form.elements.billing.value === 'efectivo', n = ef ? T : Math.round(T / (1 + rate) * 100) / 100; form.querySelector('#es-prev').innerHTML = ef ? `Sin factura: el neto es el total, <b>${$(T)}</b>` : `Neto <b>${$(n)}</b> · IVA ${$(Math.round((T - n) * 100) / 100)}`; };
      form.addEventListener('input', upd); form.addEventListener('change', upd); upd();
    },
    onSubmit: v => {
      if (!ct.concept && (v.concept || '').trim() === title0) delete v.concept;
      if (v.total !== null && Math.abs(+v.total - tot0) < 0.005 && v.billing === F.billing(ct)) delete v.total;
      const r = A.ops.saveSale(d.id, v);
      return res(r, r.ok && r.warn ? 'Venta guardada. ' + r.warn : 'Venta actualizada');
    },
  });
};
A.act.delSale = d => {
  const ct = S().get('contracts', d.id); if (!ct) return;
  const m = M(), L = A.ops.saleLinks(d.id), o = ct.opportunity_id && S().get('opportunities', ct.opportunity_id);
  const s = F.model(m).sales.find(x => x.ct.id === d.id) || { ct, opp: {}, acc: {} };
  const mov = L.real.length || L.pays.length, n = (k, a, b) => `${k} ${k === 1 ? a : b}`;
  U.modal({
    title: 'Eliminar venta', sub: e(`${ct.folio ? ct.folio + ' · ' : ''}${(s.acc && s.acc.name) || 'Cuenta'} · ${saleTitle(s)}`),
    body: `<p>Se borra esta venta de ${$(ct.value_net)} neto.</p>
      ${L.invs.length || L.pays.length ? `<p class="small">También se borran ${[L.invs.length ? n(L.invs.length, 'factura', 'facturas') : '', L.pays.length ? `${n(L.pays.length, 'cobro', 'cobros')} por ${$(L.paid)}` : ''].filter(Boolean).join(' y ')}.</p>` : ''}
      ${L.exps.length ? `<p class="small muted">${n(L.exps.length, 'costo queda', 'costos quedan')} como gasto sin proyecto.</p>` : ''}
      ${o && o.stage === 'won' ? `<p class="small muted">La oportunidad «${e(o.name)}» regresa al embudo de Ventas.</p>` : ''}
      ${mov ? f('Confirmar', 'confirm', false, { type: 'check', text: 'Entiendo que se borran sus facturas y cobros' }) : ''}
      <p class="tiny muted">Para corregir montos o cliente usa «Editar venta». La base guarda copia de lo que se borra.</p>`,
    submit: 'Eliminar',
    onSubmit: v => { const r = A.ops.deleteSale(d.id, { confirm: !!v.confirm }); if (r.ok) A.saleOpen = null; return res(r, 'Venta eliminada'); },
  });
};

/* ---------- Gastos y presupuesto ---------- */
A.V.gastos = function (M) {
  A.after = A.bindIvaCalc;
  const fin = F.model(M), key = A.finMonth(), m = fin.month(key), c = M.cfg.fin;
  const saleById = Object.fromEntries(fin.sales.map(x => [x.ct.id, x]));
  const a = key + '-01', b = A.monthEnd(a);
  const kind = A.fa('gKind'), catF = A.fa('gCat');
  const xs = fin.exps.filter(x => A.inRange(x.date, a, b) && (!kind.length || kind.includes(x.kind || 'estructura')) && (!catF.length || catF.includes(x.category))).sort((x, y) => (y.date || '').localeCompare(x.date || ''));
  const struct = fin.exps.filter(x => A.inRange(x.date, a, b) && x.kind !== 'directo');
  const byCat = A.groupBy(struct, x => x.category || 'Otros');
  const ivaAcr = A.sum(fin.exps.filter(x => A.inRange(x.date, a, b) && x.has_invoice).map(x => +x.iva));
  const left = c.structureBudget - m.estructura;
  return finHead('Gastos y presupuesto', 'Cada peso de estructura compite con tu utilidad.', mpick() + `<button class="btn acc" data-act="newExpense">${I('plus')}Gasto</button>`)
  + `<div class="card"><div class="stats">${kpi('Presupuesto de estructura', $(c.structureBudget), 'mensual')}${kpi('Gastado', $(m.estructura), A.fmtPct(m.budgetUse) + ' del presupuesto')}${kpi('Disponible', `<span class="${left < 0 ? 'neg' : ''}">${$(left)}</span>`, left < 0 ? 'te pasaste' : 'para el resto del mes')}${kpi('Costos externos de proyectos', $(m.costosExternos), 'facilitadores, materiales, viáticos')}${kpi('IVA de tus gastos', $(ivaAcr), 'acreditable · confírmalo con tu contadora')}</div>${meter(m.budgetUse, m.budgetUse > 1 ? 'bad' : m.budgetUse > 0.85 ? 'warn' : '')}</div>
  <div class="grid g-side sec"><div>
    ${U.fbar({ id: 'gas', items: [{ k: 'gKind', label: 'Tipo', options: [{ k: 'estructura', name: 'Estructura' }, { k: 'directo', name: 'Costo de proyecto' }] }, { k: 'gCat', label: 'Categoría', options: [...c.expenseCats, ...c.directCats.filter(x => !c.expenseCats.includes(x))] }] })}
    <div class="card">${xs.length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>Fecha</th><th>Concepto</th><th>Categoría</th><th>Tipo</th><th class="r">Sin IVA</th><th class="r">IVA</th><th class="r">Total</th><th></th></tr></thead><tbody>${xs.map(x => `<tr><td class="nowrap">${e(A.fmtDate(x.date))}</td><td><b>${e(x.concept || x.category)}</b>${x.supplier ? `<br><span class="tiny muted">${e(x.supplier)}</span>` : ''}${x.contract_id && saleById[x.contract_id] ? `<br><button type="button" class="lnk tiny" data-act="saleGo" data-id="${e(x.contract_id)}">${e(A.projLabel(saleById[x.contract_id]))}</button>` : x.opportunity_id ? `<br><a class="tiny" href="#opp-${e(x.opportunity_id)}">${e((M.oppById[x.opportunity_id] || {}).name || 'proyecto')}</a>` : ''}</td><td>${e(x.category || '')}</td><td><span class="tag">${x.kind === 'directo' ? 'proyecto' : 'estructura'}</span>${x.has_invoice ? ' <span class="tag">con factura</span>' : ''}</td><td class="r">${$(x.subtotal)}</td><td class="r">${x.iva ? $(x.iva) : '—'}</td><td class="r"><b>${$(x.total)}</b></td><td><button class="btn sm ghost icon" data-act="newExpense" data-id="${e(x.id)}" aria-label="Editar">${I('edit')}</button></td></tr>`).join('')}</tbody></table></div>` : `<div class="empty">${I('layers')}<b>Sin gastos en ${e(A.monthLabel(key))}</b></div>`}</div></div>
  <div class="grid" style="align-content:start">
    <div class="card"><div class="card-h"><h3>${I('layers')}Estructura por categoría</h3></div>${CH.bars(Object.entries(byCat).map(([k, v]) => ({ name: k, v: A.sum(v.map(F.expCost)), label: $s(A.sum(v.map(F.expCost))) })).sort((x, y) => y.v - x.v))}</div>
    <div class="card" data-ivacalc><div class="card-h"><h3>${I('zap')}Calculadora de IVA</h3><span class="small muted">${A.fmtPct(M.cfg.ivaRate)}</span></div>
      <label class="field"><span>Monto</span><input type="number" min="0" step="0.01" inputmode="decimal" data-iva-in placeholder="0.00"></label>
      <div class="seg" role="group" style="margin-top:8px"><button type="button" aria-pressed="true" data-iva-mode="con">Ya incluye IVA</button><button type="button" aria-pressed="false" data-iva-mode="sin">Es sin IVA</button></div>
      <dl class="kv" style="margin-top:10px" data-iva-out><dt>Sin IVA</dt><dd>—</dd><dt>IVA</dt><dd>—</dd><dt>Total</dt><dd>—</dd></dl></div>
  </div></div>`;
};
A.bindIvaCalc = function () {
  const box = document.querySelector('[data-ivacalc]'); if (!box) return;
  const rate = cfg().ivaRate || 0.16; let mode = 'con';
  const out = () => { const v = +box.querySelector('[data-iva-in]').value || 0; const sub = mode === 'con' ? v / (1 + rate) : v; const iva = sub * rate; box.querySelector('[data-iva-out]').innerHTML = `<dt>Sin IVA</dt><dd class="num">${$(sub)}</dd><dt>IVA</dt><dd class="num">${$(iva)}</dd><dt>Total</dt><dd class="num"><b>${$(sub + iva)}</b></dd>`; };
  box.addEventListener('input', out);
  box.querySelectorAll('[data-iva-mode]').forEach(bt => bt.addEventListener('click', () => { mode = bt.dataset.ivaMode; box.querySelectorAll('[data-iva-mode]').forEach(x => x.setAttribute('aria-pressed', x === bt)); out(); }));
};
A.act.newExpense = d => {
  const x = d.id ? S().get('expenses', d.id) : { date: A.today(), kind: 'estructura', has_invoice: true };
  const c = cfg().fin, m = M();
  const finM = F.model(m), projects = projOrder(finM, m.today).map(s => ({ k: s.ct.id, name: A.projLabel(s) }));
  const ctSel = x.contract_id || ((m.contracts.find(c => x.opportunity_id && c.opportunity_id === x.opportunity_id) || {}).id) || '';
  U.modal({
    title: x.id ? 'Editar gasto' : 'Registrar gasto', sub: 'Elige tipo y categoría; el IVA se calcula solo. Opcional: sube el XML del proveedor y se llena solo.',
    body: `<label class="drop sm"><input type="file" accept=".xml,text/xml" data-xml>${I('upload')}<span><b>XML del proveedor</b> <span class="small muted">(opcional)</span></span></label><div data-xprev></div>
    <div class="fgrid">
      ${f('Tipo', 'kind', x.kind || 'estructura', { type: 'select', options: [{ k: 'estructura', name: 'Estructura (operación de Arewá)' }, { k: 'directo', name: 'Costo de un proyecto' }] })}
      ${f('Categoría', 'category', x.category, { type: 'select', options: [...c.expenseCats, ...c.directCats.filter(z => !c.expenseCats.includes(z))], empty: '— Elegir —', req: true })}
      <div class="full" data-proj ${x.kind === 'directo' ? '' : 'hidden'}>${f('Proyecto', 'contract_id', ctSel, { type: 'select', options: projects, empty: '— Elegir —' })}</div>
      ${f('Concepto', 'concept', x.concept, { type: 'short', opt: true, ph: 'p. ej. Canva anual' })}${f('Proveedor', 'supplier', x.supplier, { type: 'short', opt: true })}
      ${f('Fecha', 'date', x.date, { type: 'date', req: true })}${f('Con factura', 'has_invoice', x.has_invoice !== false, { type: 'check', text: 'Tiene CFDI a nombre de Arewá (IVA acreditable)' })}
      ${f('Total pagado (con IVA)', 'total', x.total, { type: 'number', min: 0, step: '0.01', hint: 'Captura el total; el subtotal y el IVA se calculan.' })}${f('Subtotal (sin IVA)', 'subtotal', x.subtotal, { type: 'number', min: 0, step: '0.01', opt: true })}
      ${cfg().fin && M() && F.model(M()).accts.length ? f('Pagado desde', 'account_id', x.account_id || F.model(M()).accts[0].id, { type: 'select', options: F.model(M()).accts.map(a => ({ k: a.id, name: a.name })) }) : ''}
      <input type="hidden" name="uuid" value="${e(x.uuid || '')}"><input type="hidden" name="iva" value="${e(x.iva ?? '')}">
    </div>`,
    extra: x.id ? `<button type="button" class="btn danger" data-act="delExpense" data-id="${e(x.id)}">Eliminar</button>` : '',
    init: form => {
      form.elements.kind.addEventListener('change', () => { form.querySelector('[data-proj]').hidden = form.elements.kind.value !== 'directo'; });
      form.elements.total.addEventListener('input', () => { form.elements.subtotal.value = ''; form.elements.iva.value = ''; });
      form.elements.subtotal.addEventListener('input', () => { form.elements.iva.value = ''; });
      form.querySelector('[data-xml]').addEventListener('change', async ev => {
        const file = ev.target.files[0]; if (!file) return; const c2 = F.parseCFDI(await file.text()); const box = form.querySelector('[data-xprev]');
        if (!c2.ok || c2.kind !== 'I') { box.innerHTML = `<div class="banner bad" style="margin:0">${I('alert')}<div>${e((c2.errors || []).join(' ') || 'No es una factura de ingreso del proveedor.')}</div></div>`; return; }
        form.elements.total.value = c2.total; form.elements.subtotal.value = c2.subtotal; form.elements.iva.value = c2.iva; form.elements.date.value = c2.fecha; form.elements.supplier.value = c2.emisor.nombre || c2.emisor.rfc; form.elements.uuid.value = c2.uuid || ''; form.elements.has_invoice.checked = true;
        box.innerHTML = `<div class="banner demo" style="margin:0">${I('checkc')}<div>Leído: ${e(c2.emisor.nombre)} · ${$(c2.total)} (IVA ${$(c2.iva)}) · ${e(A.fmtDate(c2.fecha))}</div></div>`;
      });
    },
    onSubmit: v => { if (v.kind === 'directo' && !v.contract_id) return { ok: false, errors: ['Un costo de proyecto va ligado a su proyecto.'] }; if (v.kind !== 'directo') { v.contract_id = null; v.opportunity_id = null; } else v.opportunity_id = (S().get('contracts', v.contract_id) || {}).opportunity_id || null; return res(A.ops.addExpense(Object.assign({}, x, v, { uuid: v.uuid || null })), 'Gasto guardado'); },
  });
};
A.act.delExpense = d => { S().remove('expenses', d.id, 'eliminar gasto'); U.closeModal(); U.toast('Gasto eliminado'); };

/* ---------- Resultados ---------- */
A.V.resultados = function (M) {
  const fin = F.model(M), n = +U.pref.get('resN', 6), t = M.today, endK = t.slice(0, 7);
  const keys = F.monthKeys(A.addMonths(endK + '-01', -(n - 1)).slice(0, 7), endK);
  const ms = keys.map(k => fin.month(k));
  const tot = k => A.sum(ms.map(m => m[k] || 0));
  const rows = [
    ['Contratado', 'contratado'], ['Facturado (sin IVA)', 'facturado'], ['Cobrado', 'cobrado'], ['Devengado', 'devengado', 'b'],
    ['  Arewá corporativo', m => m.devengadoL.arewa, 'sub'], ['  CORE', m => m.devengadoL.core, 'sub'], ['  Otros ingresos', m => m.devengadoL.otros, 'sub'],
    ['Costos externos', 'costosExternos', 'neg'], ['Mano de obra directa (tu variable)', 'variable', 'neg'], ['Estructura', 'estructura', 'neg'], ['Compensación fija', 'fijo', 'neg'],
    ['Utilidad operativa ajustada', 'utilidad', 'tot'],
  ];
  const val = (m, k) => (typeof k === 'function' ? k(m) : m[k]);
  const series = [['Contratado', 'contratado', CH.COL.c1], ['Facturado', 'facturado', CH.COL.c3], ['Cobrado', 'cobrado', CH.COL.c2], ['Devengado', 'devengado', CH.COL.ink2]];
  const draw = (W, H) => {
    const L = 56, R = 8, T0 = 12, B = 26, w = W - L - R, h = H - T0 - B;
    const max = CH.niceMax(Math.max(1, ...ms.flatMap(m => series.map(s => m[s[1]] || 0))));
    const y = v => T0 + h - (v / max) * h, gw = w / ms.length, bw = Math.max(3, Math.min(14, (gw * 0.72) / series.length - 2));
    let s = '';
    for (let k = 0; k <= 2; k++) { const v = (max * k) / 2; s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${k ? CH.COL.grid : CH.COL.base}"/><text x="${L - 8}" y="${y(v) + 4}" font-size="11" fill="${CH.COL.muted}" text-anchor="end">${e($s(v))}</text>`; }
    ms.forEach((m, i) => {
      const x0 = L + gw * i + (gw - (bw + 2) * series.length) / 2;
      series.forEach((sr, j) => { const v = m[sr[1]] || 0; const top = y(v); s += `<rect x="${x0 + j * (bw + 2)}" y="${top}" width="${bw}" height="${Math.max(0, T0 + h - top)}" rx="2" fill="${sr[2]}" data-tip="${e(A.monthLabel(m.key) + ' · ' + sr[0] + ': ' + $(v))}"/>`; });
      s += `<text x="${L + gw * (i + 0.5)}" y="${H - 8}" font-size="11" fill="${CH.COL.muted}" text-anchor="middle">${e(A.monthLabel(m.key))}</text>`;
    });
    return s;
  };
  return finHead('Resultados', 'Cuatro realidades por mes y la utilidad que queda para Arewá.', `<div class="seg" role="group">${[3, 6, 12].map(k => `<button aria-pressed="${n === k}" data-act="resN" data-k="${k}">${k} meses</button>`).join('')}</div>`)
  + `<div class="card"><div class="card-h"><h2>${I('chart')}Contratado, facturado, cobrado y devengado</h2></div>${CH.fig('finbars', draw, 'h260', 'Barras por mes de las cuatro realidades')}
    <div class="legend">${series.map(s => `<span><i style="background:${s[2]}"></i>${e(s[0])}</span>`).join('')}</div></div>
  <div class="card sec"><div class="scroll"><table class="tbl pl"><thead><tr><th>Concepto</th>${ms.map(m => `<th class="r">${e(A.monthLabel(m.key))}${m.estimated ? '<sup title="Devengado estimado: mes sin cierre">*</sup>' : ''}</th>`).join('')}<th class="r">Total</th></tr></thead><tbody>
    ${rows.map(([n2, k, cls]) => `<tr class="${cls || ''}"><td>${e(n2.trim())}</td>${ms.map(m => { const v = val(m, k); return `<td class="r">${cls === 'neg' && v ? '−' + $s(v) : $s(v)}</td>`; }).join('')}<td class="r"><b>${(() => { const v = typeof k === 'function' ? A.sum(ms.map(k)) : tot(k); return cls === 'neg' && v ? '−' + $s(v) : $s(v); })()}</b></td></tr>`).join('')}
    <tr class="sub"><td>Margen operativo</td>${ms.map(m => `<td class="r">${m.margen === null ? '—' : A.fmtPct(m.margen)}</td>`).join('')}<td class="r">${tot('devengado') ? A.fmtPct(tot('utilidad') / tot('devengado')) : '—'}</td></tr>
  </tbody></table></div><p class="tiny muted" style="margin-top:8px">* Mes sin cierre: el devengado y la variable salen del avance sugerido por tiempo. Facturado y cobrado no se suman entre sí: son realidades distintas.</p></div>`;
};
A.act.resN = d => { U.pref.set('resN', +d.k); A.render(); };

/* ---------- Tu compensación ---------- */
A.V.compensacion = function (M) {
  const fin = F.model(M), key = A.finMonth(), m = fin.month(key), c = M.cfg.fin;
  const hist = fin.keys.slice(-12).map(k => fin.month(k)).reverse();
  return finHead('Tu compensación', 'Fijo para vivir tranquilo; variable por lo que entregas, cuando la caja lo permite.', mpick() + `<button class="btn acc" data-act="ownerPay">${I('plus')}Registrar pago a ti</button>`)
  + `<div class="card"><div class="stats">${kpi('Fijo mensual', $(c.fixedPay), m.paidFixed ? `pagado ${$(m.paidFixed)}` : 'pendiente este mes')}${kpi('Variable del mes', $(m.variable), `${A.fmtPct(c.variableTarget ? m.variable / c.variableTarget : 0)} de la meta ${$(c.variableTarget)}${m.estimated ? ' · estimada' : ''}`)}${kpi('Variable acumulada sin pagar', $(fin.varPending), `ganada ${$s(fin.varEarned)} · pagada ${$s(fin.varPaid)}`)}${kpi('Disponible para variable', fin.varAvailable === null ? '<span class="nd">N/D</span>' : $(fin.varAvailable), `liquidez − colchón de ${$s(fin.cushion)}`)}${kpi('Puedes cobrarte hoy', fin.varSuggested === null ? '<span class="nd">N/D</span>' : `<b>${$(fin.varSuggested)}</b>`, 'el menor de los dos')}</div>${meter(c.variableTarget ? m.variable / c.variableTarget : 0)}</div>
  <div class="grid g2 sec"><div class="card"><div class="card-h"><h2>${I('layers')}De dónde sale tu variable · ${e(A.monthLabel(key))}</h2></div>
    ${m.projects.filter(p => p.delta).length ? `<div class="scroll"><table class="tbl stack"><thead><tr><th>Proyecto</th><th class="r">Avance del mes</th><th class="r">Variable</th></tr></thead><tbody>${m.projects.filter(p => p.delta).map(p => `<tr><td>${saleName(p.s)}${p.over ? ' <span class="chip warn">pasado de horas</span>' : ''}</td><td class="r">${A.fmtNum(p.delta)} pts <span class="tiny muted">${p.src === 'capturado' ? 'capturado' : 'sugerido'}</span></td><td class="r">${p.variable === null ? '<span class="nd" title="Sin horas estimadas">N/D</span>' : $(p.variable)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="small muted">Sin avance registrado este mes.</p>'}
    <p class="tiny muted" style="margin-top:8px">Variable = tus horas estimadas (perfil Senior) × tarifario × avance del mes. Sin horas en la propuesta, la variable de ese proyecto es N/D.</p></div>
  <div class="card"><div class="card-h"><h2>${I('clock')}Historial</h2></div><div class="scroll"><table class="tbl stack"><thead><tr><th>Mes</th><th class="r">Variable ganada</th><th class="r">Pagado fijo</th><th class="r">Pagado variable</th></tr></thead><tbody>${hist.map(h => `<tr><td>${e(A.monthLabel(h.key))}${h.estimated ? '<sup>*</sup>' : ''}</td><td class="r">${$(h.variable)}</td><td class="r">${$(h.paidFixed)}</td><td class="r">${$(h.paidVar)}</td></tr>`).join('')}</tbody></table></div>
    <p class="tiny muted" style="margin-top:8px">Regla: la variable se paga solo con lo que sobra arriba del colchón (${c.cushionMonths} mes de operación). Configurable en Ajustes.</p></div></div>`;
};
A.act.ownerPay = () => {
  const fin = F.model(M());
  U.modal({
    title: 'Registrar pago a ti', sub: 'Lo que transferiste de la cuenta de Arewá a la tuya.',
    body: `<div class="fgrid">${f('Tipo', 'kind', 'fijo', { type: 'select', options: [{ k: 'fijo', name: 'Fijo ' + $(cfg().fin.fixedPay) }, { k: 'variable', name: 'Variable' }] })}${f('Monto', 'amount', cfg().fin.fixedPay, { type: 'number', min: 0, step: '0.01', req: true })}${f('Fecha', 'date', A.today(), { type: 'date', max: A.today(), req: true })}${fin.accts.length ? f('Desde', 'account_id', fin.accts[0].id, { type: 'select', options: fin.accts.map(a => ({ k: a.id, name: a.name })) }) : ''}</div>
      ${fin.varSuggested !== null ? `<p class="small muted">Variable que puedes cobrarte hoy: <b>${$(fin.varSuggested)}</b>.</p>` : ''}`,
    init: form => form.elements.kind.addEventListener('change', () => { form.elements.amount.value = form.elements.kind.value === 'fijo' ? cfg().fin.fixedPay : (fin.varSuggested || ''); }),
    onSubmit: v => res(A.ops.addOwnerPay(v), 'Pago registrado'),
  });
};
A.act.cashAccount = d => {
  const a = d.id ? S().get('cash_accounts', d.id) : { kind: 'banco' };
  U.modal({
    title: a.id ? 'Actualizar saldo real' : 'Nueva cuenta de dinero', sub: 'Captura lo que dice el banco hoy. Desde aquí, cobros, gastos y pagos a ti lo mueven solos.',
    body: `<div class="fgrid">${f('Nombre', 'name', a.name, { type: 'short', req: true, ph: 'p. ej. Banco Arewá' })}${f('Tipo', 'kind', a.kind, { type: 'select', options: [{ k: 'banco', name: 'Banco' }, { k: 'efectivo', name: 'Efectivo' }] })}${f('Saldo real', 'opening_balance', null, { type: 'number', step: '0.01', req: true })}${f('Al día', 'opening_date', A.today(), { type: 'date', max: A.today(), req: true })}</div>`,
    onSubmit: v => res(A.ops.setCash(Object.assign({ id: a.id }, v)), 'Saldo actualizado'),
  });
};

/* ---------- Cierre de mes ---------- */
A.V.cierre = function (M) {
  A.after = A.bindClose;
  const fin = F.model(M), now = A.today().slice(0, 7);
  const key = U.pref.get('cierreKey', fin.closePending ? fin.closePendingKey : now);
  const me = A.monthEnd(key + '-01'), prev = F.prevKey(key);
  const close = fin.closes[key];
  const projs = fin.sales.filter(s => (s.ct.start_date || s.ct.contracted_at || '') <= me).map(s => {
    const before = F.pctAt(fin.closes, s.ct, prev), sug = F.suggestPct(s.ct, me), item = close && close.items && close.items[s.ct.id];
    return { s, before: before.pct ?? 0, sug, val: item && item.pct !== null && item.pct !== undefined ? item.pct : (sug ?? ''), over: item ? !!item.over_hours : false };
  }).filter(p => p.before < 100);
  const months = F.monthKeys(F.prevKey(F.prevKey(F.prevKey(now))), now);
  return finHead('Cierre de mes', 'Un número por proyecto: cuánto llevas entregado.', `<div class="seg" role="group">${months.map(k => `<button aria-pressed="${k === key}" data-act="cierreKey" data-k="${k}">${e(A.monthLabel(k))}${fin.closes[k] && fin.closes[k].closed ? ' ✓' : ''}</button>`).join('')}</div>`)
  + (close && close.closed ? `<div class="banner demo">${I('checkc')}<div>Mes cerrado el ${e(A.fmtDateTime(close.closed_at))}. Puedes corregir y volver a cerrar.</div></div>` : '')
  + `<form class="card" data-form="close" data-k="${e(key)}"><div class="errs" hidden></div><div class="card-h"><h2>${I('calcheck')}Avance al ${e(A.fmtDate(me))}</h2><span class="small muted">${projs.length} proyecto(s) en curso</span></div>
    ${projs.length ? `<div class="scroll"><table class="tbl stack close"><thead><tr><th>Proyecto</th><th>Fechas</th><th class="r">Antes</th><th class="r">Sugerido</th><th class="r">Avance al cierre</th><th class="r">Devengado del mes</th><th class="r">Tu variable</th><th>Pasado de horas</th></tr></thead><tbody>${projs.map(p => `<tr data-row="${e(p.s.ct.id)}" data-net="${+p.s.ct.value_net || 0}" data-var="${p.s.var.value === null ? '' : p.s.var.value}" data-before="${p.before}"><td><b>${e(p.s.acc.name || '')}</b> ${lineTag(p.s.line)}<br><span class="small muted">${e(p.s.opp.name || '')} · ${$(p.s.ct.value_net)}</span></td><td class="small nowrap">${p.s.ct.start_date ? e(A.fmtDate(p.s.ct.start_date)) + ' → ' + e(A.fmtDate(p.s.ct.end_date)) : `<button type="button" class="btn sm" data-act="billing" data-id="${e(p.s.ct.id)}">Poner fechas</button>`}</td><td class="r">${A.fmtNum(p.before)}%</td><td class="r">${p.sug === null ? '<span class="nd">—</span>' : p.sug + '%'}</td><td class="r"><span class="pin"><input type="number" min="0" max="100" step="1" name="pct_${e(p.s.ct.id)}" value="${e(p.val)}" aria-label="Avance de ${e(p.s.acc.name || '')}">%</span></td><td class="r" data-dev>—</td><td class="r" data-varc>—</td><td><label class="small"><input type="checkbox" name="over_${e(p.s.ct.id)}" ${p.over ? 'checked' : ''}> Sí</label></td></tr>`).join('')}</tbody></table></div>
      <div class="stats sec" data-ctot></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"><button class="btn" type="submit" name="mode" value="draft">Guardar borrador</button><button class="btn pri" type="submit" data-close-month>Cerrar ${e(A.monthLabel(key))}</button></div>`
    : `<div class="empty">${I('checkc')}<b>Sin proyectos en curso este mes</b><span class="small">Los proyectos llegan al ganar una venta.</span></div>`}
    <p class="tiny muted" style="margin-top:10px">El sugerido sale del tiempo transcurrido entre inicio y fin. Corrígelo con lo que de verdad llevas (p. ej. 4 de 6 sesiones = 67%). «Pasado de horas» es solo una alerta: no cambia el cálculo. Cuando exista la sección de proyectos, este número saldrá de sesiones y horas reales.</p></form>`;
};
A.act.cierreKey = d => { U.pref.set('cierreKey', d.k); A.render(); };
A.bindClose = function () {
  const form = document.querySelector('form[data-form=close]'); if (!form) return;
  const upd = () => {
    let dev = 0, vr = 0, unk = 0;
    form.querySelectorAll('tr[data-row]').forEach(tr => {
      const inp = tr.querySelector('input[type=number]'); const pct = inp.value === '' ? null : +inp.value;
      const d = pct === null ? 0 : pct - +tr.dataset.before; const dv = d * +tr.dataset.net / 100; const vv = tr.dataset.var === '' ? null : d * +tr.dataset.var / 100;
      tr.querySelector('[data-dev]').textContent = pct === null ? '—' : $(dv); tr.querySelector('[data-varc]').textContent = pct === null ? '—' : vv === null ? 'N/D' : $(vv);
      dev += dv; if (vv === null) unk += pct === null ? 0 : 1; else vr += vv;
    });
    form.querySelector('[data-ctot]').innerHTML = kpi('Devengado del mes', $(dev)) + kpi('Tu variable del mes', $(vr), unk ? unk + ' proyecto(s) sin horas' : '');
  };
  form.addEventListener('input', upd); upd();
  form.querySelector('[data-close-month]') && form.querySelector('[data-close-month]').addEventListener('click', () => { form.dataset.closing = '1'; });
};
A.forms.close = (v, d, form) => {
  const items = {};
  for (const [k, val] of Object.entries(v)) if (k.startsWith('pct_')) { const id = k.slice(4); items[id] = { pct: val === null ? null : +val, over_hours: !!v['over_' + id] }; }
  const closing = form.dataset.closing === '1'; form.dataset.closing = '';
  if (closing && Object.values(items).some(x => x.pct === null)) return { ok: false, errors: ['Para cerrar, captura el avance de todos los proyectos (pon fechas o escribe el %).'] };
  const r = A.ops.saveClose(d.k, items, closing);
  return r.ok ? { ok: true, toast: closing ? 'Mes cerrado' : 'Borrador guardado' } : r;
};
})();
