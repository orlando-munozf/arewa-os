/* Arewá CRM · utilidades puras (sin DOM) */
const A = (globalThis.A = globalThis.A || {});

A.clock = {
  fixed: null,
  now() { return this.fixed ? new Date(this.fixed) : new Date(); },
};
A.TZ = 'America/Chihuahua';
A.TZ_OFFSET_H = -6; // Chihuahua (sin horario de verano desde 2022)

A.uid = function (prefix) {
  let s = '';
  if (globalThis.crypto && crypto.randomUUID) s = crypto.randomUUID();
  else s = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); });
  return prefix ? prefix + '-' + s : s;
};

/* ---------- fechas (fechas de negocio = 'YYYY-MM-DD' en hora de Chihuahua) ---------- */
A.pad = n => String(n).padStart(2, '0');
A.localParts = function (d) {
  const ms = (d instanceof Date ? d.getTime() : new Date(d).getTime()) + A.TZ_OFFSET_H * 3600e3;
  const x = new Date(ms);
  return { y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate(), h: x.getUTCHours(), mi: x.getUTCMinutes(), dow: x.getUTCDay(), ms };
};
A.today = function () { const p = A.localParts(A.clock.now()); return `${p.y}-${A.pad(p.m)}-${A.pad(p.d)}`; };
A.nowISO = () => A.clock.now().toISOString();
A.isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
A.dToMs = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
A.msToD = ms => { const x = new Date(ms); return `${x.getUTCFullYear()}-${A.pad(x.getUTCMonth() + 1)}-${A.pad(x.getUTCDate())}`; };
A.addDays = (s, n) => A.msToD(A.dToMs(s) + n * 864e5);
A.diffDays = (a, b) => Math.round((A.dToMs(a) - A.dToMs(b)) / 864e5); // a - b
A.isoToLocalDate = iso => { if (!iso) return null; const p = A.localParts(iso); return `${p.y}-${A.pad(p.m)}-${A.pad(p.d)}`; };
A.monthKey = s => s.slice(0, 7);
A.monthStart = s => s.slice(0, 8) + '01';
A.monthEnd = s => { const y = +s.slice(0, 4), m = +s.slice(5, 7); return A.msToD(Date.UTC(y, m, 0)); };
A.addMonths = (s, n) => { const y = +s.slice(0, 4), m = +s.slice(5, 7) - 1 + n; const d = new Date(Date.UTC(y, m, 1)); return A.msToD(d.getTime()); };
A.quarterStart = s => { const m = +s.slice(5, 7); const q = Math.floor((m - 1) / 3) * 3 + 1; return `${s.slice(0, 4)}-${A.pad(q)}-01`; };
A.quarterEnd = s => A.monthEnd(A.addMonths(A.quarterStart(s), 2));
A.inRange = (d, a, b) => !!d && d >= a && d <= b;
A.addBizDays = function (s, n, days) {
  days = days || [1, 2, 3, 4, 5];
  let cur = s, k = 0;
  while (k < n) { cur = A.addDays(cur, 1); const dow = new Date(A.dToMs(cur)).getUTCDay(); if (days.includes(dow)) k++; }
  return cur;
};
/* horas hábiles entre dos timestamps ISO (configurable) */
A.bizHoursBetween = function (isoA, isoB, bh) {
  bh = bh || { start: 9, end: 18, days: [1, 2, 3, 4, 5] };
  let a = new Date(isoA).getTime() + A.TZ_OFFSET_H * 3600e3;
  const b = new Date(isoB).getTime() + A.TZ_OFFSET_H * 3600e3;
  if (!(b > a)) return 0;
  let total = 0, guard = 0;
  while (a < b && guard++ < 4000) {
    const d = new Date(a);
    const day0 = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
    const ws = day0 + bh.start * 3600e3, we = day0 + bh.end * 3600e3;
    if (bh.days.includes(d.getUTCDay())) {
      const s = Math.max(a, ws), e = Math.min(b, we);
      if (e > s) total += e - s;
    }
    a = day0 + 864e5;
  }
  return total / 3600e3;
};

