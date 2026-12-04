/* Arewá CRM · conjunto DEMO ficticio (solo vive en el entorno DEMO, nunca en la base real) */
(function () {
const A = globalThis.A;

A.makeDemo = function (today) {
  const D = {}; for (const c of A.COLLS) D[c] = {};
  let seq = 0; const id = p => `demo-${p}-${(++seq).toString(36).padStart(4, '0')}`;
  const T = n => A.addDays(today, n);
  const ts = (d, h = 10) => new Date(A.dToMs(d) + (h - A.TZ_OFFSET_H) * 3600e3).toISOString();
  const put = (c, o) => { o.id = o.id || id(c.slice(0, 3)); o.demo = true; o.created_at = o.created_at || ts(o.opened_at || o.date || today); o.updated_at = o.created_at; D[c][o.id] = o; return o; };
  const owner = 'Orlando Muñoz';

  const acc = {};
  [
    ['md', 'Motores del Desierto', 'Automotriz y movilidad', '51–250', 'Chihuahua', 'Cliente activo'],
    ['cn', 'Comercial Nogal', 'Comercio y retail', '251+', 'Chihuahua', 'Prospecto'],
    ['cb', 'Clínica Bugambilia', 'Servicios profesionales', '51–250', 'Delicias', 'Prospecto'],
    ['gs', 'Grupo Sotol Automotriz', 'Automotriz y movilidad', '251+', 'Cd. Juárez', 'Prospecto'],
    ['fc', 'Ferretera La Cumbre', 'Comercio y retail', '31–50', 'Cuauhtémoc', 'Prospecto'],
    ['tr', 'Despacho Torres Ruiz', 'Servicios profesionales', '11–30', 'Chihuahua', 'Cliente previo'],
    ['ss', 'Seminuevos Sierra Alta', 'Automotriz y movilidad', '31–50', 'Chihuahua', 'Prospecto'],
    ['cp', 'Constructora Pinos', 'Construcción e inmobiliario', '51–250', 'Parral', 'Prospecto'],
    ['cv', 'Colegio Valle Norte', 'Educación', '51–250', 'Chihuahua', 'Dormida'],
    ['dm', 'Distribuidora Médanos', 'Manufactura e industria', '251+', 'Chihuahua', 'Prospecto'],
    ['ac', 'Agencia Camino Real', 'Automotriz y movilidad', '51–250', 'Delicias', 'Prospecto'],
    ['ta', 'Tiendas Aldama', 'Comercio y retail', '51–250', 'Chihuahua', 'Prospecto'],
  ].forEach(([k, name, sector, size, city, relation]) => { acc[k] = put('accounts', { name, sector, size, city, relation, owner, source: 'demo', opened_at: T(-200) }); });

  const ct = {};
  [
    ['md1', 'md', 'Laura Ibarra', 'Directora general', 'WhatsApp', { d: 14, m: 3 }],
    ['md2', 'md', 'Ramón Ortega', 'Gerente de ventas', 'WhatsApp'],
    ['cn1', 'cn', 'Patricia Saldívar', 'Directora de Recursos Humanos', 'Correo'],
    ['cn2', 'cn', 'Javier Chávez', 'Director de operaciones', 'Llamada'],
    ['cn3', 'cn', 'Mónica Lerma', 'Coordinadora de capacitación', 'Correo'],
    ['cb1', 'cb', 'Dr. Andrés Loya', 'Socio director', 'WhatsApp', { d: 2, m: 11 }],
    ['gs1', 'gs', 'Fernanda Quiñones', 'Gerente comercial corporativa', 'Correo'],
    ['gs2', 'gs', 'Héctor Baeza', 'Director general', 'Llamada'],
    ['fc1', 'fc', 'Sergio Domínguez', 'Propietario', 'WhatsApp'],
    ['tr1', 'tr', 'Claudia Torres', 'Socia', 'Correo'],
    ['ss1', 'ss', 'Iván Meraz', 'Dueño', 'WhatsApp'],
    ['cp1', 'cp', 'Rocío Armendáriz', 'Gerente de proyectos', 'Correo'],
    ['cv1', 'cv', 'Mtra. Elena Rascón', 'Directora académica', 'Correo'],
    ['dm1', 'dm', 'Ricardo Holguín', 'Gerente de planta', 'Llamada'],
    ['ac1', 'ac', 'Daniela Prieto', 'Gerente de seminuevos', 'WhatsApp'],
    ['ta1', 'ta', 'Óscar Villalobos', 'Director comercial', 'WhatsApp'],
  ].forEach(([k, a, name, title, pref, bd]) => {
    ct[k] = put('contacts', { account_id: acc[a].id, name, title, pref, email: name.toLowerCase().normalize('NFD').replace(/[^\w ]/g, '').replace(/^(dr|mtra) /, '').split(' ').slice(0, 2).join('.') + '@ejemplo-demo.mx', phone: '614 555 ' + String(1000 + seq * 37).slice(-4), permission: 'si', opt_out: false, birthday_day: bd ? bd.d : null, birthday_month: bd ? bd.m : null, opened_at: T(-190) });
  });

  // campañas Meta Ads y gasto mensual
  const camp1 = put('campaigns', { platform: 'Meta', campaign_id: 'DEMO-2301', name: 'Directores · desempeño comercial', adset: 'Dirección comercial', status: 'activa', opened_at: T(-75) });
  const camp2 = put('campaigns', { platform: 'Meta', campaign_id: 'DEMO-2302', name: 'RH · liderazgo de mandos medios', adset: 'Recursos Humanos', status: 'activa', opened_at: T(-45) });
  for (let m = 2; m >= 0; m--) {
    const s = A.monthStart(A.addMonths(today, -m)), e = A.monthEnd(s);
    put('ad_spend', { campaign_ref: camp1.id, period_start: s, period_end: e, amount: [3200, 3500, 2800][m], currency: 'MXN', import_source: 'manual (DEMO)', date: s });
    if (m < 2) put('ad_spend', { campaign_ref: camp2.id, period_start: s, period_end: e, amount: [0, 2400, 2100][m], currency: 'MXN', import_source: 'manual (DEMO)', date: s });
  }

  const hist = (o, steps) => {
    let prev = null;
    for (const [st, d, ev, kind, reason, skipped] of steps) {
      put('stage_history', { opportunity_id: o.id, from_stage: prev, to_stage: st, at: d, kind: kind || (prev ? 'avance' : 'alta'), evidence: ev, reason: reason || null, skipped: skipped || [], actor: owner, date: d });
      prev = st;
    }
  };
  const aos = (o, arr, d, evs) => {
    const scores = {};
    A.AOS_FACTORS.forEach((f, i) => { const v = arr[i]; scores[f.k] = { v, ev: v === null ? null : (evs && evs[i]) || 'Evidencia registrada en conversación (DEMO)', date: v === null ? null : d }; });
    put('score_assessments', { opportunity_id: o.id, scores, weights: A.DEFAULT_CONFIG.aosWeights, weights_version: A.DEFAULT_CONFIG.aosVersion, assessed_at: ts(d, 12), actor: owner, date: d });
  };
  const link = (o, c, roles, stance, influence, access, extra) => put('opp_contacts', Object.assign({ opportunity_id: o.id, contact_id: ct[c].id, roles, stance, influence, access, opened_at: o.opened_at }, extra || {}));
  const act = (o, date, category, vt, channel, summary, result, relevance, extra) => put('activities', Object.assign({ opportunity_id: o && o.id, account_id: o && o.account_id, date, category, value_type: vt, channel, summary, result, relevance, owner }, extra || {}));
  const task = (o, title, side, due, status, completed_at, extra) => put('tasks', Object.assign({ opportunity_id: o.id, account_id: o.account_id, title, owner_side: side, due, status, completed_at: completed_at || null, owner: side === 'arewa' ? owner : null, date: due }, extra || {}));
  const opp = (k, a, o) => put('opportunities', Object.assign({ account_id: acc[a].id, status: 'activa', owner, cohort: 'native', sales_motion: 'consultiva', account_type: 'nuevo', value_total: null, close_unknown: false, next_step_owner: owner, next_step_agreed: false, triggers: [], discovery: {}, solution: {}, cx_moments: {}, roles_na: [] }, o));

  /* 1 · Grupo Sotol: corporativo consultivo en propuesta */
  const o1 = opp('o1', 'gs', { name: 'FOX Training para red de agencias', opened_at: T(-58), stage: 's05', acquisition_channel: 'Prospección', value_net: 180000, expected_close: T(18), problem: 'Conversión de piso de venta desigual entre agencias; dos asesores sostienen el 40% de las ventas', impact: 'Metas trimestrales no alcanzadas en 3 de 5 agencias; rotación de asesores nuevos', desired_result: 'Método de venta replicable y conversión homogénea entre agencias', triggers: ['Baja conversión', 'Metas no alcanzadas'], main_trigger: 'Baja conversión', next_step: 'Revisión de propuesta con dirección general', next_step_due: T(4), next_step_agreed: true, solution: { kind: 'catalogo', program: 'FOX Training', territories: ['Ventas'], method_stages: ['Diagnóstico', 'Aplicación', 'Medición'], formats: ['Taller', 'Acompañamiento'], economic_model: 'Integral', scope: '24 horas para 12 asesores en 2 sedes + medición de conversión a 60 días', promise: 'Subir la tasa de cierre del piso de venta con línea base y medición a 60 días' }, cx_moments: { primer_contacto: true, escucha: true, personalizacion: true, claridad: true }, discovery: { que: 'Resultados desiguales entre agencias', costo: 'Metas no cumplidas en 3 de 5 agencias', decide: 'Dirección general con gerencia comercial', validated: true, validated_at: T(-30) } });
  hist(o1, [['s01', T(-58), 'Referencia de evento; acepta explorar'], ['s02', T(-50), 'Confirma encaje y agenda discovery'], ['s03', T(-41), 'Sesión de descubrimiento con gerente comercial'], ['s04', T(-27), 'Valida alcance preliminar por correo'], ['s05', T(-12), 'Propuesta v2 presentada en reunión; revisarán con dirección']]);
  aos(o1, [5, 5, 4, 3, 4, 4], T(-26));
  link(o1, 'gs1', ['detector', 'promotor', 'evaluador'], 'a_favor', 'alta', 'directo');
  link(o1, 'gs2', ['comprador', 'autorizador'], 'neutra', 'alta', 'indirecto');
  put('proposals', { opportunity_id: o1.id, version: 1, status: 'reemplazada', scope: '18 horas, 8 asesores', value_net: 150000, iva: 24000, presented_at: T(-15), conditions: '100% anticipado', currency: 'MXN', date: T(-15) });
  put('proposals', { opportunity_id: o1.id, version: 2, status: 'en_revision', scope: '24 horas para 12 asesores en 2 sedes + medición a 60 días', exclusions: 'Viáticos fuera de Chihuahua', value_net: 180000, iva: 28800, presented_at: T(-12), review_date: T(4), conditions: '50% anticipo, 50% contra entrega', promise: 'Subir tasa de cierre con línea base y medición a 60 días', currency: 'MXN', objections: 'Dudan de dedicar 24 horas fuera de piso', agreements: 'Sesiones en horario de baja afluencia', hours: [{ activity: 'Facilitación', profile: 'senior', hours: 24 }, { activity: 'Diagnóstico', profile: 'senior', hours: 6 }, { activity: 'Medición y seguimiento', profile: 'jr', hours: 8 }], date: T(-12) });
  act(o1, T(-12), 'avance', 'avance', 'Reunión presencial', 'Presentación de propuesta v2; acordaron revisión con dirección', 'avance', 'explicita');
  act(o1, T(-6), 'valor', 'facilitacion', 'Correo', 'Resumen ejecutivo de una página para que la gerente lo lleve a dirección', 'respondio', 'explicita');
  task(o1, 'Enviar calendario tentativo por sede', 'arewa', T(-2), 'cumplido', T(-3));
  task(o1, 'Confirmar fecha de comité de dirección', 'comprador', T(3), 'pendiente');

  /* 2 · Comercial Nogal: discovery, comité amplio, sin autorizador */
  const o2 = opp('o2', 'cn', { name: 'Desarrollo de gerentes de tienda', opened_at: T(-35), stage: 's03', acquisition_channel: 'Referido', value_net: null, expected_close: null, close_unknown: true, problem: 'Gerentes de tienda recién promovidos sin herramientas para dirigir', impact: null, desired_result: null, triggers: ['Nuevos mandos', 'Rotación'], main_trigger: 'Nuevos mandos', next_step: 'Segunda sesión de descubrimiento con operaciones', next_step_due: T(-3), discovery: { que: 'Nuevos gerentes sin método', quien: '14 gerentes de tienda' } });
  hist(o2, [['s01', T(-35), 'Referido por cliente; acepta llamada'], ['s02', T(-28), 'Confirma interés y presupuesto anual de capacitación'], ['s03', T(-20), 'Primera sesión de descubrimiento']]);
  aos(o2, [5, 4, null, 3, null, 3], T(-27));
  link(o2, 'cn1', ['detector', 'buscador', 'evaluador'], 'a_favor', 'media', 'directo');
  link(o2, 'cn2', ['implementador'], 'desconocida', 'alta', 'indirecto');
  link(o2, 'cn3', ['beneficiario'], 'a_favor', 'baja', 'directo');
  act(o2, T(-20), 'interaccion', 'consultivo', 'Reunión virtual', 'Discovery con RH: mapa de gerentes nuevos y rotación', 'respondio', 'explicita');
  act(o2, T(-18), 'valor', 'consultivo', 'Correo', 'Resumen de hallazgos y tres preguntas pendientes', 'sin_respuesta', 'explicita');
  task(o2, 'Enviar resumen de hallazgos corregido', 'arewa', T(-5), 'pendiente');

  /* 3 · Clínica Bugambilia: espera acordada, ciclo largo */
  const o3 = opp('o3', 'cb', { name: 'Comunicación ejecutiva para socios', opened_at: T(-80), stage: 's04', acquisition_channel: 'Networking', value_net: 95000, expected_close: T(45), problem: 'Socios con conflicto en reuniones y decisiones que no se ejecutan', impact: 'Retrasos en apertura de segunda clínica', desired_result: 'Reuniones con acuerdos ejecutables y seguimiento', triggers: ['Conflicto', 'Crecimiento'], main_trigger: 'Conflicto', next_step: 'Retomar en la fecha acordada', next_step_due: T(19), next_step_agreed: true, wait_until: T(19), wait_reason: 'Cierre fiscal; pidió retomar después del día 20', wait_set_at: T(-11), solution: { kind: 'a_medida', program: 'Proyecto a medida', territories: ['Comunicación', 'Liderazgo'], method_stages: ['Diseño', 'Aplicación'], formats: ['Taller', 'Coaching'], economic_model: 'Puntual', scope: '3 talleres + 4 sesiones de coaching a socios', promise: 'Acuerdos con dueño y fecha en el 80% de las reuniones de socios' } });
  hist(o3, [['s01', T(-80), 'Contacto en evento empresarial'], ['s02', T(-72), 'Acepta conversación'], ['s03', T(-60), 'Discovery con socio director'], ['s04', T(-40), 'Confirma pertinencia del alcance por WhatsApp']]);
  aos(o3, [4, 4, 3, 4, 3, 2], T(-40));
  link(o3, 'cb1', ['detector', 'promotor', 'comprador', 'autorizador'], 'a_favor', 'alta', 'directo');
  act(o3, T(-40), 'avance', 'avance', 'WhatsApp', 'Confirma que el alcance preliminar le hace sentido', 'avance', 'explicita');
  act(o3, T(-11), 'interaccion', 'relacional', 'Llamada', 'Pide esperar al cierre fiscal; acordamos retomar el día 20', 'respondio', 'explicita');

  /* 4 · Seminuevos Sierra Alta: Meta Ads → transaccional, salto justificado, ganado */
  const ld1 = put('leads', { company: 'Seminuevos Sierra Alta', contact_name: 'Iván Meraz', phone: ct.ss1.phone, email: ct.ss1.email, channel: 'Meta Ads', campaign_id: camp1.id, adset: 'Dirección comercial', ad: 'Video vendedores estrella', utm_source: 'facebook', utm_medium: 'paid', utm_campaign: 'directores-desempeno', external_id: 'DEMO-L-001', status: 'convertido', entered_at: ts(T(-40), 11), first_response_at: ts(T(-40), 12), need: 'Taller para sus 6 asesores', valid: true, owner, account_id: acc.ss.id, contact_id: ct.ss1.id });
  const o4 = opp('o4', 'ss', { id: 'op-' + ld1.id, name: 'Taller de cierre para asesores', opened_at: T(-39), stage: 'won', status: 'ganada', sales_motion: 'transaccional', acquisition_channel: 'Meta Ads', source_lead_id: ld1.id, campaign_id: camp1.id, value_net: 30000, expected_close: T(-25), closed_at: T(-26), problem: 'Asesores no dan seguimiento a prospectos', impact: 'Pierde prospectos de la página', desired_result: 'Seguimiento sistemático', next_step: null, next_step_due: null, solution: { kind: 'catalogo', program: 'FOX Training', territories: ['Ventas'], method_stages: ['Aplicación'], formats: ['Taller'], economic_model: 'Puntual', scope: '12 horas, 5 asesores', promise: 'Registro de seguimiento en el 100% de prospectos' }, acceptance_doc: 'Orden de compra firmada (DEMO)' });
  put('leads', Object.assign(D.leads[ld1.id], { opportunity_id: o4.id }));
  hist(o4, [['s01', T(-39), 'Lead de Meta Ads con necesidad concreta'], ['s04', T(-38), 'En una sola llamada validó necesidad, encaje y alcance', 'salto', 'Venta puntual: evidencia obtenida en la misma conversación', ['s02', 's03']], ['s05', T(-35), 'Propuesta enviada y comentada por WhatsApp'], ['won', T(-26), 'Orden de compra firmada', 'cierre', null, ['s06', 's07']]]);
  aos(o4, [4, 4, 3, 5, 4, 5], T(-38));
  link(o4, 'ss1', ['detector', 'comprador', 'autorizador'], 'a_favor', 'alta', 'directo');
  const p4 = put('proposals', { opportunity_id: o4.id, version: 1, status: 'aceptada', scope: '12 horas, 5 asesores', value_net: 30000, iva: 4800, presented_at: T(-35), accepted_at: T(-26), conditions: '100% anticipado', currency: 'MXN', date: T(-35) });
  put('contracts', { id: 'ct-' + o4.id, opportunity_id: o4.id, account_id: acc.ss.id, proposal_id: p4.id, value_net: 30000, contracted_at: T(-26), acceptance_doc: 'Orden de compra firmada (DEMO)', handoff_status: 'pendiente de proyecto', payload: { account: { name: acc.ss.name }, value_net: 30000, problem: o4.problem, solution: o4.solution, sales_motion: 'transaccional', acquisition_channel: 'Meta Ads' }, date: T(-26) });
  act(o4, T(-38), 'avance', 'avance', 'Llamada', 'Llamada de descubrimiento y validación en una sola conversación', 'avance', 'explicita');

  /* 5 · Motores del Desierto: cliente con expansión (ganado previo + nueva oportunidad) */
  const o5 = opp('o5', 'md', { name: 'Programa Evolución para gerente de ventas', opened_at: T(-150), stage: 'won', status: 'ganada', acquisition_channel: 'Referido', value_net: 120000, closed_at: T(-95), expected_close: T(-95), problem: 'Gerente de ventas recién promovido', impact: 'Equipo sin seguimiento', desired_result: 'Gerente con rutina de dirección', solution: { kind: 'catalogo', program: 'Evolución', territories: ['Liderazgo'], method_stages: ['Diagnóstico', 'Aplicación', 'Medición'], formats: ['Coaching'], economic_model: 'Integral', promise: 'Rutina semanal de seguimiento instalada' }, acceptance_doc: 'Contrato firmado (DEMO)' });
  hist(o5, [['s01', T(-150), 'Referido'], ['s03', T(-140), 'Discovery', 'salto', 'Referido con necesidad clara', ['s02']], ['s05', T(-120), 'Propuesta'], ['s06', T(-110), 'Negociación de calendario'], ['won', T(-95), 'Contrato firmado', 'cierre', null, ['s07']]]);
  put('contracts', { id: 'ct-' + o5.id, opportunity_id: o5.id, account_id: acc.md.id, value_net: 120000, contracted_at: T(-95), acceptance_doc: 'Contrato firmado (DEMO)', handoff_status: 'en proyecto', payload: { account: { name: acc.md.name }, value_net: 120000 }, date: T(-95) });
  const o6 = opp('o6', 'md', { name: 'FOX Training para piso de venta', opened_at: T(-21), stage: 's02', sales_motion: 'expansion', account_type: 'existente', acquisition_channel: 'Referido', previous_opportunity_id: o5.id, previous_contract_id: 'ct-' + o5.id, value_net: 80000, expected_close: T(40), problem: 'Tras el programa del gerente, el equipo necesita método común', triggers: ['Metas no alcanzadas'], main_trigger: 'Metas no alcanzadas', next_step: 'Agendar discovery con gerente y 2 asesores', next_step_due: T(1) });
  hist(o6, [['s01', T(-21), 'Gerente propone extender al equipo'], ['s02', T(-14), 'Directora confirma interés y ventana en el trimestre']]);
  aos(o6, [5, 4, 3, 4, 4, 3], T(-14));
  link(o6, 'md1', ['comprador', 'autorizador'], 'a_favor', 'alta', 'directo');
  link(o6, 'md2', ['detector', 'promotor', 'implementador'], 'a_favor', 'media', 'directo');
  act(o6, T(-14), 'interaccion', 'consultivo', 'Reunión presencial', 'Revisión de resultados del programa anterior y nueva necesidad', 'respondio', 'explicita');
  task(o6, 'Compartir resultados del programa del gerente', 'arewa', T(2), 'pendiente');

  /* 7 · Alianza CELIDERH con valor total ≠ parte Arewá */
  const o7 = opp('o7', 'dm', { name: 'Liderazgo de supervisores (alianza)', opened_at: T(-44), stage: 's06', sales_motion: 'alianza', acquisition_channel: 'CELIDERH', partner_name: 'CELIDERH', partner_agreement: 'Reparto por proyecto pendiente de confirmar por escrito; Arewá factura su parte', value_total: 160000, value_net: 90000, expected_close: T(9), problem: 'Supervisores de turno con problemas de comunicación', impact: 'Errores de coordinación entre turnos', desired_result: 'Entregas de turno estructuradas', triggers: ['Coordinación'], main_trigger: 'Coordinación', next_step: 'Llamada para cerrar fechas con planta', next_step_due: T(2), next_step_agreed: true, solution: { kind: 'a_medida', program: 'Proyecto a medida', territories: ['Comunicación', 'Liderazgo'], method_stages: ['Diseño', 'Aplicación'], formats: ['Taller'], economic_model: 'Puntual', scope: '4 talleres para 20 supervisores', promise: 'Formato de entrega de turno usado en el 90% de turnos' } });
  hist(o7, [['s01', T(-44), 'Socio comparte necesidad de cliente'], ['s02', T(-40), 'Encaje confirmado con socio y cliente'], ['s03', T(-33), 'Discovery en planta'], ['s04', T(-25), 'Validación de alcance'], ['s05', T(-18), 'Propuesta conjunta presentada'], ['s06', T(-10), 'Gerente confirma que la eligieron; negocian fechas']]);
  aos(o7, [4, 5, 4, 3, 4, 4], T(-25));
  link(o7, 'dm1', ['detector', 'promotor', 'implementador'], 'a_favor', 'media', 'directo');
  put('proposals', { opportunity_id: o7.id, version: 1, status: 'en_revision', scope: '4 talleres para 20 supervisores', value_net: 90000, value_total_client: 160000, iva: 14400, presented_at: T(-18), conditions: 'Según acuerdo con socio', currency: 'MXN', date: T(-18) });
  act(o7, T(-10), 'avance', 'avance', 'Llamada', 'Confirman elección; falta acordar fechas con planta', 'avance', 'explicita');
  put('frictions', { opportunity_id: o7.id, kind: 'Tiempo de respuesta', text: 'El cliente esperó 3 días la propuesta conjunta', date: T(-16), resolved: false });

  /* 8 · Ferretera La Cumbre: detectada desde Meta Ads, AOS incompleto */
  const ld2 = put('leads', { company: 'Ferretera La Cumbre', contact_name: 'Sergio Domínguez', phone: ct.fc1.phone, channel: 'Meta Ads', campaign_id: camp1.id, adset: 'Dirección comercial', ad: 'Carrusel método', utm_source: 'facebook', utm_medium: 'paid', utm_campaign: 'directores-desempeno', external_id: 'DEMO-L-002', status: 'convertido', entered_at: ts(T(-9), 16), first_response_at: ts(T(-8), 10), need: 'Mostradores que no venden complementos', valid: true, owner, account_id: acc.fc.id, contact_id: ct.fc1.id });
  const o8 = opp('o8', 'fc', { id: 'op-' + ld2.id, name: 'Venta en mostrador', opened_at: T(-8), stage: 's01', sales_motion: 'transaccional', acquisition_channel: 'Meta Ads', source_lead_id: ld2.id, campaign_id: camp1.id, value_net: null, problem: 'Mostradores que no venden complementos', next_step: 'Llamada de 20 minutos', next_step_due: T(0) });
  put('leads', Object.assign(D.leads[ld2.id], { opportunity_id: o8.id }));
  hist(o8, [['s01', T(-8), 'Lead con necesidad concreta y contacto']]);
  aos(o8, [3, 3, null, null, null, null], T(-8));
  link(o8, 'fc1', ['detector', 'comprador', 'autorizador'], 'desconocida', 'alta', 'directo');

  /* 9 · Agencia Camino Real: comprometido */
  const o9 = opp('o9', 'ac', { name: 'Seguimiento de prospectos en seminuevos', opened_at: T(-30), stage: 's07', acquisition_channel: 'Evento', value_net: 45000, expected_close: T(5), problem: 'Prospectos de seminuevos sin seguimiento', impact: 'Inventario con más de 60 días', desired_result: 'Seguimiento a 100% de prospectos en 48 h', next_step: 'Recibir orden de compra', next_step_due: T(3), next_step_agreed: true, acceptance_evidence: 'Correo de la gerente: «Adelante con la propuesta, mando OC esta semana»', acceptance_at: T(-2), solution: { kind: 'catalogo', program: 'FOX Training', territories: ['Ventas'], method_stages: ['Aplicación'], formats: ['Taller'], economic_model: 'Puntual', scope: '12 horas', promise: 'Seguimiento a 100% de prospectos en 48 h' } });
  hist(o9, [['s01', T(-30), 'Conversación en evento'], ['s02', T(-27), 'Acepta reunión'], ['s03', T(-22), 'Discovery'], ['s04', T(-18), 'Valida alcance'], ['s05', T(-12), 'Propuesta presentada'], ['s06', T(-6), 'Negociación de fechas'], ['s07', T(-2), 'Aceptación explícita por correo']]);
  aos(o9, [5, 4, 4, 4, 4, 5], T(-20));
  link(o9, 'ac1', ['detector', 'promotor', 'comprador', 'autorizador'], 'a_favor', 'alta', 'directo');
  put('proposals', { opportunity_id: o9.id, version: 1, status: 'en_revision', scope: '12 horas para 5 asesores', value_net: 45000, iva: 7200, presented_at: T(-12), conditions: '100% anticipado', currency: 'MXN', date: T(-12) });
  task(o9, 'Mandar checklist de alta de proveedor', 'arewa', T(-1), 'cumplido', T(-1));
  task(o9, 'Emitir orden de compra', 'comprador', T(3), 'pendiente');

  /* 10 · Tiendas Aldama: calificada, estancada */
  const o10 = opp('o10', 'ta', { name: 'Diagnóstico Arewá para red de tiendas', opened_at: T(-40), stage: 's02', acquisition_channel: 'Prospección', value_net: 60000, expected_close: T(25), problem: 'Ventas por debajo de meta en 6 de 11 tiendas', triggers: ['Metas no alcanzadas'], main_trigger: 'Metas no alcanzadas', next_step: 'Enviar propuesta de fecha para diagnóstico', next_step_due: T(6) });
  hist(o10, [['s01', T(-40), 'Prospección con director comercial'], ['s02', T(-33), 'Confirma interés en diagnóstico']]);
  aos(o10, [5, 3, 3, 3, 3, 2], T(-33));
  link(o10, 'ta1', ['detector', 'evaluador'], 'neutra', 'alta', 'directo');
  act(o10, T(-33), 'interaccion', 'consultivo', 'Llamada', 'Llamada de calificación', 'respondio', 'plausible');
  act(o10, T(-25), 'intento', null, 'WhatsApp', 'Mensaje para agendar; sin respuesta', 'sin_respuesta', 'plausible');

  /* 11 · Constructora Pinos: en pausa */
  const o11 = opp('o11', 'cp', { name: 'Comunicación obra-oficina', opened_at: T(-90), stage: 's03', status: 'pausada', acquisition_channel: 'Orgánico', value_net: 70000, expected_close: T(60), problem: 'Errores por comunicación entre obra y oficina', pause_reason: 'Presupuesto', pause_permission: 'si', pause_trigger: 'Aprobación del presupuesto 2027', pause_review: T(30), paused_at: T(-20), next_step: 'Revisar detonante', next_step_due: T(30) });
  hist(o11, [['s01', T(-90), 'Contacto por contenido orgánico'], ['s02', T(-80), 'Acepta conversar'], ['s03', T(-60), 'Discovery'], ['s03', T(-20), null, 'estado', 'Pausa/nurturing: Presupuesto']]);
  aos(o11, [3, 4, 3, 3, 2, 1], T(-60));
  link(o11, 'cp1', ['detector', 'evaluador'], 'a_favor', 'media', 'directo');

  /* 12 · Despacho Torres Ruiz: perdida con aprendizaje */
  const o12 = opp('o12', 'tr', { name: 'Presentaciones ejecutivas para socios', opened_at: T(-70), stage: 'lost', status: 'perdida', acquisition_channel: 'Referido', value_net: 40000, closed_at: T(-15), loss_reason: 'Prioridad o momento', loss_learning: 'Propusimos antes de confirmar quién autorizaba', keep_contact: 'si', problem: 'Socios con presentaciones poco claras' });
  hist(o12, [['s01', T(-70), 'Referido'], ['s02', T(-64), 'Interés'], ['s03', T(-55), 'Discovery'], ['s05', T(-40), 'Propuesta', 'salto', 'Pidieron propuesta directa', ['s04']], ['lost', T(-15), null, 'cierre', 'Prioridad o momento']]);
  aos(o12, [3, 3, 2, 2, 3, 2], T(-55));
  link(o12, 'tr1', ['detector', 'evaluador'], 'neutra', 'media', 'directo');
  const o13 = opp('o13', 'cv', { name: 'Admisiones consultivas', opened_at: T(-120), stage: 'lost', status: 'perdida', acquisition_channel: 'Prospección', value_net: 55000, closed_at: T(-60), loss_reason: 'Presupuesto', loss_learning: 'Sin partida asignada hasta el siguiente ciclo escolar', keep_contact: 'si', problem: 'Baja conversión de admisiones' });
  hist(o13, [['s01', T(-120), 'Prospección'], ['s02', T(-110), 'Interés'], ['s03', T(-100), 'Discovery'], ['s04', T(-85), 'Alcance'], ['s05', T(-75), 'Propuesta'], ['lost', T(-60), null, 'cierre', 'Presupuesto']]);
  const o14 = opp('o14', 'ss', { name: 'Taller de negociación (no avanzó)', opened_at: T(-25), stage: 'lost', status: 'perdida', sales_motion: 'transaccional', acquisition_channel: 'Meta Ads', value_net: 18000, closed_at: T(-5), loss_reason: 'Precio', loss_learning: 'Comparó con curso en línea; no vio diferencia de método', keep_contact: 'si', problem: 'Negociación con clientes de crédito' });
  hist(o14, [['s01', T(-25), 'Interés por WhatsApp'], ['s05', T(-20), 'Propuesta rápida', 'salto', 'Pidió precio en la primera conversación', ['s02', 's03', 's04']], ['lost', T(-5), null, 'cierre', 'Precio']]);

  /* 15 · Comercial Nogal: Frontline en solución validada */
  const o15 = opp('o15', 'cn', { name: 'Frontline para cajas y piso', opened_at: T(-26), stage: 's04', acquisition_channel: 'Referido', account_type: 'nuevo', value_net: 140000, expected_close: T(55), problem: 'Quejas de clientes por trato en cajas', impact: 'Calificación de servicio bajó 12 puntos', desired_result: 'Protocolo de servicio aplicado en todas las sucursales', triggers: ['Servicio deficiente'], main_trigger: 'Servicio deficiente', next_step: 'Presentar alcance preliminar a operaciones', next_step_due: T(8), solution: { kind: 'catalogo', program: 'Frontline', territories: ['Comunicación'], method_stages: ['Diseño', 'Aplicación', 'Medición'], formats: ['Taller', 'Evaluación'], economic_model: 'Integral', scope: 'Formación de 60 cajeros en 4 grupos + cliente incógnito', promise: 'Recuperar la calificación de servicio en 90 días' } });
  hist(o15, [['s01', T(-26), 'Detectada en discovery de otra necesidad'], ['s02', T(-24), 'RH confirma prioridad'], ['s03', T(-17), 'Discovery con operaciones'], ['s04', T(-6), 'RH confirma pertinencia del alcance']]);
  aos(o15, [5, 5, 4, 3, 3, 3], T(-6));
  link(o15, 'cn1', ['promotor', 'evaluador'], 'a_favor', 'media', 'directo');
  link(o15, 'cn2', ['implementador', 'autorizador'], 'neutra', 'alta', 'indirecto');
  act(o15, T(-6), 'avance', 'avance', 'Reunión virtual', 'RH valida pertinencia y alcance preliminar', 'avance', 'explicita');
  act(o15, T(-6), 'avance', 'avance', 'Correo', 'RH valida pertinencia y alcance preliminar', 'avance', 'explicita'); // duplicado por otro canal: no suma al VFS

  // leads abiertos (algunos con calificación AOS inicial)
  const lsc = arr => ({ scores: Object.fromEntries(A.AOS_FACTORS.map((f, i) => [f.k, { v: arr[i], ev: arr[i] === null ? null : 'Lo dijo el cliente', date: arr[i] === null ? null : T(-2) }])), source: 'Lo dijo el cliente', at: T(-2) });
  put('leads', { aos: lsc([4, null, null, null, null, null]), company: 'Refaccionaria Del Valle', contact_name: 'Rosa Galindo', email: 'rosa.galindo@ejemplo-demo.mx', phone: '614 555 2201', channel: 'Meta Ads', campaign_id: camp2.id, adset: 'Recursos Humanos', ad: 'Mandos medios', utm_source: 'facebook', utm_medium: 'paid', utm_campaign: 'rh-liderazgo', external_id: 'DEMO-L-003', status: 'nuevo', entered_at: ts(T(-1), 10), first_response_at: null, need: 'Supervisores sin liderazgo', valid: true, owner });
  put('leads', { company: 'Óptica Central', contact_name: 'Luis Pacheco', email: 'luis.pacheco@ejemplo-demo.mx', phone: '614 555 2202', channel: 'Meta Ads', campaign_id: camp2.id, adset: 'Recursos Humanos', ad: 'Mandos medios', external_id: 'DEMO-L-004', status: 'contactado', entered_at: ts(T(-6), 9), first_response_at: ts(T(-6), 10), need: 'Capacitación de vendedores', valid: true, owner });
  put('leads', { company: '', contact_name: 'prueba prueba', email: 'xx@xx.com', channel: 'Meta Ads', campaign_id: camp1.id, external_id: 'DEMO-L-005', status: 'descalificado', discard_reason: 'Datos inválidos o spam', entered_at: ts(T(-20), 13), first_response_at: ts(T(-20), 14), valid: false, owner });
  put('leads', { company: 'Hotel Barrancas', contact_name: 'Gabriela Ochoa', email: 'gabriela.ochoa@ejemplo-demo.mx', channel: 'Meta Ads', campaign_id: camp1.id, external_id: 'DEMO-L-006', status: 'nurturing', nurturing_reason: 'Momento', nurturing_review: T(25), entered_at: ts(T(-33), 12), first_response_at: ts(T(-33), 13), need: 'Servicio en recepción', valid: true, owner });
  put('leads', { aos: lsc([4, 4, null, null, null, 3]), company: 'Grupo Lerdo', contact_name: 'Arturo Mena', phone: '614 555 2207', channel: 'Referido', status: 'pendiente', entered_at: ts(T(-2), 17), need: 'Dirección comercial sin seguimiento', valid: true, owner, referred_by: 'Laura Ibarra' });
  put('leads', { aos: lsc([3, 3, 2, null, null, null]), company: 'Muebles Norteños', contact_name: 'Karla Ruiz', email: 'karla.ruiz@ejemplo-demo.mx', channel: 'Orgánico', status: 'conversacion', entered_at: ts(T(-4), 11), first_response_at: ts(T(-4), 15), need: 'Mostrador y ventas', valid: true, owner, next_action: 'Proponer llamada', next_action_due: T(1) });

  // experiencia de compra (encuesta voluntaria)
  put('cx_feedback', { opportunity_id: o4.id, moment: 'cierre_ganado', invited_at: T(-25), responded_at: T(-23), understood: 5, pertinent: 5, clear: 4, easy: 5, trust: 5, csat: 5, comment: 'Muy claro desde la primera llamada', date: T(-23) });
  put('cx_feedback', { opportunity_id: o5.id, moment: 'cierre_ganado', invited_at: T(-94), responded_at: T(-90), understood: 5, pertinent: 4, clear: 4, easy: 4, trust: 5, csat: 4, comment: 'Ayudó el resumen para dirección', date: T(-90) });
  put('cx_feedback', { opportunity_id: o12.id, moment: 'cierre_perdido', invited_at: T(-15), responded_at: T(-12), understood: 4, pertinent: 3, clear: 4, easy: 3, trust: 4, csat: 3, comment: 'La propuesta llegó antes de que lo platicáramos con todos los socios', date: T(-12) });
  put('cx_feedback', { opportunity_id: o13.id, moment: 'cierre_perdido', invited_at: T(-60), date: T(-60) });
  put('cx_feedback', { opportunity_id: o14.id, moment: 'cierre_perdido', invited_at: T(-5), responded_at: T(-4), understood: 3, pertinent: 3, clear: 4, easy: 4, trust: 4, comment: null, date: T(-4) });
  put('cx_feedback', { opportunity_id: o1.id, moment: 'propuesta', invited_at: T(-11), date: T(-11) });

  // metas comerciales DEMO (no son metas aprobadas)
  for (let m = -3; m <= 3; m++) { const k = A.monthKey(A.addMonths(today, m)); put('targets', { id: 'demo-target-' + k, period: k, target_net: 150000, version: 1, note: 'Meta DEMO, no aprobada', date: k + '-01' }); }
  /* ---------- Finanzas DEMO (ficticio): ventas ganadas, facturas, cobros, gastos, cierres ---------- */
  const cts = id2 => D.contracts['ct-' + id2];
  Object.assign(cts(o4.id), { line: 'arewa', billing: 'factura', credit_days: 15, start_date: T(-24), end_date: T(-10), est_hours: 12, est_variable: 18000 });
  Object.assign(cts(o5.id), { line: 'arewa', billing: 'factura', credit_days: 30, start_date: T(-90), end_date: T(-5), est_hours: 40, est_variable: 48000 });
  const won = (k, a, name, value, d0, extra, c) => {
    const o = opp(k, a, Object.assign({ name, stage: 'won', status: 'ganada', opened_at: A.addDays(d0, -20), closed_at: d0, expected_close: d0, value_net: value, acquisition_channel: 'Referido', acceptance_doc: 'Correo de aceptación (DEMO)', next_step: null, next_step_due: null }, extra));
    hist(o, [['s01', A.addDays(d0, -20), 'Alta (DEMO)'], ['won', d0, 'Aceptación documentada (DEMO)', 'cierre']]);
    put('contracts', Object.assign({ id: 'ct-' + o.id, opportunity_id: o.id, account_id: o.account_id, value_net: value, contracted_at: d0, acceptance_doc: 'Correo de aceptación (DEMO)', handoff_status: 'pendiente de proyecto', payload: { account: { name: acc[a].name }, value_net: value, problem: extra.problem || null, solution: extra.solution || {} }, date: d0 }, c));
    return o;
  };
  const oC1 = won('c1', 'tr', 'CORE Leader para directora de despacho', 20000, T(-40), { line: 'core', problem: 'Presenta resultados a socios sin estructura', solution: { kind: 'catalogo', program: 'CORE Leader', territories: ['Comunicación'] } }, { line: 'core', billing: 'factura', credit_days: 0, start_date: T(-38), end_date: T(30), est_hours: 10, est_variable: 12000 });
  const oC2 = won('c2', 'fc', 'CORE Mentoring · 4 sesiones', 8000, T(-12), { line: 'core', sales_motion: 'transaccional', problem: 'Quiere presentar en la cámara de comercio', solution: { kind: 'catalogo', program: 'CORE Mentoring', territories: ['Comunicación'] } }, { line: 'core', billing: 'efectivo', credit_days: 30, start_date: T(-10), end_date: T(18), est_hours: 4, est_variable: 4800 });
  const oA3 = won('a3', 'ta', 'Frontline para mostrador', 64000, T(-50), { problem: 'Trato desigual en mostrador', solution: { kind: 'catalogo', program: 'Frontline', territories: ['Comunicación'] } }, { line: 'arewa', billing: 'factura', credit_days: 30, start_date: T(-45), end_date: T(40), est_hours: 16, est_variable: 24000 });
  const oA4 = won('a4', 'cp', 'Diagnóstico Arewá de piso de venta', 25000, T(-9), { problem: 'No saben por qué bajó la conversión', solution: { kind: 'catalogo', program: 'Diagnóstico Arewá', territories: ['Ventas'] } }, { line: 'arewa', billing: 'factura', credit_days: 15, start_date: T(-5), end_date: T(25), est_hours: 12, est_variable: 9600 });
  Object.assign(acc.ss, { rfc: 'SSA200101AB1', legal_name: 'Seminuevos Sierra Alta SA de CV' }); Object.assign(acc.md, { rfc: 'MDE150301CD2', legal_name: 'Motores del Desierto SA de CV' });
  Object.assign(acc.ta, { rfc: 'TAL180505EF3', legal_name: 'Tiendas Aldama SA de CV' }); Object.assign(acc.cp, { rfc: 'CPI090909GH4', legal_name: 'Constructora Pinos SA de CV' });
  const inv = (ctId, n, d, sub, ret, metodo, credit, extra) => { const iva = Math.round(sub * 0.16 * 100) / 100; const c = D.contracts[ctId]; const a = Object.values(D.accounts).find(x => x.id === c.account_id) || {}; return put('invoices', Object.assign({ id: 'inv-DEMO-' + n, uuid: `DEMO0000-0000-4000-8000-${String(n).padStart(12, '0')}`, serie: 'A', folio: String(100 + n), issued_at: d, contract_id: ctId, opportunity_id: c.opportunity_id, account_id: c.account_id, rfc_receptor: a.rfc || 'XAXX010101000', receptor: a.legal_name || a.name, subtotal: sub, iva, retenciones: ret, total: Math.round((sub + iva - ret) * 100) / 100, metodo, forma: metodo === 'PUE' ? '03' : '99', status: 'vigente', due_date: A.addDays(d, credit), xml_name: `A${100 + n}.xml`, pdf_name: `A${100 + n}.pdf`, file_ref: null, source: 'xml', date: d }, extra || {})); };
  const pay = (i, d, amount, extra) => put('payments', Object.assign({ contract_id: i.contract_id, invoice_id: i.id, amount: amount ?? i.total, date: d, method: 'Transferencia', source: i.metodo === 'PUE' ? 'PUE' : 'complemento' }, extra || {}));
  pay(inv('ct-' + o4.id, 1, T(-24), 30000, 375, 'PUE', 15), T(-22));
  pay(inv('ct-' + o5.id, 2, T(-92), 60000, 750, 'PUE', 30), T(-90));
  inv('ct-' + o5.id, 3, T(-20), 60000, 750, 'PPD', 30);
  pay(inv('ct-' + oC1.id, 4, T(-38), 20000, 0, 'PUE', 0), T(-37));
  inv('ct-' + oA3.id, 5, T(-45), 64000, 800, 'PPD', 30);
  put('payments', { contract_id: 'ct-' + oC2.id, invoice_id: null, amount: 4000, date: T(-10), method: 'Efectivo', source: 'manual' });
  const bank = put('cash_accounts', { name: 'Banco Arewá (DEMO)', kind: 'banco', opening_balance: 168000, opening_date: T(-35), history: [], date: T(-35) });
  for (let m = 2; m >= 0; m--) {
    const s = A.monthStart(A.addMonths(today, -m)), dd = n => (A.addDays(s, n) > today ? today : A.addDays(s, n));
    if (A.addDays(s, 1) > today && m > 0) continue;
    const ex = (n, category, concept, total, inv2, kind, extra) => put('expenses', Object.assign({ date: dd(n), category, concept, total, subtotal: inv2 ? Math.round(total / 1.16 * 100) / 100 : total, iva: inv2 ? Math.round((total - total / 1.16) * 100) / 100 : 0, has_invoice: !!inv2, kind: kind || 'estructura', account_id: bank.id }, extra || {}));
    ex(1, 'Software y suscripciones', 'Suscripciones (DEMO)', 3200, true); ex(2, 'Teléfono e internet', 'Telefonía (DEMO)', 899, true);
    if (m > 0) { ex(4, 'Contabilidad y legal', 'Honorarios contables (DEMO)', 4500, true); ex(6, 'Marketing y publicidad', 'Meta Ads (DEMO)', [6000, 5400, 0][m], true); ex(9, 'Oficina y equipo', 'Coworking (DEMO)', 8500, true); ex(12, 'Transporte y viáticos', 'Gasolina (DEMO)', 2400, false); ex(20, 'Comisiones bancarias', 'Comisiones (DEMO)', 150, false); }
  }
  put('expenses', { date: T(-30), category: 'Facilitador externo', concept: 'Co-facilitación Frontline (DEMO)', total: 8000, subtotal: 8000, iva: 0, has_invoice: false, kind: 'directo', opportunity_id: oA3.id, account_id: bank.id });
  put('owner_pay', { kind: 'fijo', amount: 20000, date: T(-33), account_id: bank.id }); put('owner_pay', { kind: 'fijo', amount: 20000, date: T(-3), account_id: bank.id }); put('owner_pay', { kind: 'variable', amount: 8000, date: T(-3), account_id: bank.id });
  // cierre de hace dos meses (cerrado); el del mes pasado queda pendiente para ver la alerta
  const k2 = A.addMonths(A.monthStart(today), -2).slice(0, 7), items = {};
  for (const c of Object.values(D.contracts)) if (c.start_date && c.start_date <= A.monthEnd(k2 + '-01')) items[c.id] = { pct: A.fin.suggestPct(c, A.monthEnd(k2 + '-01')), over_hours: false };
  put('closes', { id: 'cierre-' + k2, month: k2, items, closed: true, closed_at: ts(A.addDays(A.monthEnd(k2 + '-01'), 2), 9), actor: owner, date: k2 + '-28' });

  D.config.main = Object.assign(A.clone(A.DEFAULT_CONFIG), { id: 'main', birthdays: true, demo: true });
  return D;
};
})();
