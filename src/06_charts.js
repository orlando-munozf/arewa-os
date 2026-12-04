/* Arewá CRM · gráficas SVG dibujadas al ancho real (sin librerías) */
(function () {
const A = globalThis.A;
const e = A.esc;
const CH = (A.ch = { reg: {}, obs: [] });
const COL = { ink: '#151412', ink2: '#3A3732', muted: '#5E5A52', line: '#E4DDCF', grid: '#EDE7DB', base: '#C9C0AE', yellow: '#FFCF00', ok: '#22C55E', warn: '#F97316', bad: '#FF4D4F', crit: '#D92D20', info: '#60A5FA', c1: '#257de0', c2: '#00b894', c3: '#6a4ce2', c4: '#ee7fac', c0: '#9A9488', paper: '#FAF8F3' };
CH.COL = COL;
CH.CAT = [COL.c1, COL.c2, COL.c3, COL.c4];

CH.fig = function (id, draw, cls, label) {
  CH.reg[id] = draw;
  return `<div class="fig ${cls || 'h260'}" data-fig="${e(id)}"><svg role="img" aria-label="${e(label || 'Gráfica')}" xmlns="http://www.w3.org/2000/svg"></svg></div>`;
};
CH.mountAll = function (root) {
  CH.obs.forEach(o => o.disconnect()); CH.obs = [];
  (root || document).querySelectorAll('.fig[data-fig]').forEach(f => {
    const draw = CH.reg[f.dataset.fig]; const s = f.querySelector('svg'); if (!draw || !s) return;
    const paint = () => { const W = s.clientWidth, H = s.clientHeight; if (W < 10) return; try { s.innerHTML = draw(W, H); } catch (err) { s.innerHTML = `<text x="8" y="20" fill="${COL.crit}" font-size="12">No se pudo dibujar: ${e(err.message)}</text>`; console.error(err); } };
    const ro = new ResizeObserver(paint); ro.observe(s); CH.obs.push(ro); paint();
  });
};
const T = (x, y, s, o) => `<text x="${x}" y="${y}" ${o || ''}>${e(s)}</text>`;
const arcPath = (cx, cy, r, a0, a1) => {
  const p0 = [cx + r * Math.cos(a0), cy + r * Math.sin(a0)], p1 = [cx + r * Math.cos(a1), cy + r * Math.sin(a1)];
  const large = Math.abs(a1 - a0) > Math.PI ? 1 : 0;
  return `M${p0[0].toFixed(2)} ${p0[1].toFixed(2)} A${r} ${r} 0 ${large} 1 ${p1[0].toFixed(2)} ${p1[1].toFixed(2)}`;
};
const niceMax = v => { if (!v || v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };
CH.niceMax = niceMax;

/* escala segmentada de cobertura (semicírculo 0–2×) */
CH.gauge = function (cov) {
  return (W, H) => {
    const cx = W / 2, r = Math.min(W / 2 - 18, H - 46), cy = r + 16;
    const A0 = Math.PI, max = 2;
    const ang = v => A0 + (Math.min(v, max) / max) * Math.PI;
    let s = '';
    const segs = [[0, 0.5], [0.5, 1], [1, 1.5], [1.5, 2]];
    segs.forEach(([a, b]) => { s += `<path d="${arcPath(cx, cy, r, ang(a) + 0.02, ang(b) - 0.02)}" stroke="${COL.grid}" stroke-width="14" fill="none" stroke-linecap="butt"/>`; });
    [0, 0.5, 1, 1.5, 2].forEach(v => {
      const a = ang(v), x = cx + (r + 14) * Math.cos(a), y = cy + (r + 14) * Math.sin(a);
      s += T(x, y + 4, v === 2 ? '2×+' : v + '×', `font-size="11" fill="${COL.muted}" text-anchor="middle"`);
    });
    if (cov.state === 'ok') {
      const v = cov.ratio, col = v >= 1 ? COL.ok : v >= 0.8 ? COL.warn : COL.crit;
      s += `<path d="${arcPath(cx, cy, r, A0 + 0.0001, ang(Math.max(v, 0.012)))}" stroke="${col}" stroke-width="14" fill="none"/>`;
      const a = ang(v); s += `<circle cx="${cx + r * Math.cos(a)}" cy="${cy + r * Math.sin(a)}" r="9" fill="#fff" stroke="${COL.ink}" stroke-width="2.5"/>`;
      s += T(cx, cy - 18, A.fmtNum(v, 2) + '×', `font-size="30" font-weight="600" fill="${COL.ink}" text-anchor="middle" letter-spacing="-1"`);
      s += T(cx, cy + 4, v >= 1 ? 'Pipeline suficiente' : v >= 0.8 ? 'Cerca de la meta' : 'Pipeline insuficiente', `font-size="12" fill="${COL.ink2}" text-anchor="middle"`);
    } else if (cov.state === 'cubierta') {
      s += `<path d="${arcPath(cx, cy, r, A0 + 0.0001, 2 * Math.PI - 0.001)}" stroke="${COL.ok}" stroke-width="14" fill="none"/>`;
      s += T(cx, cy - 18, 'Meta cubierta', `font-size="20" font-weight="600" fill="${COL.ink}" text-anchor="middle"`);
      s += T(cx, cy + 4, 'Lo ganado ya alcanza la meta', `font-size="12" fill="${COL.ink2}" text-anchor="middle"`);
    } else {
      s += T(cx, cy - 18, 'N/D', `font-size="30" font-weight="600" fill="${COL.muted}" text-anchor="middle"`);
      s += T(cx, cy + 4, 'Registra la meta del periodo', `font-size="12" fill="${COL.muted}" text-anchor="middle"`);
    }
    return s;
  };
};

/* línea de tendencia con foco amarillo en el periodo actual */
CH.line = function (pts, opt) {
  opt = opt || {};
  return (W, H) => {
    const L = 54, R = 14, Tt = 14, B = 26, w = W - L - R, h = H - Tt - B;
    const vals = pts.map(p => p.v).filter(v => v !== null);
    const max = niceMax(Math.max(...vals, opt.target || 0, 1));
    const x = i => L + (pts.length > 1 ? (i * w) / (pts.length - 1) : w / 2), y = v => Tt + h - (v / max) * h;
    let s = '';
    for (let k = 0; k <= 2; k++) { const v = (max * k) / 2, yy = y(v); s += `<line x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}" stroke="${k ? COL.grid : COL.base}" stroke-width="1"/>` + T(L - 8, yy + 4, A.fmtMoney(v, { short: true }), `font-size="11" fill="${COL.muted}" text-anchor="end"`); }
    if (opt.target) s += `<line x1="${L}" x2="${W - R}" y1="${y(opt.target)}" y2="${y(opt.target)}" stroke="${COL.ink2}" stroke-dasharray="4 4"/>` + T(W - R, y(opt.target) - 6, 'Meta ' + A.fmtMoney(opt.target, { short: true }), `font-size="11" fill="${COL.ink2}" text-anchor="end"`);
    const d = pts.map((p, i) => (p.v === null ? null : `${x(i)},${y(p.v)}`)).filter(Boolean).join(' L');
    if (d) s += `<path d="M${d}" fill="none" stroke="${COL.ink2}" stroke-width="2" stroke-linejoin="round"/>`;
    const every = W < 420 ? 2 : 1;
    pts.forEach((p, i) => {
      if (i % every === 0 || i === pts.length - 1) s += T(x(i), H - 6, p.label, `font-size="11" fill="${p.focus ? COL.ink : COL.muted}" text-anchor="middle" ${p.focus ? 'font-weight="600"' : ''}`);
      if (p.v === null) return;
      s += `<circle cx="${x(i)}" cy="${y(p.v)}" r="${p.focus ? 7 : 4}" fill="${p.focus ? COL.yellow : '#fff'}" stroke="${COL.ink}" stroke-width="2"/>`;
      s += `<circle cx="${x(i)}" cy="${y(p.v)}" r="16" fill="transparent" data-tip="${e(p.label + ': ' + A.fmtMoney(p.v) + (p.n !== undefined ? ' · ' + p.n + ' contrato(s)' : ''))}"/>`;
    });
    const last = pts[pts.length - 1]; if (last && last.v !== null) s += T(x(pts.length - 1) - 10, y(last.v) - 12, A.fmtMoney(last.v, { short: true }), `font-size="12" font-weight="600" fill="${COL.ink}" text-anchor="end"`);
    return s;
  };
};

/* radar hexagonal (AOS) o pentagonal (CX) */
CH.radar = function (axes, opt) {
  opt = opt || {};
  return (W, H) => {
    const n = axes.length, cx = W / 2, cy = H / 2 - 2, r = Math.min(W / 2 - (W < 360 ? 52 : 86), H / 2 - 46);
    const max = opt.max || 5;
    const pt = (i, v) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [cx + r * (v / max) * Math.cos(a), cy + r * (v / max) * Math.sin(a)]; };
    let s = '';
    for (let k = 1; k <= max; k++) s += `<polygon points="${axes.map((_, i) => pt(i, k).join(',')).join(' ')}" fill="none" stroke="${k === max ? COL.base : COL.grid}" stroke-width="1"/>`;
    axes.forEach((ax, i) => {
      const [x, y] = pt(i, max); s += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="${COL.grid}"/>`;
      const [lx, ly] = pt(i, max * 1.18); const anchor = Math.abs(lx - cx) < 8 ? 'middle' : lx > cx ? 'start' : 'end';
      s += T(lx, ly + 4, ax.name, `font-size="11.5" fill="${COL.ink2}" text-anchor="${anchor}"`);
      s += T(lx, ly + 18, ax.v === null || ax.v === undefined ? 'N/D' : A.fmtNum(ax.v, opt.dec || 0) + (opt.unit || ''), `font-size="11.5" font-weight="600" fill="${ax.v === null || ax.v === undefined ? COL.muted : COL.ink}" text-anchor="${anchor}"`);
    });
    if (opt.target) s += `<polygon points="${axes.map((_, i) => pt(i, opt.target).join(',')).join(' ')}" fill="none" stroke="${COL.ink2}" stroke-dasharray="4 4"/>`;
    const known = axes.map((ax, i) => (ax.v === null || ax.v === undefined ? null : pt(i, ax.v)));
    if (known.every(Boolean)) s += `<polygon points="${known.map(p => p.join(',')).join(' ')}" fill="rgba(21,20,18,.10)" stroke="${COL.ink}" stroke-width="2" stroke-linejoin="round"/>`;
    else if (known.filter(Boolean).length >= 2) s += `<polyline points="${known.filter(Boolean).map(p => p.join(',')).join(' ')}" fill="none" stroke="${COL.ink}" stroke-width="2" stroke-dasharray="5 4"/>`;
    known.forEach((p, i) => { if (p) s += `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="${COL.ink}" stroke="#fff" stroke-width="2"/>`; else { const q = pt(i, 0.001); s += `<circle cx="${q[0]}" cy="${q[1]}" r="0"/>`; } });
    return s;
  };
};

/* burbujas: X probabilidad, Y AOS, área ∝ monto; color = salud del seguimiento */
CH.bubble = function (pts, opt) {
  return (W, H) => {
    const L = 44, R = 18, Tt = 14, B = 34, w = W - L - R, h = H - Tt - B;
    const x = p => L + p * w, y = v => Tt + h - (v / 100) * h;
    let s = '';
    [0, 0.35, 0.8, 1].forEach(p => { s += `<line x1="${x(p)}" x2="${x(p)}" y1="${Tt}" y2="${Tt + h}" stroke="${p === 0 ? COL.base : COL.grid}" ${p === 0.35 || p === 0.8 ? 'stroke-dasharray="3 4"' : ''}/>` + T(x(p), H - 14, Math.round(p * 100) + '%', `font-size="11" fill="${COL.muted}" text-anchor="middle"`); });
    [0, 40, 80, 100].forEach(v => { s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${v === 0 ? COL.base : COL.grid}" ${v === 40 || v === 80 ? 'stroke-dasharray="3 4"' : ''}/>` + T(L - 8, y(v) + 4, v, `font-size="11" fill="${COL.muted}" text-anchor="end"`); });
    s += T(W - R, H - 1, 'Probabilidad por etapa →', `font-size="11" fill="${COL.muted}" text-anchor="end"`);
    s += T(L, Tt - 3, 'AOS ↑', `font-size="11" fill="${COL.muted}"`);
    const maxV = Math.max(...pts.map(p => p.value || 0), 1), maxR = Math.max(12, Math.min(34, w / 14));
    const sorted = [...pts].sort((a, b) => (b.value || 0) - (a.value || 0));
    sorted.forEach(p => {
      const rr = Math.max(5, Math.sqrt((p.value || 0) / maxV) * maxR);
      s += `<circle cx="${x(p.x)}" cy="${y(p.y)}" r="${rr}" fill="${p.color}" fill-opacity=".55" stroke="#fff" stroke-width="2" data-tip="${e(p.tip)}" data-open="${e(p.id)}" style="cursor:pointer"/>`;
    });
    const placed = [];
    sorted.slice(0, W < 500 ? 4 : 8).forEach(p => {
      const rr = Math.max(5, Math.sqrt((p.value || 0) / maxV) * maxR), right = x(p.x) < W - 150;
      const lw = p.label.length * 6.4, lx = right ? x(p.x) + rr + 4 : x(p.x) - rr - 4 - lw, ly = y(p.y) + 4;
      if (placed.some(b => lx < b.x + b.w && lx + lw > b.x && Math.abs(ly - b.y) < 14)) return;
      placed.push({ x: lx, y: ly, w: lw });
      s += `<text x="${lx}" y="${ly}" font-size="11.5" fill="${COL.ink}" paint-order="stroke" stroke="#fff" stroke-width="3">${e(p.label)}</text>`;
    });
    return s;
  };
};

/* cascada: ganado + bandas ponderadas vs meta */
CH.waterfall = function (steps) {
  return (W, H) => {
    const L = 58, R = 10, Tt = 18, B = 40, w = W - L - R, h = H - Tt - B;
    const tot = Math.max(...steps.map(s => s.end || 0), ...steps.map(s => s.v || 0), 1);
    const max = niceMax(tot), y = v => Tt + h - (v / max) * h, bw = Math.min(70, (w / steps.length) * 0.62);
    let s = '';
    for (let k = 0; k <= 2; k++) { const v = (max * k) / 2; s += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="${k ? COL.grid : COL.base}"/>` + T(L - 8, y(v) + 4, A.fmtMoney(v, { short: true }), `font-size="11" fill="${COL.muted}" text-anchor="end"`); }
    steps.forEach((st, i) => {
      const cx = L + (w / steps.length) * (i + 0.5), x0 = cx - bw / 2;
      const a = st.start || 0, b = st.end;
      const top = y(Math.max(a, b)), bot = y(Math.min(a, b)), hh = Math.max(1.5, bot - top);
      const fill = st.kind === 'meta' ? 'none' : st.kind === 'gap' ? 'url(#hatch)' : st.kind === 'ganado' ? COL.ink2 : '#B7AE9C';
      s += `<rect x="${x0}" y="${top}" width="${bw}" height="${hh}" rx="4" fill="${fill}" stroke="${st.kind === 'meta' || st.kind === 'gap' ? COL.ink2 : 'none'}" ${st.kind === 'meta' ? 'stroke-dasharray="4 3"' : ''} data-tip="${e(st.name + ': ' + A.fmtMoney(st.v))}"/>`;
      s += T(cx, top - 5, A.fmtMoney(st.v, { short: true }), `font-size="11.5" font-weight="600" fill="${COL.ink}" text-anchor="middle"`);
      const words = st.name.split(' '); const l1 = words.slice(0, 2).join(' '), l2 = words.slice(2).join(' ');
      s += T(cx, H - 22, l1, `font-size="11" fill="${COL.muted}" text-anchor="middle"`); if (l2) s += T(cx, H - 9, l2, `font-size="11" fill="${COL.muted}" text-anchor="middle"`);
    });
    return `<defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="${COL.crit}" stroke-width="2"/></pattern></defs>` + s;
  };
};

/* dona de atribución primaria (≤4 categorías + Otros) */
CH.donut = function (parts, center) {
  return (W, H) => {
    const tot = A.sum(parts.map(p => p.v)); const cx = Math.min(W / 2, H / 2 + 10), cy = H / 2, r = Math.min(H / 2 - 8, W / 2 - 8), r0 = r * 0.62;
    let s = '', a = -Math.PI / 2;
    if (!tot) return T(W / 2, H / 2, 'Sin datos', `font-size="13" fill="${COL.muted}" text-anchor="middle"`);
    parts.forEach(p => {
      const da = (p.v / tot) * 2 * Math.PI; const a1 = a + da - (parts.length > 1 ? 0.02 : 0);
      const big = da > Math.PI ? 1 : 0;
      const P = (rr, aa) => `${(cx + rr * Math.cos(aa)).toFixed(2)} ${(cy + rr * Math.sin(aa)).toFixed(2)}`;
      if (parts.length === 1) s += `<circle cx="${cx}" cy="${cy}" r="${(r + r0) / 2}" fill="none" stroke="${p.color}" stroke-width="${r - r0}" data-tip="${e(p.name)}"/>`;
      else s += `<path d="M${P(r, a)} A${r} ${r} 0 ${big} 1 ${P(r, a1)} L${P(r0, a1)} A${r0} ${r0} 0 ${big} 0 ${P(r0, a)} Z" fill="${p.color}" data-tip="${e(p.name + ': ' + p.v + ' (' + Math.round((100 * p.v) / tot) + '%)')}"/>`;
      a += da;
    });
    s += T(cx, cy + 2, center || String(tot), `font-size="22" font-weight="600" fill="${COL.ink}" text-anchor="middle"`) + T(cx, cy + 20, 'total', `font-size="11" fill="${COL.muted}" text-anchor="middle"`);
    return s;
  };
};

/* anillo de compromisos cumplidos */
CH.ring = function (ok, total) {
  return (W, H) => {
    const cx = W / 2, cy = H / 2, r = Math.min(W, H) / 2 - 10;
    let s = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${COL.grid}" stroke-width="12"/>`;
    if (!total) return s + T(cx, cy + 6, 'N/D', `font-size="20" font-weight="600" fill="${COL.muted}" text-anchor="middle"`);
    const f = ok / total;
    if (f > 0) s += f >= 1 ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${COL.ok}" stroke-width="12"/>` : `<path d="${arcPath(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + f * 2 * Math.PI)}" fill="none" stroke="${COL.ok}" stroke-width="12" stroke-linecap="round"/>`;
    return s + T(cx, cy + 2, Math.round(f * 100) + '%', `font-size="22" font-weight="600" fill="${COL.ink}" text-anchor="middle"`) + T(cx, cy + 20, `${ok} de ${total}`, `font-size="11" fill="${COL.muted}" text-anchor="middle"`);
  };
};

/* Pareto sin segundo eje: barras por conteo + % acumulado como texto */
CH.pareto = function (rows) {
  return (W, H) => {
    if (!rows.length) return T(W / 2, H / 2, 'Sin pérdidas registradas en el periodo', `font-size="13" fill="${COL.muted}" text-anchor="middle"`);
    const L = 30, R = 8, Tt = 26, B = 44, w = W - L - R, h = H - Tt - B, max = Math.max(...rows.map(r => r.n));
    const bw = Math.min(64, (w / rows.length) * 0.6), y = v => Tt + h - (v / max) * h;
    let s = `<line x1="${L}" x2="${W - R}" y1="${Tt + h}" y2="${Tt + h}" stroke="${COL.base}"/>`;
    rows.forEach((r, i) => {
      const cx = L + (w / rows.length) * (i + 0.5);
      s += `<rect x="${cx - bw / 2}" y="${y(r.n)}" width="${bw}" height="${Tt + h - y(r.n)}" rx="4" fill="${i === 0 ? COL.ink2 : '#B7AE9C'}" data-tip="${e(r.reason + ': ' + r.n + ' · ' + A.fmtMoney(r.value) + (r.unknownValue ? ' (' + r.unknownValue + ' sin monto)' : ''))}"/>`;
      s += T(cx, y(r.n) - 6, `${r.n} · ${Math.round(r.cum * 100)}% acum.`, `font-size="11" fill="${COL.ink}" text-anchor="middle"`);
      const lab = r.reason.length > 16 && W < 700 ? r.reason.slice(0, 15) + '…' : r.reason;
      s += T(cx, H - 26, lab, `font-size="11" fill="${COL.muted}" text-anchor="middle"`);
      s += T(cx, H - 12, A.fmtMoney(r.value, { short: true }), `font-size="11" fill="${COL.muted}" text-anchor="middle"`);
    });
    return s;
  };
};

/* barras HTML (distribuciones, embudos) */
CH.bars = function (rows, opt) {
  opt = opt || {};
  const max = Math.max(...rows.map(r => r.v || 0), opt.max || 0, 1);
  if (!rows.length) return '<div class="empty small">Sin datos</div>';
  return `<div class="bars">${rows.map(r => `<div class="bar" ${r.tip ? `data-tip="${e(r.tip)}"` : ''}><span class="nowrap" title="${e(r.name)}" style="overflow:hidden;text-overflow:ellipsis">${e(r.name)}</span><span class="tr"><i class="${r.sel ? 'sel' : ''}" style="width:${Math.max(r.v ? 1.5 : 0, (100 * (r.v || 0)) / max)}%;${r.color ? 'background:' + r.color : ''}"></i></span><span class="v">${e(r.label !== undefined ? r.label : r.v)}</span></div>`).join('')}</div>`;
};
CH.seq = f => { const st = ['#F4F1EA', '#cce3fd', '#9dc8f7', '#519ced', '#2370cd', '#0e3d7e']; if (!f || f <= 0) return st[0]; return st[Math.min(5, 1 + Math.floor(f * 4.999))]; };
CH.likert = function (dist) {
  const tot = A.sum(dist); if (!tot) return '<span class="nd small">N/D</span>';
  const cols = ['#B42318', '#F2A6A0', '#D8D2C6', '#84b9f3', '#1b64be'];
  return `<div class="likert" role="img" aria-label="Distribución 1 a 5">${dist.map((n, i) => (n ? `<i style="width:${(100 * n) / tot}%;background:${cols[i]}" data-tip="${i + 1}: ${n} respuesta(s)"></i>` : '')).join('')}</div>`;
};

/* tooltip único */
CH.initTip = function () {
  const tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip);
  document.addEventListener('pointerover', ev => { const t = ev.target.closest && ev.target.closest('[data-tip]'); if (!t) return; tip.textContent = t.getAttribute('data-tip'); tip.classList.add('on'); });
  document.addEventListener('pointermove', ev => { if (!tip.classList.contains('on')) return; const x = Math.min(ev.clientX + 14, innerWidth - tip.offsetWidth - 8); tip.style.left = x + 'px'; tip.style.top = ev.clientY + 16 + 'px'; });
  document.addEventListener('pointerout', ev => { const t = ev.target.closest && ev.target.closest('[data-tip]'); if (t) tip.classList.remove('on'); });
};
})();
