/* Arewá OS · encuesta de experiencia: un link por contacto y envío con un clic (WhatsApp, correo o copiar) */
(function () {
const A = globalThis.A;
const e = A.esc, U = A.ui, I = U.i;
const real = () => A.S && A.S.adapter && A.S.adapter.kind === 'supabase';
const avg = fb => { const v = [...A.CX_ATTRS.map(x => fb[x.k])].filter(x => x >= 1 && x <= 5); return v.length ? A.mean(v) : null; };
const phoneWA = p => { const d = String(p || '').replace(/\D/g, ''); return d.length === 10 ? '52' + d : d.length >= 11 ? d : ''; };

A.cxInviteCard = function (o, M, opts) {
  const today = M.today, invs = (M.cxInvites || []).filter(x => x.opportunity_id === o.id);
  const linked = (M.linksByOpp[o.id] || []).map(l => ({ c: M.ctById[l.contact_id], l })).filter(x => x.c);
  const people = linked.length ? linked : M.contacts.filter(c => c.account_id === o.account_id).map(c => ({ c, l: null }));
  const row = ({ c, l }) => {
    const inv = invs.filter(x => x.contact_id === c.id).sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''))[0];
    const st = inv ? A.cxInviteState(inv, today) : null, fb = inv && inv.feedback_id ? M.cxfb.find(f => f.id === inv.feedback_id) : null;
    const roles = l && (l.roles || []).length ? l.roles.map(A.roleName).join(', ') : (c.title || '');
    let state = '', btns = '';
    if (!inv || st === 'vencida') { state = inv ? 'El link venció sin respuesta' : 'Sin invitar'; btns = `<button class="btn sm" data-act="cxLink" data-opp="${e(o.id)}" data-ct="${e(c.id)}">${I('plus')}Crear link</button>`; }
    else if (st === 'contestada') { const a = fb ? avg(fb) : null; state = `<span class="chip ok">${I('checkc')}Contestó ${e(A.fmtDate(inv.answered_at))}${a !== null ? ` · promedio ${a.toFixed(1)}` : ''}</span>`; }
    else {
      state = st === 'enviada' ? `Enviada ${e(A.fmtDate(inv.sent_at))}${inv.sent_via ? ' por ' + e({ wa: 'WhatsApp', mail: 'correo', copy: 'link copiado' }[inv.sent_via] || inv.sent_via) : ''}${inv.reminded_at ? ` · recordada ${e(A.fmtDate(inv.reminded_at))}` : ''} · vence ${e(A.fmtDate(inv.expires_at))}` : `Link listo · vence ${e(A.fmtDate(inv.expires_at))}`;
      const pend = !inv.published ? ' disabled title="Publicando el link…"' : '';
      btns = `<button class="btn sm" data-act="cxSend" data-id="${e(inv.id)}" data-via="wa"${pend}>WhatsApp</button><button class="btn sm" data-act="cxSend" data-id="${e(inv.id)}" data-via="mail"${pend}>Correo</button><button class="btn sm" data-act="cxSend" data-id="${e(inv.id)}" data-via="copy"${pend}>Copiar</button>`;
    }
    return `<div class="li cxi"><div class="bd"><b>${e(c.name)}</b><span class="small muted">${e(roles)}${roles ? ' · ' : ''}${state}</span></div><div class="cxi-b">${btns}</div></div>`;
  };
  const note = real() ? 'Cada link es para una persona, sirve una vez y vence en 30 días. Tú lo envías; nada sale solo.' : 'En este entorno los links no se pueden contestar: la encuesta funciona en la base real.';
  return `<div class="card"${opts && opts.flat ? ' style="box-shadow:none"' : ''}><div class="card-h"><h3>${I('star')}Encuesta de experiencia</h3><span class="small muted">no bloquea el arranque</span></div>
    ${people.length ? `<div class="list">${people.map(row).join('')}</div>` : `<p class="small muted">Agrega a alguien al comité de compra para poder invitarlo.</p>`}
    <p class="tiny muted" style="margin-top:8px">${note}</p></div>`;
};

A.act.cxLink = async d => {
  const r = A.ops.cxInvite(d.opp, d.ct);
  if (!r.ok) { U.toast((r.errors || ['No se pudo crear el link.'])[0]); return; }
  A.render();
  if (real()) { const s = await A.cxSync(true); U.toast(s.ok ? 'Link listo para enviar' : 'El link se creó pero no se pudo publicar: ' + (s.error || 'revisa la conexión')); A.render(); }
  else U.toast('Link creado (no se puede contestar en este entorno)');
};
A.act.cxSend = d => {
  const M = A.S.model(), inv = A.S.get('cx_invites', d.id); if (!inv) return;
  if (!inv.published && real()) { U.toast('El link aún no está publicado. Intenta en unos segundos.'); A.cxSync(true).then(() => A.render()); return; }
  const c = M.ctById[inv.contact_id] || {}, msg = A.cxMessage(inv, M.cfg), enc = encodeURIComponent;
  if (d.via === 'wa') window.open(`https://wa.me/${phoneWA(c.phone)}?text=${enc(msg)}`, '_blank', 'noopener');
  else if (d.via === 'mail') location.href = `mailto:${c.email ? enc(c.email) : ''}?subject=${enc('Tu experiencia con arewá')}&body=${enc(msg)}`;
  else if (navigator.clipboard) navigator.clipboard.writeText(msg).then(() => U.toast('Mensaje con link copiado'), () => U.toast(A.cxLink(inv.code)));
  const r = A.ops.cxSent(inv.id, d.via);
  if (r.reminder) U.toast('Recordatorio registrado');
  A.render();
};
A.act.cxReviewed = d => U.modal({
  title: 'Respuesta baja atendida', sub: 'Registra qué hiciste para que quede en el historial de la cuenta.',
  body: `<div class="fgrid">${U.f('Qué se hizo', 'note', '', { type: 'textarea', full: true, req: true, ph: 'Llamé, acordamos ajustar…' })}</div>`,
  onSubmit: v => { if (!String(v.note || '').trim()) return { ok: false, errors: ['Escribe qué se hizo.'] }; A.ops.cxReviewed(d.id, v.note.trim()); return { ok: true, toast: 'Registrado' }; },
});
})();
