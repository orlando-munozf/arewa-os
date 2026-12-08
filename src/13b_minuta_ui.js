/* Arewá OS · subir minuta de descubrimiento: pegar o subir el .md → revisar campo por campo → aplicar → completar AOS */
(function () {
const A = globalThis.A;
const e = A.esc, U = A.ui, I = U.i, f = U.f;

A.act.minuta = d => {
  const o = A.S.get('opportunities', d.id); if (!o) return;
  U.modal({
    title: 'Subir minuta de descubrimiento', wide: true, submit: 'Revisar',
    sub: 'La minuta sale de Claude con la skill de minuta (formato minuta-v1). Nada se guarda hasta que revises.',
    body: `<div class="fgrid"><label class="field full"><span>Archivo .md o .txt</span><input type="file" name="file" accept=".md,.txt,text/markdown,text/plain"></label>
      ${f('O pégala aquí', 'text', '', { type: 'textarea', full: true, ph: 'formato: minuta-v1\nfecha: …\ncuenta: …' })}</div>`,
    init: form => {
      const ta = form.querySelector('[name=text]'); ta.rows = 10;
      form.querySelector('[name=file]').addEventListener('change', ev => { const fl = ev.target.files && ev.target.files[0]; if (!fl) return; if (fl.size > 300000) { U.toast('El archivo es demasiado grande para una minuta.'); return; } const r = new FileReader(); r.onload = () => { ta.value = String(r.result || ''); }; r.readAsText(fl); });
    },
    onSubmit: v => {
      const p = A.minuta.parse(v.text || '');
      if (!p.ok) return { ok: false, errors: p.errors };
      setTimeout(() => A.minutaReview(o.id, p), 30);
      return { ok: true };
    },
  });
};

A.minutaReview = function (oppId, p) {
  const M = A.S.model(), o = M.oppById[oppId], acc = M.acById[o.account_id] || {};
  const rows = A.minuta.plan(o, p, M);
  const warn = [...p.warnings];
  if (p.account && A.normName(p.account) !== A.normName(acc.name || '')) warn.unshift(`La minuta dice «${p.account}» y la oportunidad es de «${acc.name}». Revisa que sea la correcta.`);
  const groups = [...new Set(rows.map(r => r.g))];
  const body = `${warn.length ? `<div class="banner warn" style="margin:0 0 12px">${I('alert')}<div><b>Revisa:</b><ul style="margin:4px 0 0 16px;padding:0">${warn.map(w => `<li>${e(w)}</li>`).join('')}</ul></div></div>` : ''}
    ${groups.map(g => `<div class="mn-g"><h4>${e(g)}</h4>${rows.map((r, i) => r.g !== g ? '' : `<label class="mn-r"><input type="checkbox" name="r_${i}" checked><span class="mn-l"><b>${e(r.label)}</b>${r.from ? `<span class="mn-from">Ahora: ${e(r.from)}</span>` : ''}<span class="mn-to">${e(r.to)}</span></span></label>`).join('')}</div>`).join('')}`;
  U.modal({
    title: 'Revisa lo que trae la minuta', xwide: true, submit: `Aplicar a la oportunidad`,
    sub: e(`${o.name} · llamada del ${A.fmtDate(p.date)}. Desmarca lo que no quieras cambiar.`),
    body: rows.length > 1 ? body : `<p class="small muted">La minuta no trae nada nuevo para esta oportunidad.</p>${body}`,
    onSubmit: v => {
      const keys = rows.filter((r, i) => v['r_' + i]).map(r => r.k);
      if (!keys.length) return { ok: false, errors: ['No marcaste nada para aplicar.'] };
      const r = A.ops.applyMinuta(oppId, p, keys);
      if (!r.ok) return r;
      if (r.gaps.length) setTimeout(() => A.minutaAOS(oppId, r.gaps), 40);
      return { ok: true, toast: `Minuta aplicada · ${r.n} campo(s)${r.gaps.length ? '. Falta completar el AOS' : ''}` };
    },
  });
};

/* AOS con preguntas cerradas: solo los factores que la llamada no sostuvo con evidencia */
A.minutaAOS = function (oppId, gaps) {
  const cur = A.ops.latestScores(oppId) || {};
  U.modal({
    title: 'Completa el AOS', wide: true, submit: 'Guardar AOS',
    sub: 'La minuta no trajo evidencia para los factores marcados como requeridos. Elige el nivel que mejor describe lo que sabes; si no lo sabes, déjalo en N/D.',
    body: U.aosq(cur, { req: gaps, source: 'Reunión o llamada', title: 'Calificación AOS', sub: 'Pasa el cursor por cada número para ver qué significa.' }),
    init: form => A.aosBind(form),
    onSubmit: v => {
      const rd = A.aosRead(v);
      if (rd.error) return { ok: false, errors: [rd.error] };
      const sc = {};
      for (const fc of A.AOS_FACTORS) { const c = cur[fc.k], n = rd.scores[fc.k]; sc[fc.k] = c && c.v !== null && c.v !== undefined && n.v === c.v ? c : n; }
      const r = A.ops.saveAOS(oppId, sc);
      return r.ok ? { ok: true, toast: 'AOS guardado' } : r;
    },
  });
};
})();
