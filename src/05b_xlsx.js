/* Arewá OS · lector mínimo de Excel (.xlsx) sin librerías: descomprime el ZIP y lee las hojas.
   Devuelve { sheets: [{ name, rows: [[celda…]] }] }. Celdas: número, texto, error (#VALUE!) o fecha 'AAAA-MM-DD'.
   Funciona en el navegador (DecompressionStream) y en Node (zlib) para las pruebas. */
(function () {
const A = globalThis.A;
const X = (A.xlsx = {});

const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;

async function inflateRaw(bytes) {
  if (typeof DecompressionStream !== 'undefined') {
    const ds = new DecompressionStream('deflate-raw');
    const out = new Response(new Blob([bytes]).stream().pipeThrough(ds));
    return new Uint8Array(await out.arrayBuffer());
  }
  if (typeof require === 'function') return new Uint8Array(require('zlib').inflateRawSync(bytes));
  throw new Error('Este navegador no puede leer archivos .xlsx; exporta la pestaña como CSV.');
}

/* entradas del ZIP por nombre (solo las que se piden) */
X.unzip = async function (buf, want) {
  const b = new Uint8Array(buf);
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 66000); i--) if (u32(b, i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('El archivo no es un .xlsx válido.');
  const count = u16(b, eocd + 10); let p = u32(b, eocd + 16);
  const out = {};
  for (let n = 0; n < count; n++) {
    if (u32(b, p) !== 0x02014b50) break;
    const method = u16(b, p + 10), csize = u32(b, p + 20), nlen = u16(b, p + 28), xlen = u16(b, p + 30), clen = u16(b, p + 32), off = u32(b, p + 42);
    const name = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + xlen + clen;
    if (want && !want(name)) continue;
    const lnl = u16(b, off + 26), lxl = u16(b, off + 28);
    const data = b.subarray(off + 30 + lnl + lxl, off + 30 + lnl + lxl + csize);
    const raw = method === 0 ? data : method === 8 ? await inflateRaw(data) : null;
    if (raw) out[name] = new TextDecoder('utf-8').decode(raw);
  }
  return out;
};

const ent = s => s.replace(/&(lt|gt|quot|apos|amp|#\d+|#x[0-9a-f]+);/gi, (m, k) => ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' })[k.toLowerCase()] ?? (k[1] === 'x' || k[1] === 'X' ? String.fromCodePoint(parseInt(k.slice(2), 16)) : String.fromCodePoint(+k.slice(1))));
const attr = (tag, n) => { const m = tag.match(new RegExp('\\s' + n + '="([^"]*)"')); return m ? ent(m[1]) : null; };
const texts = xml => { let s = ''; const re = /<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t\s*\/>/g; let m; while ((m = re.exec(xml))) s += m[1] ? ent(m[1]) : ''; return s; };
const colIdx = ref => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
const BUILTIN_DATE = new Set([14, 15, 16, 17, 22, 27, 30, 36, 45, 46, 47, 50, 57]);
const isDateFmt = code => !!code && /[dmy]/i.test(code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, '')) && !/^[#0.,\s$%-]+$/.test(code);
X.serialToDate = s => { const ms = Math.round((s - 25569) * 864e5); const d = new Date(ms); return isNaN(d) ? null : d.toISOString().slice(0, 10); };

X.read = async function (buf) {
  const files = await X.unzip(buf, n => /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|styles\.xml|worksheets\/[^/]+\.xml)$/.test(n));
  const wb = files['xl/workbook.xml']; if (!wb) throw new Error('El archivo no trae libro de Excel.');
  const rels = {}; for (const m of (files['xl/_rels/workbook.xml.rels'] || '').matchAll(/<Relationship\b[^>]*>/g)) rels[attr(m[0], 'Id')] = attr(m[0], 'Target');
  const shared = []; for (const m of (files['xl/sharedStrings.xml'] || '').matchAll(/<si>([\s\S]*?)<\/si>/g)) shared.push(texts(m[1]));
  const st = files['xl/styles.xml'] || '';
  const fmts = {}; for (const m of st.matchAll(/<numFmt\b[^>]*>/g)) fmts[+attr(m[0], 'numFmtId')] = attr(m[0], 'formatCode');
  const xfs = []; const cx = st.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/);
  if (cx) for (const m of cx[1].matchAll(/<xf\b[^>]*>/g)) { const id = +attr(m[0], 'numFmtId') || 0; xfs.push(BUILTIN_DATE.has(id) || isDateFmt(fmts[id])); }
  const sheets = [];
  for (const m of wb.matchAll(/<sheet\b[^>]*>/g)) {
    const name = attr(m[0], 'name'), rid = attr(m[0], 'r:id'), state = attr(m[0], 'state');
    let target = rels[rid] || ''; target = target.replace(/^\/?xl\//, '').replace(/^\//, '');
    const xml = files['xl/' + target]; if (!xml) continue;
    const rows = [];
    for (const rm of xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
      const r = +attr('<row' + rm[1] + '>', 'r') - 1; const row = [];
      for (const cm of rm[2].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const tag = '<c' + cm[1] + '>', body = cm[2] || '';
        const ref = attr(tag, 'r'), t = attr(tag, 't'), s = +attr(tag, 's') || 0;
        const vm = body.match(/<v>([\s\S]*?)<\/v>/); const v = vm ? ent(vm[1]) : null;
        let val = null;
        if (t === 's') val = v === null ? null : shared[+v] ?? null;
        else if (t === 'inlineStr') val = texts(body);
        else if (t === 'str' || t === 'e') val = v;
        else if (t === 'b') val = v === '1';
        else if (v !== null) { const num = +v; val = isFinite(num) ? (xfs[s] ? X.serialToDate(num) : num) : v; }
        if (val === '' || val === null) continue;
        row[ref ? colIdx(ref) : row.length] = val;
      }
      if (row.length) { for (let i = 0; i < row.length; i++) if (row[i] === undefined) row[i] = ''; rows[r] = row; }
    }
    for (let i = 0; i < rows.length; i++) if (!rows[i]) rows[i] = [];
    sheets.push({ name, hidden: state === 'hidden' || state === 'veryHidden', rows });
  }
  return { sheets };
};
})();
