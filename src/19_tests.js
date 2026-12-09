/* Arewá CRM · pruebas automáticas (se corren en Ajustes › Pruebas y en Node) */
(function () {
const A = globalThis.A;
const T = (A.TESTS = []);
const t = (name, fn) => T.push({ name, fn });
const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error((m || 'Esperado') + `: ${JSON.stringify(b)} · obtenido: ${JSON.stringify(a)}`); };
const ok = (c, m) => { if (!c) throw new Error(m || 'Condición falsa'); };
const near = (a, b, e, m) => { if (a === null || Math.abs(a - b) > (e || 0.01)) throw new Error((m || 'Valor') + `: esperado ${b}, obtenido ${a}`); };

A.withTestStore = function (fn) {
  const prev = A.S, prevClock = A.clock.fixed;
  const S = new A.Store(new A.MemoryAdapter(), 'prueba'); S.ready = true;
  A.S = S; A.clock.fixed = '2027-02-10T18:00:00Z';
  try { return fn(S); } finally { A.S = prev; A.clock.fixed = prevClock; }
};
const W = A.DEFAULT_CONFIG.aosWeights;
const sc = arr => Object.fromEntries(A.AOS_FACTORS.map((f, i) => [f.k, { v: arr[i], ev: arr[i] === null ? null : 'ev' }]));
const mkAcc = (S, name) => A.ops.saveAccount({ name: name || 'Cuenta prueba' });
const mkOpp = (S, extra) => {
  const a = mkAcc(S);
  return A.ops.createOpp(Object.assign({ account_id: a.id, need: 'Necesidad prueba', name: 'Opp prueba' }, extra), true).opp;
};

t('AOS completo [5,5,4,2,4,3] = 77 y categoría B', () => {
  const r = A.calc.aos(sc([5, 5, 4, 2, 4, 3]), W);
  near(r.score, 77, 1e-9); eq(r.category, 'B'); eq(r.complete, true); eq(r.coverage, 1);
});
t('AOS parcial: encaje 5 y necesidad 3 → 77.14 provisional, cobertura 35%, sin categoría', () => {
  const r = A.calc.aos(sc([5, 3, null, null, null, null]), W);
  near(r.score, 77.142857, 1e-4); near(r.coverage, 0.35, 1e-9); eq(r.category, null); eq(r.complete, false);
});
t('AOS: desconocido (null) no es cero', () => {
  const a = A.calc.aos(sc([5, 0, null, null, null, null]), W), b = A.calc.aos(sc([5, null, null, null, null, null]), W);
  near(a.score, 42.857, 1e-3); near(b.score, 100, 1e-9); ok(a.coverage !== b.coverage);
});
t('AOS: puntuar sin evidencia se rechaza', () => A.withTestStore(S => {
  const o = mkOpp(S);
  const r = A.ops.saveAOS(o.id, { fit: { v: 4, ev: '' } });
  eq(r.ok, false);
}));
t('Lead: se convierte una sola vez, con cuenta, contacto y origen', () => A.withTestStore(S => {
  const l = A.ops.createLead({ company: 'Empresa X', contact_name: 'Ana Pérez', email: 'ana@x.mx', channel: 'Meta Ads', campaign_id: 'c1' }).lead;
  const r1 = A.ops.convertLead(l.id, { account_name: 'Empresa X', need: 'Vendedores sin método', sales_motion: 'consultiva', aos: sc([4, 4, null, null, null, null]) });
  eq(r1.ok, true);
  const r2 = A.ops.convertLead(l.id, { account_name: 'Empresa X', need: 'Otra cosa' });
  eq(r2.already, true); eq(r2.opp.id, r1.opp.id);
  eq(S.all('opportunities').length, 1, 'Oportunidades'); eq(S.all('accounts').length, 1, 'Cuentas'); eq(S.all('contacts').length, 1, 'Contactos');
  const o = S.all('opportunities')[0];
  eq(o.acquisition_channel, 'Meta Ads'); eq(o.source_lead_id, l.id); eq(o.sales_motion, 'consultiva');
  eq(S.get('leads', l.id).status, 'convertido');
}));
t('Lead sin necesidad no se convierte en oportunidad', () => A.withTestStore(S => {
  const l = A.ops.createLead({ company: 'Y', channel: 'Referido' }).lead;
  eq(A.ops.convertLead(l.id, { account_name: 'Y', need: '' }).ok, false);
}));
t('Persistencia local: guardar, recargar y recuperar', async () => {
  const mem = {}; const ls = { getItem: k => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); } };
  const ad = new A.LocalAdapter('prueba-persistencia', null, ls); const S1 = new A.Store(ad, 'p'); await S1.load();
  S1.put('accounts', { id: 'acc-1', name: 'Persistida SA' }); ad.flush(S1);
  const S2 = new A.Store(new A.LocalAdapter('prueba-persistencia', null, ls), 'p'); await S2.load();
  eq(S2.get('accounts', 'acc-1').name, 'Persistida SA');
  S2.patch('accounts', 'acc-1', { name: 'Editada SA' }); S2.adapter.flush(S2);
  const S3 = new A.Store(new A.LocalAdapter('prueba-persistencia', null, ls), 'p'); await S3.load();
  eq(S3.get('accounts', 'acc-1').name, 'Editada SA');
  clearTimeout(S1.adapter.t); clearTimeout(S2.adapter.t);
});
t('Base del artifact: escribe un documento por registro y lee por colección', async () => {
  const docs = {}; const subs = [];
  const db = { collection: p => ({ onSnapshot: (next) => { const fire = () => next({ docs: Object.entries(docs).filter(([k]) => k.startsWith(p + '/') && k.split('/').length === p.split('/').length + 1).map(([k, v]) => ({ id: k.split('/').pop(), exists: true, data: () => v })), metadata: { fromCache: false } }); subs.push(fire); fire(); return () => {}; } }), doc: p => ({ set: async b => { docs[p] = b; subs.forEach(f => f()); }, delete: async () => { delete docs[p]; subs.forEach(f => f()); } }) };
  const S = new A.Store(new A.ArtifactDbAdapter(db, 'crm/prueba'), 'p'); await S.load();
  S.put('accounts', { id: 'a1', name: 'Uno' });
  await new Promise(r => setTimeout(r, 20));
  ok(docs['crm/prueba/accounts/a1'] && docs['crm/prueba/accounts/a1'].name === 'Uno', 'Documento escrito');
  const S2 = new A.Store(new A.ArtifactDbAdapter(db, 'crm/prueba'), 'p'); await S2.load();
  eq(S2.get('accounts', 'a1').name, 'Uno');
  clearTimeout(S.auditTimer);
});
t('Etapas: avanzar exige evidencia; desde calificada, siguiente paso y cierre', () => A.withTestStore(S => {
  const o = mkOpp(S); A.ops.saveAOS(o.id, sc([4, 4, 3, 3, 3, 3]));
  eq(A.ops.moveStage(o.id, { to: 's02', at: A.today(), evidence: '' }).ok, false);
  const r = A.ops.moveStage(o.id, { to: 's02', at: A.today(), evidence: 'Acepta explorar' });
  eq(r.ok, false, 'Sin siguiente paso debe fallar');
  const r2 = A.ops.moveStage(o.id, { to: 's02', at: A.today(), evidence: 'Acepta explorar', next_step: 'Discovery', next_step_due: A.addDays(A.today(), 3), next_step_owner: 'Orlando', close_unknown: true });
  eq(r2.ok, true);
  ok(S.all('tasks').some(x => /fecha probable/i.test(x.title)), 'Cierre desconocido crea tarea de validación');
}));
t('Etapas: salto justificado registra omitidas; retroceso exige motivo; historial completo', () => A.withTestStore(S => {
  const o = mkOpp(S, { next_step: 'x', next_step_due: '2027-02-12', next_step_owner: 'O', expected_close: '2027-03-01' }); A.ops.saveAOS(o.id, sc([4, 4, 3, 3, 3, 3]));
  eq(A.ops.moveStage(o.id, { to: 's04', at: A.today(), evidence: 'Validó todo en una llamada' }).ok, false, 'Salto sin motivo');
  eq(A.ops.moveStage(o.id, { to: 's04', at: A.today(), evidence: 'Validó todo en una llamada', reason: 'Venta puntual' }).ok, true);
  const h = S.all('stage_history').find(x => x.to_stage === 's04'); eq(h.skipped, ['s02', 's03']); eq(h.kind, 'salto');
  eq(A.ops.moveStage(o.id, { to: 's03', at: A.today() }).ok, false, 'Retroceso sin motivo');
  eq(A.ops.moveStage(o.id, { to: 's03', at: A.today(), reason: 'Faltó validar impacto' }).ok, true);
  eq(S.all('stage_history').filter(x => x.opportunity_id === o.id).length, 3);
  eq(A.ops.moveStage(o.id, { to: 's04', at: '2099-01-01', evidence: 'x' }).ok, false, 'Fecha futura');
}));
t('Cierre comprometido exige aceptación explícita; sí verbal no es ganado', () => A.withTestStore(S => {
  const o = mkOpp(S, { stage: 's06', next_step: 'x', next_step_due: '2027-02-12', next_step_owner: 'O', expected_close: '2027-03-01' });
  eq(A.ops.moveStage(o.id, { to: 's07', at: A.today(), evidence: 'Dijo que sí' }).ok, false);
  eq(A.ops.win(o.id, { at: A.today(), acceptance_doc: '', value_net: 10000, no_proposal_reason: 'x' }).ok, false);
}));
t('Ciclo largo: espera de 30 días sin alertas prematuras; VFS no se degrada', () => A.withTestStore(S => {
  const o = mkOpp(S, { stage: 's04', next_step: 'Llamar', next_step_due: '2027-02-11', next_step_owner: 'O', expected_close: '2027-04-01', value_net: 50000 });
  A.ops.setWait(o.id, { until: A.addDays(A.today(), 30), reason: 'Pidió esperar 30 días' });
  const M = S.model();
  eq(M.ov[o.id].health.k, 'espera');
  ok(!A.calc.alerts(M).some(a => a.id === o.id && /vencido|estancada/i.test(a.t)), 'Sin alertas de contacto');
  eq(M.ov[o.id].vfs.state, 'espera');
  ok(M.ov[o.id].vfs.milestones.includes('Espera respetada'));
  eq(A.calc.prob(S.get('opportunities', o.id), S.cfg), 0.5, 'VFS no altera probabilidad');
  A.ops.addTask({ opportunity_id: o.id, title: 'Enviar caso', owner_side: 'arewa', due: A.addDays(A.today(), -1) });
  ok(S.model().ov[o.id].ownOverdue.length === 1, 'Compromisos propios se preservan en espera');
}));
t('VFS: sin datos N/D; un seguimiento duplicado no lo incrementa', () => A.withTestStore(S => {
  const o = mkOpp(S, { stage: 's03', next_step: 'x', next_step_due: '2027-02-12', next_step_owner: 'O', expected_close: '2027-03-01' });
  eq(S.model().ov[o.id].vfs.state, 'nd');
  A.ops.addActivity({ opportunity_id: o.id, date: A.today(), category: 'valor', value_type: 'consultivo', channel: 'Correo', summary: 'Resumen de hallazgos', result: 'pendiente', relevance: 'explicita' });
  A.ops.addActivity({ opportunity_id: o.id, date: A.today(), category: 'valor', value_type: 'consultivo', channel: 'Correo', summary: 'Resumen de hallazgos', result: null, relevance: 'plausible' });
  const v1 = A.calc.vfs(S.get('opportunities', o.id), S.model().actsByOpp[o.id].slice(0, 1), [], S.cfg, A.today());
  const v2 = S.model().ov[o.id].vfs;
  eq(v2.n, 1, 'Actividades únicas'); near(v2.score, v1.score, 1e-9, 'VFS igual con duplicado');
  A.ops.addActivity({ opportunity_id: o.id, date: A.today(), category: 'valor', value_type: 'consultivo', channel: 'WhatsApp', summary: 'Resumen de hallazgos', result: 'pendiente', relevance: 'explicita' });
  near(S.model().ov[o.id].vfs.score, v1.score, 1e-9, 'Mismo contenido por otro canal no suma');
}));
t('Propuestas versionadas; ganado idempotente con un solo contrato; perdido con motivo', () => A.withTestStore(S => {
  const o = mkOpp(S, { stage: 's06', next_step: 'x', next_step_due: '2027-02-12', next_step_owner: 'O', expected_close: '2027-03-01', value_net: 90000 });
  const p1 = A.ops.saveProposal({ opportunity_id: o.id, status: 'presentada', scope: 'v1', value_net: 80000 }).p;
  const p2 = A.ops.saveProposal({ opportunity_id: o.id, status: 'presentada', scope: 'v2', value_net: 90000 }).p;
  eq([p1.version, p2.version], [1, 2]); near(p2.iva, 14400);
  const w1 = A.ops.win(o.id, { at: A.today(), acceptance_doc: 'OC 123', value_net: 90000, proposal_id: p2.id });
  const w2 = A.ops.win(o.id, { at: A.today(), acceptance_doc: 'OC 123', value_net: 90000, proposal_id: p2.id });
  eq(w1.ok && w2.ok, true); eq(w2.already, true); eq(S.all('contracts').length, 1, 'Contratos');
  eq(S.get('proposals', p1.id).status, 'reemplazada'); eq(S.get('proposals', p2.id).status, 'aceptada');
  ok(A.ops.handoffMarkdown(w1.contract).includes('Handoff'));
  const o2 = mkOpp(S);
  eq(A.ops.lose(o2.id, { at: A.today(), reason: '' }).ok, false);
  eq(A.ops.lose(o2.id, { at: A.today(), reason: 'Precio', learning: 'x', invite_cx: true }).ok, true);
  eq(S.model().opps.filter(A.calc.isOpen).length, 0, 'Perdida no cuenta como activa');
}));
t('Alianza: forecast y ventas usan la parte atribuible, no el total', () => A.withTestStore(S => {
  mkOpp(S, { stage: 's05', sales_motion: 'alianza', partner_name: 'Socio', value_total: 160000, value_net: 90000, expected_close: '2027-02-20', next_step: 'x', next_step_due: '2027-02-12', next_step_owner: 'O' });
  const pl = A.calc.pipeline(S.model().opps, S.cfg);
  eq(pl.total, 90000); near(pl.weighted, 58500);
}));
t('Meta Ads: canal independiente de la modalidad; CPL y ROAS; N/D sin gasto', () => A.withTestStore(S => {
  const l = A.ops.createLead({ company: 'Z', contact_name: 'Z', channel: 'Meta Ads', entered_at: '2027-02-02T17:00:00Z', valid: true }).lead;
  A.ops.convertLead(l.id, { account_name: 'Z', need: 'Ventas', sales_motion: 'transaccional', aos: sc([3, 3, null, null, null, null]) });
  const o = S.all('opportunities')[0];
  eq(o.sales_motion, 'transaccional'); eq(o.acquisition_channel, 'Meta Ads');
  let m = A.calc.metaAds(S.model(), '2027-02-01', '2027-02-28');
  eq(m.cpl, null, 'Sin gasto CPL = N/D'); eq(m.roas, null);
  S.put('ad_spend', { period_start: '2027-02-01', period_end: '2027-02-28', amount: 2800 });
  A.ops.win(o.id, { at: '2027-02-09', acceptance_doc: 'OC', value_net: 28000, no_proposal_reason: 'Venta puntual por WhatsApp' });
  m = A.calc.metaAds(S.model(), '2027-02-01', '2027-02-28');
  near(m.cpl, 2800); near(m.roas, 10); near(m.cac, 2800); eq(m.won, 1);
}));
t('Forecast: excluye pausadas, montos y fechas desconocidos; meta cubierta y meta ausente', () => A.withTestStore(S => {
  const base = { next_step: 'x', next_step_due: '2027-02-12', next_step_owner: 'O' };
  mkOpp(S, Object.assign({ stage: 's05', value_net: 100000, expected_close: '2027-02-20' }, base));
  mkOpp(S, Object.assign({ stage: 's05', value_net: null, expected_close: '2027-02-20' }, base));
  mkOpp(S, Object.assign({ stage: 's05', value_net: 50000, expected_close: null }, base));
  mkOpp(S, Object.assign({ stage: 's05', value_net: 70000, expected_close: '2027-02-21', status: 'pausada' }, base));
  const f = A.calc.forecast(S.model().opps, S.cfg, A.today());
  near(f.cum.c30, 65000); eq(f.excluded.length, 2);
  let c = A.calc.coverage(S.model().opps, S.model().contracts, [], S.cfg, '2027-02-01', '2027-02-28');
  eq(c.state, 'nd');
  S.put('targets', { period: '2027-02', target_net: 100000 });
  c = A.calc.coverage(S.model().opps, S.model().contracts, S.model().targets, S.cfg, '2027-02-01', '2027-02-28');
  eq(c.state, 'ok'); near(c.ratio, 0.65);
  S.put('contracts', { opportunity_id: 'x', value_net: 120000, contracted_at: '2027-02-05' });
  c = A.calc.coverage(S.model().opps, S.model().contracts, S.model().targets, S.cfg, '2027-02-01', '2027-02-28');
  eq(c.state, 'cubierta');
  const sim = A.calc.forecast(S.model().opps, S.cfg, A.today(), { valuePct: 10 });
  near(sim.cum.c30, 71500); eq(S.model().opps.find(o => o.value_net === 100000).value_net, 100000, 'Simular no muta registros');
}));
t('Pronóstico por mes: este mes, 2 y 6 siguientes; vencidas, estancadas y por línea', () => A.withTestStore(S => {
  const base = { next_step: 'x', next_step_due: '2027-02-12', next_step_owner: 'O' };
  mkOpp(S, Object.assign({ stage: 's05', value_net: 100000, expected_close: '2027-02-20' }, base));
  mkOpp(S, Object.assign({ stage: 's06', value_net: 50000, expected_close: '2027-03-15', line: 'core' }, base));
  mkOpp(S, Object.assign({ stage: 's05', value_net: 40000, expected_close: '2027-07-10' }, base));
  mkOpp(S, Object.assign({ stage: 's05', value_net: 30000, expected_close: '2027-01-15', opened_at: '2026-11-01' }, base));
  mkOpp(S, Object.assign({ stage: 's05', value_net: null, expected_close: '2027-02-25' }, base));
  S.put('contracts', { opportunity_id: 'x', value_net: 20000, contracted_at: '2027-02-03', line: 'core' });
  S.put('targets', { period: '2027-02', target_net: 100000 });
  const fc = A.calc.forecastMonths(S.model(), A.today());
  eq(fc.W.map(x => x.name).join(' | '), 'Febrero | Mar–Abr | Mar–Ago');
  near(fc.W[0].w, 65000); near(fc.W[0].won, 20000); near(fc.W[0].gap, 15000);
  near(fc.W[1].w, 40000); near(fc.W[2].w, 66000); eq(fc.W[1].target, null, 'Sin meta registrada: N/D, no cero');
  near(fc.W[1].byLine.core, 40000); near(fc.W[0].wonByLine.core, 20000);
  eq(fc.excluded.length, 1); eq(fc.overdue.length, 1); eq(fc.overdue[0].counted, false, 'Cierre de un mes pasado no entra');
  ok(fc.stalled.some(x => x.o.value_net === 30000), 'Más de 30 días en la etapa = estancada');
}));
t('Cuentas históricas: fuera de los selectores; una oportunidad nueva la reactiva', () => A.withTestStore(S => {
  const h = A.ops.saveAccount({ name: 'Garasnacks', historic: true }), v = A.ops.saveAccount({ name: 'Delmatic' });
  const live = A.liveAccounts(S.model().accounts).map(a => a.id);
  ok(!live.includes(h.id) && live.includes(v.id)); ok(A.liveAccounts(S.model().accounts, h.id).some(a => a.id === h.id), 'La ya elegida se conserva');
  ok(A.calc.matchAccounts('Garasnacks', S.model().accounts)[0].historic);
}));
const MINUTA_EJ = `# Minuta de descubrimiento
formato: minuta-v1
fecha: 2027-02-08
cuenta: Grupo Ejemplo
oportunidad: Liderazgo de supervisores
linea: Arewá corporativo
necesidad: Mandos sin habilidades de liderazgo
dolor: "Mis supervisores saben operar pero no saben dirigir gente"

## S · Situación
quien: 20 supervisores de planta en 3 turnos
desde: Desde la reestructura de marzo

## P · Problema
que: Entregas de turno sin acuerdos y conflictos entre supervisores
intentos: Un curso en línea que nadie terminó
detonantes: Nuevos mandos, Rotación, Algo inventado
detonante_principal: Nuevos mandos

## I · Implicación
costo: Retrabajos en 1 de cada 5 turnos
impactos: Retrasos operativos, Rotación de personal

## N · Necesidad y beneficio
cambio: Que cada supervisor cierre su turno con acuerdos escritos
éxito: Entregas de turno con acuerdos en el 90% de los turnos
resultados: Líderes con rutina de dirección

## Comité
decide: Dirección general con RH
- Laura Méndez | Directora de RH | roles: promotor, evaluador | postura: a favor | laura@ejemplo.mx
- Jorge Ríos | Director general | roles: comprador económico, autorizador | postura: N/D

## Inversión y tiempo
inversion: Presupuesto de capacitación del primer trimestre
monto_neto: $85,000
cierre_probable: 2027-03-15

## Siguiente paso
paso: Revisión de propuesta con dirección
fecha: 2027-02-20
acordado: sí

## Solución (borrador)
tipo: a medida
programa: Proyecto a medida
territorios: Liderazgo, Comunicación
etapas: Diagnóstico, Aplicación
formatos: Taller, Coaching
modelo: Puntual
alcance: 4 talleres para 20 supervisores
promesa: Acuerdos escritos en el 90% de las entregas de turno

## AOS
encaje: 4 | Planta industrial con mandos nuevos, nuestro cliente ideal
necesidad: 4 | RH lo reconoce y lo nombró sin que se lo sugiriéramos
impacto: 3 | Retrabajos en 1 de cada 5 turnos, sin costo en pesos
compromiso: N/D
viabilidad: 3
prioridad: 4 | Quieren arrancar antes de abril
`;
t('Minuta: lee el formato, avisa lo que no reconoce y aplica solo lo elegido', () => A.withTestStore(S => {
  const p = A.minuta.parse(MINUTA_EJ);
  ok(p.ok, p.errors.join('; ')); eq(p.date, '2027-02-08'); eq(p.need, 'Mandos sin habilidades de liderazgo');
  eq(p.disc.quien, '20 supervisores de planta en 3 turnos'); eq(p.disc.exito, 'Entregas de turno con acuerdos en el 90% de los turnos'); eq(p.disc.decide, 'Dirección general con RH');
  eq(p.triggers.join(','), 'Nuevos mandos,Rotación'); ok(p.warnings.some(w => /Algo inventado/.test(w)), 'Avisa lo que no está en catálogo');
  eq(p.value_net, 85000); eq(p.expected_close, '2027-03-15'); eq(p.next.due, '2027-02-20'); ok(p.next.agreed);
  eq(p.sol.kind, 'a_medida'); eq(p.sol.formats.join(','), 'Taller,Coaching'); eq(p.people.length, 2);
  eq(p.people[0].roles.join(','), 'promotor,evaluador'); eq(p.people[0].stance, 'a_favor'); eq(p.people[0].email, 'laura@ejemplo.mx'); eq(p.people[1].roles.join(','), 'comprador,autorizador');
  eq(Object.keys(p.aos).sort().join(','), 'fit,impact,need,timing', 'Sin evidencia no se puntúa');
  ok(!A.minuta.parse('hola: mundo').ok, 'Sin formato no se importa');
  const o = mkOpp(S, { stage: 's03', value_net: null, expected_close: null });
  const rows = A.minuta.plan(o, p, S.model());
  ok(rows.some(r => r.k === 'disc.que') && rows.some(r => r.k === 'person:1') && rows.some(r => r.k === 'aos.fit'));
  const keys = rows.map(r => r.k).filter(k => k !== 'value_net');
  const r = A.ops.applyMinuta(o.id, p, keys);
  ok(r.ok); const o2 = S.get('opportunities', o.id);
  eq(o2.discovery.costo, 'Retrabajos en 1 de cada 5 turnos'); eq(o2.problem, 'Mis supervisores saben operar pero no saben dirigir gente');
  eq(o2.value_net, null, 'Lo que se desmarca no se aplica'); eq(o2.expected_close, '2027-03-15'); eq(o2.next_step_due, '2027-02-20');
  eq(o2.solution.scope, '4 talleres para 20 supervisores'); eq(o2.impact, 'Retrasos operativos, Rotación de personal');
  const links = S.all('opp_contacts').filter(l => l.opportunity_id === o.id);
  ok(links.some(l => (l.roles || []).includes('comprador')), 'Comité con roles');
  eq(r.gaps.sort().join(','), 'commitment,viability', 'Pregunta solo lo que faltó');
  ok(S.all('activities').some(a => a.opportunity_id === o.id && a.source === 'minuta'), 'Registra la sesión');
  const again = A.ops.applyMinuta(o.id, p, A.minuta.plan(S.get('opportunities', o.id), p, S.model()).map(x => x.k).filter(k => k.startsWith('person')));
  eq(S.all('opp_contacts').filter(l => l.opportunity_id === o.id).length, links.length, 'Reimportar no duplica el comité'); ok(again.ok);
}));
t('Encuesta con link: un código por contacto, enviar, recordar y recibir la respuesta', () => A.withTestStore(S => {
  const o = mkOpp(S, { stage: 'won' });
  const c = A.ops.saveContact({ name: 'Laura Méndez', account_id: o.account_id, phone: '614 000 0000' });
  S.put('cx_feedback', { opportunity_id: o.id, moment: 'cierre_ganado', invited_at: '2027-02-01' });
  const r = A.ops.cxInvite(o.id, c.id); ok(r.ok);
  ok(/^[A-HJ-NP-Z2-9]{8}$/.test(r.invite.code), 'Código válido para la base'); eq(r.invite.first_name, 'Laura'); eq(r.invite.expires_at, '2027-03-12');
  eq(A.ops.cxInvite(o.id, c.id).invite.id, r.invite.id, 'No duplica la invitación viva');
  ok(/Hola Laura/.test(A.cxMessage(r.invite, S.cfg)) && A.cxMessage(r.invite, S.cfg).includes('/encuesta/?c=' + r.invite.code));
  A.ops.cxSent(r.invite.id, 'wa');
  eq(S.all('cx_feedback').filter(f => f.opportunity_id === o.id).length, 1, 'Adopta la invitación que dejó Cerrar ganada');
  eq(A.cxInviteState(S.get('cx_invites', r.invite.id), '2027-02-10'), 'enviada');
  S.patch('cx_invites', r.invite.id, { sent_at: '2027-02-03' });
  ok(A.calc.alerts(S.model()).some(a => a.t === 'Recordar encuesta'), 'Recordar a los 5 días');
  A.ops.cxSent(r.invite.id, 'wa'); ok(!A.calc.alerts(S.model()).some(a => a.t === 'Recordar encuesta'), 'Un solo recordatorio');
  const g = A.ops.cxIngest([{ code: r.invite.code, used_at: '2027-02-09T18:00:00Z', response: { understood: 5, pertinent: 2, clear: 4, csat: 4, comment: 'Faltó claridad en precios', hack: 9 } }]);
  eq(g.done.length, 1); eq(g.low.length, 1);
  const fb = S.all('cx_feedback').find(f => f.invite_id === r.invite.id);
  eq(fb.pertinent, 2); eq(fb.easy, null, 'Sin respuesta = N/D'); eq(fb.responded_at, '2027-02-09'); eq(fb.comment, 'Faltó claridad en precios'); eq(fb.contact_id, c.id);
  ok(A.calc.alerts(S.model()).some(a => a.t === 'Respuesta baja en la encuesta'), 'Avisa la calificación baja');
  A.ops.cxReviewed(fb.id, 'Llamé y aclaramos'); ok(!A.calc.alerts(S.model()).some(a => a.t === 'Respuesta baja en la encuesta'));
  eq(A.ops.cxIngest([{ code: r.invite.code, response: { understood: 1 } }]).low.length, 0, 'Una respuesta por código');
}));
t('Performance: AIS con alcance, cobertura, KPI hacia la meta y alertas', () => A.withTestStore(S => {
  const o = mkOpp(S, { stage: 'won', solution: { formats: ['Taller'] } });
  S.put('contracts', { id: 'ct-p1', opportunity_id: o.id, account_id: o.account_id, value_net: 10000, contracted_at: '2027-02-01', concept: 'Taller de liderazgo' });
  eq(A.calc.perf(S.model(), 'ct-p1').state, 'sin_plan');
  const pl = A.ops.perfPlan('ct-p1', { participants: 10 }); ok(pl.ok);
  eq(JSON.stringify(pl.plan.scope), JSON.stringify({ exp: true, learn: true, transfer: false, results: false }), 'Taller: experiencia y aprendizaje');
  eq(A.calc.perf(S.model(), 'ct-p1').state, 'pendiente');
  const g = A.ops.perfGroupLink('ct-p1'); ok(/^[A-HJ-NP-Z2-9]{8}$/.test(g.plan.group_code)); eq(A.ops.perfGroupLink('ct-p1').plan.group_code, g.plan.group_code, 'Un link por proyecto');
  const ing = A.ops.perfIngest([
    { id: 1, code: g.plan.group_code, kind: 'grupo', created_at: '2027-02-05T10:00:00Z', payload: { utility: 5, facilitation: 5, pace: 5, recommend: 5, developed: 2, apply: 2, before: 2, after: 3, valuable: 'Las dinámicas' } },
    { id: 2, code: g.plan.group_code, kind: 'grupo', created_at: '2027-02-05T11:00:00Z', payload: { utility: 5, facilitation: 4, pace: 5, recommend: 5, developed: 3, apply: 3, before: 1, after: 4 } },
    { id: 3, code: 'NOEXISTE', kind: 'grupo', payload: { utility: 1 } }]);
  eq(ing.done.join(','), '1,2'); eq(A.ops.perfIngest([{ id: 1, code: g.plan.group_code, kind: 'grupo', payload: { utility: 1 } }]).done.join(','), '1', 'No duplica');
  let P = A.calc.perf(S.model(), 'ct-p1');
  near(P.lv.exp.v, 96.875); near(P.lv.learn.v, 37.5); near(P.lv.learn.gain, 2); eq(P.responses, 2);
  near(P.ais, (96.875 * 10 + 37.5 * 20) / 30); eq(P.state, 'completo'); near(P.coverage, 1); near(P.reach, 0.3);
  ok(P.flags.some(f => f.k === 'exp_hi_learn_lo'), 'Alta satisfacción con bajo aprendizaje');
  A.ops.perfPlan('ct-p1', { scope: { transfer: true, results: true } });
  P = A.calc.perf(S.model(), 'ct-p1'); eq(P.state, 'provisional'); near(P.coverage, 0.3);
  ok(!A.ops.perfKpi('ct-p1', { name: 'Conversión', dir: 'up', baseline: 20, target: 15 }).ok, 'Meta incoherente con la dirección');
  const k1 = A.ops.perfKpi('ct-p1', { name: 'Conversión', unit: '%', dir: 'up', baseline: 20, target: 30 }).kpi;
  const k2 = A.ops.perfKpi('ct-p1', { name: 'Quejas', dir: 'down', baseline: 40, target: 20 }).kpi;
  A.ops.perfMeasure(k1.id, { value: 25, at: '2027-03-01' }); A.ops.perfMeasure(k2.id, { value: 50, at: '2027-03-01' });
  const ld = A.ops.perfLeader('ct-p1', A.ops.saveContact({ name: 'Marta Ruiz', account_id: o.account_id }).id).leader; eq(ld.first_name, 'Marta');
  A.ops.perfIngest([{ id: 9, code: ld.code, kind: 'lider', created_at: '2027-03-10T09:00:00Z', payload: { applies: 2, changes: 2, direction: 3, comment: 'Les cuesta', measures: [{ kpi_id: k2.id, value: 30 }, { kpi_id: 'otro', value: 1 }] } }]);
  P = A.calc.perf(S.model(), 'ct-p1');
  near(P.lv.results.kpis.find(x => x.k.id === k1.id).p, 0.5); near(P.lv.results.kpis.find(x => x.k.id === k2.id).p, 0.5, 'Bajar también es avance cuando la meta es bajar');
  near(P.lv.results.v, 50); near(P.lv.transfer.v, 25); eq(P.state, 'completo');
  near(P.ais, (96.875 * 10 + 37.5 * 20 + 25 * 30 + 50 * 40) / 100);
  eq(S.all('perf_measures').filter(m => m.source === 'lider').length, 1, 'Ignora KPI ajeno');
  ok(!A.ops.perfObserve('ct-p1', { applies: 9 }).ok);
  eq(JSON.stringify(A.perfScopeFor(['Conferencia'])), JSON.stringify({ exp: true, learn: false, transfer: false, results: false }));
}));
t('CX: sin respuestas N/D; índice = (media−1)/4×100', () => {
  const r0 = A.calc.cx([{ invited_at: '2027-01-01' }]);
  eq(r0.index, null); eq(r0.n, 0); eq(r0.responseRate, 0);
  const r = A.calc.cx([{ invited_at: 'x', understood: 5, pertinent: 5, clear: 5, easy: 5, trust: 5, csat: 5 }, { invited_at: 'x', understood: 3, pertinent: 3, clear: 3, easy: 3, trust: 3, csat: 3 }]);
  near(r.index, 75); near(r.csat, 0.5); near(r.ces, 4); eq(r.n, 2);
});
t('Jr. no recibe coaching ni consulting autónomo', () => A.withTestStore(S => {
  const o = mkOpp(S);
  eq(A.ops.saveProposal({ opportunity_id: o.id, status: 'borrador', hours: [{ activity: 'Coaching individual', profile: 'jr', hours: 3 }] }).ok, false);
}));
t('9-box: límites inclusivos y AOS incompleto fuera de la matriz', () => A.withTestStore(S => {
  const a = mkOpp(S, { stage: 's07', next_step: 'x', next_step_due: '2027-02-12', next_step_owner: 'O' });
  A.ops.saveAOS(a.id, Object.fromEntries(A.AOS_FACTORS.map(f => [f.k, { v: 4, ev: 'e' }])));
  const b = mkOpp(S, { stage: 's05' });
  A.ops.saveAOS(b.id, { fit: { v: 5, ev: 'e' } });
  const nb = A.calc.nineBox(S.model());
  eq(nb.cells['alto|alta'].opps.length, 1, 'AOS 80 y prob 95% → alto/alta');
  eq(nb.incomplete.length, 1);
}));
t('Horas hábiles: viernes 17:00 → lunes 10:00 = 2 h', () => {
  near(A.bizHoursBetween('2027-02-12T23:00:00Z', '2027-02-15T16:00:00Z'), 2, 1e-9);
});
t('Importación: duplicados, datos incompletos, reimportación sin duplicar y reversión', () => A.withTestStore(S => {
  const csv = 'Empresa,Nombre,Producto,Email,Teléfono,Valor Estimado,Calificación,Mes,Última Actividad,Etapa,Status,Último contacto,Fecha Próximo Paso,Notas,Responsable\n' +
    'Agencia Uno,Ana Ruiz,FOX Training,ana@uno.mx,6145550001,"$80,000",Alta,Marzo,Llamada,Calificado,Fluyendo,10/01/2027,20/02/2027,nota,Orlando\n' +
    'Agencia Uno,Ana Ruiz,FOX Training,ana@uno.mx,6145550001,"$80,000",Alta,Marzo,Llamada,Calificado,Fluyendo,10/01/2027,20/02/2027,nota,Orlando\n' +
    'Tienda Dos,,CORE Workshop,,,,Media,,,Cerrado Perdido,,,,,\n' +
    'Sin Etapa SA,Luis,,,,,,,,,,,,,\n';
  const st = A.imp.stage(csv, 'crm.csv', null, S, { sourceName: 'Finanzas Arewá · CRM' });
  eq(st.profile, 'crm_finanzas'); eq(st.rows.length, 4);
  ok(st.rows[1].dupOfRow === 2 && st.rows[1].action === 'revisar', 'Fila idéntica no se fusiona sin aprobación');
  eq(st.rows[0].stage, 's02'); eq(st.rows[2].stage, 'lost'); eq(st.rows[3].action, 'revisar');
  const r = A.imp.commit(st, {}, S);
  eq(r.report.importados, 2); eq(r.report.pendientes, 2);
  const o = S.all('opportunities').find(x => x.stage === 's02');
  eq(o.value_net, null, 'Valor histórico no entra al forecast sin confirmar'); eq(o.legacy_amount, 80000); eq(o.legacy_rating, 'Alta'); eq(o.cohort, 'transition');
  ok(!S.all('score_assessments').length, 'Calificación Alta/Media/Baja no se convierte en AOS');
  const nOpp = S.all('opportunities').length, nAcc = S.all('accounts').length;
  const st2 = A.imp.stage(csv, 'crm.csv', null, S, { sourceName: 'Finanzas Arewá · CRM' });
  A.imp.commit(st2, {}, S);
  eq(S.all('opportunities').length, nOpp, 'Reimportar no duplica oportunidades'); eq(S.all('accounts').length, nAcc, 'Ni cuentas');
  const rb = A.imp.rollback(r.batch.id, S);
  ok(rb.removed > 0); eq(S.all('opportunities').length, 0);
}));
t('Una factura no es una venta: ventas = contratos por fecha de contratación', () => A.withTestStore(S => {
  S.put('contracts', { id: 'ct-a', opportunity_id: 'a', value_net: 50000, contracted_at: '2027-02-03' });
  S.put('invoices', { id: 'inv-x', contract_id: 'ct-a', subtotal: 50000, total: 58000, issued_at: '2027-02-05', status: 'vigente' });
  eq(A.calc.wonInPeriod(S.model().contracts, '2027-02-01', '2027-02-28').value, 50000);
}));
t('Expansión: nueva oportunidad ligada a la cuenta y contrato anterior sin duplicar valor', () => A.withTestStore(S => {
  const o = mkOpp(S, { stage: 's06', next_step: 'x', next_step_due: '2027-02-12', next_step_owner: 'O', expected_close: '2027-03-01' });
  const w = A.ops.win(o.id, { at: A.today(), acceptance_doc: 'Contrato', value_net: 100000, no_proposal_reason: 'prueba' });
  const e = A.ops.createOpp({ account_id: o.account_id, need: 'Nueva necesidad', sales_motion: 'expansion', previous_contract_id: w.contract.id, value_net: 40000 }, true).opp;
  eq(e.account_type, 'existente'); eq(A.calc.pipeline(S.model().opps, S.cfg).total, 40000);
}));
t('Datos DEMO separados y modelo completo sin errores', () => {
  const D = A.makeDemo('2027-02-10');
  ok(Object.values(D.opportunities).every(o => o.demo), 'Todo marcado DEMO');
  const M = A.buildModel(D, A.mergeConfig(D.config.main), '2027-02-10');
  ok(M.opps.length >= 14); ok(A.calc.moves(M).length <= 3);
  A.calc.alerts(M); A.calc.nineBox(M); A.calc.conversion(M.opps, M.hist, '2026-01-01', '2027-12-31'); A.calc.cx(M.cxfb);
});

