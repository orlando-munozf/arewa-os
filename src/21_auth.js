/* Arewá OS · inicio de sesión (Supabase Auth) con verificación en dos pasos (TOTP) y archivos privados.
   Solo se activa en la versión web (os.arewamx.com), donde el build define A.SUPA = { url, key }.
   La llave es la publicable: no da acceso a nada sin sesión; las reglas viven en la base (RLS). */
(function () {
const A = globalThis.A;
if (typeof document === 'undefined') return;
A.SUPA = A.SUPA || globalThis.AREWA_SUPA || null;
if (!A.SUPA) { A.files = { on: () => false }; return; }
const e = s => A.esc(s);
const auth = (A.auth = {});
let resolveGate = null;

/* lo que trae el enlace del correo, antes de que la librería lo limpie */
const h0 = (location.hash || '').replace(/^#/, '');
const hp = new URLSearchParams(h0.includes('=') ? h0 : '');
auth.mustSetPassword = ['recovery', 'invite'].includes(hp.get('type'));
auth.linkError = hp.get('error_description') || hp.get('error') || null;
if (auth.linkError && history.replaceState) history.replaceState(null, '', location.pathname + location.search);

auth.client = function () {
  if (A.sb) return A.sb;
  A.sb = globalThis.supabase.createClient(A.SUPA.url, A.SUPA.key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit', storageKey: 'arewa-os-auth' },
  });
  A.sb.auth.onAuthStateChange(ev => {
    if (ev === 'PASSWORD_RECOVERY') auth.mustSetPassword = true;
    if (ev === 'SIGNED_OUT' && A.started) { location.hash = ''; location.reload(); }
  });
  return A.sb;
};

const shell = (title, sub, body) => {
  const app = document.getElementById('app');
  app.innerHTML = `<div class="auth"><div class="auth-card"><div class="brand"><img src="logo.png" alt="arewá"><span>OS</span></div>
    <h1>${title}</h1>${sub ? `<p class="muted small">${sub}</p>` : ''}<div class="auth-body">${body}</div></div>
    <p class="tiny muted auth-foot">Acceso privado de Arewá México</p></div>`;
  const first = app.querySelector('input:not([type=hidden])'); if (first) setTimeout(() => first.focus(), 30);
};
const msg = (text, kind) => (text ? `<div class="banner ${kind || 'bad'}" role="alert" style="margin:0 0 12px"><div>${e(text)}</div></div>` : '');
const busy = (form, on) => { const b = form && form.querySelector('button[type=submit]'); if (b) { b.disabled = on; b.dataset.t = b.dataset.t || b.textContent; b.textContent = on ? 'Un momento…' : b.dataset.t; } };
const human = err => {
  const m = String((err && (err.message || err.code)) || err || '');
  if (/invalid login credentials/i.test(m)) return 'Correo o contraseña incorrectos.';
  if (/email not confirmed/i.test(m)) return 'Tu correo aún no está confirmado. Usa «Primera vez u olvidé mi contraseña».';
  if (/rate limit|too many|429|security purposes/i.test(m)) return 'Demasiados intentos seguidos. Espera un par de minutos y vuelve a intentar.';
  if (/invalid totp|invalid code|expired/i.test(m)) return 'Código incorrecto o vencido. Escribe el que aparece ahora en tu iPhone.';
  if (/same.*password|different from the old/i.test(m)) return 'La contraseña nueva debe ser distinta a la anterior.';
  if (/weak|at least|password should/i.test(m)) return 'La contraseña es muy débil: usa al menos 10 caracteres combinando letras y números.';
  if (/failed to fetch|network|load failed/i.test(m)) return 'Sin conexión con el servidor. Revisa tu internet y vuelve a intentar.';
  return m || 'Algo falló. Vuelve a intentar.';
};

auth.showLogin = (m, kind) => shell('Entrar', 'Tu sistema de ventas y finanzas.', `${msg(m, kind)}
  <form data-auth="login" novalidate>
    <label class="field"><span>Correo</span><input type="email" name="email" autocomplete="username" required></label>
    <label class="field"><span>Contraseña</span><input type="password" name="password" autocomplete="current-password" required></label>
    <button class="btn pri block" type="submit">Entrar</button>
  </form>
  <button class="btn ghost block" type="button" data-auth-go="reset">Primera vez u olvidé mi contraseña</button>`);

auth.showReset = m => shell('Crear o recuperar tu contraseña', 'Te mandamos un enlace a tu correo. Ábrelo en este mismo dispositivo y navegador.', `${msg(m)}
  <form data-auth="reset" novalidate>
    <label class="field"><span>Correo</span><input type="email" name="email" autocomplete="username" required></label>
    <button class="btn pri block" type="submit">Enviar enlace</button>
  </form>
  <button class="btn ghost block" type="button" data-auth-go="login">Volver</button>`);

auth.showSetPassword = m => shell('Crea tu contraseña', 'Mínimo 10 caracteres. Usa una que no ocupes en ningún otro lado; tu iPhone puede guardarla.', `${msg(m)}
  <form data-auth="setpw" novalidate>
    <input type="email" name="username" autocomplete="username" value="${e((A.user && A.user.email) || '')}" hidden>
    <label class="field"><span>Contraseña nueva</span><input type="password" name="pw" autocomplete="new-password" minlength="10" required></label>
    <label class="field"><span>Repítela</span><input type="password" name="pw2" autocomplete="new-password" minlength="10" required></label>
    <button class="btn pri block" type="submit">Guardar y seguir</button>
  </form>`);

const codeForm = (factorId, label) => `<form data-auth="verify" data-factor="${e(factorId)}" novalidate>
    <label class="field"><span>Código de 6 dígitos</span><input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required class="auth-code"></label>
    <button class="btn pri block" type="submit">${label}</button>
  </form>`;

auth.showChallenge = (f, m) => shell('Código de verificación', 'Abre la app Contraseñas de tu iPhone (sección Códigos) y escribe los 6 dígitos de Arewá OS.', `${msg(m)}${codeForm(f.id, 'Entrar')}
  <button class="btn ghost block" type="button" data-auth-go="signout">Salir</button>`);

auth.showEnroll = async m => {
  const sb = auth.client();
  shell('Activa la verificación en dos pasos', 'Preparando tu código…', '');
  try {
    const { data: fl } = await sb.auth.mfa.listFactors();
    for (const x of ((fl && fl.all) || []).filter(x => x.factor_type === 'totp' && x.status !== 'verified')) await sb.auth.mfa.unenroll({ factorId: x.id });
    const { data, error } = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'iPhone ' + new Date().toISOString().slice(0, 16), issuer: 'Arewá OS' });
    if (error) throw error;
    auth.enrolling = data;
  } catch (x) { return shell('Activa la verificación en dos pasos', '', `${msg(human(x))}<button class="btn pri block" type="button" data-auth-go="enroll">Reintentar</button><button class="btn ghost block" type="button" data-auth-go="signout">Salir</button>`); }
  const d = auth.enrolling;
  shell('Activa la verificación en dos pasos', 'Cada vez que entres te pediremos un código de tu iPhone. Así, aunque alguien sepa tu contraseña, no puede entrar.', `${msg(m)}
    <ol class="auth-steps small">
      <li><b>Desde la Mac:</b> apunta la cámara del iPhone a este código y toca <b>Agregar código de verificación</b>. Se guarda en la app Contraseñas.</li>
      <li><b>Si estás en el iPhone:</b> toca <a href="${e(d.totp.uri)}">Agregar en este iPhone</a>.</li>
      <li>Escribe abajo los 6 dígitos que aparecen para Arewá OS.</li>
    </ol>
    <div class="auth-qr"><img src="${e(d.totp.qr_code)}" alt="Código QR de Arewá OS para la verificación en dos pasos" width="176" height="176"></div>
    <details class="small"><summary>¿No puedes escanear? Escribe esta clave a mano</summary><code class="auth-secret">${e(d.totp.secret)}</code></details>
    ${codeForm(d.id, 'Activar y entrar')}`);
};

