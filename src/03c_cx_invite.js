/* Arewá OS · encuesta de experiencia con link por contacto.
   La app guarda la invitación (cx_invites) y publica solo el código, el nombre de pila y el proyecto en la tabla
   pública cx_public; el cliente contesta en /encuesta con su código y la respuesta regresa a cx_feedback. */
(function () {
const A = globalThis.A;
const O = A.ops, S = () => A.S;
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 símbolos, sin I, O, 0 ni 1 (igual que la regla de la base)
A.cxCode = () => { const b = new Uint8Array(8); globalThis.crypto.getRandomValues(b); return Array.from(b, x => ABC[x % 32]).join(''); };
A.firstName = n => (String(n || '').trim().split(/\s+/)[0] || '').slice(0, 60);
A.cxLink = code => `${(globalThis.location && /^https?:/.test(location.origin) ? location.origin : 'https://os.arewamx.com')}/encuesta/?c=${code}`;
A.cxMessage = (inv, cfg) => String((cfg.cxInvite || {}).msg || '').replace(/\{nombre\}/g, inv.first_name).replace(/\{proyecto\}/g, inv.project_label).replace(/\{link\}/g, A.cxLink(inv.code));
/* estado de una invitación: borrador (link creado) → enviada → contestada; o vencida */
A.cxInviteState = (inv, today) => inv.answered_at ? 'contestada' : inv.expires_at < today ? 'vencida' : inv.sent_at ? 'enviada' : 'lista';

O.cxInvite = function (oppId, contactId) {
  const M = S().model(), o = M.oppById[oppId], c = M.ctById[contactId];
  if (!o || !c) return { ok: false, errors: ['Falta la oportunidad o el contacto.'] };
  if (!A.firstName(c.name)) return { ok: false, errors: ['El contacto no tiene nombre.'] };
  const t = A.today(), cfg = S().cfg.cxInvite;
  const live = S().all('cx_invites').find(x => x.opportunity_id === oppId && x.contact_id === contactId && !x.answered_at && x.expires_at >= t);
  if (live) return { ok: true, invite: live, existing: true };
  const ct = M.contracts.find(x => x.opportunity_id === oppId);
  const inv = S().put('cx_invites', { code: A.cxCode(), opportunity_id: oppId, contract_id: ct ? ct.id : null, account_id: o.account_id, contact_id: contactId,
    first_name: A.firstName(c.name), project_label: String((ct && ct.concept) || o.name || 'tu proyecto').slice(0, 120),
    expires_at: A.addDays(t, cfg.expiryDays || 30), published: false, sent_at: null, sent_via: null, reminded_at: null, answered_at: null, feedback_id: null }, 'encuesta: link creado');
  return { ok: true, invite: inv };
};
/* al enviarla cuenta como invitada para la tasa de respuesta; adopta la invitación sin contacto que deja «Cerrar ganada» */
O.cxSent = function (inviteId, via) {
  const inv = S().get('cx_invites', inviteId); if (!inv) return { ok: false };
  const t = A.today();
  if (inv.sent_at) { if (via === 'recordatorio' || inv.sent_at < t) S().patch('cx_invites', inviteId, { reminded_at: t }, 'encuesta: recordatorio'); return { ok: true, reminder: true }; }
  let fb = inv.feedback_id && S().get('cx_feedback', inv.feedback_id);
  if (!fb) fb = S().all('cx_feedback').find(f => f.opportunity_id === inv.opportunity_id && f.moment === 'cierre_ganado' && !f.contact_id && !f.invite_id && !f.responded_at) || null;
  fb = fb ? S().patch('cx_feedback', fb.id, { contact_id: inv.contact_id, invite_id: inv.id, invited_at: fb.invited_at || t, channel: via }, 'encuesta enviada')
    : S().put('cx_feedback', { opportunity_id: inv.opportunity_id, moment: 'cierre_ganado', invited_at: t, contact_id: inv.contact_id, invite_id: inv.id, channel: via }, 'encuesta enviada');
  S().patch('cx_invites', inviteId, { sent_at: t, sent_via: via, feedback_id: fb.id }, 'encuesta enviada');
  return { ok: true };
};
/* respuestas que llegan de la tabla pública: {code, used_at, response} */
O.cxIngest = function (rows) {
  const done = [], low = [];
  for (const r of rows || []) {
    const inv = S().all('cx_invites').find(x => x.code === r.code); if (!inv) continue;
    if (inv.answered_at) { done.push(r.code); continue; }
    const res = r.response || {}, ch = { responded_at: String(r.used_at || A.nowISO()).slice(0, 10), source: 'encuesta' };
    for (const k of [...A.CX_ATTRS.map(x => x.k), 'csat']) { const v = +res[k]; ch[k] = Number.isInteger(v) && v >= 1 && v <= 5 ? v : null; }
    ch.comment = res.comment ? String(res.comment).slice(0, 600) : null;
    let fb = inv.feedback_id && S().get('cx_feedback', inv.feedback_id);
    fb = fb ? S().patch('cx_feedback', fb.id, ch, 'respuesta de encuesta') : S().put('cx_feedback', Object.assign({ opportunity_id: inv.opportunity_id, moment: 'cierre_ganado', invited_at: inv.sent_at || ch.responded_at, contact_id: inv.contact_id, invite_id: inv.id, channel: inv.sent_via || 'link' }, ch), 'respuesta de encuesta');
    S().patch('cx_invites', inv.id, { answered_at: ch.responded_at, feedback_id: fb.id }, 'encuesta contestada');
    if ([...A.CX_ATTRS.map(x => ch[x.k]), ch.csat].some(v => v !== null && v <= 2)) low.push(fb.id);
    done.push(r.code);
  }
  return { done, low };
};
O.cxReviewed = (fbId, note) => S().patch('cx_feedback', fbId, { low_reviewed_at: A.today(), low_note: note || null }, 'respuesta baja atendida');

/* sincroniza con la tabla pública (solo en la base real): publica códigos nuevos y trae respuestas */
A.cxSync = async function (force) {
  const ad = A.S && A.S.adapter; if (!ad || ad.kind !== 'supabase' || !ad.sb) return { ok: false, skipped: true };
  if (!force && A._cxSyncAt && Date.now() - A._cxSyncAt < 120000) return { ok: true, skipped: true };
  A._cxSyncAt = Date.now();
  const pend = S().all('cx_invites').filter(x => !x.published);
  for (const inv of pend) {
    const { error } = await ad.sb.from('cx_public').insert({ code: inv.code, organization_id: ad.org, invite_id: inv.id, first_name: inv.first_name, project_label: inv.project_label, expires_at: inv.expires_at + 'T23:59:59-06:00' });
    if (!error || /duplicate|23505/.test(error.message + error.code)) S().patch('cx_invites', inv.id, { published: true }, 'encuesta publicada');
    else return { ok: false, error: error.message };
  }
  const { data, error } = await ad.sb.from('cx_public').select('code,used_at,response').eq('organization_id', ad.org).not('used_at', 'is', null).is('imported_at', null);
  if (error) return { ok: false, error: error.message };
  if (!data || !data.length) return { ok: true, n: 0 };
  const r = O.cxIngest(data);
  for (const code of r.done) await ad.sb.from('cx_public').update({ imported_at: new Date().toISOString() }).eq('code', code);
  if (r.done.length) A.render && A.render();
  return { ok: true, n: r.done.length, low: r.low.length };
};
})();