/* ---------- Finanzas ---------- */
const CFDI_I = (uuid, sub, iva, ret, tot, metodo, fecha, rfc) => `<?xml version="1.0" encoding="UTF-8"?><cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" Version="4.0" Serie="A" Folio="120" Fecha="${fecha || '2027-02-05'}T10:00:00" SubTotal="${sub}" Moneda="MXN" Total="${tot}" TipoDeComprobante="I" MetodoPago="${metodo}" FormaPago="${metodo === 'PUE' ? '03' : '99'}"><cfdi:Emisor Rfc="MUFO800101AAA" Nombre="ORLANDO MUÑOZ" RegimenFiscal="626"/><cfdi:Receptor Rfc="${rfc || 'CPR010101AB1'}" Nombre="CLIENTE PRUEBA &amp; ASOCIADOS" UsoCFDI="G03"/><cfdi:Conceptos><cfdi:Concepto Importe="${sub}"><cfdi:Impuestos><cfdi:Traslados><cfdi:Traslado Base="${sub}" Importe="${iva}"/></cfdi:Traslados></cfdi:Impuestos></cfdi:Concepto></cfdi:Conceptos><cfdi:Impuestos TotalImpuestosTrasladados="${iva}"${ret ? ` TotalImpuestosRetenidos="${ret}"` : ''}/><cfdi:Complemento><tfd:TimbreFiscalDigital xmlns:tfd="http://www.sat.gob.mx/TimbreFiscalDigital" UUID="${uuid}" FechaTimbrado="${fecha || '2027-02-05'}T10:01:00"/></cfdi:Complemento></cfdi:Comprobante>`;
const CFDI_P = (uuid, docUuid, monto, fecha) => `<cfdi:Comprobante xmlns:cfdi="http://www.sat.gob.mx/cfd/4" Version="4.0" Fecha="${fecha}T12:00:00" SubTotal="0" Moneda="XXX" Total="0" TipoDeComprobante="P"><cfdi:Emisor Rfc="MUFO800101AAA"/><cfdi:Receptor Rfc="CPR010101AB1"/><cfdi:Complemento><pago20:Pagos xmlns:pago20="http://www.sat.gob.mx/Pagos20" Version="2.0"><pago20:Pago FechaPago="${fecha}T09:00:00" FormaDePagoP="03" MonedaP="MXN" Monto="${monto}"><pago20:DoctoRelacionado IdDocumento="${docUuid.toLowerCase()}" NumParcialidad="1" ImpSaldoAnt="${monto}" ImpPagado="${monto}" ImpSaldoInsoluto="0"/></pago20:Pago></pago20:Pagos><tfd:TimbreFiscalDigital xmlns:tfd="x" UUID="${uuid}"/></cfdi:Complemento></cfdi:Comprobante>`;
const U1 = 'AAAAAAAA-1111-4000-8000-000000000001', U2 = 'BBBBBBBB-2222-4000-8000-000000000002';
const mkSale = (S, extra) => { const o = mkOpp(S, { stage: 's06', next_step: 'x', next_step_due: '2027-02-12', next_step_owner: 'O', expected_close: '2027-03-01' }); const w = A.ops.win(o.id, Object.assign({ at: '2027-02-01', acceptance_doc: 'Contrato firmado', value_net: 100000, no_proposal_reason: 'prueba' }, extra)); return w.contract; };