auth.showNoOrg = () => shell('Sin acceso', 'Tu usuario no pertenece a ninguna organización. Pide a Orlando que te dé acceso.', `<button class="btn pri block" type="button" data-auth-go="signout">Salir</button>`);

/* decide la siguiente pantalla según el estado de la sesión */
auth.next = async function (m) {
  const sb = auth.client();
  const { data: { session } } = await sb.auth.getSession();
  if (!session) {
    if (auth.linkError) { const t = /expired|invalid/i.test(auth.linkError) ? 'El enlace del correo ya venció o ya se usó. Pide uno nuevo.' : auth.linkError; auth.linkError = null; return auth.showReset(t); }
    return auth.showLogin(m);
  }
  A.user = session.user;
  const { data: aal, error: aErr } = await sb.auth.mfa.getAuthenticatorAssuranceLevel(); if (aErr) throw aErr;
  const { data: fl, error: fErr } = await sb.auth.mfa.listFactors(); if (fErr) throw fErr;
  const verified = ((fl && fl.totp) || []).filter(x => x.status === 'verified');
  if (aal.currentLevel !== 'aal2' && verified.length) return auth.showChallenge(verified[0], m);
  if (auth.mustSetPassword) return auth.showSetPassword(m);
  if (aal.currentLevel !== 'aal2') return auth.showEnroll(m);
  const { data: ms, error } = await sb.from('memberships').select('organization_id, role');
  if (error) throw error;
  const own = (ms || []).find(x => x.role === 'owner') || (ms || [])[0];
  if (!own) return auth.showNoOrg();
  A.org = own.organization_id; A.role = own.role;
  if (resolveGate) { const r = resolveGate; resolveGate = null; r(true); }
};
auth.gate = () => new Promise(res => {
  resolveGate = res;
  if (!globalThis.supabase || !globalThis.supabase.createClient) { shell('No se pudo cargar', 'Falta la librería de conexión. Recarga la página.', ''); return; }
  auth.client();
  auth.next().catch(x => auth.showLogin(human(x)));
});

