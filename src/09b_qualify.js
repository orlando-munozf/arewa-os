/* Arewá OS · calificación AOS en el flujo: lead, conversión, alta y cambio de etapa */
(function () {
const A = globalThis.A;
const e = A.esc, U = A.ui, I = U.i, f = U.f, C = A.calc;

const rub = (fc, v) => {
  if (v === null || v === undefined || v === '') return 'Aún no lo sé: no cuenta como cero.';
  return (fc.levels && fc.levels[+v]) || '';
};
A.aosRub = rub;
A.aosVerdict = r => {
  if (!r || r.score === null) return { cls: '', txt: 'Sin calificar: aún no sabes si vale la pena.' };
  if (!r.complete) return { cls: 'info', txt: `Provisional · cobertura ${Math.round(r.coverage * 100)}%. Falta: ${r.missing.map(k => A.AOS_FACTORS.find(x => x.k === k).name.toLowerCase()).join(', ')}.` };
  return { cls: { A: 'ok', B: 'info', C: 'warn', D: 'bad' }[r.category], txt: `${r.category}: ${C.AOS_ACTION[r.category]}.` };
};

/* bloque de captura: 6 factores con N/D y 0–5, rúbrica en vivo y fuente de la evaluación */
U.aosq = function (scores, o) {
  o = o || {}; scores = scores || {};
  const cfg = A.S.cfg, req = new Set(o.req || []);
  const src = o.source || (Object.values(scores).find(s => s && s.ev) || {}).ev || '';
  return `<div class="aosq" data-aosq>
    <div class="aosq-h"><div><b>${I('target')}${e(o.title || '¿Vale la pena? · Calificación AOS')}</b><span class="small muted">${e(o.sub || 'Atractivo y viabilidad, no probabilidad de cierre. N/D = no lo sé: no cuenta como cero.')}</span></div><div class="aosq-live" data-aos-live></div></div>
    ${A.AOS_FACTORS.map(fc => {
      const cur = scores[fc.k]; const val = cur && cur.v !== null && cur.v !== undefined && cur.v !== '' ? String(cur.v) : '';
      return `<div class="aq ${req.has(fc.k) ? 'req' : ''}" data-k="${fc.k}"><div class="aq-n"><div><b>${e(fc.name)}</b><span class="w">${cfg.aosWeights[fc.k]}%</span><em class="aq-req">requerido</em></div><span class="aq-q">${e(fc.q || '')}</span><span class="aq-sug" data-sug></span></div>
        <div class="pills aqp" role="radiogroup" aria-label="${e(fc.name)}">${['', '0', '1', '2', '3', '4', '5'].map(n => `<label data-v="${n}"><input type="radio" name="aos_${fc.k}" value="${n}" ${val === n ? 'checked' : ''}>${n === '' ? 'N/D' : n}</label>`).join('')}</div>
        <div class="aq-rub" data-rub>${e(rub(fc, val))}</div></div>`;
    }).join('')}
    <div class="fgrid">${f('¿De dónde sale esta calificación?', 'aos_source', src, { type: 'cat', options: cfg.cat.aosSources, empty: '— Elegir —', hint: 'Es la evidencia de la evaluación; se guarda con la fecha.' })}</div>
  </div>`;
};
/* lee y quita del formulario los campos AOS */
A.aosRead = function (v) {
  const scores = {}; let any = false;
  for (const fc of A.AOS_FACTORS) {
    const x = v['aos_' + fc.k]; const val = x === null || x === undefined || x === '' ? null : +x;
    if (val !== null) any = true;
    scores[fc.k] = { v: val, ev: val === null ? null : (v.aos_source || null), date: val === null ? null : A.today() };
    delete v['aos_' + fc.k];
  }
  const source = v.aos_source || null; delete v.aos_source;
  return { scores, any, source, error: any && !source ? 'Indica de dónde sale la calificación AOS (es su evidencia).' : null };
};
A.aosBind = function (form, suggest) {
  const box = form.querySelector('[data-aosq]'); if (!box) return;
  const sel = k => { const r = box.querySelector(`input[name=aos_${k}]:checked`); return r && r.value !== '' ? +r.value : null; };
  const upd = () => {
    const sc = {};
    for (const fc of A.AOS_FACTORS) { const val = sel(fc.k); sc[fc.k] = { v: val }; const rr = box.querySelector(`.aq[data-k=${fc.k}] [data-rub]`); rr.textContent = rub(fc, val); rr.classList.remove('prev'); }
    const r = C.aos(sc, A.S.cfg.aosWeights), vd = A.aosVerdict(r);
    box.querySelector('[data-aos-live]').innerHTML = `${U.aos(r)}<span class="chip ${vd.cls}">${e(vd.txt)}</span>`;
    const sg = typeof suggest === 'function' ? suggest() : {};
    for (const fc of A.AOS_FACTORS) {
      const slot = box.querySelector(`.aq[data-k=${fc.k}] [data-sug]`); const x = sg && sg[fc.k];
      slot.innerHTML = x && x.v !== null && x.v !== undefined ? `<button type="button" class="sugb ${sel(fc.k) === x.v ? 'on' : ''}" data-sugv="${x.v}" data-sugk="${fc.k}" title="${e(x.why)}">${sel(fc.k) === x.v ? '✓ ' : ''}Sugerido: ${x.v} · ${e(x.why)}</button>` : '';
    }
  };
  box.addEventListener('change', upd);
  box.addEventListener('click', ev => { const b = ev.target.closest('[data-sugv]'); if (!b) return; ev.preventDefault(); const inp = box.querySelector(`input[name=aos_${b.dataset.sugk}][value="${b.dataset.sugv}"]`); if (inp) { inp.checked = true; upd(); } });
  box.addEventListener('mouseover', ev => { const l = ev.target.closest('.aqp label[data-v]'); if (!l) return; const row = l.closest('.aq'), fc = A.AOS_FACTORS.find(x => x.k === row.dataset.k); const rr = row.querySelector('[data-rub]'); rr.textContent = (l.dataset.v === '' ? '' : l.dataset.v + ' · ') + rub(fc, l.dataset.v); rr.classList.add('prev'); });
  box.addEventListener('mouseout', ev => { const l = ev.target.closest('.aqp label[data-v]'); if (!l) return; const row = l.closest('.aq'), fc = A.AOS_FACTORS.find(x => x.k === row.dataset.k); const rr = row.querySelector('[data-rub]'); rr.textContent = rub(fc, sel(fc.k)); rr.classList.remove('prev'); });
  form.addEventListener('change', ev => { if (!ev.target.closest('[data-aosq]')) upd(); });
  upd();
};
A.aosSetGate = function (form, keys) {
  const set = new Set(keys || []);
  form.querySelectorAll('.aosq .aq').forEach(row => row.classList.toggle('req', set.has(row.dataset.k)));
};
})();