t('CFDI 4.0 de ingreso: lee UUID, subtotal, IVA, retenciones, total, PUE y receptor', () => {
  const c = A.fin.parseCFDI(CFDI_I(U1, 100000, 16000, 1250, 114750, 'PUE'));
  ok(c.ok); eq(c.kind, 'I'); eq(c.uuid, U1); eq(c.subtotal, 100000); eq(c.iva, 16000); eq(c.retenciones, 1250); eq(c.total, 114750); eq(c.metodo, 'PUE'); eq(c.receptor.rfc, 'CPR010101AB1'); eq(c.receptor.nombre, 'CLIENTE PRUEBA & ASOCIADOS'); eq(c.fecha, '2027-02-05');
  eq(A.fin.parseCFDI('<html></html>').ok, false, 'Un archivo que no es CFDI se rechaza');
});
t('Complemento de pago: lee fecha, monto y factura relacionada', () => {
  const c = A.fin.parseCFDI(CFDI_P(U2, U1, 58000, '2027-02-20'));
  eq(c.kind, 'P'); eq(c.pagos.length, 1); eq(c.pagos[0].fecha, '2027-02-20'); eq(c.pagos[0].docs[0].uuid, U1); eq(c.pagos[0].docs[0].pagado, 58000);
});
t('Semáforo: gris sin facturar → ámbar por cobrar → rojo vencida → verde solo al cobrar', () => A.withTestStore(S => {
  const ct = mkSale(S, { credit_days: 5 });
  const st = () => A.fin.model(S.model()).sales.find(x => x.ct.id === ct.id).st;
  eq(st().k, 'sin_facturar'); ok(st().unbilledAlert, 'Más de 7 días sin facturar alerta');
  const r = A.ops.addInvoice(A.fin.parseCFDI(CFDI_I(U1, 100000, 16000, 0, 116000, 'PPD', '2027-02-08')), { contract_id: ct.id });
  ok(r.ok, (r.errors || []).join()); eq(st().k, 'por_cobrar', 'Facturado no es verde');
  A.clock.fixed = '2027-02-20T18:00:00Z'; eq(st().k, 'vencida', 'Pasados los días de crédito se pone rojo');
  const p = A.ops.applyComplement(A.fin.parseCFDI(CFDI_P(U2, U1, 116000, '2027-02-19'))); ok(p.ok); eq(p.applied.length, 1);
  eq(st().k, 'cobrada'); eq(st().balance, 0);
  eq(A.ops.applyComplement(A.fin.parseCFDI(CFDI_P(U2, U1, 116000, '2027-02-19'))).dup, 1, 'Subir el mismo complemento no duplica el cobro');
}));
t('Puntos E/F/C: sin fechas, sin facturar con alerta, vencido con días y salida de Vigentes', () => A.withTestStore(S => {
  const ct = mkSale(S, { credit_days: 5 });
  const dots = () => { const fin = A.fin.model(S.model()); return A.fin.saleDots(fin, fin.sales.find(x => x.ct.id === ct.id), A.today()); };
  let d = dots();
  eq([d.e.k, d.f.k, d.c.k, d.vigente], ['nd', 'bad', 'todo', true], 'Sin fechas, 9 días sin facturar, nada cobrado');
  A.ops.saveBilling(ct.id, { start_date: '2027-02-01', end_date: '2027-03-31' });
  ok(A.ops.addInvoice(A.fin.parseCFDI(CFDI_I(U1, 50000, 8000, 0, 58000, 'PPD', '2027-02-08')), { contract_id: ct.id }).ok);
  d = dots(); eq([d.e.k, d.f.k, d.c.k], ['part', 'part', 'todo'], 'Mitad facturada y proyecto en curso');
  A.clock.fixed = '2027-02-20T18:00:00Z'; d = dots();
  eq(d.c.k, 'bad'); eq(d.c.days, 7, 'Vencida desde el 13 de febrero');
  A.ops.addInvoice(A.fin.parseCFDI(CFDI_I(U2, 50000, 8000, 0, 58000, 'PUE', '2027-02-20')), { contract_id: ct.id, paid: true, paid_at: '2027-02-20' });
  A.ops.addPayment({ contract_id: ct.id, invoice_id: 'inv-' + U1, amount: 58000, date: '2027-02-20' });
  d = dots(); eq([d.f.k, d.c.k, d.vigente], ['ok', 'ok', true], 'Facturado y cobrado, pero sin terminar de entregar sigue vigente');
  A.clock.fixed = '2027-04-02T18:00:00Z'; d = dots();
  eq([d.e.k, d.vigente], ['ok', false], 'Entregado, facturado y cobrado sale de Vigentes');
}));
t('Puntos E/F/C: venta sin factura no pide factura', () => A.withTestStore(S => {
  const ct = mkSale(S, { value_net: 20000 });
  A.ops.saveBilling(ct.id, { billing: 'efectivo', start_date: '2027-02-01', end_date: '2027-02-05' });
  A.ops.addPayment({ contract_id: ct.id, amount: 5000, date: '2027-02-09' });
  const fin = A.fin.model(S.model()), d = A.fin.saleDots(fin, fin.sales[0], A.today());
  eq([d.e.k, d.f.k, d.c.k, d.vigente], ['ok', 'na', 'part', true]);
}));
const mkHist = (S, acc, net, date, total) => {
  const ct = S.put('contracts', { account_id: acc.id, value_net: net, contracted_at: date, historic: true, product_label: 'Core Workshop', line: 'core', billing: 'factura', start_date: date, end_date: date });
  if (total) S.put('invoices', { id: 'inv-hoja-' + ct.id, uuid: null, source: 'hoja', issued_at: date, contract_id: ct.id, account_id: acc.id, receptor: acc.name, subtotal: net, iva: total - net, retenciones: 0, total, status: 'vigente', due_date: A.addDays(date, 30), iva_estimado: true });
  return ct;
};
t('Folio de proyecto: AA-NNN por año de venta, estable al volver a correr', () => A.withTestStore(S => {
  const a = mkAcc(S, 'Cliente folio');
  const h1 = mkHist(S, a, 1000, '2026-11-05'), h2 = mkHist(S, a, 2000, '2026-03-01');
  const ct = mkSale(S);
  eq(S.get('contracts', ct.id).folio, '27-001', 'Ganar asigna folio al momento');
  A.ops.ensureFolios();
  eq([S.get('contracts', h2.id).folio, S.get('contracts', h1.id).folio], ['26-001', '26-002'], 'Ordenados por fecha de venta');
  eq(A.ops.ensureFolios(), 0, 'No renumera');
  const h3 = mkHist(S, a, 500, '2026-01-02'); A.ops.ensureFolios();
  eq(S.get('contracts', h3.id).folio, '26-003', 'Una venta nueva con fecha vieja toma el siguiente número');
}));
t('Editar venta: neto ajusta la factura estimada, cliente mueve facturas y avisa si ya hay más facturado', () => A.withTestStore(S => {
  const a = mkAcc(S, 'Celiderh'), b = mkAcc(S, 'Celiderh Servicios');
  const h = mkHist(S, a, 4500, '2027-01-10', 5220);
  ok(A.ops.addPayment({ contract_id: h.id, invoice_id: 'inv-hoja-' + h.id, amount: 5220, date: '2027-01-20' }).ok);
  let r = A.ops.saveSale(h.id, { value_net: '5000', account_id: b.id, concept: 'Workshop Interceramic', end_user: 'Interceramic' });
  ok(r.ok); eq(r.warn, null);
  const inv = S.get('invoices', 'inv-hoja-' + h.id);
  eq([inv.subtotal, inv.total, inv.account_id, inv.receptor], [5000, 5800, b.id, 'Celiderh Servicios'], 'Factura estimada sigue al neto y al cliente');
  const fin = A.fin.model(S.model()), s = fin.sales.find(x => x.ct.id === h.id);
  eq(s.st.balance, 580, 'Faltan 580 tras subir el neto');
  eq([s.ct.concept, s.ct.end_user], ['Workshop Interceramic', 'Interceramic']);
  r = A.ops.saveSale(h.id, { billing: 'efectivo' });
  ok(!S.get('invoices', 'inv-hoja-' + h.id), 'Sin factura: la estimada se va');
  eq(S.all('payments')[0].invoice_id, null, 'El cobro queda sin factura, no se pierde');
  const ct = mkSale(S, { value_net: 50000 });
  ok(A.ops.addInvoice(A.fin.parseCFDI(CFDI_I(U1, 50000, 8000, 0, 58000, 'PPD', '2027-02-08')), { contract_id: ct.id }).ok);
  r = A.ops.saveSale(ct.id, { value_net: '45000' });
  ok(r.ok && /nota de crédito/.test(r.warn), 'Avisa nota de crédito');
  ok(!A.ops.saveSale(ct.id, { value_net: '-5' }).ok, 'Neto negativo no');
}));
t('Ganar con el total: el neto sale del total, quien paga es la cuenta y la oportunidad queda como usuario', () => A.withTestStore(S => {
  const o = mkOpp(S, { stage: 's05', next_step: 'x', next_step_due: '2027-02-12', next_step_owner: 'O', expected_close: '2027-03-01' });
  const socio = mkAcc(S, 'Celiderh Servicios');
  ok(!A.ops.win(o.id, { at: '2027-02-09', acceptance_doc: 'WhatsApp por escrito', total: null, no_proposal_reason: 'Venta directa' }).ok, 'Sin total no cierra');
  const r = A.ops.win(o.id, { at: '2027-02-09', acceptance_doc: 'WhatsApp por escrito', total: 5800, billing: 'factura', payer_id: socio.id, no_proposal_reason: 'Venta directa' });
  ok(r.ok);
  const ct = S.get('contracts', r.contract.id), fin = A.fin.model(S.model()), s = fin.sales.find(x => x.ct.id === ct.id);
  eq([ct.value_net, ct.price_total, ct.account_id, ct.end_user, !!ct.folio], [5000, 5800, socio.id, 'Cuenta prueba', true]);
  eq(s.st.expected, 5800, 'Por cobrar = total capturado');
  const o2 = mkOpp(S, { stage: 's05', next_step: 'x', next_step_due: '2027-02-12', next_step_owner: 'O', expected_close: '2027-03-01' });
  const r2 = A.ops.win(o2.id, { at: '2027-02-09', acceptance_doc: 'Correo', total: 3000, billing: 'efectivo', concept: 'CORE FrontLine fase 2', no_proposal_reason: 'Venta directa' });
  eq(S.get('contracts', r2.contract.id).concept, 'CORE FrontLine fase 2', 'Nombre del proyecto al cerrar');
  eq([S.get('contracts', r2.contract.id).value_net, S.get('contracts', r2.contract.id).end_user], [3000, null], 'Sin factura: neto = total; mismo cliente, sin usuario');
  ok(A.ops.saveSale(r2.contract.id, { total: '3480', billing: 'factura' }).ok);
  eq(S.get('contracts', r2.contract.id).value_net, 3000, 'Editar con total y factura: neto = total ÷ 1.16');
}));
t('Eliminar oportunidad: borra lo suyo, el lead regresa; si ya es proyecto pide borrar la venta primero', () => A.withTestStore(S => {
  const o = mkOpp(S, { stage: 's02', next_step: 'x', next_step_due: '2027-02-12', next_step_owner: 'O', expected_close: '2027-03-01' });
  S.put('leads', { company: 'Lead prueba', status: 'convertido', opportunity_id: o.id, entered_at: '2027-02-01T10:00:00Z' });
  A.ops.addTask({ opportunity_id: o.id, title: 'Llamar', owner_side: 'arewa', due: '2027-02-12', type: 'seguimiento' });
  A.ops.addExpense({ date: '2027-02-04', kind: 'directo', category: 'Viáticos', total: 300, opportunity_id: o.id });
  ok(A.ops.deleteOpp(o.id).ok);
  ok(!S.get('opportunities', o.id)); eq(S.all('tasks').filter(x => x.opportunity_id === o.id).length, 0, 'Sus tareas se van');
  eq([S.all('leads')[0].status, S.all('leads')[0].opportunity_id], ['conversacion', null], 'El lead regresa');
  eq(S.all('expenses')[0].opportunity_id, null, 'El gasto se queda sin oportunidad');
  const ct = mkSale(S);
  const r = A.ops.deleteOpp(ct.opportunity_id); ok(!r.ok && /proyecto/.test(r.errors[0]), 'Proyecto: primero la venta');
  ok(A.ops.deleteSale(ct.id).ok); ok(A.ops.deleteOpp(ct.opportunity_id).ok, 'Ya sin venta se borra');
  const l2 = S.put('leads', { company: 'Duplicado', status: 'nuevo', entered_at: '2027-02-01T10:00:00Z' });
  ok(A.ops.deleteLead(l2.id).ok); ok(!S.get('leads', l2.id));
}));
t('Eliminar venta: sin movimientos directo; con cobros pide confirmar y la oportunidad regresa al embudo', () => A.withTestStore(S => {
  const ct = mkSale(S, { value_net: 30000 });
  A.ops.addPayment({ contract_id: ct.id, amount: 1000, date: '2027-02-05' });
  A.ops.addExpense({ date: '2027-02-04', kind: 'directo', category: 'Viáticos', concept: 'Gasolina', total: 500, contract_id: ct.id });
  ok(!A.ops.deleteSale(ct.id).ok, 'Pide confirmación');
  ok(A.ops.deleteSale(ct.id, { confirm: true }).ok);
  eq([S.all('contracts').length, S.all('payments').length], [0, 0]);
  eq(S.all('expenses')[0].contract_id, null, 'El costo queda sin proyecto');
  const o = S.get('opportunities', ct.opportunity_id);
  eq([o.stage, o.status], ['s06', 'activa'], 'Regresa a la etapa previa');
}));
t('Unir cuentas: mueve ventas y facturas, pone usuario, deja alias y no toca la cuenta de banco de los cobros', () => A.withTestStore(S => {
  const a = mkAcc(S, 'CELIDERH / INTERCERAMIC'), b = mkAcc(S, 'Celiderh Servicios');
  const h = mkHist(S, a, 4500, '2027-01-10', 5220);
  const p = A.ops.addPayment({ contract_id: h.id, amount: 100, date: '2027-01-20', account_id: 'banco-1' }).payment || S.all('payments')[0];
  const r = A.ops.mergeAccounts(a.id, b.id, { end_user: 'Interceramic' });
  ok(r.ok); ok(!S.get('accounts', a.id), 'La cuenta vieja desaparece');
  eq([S.get('contracts', h.id).account_id, S.get('contracts', h.id).end_user], [b.id, 'Interceramic']);
  eq(S.get('invoices', 'inv-hoja-' + h.id).account_id, b.id);
  eq(S.get('payments', p.id).account_id, 'banco-1', 'Cobro intacto');
  eq(S.cfg.accountAliases[A.normName('CELIDERH / INTERCERAMIC')], 'Celiderh Servicios', 'La hoja seguirá cayendo aquí');
  ok(!A.ops.mergeAccounts(b.id, b.id).ok);
  A.ops.saveAccount(Object.assign({}, S.get('accounts', b.id), { name: 'Grupo Celiderh' }));
  eq(S.cfg.accountAliases[A.normName('CELIDERH / INTERCERAMIC')], 'Grupo Celiderh', 'Renombrar arrastra los alias');
}));
t('Factura: UUID único (no duplica) y PUE pagada registra el cobro', () => A.withTestStore(S => {
  const ct = mkSale(S);
  const c = A.fin.parseCFDI(CFDI_I(U1, 100000, 16000, 1250, 114750, 'PUE'));
  ok(A.ops.addInvoice(c, { contract_id: ct.id, paid: true, paid_at: '2027-02-06' }).ok);
  eq(A.ops.addInvoice(c, { contract_id: ct.id }).ok, false, 'Mismo UUID se rechaza');
  const s = A.fin.model(S.model()).sales[0];
  eq(s.st.k, 'cobrada'); eq(s.st.paid, 114750, 'Se cobra el total con retención');
  eq(S.get('accounts', ct.account_id).rfc, 'CPR010101AB1', 'La cuenta toma el RFC de la factura');
}));
t('Anticipo 50/50: la mitad facturada y cobrada deja el resto «por facturar»', () => A.withTestStore(S => {
  const ct = mkSale(S);
  A.ops.addInvoice(A.fin.parseCFDI(CFDI_I(U1, 50000, 8000, 0, 58000, 'PUE')), { contract_id: ct.id, paid: true, paid_at: '2027-02-06' });
  const s = A.fin.model(S.model()).sales[0];
  eq(s.st.k, 'sin_facturar'); eq(s.st.unbilled, 50000); near(s.st.pctBilled, 0.5); eq(A.fin.model(S.model()).toBill, 50000);
}));
t('Venta sin factura (cobro directo): nunca queda «sin facturar»; verde al cobrar el neto', () => A.withTestStore(S => {
  const ct = mkSale(S, { billing: 'efectivo', value_net: 8000, credit_days: 30 });
  const st = () => A.fin.model(S.model()).sales[0].st;
  eq(st().k, 'por_cobrar_ef');
  ok(A.ops.addPayment({ contract_id: ct.id, amount: 8000, date: '2027-02-09', method: 'Efectivo' }).ok);
  eq(st().k, 'cobrada');
}));
t('Cierre de mes: devengado = monto × avance del mes; variable = horas × tarifa × avance', () => A.withTestStore(S => {
  const ct = mkSale(S, { start_date: '2027-01-01', end_date: '2027-03-31' });
  A.ops.saveBilling(ct.id, { est_variable: 20000, est_hours: 16 });
  ok(A.ops.saveClose('2027-01', { [ct.id]: { pct: 30, over_hours: false } }, true).ok);
  ok(A.ops.saveClose('2027-02', { [ct.id]: { pct: 70, over_hours: true } }, true).ok);
  const fin = A.fin.model(S.model()), m = fin.month('2027-02');
  eq(m.devengado, 40000); eq(m.variable, 8000); eq(m.estimated, false);
  eq(m.utilidad, 40000 - 8000 - 0 - S.cfg.fin.fixedPay, 'Utilidad = devengado − externos − variable − estructura − fijo');
  eq(fin.month('2027-01').devengado, 30000);
}));
t('Avance sugerido por tiempo y nunca menor al último capturado', () => {
  const ct = { id: 'c', start_date: '2027-01-01', end_date: '2027-01-30', contracted_at: '2026-12-20' };
  eq(A.fin.suggestPct(ct, '2027-01-15'), 50); eq(A.fin.suggestPct(ct, '2026-12-31'), 0); eq(A.fin.suggestPct(ct, '2027-02-28'), 100);
  const ct2 = { id: 'd', start_date: '2027-01-01', end_date: '2027-12-31', contracted_at: '2027-01-01' };
  eq(A.fin.pctAt({ '2027-01': { items: { d: { pct: 40 } } } }, ct2, '2027-02').pct, 40, 'El sugerido (16%) no baja lo ya capturado');
  eq(A.fin.pctAt({}, { id: 'x', contracted_at: '2027-01-10' }, '2027-02').pct, null, 'Sin fechas ni cierre: N/D, no se inventa');
});
t('Variable sujeta a liquidez: se sugiere el menor entre lo pendiente y lo que sobra del colchón', () => A.withTestStore(S => {
  const ct = mkSale(S, { start_date: '2027-01-01', end_date: '2027-01-31' });
  A.ops.saveBilling(ct.id, { est_variable: 30000 });
  const fx = S.cfg.fin, cush = fx.cushionMonths * (fx.structureBudget + fx.fixedPay);
  A.ops.setCash({ name: 'Banco', opening_balance: cush + 24040, opening_date: '2027-02-01' });
  const fin = A.fin.model(S.model());
  eq(fin.varEarned, 30000); eq(fin.cushion, cush);
  eq(fin.varAvailable, 24040); eq(fin.varSuggested, 24040, 'Lo que sobra del colchón (24,040) es menor que lo pendiente (30,000)');
}));
t('Gasto: IVA calculado desde el total y sin factura no hay IVA acreditable', () => A.withTestStore(S => {
  const a = A.ops.addExpense({ date: '2027-02-02', category: 'Software y suscripciones', total: 1160, has_invoice: true }).expense;
  eq(a.subtotal, 1000); eq(a.iva, 160);
  const b = A.ops.addExpense({ date: '2027-02-02', category: 'Transporte y viáticos', total: 500, has_invoice: false }).expense;
  eq(b.iva, 0); eq(b.subtotal, 500);
  eq(A.fin.model(S.model()).month('2027-02').estructura, 1500, 'Costo: sin IVA si hay factura; total si no');
}));
t('Catálogo de actividad: el tipo y el resultado definen la categoría del seguimiento', () => {
  eq(A.actFromCatalog('Envío de material de valor', 'sin_respuesta').category, 'valor', 'Entregar valor cuenta aunque no respondan');
  eq(A.actFromCatalog('Trabajo interno', 'respondio').category, 'interno');
  eq(A.actFromCatalog('Llamada', 'avanzo').category, 'avance');
  eq(A.actFromCatalog('WhatsApp', 'sin_respuesta').category, 'intento');
});
t('DEMO de Finanzas: semáforo completo y modelo sin errores', () => {
  const D = A.makeDemo('2027-02-10');
  const M = A.buildModel(D, A.mergeConfig(D.config.main), '2027-02-10');
  const fin = A.fin.model(M);
  const ks = new Set(fin.sales.map(s => s.st.k));
  for (const k of ['sin_facturar', 'por_cobrar', 'vencida', 'cobrada', 'por_cobrar_ef']) ok(ks.has(k), 'Falta estado ' + k);
  ok(fin.cash !== null); ok(fin.closePending, 'El mes pasado queda pendiente de cierre');
  fin.keys.forEach(k => fin.month(k));
});