/* ---------- formato ---------- */
A.fmtMoney = function (v, opts) {
  if (v === null || v === undefined || isNaN(v)) return 'N/D';
  const abs = Math.abs(v);
  if (opts && opts.short && abs >= 1e6) return (v < 0 ? '−' : '') + '$' + (abs / 1e6).toFixed(abs >= 1e7 ? 1 : 2).replace(/\.0+$/, '') + ' M';
  if (opts && opts.short && abs >= 1e4) return (v < 0 ? '−' : '') + '$' + Math.round(abs / 1e3) + ' mil';
  if (opts && opts.cents) return (v < 0 ? '−' : '') + '$' + abs.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (v < 0 ? '−' : '') + '$' + abs.toLocaleString('es-MX', { maximumFractionDigits: 0 });
};
A.fmtPct = (v, d = 0) => (v === null || v === undefined || !isFinite(v)) ? 'N/D' : (v * 100).toFixed(d) + '%';
A.fmtNum = (v, d = 0) => (v === null || v === undefined || !isFinite(v)) ? 'N/D' : Number(v).toLocaleString('es-MX', { maximumFractionDigits: d, minimumFractionDigits: d });
A.MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
A.MESES_L = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
A.DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
A.fmtDate = function (s, opt) {
  if (!s) return '—';
  if (!A.isDate(s)) s = A.isoToLocalDate(s);
  const y = +s.slice(0, 4), m = +s.slice(5, 7), d = +s.slice(8, 10);
  if (opt === 'long') return `${A.DIAS[new Date(A.dToMs(s)).getUTCDay()]} ${d} de ${A.MESES_L[m - 1]} de ${y}`;
  const t = A.today();
  return `${d} ${A.MESES[m - 1]}` + (s.slice(0, 4) !== t.slice(0, 4) ? ` ${y}` : '');
};
A.fmtRel = function (s) {
  if (!s) return '—';
  const n = A.diffDays(s, A.today());
  if (n === 0) return 'hoy';
  if (n === 1) return 'mañana';
  if (n === -1) return 'ayer';
  if (n > 0) return `en ${n} días`;
  return `hace ${-n} días`;
};
A.fmtDateTime = function (iso) {
  if (!iso) return '—';
  const p = A.localParts(iso);
  return `${A.fmtDate(`${p.y}-${A.pad(p.m)}-${A.pad(p.d)}`)} ${A.pad(p.h)}:${A.pad(p.mi)}`;
};
A.monthLabel = k => `${A.MESES[+k.slice(5, 7) - 1]} ${k.slice(2, 4)}`;

/* ---------- texto ---------- */
A.esc = function (v) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
};
A.strip = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
A.LEGAL = /\b(s\s*a\s*p\s*i|s\s*a\s*b|s\s*de\s*r\s*l|s\s*a|s\s*c|a\s*c|de\s*c\s*v|c\s*v|sas|inc|llc|ltd|cia|compania|grupo)\b/g;
A.normName = function (s) {
  return A.strip(s).toLowerCase().replace(/[.,;:()'"´`&\/\\-]/g, ' ').replace(A.LEGAL, ' ').replace(/\s+/g, ' ').trim();
};
A.normEmail = s => (s ? String(s).trim().toLowerCase() : '');
A.normPhone = s => { const d = String(s || '').replace(/\D/g, ''); return d.length >= 10 ? d.slice(-10) : d; };
A.lev = function (a, b) {
  if (a === b) return 0; if (!a.length) return b.length; if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
};
A.similarity = function (x, y) {
  const a = A.normName(x), b = A.normName(y);
  if (!a || !b) return 0;
  if (a === b) return 1;
  const ta = new Set(a.split(' ')), tb = new Set(b.split(' '));
  const inter = [...ta].filter(t => tb.has(t)).length;
  const jac = inter / new Set([...ta, ...tb]).size;
  const levR = 1 - A.lev(a, b) / Math.max(a.length, b.length);
  return Math.max(jac, levR);
};
A.hash = function (str) { // FNV-1a 32 bits ×2 → 16 hex
  let h1 = 0x811c9dc5, h2 = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 ^= c; h1 = Math.imul(h1, 16777619) >>> 0;
    h2 ^= c; h2 = Math.imul(h2, 2246822507) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
};
A.median = function (arr) {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
A.mean = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
A.sum = arr => arr.reduce((a, b) => a + (b || 0), 0);
A.groupBy = (arr, fn) => arr.reduce((m, x) => { const k = fn(x); (m[k] = m[k] || []).push(x); return m; }, {});
A.clone = o => JSON.parse(JSON.stringify(o));
A.num = v => {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return isFinite(v) ? v : null;
  const s = String(v).replace(/[$\s]/g, '').replace(/,/g, '');
  const n = parseFloat(s);
  return isFinite(n) ? n : null;
};

/* ---------- CSV ---------- */
A.parseCSV = function (text) {
  text = String(text || '').replace(/^﻿/, '');
  const first = text.split(/\r?\n/)[0] || '';
  const cands = [',', ';', '\t'];
  const delim = cands.map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => String(x).trim() !== ''));
};
A.toCSV = function (rows, cols) {
  const e = v => {
    if (v === null || v === undefined) return '';
    let s = typeof v === 'object' ? JSON.stringify(v) : String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s; // evita fórmulas al abrir en hojas de cálculo
    return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return [cols.map(e).join(','), ...rows.map(r => cols.map(c => e(r[c])).join(','))].join('\n');
};
/* fechas de origen dd/mm/aaaa, aaaa-mm-dd o dd-mm-aaaa → 'YYYY-MM-DD' | null (nunca se inventa) */
A.parseLooseDate = function (s) {
  if (!s) return null;
  s = String(s).trim();
  let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return `${m[1]}-${A.pad(m[2])}-${A.pad(m[3])}`;
  if ((m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/))) {
    const y = m[3].length === 2 ? '20' + m[3] : m[3];
    const d = +m[1], mo = +m[2];
    if (mo > 12 || d > 31) return null;
    return `${y}-${A.pad(mo)}-${A.pad(d)}`;
  }
  return null;
};