/* formularios de acceso */
document.addEventListener('submit', async ev => {
  const form = ev.target.closest('form[data-auth]'); if (!form) return;
  ev.preventDefault();
  const sb = auth.client(); const f = form.elements; const kind = form.dataset.auth;
  busy(form, true);
  try {
    if (kind === 'login') {
      const email = f.email.value.trim(), password = f.password.value;
      if (!email || !password) { busy(form, false); return auth.showLogin('Escribe tu correo y tu contraseña.'); }
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) return auth.showLogin(human(error));
      return await auth.next();
    }
    if (kind === 'reset') {
      const email = f.email.value.trim();
      if (!email) { busy(form, false); return auth.showReset('Escribe tu correo.'); }
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      if (error) return auth.showReset(human(error));
      return auth.showLogin('Si ese correo tiene acceso, te llegará un enlace en unos minutos (revisa también spam). Ábrelo en este mismo navegador.', 'ok');
    }
    if (kind === 'setpw') {
      const pw = f.pw.value, pw2 = f.pw2.value;
      if (pw.length < 10) return auth.showSetPassword('Usa al menos 10 caracteres.');
      if (pw !== pw2) return auth.showSetPassword('Las dos contraseñas no coinciden.');
      const { error } = await sb.auth.updateUser({ password: pw });
      if (error) return auth.showSetPassword(human(error));
      auth.mustSetPassword = false;
      return await auth.next();
    }
    if (kind === 'verify') {
      const code = (f.code.value || '').replace(/\D/g, '');
      const say = t => { busy(form, false); form.querySelectorAll('.banner').forEach(x => x.remove()); form.insertAdjacentHTML('afterbegin', msg(t)); f.code.value = ''; f.code.focus(); };
      if (code.length !== 6) return say('Escribe los 6 dígitos.');
      const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: form.dataset.factor, code });
      if (error) return say(human(error));
      auth.enrolling = null;
      return await auth.next();
    }
  } catch (x) { console.error(x); auth.showLogin(human(x)); }
});
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-auth-go]'); if (!b) return;
  ev.preventDefault();
  const go = b.dataset.authGo;
  if (go === 'login') return auth.showLogin();
  if (go === 'reset') return auth.showReset();
  if (go === 'enroll') return auth.showEnroll();
  if (go === 'signout') { try { await auth.client().auth.signOut(); } catch (x) {} auth.mustSetPassword = false; return auth.showLogin('Sesión cerrada.', 'ok'); }
});

/* dentro de la app */
A.act = A.act || {};
A.act.signOut = async () => {
  if (A.S && A.S.adapter && A.S.adapter.pending) { A.ui.toast('Espera a que termine de guardar…'); return; }
  A.started = false;
  try { await A.sb.auth.signOut(); } catch (x) {}
  location.hash = ''; location.reload();
};
A.loadError = function (err) {
  const app = document.getElementById('app');
  app.innerHTML = `<div class="auth"><div class="auth-card"><div class="brand"><img src="logo.png" alt="arewá"><span>OS</span></div><h1>No se pudo leer tu base</h1>
    <p class="muted small">${e(human(err))}</p><p class="small">Tus datos no se modificaron.</p>
    <button class="btn pri block" type="button" data-act="retryLoad">Reintentar</button><button class="btn ghost block" type="button" data-act="signOut">Salir</button></div></div>`;
};
A.act.retryLoad = () => A.switchEnv('real');
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && A.S && A.S.adapter && A.S.adapter.refresh && !document.querySelector('.modal-ov, .ov')) A.S.adapter.refresh(A.S);
});
window.addEventListener('beforeunload', ev => { if (A.S && A.S.adapter && A.S.adapter.pending) { ev.preventDefault(); ev.returnValue = ''; } });

/* archivos privados (facturas XML/PDF) en el bucket «facturas»: <organización>/<año>/<uuid>.<ext> */
A.files = {
  on: () => !!(A.sb && A.org && A.S && A.S.env === 'real' && A.S.adapter.kind === 'supabase'),
  path: (uuid, ext, year) => `${A.org}/${year || A.today().slice(0, 4)}/${String(uuid || A.uid()).toLowerCase()}.${ext}`,
  async put(path, file, type) {
    const { error } = await A.sb.storage.from('facturas').upload(path, file, { upsert: true, contentType: type || file.type || 'application/octet-stream' });
    if (error) throw error; return path;
  },
  async open(path) {
    const w = window.open('', '_blank');
    const { data, error } = await A.sb.storage.from('facturas').createSignedUrl(path, 120);
    if (error || !data) { if (w) w.close(); A.ui.toast('No se pudo abrir el archivo: ' + human(error)); return; }
    if (w) w.location = data.signedUrl; else location.href = data.signedUrl;
  },
};
A.act.invFile = d => A.files.open(d.path);
})();
