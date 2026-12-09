/* Arewá OS · build
   node build.js           → index.html (versión web: os.arewamx.com, con inicio de sesión y base Supabase)
   node build.js artifact  → dist/artifact.html (versión para artifact de Claude, sin Supabase)
   Requiere: npm install (jspdf y @supabase/supabase-js quedan incrustados en el HTML). */
const fs = require('fs'), path = require('path');
const target = process.argv[2] === 'artifact' ? 'artifact' : 'web';

/* Base de datos de la versión web. La llave publicable es pública por diseño: sin sesión no da acceso a nada;
   las reglas de acceso (RLS + verificación en dos pasos) viven en la base. */
const SUPA = { url: 'https://vsijxjztkxnnyobkguya.supabase.co', key: 'sb_publishable_Yd-xsTO7xppMoyhGgpu8kw_TC20iXfK' };

const src = path.join(__dirname, 'src');
const order = ['assets_logo_dark.js', '00_util.js', '01_config.js', '02_calc.js', '03_store.js', '03b_minuta.js', '03c_cx_invite.js', '03d_perf.js', '04_demo.js', '05_import.js', '05b_xlsx.js', '06_charts.js', '07_ui.js', '07b_filters.js', '08_shell.js', '09_forms.js', '09b_qualify.js', '10_home.js', '11_leads_pipeline.js', '13_opp.js', '13b_minuta_ui.js', '13c_cx_invite_ui.js', '16b_proposal.js', '14_agenda_prior_accounts.js', '15_fin.js', '16_finance.js', '17_intel.js', '17b_perf_ui.js', '18_settings.js', '20_alerts.js', '21_auth.js', '19_tests.js', '99_boot.js'];
const css = fs.readFileSync(path.join(src, 'styles.css'), 'utf8');
const js = order.map(f => `/* ===== ${f} ===== */\n` + fs.readFileSync(path.join(src, f), 'utf8')).join('\n');
const nm = p => fs.readFileSync(path.join(__dirname, 'node_modules', p), 'utf8');
const vendors = [nm('jspdf/dist/jspdf.umd.min.js')];
if (target === 'web') vendors.push(nm('@supabase/supabase-js/dist/umd/supabase.js'));
for (const v of [js, ...vendors]) if (v.includes('</script')) throw new Error('Un script contiene </script');

const host = new URL(SUPA.url).host;
const csp = [
  "default-src 'none'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com", "img-src 'self' data: blob:", `connect-src 'self' https://${host} wss://${host}`,
  "manifest-src 'self'", "base-uri 'none'", "form-action 'none'", "object-src 'none'",
].join('; ');
const webHead = target === 'web' ? `
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="strict-origin-when-cross-origin">
<meta name="theme-color" content="#111110">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Arewá OS">
<meta name="apple-mobile-web-app-status-bar-style" content="black">
<link rel="apple-touch-icon" href="assets/icon-180.png">
<link rel="icon" href="assets/icon-180.png">
<link rel="manifest" href="manifest.webmanifest">` : '';

const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Arewá OS</title>
<meta name="description" content="Arewá OS: ventas por evidencia y finanzas de Arewá.">${webHead}
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Instrument+Serif:ital@0;1&display=swap">
<style>
${css}
</style>
</head>
<body>
<div id="app"><div style="display:grid;place-items:center;min-height:100vh;font:15px/1.5 Poppins,system-ui,sans-serif;color:#5E5A52">Cargando Arewá OS…</div></div>
<noscript>Arewá OS necesita JavaScript.</noscript>
${vendors.map(v => `<script>\n${v}\n</script>`).join('\n')}
${target === 'web' ? `<script>globalThis.AREWA_SUPA = ${JSON.stringify(SUPA)};</script>` : ''}
<script>
${js}
</script>
</body>
</html>
`;
const out = target === 'web' ? path.join(__dirname, 'index.html') : path.join(__dirname, 'dist', 'artifact.html');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(path.relative(__dirname, out), (html.length / 1024).toFixed(1) + ' KB');
/* página pública de la encuesta de experiencia (sin sesión; solo llama a cx_invite_info y cx_submit) */
if (target === 'web') {
  const logo = fs.readFileSync(path.join(src, 'assets_logo_dark.js'), 'utf8').match(/data:image\/png;base64,([A-Za-z0-9+/=]+)/);
  if (logo) fs.writeFileSync(path.join(__dirname, 'assets', 'logo-dark.png'), Buffer.from(logo[1], 'base64'));
  const page = fs.readFileSync(path.join(src, 'encuesta.html'), 'utf8').replace(/__SUPA_URL__/g, SUPA.url).replace(/__SUPA_KEY__/g, SUPA.key).replace(/__SUPA_HOST__/g, host);
  fs.mkdirSync(path.join(__dirname, 'encuesta'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, 'encuesta', 'index.html'), page);
  const page2 = fs.readFileSync(path.join(src, 'evaluacion.html'), 'utf8').replace(/__SUPA_URL__/g, SUPA.url).replace(/__SUPA_KEY__/g, SUPA.key).replace(/__SUPA_HOST__/g, host);
  fs.mkdirSync(path.join(__dirname, 'evaluacion'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, 'evaluacion', 'index.html'), page2);
  console.log('encuesta/index.html', (page.length / 1024).toFixed(1) + ' KB');
}
