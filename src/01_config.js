/* Arewá CRM · configuración inicial (parámetros configurables, no calibrados) */
(function () {
const A = globalThis.A;

A.STAGES = [
  { id: 's01', n: '01', name: 'Oportunidad detectada', short: 'Detectada', p: 0.10,
    entry: 'Necesidad potencial identificada y contacto asociado', exit: 'El comprador acepta explorar', next: 'Acordar conversación',
    seller: 'Contacto contextual y breve', deliver: 'Respuesta clara, sin pitch masivo', cx: 'Primer contacto rápido y pertinente',
    checklist: ['Contacto asociado y canal registrados', 'Necesidad potencial escrita en una frase', 'Siguiente acción con fecha'] },
  { id: 's02', n: '02', name: 'Oportunidad calificada', short: 'Calificada', p: 0.20,
    entry: 'Interés en conversar', exit: 'Necesidad y encaje razonables; viabilidad preliminar', next: 'Agendar descubrimiento',
    seller: 'Confirmar encaje y expectativa', deliver: 'Agenda y propósito de la conversación', cx: 'Expectativa clara de la conversación',
    checklist: ['AOS con evidencia (aunque sea parcial)', 'Fecha probable de cierre o marcada como desconocida', 'Siguiente paso, fecha y responsable'] },
  { id: 's03', n: '03', name: 'Descubrimiento', short: 'Descubrimiento', p: 0.35,
    entry: 'Exploración acordada', exit: 'Problema, impacto, resultado deseado y contexto de decisión entendidos', next: 'Resumir hallazgos y validar',
    seller: 'Escuchar y cuestionar con evidencia', deliver: 'Resumen de hallazgos y próximos pasos', cx: 'El comprador se siente escuchado',
    checklist: ['Problema, impacto y resultado deseado', 'Proceso de decisión y comité relevante', 'Resumen de hallazgos validado por el cliente'] },
  { id: 's04', n: '04', name: 'Solución validada', short: 'Solución', p: 0.50,
    entry: 'Diseño preliminar basado en la necesidad', exit: 'El comprador confirma pertinencia y alcance preliminar', next: 'Preparar propuesta',
    seller: 'Co-diseñar alcance y objetivos', deliver: 'Recomendación pertinente, no catálogo indiscriminado', cx: 'Solución personalizada',
    checklist: ['Clasificación en cinco ejes', 'Alcance preliminar y promesa de impacto', 'Confirmación de pertinencia del comprador'] },
  { id: 's05', n: '05', name: 'Propuesta presentada', short: 'Propuesta', p: 0.65,
    entry: 'Propuesta presentada con monto y condiciones', exit: 'El comprador confirma evaluación y ruta de decisión', next: 'Revisión con comité',
    seller: 'Presentar en conversación cuando sea posible', deliver: 'Propuesta ejecutiva: valor, alcance, inversión y condiciones transparentes', cx: 'Propuesta clara y fácil de defender internamente',
    checklist: ['Propuesta versionada con importe neto e IVA separado', 'Fecha de revisión acordada', 'Promotor y autorizador identificados'] },
  { id: 's06', n: '06', name: 'Decisión y negociación', short: 'Negociación', p: 0.80,
    entry: 'Evaluación o decisión activa', exit: 'Aceptación explícita de compra', next: 'Formalización',
    seller: 'Resolver objeciones y facilitar consenso', deliver: 'Material para el promotor interno, acuerdos por escrito, sin presión artificial', cx: 'Negociación transparente',
    checklist: ['Objeciones registradas y respondidas', 'Acuerdos por escrito', 'Ruta de formalización conocida'] },
  { id: 's07', n: '07', name: 'Cierre comprometido', short: 'Comprometido', p: 0.95,
    entry: 'Aceptación explícita', exit: 'Contrato, orden de compra u otra aceptación documentada según política', next: 'Handoff a proyectos',
    seller: 'Simplificar la contratación', deliver: 'Checklist, contrato/OC, condiciones y onboarding claro', cx: 'Formalización sencilla',
    checklist: ['Evidencia de aceptación explícita', 'Documentos de formalización listados', 'Condiciones de inicio confirmadas'] },
];
A.TERMINAL = { won: { id: 'won', name: 'Cerrado ganado', short: 'Ganado', p: 1 }, lost: { id: 'lost', name: 'Cerrado perdido', short: 'Perdido', p: 0 } };
A.STAGE_IDX = Object.fromEntries(A.STAGES.map((s, i) => [s.id, i]));
A.stageById = id => A.STAGES.find(s => s.id === id) || A.TERMINAL[id] || null;

A.AOS_FACTORS = [
  { k: 'fit', name: 'Encaje estratégico', q: 'Si es el tipo de cliente que mejor atendemos, por sector y necesidad.', r0: 'Fuera de alcance', r3: 'Perfil plausible', r5: 'Sector, tamaño y necesidad prioritarios', gap: 'Validar sector y necesidad',
    levels: ['Pide algo que no hacemos.', 'Ni sector prioritario ni necesidad de catálogo: sería a medida.', 'Necesidad de catálogo, pero el sector no es prioritario.', 'Sector prioritario, pero la necesidad es a medida.', 'Sector prioritario y necesidad de catálogo.', 'Sector prioritario y necesidad de catálogo, y ya es cliente, viene referido o tenemos un caso parecido.'] },
  { k: 'need', name: 'Necesidad', q: 'Qué tan clara y real es su necesidad, y si ellos la reconocen.', r0: 'No existe o no corresponde', r3: 'Reconocida', r5: 'Específica y validada', gap: 'Profundizar en el descubrimiento',
    levels: ['No hay necesidad o no es algo que resolvamos.', 'Nosotros la intuimos; ellos no la han dicho.', 'La mencionan vago («queremos mejorar»).', 'La reconocen con sus palabras.', 'La describen con detalle: qué pasa, desde cuándo, a quién afecta.', 'La validaron por escrito (resumen de hallazgos confirmado).'] },
  { k: 'impact', name: 'Impacto en el negocio', q: 'Cuánto les está costando hoy el problema.', r0: 'Irrelevante', r3: 'Relevante cualitativamente', r5: 'Significativo con evidencia', gap: 'Cuantificar consecuencias del problema',
    levels: ['No afecta nada importante.', 'Es una molestia, sin efecto en resultados.', 'Afecta a un área, pero no saben cuánto.', 'Afecta resultados (ventas, clientes, rotación), sin número.', 'Tienen un número aproximado («perdemos 10 ventas al mes»).', 'El número sale de un dato o reporte suyo y lo ligan a una meta.'] },
  { k: 'commitment', name: 'Compromiso directivo', q: 'Si quien decide está involucrado o solo tienes un contacto.', r0: 'Rechazo explícito', r3: 'Contacto o promotor activo', r5: 'Decisor involucrado y comprometido', gap: 'Identificar promotor y autorizador',
    levels: ['Dirección dijo que no.', 'Solo tienes un contacto sin influencia.', 'El contacto está interesado, pero no ha involucrado a nadie.', 'Hay alguien adentro empujando activamente.', 'El que decide sabe y aprueba explorar, pero no participa.', 'El que decide participa y se comprometió con un paso.'] },
  { k: 'viability', name: 'Viabilidad económica', q: 'Si hay dinero y condiciones para pagar lo que propones.', r0: 'Imposible', r3: 'Rango plausible', r5: 'Recursos y condiciones confirmados', gap: 'Validar presupuesto y condiciones',
    levels: ['No hay forma: sin presupuesto ni posibilidad.', 'Lo que esperan pagar está muy por debajo.', 'El precio ya es un tema: pidieron algo más barato.', 'Hablaron de inversión y el rango no los asustó.', 'Tienen el presupuesto identificado, aunque no aprobado.', 'Presupuesto aprobado y forma de pago aceptada.'] },
  { k: 'timing', name: 'Prioridad temporal', q: 'Qué tan urgente es: si hay fecha o detonante para moverse.', r0: 'Sin intención', r3: 'Ventana tentativa', r5: 'Fecha o detonante claros', gap: 'Acordar detonante o fecha',
    levels: ['No tienen intención de hacer nada.', '«Algún día».', 'Este año, sin fecha.', 'Hay una ventana tentativa (próximo trimestre).', 'Quieren arrancar en menos de 60 días.', 'Hay fecha o detonante firme (arranque agendado, evento, apertura).'] },
];

A.ROLES = [
  { k: 'detector', name: 'Detector' }, { k: 'buscador', name: 'Buscador' }, { k: 'recomendador', name: 'Recomendador' },
  { k: 'promotor', name: 'Promotor interno' }, { k: 'evaluador', name: 'Evaluador' }, { k: 'comprador', name: 'Comprador económico' },
  { k: 'autorizador', name: 'Autorizador' }, { k: 'implementador', name: 'Implementador' }, { k: 'beneficiario', name: 'Beneficiario' },
];
A.roleName = k => (A.ROLES.find(r => r.k === k) || {}).name || k;

A.LEAD_STATUS = [
  { k: 'nuevo', name: 'Nuevo' }, { k: 'pendiente', name: 'Pendiente de contacto' }, { k: 'contactado', name: 'Contactado' },
  { k: 'conversacion', name: 'En conversación' }, { k: 'convertido', name: 'Convertido' }, { k: 'nurturing', name: 'Nurturing' }, { k: 'descalificado', name: 'Descalificado' },
];
A.MOTIONS = [
  { k: 'consultiva', name: 'Consultiva directa' }, { k: 'transaccional', name: 'Transaccional' },
  { k: 'alianza', name: 'Alianza' }, { k: 'expansion', name: 'Expansión de cuenta' },
];
A.ACT_CATEGORIES = [
  { k: 'interno', name: 'Actividad interna', sig: false },
  { k: 'intento', name: 'Intento de contacto', sig: false },
  { k: 'interaccion', name: 'Interacción significativa', sig: true },
  { k: 'valor', name: 'Valor entregado', sig: true },
  { k: 'compromiso', name: 'Compromiso cumplido', sig: true },
  { k: 'avance', name: 'Avance confirmado por el comprador', sig: true },
];
A.VALUE_TYPES = [
  { k: 'educativo', name: 'Educativo', hint: 'Estudio o recurso pertinente' },
  { k: 'consultivo', name: 'Consultivo', hint: 'Hallazgo o reflexión útil' },
  { k: 'evidencia', name: 'Evidencia', hint: 'Caso autorizado y comparable' },
  { k: 'facilitacion', name: 'Facilitación de compra', hint: 'Resumen ejecutivo, business case, material para comité' },
  { k: 'relacional', name: 'Relacional', hint: 'Reconocimiento genuino' },
  { k: 'avance', name: 'Avance comercial', hint: 'Objeción resuelta, validación, decisión' },
  { k: 'cumplimiento', name: 'Cumplimiento', hint: 'Entregable prometido' },
];
A.RESULTS = [
  { k: 'avance', name: 'Avance confirmado' }, { k: 'respondio', name: 'Respondió' }, { k: 'pendiente', name: 'Pendiente de respuesta' },
  { k: 'sin_respuesta', name: 'Sin respuesta (registrado)' }, { k: 'na', name: 'No aplica' },
];
A.DISCOVERY_Q = [
  { k: 'que', q: '¿Qué ocurre?' }, { k: 'desde', q: '¿Desde cuándo?' }, { k: 'quien', q: '¿A quién afecta?' },
  { k: 'costo', q: '¿Qué costo o impacto tiene?' }, { k: 'intentos', q: '¿Qué han intentado?' }, { k: 'cambio', q: '¿Qué debe cambiar en la práctica?' },
  { k: 'exito', q: '¿Cómo reconocerán el éxito?' }, { k: 'decide', q: '¿Quién participa en la decisión?' },
  { k: 'inversion', q: '¿Qué inversión, ventana o condiciones existen?' }, { k: 'paso', q: '¿Qué paso acordamos?' },
];
A.CX_ATTRS = [
  { k: 'understood', name: 'Me sentí comprendido', short: 'Comprensión' },
  { k: 'pertinent', name: 'La solución fue pertinente', short: 'Pertinencia' },
  { k: 'clear', name: 'La información fue clara', short: 'Claridad' },
  { k: 'easy', name: 'El proceso fue fácil', short: 'Facilidad' },
  { k: 'trust', name: 'El trato generó confianza', short: 'Confianza' },
];
A.CX_MOMENTS = [
  { k: 'primer_contacto', name: 'Primer contacto rápido y pertinente', stage: 's01' },
  { k: 'escucha', name: 'Descubrimiento con escucha', stage: 's03' },
  { k: 'personalizacion', name: 'Solución personalizada', stage: 's04' },
  { k: 'claridad', name: 'Propuesta clara y defendible', stage: 's05' },
  { k: 'transparencia', name: 'Negociación transparente', stage: 's06' },
  { k: 'simplicidad', name: 'Formalización sencilla', stage: 's07' },
  { k: 'continuidad', name: 'Handoff continuo', stage: 'won' },
];

A.PLAYBOOK = {
  s01: { tip: 'Pregunta específica, insight ligado al problema o invitación a conversar', evidence: 'Interés o respuesta del comprador', vt: 'consultivo' },
  s02: { tip: 'Pregunta específica o insight relacionado con su problema, con propuesta de conversación', evidence: 'Interés o respuesta del comprador', vt: 'consultivo' },
  s03: { tip: 'Resumen de hallazgos, hipótesis y preguntas pendientes para validar', evidence: 'Validación o corrección de hallazgos', vt: 'consultivo' },
  s04: { tip: 'Ejemplo pertinente, alcance preliminar y criterio de éxito', evidence: 'Confirmación de pertinencia', vt: 'evidencia' },
  s05: { tip: 'Resumen para el promotor interno, alternativas claras o aclaración de la inversión', evidence: 'Revisión acordada, feedback o acceso al comité', vt: 'facilitacion' },
  s06: { tip: 'Resolver una objeción concreta, ayudar a construir consenso, acordar condiciones', evidence: 'Objeción resuelta, paso o fecha confirmados', vt: 'avance' },
  s07: { tip: 'Checklist documental y simplificación de la formalización', evidence: 'Aceptación documentada', vt: 'facilitacion' },
  pausa: { tip: 'Recurso realmente pertinente o revisar el detonante en la fecha pactada', evidence: 'Permiso, respuesta o cambio de contexto', vt: 'educativo' },
};

A.DEFAULT_CONFIG = {
  id: 'main',
  schema: 1,
  owner: 'Orlando Muñoz',
  owners: ['Orlando Muñoz'],
  stageVersion: 'prob-v1-2027 (inicial, no calibrada)',
  probs: Object.fromEntries(A.STAGES.map(s => [s.id, s.p])),
  probHistory: [],
  aosVersion: 'aos-v1 (pesos propuestos)',
  aosWeights: { fit: 15, need: 20, impact: 20, commitment: 20, viability: 15, timing: 10 },
  aosHistory: [],
  /* factores AOS que deben estar calificados (no N/D) para entrar a cada etapa; s01 aplica al crear o convertir */
  aosGates: { s01: ['fit', 'need'], s02: ['fit', 'need'], s03: ['fit', 'need', 'viability', 'timing'], s04: ['fit', 'need', 'impact', 'commitment', 'viability', 'timing'], s05: ['fit', 'need', 'impact', 'commitment', 'viability', 'timing'], s06: ['fit', 'need', 'impact', 'commitment', 'viability', 'timing'], s07: ['fit', 'need', 'impact', 'commitment', 'viability', 'timing'] },
  nine: { aosLow: 40, aosHigh: 80, pLow: 0.35, pHigh: 0.80 },
  cadence: { metaAdsHours: 2, directBizDays: 1, proposalMin: 3, proposalMax: 5, stallDays: 14, stageStallDays: 30, nurturing: [30, 60, 90], soonDays: 2 },
  businessHours: { start: 9, end: 18, days: [1, 2, 3, 4, 5] },
  cxMinN: 5,
  /* encuesta de experiencia con link por contacto: {nombre}, {proyecto} y {link} se reemplazan al enviar */
  /* Performance: mensajes para el link anónimo del grupo y el link del líder del cliente */
  perfMsg: { group: 'Gracias por participar en {proyecto}. ¿Me regalas 2 minutos para evaluarlo? Es anónimo: {link}', leader: 'Hola {nombre}, en este link registras los indicadores de {proyecto} y lo que observas en el equipo. Guárdalo: es el mismo para cada medición. {link}' },
  cxInvite: { msg: 'Hola {nombre}, gracias por confiar en arewá para {proyecto}. Antes de arrancar, ¿me regalas 2 minutos? Quiero saber cómo viviste el proceso hasta aquí. Tu respuesta me llega directo: {link}', remindDays: 5, expiryDays: 30 },
  vfsVersion: 'vfs-exp-1 (experimental)',
  vfsWeights: { pertinence: 30, compliance: 30, clarity: 25, evidence: 15 },
  vfsWindow: 30,
  bigValue: 100000,
  ivaRate: 0.16,
  currency: 'MXN',
  birthdays: false,
  /* Valores DEMO ficticios. Las cifras reales (tarifario, sueldos, presupuesto, precios) viven en la base privada
     (crm_docs › config/main) y se editan en Ajustes; nunca en este código público. */
  tariffVersion: 'Tarifario DEMO (ficticio) · MXN/h · costo, no precio al cliente · configura el real en Ajustes',
  tariff: [
    { a: 'Diagnóstico', senior: 500, jr: 250 }, { a: 'Diseño', senior: 500, jr: 250 }, { a: 'Facilitación', senior: 900, jr: 450 },
    { a: 'Coaching individual', senior: 800, jr: null }, { a: 'Consulting', senior: 900, jr: null }, { a: 'Implementación', senior: 700, jr: 350 },
    { a: 'Medición y seguimiento', senior: 400, jr: 200 }, { a: 'Preparación de materiales', senior: 300, jr: 150 },
  ],
  dict: {
    sectors: ['Automotriz y movilidad', 'Comercio y retail', 'Servicios profesionales', 'Manufactura e industria', 'Construcción e inmobiliario', 'Educación', 'Otro'],
    prioritySectors: ['Automotriz y movilidad', 'Comercio y retail', 'Servicios profesionales'],
    sizes: ['1–10', '11–30', '31–50', '51–250', '251+'],
    relation: ['Prospecto', 'Cliente activo', 'Cliente previo', 'Socio / canal', 'Dormida'],
    programs: ['Diagnóstico Arewá', 'Evolución', 'Azenzo', 'FOX Training', 'Frontline', 'Lider(ia) (por confirmar)', 'Proyecto a medida'],
    legacyPrograms: ['CORE', 'Brava', 'NURAMI'],
    territories: ['Ventas', 'Comunicación', 'Liderazgo'],
    methodStages: ['Diagnóstico', 'Diseño', 'Aplicación', 'Medición'],
    formats: ['Taller', 'Conferencia', 'Coaching', 'Consultoría', 'Evaluación', 'Implementación', 'Acompañamiento', 'Otro'],
    economicModels: ['Puntual', 'Integral', 'Recurrente', 'Taller abierto', 'Escalable'],
    channels: ['Referido', 'Prospección', 'Meta Ads', 'CELIDERH', 'Orgánico', 'Evento', 'Networking', 'Otro'],
    lossReasons: ['Presupuesto', 'Prioridad o momento', 'Eligió otro proveedor', 'Lo resolverá internamente', 'Alcance no encaja', 'Precio', 'Decisión del autorizador', 'Otro'],
    pauseReasons: ['Momento', 'Presupuesto', 'Prioridad', 'Relación', 'Otro'],
    discardReasons: ['No es el avatar', 'Sin necesidad', 'Datos inválidos o spam', 'Duplicado', 'Pidió no contacto', 'Otro'],
    actChannels: ['WhatsApp', 'Correo', 'Llamada', 'Reunión virtual', 'Reunión presencial', 'LinkedIn', 'Evento', 'Interno'],
    triggers: {
      Ventas: ['Baja conversión', 'Metas no alcanzadas', 'Servicio deficiente', 'Pérdida de clientes'],
      'Comunicación': ['Conflicto', 'Reportes', 'Coordinación', 'Influencia'],
      Liderazgo: ['Nuevos mandos', 'Rotación', 'Dependencia directiva', 'Gestión'],
      'Transformación (transversal)': ['Crecimiento', 'Tecnología', 'Reestructura', 'Capacitación sin resultados'],
    },
    frictionKinds: ['Tiempo de respuesta', 'Información confusa', 'Proceso complicado', 'Compromiso incumplido', 'Precio poco claro', 'Otro'],
  },
  /* catálogos de captura: seleccionar primero, escribir solo si hace falta (máx. ~8 opciones por lista) */
  cat: {
    actTypes: ['Llamada', 'WhatsApp', 'Correo', 'Videollamada', 'Reunión presencial', 'Envío de propuesta', 'Seguimiento de propuesta', 'Envío de material de valor', 'Trabajo interno', 'Otro'],
    nextSteps: ['Agendar diagnóstico', 'Llamada de seguimiento', 'Enviar información', 'Enviar propuesta', 'Revisar propuesta con el cliente', 'Reunión con decisor', 'Resolver objeción', 'Enviar contrato', 'Recibir orden de compra', 'Cobrar anticipo', 'Otro'],
    evidenceTypes: ['Respondió con interés', 'Reunión realizada', 'Hallazgos validados por el cliente', 'Confirmó alcance', 'Pidió propuesta', 'Agendó revisión de propuesta', 'Acceso al decisor', 'Objeción resuelta', 'Aceptación por escrito', 'Otro'],
    acceptTypes: ['Contrato firmado', 'Orden de compra', 'Correo de aceptación', 'Mensaje de aceptación por escrito', 'Otro'],
    objections: ['Precio', 'Tiempo del equipo', 'No es prioridad ahora', 'Ya tiene proveedor', 'Necesita aprobación', 'Presupuesto del próximo año', 'Duda del resultado', 'Otro'],
    needs: {
      arewa: ['Ventas impredecibles', 'Equipo sin proceso comercial', 'Baja conversión', 'Rotación de asesores', 'Servicio al cliente deficiente', 'Mandos sin habilidades de liderazgo', 'Comunicación entre áreas', 'Otro'],
      core: ['Hablar en público', 'Presencia ejecutiva', 'Comunicar ideas con claridad', 'Influencia y persuasión', 'Presentaciones de alto impacto', 'Marca personal', 'Otro'],
    },
    impacts: ['Ventas perdidas', 'Metas no alcanzadas', 'Rotación de personal', 'Quejas de clientes', 'Retrasos operativos', 'Conflicto interno', 'Imagen o reputación', 'Otro'],
    results: ['Aumentar conversión', 'Proceso comercial instalado', 'Equipo autónomo', 'Mejor servicio al cliente', 'Líderes con rutina de dirección', 'Comunicación efectiva', 'Presencia en escenario', 'Otro'],
    clauses: ['Precios más IVA', 'Viáticos fuera de Chihuahua no incluidos', 'Materiales impresos no incluidos', 'Anticipo del 50% para agendar', 'Reprogramación con 48 h de aviso', 'Sesiones en horario acordado con el cliente', 'Grabación solo con autorización', 'Contenidos ajustables a los objetivos de la organización'],
    payTerms: ['100% anticipado', '50% anticipo / 50% contra entrega', 'Pago por sesión', 'Pago mensual', 'Según acuerdo con socio', 'Otro'],
    startConds: ['Anticipo recibido', 'Alta de proveedor', 'Fechas confirmadas', 'Contrato firmado', 'Lista de participantes'],
    waitReasons: ['Cierre fiscal', 'Aprobación de presupuesto', 'Vacaciones o temporada alta', 'Cambio interno', 'Esperando información del cliente', 'Otro'],
    recoveries: ['Disculpa y corrección', 'Ajuste del proceso', 'Llamada de aclaración', 'Compensación', 'Otro'],
    leadReplies: ['Mensaje de bienvenida', 'Respuesta a su pregunta', 'Envío de información', 'Propuesta de llamada', 'Otro'],
    confirmWays: ['Llamada', 'Correo', 'Mensaje', 'Reunión', 'Otro'],
    aosSources: ['Lo dijo el cliente', 'Reunión o llamada', 'Correo o documento', 'Dato verificado (web, redes, referencia)', 'Observación propia', 'Otro'],
  },
  lines: [{ k: 'arewa', name: 'Arewá corporativo' }, { k: 'core', name: 'CORE' }, { k: 'otros', name: 'Otros ingresos (histórico)' }],
  /* propuesta formal (PDF) · inspirada en el formato de cotización de Arewá México */
  proposal: {
    vigenciaDays: 30, issuer: 'AREWÁ MÉXICO', tagline: 'Personas · Cultura · Desarrollo', signer: 'Orlando Muñoz F.',
    contact: '614 246 8106 · orlando@arewamx.com · Chihuahua, Chih.',
    method: {
      'Diagnóstico': 'Entendemos cómo trabaja hoy tu equipo antes de proponer nada: entrevistas, observación y datos de tu operación. De aquí sale la línea base contra la que medimos.',
      'Diseño': 'Armamos el programa con lo que encontramos: contenidos, ejercicios con casos reales de tu empresa y materiales.',
      'Aplicación': 'Sesiones prácticas: el equipo ensaya, recibe retroalimentación y lo lleva a su trabajo entre una sesión y otra.',
      'Medición': 'Comparamos contra la línea base y te entregamos un reporte con resultados, avance por persona y siguientes pasos.',
    },
  },
  /* catálogo de productos · precio neto sin IVA; null = por cotización · precios DEMO, los reales en la base */
  products: [
    { k: 'diagnostico', name: 'Diagnóstico Arewá', line: 'arewa', price: null },
    { k: 'evolucion', name: 'Evolución', line: 'arewa', price: null },
    { k: 'azenzo', name: 'Azenzo', line: 'arewa', price: null },
    { k: 'fox', name: 'FOX Training', line: 'arewa', price: null },
    { k: 'frontline', name: 'Frontline', line: 'arewa', price: null },
    { k: 'lideria', name: 'Lider(ia) (por confirmar)', line: 'arewa', price: null },
    { k: 'medida', name: 'Proyecto a medida', line: 'arewa', price: null },
    { k: 'core_mentoring', name: 'CORE Mentoring', line: 'core', price: 1500, unit: 'por sesión' },
    { k: 'core_masterclass', name: 'CORE MasterClass', line: 'core', price: null },
    { k: 'core_leader', name: 'CORE Leader', line: 'core', price: 15000 },
    { k: 'core_pro', name: 'CORE Pro', line: 'core', price: 15000 },
    { k: 'core_academy', name: 'CORE Academy', line: 'core', price: null, inactive: true },
  ],
  /* finanzas de Arewá (sin finanzas personales) · cifras DEMO, las reales en la base */
  fin: {
    fixedPay: 20000, variableTarget: 10000, structureBudget: 25000, cushionMonths: 1,
    creditDaysDefault: 30, unbilledAlertDays: 7, rfc: '', quoteMargin: 0.4,
    expenseCats: ['Software y suscripciones', 'Teléfono e internet', 'Contabilidad y legal', 'Marketing y publicidad', 'Transporte y viáticos', 'Oficina y equipo', 'Comisiones bancarias', 'Otros'],
    directCats: ['Facilitador externo', 'Materiales', 'Renta de espacio', 'Viáticos del proyecto', 'Comisión de socio', 'Otro'],
  },
};
A.LINES = A.DEFAULT_CONFIG.lines;
/* actividad del tarifario → etapa del método y nombre para el cliente (la propuesta muestra horas, nunca tarifas internas) */
A.ACT_STAGE = { 'Diagnóstico': 'Diagnóstico', 'Diseño': 'Diseño', 'Preparación de materiales': 'Diseño', 'Facilitación': 'Aplicación', 'Coaching individual': 'Aplicación', 'Consulting': 'Aplicación', 'Implementación': 'Aplicación', 'Medición y seguimiento': 'Medición' };
A.ACT_CLIENT = { 'Diagnóstico': 'Diagnóstico', 'Diseño': 'Diseño del programa', 'Preparación de materiales': 'Preparación de materiales', 'Facilitación': 'Facilitación de sesiones grupales', 'Coaching individual': 'Coaching individual (1 a 1)', 'Consulting': 'Consultoría', 'Implementación': 'Acompañamiento en la implementación', 'Medición y seguimiento': 'Medición y seguimiento' };
A.PROFILE_CLIENT = { senior: 'Consultor senior', jr: 'Facilitador' };
A.PERSON_TYPES = [{ k: 'empresa', name: 'Empresa' }, { k: 'persona', name: 'Persona física' }];
/* cuentas vigentes para elegir; la histórica solo si ya está elegida */
A.liveAccounts = (list, keepId) => (list || []).filter(a => !a.historic || a.id === keepId);
A.lineName = k => (A.LINES.find(l => l.k === k) || {}).name || 'Sin línea';
A.productList = () => ((A.S && A.S.cfg && A.S.cfg.products) || A.DEFAULT_CONFIG.products);
A.productLine = name => { if (!name) return null; const n = String(name).replace(/ \(histórico\)$/, ''); const p = A.productList().find(x => x.name === n || x.k === n); if (p) return p.line; return /^core/i.test(n) ? 'core' : null; };
/* resultado de una actividad → categoría y resultado del modelo de seguimiento */
A.ACT_RESULTS = [
  { k: 'avanzo', name: 'Avanzó', result: 'avance', category: 'avance' },
  { k: 'respondio', name: 'Respondió', result: 'respondio', category: 'interaccion' },
  { k: 'pidio_info', name: 'Pidió información', result: 'respondio', category: 'interaccion' },
  { k: 'reagendo', name: 'Reagendó', result: 'respondio', category: 'interaccion' },
  { k: 'objecion', name: 'Objeción', result: 'respondio', category: 'interaccion' },
  { k: 'sin_respuesta', name: 'Sin respuesta', result: 'sin_respuesta', category: 'intento' },
  { k: 'descarto', name: 'Descartó', result: 'respondio', category: 'interaccion' },
];
A.ACT_TYPE_MAP = {
  'Llamada': { channel: 'Llamada' }, 'WhatsApp': { channel: 'WhatsApp' }, 'Correo': { channel: 'Correo' },
  'Videollamada': { channel: 'Reunión virtual' }, 'Reunión presencial': { channel: 'Reunión presencial' },
  'Envío de propuesta': { channel: 'Correo', vt: 'facilitacion', value: true }, 'Seguimiento de propuesta': { channel: 'WhatsApp', vt: 'facilitacion' },
  'Envío de material de valor': { channel: 'Correo', vt: 'educativo', value: true }, 'Trabajo interno': { channel: 'Interno', internal: true },
};
A.actFromCatalog = function (type, resultKey) {
  const t = A.ACT_TYPE_MAP[type] || { channel: 'Otro' }; const r = A.ACT_RESULTS.find(x => x.k === resultKey) || A.ACT_RESULTS[5];
  let category = r.category;
  if (t.internal) category = 'interno';
  else if (t.value && (r.k === 'sin_respuesta' || r.k === 'respondio')) category = 'valor';
  return { channel: t.channel, category, result: t.internal ? 'na' : r.result, value_type: t.vt || (category === 'avance' ? 'avance' : null) };
};

A.mergeConfig = function (stored) {
  const base = A.clone(A.DEFAULT_CONFIG);
  if (!stored) return base;
  const out = Object.assign(base, A.clone(stored));
  out.dict = Object.assign(A.clone(A.DEFAULT_CONFIG.dict), stored.dict || {});
  out.cadence = Object.assign(A.clone(A.DEFAULT_CONFIG.cadence), stored.cadence || {});
  out.nine = Object.assign(A.clone(A.DEFAULT_CONFIG.nine), stored.nine || {});
  out.businessHours = Object.assign(A.clone(A.DEFAULT_CONFIG.businessHours), stored.businessHours || {});
  out.cat = Object.assign(A.clone(A.DEFAULT_CONFIG.cat), stored.cat || {});
  out.perfMsg = Object.assign(A.clone(A.DEFAULT_CONFIG.perfMsg), stored.perfMsg || {});
  out.cxInvite = Object.assign(A.clone(A.DEFAULT_CONFIG.cxInvite), stored.cxInvite || {});
  out.cat.needs = Object.assign(A.clone(A.DEFAULT_CONFIG.cat.needs), (stored.cat || {}).needs || {});
  out.fin = Object.assign(A.clone(A.DEFAULT_CONFIG.fin), stored.fin || {});
  out.aosGates = Object.assign(A.clone(A.DEFAULT_CONFIG.aosGates), stored.aosGates || {});
  out.proposal = Object.assign(A.clone(A.DEFAULT_CONFIG.proposal), stored.proposal || {});
  out.proposal.method = Object.assign(A.clone(A.DEFAULT_CONFIG.proposal.method), (stored.proposal || {}).method || {});
  out.products = stored.products && stored.products.length ? A.clone(stored.products) : A.clone(A.DEFAULT_CONFIG.products);
  return out;
};
})();