/* ---------- calificación AOS en el flujo ---------- */
t('Convertir lead exige encaje y necesidad calificados; la calificación del lead pasa a la oportunidad', () => A.withTestStore(S => {
  const l = A.ops.createLead({ company: 'Q', contact_name: 'Q', channel: 'Referido', aos: { scores: sc([5, 4, null, null, null, 2]), source: 'Lo dijo el cliente' } }).lead;
  const bad = A.ops.convertLead(l.id, { account_name: 'Q', need: 'Ventas', aos: sc([5, null, null, null, null, null]) });
  eq(bad.ok, false); ok(/Necesidad/.test(bad.errors[0]), 'Dice qué factor falta');
  const r = A.ops.convertLead(l.id, { account_name: 'Q', need: 'Ventas' });
  ok(r.ok, (r.errors || []).join());
  const a = A.calc.aos(A.ops.latestScores(r.opp.id), S.cfg.aosWeights);
  eq(a.complete, false); near(a.coverage, 0.45); near(a.score, (15 * 5 / 5 + 20 * 4 / 5 + 10 * 2 / 5) / 0.45);
}));
t('Avanzar etapa exige los factores AOS de la etapa destino; retroceder no', () => A.withTestStore(S => {
  const o = mkOpp(S, { stage: 's02', next_step: 'x', next_step_due: '2027-02-12', next_step_owner: 'O', expected_close: '2027-03-01' });
  A.ops.saveAOS(o.id, sc([4, 4, null, null, null, null]));
  const r1 = A.ops.moveStage(o.id, { to: 's03', at: A.today(), evidence: 'Reunión realizada' });
  eq(r1.ok, false); ok(r1.errors.some(x => /Viabilidad económica, Prioridad temporal/.test(x)), 'Pide viabilidad y prioridad');
  const r2 = A.ops.moveStage(o.id, { to: 's03', at: A.today(), evidence: 'Reunión realizada', aos: sc([4, 4, null, null, 3, 4]) });
  ok(r2.ok, (r2.errors || []).join());
  eq(S.all('score_assessments').filter(x => x.opportunity_id === o.id).length, 2, 'Se guarda una evaluación nueva; la anterior queda en historial');
  ok(A.ops.moveStage(o.id, { to: 's02', at: A.today(), reason: 'Faltó validar' }).ok, 'Retroceso sin requisito AOS');
}));
t('Oportunidad nueva desde el formulario exige encaje y necesidad; N/D no cuenta', () => A.withTestStore(S => {
  const a = mkAcc(S);
  eq(A.ops.createOpp({ account_id: a.id, need: 'x', name: 'n', aos: sc([null, null, null, null, null, null]) }).ok, false);
  ok(A.ops.createOpp({ account_id: a.id, need: 'x', name: 'n', aos: sc([3, 3, null, null, null, null]) }).ok);
}));

