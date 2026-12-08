/* Arewá CRM · formularios y acciones (captura progresiva) */
(function () {
const A = globalThis.A;
const e = A.esc, U = A.ui, I = U.i, f = U.f;
const S = () => A.S, cfg = () => A.S.cfg, M = () => A.S.model();
const today = () => A.today();
const res = (r, toast) => (r && r.ok === false ? r : Object.assign({ ok: true, toast }, r || {}));

/* formularios en línea (fichas): <form data-form="nombre" data-id="..."> */
A.forms = {};
document.addEventListener('submit', ev => {
  const form = ev.target.closest('form[data-form]'); if (!form) return;
  ev.preventDefault();
  const fn = A.forms[form.dataset.form]; if (!fn) return;
  let r; try { r = fn(U.vals(form), form.dataset, form); } catch (err) { r = { ok: false, errors: [err.message] }; console.error(err); }
  const box = form.querySelector('.errs');
  if (r && r.ok === false) { if (box) { box.hidden = false; box.innerHTML = `<b>Revisa:</b><ul>${r.errors.map(x => `<li>${e(x)}</li>`).join('')}</ul>`; } else U.toast(r.errors.join(' · ')); return; }
  if (box) box.hidden = true;
  U.toast((r && r.toast) || 'Guardado'); A.render();
});

const accOptions = (sel) => U.opt(A.liveAccounts(M().accounts, sel).sort((a, b) => a.name.localeCompare(b.name)).map(a => ({ k: a.id, name: a.name })), sel, '— Elegir cuenta —');
const oppOptions = (sel) => U.opt(M().opps.filter(o => o.status === 'activa' || o.status === 'pausada').sort((a, b) => a.name.localeCompare(b.name)).map(o => ({ k: o.id, name: `${U.accName(M(), o.account_id)} · ${o.name}` })), sel, '— Sin oportunidad —');
const owners = () => cfg().owners;
const K = () => cfg().cat;
const PAIN_HINT = 'Única nota libre: tu materia prima para la propuesta y el contenido.';
const lineOfNeed = n => (n && K().needs.core.includes(String(n).replace(/^Otro:.*/, ''))) ? 'core' : null;
const needField = (val, o) => {
  o = o || {}; const n = K().needs; const all = [...n.arewa, ...n.core];
  const [sel, det] = U.splitOther(val, all);
  const grp = k => `<optgroup label="${e(A.lineName(k))}">${n[k].filter(x => x !== 'Otro').map(x => `<option ${x === sel ? 'selected' : ''}>${e(x)}</option>`).join('')}</optgroup>`;
  return `<div class="field ${o.full ? 'full' : ''}"><span>${e(o.label || 'Necesidad')}${o.req ? ' <em>(requerido)</em>' : ''}</span><select name="${o.name || 'need_cat'}" data-other><option value="">— Elegir —</option>${grp('arewa')}${grp('core')}<option ${sel === 'Otro' ? 'selected' : ''}>Otro</option></select><input name="${o.name || 'need_cat'}__other" class="other" maxlength="80" placeholder="¿Cuál? (breve)" value="${e(det)}" ${sel === 'Otro' ? '' : 'hidden'} autocomplete="off"></div>`;
};
const productField = (val, line, o) => {
  o = o || {}; const ps = A.productList().filter(p => !p.inactive || p.name === val);
  const grp = k => `<optgroup label="${e(A.lineName(k))}">${ps.filter(p => p.line === k).map(p => `<option value="${e(p.name)}" ${p.name === val ? 'selected' : ''}>${e(p.name)}${p.price ? ' · ' + A.fmtMoney(p.price) + (p.unit ? ' ' + p.unit : '') : ''}</option>`).join('')}</optgroup>`;
  return `<label class="field ${o.full ? 'full' : ''}"><span>${e(o.label || 'Producto')}${o.opt ? ' <em>(opcional)</em>' : ''}</span><select name="${o.name || 'product'}"><option value="">${e(o.empty || '— Sin definir —')}</option>${grp('arewa')}${grp('core')}</select></label>`;
};
const evText = (type, ref, hitos) => [type, ref, hitos && hitos.length ? 'Hitos: ' + hitos.join(', ') : ''].filter(Boolean).join(' · ');
const dupHint = (form) => {
  const box = form.querySelector('[data-dups]'); if (!box) return;
  const v = U.vals(form); const m = M();
  const leads = A.calc.matchLeads({ email: v.email, phone: v.phone, external_id: v.external_id }, m.leads, form.dataset.id);
  const accs = v.company ? A.calc.matchAccounts(v.company, A.liveAccounts(m.accounts)) : [];
  const cts = A.calc.matchContacts({ email: v.email, phone: v.phone, name: v.contact_name }, m.contacts);
  const items = [...leads.map(x => `Lead existente: <b>${e(x.name)}</b> (${e(x.why)}, ${e(x.status)})`), ...accs.map(x => `Cuenta ${x.level}: <b>${e(x.name)}</b> (${Math.round(x.s * 100)}%)`), ...cts.map(x => `Contacto ${x.level}: <b>${e(x.name)}</b> (${e(x.why)})`)];
  box.innerHTML = items.length ? `<div class="banner warn" style="margin:0">${I('alert')}<div><b>Posibles duplicados</b><br>${items.join('<br>')}<br><span class="small">Revisa antes de crear; si es la misma persona, actualiza el registro existente.</span></div></div>` : '';
};

/* ---------- leads ---------- */
A.act.newLead = d => A.leadForm(null, d);
A.act.editLead = d => { A.gq = ''; A.leadForm(S().get('leads', d.id)); };
A.leadForm = function (l, d) {
  l = l || { channel: (d && d.channel) || '', entered_at: A.nowISO(), status: 'nuevo' };
  const camps = M().campaigns.map(c => ({ k: c.id, name: c.name }));
  const enteredLocal = (() => { const p = A.localParts(l.entered_at || A.nowISO()); return `${p.y}-${A.pad(p.m)}-${A.pad(p.d)}T${A.pad(p.h)}:${A.pad(p.mi)}`; })();
  U.modal({
    title: l.id ? 'Editar lead' : 'Nuevo lead', sub: 'Un lead no es oportunidad: conviértelo cuando exista necesidad potencial y contacto asociado.',
    extra: l.id ? `<button type="button" class="btn ghost danger" data-close data-act="delLead" data-id="${e(l.id)}">${I('trash')}Eliminar</button><span style="flex:1"></span>` : '',
    body: `<div data-dups></div><div class="fgrid">
      ${f('Empresa', 'company', l.company, { opt: true })}${f('Nombre del contacto', 'contact_name', l.contact_name, { opt: true })}
      ${f('Correo', 'email', l.email, { type: 'email', opt: true })}${f('Teléfono / WhatsApp', 'phone', l.phone, { type: 'tel', opt: true })}
      ${f('Canal de entrada', 'channel', l.channel, { type: 'select', options: cfg().dict.channels, empty: '— Elegir —', req: true })}
      ${f('Fecha y hora de entrada', 'entered_local', enteredLocal, { type: 'datetime-local', req: true })}
      ${needField(l.need_cat || (l.need && !l.pain ? l.need : ''), {})}${f('Dolor en palabras del cliente', 'pain', l.pain, { type: 'short', opt: true, ph: 'Si ya lo dijo, en una frase' })}
      ${f('Siguiente acción', 'next_action', l.next_action, { type: 'cat', options: K().nextSteps, empty: '— Ninguna aún —' })}${f('Fecha de la siguiente acción', 'next_action_due', l.next_action_due, { type: 'date', quick: true })}
      ${f('Base para contactar', 'consent_basis', l.consent_basis, { type: 'select', options: ['Formulario con consentimiento', 'Solicitud directa del contacto', 'Referido con permiso', 'Relación previa', 'Por confirmar'], empty: '—', hint: 'Registro de la base legítima de contacto.' })}
      ${f('Responsable', 'owner', l.owner || cfg().owner, { type: 'select', options: owners() })}
    </div>
    ${U.aosq(l.aos ? l.aos.scores : {}, { sub: 'Opcional en el lead. Para convertirlo en oportunidad se piden al menos encaje y necesidad. N/D = no lo sé.' })}
    <details class="more" ${l.channel === 'Meta Ads' ? 'open' : ''}><summary>Datos de campaña (Meta Ads, opcionales)</summary><div class="fgrid" style="margin-top:10px">
      ${f('Campaña', 'campaign_id', l.campaign_id, { type: 'select', options: camps, empty: '— Sin campaña —' })}${f('Conjunto de anuncios', 'adset', l.adset)}
      ${f('Anuncio', 'ad', l.ad)}${f('ID externo', 'external_id', l.external_id, { hint: 'Sirve para deduplicar.' })}
      ${f('utm_source', 'utm_source', l.utm_source)}${f('utm_medium', 'utm_medium', l.utm_medium)}${f('utm_campaign', 'utm_campaign', l.utm_campaign)}${f('utm_content', 'utm_content', l.utm_content)}
      ${f('¿Lead válido?', 'valid', l.valid === true ? 'si' : l.valid === false ? 'no' : '', { type: 'select', options: [{ k: 'si', name: 'Válido' }, { k: 'no', name: 'Inválido' }], empty: 'Sin validar' })}
    </div></details>`,
    init: form => { A.aosBind(form); form.dataset.id = l.id || ''; form.addEventListener('input', () => { clearTimeout(form._t); form._t = setTimeout(() => dupHint(form), 250); }); if (l.id) dupHint(form); },
    onSubmit: v => {
      const q = A.aosRead(v); if (q.error) return { ok: false, errors: [q.error] };
      v.aos = q.any ? { scores: q.scores, source: q.source, at: A.today() } : (l.aos || null);
      const entered = v.entered_local ? new Date(A.dToMs(v.entered_local.slice(0, 10)) + (+v.entered_local.slice(11, 13) - A.TZ_OFFSET_H) * 3600e3 + (+v.entered_local.slice(14, 16)) * 60e3).toISOString() : A.nowISO();
      const data = Object.assign({}, l, v, { entered_at: entered, valid: v.valid === 'si' ? true : v.valid === 'no' ? false : null, need: v.pain || v.need_cat || l.need || null, line: lineOfNeed(v.need_cat) || l.line || 'arewa' });
      delete data.entered_local;
      if (l.id) { if (!(data.company || data.contact_name || data.email || data.phone)) return { ok: false, errors: ['Registra al menos un dato de identificación.'] }; S().put('leads', data); return { ok: true, toast: 'Lead actualizado' }; }
      return res(A.ops.createLead(data), 'Lead registrado');
    },
  });
};
A.act.respondLead = d => {
  const l = S().get('leads', d.id);
  U.modal({
    title: 'Registrar primera respuesta humana', sub: `${e(l.contact_name || l.company || 'Lead')} · entró ${A.fmtDateTime(l.entered_at)}`,
    body: `<div class="fgrid">${f('Fecha y hora de la respuesta', 'at', (() => { const p = A.localParts(A.nowISO()); return `${p.y}-${A.pad(p.m)}-${A.pad(p.d)}T${A.pad(p.h)}:${A.pad(p.mi)}`; })(), { type: 'datetime-local', req: true })}
      ${f('Resultado', 'result', 'pendiente', { type: 'select', options: [{ k: 'pendiente', name: 'Enviada, sin respuesta aún' }, { k: 'respondio', name: 'Respondió / conversamos' }] })}
      ${f('Qué se envió', 'reply', '', { type: 'cat', options: K().leadReplies, req: true })}${f('Nota', 'note', '', { type: 'short', opt: true, ph: 'Solo si aporta contexto' })}</div>`,
    onSubmit: v => {
      if (!v.reply) return { ok: false, errors: ['Elige qué se envió.'] };
      v.summary = [v.reply, v.note].filter(Boolean).join(' · ');
      const iso = new Date(A.dToMs(v.at.slice(0, 10)) + (+v.at.slice(11, 13) - A.TZ_OFFSET_H) * 3600e3 + (+v.at.slice(14, 16)) * 60e3).toISOString();
      return res(A.ops.respondLead(d.id, iso, v.summary, v.result), 'Primera respuesta registrada');
    },
  });
};
A.act.convertLead = d => {
  const l = S().get('leads', d.id);
  if (l.opportunity_id) { A.go('opp', l.opportunity_id); return; }
  const m = M(); const am = A.calc.matchAccounts(l.company, A.liveAccounts(m.accounts, l.account_id));
  U.modal({
    title: 'Convertir lead en oportunidad', sub: 'La conversión ocurre una sola vez y conserva canal, campaña y origen.',
    body: `${am.length ? `<div class="banner warn" style="margin:0">${I('alert')}<div>Cuenta${am.length > 1 ? 's' : ''} parecida${am.length > 1 ? 's' : ''}: ${am.map(x => `<b>${e(x.name)}</b> (${Math.round(x.s * 100)}%)`).join(', ')}. Elige la existente si es la misma empresa.</div></div>` : ''}
    <div class="fgrid">
      ${f('Cuenta existente', 'account_id', am[0] && am[0].level === 'probable' ? am[0].id : (l.account_id || ''), { type: 'select', options: A.liveAccounts(m.accounts, l.account_id).map(a => ({ k: a.id, name: a.name })), empty: '— Crear cuenta nueva —' })}
      ${f('Nombre de cuenta nueva', 'account_name', l.company, { hint: 'Solo si no eliges una existente.' })}
      ${f('Sector', 'sector', '', { type: 'select', options: cfg().dict.sectors, empty: 'Desconocido' })}${f('Tamaño', 'size', '', { type: 'select', options: cfg().dict.sizes, empty: 'Desconocido' })}
      ${needField(l.need_cat || '', { req: true })}${f('Dolor en palabras del cliente', 'pain', l.pain || (l.need_cat ? '' : l.need), { type: 'short', ph: 'En una frase', hint: PAIN_HINT })}
      ${f('Nombre de la oportunidad', 'name', '', { opt: true, ph: 'Se propone a partir de la necesidad' })}
      ${f('Modalidad de venta', 'sales_motion', 'consultiva', { type: 'select', options: A.MOTIONS, hint: 'Independiente del canal: un lead de Meta Ads puede ser consultivo o transaccional.' })}
      ${f('Etapa inicial', 'stage', 's01', { type: 'select', options: [{ k: 's01', name: '01 Oportunidad detectada' }, { k: 's02', name: '02 Oportunidad calificada' }] })}
      ${f('Evidencia del comprador', 'evidence', '', { type: 'cat', options: K().evidenceTypes, empty: '— Ninguna aún —', hint: 'Para entrar como 02: aceptó explorar y hay encaje.' })}
      ${f('Siguiente paso', 'next_step', l.next_action, { type: 'cat', options: K().nextSteps, empty: '— Ninguno aún —' })}${f('Fecha', 'next_step_due', l.next_action_due, { type: 'date', quick: true })}
      ${f('Monto neto estimado (MXN, sin IVA)', 'value_net', null, { type: 'number', min: 0, step: '1000', opt: true, hint: 'Vacío = desconocido (no cuenta como cero).' })}${f('Fecha probable de cierre', 'expected_close', null, { type: 'date', opt: true })}
    </div>${U.aosq(l.aos ? l.aos.scores : {}, { req: A.calc.aosGate(cfg(), 's01') })}`,
    submit: 'Convertir',
    init: form => {
      A.aosBind(form, () => { const acc = form.elements.account_id.value ? S().get('accounts', form.elements.account_id.value) : null; return A.calc.aosSuggest({ sector: form.elements.sector.value || (acc && acc.sector), need_cat: form.elements.need_cat.value, existing: l.channel === 'Referido' || !!(acc && /Cliente/.test(acc.relation || '')), today: today() }, cfg()); });
      form.elements.stage.addEventListener('change', () => A.aosSetGate(form, A.calc.aosGate(cfg(), form.elements.stage.value))); },
    onSubmit: v => {
      const q = A.aosRead(v); if (q.error) return { ok: false, errors: [q.error] }; v.aos = q.scores;
      if (!v.need_cat && !v.pain) return { ok: false, errors: ['Elige la necesidad: un lead sin necesidad no es oportunidad.'] };
      v.need = v.pain || v.need_cat; v.line = lineOfNeed(v.need_cat) || l.line || 'arewa';
      if (v.stage === 's02' && (!v.evidence || !v.next_step || !v.next_step_due)) return { ok: false, errors: ['Para entrar como calificada registra evidencia, siguiente paso y fecha.'] };
      const r = A.ops.convertLead(d.id, Object.assign(v, { account_id: v.account_id || null }));
      if (r.ok) setTimeout(() => A.go('opp', r.opp.id), 50);
      return res(r, 'Oportunidad creada');
    },
  });
};
A.act.nurtureLead = d => {
  const l = S().get('leads', d.id);
  U.modal({
    title: 'Mover a nurturing', body: `<div class="fgrid">${f('Motivo', 'reason', '', { type: 'select', options: cfg().dict.pauseReasons, empty: '—', req: true })}${f('Fecha de revisión', 'review', A.addDays(today(), 30), { type: 'date', req: true, hint: 'Opciones habituales: 30, 60 o 90 días según el detonante.' })}${f('Permiso para volver a contactar', 'permission', '', { type: 'select', options: [{ k: 'si', name: 'Sí' }, { k: 'no', name: 'No (respetar)' }, { k: 'no_preguntado', name: 'No se preguntó' }], empty: '—', req: true })}</div>`,
    onSubmit: v => { if (!v.reason || !v.review || !v.permission) return { ok: false, errors: ['Completa motivo, revisión y permiso.'] }; S().put('leads', Object.assign({}, l, { status: 'nurturing', nurturing_reason: v.reason, nurturing_review: v.review, contact_permission: v.permission })); return { ok: true, toast: 'Lead en nurturing' }; },
  });
};
A.act.discardLead = d => {
  const l = S().get('leads', d.id);
  U.modal({
    title: 'Descalificar lead', sub: 'Se conserva el registro con su motivo; no se borra.',
    body: `<div class="fgrid">${f('Motivo', 'reason', '', { type: 'select', options: cfg().dict.discardReasons, empty: '—', req: true })}${f('¿Lead válido para métricas?', 'valid', l.valid === false ? 'no' : 'si', { type: 'select', options: [{ k: 'si', name: 'Válido (persona real, no encaja)' }, { k: 'no', name: 'Inválido (spam, datos falsos)' }] })}${f('Pidió no ser contactado', 'opt_out', !!l.opt_out, { type: 'check', text: 'Respetar solicitud de no contacto' })}</div>`,
    onSubmit: v => { if (!v.reason) return { ok: false, errors: ['Elige el motivo.'] }; S().put('leads', Object.assign({}, l, { status: 'descalificado', discard_reason: v.reason, valid: v.valid === 'si', opt_out: v.opt_out })); return { ok: true, toast: 'Lead descalificado' }; },
  });
};
A.act.leadStatus = d => { const l = S().get('leads', d.id); S().put('leads', Object.assign({}, l, { status: d.status })); U.toast('Estado actualizado'); };

/* ---------- cuentas y contactos ---------- */
A.act.newAccount = () => A.accountForm(null);
A.act.editAccount = d => A.accountForm(S().get('accounts', d.id));
A.accountForm = function (a) {
  a = a || {};
  U.modal({
    title: a.id ? 'Editar cuenta' : 'Nueva cuenta',
    body: `<div data-dups></div><div class="fgrid">${f('Nombre comercial', 'name', a.name, { req: true })}${f('Razón social', 'legal_name', a.legal_name, { opt: true })}
      ${f('Sector', 'sector', a.sector, { type: 'select', options: cfg().dict.sectors, empty: 'Desconocido' })}${f('Subsector', 'subsector', a.subsector, { opt: true })}
      ${f('Tamaño (colaboradores)', 'size', a.size, { type: 'select', options: cfg().dict.sizes, empty: 'Desconocido' })}${f('Ciudad', 'city', a.city, { opt: true })}
      ${f('Estado de la relación', 'relation', a.relation || 'Prospecto', { type: 'select', options: cfg().dict.relation })}${f('Próximo contacto', 'next_contact', a.next_contact, { type: 'date', opt: true })}
      ${f('Unidades o sucursales', 'units', a.units, { type: 'number', min: 0, opt: true })}${f('Responsable', 'owner', a.owner || cfg().owner, { type: 'select', options: owners() })}
      ${f('Tipo', 'person_type', a.person_type || 'empresa', { type: 'select', options: A.PERSON_TYPES })}${f('RFC', 'rfc', a.rfc, { type: 'short', maxlength: 13, opt: true, hint: 'Se llena solo al subir su primera factura.' })}${f('Nota', 'notes', a.notes, { type: 'short', opt: true })}
      ${f('Histórica', 'historic', !!a.historic, { type: 'check', text: 'Cuenta histórica: no aparece al elegir cuenta ni en sugerencias', full: true })}</div>`,
    init: form => { form.addEventListener('input', () => { const n = form.elements.name.value; const box = form.querySelector('[data-dups]'); const mm = n ? A.calc.matchAccounts(n, M().accounts, a.id) : []; box.innerHTML = mm.length ? `<div class="banner warn" style="margin:0">${I('alert')}<div>Ya existe: ${mm.map(x => `<b>${e(x.name)}</b> (${Math.round(x.s * 100)}%${x.historic ? ' · histórica' : ''})`).join(', ')}</div></div>` : ''; }); },
    onSubmit: v => { if (!v.name) return { ok: false, errors: ['El nombre es requerido.'] }; const o = A.ops.saveAccount(Object.assign({}, a, v)); if (!a.id) setTimeout(() => A.go('account', o.id), 50); return { ok: true, toast: 'Cuenta guardada' }; },
  });
};
A.act.newContact = d => A.contactForm({ account_id: d.account || '' }, d.opp);
A.act.editContact = d => { A.gq = ''; A.contactForm(S().get('contacts', d.id)); };
A.contactForm = function (c, oppId) {
  c = c || {};
  const m = M();
  const roles = c.id ? (m.linksByCt[c.id] || []).map(l => `${e((m.oppById[l.opportunity_id] || {}).name || '')}: ${(l.roles || []).map(A.roleName).join(', ') || 'sin rol'}`) : [];
  U.modal({
    title: c.id ? 'Contacto' : 'Nuevo contacto', sub: c.id ? e(U.accName(m, c.account_id)) : '',
    body: `<div class="fgrid">${f('Nombre', 'name', c.name, { req: true })}${f('Puesto', 'title', c.title, { opt: true, hint: 'El puesto no define el rol en la compra.' })}
      <label class="field"><span>Cuenta</span><select name="account_id">${accOptions(c.account_id)}</select></label>
      ${f('Preferencia de contacto', 'pref', c.pref, { type: 'select', options: cfg().dict.actChannels.filter(x => x !== 'Interno'), empty: 'Sin preferencia' })}
      ${f('Correo', 'email', c.email, { type: 'email', opt: true })}${f('Teléfono', 'phone', c.phone, { type: 'tel', opt: true })}
      ${f('Permiso de contacto', 'permission', c.permission || 'pendiente', { type: 'select', options: [{ k: 'si', name: 'Sí' }, { k: 'pendiente', name: 'Pendiente' }, { k: 'no', name: 'No' }] })}
      ${f('No contactar (opt-out)', 'opt_out', !!c.opt_out, { type: 'check', text: 'Pidió no ser contactado' })}
    </div>
    <details class="more"><summary>${I('gift')} Cumpleaños (opcional)</summary><p class="small muted" style="margin:8px 0">Solo si la persona lo compartió. Sirve para atención humana respetuosa; nunca para puntuar, segmentar anuncios ni felicitar en automático.</p><div class="fgrid">
      ${f('Día', 'birthday_day', c.birthday_day, { type: 'number', min: 1, max: 31 })}${f('Mes', 'birthday_month', c.birthday_month, { type: 'select', options: A.MESES_L.map((x, i) => ({ k: i + 1, name: x })), empty: '—' })}
      ${f('Año (solo si es necesario)', 'birthday_year', c.birthday_year, { type: 'number', min: 1920, max: 2015 })}</div></details>
    <details class="more"><summary>${I('lock')} Notas autorizadas (privadas)</summary><div style="margin-top:8px">${f('Nota privada', 'notes_private', c.notes_private, { type: 'short', hint: 'No se muestra en paneles generales ni se comparte con plataformas publicitarias.' })}</div></details>
    ${roles.length ? `<div><span class="lbl">Roles por oportunidad</span><ul class="small" style="margin:6px 0 0;padding-left:18px">${roles.map(r => `<li>${r}</li>`).join('')}</ul></div>` : ''}`,
    extra: c.id ? `<button type="button" class="btn danger" data-act="delBirthday" data-id="${e(c.id)}">Borrar cumpleaños</button>` : '',
    onSubmit: v => {
      if (!v.name) return { ok: false, errors: ['El nombre es requerido.'] };
      if (!v.account_id) return { ok: false, errors: ['Asocia el contacto a una cuenta.'] };
      const dupe = A.calc.matchContacts({ email: v.email, phone: v.phone }, M().contacts, c.id).filter(x => x.level === 'exacto');
      if (dupe.length) return { ok: false, errors: [`Ya existe ${dupe[0].name} con ese correo.`] };
      if ((v.birthday_day && !v.birthday_month) || (!v.birthday_day && v.birthday_month)) return { ok: false, errors: ['Cumpleaños: registra día y mes, o ninguno.'] };
      const saved = A.ops.saveContact(Object.assign({}, c, v, { birthday_month: v.birthday_month ? +v.birthday_month : null }));
      if (oppId) S().put('opp_contacts', { opportunity_id: oppId, contact_id: saved.id, roles: [], stance: 'desconocida', influence: null, access: null });
      return { ok: true, toast: 'Contacto guardado' };
    },
  });
};
A.act.delBirthday = d => { S().patch('contacts', d.id, { birthday_day: null, birthday_month: null, birthday_year: null }, 'borrar cumpleaños'); U.closeModal(); U.toast('Cumpleaños eliminado'); };

/* ---------- oportunidades ---------- */
A.act.newOpp = d => {
  const m = M(); const acc = d && d.account ? S().get('accounts', d.account) : null;
  const prevContract = d && d.contract ? S().get('contracts', d.contract) : null;
  U.modal({
    title: prevContract ? 'Nueva oportunidad de expansión' : 'Nueva oportunidad', sub: 'Cada oportunidad es una necesidad o decisión de compra independiente: no una empresa ni una factura.',
    body: `<div class="fgrid">
      <label class="field"><span>Cuenta <em>(o crea una abajo)</em></span><select name="account_id">${accOptions(acc ? acc.id : '')}</select></label>${f('Cuenta nueva', 'account_name', '', { opt: true })}
      ${needField('', { req: true })}${productField('', null, { opt: true })}
      ${f('Dolor en palabras del cliente', 'pain', '', { type: 'short', full: true, ph: 'Cómo lo dijo el cliente, en una frase', hint: PAIN_HINT })}
      ${f('Nombre de la oportunidad', 'name', '', { opt: true, ph: 'Se propone con la cuenta y el producto o necesidad' })}
      ${f('Contacto asociado', 'contact_id', '', { type: 'select', options: m.contacts.map(c => ({ k: c.id, name: `${c.name} · ${U.accName(m, c.account_id)}` })), empty: '— Ninguno aún —' })}
      ${f('Modalidad', 'sales_motion', prevContract ? 'expansion' : 'consultiva', { type: 'select', options: A.MOTIONS })}
      ${f('Canal de adquisición', 'acquisition_channel', '', { type: 'select', options: cfg().dict.channels, empty: '— Elegir —', req: true })}
      ${f('Tipo de cuenta', 'account_type', prevContract ? 'existente' : '', { type: 'select', options: [{ k: 'nuevo', name: 'Nueva' }, { k: 'existente', name: 'Existente' }], empty: 'Calcular automáticamente' })}
      ${f('Socio (alianza)', 'partner_name', '', { opt: true, hint: 'p. ej. CELIDERH. Registra el acuerdo; no se asume un reparto.' })}
      ${f('Monto neto atribuible a Arewá (MXN)', 'value_net', null, { type: 'number', min: 0, step: '1000', opt: true, hint: 'Sin IVA. Vacío = desconocido.' })}
      ${f('Valor total del contrato (alianza)', 'value_total', null, { type: 'number', min: 0, step: '1000', opt: true })}
      ${f('Siguiente acción', 'next_step', '', { type: 'cat', options: K().nextSteps, req: true })}${f('Fecha', 'next_step_due', A.addBizDays(today(), 1), { type: 'date', req: true, quick: true })}
    </div>${U.aosq({}, { req: A.calc.aosGate(cfg(), 's01') })}`,
    init: form => A.aosBind(form, () => { const acc = form.elements.account_id.value ? S().get('accounts', form.elements.account_id.value) : null; return A.calc.aosSuggest({ sector: acc && acc.sector, need_cat: form.elements.need_cat.value, existing: form.elements.acquisition_channel.value === 'Referido' || !!(acc && /Cliente/.test(acc.relation || '')) || !!prevContract, today: today() }, cfg()); }),
    onSubmit: v => {
      const q = A.aosRead(v); if (q.error) return { ok: false, errors: [q.error] };
      let accountId = v.account_id;
      if (!accountId && !v.account_name) return { ok: false, errors: ['Elige o crea la cuenta.'] };
      if (!v.need_cat) return { ok: false, errors: ['Elige la necesidad.'] };
      v.need = v.pain || v.need_cat;
      v.line = A.productLine(v.product) || lineOfNeed(v.need_cat) || 'arewa';
      if (!v.name) v.name = `${v.product || String(v.need_cat).replace(/^Otro: /, '')} · ${accountId ? U.accName(M(), accountId) : v.account_name}`;
      if (!v.acquisition_channel) return { ok: false, errors: ['Registra el canal de adquisición (se conserva como origen).'] };
      if (!v.next_step || !v.next_step_due) return { ok: false, errors: ['Acuerda la siguiente acción con fecha.'] };
      if (!accountId) { const dup = A.calc.matchAccounts(v.account_name, M().accounts).filter(x => x.level === 'probable'); if (dup.length && !dup[0].historic) return { ok: false, errors: [`Ya existe la cuenta «${dup[0].name}». Elígela en la lista.`] }; accountId = dup.length ? dup[0].id : A.ops.saveAccount({ name: v.account_name }).id; if (dup.length) S().patch('accounts', accountId, { historic: false }, 'reactivada por oportunidad nueva'); }
      const data = { aos: q.scores, account_id: accountId, name: v.name, need: v.need, need_cat: v.need_cat, line: v.line, solution: v.product ? { program: v.product } : {}, sales_motion: v.sales_motion, acquisition_channel: v.acquisition_channel, partner_name: v.partner_name, value_net: v.value_net, value_total: v.value_total, next_step: v.next_step, next_step_due: v.next_step_due, next_step_owner: cfg().owner, evidence: 'Necesidad potencial identificada y contacto asociado' };
      if (v.account_type) data.account_type = v.account_type;
      if (prevContract) { data.previous_contract_id = prevContract.id; data.previous_opportunity_id = prevContract.opportunity_id; }
      const r = A.ops.createOpp(data);
      if (r.ok && v.contact_id) S().put('opp_contacts', { opportunity_id: r.opp.id, contact_id: v.contact_id, roles: ['detector'], stance: 'desconocida', access: 'directo' });
      if (r.ok) setTimeout(() => A.go('opp', r.opp.id), 50);
      return res(r, 'Oportunidad creada');
    },
  });
};
A.act.editOpp = d => {
  const o = S().get('opportunities', d.id);
  U.modal({
    title: 'Datos de la oportunidad',
    body: `<div class="fgrid">${f('Nombre', 'name', o.name, { req: true })}${f('Responsable', 'owner', o.owner, { type: 'select', options: owners() })}
      ${f('Monto neto atribuible a Arewá (MXN, sin IVA)', 'value_net', o.value_net, { type: 'number', min: 0, step: '1000', hint: 'Vacío = desconocido: se marca incompleto, nunca como cero.' })}
      ${f('Valor total del contrato (opcional)', 'value_total', o.value_total, { type: 'number', min: 0, step: '1000', hint: 'Para alianzas: total al cliente; no se suma como ingreso propio.' })}
      ${f('Fecha probable de cierre', 'expected_close', o.expected_close, { type: 'date' })}${f('Aún no se conoce la fecha', 'close_unknown', !!o.close_unknown, { type: 'check', text: 'Fecha desconocida (excepción visible)' })}
      ${f('Modalidad', 'sales_motion', o.sales_motion, { type: 'select', options: A.MOTIONS })}${f('Canal de adquisición', 'acquisition_channel', o.acquisition_channel, { type: 'select', options: cfg().dict.channels, empty: '—' })}
      ${f('Tipo de cuenta', 'account_type', o.account_type, { type: 'select', options: [{ k: 'nuevo', name: 'Nueva' }, { k: 'existente', name: 'Existente' }] })}${f('Socio', 'partner_name', o.partner_name, { opt: true })}
      ${f('Línea', 'line', o.line || 'arewa', { type: 'select', options: A.LINES })}
      ${f('Acuerdo con el socio', 'partner_agreement', o.partner_agreement, { type: 'short', full: true, opt: true, hint: 'Responsabilidades y reparto según el acuerdo escrito. No se asume reparto uniforme.' })}
    </div>`,
    onSubmit: v => {
      if (!v.name) return { ok: false, errors: ['Nombre requerido.'] };
      if (v.value_total !== null && v.value_net !== null && v.value_net > v.value_total) return { ok: false, errors: ['La parte atribuible no puede ser mayor al valor total.'] };
      S().put('opportunities', Object.assign({}, o, v, { close_unknown: v.expected_close ? false : v.close_unknown })); return { ok: true, toast: 'Oportunidad actualizada' };
    },
  });
};
A.moveForm = function (oppId, to) {
  const o = S().get('opportunities', oppId); const fi = A.STAGE_IDX[o.stage];
  const ti = to ? A.STAGE_IDX[to] : Math.min(fi + 1, 6);
  const target = A.STAGES[ti];
  U.modal({
    title: 'Cambiar etapa', sub: `${e(o.name)} · actual: ${A.stageById(o.stage).n} ${e(A.stageById(o.stage).name)}`,
    body: `<div class="fgrid">
      ${f('Etapa destino', 'to', target.id, { type: 'select', options: A.STAGES.filter(s => s.id !== o.stage).map(s => ({ k: s.id, name: `${s.n} ${s.name} · ${Math.round(cfg().probs[s.id] * 100)}%` })) })}
      ${f('Fecha real del cambio', 'at', today(), { type: 'date', max: today(), req: true })}
      <div class="field full" data-crit><span>Criterio</span><div class="small muted" data-crit-text></div></div>
      ${f('Hitos cumplidos de ' + A.stageById(o.stage).short, 'hitos', A.stageById(o.stage).checklist.filter((c, i) => (o.checklist || {})[o.stage + ':' + i]), { type: 'checks', options: A.stageById(o.stage).checklist, full: true })}
      ${f('Evidencia del comprador', 'ev_type', '', { type: 'cat', options: K().evidenceTypes, hint: 'Qué dijo o hizo el comprador. No cuenta el número de actividades.' })}${f('Referencia', 'ev_ref', '', { type: 'short', opt: true, ph: 'Correo del 3 dic, reunión con dirección…' })}
      ${f('Motivo (salto o retroceso)', 'reason', '', { type: 'short', full: true, opt: true })}
      <div class="full" data-req-next><div class="fgrid">
        ${f('Siguiente paso', 'next_step', o.next_step, { type: 'cat', options: K().nextSteps, req: true })}${f('Fecha', 'next_step_due', o.next_step_due, { type: 'date', req: true, quick: true })}
        ${f('Responsable', 'next_step_owner', o.next_step_owner || cfg().owner, { type: 'select', options: owners() })}${f('Acordado con el comprador', 'next_step_agreed', !!o.next_step_agreed, { type: 'check', text: 'Sí, lo acordamos' })}
        ${f('Fecha probable de cierre', 'expected_close', o.expected_close, { type: 'date' })}${f('Aún no se conoce', 'close_unknown', !!o.close_unknown, { type: 'check', text: 'Fecha desconocida: crear tarea de validación' })}
      </div></div>
      <div class="full" data-aos>${U.aosq(A.ops.latestScores(oppId) || {}, { title: 'Calificación AOS al avanzar', sub: 'Actualiza lo que aprendiste. Los factores marcados como requeridos no pueden quedar en N/D para entrar a la etapa destino.' })}</div>
      <div class="full fgrid" data-req-acc>${f('Aceptación explícita', 'acc_type', '', { type: 'cat', options: K().acceptTypes, hint: 'Un sí verbal es compromiso, no ganado.' })}${f('Referencia', 'acc_ref', '', { type: 'short', opt: true, ph: 'Fecha y quién la envió' })}</div>
    </div>`,
    submit: 'Mover etapa',
    init: form => {
      const upd = () => {
        const t = form.elements.to.value, s = A.stageById(t), i = A.STAGE_IDX[t];
        form.querySelector('[data-crit-text]').innerHTML = `<b>Entrada:</b> ${e(s.entry)}<br><b>Evidencia de salida:</b> ${e(s.exit)}${i > fi + 1 ? `<br><b>Se omiten como no aplicables:</b> ${A.STAGES.slice(fi + 1, i).map(x => x.n + ' ' + x.short).join(', ')}. Requiere motivo.` : i < fi ? '<br><b>Retroceso:</b> requiere motivo.' : ''}`;
        form.querySelector('[data-req-next]').hidden = i < 1;
        form.querySelector('[data-req-acc]').hidden = t !== 's07';
        A.aosSetGate(form, i > fi ? A.calc.aosGate(cfg(), t) : []);
      };
      A.aosBind(form, () => { const acc = S().get('accounts', o.account_id) || {}; return A.calc.aosSuggest({ sector: acc.sector, need_cat: o.need_cat, existing: o.account_type === 'existente' || o.acquisition_channel === 'Referido', links: M().linksByOpp[o.id] || [], expected_close: form.elements.expected_close.value || o.expected_close, close_unknown: form.elements.close_unknown.checked, today: today() }, cfg()); });
      form.elements.to.addEventListener('change', upd); upd();
    },
    onSubmit: v => {
      const q = A.aosRead(v); if (q.error) return { ok: false, errors: [q.error] }; v.aos = q.scores;
      v.evidence = v.ev_type ? evText(v.ev_type, v.ev_ref, v.hitos) : '';
      if (v.acc_type) v.acceptance_evidence = evText(v.acc_type, v.acc_ref);
      const chk = Object.assign({}, o.checklist); A.stageById(o.stage).checklist.forEach((c, i) => { chk[o.stage + ':' + i] = (v.hitos || []).includes(c); });
      const r = A.ops.moveStage(oppId, Object.assign(v, { expected_close: v.expected_close || undefined }));
      if (r.ok) S().patch('opportunities', oppId, { checklist: chk }, 'hitos');
      return res(r, 'Etapa actualizada');
    },
  });
};
A.act.move = d => A.moveForm(d.id, d.to);
A.act.nextStep = d => {
  const o = S().get('opportunities', d.id);
  U.modal({
    title: 'Siguiente paso', sub: e(o.name),
    body: `<div class="fgrid">${f('Siguiente paso', 'next_step', o.next_step, { type: 'cat', options: K().nextSteps, req: true })}${f('Fecha', 'next_step_due', o.next_step_due || A.addBizDays(today(), 1), { type: 'date', req: true, quick: true })}${f('Responsable', 'next_step_owner', o.next_step_owner || cfg().owner, { type: 'select', options: owners() })}${f('Acordado con el comprador', 'next_step_agreed', !!o.next_step_agreed, { type: 'check', text: 'Sí, lo acordamos' })}${o.next_step_due && o.next_step_due < today() ? f('Motivo de la reprogramación', 'reason', '', { type: 'cat', options: ['El cliente pidió otra fecha', 'No logré contactarlo', 'Prioridad interna', 'Otro'], req: true }) : ''}</div>`,
    onSubmit: v => { if (o.next_step_due && o.next_step_due < today() && !v.reason) return { ok: false, errors: ['Reprogramar un paso vencido requiere motivo.'] }; return res(A.ops.setNextStep(d.id, v), 'Siguiente paso guardado'); },
  });
};
A.act.wait = d => {
  const o = S().get('opportunities', d.id);
  U.modal({
    title: 'Espera acordada', sub: 'Cuando el comprador pide esperar, el sistema no te pedirá contactarlo antes de la fecha. Tus compromisos propios siguen visibles.',
    body: `<div class="fgrid">${f('Retomar el', 'until', o.wait_until || A.addDays(today(), 30), { type: 'date', req: true })}${f('Motivo', 'reason', o.wait_reason, { type: 'cat', options: K().waitReasons, req: true })}</div>`,
    onSubmit: v => res(A.ops.setWait(d.id, v), 'Espera registrada'),
  });
};
A.act.clearWait = d => { A.ops.clearWait(d.id); U.toast('Espera finalizada'); };
A.act.pause = d => U.modal({
  title: 'Pausar (nurturing)', sub: 'La pausa es un estado, no una etapa: sale del forecast activo hasta reactivarse con evidencia.',
  body: `<div class="fgrid">${f('Motivo', 'reason', '', { type: 'select', options: cfg().dict.pauseReasons, empty: '—', req: true })}${f('Permiso para contactar', 'permission', '', { type: 'select', options: [{ k: 'si', name: 'Sí' }, { k: 'no', name: 'No' }, { k: 'no_preguntado', name: 'No se preguntó' }], empty: '—', req: true })}${f('Fecha de revisión', 'review', A.addDays(today(), 60), { type: 'date' })}${f('Detonante', 'trigger', '', { type: 'cat', options: K().waitReasons, empty: '— Ninguno —' })}</div>`,
  onSubmit: v => res(A.ops.pause(d.id, v), 'Oportunidad en pausa'),
});
A.act.reactivate = d => {
  const o = S().get('opportunities', d.id);
  U.modal({
    title: 'Reactivar', sub: 'Revalida los datos y decide si es la misma oportunidad o una necesidad nueva.',
    body: `<div class="fgrid">${f('Tipo', 'mode', 'misma', { type: 'select', options: [{ k: 'misma', name: 'Misma oportunidad (continúa el historial)' }, { k: 'nueva', name: 'Nueva necesidad (nueva oportunidad vinculada)' }] })}${f('Evidencia nueva', 'ev_type', '', { type: 'cat', options: K().evidenceTypes, req: true })}${f('Referencia', 'ev_ref', '', { type: 'short', opt: true })}${f('Siguiente paso', 'next_step', '', { type: 'cat', options: K().nextSteps, req: true })}${f('Fecha', 'next_step_due', A.addBizDays(today(), 2), { type: 'date', req: true, quick: true })}${needField('', { name: 'need', label: 'Necesidad (si es nueva)' })}</div>`,
    onSubmit: v => {
      v.evidence = v.ev_type ? evText(v.ev_type, v.ev_ref) : ''; const r = A.ops.reactivate(d.id, v); if (r.ok && r.opp && r.opp.id !== d.id) setTimeout(() => A.go('opp', r.opp.id), 50); return res(r, 'Reactivada'); },
  });
};
A.act.lose = d => U.modal({
  title: 'Cerrar como perdida', sub: 'Cerrar con respeto: agradecer, registrar el motivo y pedir permiso para seguir la relación. No se cierra por silencio.',
  body: `<div class="fgrid">${f('Motivo confirmado', 'reason', '', { type: 'select', options: cfg().dict.lossReasons, empty: '—', req: true })}${f('Fecha de la decisión', 'at', today(), { type: 'date', max: today(), req: true })}${f('Cómo se confirmó', 'evidence', '', { type: 'cat', options: K().confirmWays })}${f('Aprendizaje', 'learning', '', { type: 'short', full: true, opt: true, ph: 'Qué harías distinto, en una frase' })}${f('Permiso para continuar la relación', 'keep_contact', '', { type: 'select', options: [{ k: 'si', name: 'Sí' }, { k: 'no', name: 'No' }, { k: 'no_preguntado', name: 'No se preguntó' }], empty: '—' })}${f('Encuesta', 'invite_cx', true, { type: 'check', text: 'Registrar invitación a encuesta breve y voluntaria' })}</div>`,
  onSubmit: v => res(A.ops.lose(d.id, v), 'Cerrada como perdida'),
});
/* ganar y crear proyecto: lo mínimo para cerrar; el resto se completa después en Finanzas */
const chipRadio = (name, opts, val) => `<div class="chipsel" role="radiogroup">${opts.map(x => { const k = typeof x === 'object' ? x.k : x, n = typeof x === 'object' ? x.name : x; return `<label><input type="radio" name="${name}" value="${e(k)}" ${k === val ? 'checked' : ''}><span>${e(n)}</span></label>`; }).join('')}</div>`;
A.act.win = d => {
  const o = S().get('opportunities', d.id), m = M(), rate = cfg().ivaRate || 0;
  const props = (m.propsByOpp[d.id] || []).filter(p => p.status !== 'borrador').sort((a, b) => b.version - a.version);
  const accs = A.liveAccounts(m.accounts, o.account_id).sort((a, b) => (a.name || '').localeCompare(b.name || '')).map(a => ({ k: a.id, name: a.name }));
  const lastBill = id => { const c = m.contracts.filter(c => c.account_id === id).sort((a, b) => (b.contracted_at || '').localeCompare(a.contracted_at || ''))[0]; return (c && c.billing) || 'factura'; };
  const net0 = props[0] ? +props[0].value_net : +o.value_net || 0, bill0 = lastBill(o.account_id);
  const tot0 = net0 ? (bill0 === 'efectivo' ? net0 : Math.round(net0 * (1 + rate) * 100) / 100) : '';
  const oppAcc = (m.acById[o.account_id] || {}).name || 'la cuenta de la oportunidad';
  const tok = x => A.normName(x || '').split(' ').filter(Boolean).sort().join(' '), parts = String(o.name || '').split(/\s+·\s+/);
  const name0 = parts.length > 1 && tok(parts[0]) === tok(oppAcc) ? parts.slice(1).join(' · ') : (o.name || '');
  U.modal({
    title: 'Ganar y crear proyecto', sub: e(o.name),
    body: `<div class="fgrid">
      ${f('¿Quién te paga?', 'payer_id', o.account_id, { type: 'select', options: accs, req: true, full: true })}
      <p class="small muted full" id="win-eu" hidden>«${e(oppAcc)}» queda como usuario del proyecto.</p>
      ${f('Nombre del proyecto', 'concept', name0, { type: 'short', full: true, hint: 'Así lo vas a ubicar en Finanzas.' })}
      ${f('Total que te van a pagar (MXN)', 'total', tot0, { type: 'number', min: 0, step: '0.01', req: true, hint: props[0] ? `Sale de la propuesta v${props[0].version}.` : '' })}
      ${f('Fecha', 'at', today(), { type: 'date', max: today(), req: true })}
      <p class="es-prev full" id="win-prev"></p>
      <div class="field full"><span>¿Cómo te dijeron que sí? <em>(requerido)</em></span>${chipRadio('acc_type', ['Contrato firmado', 'Orden de compra', 'Correo', 'WhatsApp por escrito', 'Otro'], '')}</div>
      ${f('Referencia', 'acc_ref', '', { type: 'short', opt: true, full: true, ph: 'Folio de OC, fecha del mensaje…' })}
      <div class="field full"><span>Facturación</span>${chipRadio('billing', [{ k: 'factura', name: 'Con factura' }, { k: 'efectivo', name: 'Sin factura' }], bill0)}</div>
    </div>
    <details class="es-more"><summary>Detalles del proyecto (opcional)</summary><div class="fgrid">
      ${f('Propuesta aceptada', 'proposal_id', props[0] ? props[0].id : '', { type: 'select', options: props.map(p => ({ k: p.id, name: `v${p.version} · ${A.fmtMoney(p.value_net)} · ${p.status}` })), empty: '— Venta directa, sin propuesta —' })}
      ${f('Días de crédito', 'credit_days', String(cfg().fin.creditDaysDefault), { type: 'select', options: ['0', '15', '30', '45', '60'] })}
      ${f('Inicio del proyecto', 'start_date', '', { type: 'date' })}${f('Fin del proyecto', 'end_date', '', { type: 'date' })}
      ${f('Condiciones de pago', 'payment_terms', props[0] ? props[0].conditions : '', { type: 'cat', options: K().payTerms, empty: '—' })}
      ${f('Valor total con el socio (alianza)', 'value_total', o.value_total, { type: 'number', min: 0, opt: true })}
      ${f('Condiciones de inicio', 'start_conditions', [], { type: 'checks', options: K().startConds, full: true })}
      ${f('Riesgos', 'risks', '', { type: 'short', opt: true })}${f('Responsables', 'responsibles', cfg().owner, { opt: true })}
      ${f('Encuesta', 'invite_cx', true, { type: 'check', text: 'Registrar invitación a encuesta breve y voluntaria' })}
    </div></details>
    ${o.stage !== 's07' ? `<p class="small" style="margin-top:12px"><button type="button" class="lnk" data-act="winVerbal" data-id="${e(o.id)}">Solo fue de palabra: pasar a Comprometido</button></p>` : ''}`,
    submit: 'Ganar y crear proyecto',
    init: form => {
      const upd = () => {
        const T = A.num(form.elements.total.value) || 0, ef = (form.querySelector('[name=billing]:checked') || {}).value === 'efectivo';
        const net = ef ? T : Math.round(T / (1 + rate) * 100) / 100;
        form.querySelector('#win-prev').textContent = T ? (ef ? `Sin factura: el neto es el total, ${A.fmtMoney(T)}.` : `Neto ${A.fmtMoney(net, { cents: true })} · IVA ${A.fmtMoney(Math.round((T - net) * 100) / 100, { cents: true })}. Las retenciones se ajustan al subir el XML.`) : '';
        form.querySelector('#win-eu').hidden = form.elements.payer_id.value === o.account_id;
      };
      let billTouched = false;
      form.querySelectorAll('[name=billing]').forEach(r => r.addEventListener('change', () => { billTouched = true; }));
      form.elements.payer_id.addEventListener('change', () => { if (billTouched) return; const b = lastBill(form.elements.payer_id.value); const r = form.querySelector(`[name=billing][value="${b}"]`); if (r) r.checked = true; upd(); });
      form.addEventListener('input', upd); form.addEventListener('change', upd); upd();
    },
    onSubmit: v => {
      if (!v.acc_type) return { ok: false, errors: ['Marca cómo te dijeron que sí. Si fue solo de palabra, pásala a Comprometido.'] };
      v.acceptance_doc = evText(v.acc_type, v.acc_ref);
      if (!v.proposal_id) v.no_proposal_reason = 'Venta directa (sin propuesta formal)';
      v.start_conditions = (v.start_conditions || []).join(', ') || null;
      const r = A.ops.win(d.id, v); if (!r.ok) return r;
      const ct = S().get('contracts', r.contract.id) || r.contract;
      if (!r.already) setTimeout(() => A.act.saleGo({ id: ct.id }), 0);
      return res(r, r.already ? 'Ya existía el proyecto: no se duplicó' : `Proyecto ${ct.folio || ''} creado`.replace('  ', ' '));
    },
  });
};
A.act.winVerbal = d => { U.closeModal(); A.moveForm(d.id, 's07'); };
/* borrar oportunidades y leads capturados por error (lo que el cliente rechazó se cierra como perdido) */
A.act.delOpp = d => {
  const o = S().get('opportunities', d.id); if (!o) return;
  const L = A.ops.oppLinks(d.id), n = L.n;
  if (L.contract) return U.modal({ title: 'Eliminar oportunidad', sub: e(o.name), cancel: 'Cerrar',
    body: `<p>Esta oportunidad ya es el proyecto <b>${e(L.contract.folio || '')}</b> en Finanzas. Si fue un error, elimina primero la venta desde su panel: la oportunidad regresa al embudo y ahí ya se puede borrar.</p>`,
    extra: `<button type="button" class="btn" data-close data-act="saleGo" data-id="${e(L.contract.id)}">Ver proyecto</button>` });
  const parts = [[n.activities, 'seguimiento', 'seguimientos'], [n.tasks, 'tarea', 'tareas'], [n.proposals, 'propuesta', 'propuestas']].filter(x => x[0]).map(([k, a, b]) => `${k} ${k === 1 ? a : b}`);
  U.modal({ title: 'Eliminar oportunidad', sub: e(o.name), submit: 'Eliminar',
    body: `<p>Se borra esta oportunidad${parts.length ? ' con ' + parts.join(', ') : ''}, su AOS y su historial de etapas.</p>${L.leads.length ? '<p class="small muted">El lead de origen regresa a Leads.</p>' : ''}<p class="tiny muted">Es para duplicados o errores de captura. Si el cliente dijo que no, mejor ciérrala como perdida: así queda el motivo. La base guarda copia de lo que se borra.</p>`,
    onSubmit: () => { const r = A.ops.deleteOpp(d.id); if (r.ok) setTimeout(() => A.go('pipeline'), 0); return res(r, 'Oportunidad eliminada'); } });
};
A.act.delLead = d => {
  const l = S().get('leads', d.id); if (!l) return;
  U.modal({ title: 'Eliminar lead', sub: e(l.company || l.contact_name || 'Lead'), submit: 'Eliminar',
    body: '<p>Se borra este lead y sus seguimientos.</p><p class="tiny muted">Es para duplicados o errores de captura. Si no es cliente para ti, mejor descalifícalo: así queda el motivo.</p>',
    onSubmit: () => res(A.ops.deleteLead(d.id), 'Lead eliminado') });
};

/* ---------- actividades y compromisos ---------- */
A.act.logActivity = d => A.activityForm(d || {});
A.activityForm = function (d) {
  const opp = d.opp ? S().get('opportunities', d.opp) : null;
  const tasks = opp ? (M().tasksByOpp[opp.id] || []).filter(t => t.status === 'pendiente' && t.owner_side === 'arewa') : [];
  const sug = opp ? A.calc.suggestion(opp, M()) : null;
  const pills = (name, list, sel) => `<div class="pills wide" role="radiogroup" aria-label="${e(name)}">${list.map(x => `<label><input type="radio" name="${name}" value="${e(x.k)}" ${x.k === sel ? 'checked' : ''}>${e(x.name)}</label>`).join('')}</div>`;
  U.modal({
    title: 'Registrar seguimiento', sub: 'Tipo, resultado y siguiente paso. La nota es opcional.',
    body: `${sug ? `<div class="banner demo" style="margin:0">${I('bulb')}<div><b>Sugerencia de valor:</b> ${e(sug.tip)}. <span class="small">Evidencia posible: ${e(sug.evidence)}.</span></div></div>` : ''}
    <div class="fgrid">
      ${!opp ? `<label class="field full"><span>Oportunidad</span><select name="opportunity_id">${oppOptions(d.opp || '')}</select></label>` : `<input type="hidden" name="opportunity_id" value="${e(opp.id)}">`}
      ${d.lead ? `<input type="hidden" name="lead_id" value="${e(d.lead)}">` : ''}
      ${f('Tipo de actividad', 'act_type', 'WhatsApp', { type: 'cat', options: K().actTypes, req: true })}${f('Fecha', 'date', today(), { type: 'date', max: today(), req: true })}
      <div class="field full"><span>Resultado</span>${pills('act_result', A.ACT_RESULTS, 'respondio')}<small class="hint">La falta de respuesta se registra; no es un fallo.</small></div>
      <div class="full" data-obj hidden>${f('Objeción', 'objection', '', { type: 'cat', options: K().objections })}</div>
      ${f('Nota', 'note', '', { type: 'short', full: true, opt: true, ph: 'Solo si aporta algo que el catálogo no dice' })}
      ${tasks.length ? f('Esto cumple un compromiso propio', 'task_id', '', { type: 'select', options: tasks.map(t => ({ k: t.id, name: `${t.title} · vence ${A.fmtDate(t.due)}` })), empty: 'No', full: true }) : ''}
      ${f('Siguiente paso', 'next_action', '', { type: 'cat', options: K().nextSteps, empty: '— Sin cambio —' })}${f('Fecha', 'next_action_due', '', { type: 'date', quick: true })}
      ${f('Acordado con el comprador', 'next_agreed', false, { type: 'check', text: 'El siguiente paso quedó acordado' })}
    </div>
    <details class="more"><summary>Más detalle (opcional)</summary><div class="fgrid" style="margin-top:10px">
      ${f('Vínculo con su necesidad', 'relevance', 'explicita', { type: 'select', options: [{ k: 'explicita', name: 'Explícito: responde a su necesidad' }, { k: 'plausible', name: 'Plausible' }, { k: 'ninguna', name: 'Sin vínculo' }] })}
      ${f('Enlace de evidencia', 'evidence_link', '', { type: 'short', ph: 'https://…' })}</div></details>`,
    init: form => { const upd = () => { const r = form.querySelector('input[name=act_result]:checked'); form.querySelector('[data-obj]').hidden = !(r && r.value === 'objecion'); }; form.addEventListener('change', upd); upd(); },
    onSubmit: v => {
      if (!v.opportunity_id && !v.lead_id) return { ok: false, errors: ['Elige la oportunidad (o registra desde el lead).'] };
      if (!v.act_type) return { ok: false, errors: ['Elige el tipo de actividad.'] };
      if (v.evidence_link && /^javascript:/i.test(v.evidence_link)) return { ok: false, errors: ['Enlace no válido.'] };
      if (v.next_action && !v.next_action_due) return { ok: false, errors: ['Ponle fecha al siguiente paso.'] };
      const map = A.actFromCatalog(String(v.act_type).replace(/^Otro: .*/, 'Otro'), v.act_result);
      const rn = (A.ACT_RESULTS.find(x => x.k === v.act_result) || {}).name || '';
      const summary = [v.act_type, rn, v.act_result === 'objecion' && v.objection ? 'objeción: ' + v.objection : '', v.note].filter(Boolean).join(' · ');
      const o = v.opportunity_id ? S().get('opportunities', v.opportunity_id) : null;
      const r = A.ops.addActivity(Object.assign({}, v, map, { summary, objection: v.act_result === 'objecion' ? v.objection : null, account_id: o ? o.account_id : null }));
      if (r.ok && o && v.act_result === 'objecion' && v.objection) S().patch('opportunities', o.id, { objections: [...new Set([...(o.objections || []), v.objection])] }, 'objeción');
      return res(r, 'Seguimiento registrado');
    },
  });
};
A.act.addTask = d => U.modal({
  title: 'Nuevo compromiso', sub: 'Separa lo que prometió Arewá de lo que prometió el comprador.',
  body: `<div class="fgrid">${!d.opp ? `<label class="field full"><span>Oportunidad</span><select name="opportunity_id">${oppOptions('')}</select></label>` : ''}${f('Compromiso', 'title', '', { type: 'cat', options: ['Enviar propuesta', 'Enviar información o material', 'Compartir resultados', 'Agendar sesión', 'Enviar contrato', 'Enviar orden de compra (comprador)', 'Aprobar presupuesto (comprador)', 'Otro'], req: true, full: true })}${f('De quién es', 'owner_side', 'arewa', { type: 'select', options: [{ k: 'arewa', name: 'Arewá (propio)' }, { k: 'comprador', name: 'Comprador' }] })}${f('Vence', 'due', A.addBizDays(today(), 2), { type: 'date', req: true, quick: true })}</div>`,
  onSubmit: v => { const o = S().get('opportunities', d.opp || v.opportunity_id); if (!o) return { ok: false, errors: ['Elige la oportunidad.'] }; return res(A.ops.addTask(Object.assign(v, { opportunity_id: o.id, account_id: o.account_id })), 'Compromiso registrado'); },
});
A.act.doneTask = d => U.modal({
  title: 'Marcar cumplido', body: `<div class="fgrid">${f('Fecha de cumplimiento', 'at', today(), { type: 'date', max: today(), req: true })}${f('Evidencia', 'evidence', '', { type: 'short', full: true, opt: true, ph: 'Qué se entregó' })}</div>`,
  onSubmit: v => { const t = S().get('tasks', d.id); v.evidence = v.evidence || 'Cumplido'; A.ops.completeTask(d.id, v); if (t.owner_side === 'arewa' && t.opportunity_id) S().put('activities', { opportunity_id: t.opportunity_id, account_id: t.account_id, date: v.at, category: 'compromiso', value_type: 'cumplimiento', channel: 'Interno', summary: t.title + ': ' + v.evidence, result: 'pendiente', relevance: 'explicita', task_id: t.id, owner: cfg().owner }); return { ok: true, toast: 'Compromiso cumplido' }; },
});
A.act.reschedTask = d => U.modal({
  title: 'Reprogramar compromiso', body: `<div class="fgrid">${f('Nueva fecha', 'due', A.addBizDays(today(), 2), { type: 'date', req: true, quick: true })}${f('Motivo', 'reason', '', { type: 'cat', options: ['El cliente pidió otra fecha', 'Falta información', 'Prioridad interna', 'Otro'], req: true })}</div>`,
  onSubmit: v => res(A.ops.rescheduleTask(d.id, v), 'Reprogramado'),
});
A.act.cancelTask = d => { S().patch('tasks', d.id, { status: 'cancelado' }, 'cancelar compromiso'); U.toast('Compromiso cancelado'); };

/* ---------- comité ---------- */
A.act.linkContact = d => {
  const o = S().get('opportunities', d.opp); const m = M();
  const linked = new Set((m.linksByOpp[o.id] || []).map(l => l.contact_id));
  const cands = m.contacts.filter(c => !linked.has(c.id)).sort((a, b) => (a.account_id === o.account_id ? -1 : 1) - (b.account_id === o.account_id ? -1 : 1));
  U.modal({
    title: 'Agregar al comité', body: `<div class="fgrid"><label class="field full"><span>Contacto</span><select name="contact_id">${U.opt(cands.map(c => ({ k: c.id, name: `${c.name}${c.title ? ' · ' + c.title : ''} · ${U.accName(m, c.account_id)}` })), '', '— Elegir —')}</select></label>
      ${f('Roles en esta oportunidad', 'roles', [], { type: 'checks', options: A.ROLES, full: true })}
      ${f('Influencia', 'influence', '', { type: 'select', options: ['alta', 'media', 'baja'], empty: 'Desconocida' })}${f('Postura', 'stance', 'desconocida', { type: 'select', options: [{ k: 'a_favor', name: 'A favor' }, { k: 'neutra', name: 'Neutra' }, { k: 'en_contra', name: 'En contra' }, { k: 'desconocida', name: 'Desconocida' }] })}
      ${f('Acceso', 'access', '', { type: 'select', options: [{ k: 'directo', name: 'Directo' }, { k: 'indirecto', name: 'Indirecto' }, { k: 'sin_acceso', name: 'Sin acceso' }], empty: 'Desconocido' })}${f('Compromisos', 'commitments', '', { type: 'short', opt: true })}</div>
      <p class="small muted">¿No está en la lista? <button type="button" class="btn sm" data-act="newContact" data-account="${e(o.account_id)}" data-opp="${e(o.id)}">${I('plus')}Crear contacto</button></p>`,
    onSubmit: v => { if (!v.contact_id) return { ok: false, errors: ['Elige el contacto.'] }; S().put('opp_contacts', Object.assign(v, { opportunity_id: o.id })); return { ok: true, toast: 'Agregado al comité' }; },
  });
};
A.act.editLink = d => {
  const l = S().get('opp_contacts', d.id); const c = S().get('contacts', l.contact_id) || {};
  U.modal({
    title: 'Rol en la compra · ' + (c.name || ''), sub: 'Los roles se registran por oportunidad; no se deducen del puesto.',
    body: `<div class="fgrid">${f('Roles', 'roles', l.roles || [], { type: 'checks', options: A.ROLES, full: true })}${f('Influencia', 'influence', l.influence, { type: 'select', options: ['alta', 'media', 'baja'], empty: 'Desconocida' })}${f('Postura', 'stance', l.stance, { type: 'select', options: [{ k: 'a_favor', name: 'A favor' }, { k: 'neutra', name: 'Neutra' }, { k: 'en_contra', name: 'En contra' }, { k: 'desconocida', name: 'Desconocida' }] })}${f('Acceso', 'access', l.access, { type: 'select', options: [{ k: 'directo', name: 'Directo' }, { k: 'indirecto', name: 'Indirecto' }, { k: 'sin_acceso', name: 'Sin acceso' }], empty: 'Desconocido' })}${f('Última interacción', 'last_interaction', l.last_interaction, { type: 'date' })}${f('Compromisos', 'commitments', l.commitments, { type: 'short', full: true })}</div>`,
    extra: `<button type="button" class="btn danger" data-act="unlink" data-id="${e(l.id)}">Quitar del comité</button>`,
    onSubmit: v => { S().put('opp_contacts', Object.assign({}, l, v)); return { ok: true, toast: 'Comité actualizado' }; },
  });
};
A.act.unlink = d => { S().remove('opp_contacts', d.id, 'quitar del comité'); U.closeModal(); U.toast('Quitado del comité'); };
A.act.toggleRole = d => { const l = S().get('opp_contacts', d.id); const roles = new Set(l.roles || []); roles.has(d.role) ? roles.delete(d.role) : roles.add(d.role); S().patch('opp_contacts', d.id, { roles: [...roles] }, 'rol de comité'); };
A.act.roleRelevance = d => {
  const o = S().get('opportunities', d.opp); const c = A.calc.committee(o, []);
  U.modal({
    title: 'Roles relevantes para esta compra', sub: 'En ventas simples no se exigen los nueve roles. Marca los no aplicables para no penalizar la cobertura.',
    body: `${f('Relevantes', 'roles_relevant', o.roles_relevant && o.roles_relevant.length ? o.roles_relevant : c.relevant, { type: 'checks', options: A.ROLES })}${f('No aplican', 'roles_na', o.roles_na || [], { type: 'checks', options: A.ROLES })}`,
    onSubmit: v => { S().patch('opportunities', o.id, { roles_relevant: v.roles_relevant, roles_na: v.roles_na }); return { ok: true, toast: 'Roles actualizados' }; },
  });
};

/* ---------- propuestas ---------- */
A.act.proposal = d => {
  const o = S().get('opportunities', d.opp); const sol = o.solution || {};
  const p = d.id ? S().get('proposals', d.id) : { status: 'borrador', hours: [], scope: sol.scope || '', promise: sol.promise || '', product: sol.program || '', qty: 1, clauses: ['Precios más IVA'] };
  const tariff = cfg().tariff;
  const hrsRows = (p.hours || []).concat([{}, {}]).slice(0, Math.max(4, (p.hours || []).length + 2));
  const mm = M(); const links = (mm.linksByOpp[o.id] || []).map(l => ({ l, c: mm.ctById[l.contact_id] })).filter(x => x.c);
  const dec = links.find(x => (x.l.roles || []).some(r => ['comprador', 'autorizador'].includes(r)));
  const toDefault = p.to_contact_id || (dec || links[0] || { c: {} }).c.id || '';
  U.modal({
    title: p.id ? `Propuesta ${p.folio || ''} v${p.version}` : 'Nueva versión de propuesta', sub: 'Primero las horas con el tarifario; de ahí sale tu costo y una cotización estándar. A la derecha ves el documento que recibirá el cliente.', wide: true, xwide: true,
    extra: `<button type="button" class="btn" data-pdfnow>${I('download')}Descargar PDF</button>`,
    body: `<div class="pgrid"><div class="pform"><div class="fgrid">
      ${productField(p.product || sol.program || '', o.line)}${f('Cantidad', 'qty', p.qty || 1, { type: 'number', min: 1, step: '1', hint: 'Sesiones o participantes si el precio es por unidad.' })}
      ${f('Estado', 'status', p.status, { type: 'select', options: [{ k: 'borrador', name: 'Borrador' }, { k: 'presentada', name: 'Presentada' }, { k: 'en_revision', name: 'En revisión del comprador' }, { k: 'rechazada', name: 'Rechazada' }, { k: 'reemplazada', name: 'Reemplazada' }] })}
      ${f('Fecha de presentación', 'presented_at', p.presented_at, { type: 'date', max: today() })}
      <div class="full sub">${I('file')} Para el documento</div>
      ${f('Dirigida a', 'to_contact_id', toDefault, { type: 'select', options: links.map(x => ({ k: x.c.id, name: x.c.name + (x.c.title ? ' · ' + x.c.title : '') })), empty: links.length ? '— Elegir —' : 'Agrega contactos al comité' })}${f('Título de la propuesta', 'title', p.title, { type: 'short', ph: 'Se usa el producto si lo dejas vacío' })}
      ${f('Modalidad', 'mode', p.mode || 'Presencial', { type: 'select', options: ['Presencial', 'En línea', 'Híbrida'] })}${f('Lugar', 'place', p.place, { type: 'short', opt: true, ph: 'p. ej. instalaciones del cliente' })}
      ${f('Participantes (máximo)', 'participants', p.participants, { type: 'number', min: 1, opt: true })}${f('Sesiones', 'sessions', p.sessions, { type: 'number', min: 1, opt: true })}
      ${f('Vigencia (días naturales)', 'valid_days', p.valid_days || cfg().proposal.vigenciaDays, { type: 'number', min: 1 })}<span></span>
      ${f('Temas', 'topics', p.topics, { type: 'textarea', full: true, opt: true, ph: 'Uno por línea', hint: 'Contenido para el cliente; aparece como lista en el documento.' })}
    </div>
    <div class="hrs"><div class="card-h" style="margin:0 0 6px"><h3>${I('clock')}Horas estimadas · ${e(cfg().tariffVersion)}</h3><span class="small muted">Requeridas para presentar</span></div>
      <table class="tbl"><thead><tr><th>Actividad</th><th>Perfil</th><th class="r">Horas</th><th class="r">Tarifa</th><th class="r">Costo</th></tr></thead><tbody>
      ${hrsRows.map((h, i) => `<tr><td><select name="h_act_${i}" data-hrs>${U.opt(tariff.map(t => t.a), h.activity, '—')}</select></td><td><select name="h_prof_${i}" data-hrs>${U.opt([{ k: 'senior', name: 'Senior (tú)' }, { k: 'jr', name: 'Facilitador Jr.' }], h.profile || 'senior')}</select></td><td class="r"><input name="h_hrs_${i}" type="number" min="0" step="0.5" value="${e(h.hours ?? '')}" class="hin" data-hrs aria-label="Horas"></td><td class="r" data-rate="${i}">—</td><td class="r" data-cost="${i}">—</td></tr>`).join('')}
      </tbody></table>
      <div class="qstats" data-q></div>
    </div>
    <div class="fgrid">
      ${f('Importe neto propuesto (MXN, sin IVA)', 'value_net', p.value_net, { type: 'number', min: 0, step: '100', hint: '<button type="button" class="btn sm" data-uselist>Usar precio de lista</button> <button type="button" class="btn sm" data-usecost>Costo + margen objetivo</button>' })}
      ${f('Valor total al cliente (alianza)', 'value_total_client', p.value_total_client, { type: 'number', min: 0, opt: true })}
      ${f('Alcance', 'scope', p.scope, { type: 'short', full: true, ph: 'p. ej. 24 h para 12 asesores en 2 sedes + medición a 60 días' })}
      ${f('Promesa de impacto', 'promise', p.promise, { type: 'short', full: true, opt: true, ph: 'Indicador y meta; la línea base se toma en el arranque' })}
      ${f('Forma de pago', 'conditions', p.conditions, { type: 'cat', options: K().payTerms })}${f('Fecha acordada de revisión', 'review_date', p.review_date, { type: 'date', quick: true })}
      ${f('Cláusulas', 'clauses', p.clauses || [], { type: 'checks', options: K().clauses, full: true })}
      ${f('Objeciones escuchadas', 'objections_l', p.objections_l || [], { type: 'checks', options: K().objections.filter(x => x !== 'Otro'), full: true, opt: true })}
      ${f('Documento o enlace', 'doc_link', p.doc_link, { type: 'short', opt: true })}
    </div></div><aside class="pprev" data-prev aria-label="Vista previa del documento"></aside></div>`,
    init: form => {
      const marginT = cfg().fin.quoteMargin || 0.5;
      const prod = () => A.productList().find(x => x.name === form.elements.product.value);
      const calc = () => {
        let cost = 0, hrs = 0, mine = 0;
        hrsRows.forEach((_, i) => {
          const a = form.elements['h_act_' + i].value, pf = form.elements['h_prof_' + i].value, h = +form.elements['h_hrs_' + i].value || 0;
          const t = tariff.find(x => x.a === a); const rate = t ? t[pf] : null;
          form.querySelector(`[data-rate="${i}"]`).textContent = !a ? '—' : rate === null ? 'No aplica' : A.fmtMoney(rate) + '/h';
          form.querySelector(`[data-cost="${i}"]`).textContent = rate && h ? A.fmtMoney(rate * h) : '—';
          if (rate) { cost += rate * h; hrs += h; if (pf === 'senior') mine += rate * h; }
        });
        const price = +form.elements.value_net.value || 0, pr = prod();
        const list = pr && pr.price ? pr.price * (+form.elements.qty.value || 1) : null;
        const m = price ? (price - cost) / price : null;
        form._cost = cost;
        form.querySelector('[data-q]').innerHTML = `<div><span class="k">Horas</span><b>${A.fmtNum(hrs, 1)}</b></div><div><span class="k">Costo interno</span><b>${A.fmtMoney(cost)}</b></div><div><span class="k">Tu variable estimada</span><b>${A.fmtMoney(mine)}</b></div><div><span class="k">Precio de lista</span><b>${list ? A.fmtMoney(list) : 'Por cotización'}</b></div><div><span class="k">Margen sobre precio</span><b class="${m !== null && m < marginT ? 'neg' : ''}">${m === null ? '—' : A.fmtPct(m)}</b></div>`;
        form.querySelector('[data-uselist]').disabled = !list;
      };
      const collect = () => { const v = U.vals(form); const hours = []; hrsRows.forEach((_, i) => { const a = v['h_act_' + i], pf = v['h_prof_' + i], h = v['h_hrs_' + i]; if (a && h) { const t = tariff.find(x => x.a === a); hours.push({ activity: a, profile: pf, hours: h, rate: t ? t[pf] : null }); } }); return Object.assign({}, p, v, { hours, version: p.version || ((M().propsByOpp[o.id] || []).length + 1) }); };
      const prev = () => { try { form.querySelector('[data-prev]').innerHTML = A.propHTML(A.propDoc(S().get('opportunities', o.id), collect(), M())); } catch (x) { console.error(x); } };
      let pt; const live = () => { calc(); clearTimeout(pt); pt = setTimeout(prev, 120); };
      form.addEventListener('input', live); form.addEventListener('change', live); prev();
      form.querySelector('[data-pdfnow]').addEventListener('click', async () => { const pp = collect(); try { await A.savePDF(A.propFileName(o, pp, M()), A.propPDF(A.propDoc(S().get('opportunities', o.id), pp, M()))); } catch (x) { console.error(x); U.toast('No se pudo generar el PDF: ' + x.message); } });
      form.querySelector('[data-uselist]').addEventListener('click', () => { const pr = prod(); if (pr && pr.price) { form.elements.value_net.value = pr.price * (+form.elements.qty.value || 1); calc(); } });
      form.querySelector('[data-usecost]').addEventListener('click', () => { if (form._cost) { form.elements.value_net.value = Math.ceil(form._cost / (1 - marginT) / 500) * 500; calc(); } });
      calc();
    },
    onSubmit: v => {
      const hours = [];
      hrsRows.forEach((_, i) => { const a = v['h_act_' + i], pf = v['h_prof_' + i], h = v['h_hrs_' + i]; delete v['h_act_' + i]; delete v['h_prof_' + i]; delete v['h_hrs_' + i]; if (a && h) { const t = tariff.find(x => x.a === a); hours.push({ activity: a, profile: pf, hours: h, rate: t ? t[pf] : null }); } });
      if (['presentada', 'en_revision'].includes(v.status) && !hours.length) return { ok: false, errors: ['Calcula las horas con el tarifario antes de presentar: así se estandariza la cotización.'] };
      if (['presentada', 'en_revision'].includes(v.status) && !v.presented_at) v.presented_at = today();
      v.exclusions = (v.clauses || []).join(' · ') || null; v.objections = (v.objections_l || []).join(', ') || null;
      const line = A.productLine(v.product);
      if (v.product && (!o.solution || o.solution.program !== v.product)) S().patch('opportunities', o.id, { solution: Object.assign({}, o.solution, { program: v.product }), line: line || o.line || 'arewa' }, 'producto desde propuesta');
      const r = A.ops.saveProposal(Object.assign({}, p, v, { opportunity_id: o.id, hours, est_cost: A.sum(hours.map(h => (h.rate || 0) * h.hours)) || null, est_variable: A.sum(hours.filter(h => h.profile === 'senior').map(h => (h.rate || 0) * h.hours)) || null }));
      return res(r, 'Propuesta guardada');
    },
  });
};

/* ---------- experiencia de compra ---------- */
A.act.cxSurvey = d => {
  const fb = d.id ? S().get('cx_feedback', d.id) : { opportunity_id: d.opp, moment: d.moment || 'cierre_ganado', invited_at: today() };
  const scale = k => `<div class="pills" role="radiogroup">${['', 1, 2, 3, 4, 5].map(n => `<label title="${n === '' ? 'Sin respuesta' : n}"><input type="radio" name="${k}" value="${n}" ${String(fb[k] ?? '') === String(n) ? 'checked' : ''}>${n === '' ? '–' : n}</label>`).join('')}</div>`;
  U.modal({
    title: 'Encuesta de experiencia de compra', sub: 'Voluntaria y breve. Sin respuesta = N/D; no se imputan faltantes.',
    body: `<div class="fgrid">${f('Momento', 'moment', fb.moment, { type: 'select', options: [{ k: 'cierre_ganado', name: 'Cierre ganado' }, { k: 'cierre_perdido', name: 'Cierre perdido' }, { k: 'propuesta', name: 'Tras propuesta significativa' }] })}${f('Invitada el', 'invited_at', fb.invited_at, { type: 'date' })}${f('Respondida el', 'responded_at', fb.responded_at, { type: 'date' })}</div>
    ${A.CX_ATTRS.map(x => `<div class="field"><span>${e(x.name)}</span>${scale(x.k)}</div>`).join('')}
    <div class="field"><span>Satisfacción global (CSAT, opcional)</span>${scale('csat')}</div>
    ${f('En sus palabras: ¿qué fue memorable o qué mejoraría?', 'comment', fb.comment, { type: 'short', maxlength: 280, opt: true })}`,
    onSubmit: v => { for (const k of [...A.CX_ATTRS.map(x => x.k), 'csat']) v[k] = v[k] === '' || v[k] === null ? null : +v[k]; if (A.CX_ATTRS.some(x => v[x.k]) && !v.responded_at) v.responded_at = today(); S().put('cx_feedback', Object.assign({}, fb, v)); return { ok: true, toast: 'Encuesta registrada' }; },
  });
};
A.act.friction = d => U.modal({
  title: 'Registrar fricción', body: `<div class="fgrid">${f('Tipo', 'kind', '', { type: 'select', options: cfg().dict.frictionKinds, empty: '—', req: true })}${f('Fecha', 'date', today(), { type: 'date' })}${f('Nota', 'text', '', { type: 'short', full: true, opt: true })}</div>`,
  onSubmit: v => { if (!v.kind) return { ok: false, errors: ['Elige el tipo.'] }; S().put('frictions', Object.assign(v, { opportunity_id: d.opp, resolved: false })); return { ok: true, toast: 'Fricción registrada' }; },
});
A.act.resolveFriction = d => U.modal({
  title: 'Recuperación de servicio', body: `<div class="fgrid">${f('Qué se hizo', 'recovery', '', { type: 'cat', options: K().recoveries, req: true })}</div>`,
  onSubmit: v => { if (!v.recovery) return { ok: false, errors: ['Elige qué se hizo.'] }; S().patch('frictions', d.id, { resolved: true, recovery: v.recovery, resolved_at: today() }); return { ok: true, toast: 'Fricción resuelta' }; },
});
A.act.cxMoment = d => { const o = S().get('opportunities', d.opp); S().patch('opportunities', o.id, { cx_moments: Object.assign({}, o.cx_moments, { [d.k]: !(o.cx_moments || {})[d.k] }) }); };
A.act.checkItem = d => { const o = S().get('opportunities', d.opp); const k = d.stage + ':' + d.i; S().patch('opportunities', o.id, { checklist: Object.assign({}, o.checklist, { [k]: !(o.checklist || {})[k] }) }); };

/* ---------- formularios en línea de la ficha ---------- */
A.forms.discovery = (v, d) => {
  const o = S().get('opportunities', d.id); const disc = Object.assign({}, o.discovery);
  for (const q of A.DISCOVERY_Q) disc[q.k] = (v.covered || []).includes(q.k) ? (typeof disc[q.k] === 'string' && disc[q.k] ? disc[q.k] : true) : false;
  disc.validated = !!v.validated; if (v.validated && !(o.discovery || {}).validated) disc.validated_at = today();
  const join = xs => (xs && xs.length ? xs.join(', ') : null);
  S().patch('opportunities', o.id, { discovery: disc, problem: v.pain || o.problem || o.need_cat || null, need_cat: v.need_cat || o.need_cat || null, impact_l: v.impact_l || [], impact: join(v.impact_l), result_l: v.result_l || [], desired_result: join(v.result_l), triggers: v.triggers || [], main_trigger: v.main_trigger || null, cx_moments: Object.assign({}, o.cx_moments, v.validated ? { escucha: true } : {}) }, 'descubrimiento');
  return { ok: true, toast: 'Descubrimiento guardado' };
};
A.forms.solution = (v, d) => {
  const o = S().get('opportunities', d.id);
  if (!v.kind) return { ok: false, errors: ['Indica si es de catálogo o a medida.'] };
  if (!(v.territories || []).length) return { ok: false, errors: ['Elige al menos un territorio.'] };
  S().patch('opportunities', o.id, { line: A.productLine(v.program) || o.line || 'arewa', solution: { kind: v.kind, program: v.program, territories: v.territories, method_stages: v.method_stages, formats: v.formats, economic_model: v.economic_model, scope: v.scope, promise: v.promise, clauses: v.clauses || [], exclusions: (v.clauses || []).join(' · ') || null, buyer_confirmed: !!v.buyer_confirmed }, cx_moments: Object.assign({}, o.cx_moments, v.buyer_confirmed ? { personalizacion: true } : {}) }, 'solución');
  return { ok: true, toast: 'Solución guardada' };
};
A.formsHelpers = { needField, productField };
A.forms.aos = (v, d) => {
  const scores = {};
  for (const fct of A.AOS_FACTORS) scores[fct.k] = { v: v['s_' + fct.k] === null || v['s_' + fct.k] === undefined ? null : v['s_' + fct.k], ev: v['e_' + fct.k], date: v['d_' + fct.k] };
  return res(A.ops.saveAOS(d.id, scores), 'Evaluación AOS guardada');
};
})();
