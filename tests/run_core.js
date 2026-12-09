const fs = require('fs'), vm = require('vm'), path = require('path');
const dir = path.join(__dirname, '..', 'src');
for (const f of ['00_util.js','01_config.js','02_calc.js','03_store.js','03b_minuta.js','03c_cx_invite.js','03d_perf.js','04_demo.js','05_import.js', '05b_xlsx.js','15_fin.js','16b_proposal.js','20_alerts.js','19_tests.js']) vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f });
globalThis.A.runTests().then(r => { let bad = 0; for (const x of r) { console.log((x.ok ? 'OK  ' : 'FAIL') + ' ' + x.name + (x.ok ? '' : '\n      → ' + x.err)); if (!x.ok) bad++; } console.log(`\n${r.length - bad}/${r.length} pruebas aprobadas`); process.exit(bad ? 1 : 0); });
