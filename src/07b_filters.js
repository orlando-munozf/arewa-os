/* Arewá CRM · barra de filtros compacta: buscador + selectores desplegables con opciones elegibles */
(function () {
const A = globalThis.A;
const e = A.esc, U = A.ui, I = U.i;

/* valores de filtro: listas para selección múltiple; compatibles con filtros guardados como texto */
A.fa = k => { const v = (A.filters || {})[k]; if (Array.isArray(v)) return v.map(String); if (v === undefined || v === null || v === '' || v === false) return []; return [String(v)]; };
A.PERIODS = [['mes', 'Este mes'], ['mes_pasado', 'Mes pasado'], ['trimestre', 'Este trimestre'], ['anio', 'Este año'], ['proximos_30', 'Próximos 30 días'], ['personalizado', 'Personalizado']];
A.periodRange = function (k, today) {
  const p = (A.filters || {})[k]; const t = today || A.today();
  if (!p) return null;
  if (p === 'mes') return [A.monthStart(t), A.monthEnd(t)];
  if (p === 'mes_pasado') { const s = A.addMonths(A.monthStart(t), -1); return [s, A.monthEnd(s)]; }
  if (p === 'trimestre') return [A.quarterStart(t), A.quarterEnd(t)];
  if (p === 'anio') return [t.slice(0, 4) + '-01-01', t.slice(0, 4) + '-12-31'];
  if (p === 'proximos_30') return [t, A.addDays(t, 30)];
  if (p === 'personalizado') return [A.filters[k + 'From'] || '0000-01-01', A.filters[k + 'To'] || '9999-12-31'];
  return null;
};
const norm = it => (it.period ? A.PERIODS.map(([k, n]) => ({ k, name: n })) : (it.options || []).map(x => (typeof x === 'object' ? { k: String(x.k), name: x.name } : { k: String(x), name: String(x) })));
const valsOf = it => (it.single || it.period ? ((A.filters[it.k] !== undefined && A.filters[it.k] !== null && A.filters[it.k] !== '') ? [String(A.filters[it.k])] : (it.def !== undefined ? [String(it.def)] : [])) : A.fa(it.k));
const isActive = it => { const v = valsOf(it); if (!v.length) return false; if ((it.single || it.period) && it.def !== undefined && v[0] === String(it.def)) return false; return true; };

/*
 def = { id, search: { k, ph }, items: [{ k, label, options, single?, period?, def? }], lead: html antes de los filtros, tail: html al final }
*/
U.fbar = function (def) {
  const items = (def.items || []).filter(Boolean);
  const active = items.filter(isActive);
  const open = A.openDD;
  const btn = it => {
    const opts = norm(it), v = valsOf(it), on = isActive(it);
    const txt = !on ? it.label : (it.single || it.period) ? `${it.label}: ${(opts.find(o => o.k === v[0]) || {}).name || v[0]}` : v.length === 1 ? (opts.find(o => o.k === v[0]) || {}).name || v[0] : `${it.label} · ${v.length}`;
    let pop = '';
    if (open === it.k) {
      if (it.single || it.period) {
        pop = `<div class="fpop" role="listbox" aria-label="${e(it.label)}">${opts.map(o => `<button type="button" role="option" aria-selected="${v[0] === o.k}" class="fopt ${v[0] === o.k ? 'on' : ''}" data-act="fset" data-k="${e(it.k)}" data-val="${e(o.k)}">${v[0] === o.k ? I('check') : '<i></i>'}${e(o.name)}</button>`).join('')}
          ${it.period && v[0] === 'personalizado' ? `<div class="frange"><label>De<input type="date" data-filter="${e(it.k)}From" value="${e(A.filters[it.k + 'From'] || '')}"></label><label>a<input type="date" data-filter="${e(it.k)}To" value="${e(A.filters[it.k + 'To'] || '')}"></label></div>` : ''}
          ${it.def === undefined && on ? `<div class="ffoot"><button type="button" class="btn sm ghost" data-act="fclear" data-k="${e(it.k)}">Quitar</button></div>` : ''}</div>`;
      } else {
        pop = `<div class="fpop" role="group" aria-label="${e(it.label)}">${opts.map(o => `<label class="fopt ${v.includes(o.k) ? 'on' : ''}"><input type="checkbox" data-fmulti="${e(it.k)}" value="${e(o.k)}" ${v.includes(o.k) ? 'checked' : ''}>${e(o.name)}</label>`).join('')}
          <div class="ffoot"><button type="button" class="btn sm ghost" data-act="fclear" data-k="${e(it.k)}">Limpiar</button><button type="button" class="btn sm pri" data-act="fclose">Listo</button></div></div>`;
      }
    }
    return `<div class="fdd"><button type="button" class="fbtn ${on ? 'on' : ''}" data-act="fdd" data-k="${e(it.k)}" aria-expanded="${open === it.k}" aria-haspopup="true">${e(txt)}${I('chev', 'dn')}</button>${pop}</div>`;
  };
  const chips = active.map(it => {
    const opts = norm(it);
    if (it.single || it.period) { const v = valsOf(it)[0]; return `<span class="fchip">${e(it.label)}: ${e((opts.find(o => o.k === v) || {}).name || v)}<button type="button" data-act="fclear" data-k="${e(it.k)}" aria-label="Quitar ${e(it.label)}">${I('x')}</button></span>`; }
    return valsOf(it).map(v => `<span class="fchip">${e((opts.find(o => o.k === v) || {}).name || v)}<button type="button" data-act="fdrop" data-k="${e(it.k)}" data-val="${e(v)}" aria-label="Quitar ${e(v)}">${I('x')}</button></span>`).join('');
  }).join('');
  const keys = items.map(it => it.k).concat(def.search ? [def.search.k] : []);
  const anySearch = def.search && A.filters[def.search.k];
  const mob = !!(A.fMob || {})[def.id];
  return `<div class="fbar ${mob ? 'mopen' : ''}" data-fbar="${e(def.id)}">
    <div class="frow">${def.lead || ''}
      ${def.search ? `<label class="fsearch">${I('search')}<span class="sr">Buscar</span><input type="search" id="fq-${e(def.id)}" data-filter="${e(def.search.k)}" value="${e(A.filters[def.search.k] || '')}" placeholder="${e(def.search.ph || 'Buscar')}" autocomplete="off"></label>` : ''}
      ${items.length ? `<button type="button" class="btn sm fmob" data-act="fmob" data-id="${e(def.id)}" aria-expanded="${mob}">${I('menu')}Filtros${active.length ? ` (${active.length})` : ''}</button>` : ''}
      <div class="fdrops">${items.map(btn).join('')}</div>
      ${active.length || anySearch ? `<button type="button" class="btn sm ghost fclr" data-act="fclearAll" data-keys="${e(keys.join(','))}">${I('x')}Limpiar</button>` : ''}
      ${def.tail ? `<span class="ftail">${def.tail}</span>` : ''}
    </div>
    ${chips ? `<div class="fchips">${chips}</div>` : ''}
  </div>`;
};

Object.assign(A.act, {
  fdd: d => { A.openDD = A.openDD === d.k ? null : d.k; A.render(); },
  fclose: () => { A.openDD = null; A.render(); },
  fset: d => { A.openDD = d.val === 'personalizado' ? d.k : null; A.setFilter(d.k, d.val); },
  fclear: d => { delete A.filters[d.k]; delete A.filters[d.k + 'From']; delete A.filters[d.k + 'To']; A.openDD = null; U.pref.set('filters', A.filters); A.render(); },
  fdrop: d => { A.setFilter(d.k, A.fa(d.k).filter(x => x !== d.val)); },
  fclearAll: d => { for (const k of (d.keys || '').split(',')) { delete A.filters[k]; delete A.filters[k + 'From']; delete A.filters[k + 'To']; } A.openDD = null; U.pref.set('filters', A.filters); A.render(); },
  fmob: d => { A.fMob = A.fMob || {}; A.fMob[d.id] = !A.fMob[d.id]; A.render(); },
});
A.bindFilters = function () {
  document.addEventListener('change', ev => {
    const t = ev.target;
    if (t.matches('input[data-fmulti]')) { const k = t.dataset.fmulti; const cur = new Set(A.fa(k)); t.checked ? cur.add(t.value) : cur.delete(t.value); A.setFilter(k, [...cur]); }
    if (t.matches('select[data-other]')) { const o = t.parentElement.querySelector('input.other'); if (o) { o.hidden = t.value !== 'Otro'; if (!o.hidden) o.focus(); } }
  });
  document.addEventListener('click', ev => { if (A.openDD && !ev.target.closest('.fdd')) { A.openDD = null; A.render(); } });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && A.openDD) { A.openDD = null; A.render(); } });
};
})();