/* ---------- sugerencias AOS, alertas por día y propuesta formal ---------- */
t('Sugerencias AOS: encaje por sector y necesidad; compromiso por comité; prioridad por fecha', () => {
  const cfg = A.mergeConfig(null), today = '2027-02-10';
  eq(A.calc.aosSuggest({ sector: 'Automotriz y movilidad', need_cat: 'Baja conversión', today }, cfg).fit.v, 4);
  eq(A.calc.aosSuggest({ sector: 'Automotriz y movilidad', need_cat: 'Baja conversión', existing: true, today }, cfg).fit.v, 5, 'Referido o cliente suma');
  eq(A.calc.aosSuggest({ sector: 'Educación', need_cat: 'Otro: algo raro', today }, cfg).fit.v, 1);
  eq(A.calc.aosSuggest({ sector: 'Automotriz y movilidad', need_cat: 'Otro: a medida', today }, cfg).fit.v, 3);
  eq(A.calc.aosSuggest({ need_cat: 'Baja conversión', today }, cfg).fit, undefined, 'Sin sector no se sugiere: no se inventa');
  eq(A.calc.aosSuggest({ links: [{ roles: ['autorizador'], stance: 'a_favor' }], today }, cfg).commitment.v, 4);
  eq(A.calc.aosSuggest({ links: [{ roles: ['promotor'], stance: 'neutra' }], today }, cfg).commitment.v, 3);
  eq(A.calc.aosSuggest({ expected_close: '2027-03-15', today }, cfg).timing.v, 4);
  eq(A.calc.aosSuggest({ expected_close: '2027-03-15', close_unknown: true, today }, cfg).timing, undefined);
  eq(A.AOS_FACTORS.every(f => f.levels.length === 6 && f.q), true, 'Cada criterio trae su frase y un hecho por número');
});
t('Alertas según tu semana: martes solo urgente; lunes urgente y hoy; viernes todo', () => {
  const cfg = A.mergeConfig(null);
  eq(A.alertScope('2027-02-09', cfg).lv, ['urgente'], 'Martes (entrega)');
  eq(A.alertScope('2027-02-08', cfg).lv, ['urgente', 'hoy'], 'Lunes');
  eq(A.alertScope('2027-02-12', cfg).lv, ['urgente', 'hoy', 'semana'], 'Viernes');
  const D = A.makeDemo('2027-02-10'); const M = A.buildModel(D, A.mergeConfig(D.config.main), '2027-02-10');
  const al = A.alertsBuild(M);
  ok(al.some(a => a.lvl === 'urgente' && a.area === 'finanzas'), 'Cobro vencido es urgente');
  ok(al.some(a => a.id.startsWith('unb-')), 'Venta sin facturar');
  ok(al.every(a => a.act && a.act.label), 'Toda alerta trae su acción');
  eq(new Set(al.map(a => a.id)).size, al.length, 'Ids únicos para posponer');
});
t('Propuesta: folio por oportunidad, horas por etapa del método y sin tarifas internas en el documento', () => A.withTestStore(S => {
  const o = mkOpp(S, { solution: { program: 'FOX Training', method_stages: ['Diagnóstico', 'Aplicación'], formats: ['Taller'] } });
  const hours = [{ activity: 'Facilitación', profile: 'senior', hours: 24, rate: 1500 }, { activity: 'Diagnóstico', profile: 'senior', hours: 6, rate: 800 }, { activity: 'Medición y seguimiento', profile: 'jr', hours: 8, rate: 300 }];
  const p1 = A.ops.saveProposal({ opportunity_id: o.id, status: 'presentada', value_net: 180000, scope: '24 h', hours }).p;
  const p2 = A.ops.saveProposal({ opportunity_id: o.id, status: 'borrador', value_net: 170000, hours }).p;
  const o2 = mkOpp(S); const p3 = A.ops.saveProposal({ opportunity_id: o2.id, status: 'borrador', value_net: 1 }).p;
  eq(p1.folio, p2.folio, 'Las versiones comparten folio'); ok(p3.folio !== p1.folio, 'Otra oportunidad, otro folio');
  const d = A.propDoc(S.get('opportunities', o.id), p1, S.model());
  eq(d.method.map(m => m.stage), ['Diagnóstico', 'Aplicación', 'Medición']); eq(d.totalHours, 38);
  eq(d.inv.total, 208800); eq(d.kind, 'PROPUESTA DE CAPACITACIÓN');
  ok(!/1,?500|\b800\b|\b300\b/.test(JSON.stringify(d.method)), 'El documento no expone tarifas internas');
}));


