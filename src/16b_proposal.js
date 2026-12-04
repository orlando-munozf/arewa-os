/* Arewá OS · propuesta formal: un solo documento → vista previa viva y PDF descargable */
(function () {
const A = globalThis.A;
A.act = A.act || {};
const e = A.esc;
const money = v => (v === null || v === undefined ? 'Por definir' : '$' + Number(v).toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' MXN');
const longDate = s => { if (!s) return ''; const [y, m, d] = s.split('-').map(Number); return `${d} de ${A.MESES_L[m - 1]} de ${y}`; };
const hfmt = h => A.fmtNum(h, Number.isInteger(+h) ? 0 : 1);
const STAGE_ORDER = ['Diagnóstico', 'Diseño', 'Aplicación', 'Medición'];

/* arma el documento desde la oportunidad y la versión de propuesta (guardada o en edición) */
A.propDoc = function (o, p, M) {
  const cfg = M.cfg, P = cfg.proposal, acc = M.acById[o.account_id] || {}, sol = o.solution || {};
  const ct = p.to_contact_id ? M.ctById[p.to_contact_id] : null;
  const issued = p.presented_at || A.today(), days = +p.valid_days || P.vigenciaDays;
  const hours = (p.hours || []).filter(h => h.activity && +h.hours > 0);
  const byStage = {};
  for (const h of hours) { const st = A.ACT_STAGE[h.activity] || 'Aplicación'; (byStage[st] = byStage[st] || []).push({ label: A.ACT_CLIENT[h.activity] || h.activity, profile: A.PROFILE_CLIENT[h.profile] || '', hours: +h.hours }); }
  const stages = STAGE_ORDER.filter(st => byStage[st] || (sol.method_stages || []).includes(st));
  const prod = A.productList().find(x => x.name === (p.product || sol.program));
  const qty = +p.qty || 1;
  const net = A.num(p.value_net), rate = cfg.ivaRate || 0.16;
  const totalHours = A.sum(hours.map(h => +h.hours));
  const sub = [totalHours ? `${hfmt(totalHours)} horas` : '', p.participants ? `hasta ${p.participants} participantes` : '', p.sessions ? `${p.sessions} sesiones` : ''].filter(Boolean).join(' · ');
  return {
    issuer: P.issuer, tagline: P.tagline, signer: P.signer, contact: P.contact,
    folio: (p.folio || 'COT-borrador') + (p.version ? ` · v${p.version}` : ''), issued: longDate(issued), until: `${days} días naturales · Hasta el ${longDate(A.addDays(issued, days))}`,
    to: { name: ct ? ct.name : '', title: ct ? ct.title || '' : '', company: acc.legal_name || acc.name || '' },
    kind: (A.productLine(p.product || sol.program) === 'core' ? 'Propuesta CORE' : 'Propuesta de ' + ({ Taller: 'capacitación', Conferencia: 'capacitación', Coaching: 'coaching', 'Evaluación': 'evaluación' }[(sol.formats || [])[0]] || 'consultoría')).toUpperCase(),
    title: p.title || p.product || sol.program || o.name, scope: p.scope || sol.scope || '',
    pain: o.problem || '', impacts: o.impact_l && o.impact_l.length ? o.impact_l : (o.impact ? String(o.impact).split(/,\s*/) : []),
    results: o.result_l && o.result_l.length ? o.result_l : (o.desired_result ? String(o.desired_result).split(/,\s*/) : []), promise: p.promise || sol.promise || '',
    topics: String(p.topics || '').split('\n').map(x => x.trim()).filter(Boolean),
    modality: [p.mode, p.participants ? `grupos de hasta ${p.participants} participantes` : '', p.sessions ? `${p.sessions} sesiones` : '', p.place].filter(Boolean).join(' · '),
    method: stages.map(st => ({ stage: st, text: P.method[st] || '', rows: byStage[st] || [] })), totalHours,
    inv: { net, iva: net === null ? null : Math.round(net * rate * 100) / 100, total: net === null ? null : Math.round(net * (1 + rate) * 100) / 100, rate, sub, unit: prod && prod.price && prod.unit && qty > 1 ? `${qty} × ${money(prod.price)} ${prod.unit}` : '', terms: p.conditions || '' },
    conditions: (p.clauses || []).filter(Boolean),
  };
};

/* vista previa HTML (mismo documento que el PDF) */
A.propHTML = function (d) {
  const sec = (h, body) => (body ? `<section><h4>${e(h)}</h4>${body}</section>` : '');
  const ul = xs => (xs && xs.length ? `<ul>${xs.map(x => `<li>${e(x)}</li>`).join('')}</ul>` : '');
  return `<div class="pdoc">
    <header><img src="${A.LOGO_DARK}" alt="arewá"><div class="r"><b>PROPUESTA</b><span>${e(d.issuer)}</span></div></header>
    <div class="pbox"><div><b>Fecha de emisión</b><span>${e(d.issued)}</span></div><div><b>Vigencia</b><span>${e(d.until)}</span></div><div><b>Folio</b><span>${e(d.folio)}</span></div></div>
    ${sec('Dirigida a', `<p>${d.to.name ? `<b>${e(d.to.name)}</b>${d.to.title ? ' · ' + e(d.to.title) : ''}<br>` : ''}${e(d.to.company)}</p>`)}
    ${sec(d.kind, `<p class="ptitle">${e(d.title)}</p>${d.scope ? `<p>${e(d.scope)}</p>` : ''}`)}
    ${d.pain || d.impacts.length ? sec('Tu reto', `${d.pain ? `<p>«${e(d.pain)}»</p>` : ''}${d.impacts.length ? `<p class="muted">Hoy impacta en: ${e(d.impacts.join(', ').toLowerCase())}.</p>` : ''}`) : ''}
    ${d.results.length || d.promise ? sec('Lo que vamos a lograr', `${ul(d.results)}${d.promise ? `<p><b>Indicador de éxito:</b> ${e(d.promise)}</p>` : ''}`) : ''}
    ${d.topics.length ? sec('Temas', ul(d.topics)) : ''}
    ${d.modality ? sec('Modalidad y alcance', `<p>${e(d.modality)}. Los contenidos se ajustan a los objetivos de la organización.</p>`) : ''}
    ${d.method.length ? sec('Metodología', d.method.map(m => `<div class="pm"><b>${e(m.stage)}</b><p>${e(m.text)}</p></div>`).join('') + (d.totalHours ? `<table><thead><tr><th>Etapa</th><th>Actividad</th><th>Quién</th><th class="r">Horas</th></tr></thead><tbody>${d.method.flatMap(m => m.rows.map(r => `<tr><td>${e(m.stage)}</td><td>${e(r.label)}</td><td>${e(r.profile)}</td><td class="r">${hfmt(r.hours)}</td></tr>`)).join('')}<tr class="t"><td colspan="3">Total de horas cotizadas</td><td class="r">${hfmt(d.totalHours)}</td></tr></tbody></table>` : '')) : ''}
    <div class="pinv"><div><b>INVERSIÓN</b><span>${e(d.inv.sub || d.inv.unit || 'Honorarios del proyecto')}</span></div><div class="amt">${e(money(d.inv.net))} <small>+ IVA</small></div></div>
    <p class="pnote">${d.inv.unit ? e(d.inv.unit) + ' · ' : ''}Subtotal ${e(money(d.inv.net))} · IVA ${Math.round(d.inv.rate * 100)}% ${e(money(d.inv.iva))} · Total ${e(money(d.inv.total))}${d.inv.terms ? ' · Forma de pago: ' + e(d.inv.terms) : ''}</p>
    ${d.conditions.length ? sec('Condiciones', ul(d.conditions)) : ''}
    <div class="psign"><b>Atentamente,</b><b>${e(d.signer)}</b><span>${e(d.contact)}</span></div>
    <footer><span>${e(d.issuer)}</span><span>${e(d.tagline)}</span></footer>
  </div>`;
};

/* PDF real (texto seleccionable, tamaño carta) con jsPDF */
A.propPDF = function (d) {
  const { jsPDF } = globalThis.jspdf;
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const W = 612, H = 792, L = 54, R = W - 54, CW = R - L, BOTTOM = H - 64;
  const INK = [21, 20, 18], MUTED = [95, 95, 95], YEL = [255, 207, 0], WASH = [255, 246, 204], GRAY = [242, 242, 242], LINE = [222, 222, 222];
  let y = 0, page = 1;
  const font = (st, sz, col) => { doc.setFont('helvetica', st); doc.setFontSize(sz); doc.setTextColor(...(col || INK)); };
  const footer = () => { doc.setDrawColor(...YEL); doc.setLineWidth(1.2); doc.line(L, H - 44, R, H - 44); font('normal', 8, MUTED); doc.text(d.issuer, L, H - 32); doc.text(d.tagline, R, H - 32, { align: 'right' }); doc.text(String(page), W / 2, H - 32, { align: 'center' }); };
  const newPage = () => { footer(); doc.addPage(); page++; y = 60; };
  const need = h => { if (y + h > BOTTOM) newPage(); };
  const para = (txt, o) => { o = o || {}; font(o.bold ? 'bold' : 'normal', o.size || 9.5, o.color); const lines = doc.splitTextToSize(txt, o.w || CW); const lh = (o.size || 9.5) * 1.42; for (const ln of lines) { need(lh); doc.text(ln, o.x || L, y + (o.size || 9.5)); y += lh; } y += o.after ?? 4; };
  const bullets = xs => { for (const x of xs) { font('normal', 9.5); const lines = doc.splitTextToSize(x, CW - 12); need(lines.length * 13.5); doc.text('•', L + 2, y + 9.5); lines.forEach((ln, i) => doc.text(ln, L + 12, y + 9.5 + i * 13.5)); y += lines.length * 13.5 + 1; } y += 4; };
  const head = t => { need(34); y += 8; font('bold', 10.5); doc.text(t.toUpperCase(), L, y + 10.5); y += 18; };
  // encabezado
  try { doc.addImage(A.LOGO_DARK, 'PNG', L, 40, 132, 28); } catch (x) { font('bold', 20); doc.text('arewá', L, 62); }
  font('bold', 8.5, MUTED); doc.text('PROPUESTA', R, 50, { align: 'right' }); font('normal', 8.5, MUTED); doc.text(d.issuer, R, 62, { align: 'right' });
  doc.setDrawColor(...YEL); doc.setLineWidth(1.6); doc.line(L, 82, R, 82);
  y = 92; doc.setFillColor(...GRAY); doc.setDrawColor(...LINE); doc.setLineWidth(0.5); doc.rect(L, y, CW, 38, 'FD');
  const cols = [['Fecha de emisión', d.issued, 0.30], ['Vigencia', d.until, 0.45], ['Folio', d.folio, 0.25]]; let cx = L;
  cols.forEach(([k, v, w], i) => { if (i) doc.line(cx, y, cx, y + 38); font('bold', 8.5); doc.text(k, cx + 9, y + 15); font('normal', 8.5); doc.text(doc.splitTextToSize(v, CW * w - 14)[0], cx + 9, y + 28); cx += CW * w; });
  y += 50;
  head('Dirigida a');
  if (d.to.name) { font('bold', 9.5); doc.text(d.to.name, L, y + 9.5); const wN = doc.getTextWidth(d.to.name); if (d.to.title) { font('normal', 9.5); doc.text(' · ' + d.to.title, L + wN, y + 9.5); } y += 13.5; }
  para(d.to.company || ' ');
  head(d.kind); para(d.title, { bold: true, size: 12, after: 2 }); if (d.scope) para(d.scope);
  if (d.pain || d.impacts.length) { head('Tu reto'); if (d.pain) para('«' + d.pain + '»'); if (d.impacts.length) para('Hoy impacta en: ' + d.impacts.join(', ').toLowerCase() + '.', { color: MUTED }); }
  if (d.results.length || d.promise) { head('Lo que vamos a lograr'); if (d.results.length) bullets(d.results); if (d.promise) para('Indicador de éxito: ' + d.promise); }
  if (d.topics.length) { head('Temas'); bullets(d.topics); }
  if (d.modality) { head('Modalidad y alcance'); para(d.modality + '. Los contenidos se ajustan a los objetivos de la organización.'); }
  if (d.method.length) {
    head('Metodología');
    for (const m of d.method) { need(30); font('bold', 9.5); doc.text(m.stage, L, y + 9.5); y += 13; para(m.text, { after: 6 }); }
    if (d.totalHours) {
      const cw = [0.2, 0.46, 0.2, 0.14].map(x => x * CW), rowH = 18;
      const row = (cells, o) => { need(rowH); o = o || {}; if (o.fill) { doc.setFillColor(...o.fill); doc.rect(L, y, CW, rowH, 'F'); } let x = L; cells.forEach((c, i) => { font(o.bold ? 'bold' : 'normal', 8.8); const tx = doc.splitTextToSize(String(c), cw[i] - 10)[0]; if (i === 3) doc.text(tx, x + cw[i] - 6, y + 12, { align: 'right' }); else doc.text(tx, x + 6, y + 12); x += cw[i]; }); doc.setDrawColor(...LINE); doc.line(L, y + rowH, R, y + rowH); y += rowH; };
      y += 4; row(['Etapa', 'Actividad', 'Quién', 'Horas'], { bold: true, fill: GRAY });
      for (const m of d.method) for (const r of m.rows) row([m.stage, r.label, r.profile, hfmt(r.hours)]);
      row(['', 'Total de horas cotizadas', '', hfmt(d.totalHours)], { bold: true }); y += 6;
    }
  }
  // inversión
  need(110); y += 10;
  doc.setFillColor(...WASH); doc.setDrawColor(242, 221, 138); doc.setLineWidth(0.8); doc.rect(L, y, CW, 56, 'FD');
  font('bold', 10.5); doc.text('INVERSIÓN', L + 14, y + 22); font('normal', 8.5, MUTED); doc.text(doc.splitTextToSize(d.inv.sub || d.inv.unit || 'Honorarios del proyecto', CW * 0.5)[0], L + 14, y + 38);
  font('bold', 19); const amt = money(d.inv.net); font('bold', 8.5); const wI = doc.getTextWidth(' + IVA'); font('bold', 19); doc.text(amt, R - 14 - wI, y + 35, { align: 'right' }); font('bold', 8.5); doc.text(' + IVA', R - 14 - wI, y + 35);
  y += 66;
  para(`${d.inv.unit ? d.inv.unit + ' · ' : ''}Subtotal ${money(d.inv.net)} · IVA ${Math.round(d.inv.rate * 100)}% ${money(d.inv.iva)} · Total ${money(d.inv.total)}${d.inv.terms ? ' · Forma de pago: ' + d.inv.terms : ''}`, { size: 8.5, color: MUTED });
  if (d.conditions.length) { head('Condiciones'); bullets(d.conditions); }
  need(70); y += 14; font('bold', 9.5); doc.text('Atentamente,', L, y + 9.5); y += 14; doc.text(d.signer, L, y + 9.5); y += 14; font('normal', 8.5, MUTED); doc.text(d.contact, L, y + 9);
  footer();
  return doc.output('blob');
};
A.savePDF = async function (filename, blob) {
  const dl = A.caps && A.caps.downloads;
  if (dl) {
    try { const r = await dl.save({ filename, data: blob }); if (r && r.status === 'saved') A.ui.toast('PDF guardado: ' + filename); return; }
    catch (x) { if (x && x.code === 'declined') return; if (x && x.code === 'rate_limited') { A.ui.toast('Hay otra descarga pendiente; intenta en un momento'); return; } }
  }
  if (globalThis.claude) { A.ui.toast('Las descargas no están disponibles en esta vista.'); return; }
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 3000);
  A.ui.toast('PDF descargado: ' + filename);
};
A.propFileName = (o, p, M) => `${(p.folio || 'Propuesta')} ${(M.acById[o.account_id] || {}).name || ''}${p.version ? ' v' + p.version : ''}.pdf`.replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim();
A.act.propPDF = async d => {
  const M = A.S.model(), p = A.S.get('proposals', d.id), o = M.oppById[p.opportunity_id];
  try { await A.savePDF(A.propFileName(o, p, M), A.propPDF(A.propDoc(o, p, M))); } catch (x) { console.error(x); A.ui.toast('No se pudo generar el PDF: ' + x.message); }
};
A.act.propView = d => {
  const M = A.S.model(), p = A.S.get('proposals', d.id), o = M.oppById[p.opportunity_id];
  A.ui.modal({ title: `Propuesta ${p.folio || ''} · v${p.version}`, wide: true, body: `<div class="pprev solo">${A.propHTML(A.propDoc(o, p, M))}</div>`, extra: `<button type="button" class="btn pri" data-act="propPDF" data-id="${e(p.id)}">${A.ui.i('download')}Descargar PDF</button>`, cancel: 'Cerrar' });
};
})();
