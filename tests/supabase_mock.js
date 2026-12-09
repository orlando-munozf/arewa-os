/* Supabase simulado para pruebas locales (tests/e2e_web.py). Imita sesión, verificación en dos pasos,
   la regla de acceso (sin aal2 no se lee ni escribe) y el almacenamiento. Estado en localStorage «mockdb». */
(() => {
  const st = JSON.parse(localStorage.getItem('mockdb') || 'null') || { docs: {}, files: {}, user: null, aal: 'aal1', factors: [], pw: 'Correcta12345' };
  const save = () => localStorage.setItem('mockdb', JSON.stringify(st));
  const ORG = 'org-1';
  globalThis.__mock = st;
  globalThis.__mockPerf = (code, payload) => { const r = (st.perfPub || {})[code]; if (!r || r.closed) return false; st.perfInbox = st.perfInbox || {}; const id = (st.perfSeq = (st.perfSeq || 0) + 1); st.perfInbox[id] = { id, code, organization_id: r.organization_id, kind: r.kind, payload, created_at: new Date().toISOString(), imported_at: null }; save(); return true; };
  globalThis.__mockAnswer = (code, response) => { const r = (st.pub || {})[code]; if (!r || r.used_at) return false; r.used_at = new Date().toISOString(); r.response = response; save(); return true; };
  const listeners = [];
  const session = () => (st.user || /access_token=/.test(location.hash) ? (st.user = st.user || { email: 'orlando@arewamx.com' }, save(), { user: { id: 'u1', email: 'orlando@arewamx.com' }, access_token: 'x' }) : null);
  const auth = {
    onAuthStateChange(cb) { listeners.push(cb); return { data: { subscription: { unsubscribe() {} } } }; },
    async getSession() { return { data: { session: st.user ? { user: { id: 'u1', email: 'orlando@arewamx.com' }, access_token: 'x' } : null }, error: null }; },
    async signInWithPassword({ email, password }) { if (password !== st.pw) return { data: {}, error: { message: 'Invalid login credentials' } }; st.user = { email }; st.aal = 'aal1'; save(); return { data: {}, error: null }; },
    async signOut() { st.user = null; st.aal = 'aal1'; save(); listeners.forEach(f => f('SIGNED_OUT')); return { error: null }; },
    async resetPasswordForEmail() { return { error: null }; },
    async updateUser({ password }) { st.pw = password; save(); return { data: {}, error: null }; },
    mfa: {
      async getAuthenticatorAssuranceLevel() { return { data: { currentLevel: st.aal, nextLevel: st.factors.some(f => f.status === 'verified') ? 'aal2' : 'aal1' }, error: null }; },
      async listFactors() { return { data: { all: st.factors, totp: st.factors.filter(f => f.status === 'verified') }, error: null }; },
      async unenroll({ factorId }) { st.factors = st.factors.filter(f => f.id !== factorId); save(); return { error: null }; },
      async enroll() {
        const f = { id: 'f' + (st.factors.length + 1), factor_type: 'totp', status: 'unverified' }; st.factors.push(f); save();
        return { data: { id: f.id, totp: { qr_code: 'data:image/svg+xml;utf-8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="4" height="4"/><rect x="6" width="4" height="4"/><rect y="6" width="4" height="4"/></svg>', secret: 'JBSWY3DPEHPK3PXP', uri: 'otpauth://totp/Arewa%20OS?secret=JBSWY3DPEHPK3PXP' } }, error: null };
      },
      async challengeAndVerify({ factorId, code }) {
        if (code !== '123456') return { error: { message: 'Invalid TOTP code entered' } };
        const f = st.factors.find(x => x.id === factorId); if (f) f.status = 'verified'; st.aal = 'aal2'; save(); return { data: {}, error: null };
      },
    },
  };
  const key = r => r.organization_id + '|' + r.coll + '|' + r.id;
  function run(q) {
    if (q.table === 'memberships') return { data: st.user ? [{ organization_id: ORG, role: 'owner' }] : [], error: null };
    if (q.table === 'cx_public') {
      st.pub = st.pub || {};
      if (q.op === 'insert') { for (const b of [].concat(q.body)) { if (st.pub[b.code]) return { data: null, error: { message: 'duplicate key', code: '23505' } }; st.pub[b.code] = Object.assign({ used_at: null, response: null, imported_at: null }, b); } save(); return { data: null, error: null }; }
      const match = r => q.filters.every(([k, v]) => r[k] === v) && (q.nots || []).every(([k]) => r[k] !== null && r[k] !== undefined) && (q.iss || []).every(([k]) => r[k] === null || r[k] === undefined);
      if (q.op === 'update') { for (const r of Object.values(st.pub).filter(match)) Object.assign(r, q.body); save(); return { data: null, error: null }; }
      return { data: Object.values(st.pub).filter(match).map(r => ({ code: r.code, used_at: r.used_at, response: r.response })), error: null };
    }
    if (q.table === 'perf_public' || q.table === 'perf_inbox') {
      const T = q.table === 'perf_public' ? (st.perfPub = st.perfPub || {}) : (st.perfInbox = st.perfInbox || {});
      if (q.op === 'insert') { for (const b of [].concat(q.body)) { const key = q.table === 'perf_public' ? b.code : String((st.perfSeq = (st.perfSeq || 0) + 1)); if (T[key]) return { data: null, error: { message: 'duplicate key', code: '23505' } }; T[key] = Object.assign(q.table === 'perf_inbox' ? { id: +key, created_at: new Date().toISOString(), imported_at: null } : { closed: false }, b); } save(); return { data: null, error: null }; }
      const match = r => q.filters.every(([k, v]) => r[k] === v) && (q.iss || []).every(([k]) => r[k] === null || r[k] === undefined) && (q.ins || []).every(([k, vs]) => vs.includes(r[k]));
      if (q.op === 'update') { for (const r of Object.values(T).filter(match)) Object.assign(r, q.body); save(); return { data: null, error: null }; }
      return { data: Object.values(T).filter(match).sort((a, b) => (a.id || 0) - (b.id || 0)), error: null };
    }
    if (q.table !== 'crm_docs') return { data: [], error: null };
    if (st.aal !== 'aal2') return q.op === 'select' ? { data: [], error: null } : { data: null, error: { message: 'new row violates row-level security policy' } };
    if (q.op === 'upsert') { for (const b of [].concat(q.body)) st.docs[key(b)] = JSON.parse(JSON.stringify(b)); globalThis.__upserts = (globalThis.__upserts || 0) + 1; save(); return { data: null, error: null }; }
    if (q.op === 'delete') { const f = Object.fromEntries(q.filters); delete st.docs[f.organization_id + '|' + f.coll + '|' + f.id]; save(); return { data: null, error: null }; }
    const rows = Object.values(st.docs).filter(r => q.filters.every(([k, v]) => r[k] === v)).map(r => ({ coll: r.coll, id: r.id, data: r.data }));
    const [a, z] = q.rng || [0, 999];
    return { data: rows.slice(a, z + 1), error: null };
  }
  const from = table => {
    const q = { table, filters: [], op: 'select', body: null, rng: null };
    const b = {
      select() { return b; }, order() { return b; }, limit() { return b; },
      eq(k, v) { q.filters.push([k, v]); return b; },
      range(a, z) { q.rng = [a, z]; return b; },
      upsert(body) { q.op = 'upsert'; q.body = body; return b; },
      insert(body) { q.op = 'insert'; q.body = body; return b; },
      update(body) { q.op = 'update'; q.body = body; return b; },
      not(k, op, v) { (q.nots = q.nots || []).push([k, op, v]); return b; },
      is(k, v) { (q.iss = q.iss || []).push([k, v]); return b; },
      in(k, vs) { (q.ins = q.ins || []).push([k, vs]); return b; },
      delete() { q.op = 'delete'; return b; },
      then(res, rej) { return new Promise(r => setTimeout(r, 15)).then(() => run(q)).then(res, rej); },
    };
    return b;
  };
  const storage = { from() { return {
    async upload(path, file) { st.files[path] = file.size || 1; save(); return { data: { path }, error: null }; },
    async createSignedUrl(path) { return { data: { signedUrl: 'about:blank#' + path }, error: null }; },
  }; } };
  globalThis.supabase = { createClient() {
    if (/access_token=/.test(location.hash)) { session(); history.replaceState(null, '', location.pathname); }
    return { auth, from, storage };
  } };
})();