/* ---------- importación de la hoja Finanzas Arewá ---------- */
const HDR26 = ['ID Factura', 'Producto', 'Empresa', 'Mes de Facturación', 'Año', 'Fecha de facturación', 'Fecha de Pago', 'Forma de pago', 'Total', 'Cobrado', 'Por cobrar', 'IVA', 'GASTO OPERATIVO', 'COMISIONES', 'UTILIDAD', 'AHORRO', 'Status'];
const ROWS26 = [
  ['', 'Core Workshop', 'Muestra Uno', 3, 2026, '2026-03-10', '2026-03-20', 'Transferencia', 11600, 11600, 0, 1856, 500, 0, '', '', 'Pagado'],
  ['', 'Core Workshop', 'Muestra Uno', 3, 2026, '2026-03-10', '2026-03-20', 'Transferencia', 11600, 11600, 0, 1856, 500, 0, '', '', 'Pagado'],
  ['', 'Brava Silver', 'Muestra Dos', 4, 2026, '', '', 'Efectivo', 5000, '', 5000, 0, '', '', '', '', 'Pendiente de Pago'],
  ['', 'CORE Mentoring', 'Muestra Uno', 4, 2026, '2026-04-02', '2026-04-05', 'Transferencia', 'e', 3000, '#VALUE!', '#VALUE!', 0, 0, '', '', 'Pagado'],
  ['', 'Coaching', 'Muestra Tres', 5, 2026, '', '', 'Transferencia', 0, 0, 0, 0, 300, 0, '', '', 'Pagado'],
  ['', '', '', '', '', '', '', '', '', '', 0, 0, '', '', 0, 0, ''],
];
const stage26 = S => A.imp.stage(null, 'prueba.xlsx', 'ingresos', S, { rows: [HDR26, ...ROWS26], headerRow: 1, sourceName: 'Finanzas Arewá · INGRESOS 2026', year: 2026 });
t('Excel: número de serie de fecha → AAAA-MM-DD', () => { eq(A.xlsx.serialToDate(46098), '2026-03-17'); eq(A.imp.analyzeBook({ sheets: [{ name: 'OBJETIVOS', rows: [['Concepto', 'Cantidad']] }] })[0].profile, null, 'OBJETIVOS no se importa'); });
t('Hoja · INGRESOS: neto desde el total con IVA, filas iguales como ventas aparte, «e» y $0 a revisión', () => A.withTestStore(S => {
  const st = stage26(S);
  eq(st.rows.length, 5, 'La fila vacía de fórmulas no cuenta');
  const [a, b, c, d, f] = st.rows;
  eq(a.sale.net, 10000); eq(a.sale.billing, 'factura'); eq(a.line, 'core'); eq(a.action, 'importar');
  ok(a.hash !== b.hash, 'Dos filas idénticas tienen huellas distintas'); eq(b.action, 'importar');
  eq(c.sale.billing, 'efectivo'); eq(c.sale.pending, 5000); eq(c.line, 'otros', 'Los programas anteriores van a otros ingresos');
  eq(d.action, 'revisar'); eq(d.sale.total, 3000, 'Total «e» → se propone el cobrado');
  eq(f.action, 'revisar', 'Venta en $0 con costo va a revisión');
}));
t('Hoja · INGRESOS: crea venta, factura estimada, cobro y costos; reimportar no duplica; revertir limpia', () => A.withTestStore(S => {
  const st = stage26(S); st.dec = {};
  const r = A.imp.commit(st, st.dec, S);
  eq(r.report.ventas, 3); eq(r.report.facturas, 2); eq(r.report.cobros, 2); eq(r.report.gastos, 2);
  eq(S.all('accounts').length, 2, 'Una cuenta por empresa');
  const fin = A.fin.model(S.model());
  eq(fin.sales.filter(x => x.st.k === 'cobrada').length, 2);
  ok(Math.abs(fin.ar - 5000) < 1, 'La venta sin factura sin cobrar queda por cobrar');
  eq(fin.month('2026-03').contratado, 20000); eq(fin.month('2026-03').costosExternos, 1000);
  const again = stage26(S); eq(again.rows.filter(x => x.already).length, 3, 'Las 3 importadas se omiten al reimportar');
  const edited = A.imp.stage(null, 'prueba.xlsx', 'ingresos', S, { rows: [HDR26, ...ROWS26.map((r, i) => i === 2 ? r.map((c, k) => (k === 9 ? 5000 : c)) : r)], headerRow: 1, sourceName: 'Finanzas Arewá · INGRESOS 2026', year: 2026 });
  const ch = edited.rows.find(x => x.rowNumber === 4); ok(ch.changed && ch.action === 'excluir', 'Una fila editada después de importarse no se duplica');
  A.imp.rollback(r.batch.id, S, true);
  eq(S.all('contracts').length + S.all('invoices').length + S.all('payments').length + S.all('expenses').length, 0, 'Revertir borra todo el lote');
}));
t('Hoja · el XML real reemplaza la factura estimada, liga el cobro y corrige el neto', () => A.withTestStore(S => {
  const st = stage26(S); A.imp.commit(st, {}, S);
  const ct = S.all('contracts').find(x => x.legacy.total === 11600);
  const bad = A.ops.addInvoice(A.fin.parseCFDI(CFDI_I(U1, 20000, 3200, 0, 23200, 'PUE', '2026-03-10')), { contract_id: ct.id });
  eq(bad.ok, false, 'Un XML con otro total no se liga');
  const r = A.ops.addInvoice(A.fin.parseCFDI(CFDI_I(U1, 10100, 1616, 125, 11591, 'PUE', '2026-03-10')), { contract_id: ct.id, paid: true, paid_at: '2026-03-20' });
  ok(r.ok, (r.errors || []).join());
  const invs = S.all('invoices').filter(i => i.contract_id === ct.id);
  eq(invs.length, 1); eq(invs[0].uuid, U1);
  eq(S.get('contracts', ct.id).value_net, 10100, 'El neto pasa a ser el del XML');
  const pays = S.all('payments').filter(p => p.contract_id === ct.id);
  eq(pays.length, 1, 'No duplica el cobro'); eq(pays[0].invoice_id, invs[0].id);
}));
t('Hoja · PRESUPUESTO: estructura sin tu compensación; revertir restaura', () => A.withTestStore(S => {
  S.put('config', { id: 'main', fin: { structureBudget: 30000, fixedPay: 20000 } });
  const rows = [[], ['', '', 'Concepto', 'Categoria', 'Cantidad', 'Prioridad'], ['', '', 'Software', 'Operativos', 300, 'Esencial'], ['', '', 'Director general', 'Nomina', 40000, 'Esencial'], ['', '', 'Publicidad', 'Marketing', 1200, 'Esencial']];
  const info = A.imp.analyzeBook({ sheets: [{ name: 'PRESUPUESTO', rows }] })[0];
  eq(info.profile, 'presupuesto'); eq(info.headerRow, 2);
  const st = A.imp.stageSheet({ sheets: [{ name: 'PRESUPUESTO', rows }], fileName: 'x.xlsx' }, info, S);
  const r = A.imp.commit(st, {}, S);
  eq(S.cfg.fin.structureBudget, 1500); eq(S.cfg.fin.fixedPay, 20000, 'El fijo no se toca');
  A.imp.rollback(r.batch.id, S, true);
  eq(S.cfg.fin.structureBudget, 30000, 'Revertir regresa el presupuesto anterior');
}));
A.runTests = async function () {
  const res = [];
  for (const x of T) {
    try { await x.fn(); res.push({ name: x.name, ok: true }); }
    catch (e) { res.push({ name: x.name, ok: false, err: e.message }); }
  }
  return res;
};
})();
